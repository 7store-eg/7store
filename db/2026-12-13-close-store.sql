-- Close the store again: storefront in maintenance, admin panel locked.
-- This is the routine close, safe to run any time; it does not touch the
-- wallet, the ledger, the two admin identities or any security fix.
begin;

update public.settings
   set value = jsonb_set(value, '{on}', 'true'::jsonb)
 where key = 'maintenance';

update public.settings
   set value = jsonb_build_object('locked', true,
                                  'at', now(),
                                  'note', 'closed from the panel')
 where key = 'admin_lock';

revoke execute on function public.admin_request_email_code() from authenticated;
revoke execute on function public.admin_verify_email_code(text) from authenticated;
revoke execute on function public.admin_wallet_change(uuid, numeric, text, text) from authenticated;
revoke execute on function public.admin_wallet_change(uuid, numeric, text) from authenticated;
revoke execute on function public.admin_wallet_accounts(text) from authenticated;
revoke execute on function public.admin_wallet_history(uuid) from authenticated;
revoke execute on function public.admin_wallet_balances() from authenticated;
revoke execute on function public.admin_wallet_void(uuid, text) from authenticated;
revoke execute on function public.admin_otp_state() from authenticated;

delete from public.admin_otp_sessions;

commit;
