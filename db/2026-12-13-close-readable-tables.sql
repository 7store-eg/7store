-- Three tables were readable by anyone with the public key: the login history (emails and
-- addresses), the incident evidence, and every settings row including the admin lock state.
begin;

-- 1) settings: the storefront still reads its own keys, the operational flags stop being public
drop policy if exists settings_public_read on public.settings;
create policy settings_public_read on public.settings
  for select to anon, authenticated
  using (key not in ('admin_lock', 'admin_otp', 'maintenance', 'orders_require_phone_verified'));

-- 2) the login history is for admins only
alter table public.login_events enable row level security;
revoke select on public.login_events from anon, authenticated;
drop policy if exists login_events_admin_read on public.login_events;
create policy login_events_admin_read on public.login_events
  for select to authenticated using (public.is_admin());

-- 3) incident evidence is nobody's business but the admin's
alter table public.incident_evidence enable row level security;
revoke all on public.incident_evidence from anon, authenticated;
drop policy if exists incident_evidence_admin_read on public.incident_evidence;
create policy incident_evidence_admin_read on public.incident_evidence
  for select to authenticated using (public.is_admin());

-- 4) my own smoke-test rows are not history
delete from public.login_events where email in ('probe@example.com', 'smoke@example.com');

commit;
