-- First top-up promo. Uses the existing first_discount mechanism (one discount per order,
-- first order ever per user/phone/player, never below cost, no stacking with coupons).
-- PUBG is a percentage, so a pct column keeps first_discount in step when the synced price moves.
alter table public.packages_base add column if not exists first_discount_pct numeric(5,2) not null default 0;

create or replace function public.packages_first_pct() returns trigger language plpgsql as $$
begin
  if coalesce(new.first_discount_pct,0) > 0 then
    new.first_discount := round(new.price * new.first_discount_pct / 100, 2);
  end if;
  return new;
end $$;
drop trigger if exists packages_first_pct on public.packages_base;
create trigger packages_first_pct before insert or update on public.packages_base
  for each row execute function public.packages_first_pct();

-- Free Fire: 10 EGP off, 520 (already 10) and 1060 gems
update public.packages_base set first_discount = 10
 where game_id=(select id from public.games where slug='free-fire') and name in ('520 جوهرة','1060 جوهرة');
-- PUBG: 3% off, 325 UC and 600 UC (UC tab rows)
update public.packages_base set first_discount_pct = 3, price = price
 where id in ('663d086b-dae3-4ea1-a8ca-b60a67f6d4bf','0bd380bf-9255-4595-aa27-8e2afe03f026');

-- PUBG cost fixes: cost = Midasbuy official price of the tier with the same total UC (midas_official)
update public.packages_base set cost = 47.99   where id='6b46a342-03fb-45c2-8b6a-d6a95eaec30c'; -- 60 UC   = 60_coins_vip
update public.packages_base set cost = 479.99  where id='705c6413-03f8-4f9a-a095-6ec324d1bf57'; -- 660 UC  = 600+60
update public.packages_base set cost = 1199.99 where id='93d7081f-5f8f-4adc-9111-fbb784d8b653'; -- 1800 UC = 1500+300
update public.packages_base set cost = 9599.99 where id='4399edc3-5a58-4370-984c-da72a21e5188'; -- 16200 UC = 12000+4200
