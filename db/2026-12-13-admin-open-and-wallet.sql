-- Open the admin panel for the two admin identities, Telegram-only codes, wallet powers with audit.
-- Email OTP stays off (net.http_post email leg removed). Every code is bound to the login session.

begin;

-- 1) Admin login code: Telegram only, no email leg.
create or replace function public.admin_request_email_code()
returns jsonb language plpgsql security definer set search_path to 'public' as $fn$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_phone text;
  r public.admin_email_codes%rowtype;
  v_wait int;
  v_code text;
  v_tg boolean := false;
  v_is_email_admin boolean := false;
  v_is_phone_admin boolean := false;
begin
  if v_uid is null then raise exception 'سجل دخول الأول'; end if;
  v_email := lower(coalesce(auth.jwt()->>'email',''));
  select public.norm_phone(p.phone) into v_phone from public.profiles p where p.id = v_uid;

  v_is_email_admin := exists (select 1 from public.admins a where lower(a.email) = v_email);
  v_is_phone_admin := v_phone is not null
    and exists (select 1 from public.admin_phones ap where ap.phone = v_phone);

  if not (v_is_email_admin or v_is_phone_admin) then
    raise exception 'الحساب ده مش أدمن';
  end if;

  select * into r from public.admin_email_codes where user_id = v_uid;
  if found then
    v_wait := ceil(extract(epoch from (r.last_sent_at + interval '60 seconds' - now())))::int;
    if v_wait > 0 then
      return jsonb_build_object('ok', false, 'reused', true, 'retry_in', v_wait,
                                'channels', jsonb_build_array('telegram'));
    end if;
  end if;

  v_code := lpad((floor(random()*1000000))::int::text, 6, '0');

  insert into public.admin_email_codes(user_id, last_sent_at, sends, code_hash, expires_at,
                                       attempts, sent_telegram_at, sent_email_at)
  values (v_uid, now(), 1, encode(extensions.digest(v_code,'sha256'),'hex'),
          now() + interval '10 minutes', 0, now(), null)
  on conflict (user_id) do update
    set last_sent_at = now(),
        sends = public.admin_email_codes.sends + 1,
        code_hash = excluded.code_hash,
        expires_at = excluded.expires_at,
        attempts = 0,
        sent_telegram_at = now(),
        sent_email_at = null;

  v_tg := public.tg_notify_admin(
    E'7 Store - كود دخول لوحة التحكم: ' || v_code ||
    E'\nصالح 10 دقايق ولمرة واحدة. الكود ده على تليجرام بس.' ||
    E'\nالحساب: ' || coalesce(nullif(v_email,''), v_phone, '') ||
    E'\nلو مش انت اللي طلبته، غيّر الباسورد حالًا.'
  );

  return jsonb_build_object('ok', true, 'retry_in', 60,
                            'channels', jsonb_build_array('telegram'), 'telegram', v_tg);
end $fn$;

-- 2) Verify: accept either admin identity, bind the code to this login session.
create or replace function public.admin_verify_email_code(p_code text)
returns jsonb language plpgsql security definer set search_path to 'public' as $fn$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_phone text;
  r public.admin_email_codes%rowtype;
  v_sid text;
begin
  if v_uid is null then raise exception 'سجل دخول الأول'; end if;
  select * into r from public.admin_email_codes where user_id = v_uid for update;
  if not found or coalesce(r.code_hash,'') = '' or r.expires_at <= now() or r.attempts >= 5 then
    raise exception 'اطلب كود جديد';
  end if;
  update public.admin_email_codes set attempts = attempts + 1 where user_id = v_uid;
  if r.code_hash <> encode(extensions.digest(trim(coalesce(p_code,'')),'sha256'),'hex') then
    raise exception 'الكود غلط';
  end if;

  v_email := lower(coalesce(auth.jwt()->>'email',''));
  select public.norm_phone(p.phone) into v_phone from public.profiles p where p.id = v_uid;

  if not (
    exists (select 1 from public.admins a where lower(a.email) = v_email)
    or (v_phone is not null and exists (select 1 from public.admin_phones ap where ap.phone = v_phone))
  ) then
    raise exception 'الحساب ده مش أدمن';
  end if;

  v_sid := nullif(auth.jwt()->>'session_id','');
  if v_sid is null then raise exception 'الجلسة مش معروفة، سجل دخول تاني'; end if;

  delete from public.admin_email_codes where user_id = v_uid;
  insert into public.admin_otp_sessions(user_id, email, verified_until, session_id)
  values (v_uid, v_email, now() + interval '2 hours', v_sid)
  on conflict (user_id) do update
    set email = excluded.email, verified_until = excluded.verified_until,
        session_id = excluded.session_id, updated_at = now();

  insert into public.admin_logs(actor, actor_id, action, details)
  values (v_email, v_uid, 'admin_login_otp',
          jsonb_build_object('phone', v_phone, 'session_id', v_sid, 'at', now()));

  return jsonb_build_object('ok', true, 'valid_hours', 2);
end $fn$;

-- 3) Wallet powers: add, deduct and refund, each one on the ledger with actor, reason and time.
create or replace function public.admin_wallet_change(p_user uuid, p_amount numeric, p_reason text, p_kind text default 'adjustment')
returns jsonb language plpgsql security definer set search_path to 'public' as $fn$
declare
  v_before numeric; v_after numeric; v_reason text := trim(coalesce(p_reason,''));
  v_kind text := case when coalesce(p_kind,'') in ('adjustment','refund','deduct','topup') then p_kind else 'adjustment' end;
  v_ip text;
  v_email text := lower(coalesce(auth.jwt()->>'email',''));
begin
  if not public.is_admin() then raise exception 'غير مصرح'; end if;
  if p_amount is null or p_amount = 0 or p_amount <> round(p_amount,2) or abs(p_amount) > 100000 then
    raise exception 'اكتب مبلغ صحيح';
  end if;
  if length(v_reason) < 5 then raise exception 'اكتب سبب واضح للمبلغ'; end if;

  perform 1 from profiles where id = p_user for update;
  if not found then raise exception 'العميل غير موجود'; end if;

  select coalesce(sum(amount),0) into v_before from wallet_ledger where user_id = p_user;
  v_after := v_before + p_amount;
  if v_after < 0 then
    raise exception 'الخصم أكبر من الرصيد: المتاح % ج.م', round(v_before,2);
  end if;

  insert into wallet_ledger(user_id, amount, kind, reason, actor)
  values (p_user, p_amount, v_kind, left(v_reason,500), auth.uid());

  begin
    v_ip := coalesce(nullif(current_setting('request.headers',true),'')::jsonb->>'x-forwarded-for','');
  exception when others then v_ip := ''; end;

  insert into admin_logs(actor, actor_id, ip, action, details)
  values (v_email, auth.uid(), v_ip, 'wallet_' || v_kind,
          jsonb_build_object('user', p_user, 'amount', p_amount, 'kind', v_kind,
                             'reason', left(v_reason,500),
                             'balance_before', v_before, 'balance_after', v_after,
                             'session_id', coalesce(auth.jwt()->>'session_id',''),
                             'at', now()));

  if abs(p_amount) >= 10000 then
    perform public.tg_notify_admin(
      'تعديل رصيد كبير: ' || p_amount || ' جنيه (' || v_kind || ') للعميل ' || p_user ||
      ' — ' || left(v_reason,120) || ' — ' || coalesce(nullif(v_email,''),'حساب موبايل'));
  end if;

  return jsonb_build_object('ok', true, 'before', v_before, 'after', v_after, 'kind', v_kind);
end $fn$;

-- 4) Grants: only the signed-in admin can reach these, and is_admin() is checked inside each one.
grant execute on function public.admin_request_email_code() to authenticated;
grant execute on function public.admin_verify_email_code(text) to authenticated;
grant execute on function public.admin_wallet_change(uuid, numeric, text, text) to authenticated;
grant execute on function public.admin_wallet_change(uuid, numeric, text) to authenticated;
grant execute on function public.admin_wallet_accounts(text) to authenticated;
grant execute on function public.admin_wallet_history(uuid) to authenticated;
grant execute on function public.admin_wallet_balances() to authenticated;
grant execute on function public.admin_wallet_void(uuid, text) to authenticated;
grant execute on function public.admin_otp_state() to authenticated;
grant execute on function public.log_admin(text, jsonb) to authenticated;

-- 5) Open the panel.
update public.settings
   set value = jsonb_build_object('locked', false,
                                  'at', now(),
                                  'note', 'opened for the two admins after the 13 Dec incident: Telegram code + session binding + wallet audit')
 where key = 'admin_lock';

commit;
