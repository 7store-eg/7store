-- 7 Store — admin roles: one source of truth (the admins email allowlist)
-- Project: 7store (sqwwcgvtpbmhsksyrtol)
--
-- Why: the panel's "الدور" select only wrote profiles.role='admin'. The email-code
-- gate (admin_otp_state / admin_mark_verified) only ever looked at public.admins,
-- and is_admin() needs a verified admin_otp_sessions row when admin_otp is enforced.
-- So a person promoted from the panel got no admin: the gate never asked them for a
-- code, and they could never produce one. profiles.role='admin' alone also let any
-- signed-in customer promote themselves, because profiles_self_update allows
-- updating your own row.
--
-- After this file:
--   * public.admins(email) is the only admin identity. profiles.role is a display mirror.
--   * Promoting/demoting goes through admin_set_user_role / admin_add_email /
--     admin_remove_email, all SECURITY DEFINER and admin-only.
--   * Clients can no longer write profiles.role (column grant dropped).
--   * The email-code gate is unchanged and still required on every admin session.

begin;

-- 1) admin identity = admins table + a verified code session (no profiles.role branch)
create or replace function public.is_admin()
returns boolean
language sql
stable security definer
set search_path to 'public'
as $function$
select exists (
         select 1 from public.admins a
          where lower(a.email) = lower(coalesce(auth.jwt()->>'email',''))
       )
   and (
         not public.admin_otp_enforced()
         or exists (
              select 1 from public.admin_otp_sessions s
               where s.user_id = auth.uid() and s.verified_until > now()
            )
       )
$function$;

-- 2) clients keep updating their own display data, never the role
revoke update on public.profiles from authenticated;
grant update (name, phone, saved_ids, favorites, blocked) on public.profiles to authenticated;

-- 3) promote / demote one profile
create or replace function public.admin_set_user_role(p_user_id uuid, p_role text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_email text;
  v_actor text := lower(coalesce(auth.jwt()->>'email',''));
begin
  if not public.is_admin() then raise exception 'غير مصرح'; end if;
  if p_role is null or p_role not in ('admin','customer') then
    raise exception 'دور غير معروف';
  end if;

  select lower(coalesce(p.email,'')) into v_email
    from public.profiles p where p.id = p_user_id;
  if v_email is null then raise exception 'المستخدم غير موجود'; end if;

  if p_role = 'admin' then
    if v_email = '' or v_email like '%@phone.7store.app' then
      raise exception 'الحساب ده متسجل برقم موبايل من غير إيميل، ومش هيعرف يستلم كود الأمان. ضيفه من خانة «أدمن بالإيميل» بإيميله، أو خليه يسجل بإيميله الأول.';
    end if;
    insert into public.admins(email) values (v_email) on conflict (email) do nothing;
    update public.profiles set role = 'admin' where id = p_user_id;
    perform public.log_admin('ترقية أدمن', jsonb_build_object('email', v_email, 'user_id', p_user_id));
    return jsonb_build_object('ok', true, 'role', 'admin', 'email', v_email);
  end if;

  -- demote
  if lower(v_email) = v_actor then
    raise exception 'ده إيميلك انت. مينفعش تشيل صلاحيتك بنفسك.';
  end if;
  if exists (select 1 from public.admins a where lower(a.email) = v_email)
     and (select count(*) from public.admins) <= 1 then
    raise exception 'ده آخر أدمن في الموقع. ضيف أدمن تاني الأول.';
  end if;
  delete from public.admins a where lower(a.email) = v_email;
  delete from public.admin_otp_sessions s
   where s.user_id = p_user_id or lower(s.email) = v_email;
  update public.profiles set role = 'customer' where id = p_user_id;
  perform public.log_admin('إلغاء أدمن', jsonb_build_object('email', v_email, 'user_id', p_user_id));
  return jsonb_build_object('ok', true, 'role', 'customer', 'email', v_email);
end $function$;

revoke all on function public.admin_set_user_role(uuid, text) from public;
revoke all on function public.admin_set_user_role(uuid, text) from anon;
grant execute on function public.admin_set_user_role(uuid, text) to authenticated;

-- 4) add / remove an admin by email (works before the person has an account,
--    and for accounts that only ever signed in with a phone number)
create or replace function public.admin_add_email(p_email text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare v_email text := lower(trim(coalesce(p_email,'')));
begin
  if not public.is_admin() then raise exception 'غير مصرح'; end if;
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[a-z]{2,}$' then
    raise exception 'اكتب إيميل صحيح';
  end if;
  if v_email like '%@phone.7store.app' then
    raise exception 'ده إيميل داخلي للموبايل، مش إيميل حقيقي';
  end if;
  insert into public.admins(email) values (v_email) on conflict (email) do nothing;
  update public.profiles set role = 'admin' where lower(coalesce(email,'')) = v_email;
  perform public.log_admin('إضافة أدمن بالإيميل', jsonb_build_object('email', v_email));
  return jsonb_build_object('ok', true, 'email', v_email);
end $function$;

create or replace function public.admin_remove_email(p_email text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_email text := lower(trim(coalesce(p_email,'')));
  v_actor text := lower(coalesce(auth.jwt()->>'email',''));
begin
  if not public.is_admin() then raise exception 'غير مصرح'; end if;
  if v_email = '' then raise exception 'اكتب الإيميل'; end if;
  if v_email = v_actor then
    raise exception 'ده إيميلك انت. مينفعش تشيل صلاحيتك بنفسك.';
  end if;
  if not exists (select 1 from public.admins a where lower(a.email) = v_email) then
    raise exception 'الإيميل ده مش أدمن أصلاً';
  end if;
  if (select count(*) from public.admins) <= 1 then
    raise exception 'ده آخر أدمن في الموقع. ضيف أدمن تاني الأول.';
  end if;
  delete from public.admins a where lower(a.email) = v_email;
  delete from public.admin_otp_sessions s where lower(s.email) = v_email;
  update public.profiles set role = 'customer' where lower(coalesce(email,'')) = v_email;
  perform public.log_admin('إلغاء أدمن بالإيميل', jsonb_build_object('email', v_email));
  return jsonb_build_object('ok', true, 'email', v_email);
end $function$;

create or replace function public.admin_list()
returns jsonb
language sql
stable security definer
set search_path to 'public'
as $function$
select coalesce(jsonb_agg(jsonb_build_object('email', a.email) order by a.email), '[]'::jsonb)
  from public.admins a
 where public.is_admin()
$function$;

revoke all on function public.admin_add_email(text) from public;
revoke all on function public.admin_add_email(text) from anon;
revoke all on function public.admin_remove_email(text) from public;
revoke all on function public.admin_remove_email(text) from anon;
revoke all on function public.admin_list() from public;
revoke all on function public.admin_list() from anon;
grant execute on function public.admin_add_email(text) to authenticated;
grant execute on function public.admin_remove_email(text) to authenticated;
grant execute on function public.admin_list() to authenticated;

-- 5) backfill: an admins email that has a profile shows as admin in the panel,
--    and a profile that was marked admin without an admins email stops pretending
update public.profiles p
   set role = 'admin'
 where exists (select 1 from public.admins a where lower(a.email) = lower(coalesce(p.email,'')))
   and p.role is distinct from 'admin';

update public.profiles p
   set role = 'customer'
 where p.role = 'admin'
   and not exists (select 1 from public.admins a where lower(a.email) = lower(coalesce(p.email,'')));

commit;
