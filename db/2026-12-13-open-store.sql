-- Open the store: storefront live, orders accepted, admin panel usable again.
--
-- CHECKLIST — opening is not finished until every line is true (owner's rule,
-- 2026-12-13 15:22: "أي وقف أو فتح للمتجر، آخر خطوة فيه فحص شراء كامل بحساب
-- عميل (مش أدمن)"). A page that loads is not an open store.
--   [ ] 1. this file ran clean; no error line in the output
--   [ ] 2. `select value->>'on' from public.settings where key='maintenance'`
--          returns false
--   [ ] 3. the order functions are granted again (section 4 below) —
--          create_proven_order to authenticated, create_guest_order to anon
--   [ ] 4. automated: create_proven_order inside a rolled-back transaction as a
--          real customer succeeds (see the block at the end of this file)
--   [ ] 5. manual, in the cloud browser, signed in as a CUSTOMER account and
--          not as the admin: open a game -> pick a package -> متابعة ->
--          the checkout reaches the payment step (طريقة الدفع) without an
--          error toast
--   [ ] 6. the storefront home and one game page answer 200 and show the
--          store, not the maintenance notice
--   [ ] 7. the admin panel opens for the owner's account and the badge
--          numbers are stable after a reload
-- Line 5 is the one that keeps being skipped. If it cannot be run, the store
-- is NOT open — say so instead of reporting it open.
-- Run this only on the owner's word. It is the exact reverse of
-- 2026-12-13-lock-again.sql, and it leaves every security fix in place:
-- two admins only, phone gate trigger present (its flag stays off until the
-- verify screen is live for customers), preview pages readable by admins only,
-- login_events and incident_evidence still closed to the API.
begin;

-- 1) storefront: maintenance off (this is what makes the pages public again)
update public.settings
   set value = jsonb_build_object('on', false, 'at', now(), 'note', 'opened on the owner''s word')
 where key = 'maintenance';

-- 2) admin panel: unlocked
update public.settings
   set value = jsonb_build_object('locked', false,
                                  'at', now(),
                                  'note', 'opened on the owner''s word')
 where key = 'admin_lock';

-- 3) admin and wallet functions callable again by a signed-in admin
--    (each one checks is_admin() itself, so a customer still gets nothing)
grant execute on function public.admin_request_email_code() to authenticated;
grant execute on function public.admin_verify_email_code(text) to authenticated;
grant execute on function public.admin_wallet_change(uuid, numeric, text, text) to authenticated;
grant execute on function public.admin_wallet_change(uuid, numeric, text) to authenticated;
grant execute on function public.admin_wallet_accounts(text) to authenticated;
grant execute on function public.admin_wallet_history(uuid) to authenticated;
grant execute on function public.admin_wallet_balances() to authenticated;
grant execute on function public.admin_wallet_void(uuid, text) to authenticated;
grant execute on function public.admin_otp_state() to authenticated;
grant execute on function public.log_admin(text, jsonb) to authenticated;
grant execute on function public.admin_maintenance_set(boolean, text) to authenticated;
grant execute on function public.admin_maintenance_log(integer) to authenticated;

-- 4) ordering: the maintenance script revoked these, opening has to bring them back
--    (see 2026-12-13-open-orders.sql — kept in its own file so it can be re-run alone)
grant execute on function public.create_proven_order(uuid, text, text, text, text, text, text, jsonb, text, text, text) to authenticated;
grant execute on function public.create_guest_order(uuid, text, text, text, text, text, text, jsonb, text, text, text) to anon, authenticated;
grant execute on function public.wallet_order(uuid, text, text, text, text, text, text) to authenticated;
grant execute on function public.create_order(uuid, text, text, text, text, text, text, jsonb) to authenticated;
grant execute on function public.create_order(uuid, text, text, text, text, text, text, jsonb, text) to authenticated;
grant execute on function public.create_redeem_order(text, text, text, text, text, text, numeric) to authenticated;

-- 5) fresh codes for a fresh session
delete from public.admin_otp_sessions;

commit;

select key, value from public.settings where key in ('maintenance', 'admin_lock', 'orders_require_phone_verified');

-- ---------------------------------------------------------------------------
-- CHECKLIST STEP 4 — automated order check. Runs as a customer, then rolls back,
-- so nothing is left in the table. Replace the customer id with a real one
-- (profiles.role = 'customer') and a package id from the game you are checking.
-- ---------------------------------------------------------------------------
-- begin;
-- set local role authenticated;
-- set local request.jwt.claims = '{"sub":"<customer-uuid>","role":"authenticated"}';
-- select public.create_proven_order(
--   '<package-uuid>'::uuid, '512345678', null, 'CUSTOMER-CHECK', 'name',
--   '01000000000', 'vodafone', '{}'::jsonb, null, null, null);
-- rollback;   -- the order id above proves the path works; rollback keeps it out
-- ---------------------------------------------------------------------------
