-- Admin panel login code: our own code, sent to Telegram and email at the same moment,
-- verified by us instead of Supabase Auth.
--
-- Replaces the Supabase OTP for the email channel only. The Telegram channel
-- (admin_send_phone_code / admin_verify_phone_code) is untouched, and customer signup is untouched.
--
-- The email leg goes through the admin-code-mail edge function (Gmail SMTP, same account as the
-- store's other mail), called with the shared dispatch secret.

alter table public.admin_email_codes
  add column if not exists code_hash        text,
  add column if not exists expires_at       timestamptz,
  add column if not exists attempts         integer not null default 0,
  add column if not exists sent_telegram_at timestamptz,
  add column if not exists sent_email_at    timestamptz;

create or replace function public.admin_request_email_code()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid    uuid := auth.uid();
  v_email  text;
  r        public.admin_email_codes%rowtype;
  v_wait   int;
  v_code   text;
  v_sec    text;
  v_tg     boolean := false;
begin
  if v_uid is null then raise exception 'سجل دخول الأول'; end if;
  v_email := lower(coalesce(auth.jwt()->>'email',''));
  if not exists (select 1 from public.admins a where lower(a.email) = v_email) then
    raise exception 'الحساب ده مش أدمن';
  end if;

  select * into r from public.admin_email_codes where user_id = v_uid;
  if found then
    v_wait := ceil(extract(epoch from (r.last_sent_at + interval '60 seconds' - now())))::int;
    if v_wait > 0 and coalesce(r.code_hash,'') <> '' and r.expires_at > now() then
      return jsonb_build_object('ok', false, 'reused', true, 'retry_in', v_wait,
                                'channels', jsonb_build_array('telegram','email'));
    elsif v_wait > 0 then
      return jsonb_build_object('ok', false, 'reused', true, 'retry_in', v_wait,
                                'channels', jsonb_build_array('telegram','email'));
    end if;
  end if;

  v_code := lpad((floor(random()*1000000))::int::text, 6, '0');

  insert into public.admin_email_codes(user_id, last_sent_at, sends, code_hash, expires_at,
                                       attempts, sent_telegram_at, sent_email_at)
  values (v_uid, now(), 1, encode(extensions.digest(v_code,'sha256'),'hex'),
          now() + interval '10 minutes', 0, now(), now())
  on conflict (user_id) do update
    set last_sent_at      = now(),
        sends             = public.admin_email_codes.sends + 1,
        code_hash         = excluded.code_hash,
        expires_at        = excluded.expires_at,
        attempts          = 0,
        sent_telegram_at  = now(),
        sent_email_at     = now();

  -- Telegram leg: same bot and chat the order alerts already use.
  v_tg := public.tg_notify_admin(
    E'7 Store — كود دخول لوحة التحكم: ' || v_code ||
    E'\nصالح 10 دقايق ولمرة واحدة. الكود بيوصلك على البريد كمان في نفس اللحظة.' ||
    E'\nلو مش انت اللي طلبته، غيّر باسورد حسابك حالًا.'
  );

  -- Email leg: edge function on the same Gmail SMTP account the store already sends from.
  select decrypted_secret into v_sec
    from vault.decrypted_secrets where name = '7store_notification_dispatch';

  if coalesce(v_sec,'') <> '' then
    perform net.http_post(
      url := 'https://sqwwcgvtpbmhsksyrtol.supabase.co/functions/v1/admin-code-mail',
      headers := jsonb_build_object('Content-Type','application/json','x-dispatch-secret',v_sec),
      body := jsonb_build_object('code', v_code, 'email', v_email),
      timeout_milliseconds := 20000
    );
  end if;

  return jsonb_build_object('ok', true, 'retry_in', 60,
                            'channels', jsonb_build_array('telegram','email'),
                            'telegram', v_tg);
end $function$;

create or replace function public.admin_verify_email_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid   uuid := auth.uid();
  v_email text;
  r       public.admin_email_codes%rowtype;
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
  if not exists (select 1 from public.admins a where lower(a.email) = v_email) then
    raise exception 'الحساب ده مش أدمن';
  end if;

  delete from public.admin_email_codes where user_id = v_uid;

  insert into public.admin_otp_sessions(user_id, email, verified_until)
  values (v_uid, v_email, now() + interval '12 hours')
  on conflict (user_id) do update
    set email = excluded.email, verified_until = excluded.verified_until, updated_at = now();

  return jsonb_build_object('ok', true, 'valid_hours', 12);
end $function$;
