-- Orders from a signed-in account need a verified phone number.
-- The gate is a trigger on orders_base so every order path goes through it, including
-- any new function added later. Guest checkout (no session) keeps working.
-- Switched by settings key orders.require_phone_verified, so it can be turned on the
-- moment the storefront has a "verify your number" screen for existing customers.
begin;

create or replace function public.guard_order_verified() returns trigger
language plpgsql security definer set search_path to 'public' as $fn$
declare
  v_uid uuid := auth.uid();
  v_on boolean;
  v_ok boolean;
begin
  select coalesce((value->>'on')::boolean, false) into v_on
    from public.settings where key = 'orders_require_phone_verified';
  if not coalesce(v_on, false) then return new; end if;
  if v_uid is null then return new; end if;

  select coalesce(p.phone_verified, false) into v_ok from public.profiles p where p.id = v_uid;
  if not coalesce(v_ok, false) then
    raise exception 'أكّد رقم موبايلك الأول قبل ما تعمل طلب — من صفحة حسابك';
  end if;
  return new;
end $fn$;

drop trigger if exists guard_order_verified on public.orders_base;
create trigger guard_order_verified before insert on public.orders_base
  for each row execute function public.guard_order_verified();

insert into public.settings(key, value)
values ('orders_require_phone_verified', jsonb_build_object('on', false, 'at', now(),
        'note', 'off until the storefront has a verify-your-number screen: 10 of 14 accounts are still unverified'))
on conflict (key) do nothing;

commit;
