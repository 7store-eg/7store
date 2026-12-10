-- Skip the admin login code for one account, without touching the flow for anybody else.
--
-- The switch is one line: settings key 'admin_otp' -> exempt_emails.
--   {"enforce": true, "exempt_emails": ["es12233566@gmail.com"]}
-- To turn the code back on for that account, empty the list:
--   {"enforce": true, "exempt_emails": []}
-- The code path itself stays in place for every other admin.

create or replace function public.admin_otp_exempt()
returns boolean
language sql
stable security definer
set search_path to 'public'
as $function$
  select exists (
    select 1
      from public.settings s,
           jsonb_array_elements_text(coalesce(s.value -> 'exempt_emails', '[]'::jsonb)) e
     where s.key = 'admin_otp'
       and lower(coalesce(auth.jwt() ->> 'email', '')) <> ''
       and lower(coalesce(auth.jwt() ->> 'email', '')) = lower(e)
  )
$function$;

update public.settings
   set value = value || '{"exempt_emails": ["es12233566@gmail.com"]}'::jsonb
 where key = 'admin_otp';

create or replace function public.is_admin()
returns boolean
language sql
stable security definer
set search_path to 'public'
as $function$
select (
  exists (select 1 from public.admins a where lower(a.email) = lower(coalesce(auth.jwt()->>'email','')))
  or exists (
       select 1 from public.admin_phones ap
         join public.profiles p on p.id = auth.uid()
        where ap.phone = public.norm_phone(p.phone)
     )
)
and (
  public.admin_otp_exempt()
  or not public.admin_otp_enforced()
  or exists (select 1 from public.admin_otp_sessions s where s.user_id = auth.uid() and s.verified_until > now())
)
$function$;

create or replace function public.admin_otp_state()
returns jsonb
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare v_email text; v_uid uuid; v_ok boolean; v_phone text; v_channel text;
begin
  v_uid := auth.uid();
  v_email := lower(coalesce(auth.jwt()->>'email',''));
  if v_uid is null or v_email = '' then return jsonb_build_object('authenticated', false); end if;

  select public.norm_phone(p.phone) into v_phone from public.profiles p where p.id = v_uid;

  if exists (select 1 from public.admins a where lower(a.email) = v_email) then
    v_channel := 'email';
  elsif v_phone <> '' and exists (select 1 from public.admin_phones ap where ap.phone = v_phone) then
    v_channel := 'telegram';
  else
    return jsonb_build_object('authenticated', true, 'admin', false);
  end if;

  v_ok := public.admin_otp_exempt()
          or exists (select 1 from public.admin_otp_sessions s where s.user_id = v_uid and s.verified_until > now());
  return jsonb_build_object(
    'authenticated', true, 'admin', true, 'verified', v_ok,
    'exempt', public.admin_otp_exempt(),
    'email', case when v_channel = 'email' then v_email else '' end,
    'phone', case when v_channel = 'telegram' then v_phone else '' end,
    'channel', v_channel
  );
end $function$;
