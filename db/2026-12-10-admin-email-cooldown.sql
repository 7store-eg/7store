create table if not exists public.admin_email_codes(
  user_id uuid primary key,
  last_sent_at timestamptz not null default now(),
  sends int not null default 0
);

alter table public.admin_email_codes enable row level security;
revoke all on public.admin_email_codes from anon, authenticated;

create or replace function public.admin_request_email_code()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_email text;
  r public.admin_email_codes%rowtype;
  v_wait int;
begin
  if v_uid is null then raise exception 'سجل دخول الأول'; end if;
  v_email := lower(coalesce(auth.jwt()->>'email',''));
  if not exists (select 1 from public.admins a where lower(a.email) = v_email) then
    raise exception 'الحساب ده مش أدمن';
  end if;

  select * into r from public.admin_email_codes where user_id = v_uid;
  if found then
    v_wait := ceil(extract(epoch from (r.last_sent_at + interval '60 seconds' - now())))::int;
    if v_wait > 0 then
      return jsonb_build_object('ok', false, 'reused', true, 'retry_in', v_wait);
    end if;
  end if;

  insert into public.admin_email_codes(user_id, last_sent_at, sends)
  values (v_uid, now(), 1)
  on conflict (user_id) do update set last_sent_at = now(), sends = public.admin_email_codes.sends + 1;

  perform net.http_post(
    url := 'https://sqwwcgvtpbmhsksyrtol.supabase.co/auth/v1/otp',
    body := jsonb_build_object(
      'email', v_email,
      'create_user', false,
      'options', jsonb_build_object('email_redirect_to', 'https://7store.dpdns.org/admin/')
    ),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', 'sb_publishable_zg1pd7on5tF3nU_rcrrZLA_uqDp_1oZ'
    ),
    timeout_milliseconds := 10000
  );

  return jsonb_build_object('ok', true, 'retry_in', 60);
end $function$;

grant execute on function public.admin_request_email_code() to authenticated;
