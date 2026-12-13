-- Three admin functions were still callable by anonymous visitors.
--
-- They each check is_admin() inside, so an anonymous call only got an error,
-- but an unauthenticated endpoint on the wallet and the store switch should not
-- exist at all. The grant came from PUBLIC (Postgres grants execute on new
-- functions to PUBLIC by default), so revoking from `anon` alone did nothing;
-- this revokes from PUBLIC and grants back to `authenticated` only.

revoke execute on function public.admin_maintenance_log(integer) from public;
revoke execute on function public.admin_maintenance_set(boolean, text) from public;
revoke execute on function public.admin_wallet_change(uuid, numeric, text, text) from public;

grant execute on function public.admin_maintenance_log(integer) to authenticated;
grant execute on function public.admin_maintenance_set(boolean, text) to authenticated;
grant execute on function public.admin_wallet_change(uuid, numeric, text, text) to authenticated;

-- check: this must return no rows
select p.proname
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.proname like 'admin%'
   and has_function_privilege('anon', p.oid, 'execute');
