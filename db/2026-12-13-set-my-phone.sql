-- A customer sets their own number before confirming it.
-- Needed for the Google and Facebook sign-ins: those accounts arrive with a verified
-- email and no phone, and the confirmation flow can only start once a number is on
-- the profile. This never confirms anything: phone_verified stays false until the code
-- comes back through check_phone_verification.
begin;

create or replace function public.set_my_phone(p_phone text)
returns jsonb language plpgsql security definer set search_path to 'public' as $fn$
declare
  v_uid uuid := auth.uid();
  v_phone text := public.norm_phone(p_phone);
  v_verified boolean;
begin
  if v_uid is null then raise exception 'سجل دخول الأول'; end if;
  if v_phone is null or v_phone !~ '^01[0125][0-9]{8}$' then
    raise exception 'اكتب رقم مصري صح، مثال 01012345678';
  end if;

  select coalesce(phone_verified, false) into v_verified from public.profiles where id = v_uid;
  if v_verified then
    raise exception 'رقمك متأكد بالفعل. لو عايز تغيّره كلّم الدعم.';
  end if;

  if exists (select 1 from public.profiles where id <> v_uid and public.norm_phone(phone) = v_phone) then
    raise exception 'الرقم ده مربوط بحساب تاني. سجل دخول بالرقم ده بدل كده.';
  end if;

  update public.profiles set phone = v_phone, phone_verified = false where id = v_uid;

  insert into public.admin_logs(actor, actor_id, action, details)
  values (lower(coalesce(auth.jwt()->>'email','')), v_uid, 'set_phone',
          jsonb_build_object('phone', v_phone, 'at', now()));

  return jsonb_build_object('ok', true, 'phone', v_phone, 'verified', false);
end $fn$;

revoke execute on function public.set_my_phone(text) from anon, public;
grant execute on function public.set_my_phone(text) to authenticated;

commit;
