-- Codashop Egypt daily sync (pg_cron + pg_net). Additive only.
-- Managed set: rows in codashop_sync_games. Nothing outside it is ever touched.
alter table packages_base add column if not exists codashop_sku text;
alter table packages_base add column if not exists codashop_off boolean not null default false;
create unique index if not exists packages_base_codashop_sku_uq on packages_base(game_id, codashop_sku) where codashop_sku is not null;

create table if not exists codashop_sync_games(slug text primary key, game_id uuid not null references games(id), enabled boolean not null default true);
create table if not exists codashop_sync_req(slug text primary key, req_id bigint, requested_at timestamptz);
create table if not exists codashop_sync_log(id bigserial primary key, ran_at timestamptz default now(), run_id text, status text, detail jsonb);
create table if not exists codashop_sync_snapshot(id bigserial primary key, run_id text, taken_at timestamptz default now(), row_data jsonb);
alter table codashop_sync_games enable row level security;
alter table codashop_sync_req enable row level security;
alter table codashop_sync_log enable row level security;
alter table codashop_sync_snapshot enable row level security;

create or replace function cs_dv(d jsonb, i int) returns jsonb language plpgsql immutable as $$
declare v jsonb;
begin
  if i is null or i<0 then return null; end if;
  v := d->i;
  if jsonb_typeof(v)='array' and jsonb_array_length(v)=2 and (v->>0) in ('Reactive','ShallowReactive','Ref','ShallowRef') then
    return cs_dv(d,(v->>1)::int);
  end if;
  return v;
end $$;

create or replace function cs_field(d jsonb, o jsonb, k text) returns jsonb language sql immutable as $$
  select case when o ? k then cs_dv(d,(o->>k)::int) else null end $$;

-- scalar that may be wrapped in a one-element array of an index
create or replace function cs_scalar(d jsonb, o jsonb, k text) returns jsonb language plpgsql immutable as $$
declare v jsonb;
begin
  v := cs_field(d,o,k);
  if jsonb_typeof(v)='array' and jsonb_array_length(v)=1 then v := cs_dv(d,(v->>0)::int); end if;
  return v;
end $$;

create or replace function cs_parse(content text)
returns table(sku text, title text, price numeric, avail boolean, sort int)
language plpgsql stable as $$
declare d jsonb; i int; e jsonb; arr jsonb; el jsonb; s jsonb; pp jsonb; pe jsonb; mn numeric; st text; hs jsonb; pr numeric; n int;
begin
  d := nullif(split_part(split_part(content,'id="__NUXT_DATA__">',2),'</script>',1),'')::jsonb;
  if d is null then return; end if;
  for i in 0..jsonb_array_length(d)-1 loop
    e := d->i;
    if jsonb_typeof(e)='object' and e ? 'skus' and e ? 'skuCategories' then
      arr := cs_field(d,e,'skus');
      exit;
    end if;
  end loop;
  if arr is null or jsonb_typeof(arr)<>'array' then return; end if;
  for n in 0..jsonb_array_length(arr)-1 loop
    s := d->((arr->>n)::int);
    if jsonb_typeof(s)<>'object' then continue; end if;
    sku := cs_field(d,s,'displayId')#>>'{}';
    title := cs_field(d,s,'title')#>>'{}';
    st := cs_field(d,s,'status')#>>'{}';
    hs := cs_scalar(d,s,'hasStock');
    sort := coalesce((cs_scalar(d,s,'sortOrderId')#>>'{}')::int, n);
    mn := null;
    pp := cs_field(d,s,'pricePoints');
    if jsonb_typeof(pp)='array' then
      for i in 0..jsonb_array_length(pp)-1 loop
        pe := d->((pp->>i)::int);
        if jsonb_typeof(pe)='object' and coalesce((cs_field(d,pe,'isEnabled')#>>'{}')::boolean,false) then
          pr := (cs_field(d,pe,'price')#>>'{}')::numeric;
          if pr is not null and pr>0 and (mn is null or pr<mn) then mn := pr; end if;
        end if;
      end loop;
    end if;
    price := mn;
    avail := (st='ACTIVE') and coalesce((case when jsonb_typeof(hs)='boolean' then hs#>>'{}' end)::boolean,false) and mn is not null;
    return next;
  end loop;
end $$;

create or replace function cs_price(c numeric) returns numeric language sql immutable as $$
  select greatest(ceil(c+5), round(c*1.1)) $$;

create or replace function codashop_sync_request() returns int language plpgsql security definer set search_path to 'public','net','extensions' as $$
declare g record; r bigint; n int:=0;
  h jsonb:='{"User-Agent":"Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36","Accept-Language":"en"}';
begin
  for g in select slug from codashop_sync_games where enabled order by slug loop
    select net.http_get(url:='https://www.codashop.com/en-eg/'||g.slug, headers:=h, timeout_milliseconds:=20000) into r;
    insert into codashop_sync_req(slug,req_id,requested_at) values(g.slug,r,now())
      on conflict(slug) do update set req_id=excluded.req_id, requested_at=excluded.requested_at;
    n:=n+1;
  end loop;
  return n;
end $$;

create or replace function codashop_snapshot(run text) returns int language plpgsql security definer as $$
declare n int;
begin
  insert into codashop_sync_snapshot(run_id,row_data)
    select run, to_jsonb(p) from packages_base p where p.game_id in (select game_id from codashop_sync_games);
  get diagnostics n = row_count; return n;
end $$;

create or replace function codashop_sync_apply(dry boolean default true) returns jsonb
language plpgsql security definer set search_path to 'public','net','extensions' as $$
declare g record; resp record; run text := to_char(now(),'YYYYMMDD-HH24MISS')||case when dry then '-dry' else '' end;
  changes jsonb:='[]'::jsonb; skipped jsonb:='[]'::jsonb; sk record; pk record; np numeric; ndeact int; nmap int; maxsort int; cnt int;
begin
  if not dry then perform codashop_snapshot(run); end if;
  for g in select cg.slug, cg.game_id, q.req_id from codashop_sync_games cg left join codashop_sync_req q on q.slug=cg.slug where cg.enabled order by cg.slug loop
    select * into resp from net._http_response where id=g.req_id;
    if resp.id is null or resp.status_code is distinct from 200 then
      skipped := skipped || jsonb_build_object('game',g.slug,'why','http_'||coalesce(resp.status_code::text,'none')); continue; end if;
    create temp table if not exists cs_tmp(sku text, title text, price numeric, avail boolean, sort int) on commit drop;
    delete from cs_tmp;
    begin
      insert into cs_tmp select * from cs_parse(resp.content);
    exception when others then
      skipped := skipped || jsonb_build_object('game',g.slug,'why','parse_error'); continue; end;
    select count(*) into cnt from cs_tmp;
    if cnt=0 then skipped := skipped || jsonb_build_object('game',g.slug,'why','no_skus'); continue; end if;

    -- map unmapped rows to skus by cost (ties by order)
    create temp table if not exists cs_map(pkg uuid, sku text) on commit drop; delete from cs_map;
    insert into cs_map
      select u.id, s.sku from
       (select id, cost, row_number() over (partition by cost order by sort,id) rn from packages_base where game_id=g.game_id and codashop_sku is null) u
       join (select sku, price, row_number() over (partition by price order by sort,sku) rn from cs_tmp
              where price is not null and sku not in (select codashop_sku from packages_base where game_id=g.game_id and codashop_sku is not null)) s
         on u.cost=s.price and u.rn=s.rn;

    -- deactivation guard
    select count(*) into nmap from packages_base where game_id=g.game_id;
    select count(*) into ndeact from packages_base p
      left join cs_map m on m.pkg=p.id
      left join cs_tmp t on t.sku=coalesce(p.codashop_sku,m.sku)
      where p.game_id=g.game_id and p.active and (t.sku is null or not t.avail);
    if ndeact > greatest(3, 0.4*nmap) then
      skipped := skipped || jsonb_build_object('game',g.slug,'why','too_many_deactivations','count',ndeact,'of',nmap); continue; end if;

    if not dry then update packages_base p set codashop_sku=m.sku from cs_map m where m.pkg=p.id; end if;

    for pk in
      select p.id, p.name, p.cost, p.price, p.active, p.price_locked, p.codashop_off, t.sku tsku, t.price tprice, t.avail tavail
      from packages_base p left join cs_map m on m.pkg=p.id
      left join cs_tmp t on t.sku=coalesce(p.codashop_sku,m.sku)
      where p.game_id=g.game_id
    loop
      if pk.tsku is null or not pk.tavail then
        if pk.active then
          changes := changes || jsonb_build_object('game',g.slug,'pkg',pk.id,'name',pk.name,'do','deactivate','cost',pk.cost);
          if not dry then update packages_base set active=false, codashop_off=true where id=pk.id; end if;
        end if;
        continue;
      end if;
      if not pk.active and pk.codashop_off then
        changes := changes || jsonb_build_object('game',g.slug,'pkg',pk.id,'name',pk.name,'do','reactivate');
        if not dry then update packages_base set active=true, codashop_off=false where id=pk.id; end if;
      end if;
      if pk.cost is distinct from pk.tprice then
        np := cs_price(pk.tprice);
        if np <= pk.tprice then skipped := skipped || jsonb_build_object('game',g.slug,'pkg',pk.id,'why','price_not_above_cost'); continue; end if;
        if pk.price_locked then
          changes := changes || jsonb_build_object('game',g.slug,'pkg',pk.id,'name',pk.name,'do','cost_only_locked','cost_from',pk.cost,'cost_to',pk.tprice,'price',pk.price,'warn_below_cost',pk.price<=pk.tprice);
          if not dry then update packages_base set cost=pk.tprice where id=pk.id; end if;
        else
          changes := changes || jsonb_build_object('game',g.slug,'pkg',pk.id,'name',pk.name,'do','reprice','cost_from',pk.cost,'cost_to',pk.tprice,'price_from',pk.price,'price_to',np);
          if not dry then update packages_base set cost=pk.tprice, price=np where id=pk.id; end if;
        end if;
      end if;
    end loop;

    -- new offers
    select coalesce(max(sort),0) into maxsort from packages_base where game_id=g.game_id;
    for sk in select * from cs_tmp t where t.avail and t.sku not in (select codashop_sku from packages_base where game_id=g.game_id and codashop_sku is not null)
                and t.sku not in (select sku from cs_map) order by t.sort, t.sku loop
      np := cs_price(sk.price); maxsort := maxsort+1;
      changes := changes || jsonb_build_object('game',g.slug,'do','new','sku',sk.sku,'title',sk.title,'cost',sk.price,'price',np);
      if not dry then
        insert into packages_base(game_id,name,amount,cost,price,sort,active,codashop_sku)
        values(g.game_id, sk.title, coalesce(substring(sk.title from '[0-9][0-9,\.]*'), sk.title), sk.price, np, maxsort, true, sk.sku);
      end if;
    end loop;
  end loop;
  insert into codashop_sync_log(run_id,status,detail) values(run, case when dry then 'dry' else 'applied' end, jsonb_build_object('changes',changes,'skipped',skipped));
  return jsonb_build_object('run',run,'dry',dry,'changes',changes,'skipped',skipped);
end $$;

revoke all on function codashop_sync_request(), codashop_snapshot(text), codashop_sync_apply(boolean) from public, anon, authenticated;
