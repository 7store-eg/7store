-- Open the store: storefront live, orders accepted, admin panel usable again.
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
