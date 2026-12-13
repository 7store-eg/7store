-- Two admins only, structurally enforced.
-- Identities: es12233566@gmail.com (email) and 01027003721 (phone, profile "محمد").
-- Nothing in the app or the API can create, grant or remove admin. Manual DB action only.

begin;

-- 1) the third admin identity goes away
delete from public.admin_phones where public.norm_phone(phone) = '01016311869';
update public.profiles set role = 'customer'
 where id = '0768d9ac-aafd-42e3-91a3-36b3808ce9a2' and role = 'admin';

-- 2) his own profile is not blocked
update public.profiles set blocked = false
 where id = '059cbde2-81a7-4694-97f0-ff895d619041';

-- 3) exactly one email and one phone row may exist
create or replace function public.guard_admin_tables() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if tg_table_name = 'admins' and (select count(*) from public.admins) > 1 then
    raise exception 'أدمن واحد بس من الإيميل. التغيير يدوي من قاعدة البيانات بس.';
  end if;
  if tg_table_name = 'admin_phones' and (select count(*) from public.admin_phones) > 1 then
    raise exception 'رقم أدمن واحد بس. التغيير يدوي من قاعدة البيانات بس.';
  end if;
  return new;
end $$;
drop trigger if exists guard_admins_count on public.admins;
create trigger guard_admins_count after insert or update on public.admins
  for each row execute function public.guard_admin_tables();
drop trigger if exists guard_admin_phones_count on public.admin_phones;
create trigger guard_admin_phones_count after insert or update on public.admin_phones
  for each row execute function public.guard_admin_tables();

-- 4) a profile can only carry role=admin if it is one of the two admin identities
create or replace function public.guard_admin_role() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if new.role = 'admin' then
    if not (
      exists (select 1 from public.admins a where lower(a.email) = lower(coalesce(new.email,'')))
      or exists (select 1 from public.admin_phones ap where ap.phone = public.norm_phone(new.phone))
    ) then
      raise exception 'الحساب ده مش من هويات الأدمن. مفيش ترقية من التطبيق.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists guard_admin_role_biu on public.profiles;
create trigger guard_admin_role_biu before insert or update of role, email, phone on public.profiles
  for each row execute function public.guard_admin_role();

-- 5) fail closed: if the admin set is not exactly these two, nobody is admin
create or replace function public.admin_set_ok() returns boolean
language sql stable security definer set search_path to 'public' as $$
  select (select count(*) from public.admins) = 1
     and (select count(*) from public.admin_phones) = 1
     and exists (select 1 from public.admins a where lower(a.email) = 'es12233566@gmail.com')
     and exists (select 1 from public.admin_phones ap where ap.phone = '01027003721')
     and (select count(*) from public.profiles where role = 'admin') = 2;
$$;

-- 6) is_admin(): same lock + OTP rules, plus the integrity check
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path to 'public' as $$
select public.admin_set_ok()
and coalesce((select (value->>'locked')::boolean from public.settings where key='admin_lock' limit 1), false) = false
and (
  exists (select 1 from public.admins a where lower(a.email) = lower(coalesce(auth.jwt()->>'email','')))
  or exists (select 1 from public.admin_phones ap join public.profiles p on p.id = auth.uid() where ap.phone = public.norm_phone(p.phone))
)
and (
  public.admin_otp_exempt()
  or not public.admin_otp_enforced()
  or exists (select 1 from public.admin_otp_sessions s
              where s.user_id = auth.uid() and s.verified_until > now()
                and coalesce(s.session_id,'') <> ''
                and s.session_id = coalesce(auth.jwt()->>'session_id',''))
);
$$;

-- 7) no admin grant or removal from the app or the API
create or replace function public.admin_set_user_role(p_user_id uuid, p_role text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  raise exception 'تغيير صلاحيات الأدمن بقى يدوي من قاعدة البيانات بس.';
end $$;
create or replace function public.admin_add_email(p_email text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  raise exception 'إضافة أدمن بقيت يدوية من قاعدة البيانات بس.';
end $$;
create or replace function public.admin_add_phone(p_phone text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  raise exception 'إضافة أدمن بقيت يدوية من قاعدة البيانات بس.';
end $$;
create or replace function public.admin_remove_email(p_email text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  raise exception 'شيل صلاحية الأدمن بقى يدوي من قاعدة البيانات بس.';
end $$;
create or replace function public.admin_remove_phone(p_phone text) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
begin
  raise exception 'شيل صلاحية الأدمن بقى يدوي من قاعدة البيانات بس.';
end $$;
revoke execute on function public.admin_set_user_role(uuid,text) from anon, authenticated, public;
revoke execute on function public.admin_add_email(text) from anon, authenticated, public;
revoke execute on function public.admin_add_phone(text) from anon, authenticated, public;
revoke execute on function public.admin_remove_email(text) from anon, authenticated, public;
revoke execute on function public.admin_remove_phone(text) from anon, authenticated, public;

-- 8) every admin action records who, when and from which IP
alter table public.admin_logs add column if not exists actor_id uuid;
alter table public.admin_logs add column if not exists ip text;
create or replace function public.log_admin(p_action text, p_details jsonb DEFAULT NULL::jsonb)
returns void language plpgsql security definer set search_path to 'public' as $$
declare v_ip text;
begin
  if not public.is_admin() then return; end if;
  begin
    v_ip := split_part(coalesce(current_setting('request.headers', true),'{}')::json->>'x-forwarded-for','',1);
  exception when others then v_ip := null; end;
  insert into public.admin_logs (actor, actor_id, ip, action, details)
  values (coalesce(auth.jwt()->>'email',''), auth.uid(), v_ip, left(p_action,120), p_details);
end $$;

commit;
