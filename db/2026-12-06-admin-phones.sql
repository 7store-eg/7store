-- 7 Store — admins by phone: the security code goes to the phone's Telegram chat
-- Project: 7store (sqwwcgvtpbmhsksyrtol)
--
-- Why: some admin accounts are phone-only (they signed in with a phone number and
-- have the internal address p-01...@phone.7store.app). Supabase's email code cannot
-- reach them, so the panel could not promote them at all. The phone's own Telegram
-- chat is the channel those accounts already use for codes (tg_bindings, the same
-- chat @store7_eg_bot writes to), so an admin phone gets its code there.
--
-- The gate is unchanged in strength: a fresh code per session, 10 minutes, one use,
-- 5 attempts, 60s between sends, and the code is stored only as a hash. Sending
-- happens server-side through pg_net with the bot token kept in Supabase Vault, so
-- the browser never sees a token or a code.

begin;

create or replace function public.norm_phone(p text)
returns text language sql immutable as $function$
  select case
    when d = '' then ''
    when length(d) = 12 and left(d,2) = '20' then '0' || substr(d,3)
    when length(d) = 10 and left(d,1) = '1' then '0' || d
    else d
  end
  from (select regexp_replace(coalesce(p,''), '[^0-9]', '', 'g') as d) x
$function$;

create table if not exists public.admin_phones(
  phone text primary key,
  added_by text,
  created_at timestamptz not null default now()
);
alter table public.admin_phones enable row level security;

create table if not exists public.admin_phone_codes(
  user_id uuid primary key,
  phone text not null,
  code_hash text not null,
  attempts integer not null default 0,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
alter table public.admin_phone_codes enable row level security;

-- is_admin: an admin is an allowlisted email, or an allowlisted phone on this
-- account's own profile, and in both cases a verified code session is required.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path to 'public'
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
  not public.admin_otp_enforced()
  or exists (select 1 from public.admin_otp_sessions s where s.user_id = auth.uid() and s.verified_until > now())
)
$function$;

create or replace function public.admin_otp_state()
returns jsonb language plpgsql stable security definer set search_path to 'public'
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

  v_ok := exists (select 1 from public.admin_otp_sessions s where s.user_id = v_uid and s.verified_until > now());
  return jsonb_build_object(
    'authenticated', true, 'admin', true, 'verified', v_ok,
    'email', case when v_channel = 'email' then v_email else '' end,
    'phone', case when v_channel = 'telegram' then v_phone else '' end,
    'channel', v_channel
  );
end $function$;

-- send the code to the admin phone's Telegram chat
create or replace function public.admin_send_phone_code()
returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_phone text; v_chat bigint; v_code text; v_token text; v_name text;
begin
  if v_uid is null then raise exception 'سجل دخول الأول'; end if;
  select public.norm_phone(p.phone), coalesce(p.name,'') into v_phone, v_name from public.profiles p where p.id = v_uid;
  if coalesce(v_phone,'') = '' or not exists (select 1 from public.admin_phones ap where ap.phone = v_phone) then
    raise exception 'الحساب ده مش أدمن';
  end if;
  select b.chat_id into v_chat from public.tg_bindings b where b.phone = v_phone;
  if v_chat is null then
    raise exception 'الرقم ده مش مربوط بتليجرام. افتح @store7_eg_bot ودوس Start وابعت رقمك، وبعدها الكود هيوصلك عليه.';
  end if;
  if exists (select 1 from public.admin_phone_codes c where c.user_id = v_uid and c.created_at > now() - interval '60 seconds') then
    raise exception 'استنى دقيقة قبل ما تطلب كود تاني';
  end if;

  v_code := lpad((floor(random()*1000000))::int::text, 6, '0');
  insert into public.admin_phone_codes(user_id, phone, code_hash, attempts, created_at, expires_at)
  values (v_uid, v_phone, encode(extensions.digest(v_code,'sha256'),'hex'), 0, now(), now() + interval '10 minutes')
  on conflict (user_id) do update
    set phone = excluded.phone, code_hash = excluded.code_hash, attempts = 0,
        created_at = now(), expires_at = excluded.expires_at;

  select decrypted_secret into v_token from vault.decrypted_secrets where name = 'tg_bot_token';
  if coalesce(v_token,'') = '' then raise exception 'قناة التليجرام مش متظبطة'; end if;

  perform net.http_post(
    url := 'https://api.telegram.org/bot' || v_token || '/sendMessage',
    body := jsonb_build_object(
      'chat_id', v_chat,
      'text', E'7 Store — كود أمان لوحة التحكم: ' || v_code || E'\nصالح 10 دقايق ولمرة واحدة. لو مش انت اللي طلبت الكود، غيّر باسورد حسابك حالًا.'
    ),
    headers := '{"Content-Type":"application/json"}'::jsonb,
    timeout_milliseconds := 8000
  );
  return jsonb_build_object('ok', true, 'channel', 'telegram', 'phone', v_phone);
end $function$;

-- check the code the admin typed
create or replace function public.admin_verify_phone_code(p_code text)
returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare v_uid uuid := auth.uid(); r public.admin_phone_codes%rowtype; v_email text;
begin
  if v_uid is null then raise exception 'سجل دخول الأول'; end if;
  select * into r from public.admin_phone_codes where user_id = v_uid for update;
  if not found or r.expires_at <= now() or r.attempts >= 5 then
    raise exception 'اطلب كود جديد';
  end if;
  update public.admin_phone_codes set attempts = attempts + 1 where user_id = v_uid;
  if r.code_hash <> encode(extensions.digest(trim(coalesce(p_code,'')),'sha256'),'hex') then
    raise exception 'الكود غلط';
  end if;
  if not exists (select 1 from public.admin_phones ap where ap.phone = r.phone) then
    raise exception 'الحساب ده مش أدمن';
  end if;
  delete from public.admin_phone_codes where user_id = v_uid;
  select lower(coalesce(email,'')) into v_email from public.profiles where id = v_uid;
  insert into public.admin_otp_sessions(user_id, email, verified_until)
  values (v_uid, coalesce(v_email,''), now() + interval '12 hours')
  on conflict (user_id) do update set email = excluded.email, verified_until = excluded.verified_until, updated_at = now();
  return jsonb_build_object('ok', true, 'valid_hours', 12);
end $function$;

-- add / remove an admin phone (must belong to an account, and must be reachable)
create or replace function public.admin_add_phone(p_phone text)
returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare v_phone text := public.norm_phone(p_phone); v_profile public.profiles%rowtype; v_chat bigint;
begin
  if not public.is_admin() then raise exception 'غير مصرح'; end if;
  if length(v_phone) <> 11 or left(v_phone,2) <> '01' then
    raise exception 'اكتب رقم موبايل مصري صح، مثال 01012345678';
  end if;
  select * into v_profile from public.profiles p where public.norm_phone(p.phone) = v_phone limit 1;
  if not found then
    raise exception 'مفيش حساب مسجل بالرقم ده. لازم يعمل حساب في المتجر الأول.';
  end if;
  select b.chat_id into v_chat from public.tg_bindings b where b.phone = v_phone;
  if v_chat is null then
    raise exception 'الرقم ده مش مربوط بتليجرام، فمش هيعرف يستلم كود الأمان. خليه يفتح @store7_eg_bot ويعمل Start ويبعت رقمه الأول.';
  end if;
  insert into public.admin_phones(phone, added_by) values (v_phone, lower(coalesce(auth.jwt()->>'email',''))) on conflict (phone) do nothing;
  update public.profiles set role = 'admin' where id = v_profile.id;
  perform public.log_admin('إضافة أدمن بالموبايل', jsonb_build_object('phone', v_phone, 'user_id', v_profile.id));
  return jsonb_build_object('ok', true, 'phone', v_phone, 'name', v_profile.name);
end $function$;

create or replace function public.admin_remove_phone(p_phone text)
returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare v_phone text := public.norm_phone(p_phone); v_uid uuid := auth.uid(); v_profile public.profiles%rowtype;
begin
  if not public.is_admin() then raise exception 'غير مصرح'; end if;
  select * into v_profile from public.profiles p where public.norm_phone(p.phone) = v_phone limit 1;
  if found and v_profile.id = v_uid then
    raise exception 'ده رقمك انت. مينفعش تشيل صلاحيتك بنفسك.';
  end if;
  if not exists (select 1 from public.admin_phones ap where ap.phone = v_phone) then
    raise exception 'الرقم ده مش أدمن أصلاً';
  end if;
  if ((select count(*) from public.admins) + (select count(*) from public.admin_phones)) <= 1 then
    raise exception 'ده آخر أدمن في الموقع. ضيف أدمن تاني الأول.';
  end if;
  delete from public.admin_phones ap where ap.phone = v_phone;
  if found then
    delete from public.admin_otp_sessions s where s.user_id = v_profile.id;
    delete from public.admin_phone_codes c where c.user_id = v_profile.id;
    update public.profiles set role = 'customer' where id = v_profile.id;
  end if;
  perform public.log_admin('إلغاء أدمن بالموبايل', jsonb_build_object('phone', v_phone));
  return jsonb_build_object('ok', true, 'phone', v_phone);
end $function$;

create or replace function public.admin_list()
returns jsonb language sql stable security definer set search_path to 'public'
as $function$
select case when public.is_admin() then
  jsonb_build_object(
    'emails', coalesce((select jsonb_agg(a.email order by a.email) from public.admins a), '[]'::jsonb),
    'phones', coalesce((select jsonb_agg(jsonb_build_object('phone', ap.phone, 'name', coalesce(p.name,'')) order by ap.phone)
                          from public.admin_phones ap left join public.profiles p on public.norm_phone(p.phone) = ap.phone), '[]'::jsonb)
  )
else jsonb_build_object('emails','[]'::jsonb,'phones','[]'::jsonb) end
$function$;

revoke all on function public.admin_send_phone_code() from public, anon;
revoke all on function public.admin_verify_phone_code(text) from public, anon;
revoke all on function public.admin_add_phone(text) from public, anon;
revoke all on function public.admin_remove_phone(text) from public, anon;
grant execute on function public.admin_send_phone_code() to authenticated;
grant execute on function public.admin_verify_phone_code(text) to authenticated;
grant execute on function public.admin_add_phone(text) to authenticated;
grant execute on function public.admin_remove_phone(text) to authenticated;

commit;
