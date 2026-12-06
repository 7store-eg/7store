-- 7 Store: admin entry visibility.
-- Anyone on the admin allowlist (email in admins, or phone in admin_phones) counts as
-- "admin" for UI purposes so the panel entry shows before the code step. Access to the
-- panel itself is still gated by the emailed / Telegram code (is_admin() stays verified-only).
create or replace function public.am_i_admin_listed()
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $function$
  select case
    when auth.uid() is null then false
    when exists (
      select 1 from public.admins a
      where lower(a.email) = lower(coalesce(auth.jwt()->>'email',''))
    ) then true
    else exists (
      select 1
      from public.profiles p
      join public.admin_phones ap on ap.phone = public.norm_phone(p.phone)
      where p.id = auth.uid()
    )
  end
$function$;

revoke all on function public.am_i_admin_listed() from public;
grant execute on function public.am_i_admin_listed() to authenticated;
