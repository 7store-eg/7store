-- Home Pro POS licensing (legacy kill-switch table) — close anon access
-- Project: 7store (sqwwcgvtpbmhsksyrtol)
-- Live licensing for POS 1.0.6+ / License Admin 1.4+ runs in the separate
-- "homepro-licensing" project (Edge Functions register-device / check-device /
-- issue-code). This table only ever backed the legacy kill switch.
begin;

-- 1) open anon policies created for the legacy apps
drop policy if exists hp_read  on public.pos_licenses;
drop policy if exists hp_touch on public.pos_licenses;
drop policy if exists hp_ins   on public.pos_licenses;

-- 2) no direct table access for client roles (RLS stays on)
revoke all on public.pos_licenses from anon;
revoke all on public.pos_licenses from authenticated;

-- 3) check_device: the only anon-callable path, read-only, returns one boolean
create or replace function public.check_device(p_device text)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
declare d text := upper(regexp_replace(coalesce(p_device, ''), '[^A-Za-z0-9]', '', 'g'));
        v boolean;
begin
  if length(d) < 8 or length(d) > 32 then return false; end if;
  select blocked into v from public.pos_licenses where device_id = d;
  return coalesce(v, false);
end $function$;
revoke all on function public.check_device(text) from public;
grant execute on function public.check_device(text) to anon, authenticated, service_role;

-- 4) revoke/issue stays owner + service key only
revoke all on function public.hp_set_blocked(text, boolean, text) from public;
revoke all on function public.hp_set_blocked(text, boolean, text) from anon;
revoke all on function public.hp_set_blocked(text, boolean, text) from authenticated;
grant execute on function public.hp_set_blocked(text, boolean, text) to service_role;

commit;
