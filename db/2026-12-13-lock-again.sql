-- Close everything again: admin panel locked, preview bypass off, storefront stays in maintenance.
begin;

update public.settings
   set value = jsonb_build_object('locked', true,
                                  'at', now(),
                                  'note', 'locked again on the owner''s instruction after the 13 Dec wallet incident')
 where key = 'admin_lock';

-- The admin-only preview of the real pages is off: nobody reads the stored pages.
revoke select on public.preview_pages from authenticated;
drop policy if exists preview_admin_read on public.preview_pages;

-- Admin codes cannot be requested while the panel is closed.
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
