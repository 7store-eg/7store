-- A signed-in customer could rewrite their own profile row, and that row carries
-- phone_verified. Anyone could have set phone_verified = true with one PATCH and
-- walked through every gate that depends on it. This closes that, and the same
-- guard covers role and blocked.
--
-- SECURITY DEFINER functions owned by postgres (the verification flow, the admin
-- RPCs) keep working: inside them current_user is postgres, not the caller's role.
begin;

create or replace function public.guard_profile_flags() returns trigger
language plpgsql security definer set search_path to 'public' as $fn$
begin
  if current_user in ('postgres', 'service_role', 'supabase_admin') then
    return new;
  end if;

  if new.role is distinct from old.role then
    raise exception 'تغيير نوع الحساب مش مسموح من هنا';
  end if;
  if new.phone_verified is distinct from old.phone_verified then
    raise exception 'تأكيد الرقم بيتم بكود من السيرفر بس';
  end if;
  if new.blocked is distinct from old.blocked then
    raise exception 'حالة الحساب مش بتتغير من هنا';
  end if;

  -- a new number starts unconfirmed
  if public.norm_phone(new.phone) is distinct from public.norm_phone(old.phone) then
    new.phone_verified := false;
  end if;

  return new;
end $fn$;

drop trigger if exists guard_profile_flags_bu on public.profiles;
create trigger guard_profile_flags_bu before update on public.profiles
  for each row execute function public.guard_profile_flags();

commit;
