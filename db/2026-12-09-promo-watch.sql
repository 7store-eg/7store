-- Promo video promises: first-top-up totals for PUBG 325 UC (252.20) and 600 UC (523.80).
-- promo_watch() runs at the end of apply_price_rule() (after each Midasbuy sync and the 04:20 run).
-- It writes a price_rule_log row (note 'promo_price_moved') only when the current first-order total
-- differs from the promised total AND differs from the last value already reported.
create table if not exists public.promo_watch(
  package_id uuid primary key, label text, promised numeric not null, last_reported numeric);
alter table public.promo_watch enable row level security;
insert into public.promo_watch(package_id,label,promised) values
 ('663d086b-dae3-4ea1-a8ca-b60a67f6d4bf','PUBG 325 UC first top-up',252.20),
 ('0bd380bf-9255-4595-aa27-8e2afe03f026','PUBG 600 UC first top-up',523.80)
on conflict (package_id) do nothing;

create or replace function public.promo_watch() returns int language plpgsql security definer set search_path=public as $$
declare r record; cur numeric; n int:=0;
begin
  for r in select w.*, b.price, b.first_discount, b.active from promo_watch w join packages_base b on b.id=w.package_id loop
    cur := r.price - coalesce(r.first_discount,0);
    if cur <> r.promised and cur is distinct from r.last_reported then
      insert into price_rule_log(package_id,game_slug,package_name,cost,old_price,new_price,note)
        values(r.package_id,'pubg-mobile',r.label,null,r.promised,cur,'promo_price_moved');
      update promo_watch set last_reported=cur where package_id=r.package_id; n:=n+1;
    elsif cur = r.promised and r.last_reported is not null then
      update promo_watch set last_reported=null where package_id=r.package_id;
    end if;
  end loop;
  return n;
end $$;
revoke all on function public.promo_watch() from public, anon, authenticated;
-- apply_price_rule() now ends with: perform public.promo_watch();
-- wake reads: select label,promised,last_reported from public.promo_watch where last_reported is not null and reported_at is null;
