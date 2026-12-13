-- Put ordering back.
--
-- The 13 Dec maintenance script revoked execute on every order function so
-- nothing could be ordered while the store was down. The open script flipped
-- the maintenance flag but did not restore those grants, so the storefront came
-- back with ordering dead: every "متابعة الطلب" ended in a permission error.
-- This is the missing half of opening the store.
--
-- create_guest_order is the guest checkout (no account), so anonymous visitors
-- need it too; everything else is for a signed-in customer.

grant execute on function public.create_proven_order(uuid, text, text, text, text, text, text, jsonb, text, text, text) to authenticated;
grant execute on function public.create_guest_order(uuid, text, text, text, text, text, text, jsonb, text, text, text) to anon, authenticated;
grant execute on function public.wallet_order(uuid, text, text, text, text, text, text) to authenticated;
grant execute on function public.create_order(uuid, text, text, text, text, text, text, jsonb) to authenticated;
grant execute on function public.create_order(uuid, text, text, text, text, text, text, jsonb, text) to authenticated;
grant execute on function public.create_redeem_order(text, text, text, text, text, text, numeric) to authenticated;

-- check: every row must read t / t
select p.proname,
       has_function_privilege('authenticated', p.oid, 'execute') as signed_in,
       has_function_privilege('anon', p.oid, 'execute') as guest
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.proname in ('create_proven_order', 'create_guest_order', 'wallet_order',
                     'create_order', 'create_redeem_order')
 order by 1;
