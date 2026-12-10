-- Delete for games, packages and coupons: hide anything that has orders, really delete
-- anything that never sold, and keep a trash list so a wrong delete can be undone.
--
-- Deleted rows disappear from the storefront and from the normal admin lists, because the
-- row level security select policies now only expose deleted_at is null. The trash RPCs are
-- SECURITY DEFINER, so they can still read them.

alter table public.games         add column if not exists deleted_at timestamptz;
alter table public.games         add column if not exists deleted_by text;
alter table public.packages_base add column if not exists deleted_at timestamptz;
alter table public.packages_base add column if not exists deleted_by text;
alter table public.coupons       add column if not exists deleted_at timestamptz;
alter table public.coupons       add column if not exists deleted_by text;

-- ---- games
drop policy if exists games_public_read on public.games;
create policy games_public_read on public.games for select using (deleted_at is null);
drop policy if exists games_admin_write on public.games;
drop policy if exists games_admin_insert on public.games;
drop policy if exists games_admin_update on public.games;
drop policy if exists games_admin_delete on public.games;
create policy games_admin_insert on public.games for insert with check (is_admin());
create policy games_admin_update on public.games for update using (is_admin()) with check (is_admin());
create policy games_admin_delete on public.games for delete using (is_admin());

-- ---- packages
drop policy if exists packages_base_admin on public.packages_base;
drop policy if exists packages_base_select on public.packages_base;
drop policy if exists packages_base_insert on public.packages_base;
drop policy if exists packages_base_update on public.packages_base;
drop policy if exists packages_base_delete on public.packages_base;
create policy packages_base_select on public.packages_base for select using (deleted_at is null);
create policy packages_base_insert on public.packages_base for insert with check (is_admin());
create policy packages_base_update on public.packages_base for update using (is_admin()) with check (is_admin());
create policy packages_base_delete on public.packages_base for delete using (is_admin());

-- ---- coupons
drop policy if exists coupons_admin_all on public.coupons;
drop policy if exists coupons_select on public.coupons;
drop policy if exists coupons_insert on public.coupons;
drop policy if exists coupons_update on public.coupons;
drop policy if exists coupons_delete on public.coupons;
create policy coupons_select on public.coupons for select using (is_admin() and deleted_at is null);
create policy coupons_insert on public.coupons for insert with check (is_admin());
create policy coupons_update on public.coupons for update using (is_admin()) with check (is_admin());
create policy coupons_delete on public.coupons for delete using (is_admin());

-- ---- the storefront reads packages through this view (owner rights), so filter here too
create or replace view public.packages as
 SELECT id,
    game_id,
    name,
    amount,
        CASE
            WHEN is_admin() THEN cost
            ELSE NULL::numeric
        END AS cost,
        CASE
            WHEN first_discount > 0::numeric AND NOT is_admin() AND is_first_order() THEN price - first_discount
            ELSE price
        END::numeric(10,2) AS price,
        CASE
            WHEN first_discount > 0::numeric AND NOT is_admin() AND is_first_order() THEN price
            ELSE old_price
        END AS old_price,
        CASE
            WHEN first_discount > 0::numeric AND NOT is_admin() AND is_first_order() THEN 'عرض أول شحنة'::text
            ELSE badge
        END AS badge,
    sort,
    active,
    created_at,
    image
   FROM packages_base
  WHERE deleted_at IS NULL
    AND EXISTS (SELECT 1 FROM games g WHERE g.id = packages_base.game_id AND g.deleted_at IS NULL);

-- ---- what the panel lists (active items only)
create or replace function public.admin_items(p_kind text)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare v_out jsonb;
begin
  if not public.is_admin() then raise exception 'غير مصرح'; end if;

  if p_kind = 'game' then
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', g.id::text, 'label', g.name_ar, 'active', g.active, 'sort', g.sort,
             'orders', (select count(*) from orders_base o where o.game_slug = g.slug)
           ) order by g.sort, g.name_ar), '[]'::jsonb)
      into v_out
      from games g where g.deleted_at is null;

  elsif p_kind = 'package' then
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', p.id::text, 'label', g.name_ar || ' — ' || p.name, 'active', p.active,
             'game', g.name_ar, 'sort', p.sort,
             'orders', (select count(*) from orders_base o where o.package_id = p.id)
           ) order by g.name_ar, p.sort), '[]'::jsonb)
      into v_out
      from packages_base p join games g on g.id = p.game_id
     where p.deleted_at is null and g.deleted_at is null;

  elsif p_kind = 'coupon' then
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', c.code, 'label', c.code, 'active', c.active, 'sort', 0,
             'orders', (select count(*) from orders_base o where o.coupon_code = c.code)
           ) order by c.created_at desc), '[]'::jsonb)
      into v_out
      from coupons c where c.deleted_at is null;

  else
    raise exception 'نوع غير معروف';
  end if;

  return v_out;
end $function$;

-- ---- delete: hide when it has history, really delete when it never sold
create or replace function public.admin_item_delete(p_kind text, p_id text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_actor  text := lower(coalesce(auth.jwt()->>'email',''));
  v_orders int := 0;
  v_label  text;
  v_slug   text;
begin
  if not public.is_admin() then raise exception 'غير مصرح'; end if;

  if p_kind = 'game' then
    select g.name_ar, g.slug into v_label, v_slug from games g where g.id = p_id::uuid and g.deleted_at is null;
    if v_slug is null then raise exception 'اللعبة مش موجودة'; end if;
    select count(distinct o.id) into v_orders
      from orders_base o left join packages_base p on p.id = o.package_id
     where o.game_slug = v_slug or p.game_id = p_id::uuid;
    if v_orders > 0 then
      update games set deleted_at = now(), deleted_by = v_actor where id = p_id::uuid;
      insert into admin_logs(actor, action, details)
      values (v_actor, 'game_hidden', jsonb_build_object('id', p_id, 'slug', v_slug, 'orders', v_orders));
      return jsonb_build_object('ok', true, 'action', 'hidden', 'label', v_label, 'orders', v_orders);
    end if;
    begin
      delete from game_fulfilment where slug = v_slug;
      delete from packages_base where game_id = p_id::uuid;
      delete from games where id = p_id::uuid;
      insert into admin_logs(actor, action, details)
      values (v_actor, 'game_deleted', jsonb_build_object('id', p_id, 'slug', v_slug));
      return jsonb_build_object('ok', true, 'action', 'deleted', 'label', v_label, 'orders', 0);
    exception when others then
      update games set deleted_at = now(), deleted_by = v_actor where id = p_id::uuid;
      insert into admin_logs(actor, action, details)
      values (v_actor, 'game_hidden', jsonb_build_object('id', p_id, 'slug', v_slug, 'reason', 'fk'));
      return jsonb_build_object('ok', true, 'action', 'hidden', 'label', v_label, 'orders', 0);
    end;

  elsif p_kind = 'package' then
    select g.name_ar || ' — ' || p.name into v_label
      from packages_base p join games g on g.id = p.game_id
     where p.id = p_id::uuid and p.deleted_at is null;
    if v_label is null then raise exception 'الباقة مش موجودة'; end if;
    select count(*) into v_orders from orders_base o where o.package_id = p_id::uuid;
    if v_orders > 0 then
      update packages_base set deleted_at = now(), deleted_by = v_actor where id = p_id::uuid;
      insert into admin_logs(actor, action, details)
      values (v_actor, 'package_hidden', jsonb_build_object('id', p_id, 'orders', v_orders));
      return jsonb_build_object('ok', true, 'action', 'hidden', 'label', v_label, 'orders', v_orders);
    end if;
    begin
      delete from packages_base where id = p_id::uuid;
      insert into admin_logs(actor, action, details)
      values (v_actor, 'package_deleted', jsonb_build_object('id', p_id));
      return jsonb_build_object('ok', true, 'action', 'deleted', 'label', v_label, 'orders', 0);
    exception when others then
      update packages_base set deleted_at = now(), deleted_by = v_actor where id = p_id::uuid;
      insert into admin_logs(actor, action, details)
      values (v_actor, 'package_hidden', jsonb_build_object('id', p_id, 'reason', 'fk'));
      return jsonb_build_object('ok', true, 'action', 'hidden', 'label', v_label, 'orders', 0);
    end;

  elsif p_kind = 'coupon' then
    select 'كوبون ' || c.code into v_label from coupons c where c.code = p_id and c.deleted_at is null;
    if v_label is null then raise exception 'الكوبون مش موجود'; end if;
    select count(*) into v_orders from orders_base o where o.coupon_code = p_id;
    if v_orders > 0 then
      update coupons set deleted_at = now(), deleted_by = v_actor where code = p_id;
      insert into admin_logs(actor, action, details)
      values (v_actor, 'coupon_hidden', jsonb_build_object('code', p_id, 'orders', v_orders));
      return jsonb_build_object('ok', true, 'action', 'hidden', 'label', v_label, 'orders', v_orders);
    end if;
    begin
      delete from coupons where code = p_id;
      insert into admin_logs(actor, action, details)
      values (v_actor, 'coupon_deleted', jsonb_build_object('code', p_id));
      return jsonb_build_object('ok', true, 'action', 'deleted', 'label', v_label, 'orders', 0);
    exception when others then
      update coupons set deleted_at = now(), deleted_by = v_actor where code = p_id;
      return jsonb_build_object('ok', true, 'action', 'hidden', 'label', v_label, 'orders', 0);
    end;
  end if;

  raise exception 'نوع غير معروف';
end $function$;

-- ---- restore from the trash
create or replace function public.admin_item_restore(p_kind text, p_id text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare v_actor text := lower(coalesce(auth.jwt()->>'email','')); v_n int := 0;
begin
  if not public.is_admin() then raise exception 'غير مصرح'; end if;

  if p_kind = 'game' then
    update games set deleted_at = null, deleted_by = null where id = p_id::uuid and deleted_at is not null;
    get diagnostics v_n = row_count;
  elsif p_kind = 'package' then
    update packages_base set deleted_at = null, deleted_by = null where id = p_id::uuid and deleted_at is not null;
    get diagnostics v_n = row_count;
  elsif p_kind = 'coupon' then
    update coupons set deleted_at = null, deleted_by = null where code = p_id and deleted_at is not null;
    get diagnostics v_n = row_count;
  else
    raise exception 'نوع غير معروف';
  end if;

  if v_n = 0 then raise exception 'العنصر مش في المحذوفات'; end if;

  insert into admin_logs(actor, action, details)
  values (v_actor, 'item_restored', jsonb_build_object('kind', p_kind, 'id', p_id));
  return jsonb_build_object('ok', true);
end $function$;

-- ---- the trash list: what, when, who, and how much history it has
create or replace function public.admin_trash()
returns jsonb
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare v_out jsonb;
begin
  if not public.is_admin() then raise exception 'غير مصرح'; end if;

  select coalesce(jsonb_agg(x order by x->>'deleted_at' desc), '[]'::jsonb) into v_out
  from (
    select jsonb_build_object(
             'kind', 'game', 'id', g.id::text, 'label', g.name_ar,
             'deleted_at', g.deleted_at, 'deleted_by', coalesce(g.deleted_by,''),
             'orders', (select count(*) from orders_base o where o.game_slug = g.slug)
           ) as x
      from games g where g.deleted_at is not null
    union all
    select jsonb_build_object(
             'kind', 'package', 'id', p.id::text, 'label', gg.name_ar || ' — ' || p.name,
             'deleted_at', p.deleted_at, 'deleted_by', coalesce(p.deleted_by,''),
             'orders', (select count(*) from orders_base o where o.package_id = p.id)
           )
      from packages_base p join games gg on gg.id = p.game_id
     where p.deleted_at is not null
    union all
    select jsonb_build_object(
             'kind', 'coupon', 'id', c.code, 'label', 'كوبون ' || c.code,
             'deleted_at', c.deleted_at, 'deleted_by', coalesce(c.deleted_by,''),
             'orders', (select count(*) from orders_base o where o.coupon_code = c.code)
           )
      from coupons c where c.deleted_at is not null
  ) t;

  return v_out;
end $function$;
