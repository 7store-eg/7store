-- Phone ownership verification (email / telegram / whatsapp). ALL OFF by default.
-- Nothing in the live signup calls these. Turn on: update verification_config set enabled=true, ...
create table if not exists verification_config(
  id int primary key default 1 check (id=1),
  enabled boolean not null default false,
  channels text[] not null default '{email}',           -- subset of email, telegram, whatsapp
  require_on_signup boolean not null default false,     -- read by the signup card when it is wired
  link_orders_on_verify boolean not null default false, -- attach null-user orders after a phone-proving code
  code_ttl_minutes int not null default 10,
  wa_template text not null default 'signup_code',      -- approved Cloud API authentication template
  wa_lang text not null default 'ar',
  wa_phone_number_id text                               -- Cloud API sender id; token lives in function secrets
);
insert into verification_config(id) values (1) on conflict do nothing;
alter table verification_config enable row level security;

create table if not exists phone_verifications(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  phone text not null,
  channel text not null check (channel in ('email','telegram','whatsapp')),
  destination text not null,
  code_hash text not null,
  send_code text,                       -- plaintext only until sent, then nulled
  status text not null default 'queued' check (status in ('queued','sending','sent','failed','verified','expired')),
  attempts int not null default 0,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  expires_at timestamptz not null,
  verified_at timestamptz,
  error text
);
create index if not exists phone_verifications_user_idx on phone_verifications(user_id, created_at desc);
alter table phone_verifications enable row level security;

create or replace function verification_status() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object('enabled',enabled,'channels',channels,'require_on_signup',require_on_signup) from verification_config where id=1 $$;

create or replace function request_phone_verification(p_channel text default null, p_email text default null) returns jsonb
language plpgsql security definer set search_path to 'public','extensions','net' as $$
declare c verification_config%rowtype; uid uuid:=auth.uid(); ph text; ch text; dest text; code text; vid uuid; sec text;
begin
  if uid is null then return jsonb_build_object('ok',false,'error','not_signed_in'); end if;
  select * into c from verification_config where id=1;
  if not c.enabled then return jsonb_build_object('ok',false,'error','disabled'); end if;
  select norm_phone(phone) into ph from profiles where id=uid;
  if coalesce(ph,'')='' then return jsonb_build_object('ok',false,'error','no_phone'); end if;
  if exists(select 1 from profiles where id=uid and phone_verified) then return jsonb_build_object('ok',true,'already',true); end if;
  ch := coalesce(p_channel,(c.channels)[1]);
  if not (ch = any(c.channels)) then return jsonb_build_object('ok',false,'error','channel_off'); end if;
  if exists(select 1 from phone_verifications where user_id=uid and created_at>now()-interval '60 seconds') then return jsonb_build_object('ok',false,'error','wait'); end if;
  if (select count(*) from phone_verifications where user_id=uid and created_at>now()-interval '1 hour')>=5 then return jsonb_build_object('ok',false,'error','too_many'); end if;
  if (select count(*) from phone_verifications where phone=ph and created_at>now()-interval '1 hour')>=8 then return jsonb_build_object('ok',false,'error','too_many'); end if;
  if ch='email' then
    dest := lower(trim(coalesce(p_email,'')));
    if dest !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return jsonb_build_object('ok',false,'error','bad_email'); end if;
  elsif ch='telegram' then
    select chat_id::text into dest from tg_bindings where phone=ph;
    if dest is null then return jsonb_build_object('ok',false,'error','telegram_not_linked'); end if;
  else
    if c.wa_phone_number_id is null then return jsonb_build_object('ok',false,'error','whatsapp_not_configured'); end if;
    dest := '2'||ph;   -- 20 1xxxxxxxxx, no plus
  end if;
  update phone_verifications set status='expired', send_code=null where user_id=uid and status in ('queued','sending','sent');
  code := lpad((floor(random()*1000000))::int::text,6,'0');
  insert into phone_verifications(user_id,phone,channel,destination,code_hash,send_code,expires_at)
  values(uid,ph,ch,dest,encode(digest(code,'sha256'),'hex'),code,now()+make_interval(mins=>c.code_ttl_minutes)) returning id into vid;
  select decrypted_secret into sec from vault.decrypted_secrets where name='7store_notification_dispatch';
  perform net.http_post(url:='https://sqwwcgvtpbmhsksyrtol.supabase.co/functions/v1/verify-dispatch',
    headers:=jsonb_build_object('Content-Type','application/json','x-dispatch-secret',sec), body:='{}'::jsonb, timeout_milliseconds:=30000);
  return jsonb_build_object('ok',true,'channel',ch,'expires_minutes',c.code_ttl_minutes);
end $$;

create or replace function check_phone_verification(p_code text) returns jsonb
language plpgsql security definer set search_path to 'public','extensions' as $$
declare uid uuid:=auth.uid(); r phone_verifications%rowtype; c verification_config%rowtype; linked int:=0; proves boolean;
begin
  if uid is null then return jsonb_build_object('ok',false,'error','not_signed_in'); end if;
  select * into r from phone_verifications where user_id=uid and status in ('queued','sending','sent') order by created_at desc limit 1 for update;
  if not found then return jsonb_build_object('ok',false,'error','no_code'); end if;
  if r.expires_at<=now() then update phone_verifications set status='expired', send_code=null where id=r.id; return jsonb_build_object('ok',false,'error','expired'); end if;
  if r.attempts>=5 then update phone_verifications set status='expired', send_code=null where id=r.id; return jsonb_build_object('ok',false,'error','too_many_attempts'); end if;
  update phone_verifications set attempts=attempts+1 where id=r.id;
  if r.code_hash <> encode(digest(trim(coalesce(p_code,'')),'sha256'),'hex') then return jsonb_build_object('ok',false,'error','wrong_code','left',4-r.attempts); end if;
  update phone_verifications set status='verified', verified_at=now(), send_code=null where id=r.id;
  proves := r.channel in ('telegram','whatsapp');   -- email proves the mailbox, not the number
  select * into c from verification_config where id=1;
  if proves then
    update profiles set phone_verified=true where id=uid;
    if c.link_orders_on_verify then
      update orders_base set user_id=uid where user_id is null and (norm_phone(phone)=r.phone or norm_phone(sender_phone)=r.phone);
      get diagnostics linked = row_count;
    end if;
  end if;
  return jsonb_build_object('ok',true,'channel',r.channel,'phone_proved',proves,'orders_linked',linked);
end $$;

create or replace function claim_verification_sends(p_limit int default 10) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare ids uuid[];
begin
  update phone_verifications set status='expired', send_code=null where status in ('queued','sending','sent') and expires_at<now();
  select array_agg(id) into ids from (select id from phone_verifications where status='queued' order by created_at limit least(greatest(p_limit,1),20) for update skip locked) x;
  update phone_verifications set status='sending' where id=any(coalesce(ids,'{}'));
  return coalesce((select jsonb_agg(jsonb_build_object('id',id,'channel',channel,'destination',destination,'code',send_code,'phone',phone)) from phone_verifications where id=any(coalesce(ids,'{}'))),'[]'::jsonb)
         || '[]'::jsonb;
end $$;

create or replace function finish_verification_send(p_id uuid, p_ok boolean, p_error text default null) returns void language sql security definer set search_path to 'public' as $$
  update phone_verifications set status=case when p_ok then 'sent' else 'failed' end, sent_at=case when p_ok then now() end,
    send_code=case when p_ok then null else send_code end, error=left(p_error,300) where id=p_id $$;

revoke all on function claim_verification_sends(int), finish_verification_send(uuid,boolean,text) from public, anon, authenticated;
revoke all on function request_phone_verification(text,text), check_phone_verification(text) from public, anon;
grant execute on function request_phone_verification(text,text), check_phone_verification(text) to authenticated;
grant execute on function verification_status() to anon, authenticated;
grant execute on function claim_verification_sends(int), finish_verification_send(uuid,boolean,text) to service_role;
