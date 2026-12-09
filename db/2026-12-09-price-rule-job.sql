-- Managed price rule: packages with price_rule='pct10' keep price = round(cost*1.10).
-- Re-applied after every Midasbuy sync (every 15 min) and Codashop sync (04:20).
-- Log: public.price_rule_log (admin-readable). note='below_cost_before' = locked price was at/under cost before the re-apply.
alter table public.packages_base add column if not exists price_rule text;
update public.packages_base set price_rule='pct10' where active and price_locked and cost>0 and round(price-cost,2)<>100 and abs(price-round(cost*1.10))<=1 and price>=2000 and price_rule is null;

create table if not exists public.price_rule_log(
  id bigserial primary key, ran_at timestamptz not null default now(),
  package_id uuid, game_slug text, package_name text, cost numeric, old_price numeric, new_price numeric, note text);
alter table public.price_rule_log enable row level security;
drop policy if exists price_rule_log_admin on public.price_rule_log;
create policy price_rule_log_admin on public.price_rule_log for select using (public.is_admin());

create or replace function public.apply_price_rule() returns jsonb language plpgsql security definer set search_path=public as $$
declare r record; np numeric; changed int:=0; below int:=0; nocost int:=0;
begin
  for r in select b.id,b.name,b.cost,b.price,g.slug from packages_base b join games g on g.id=b.game_id where b.price_rule='pct10' and b.active loop
    if coalesce(r.cost,0) <= 0 then
      nocost:=nocost+1;
      insert into price_rule_log(package_id,game_slug,package_name,cost,old_price,new_price,note) values(r.id,r.slug,r.name,r.cost,r.price,r.price,'no_cost_skipped');
      continue;
    end if;
    np := round(r.cost*1.10);
    if r.price <= r.cost then
      below:=below+1;
      insert into price_rule_log(package_id,game_slug,package_name,cost,old_price,new_price,note) values(r.id,r.slug,r.name,r.cost,r.price,np,'below_cost_before');
    end if;
    if np <> r.price then
      update packages_base set price=np where id=r.id;
      changed:=changed+1;
      if r.price > r.cost then
        insert into price_rule_log(package_id,game_slug,package_name,cost,old_price,new_price,note) values(r.id,r.slug,r.name,r.cost,r.price,np,'repriced');
      end if;
    end if;
  end loop;
  return jsonb_build_object('changed',changed,'below_cost_before',below,'no_cost',nocost);
end $$;
revoke all on function public.apply_price_rule() from public, anon, authenticated;

select cron.schedule('price-rule-after-midas','5-59/15 * * * *','select public.apply_price_rule()');
select cron.schedule('price-rule-after-codashop','20 4 * * *','select public.apply_price_rule()');
