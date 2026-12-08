-- Reverse WhatsApp verification (what KAFAN runs): the customer sends a pre-filled message to the store's
-- WhatsApp number, a Cloud API webhook delivers it, and code + sender number are matched. No outbound template.
-- OFF by default: needs verification_config.enabled, 'whatsapp_inbound' in channels, and wa_business_number set.
alter table verification_config add column if not exists wa_business_number text;       -- digits only, e.g. 20155xxxxxxx
alter table verification_config add column if not exists wa_inbound_text text not null default E'أكد أنني بدأت هذه العملية بنفسي من 7store.dpdns.org\nرمز العملية: {code}';

create table if not exists wa_proofs(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  phone text not null,
  code text not null,
  status text not null default 'pending' check (status in ('pending','verified','expired')),
  attempts int not null default 0,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  verified_at timestamptz
);
create unique index if not exists wa_proofs_code_pending on wa_proofs(code) where status='pending';
create index if not exists wa_proofs_user on wa_proofs(user_id, created_at desc);
alter table wa_proofs enable row level security;

create or replace function finish_phone_proof(p_uid uuid, p_phone text) returns int language plpgsql security definer set search_path to 'public' as $$
declare linked int:=0; c verification_config%rowtype;
begin
  select * into c from verification_config where id=1;
  update profiles set phone_verified=true where id=p_uid;
  if c.link_orders_on_verify then
    update orders_base set user_id=p_uid where user_id is null and (norm_phone(phone)=p_phone or norm_phone(sender_phone)=p_phone);
    get diagnostics linked = row_count;
  end if;
  return linked;
end $$;

create or replace function start_whatsapp_proof() returns jsonb language plpgsql security definer set search_path to 'public','extensions' as $$
declare uid uuid:=auth.uid(); c verification_config%rowtype; ph text; pcode text; alpha text:='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i int;
begin
  if uid is null then return jsonb_build_object('ok',false,'error','not_signed_in'); end if;
  select * into c from verification_config where id=1;
  if not c.enabled or not ('whatsapp_inbound' = any(c.channels)) then return jsonb_build_object('ok',false,'error','disabled'); end if;
  if coalesce(c.wa_business_number,'')='' then return jsonb_build_object('ok',false,'error','whatsapp_not_configured'); end if;
  select norm_phone(phone) into ph from profiles where id=uid;
  if coalesce(ph,'')='' then return jsonb_build_object('ok',false,'error','no_phone'); end if;
  if exists(select 1 from profiles where id=uid and phone_verified) then return jsonb_build_object('ok',true,'already',true); end if;
  if (select count(*) from wa_proofs where user_id=uid and created_at>now()-interval '1 hour')>=6 then return jsonb_build_object('ok',false,'error','too_many'); end if;
  if (select count(*) from wa_proofs where phone=ph and created_at>now()-interval '1 hour')>=10 then return jsonb_build_object('ok',false,'error','too_many'); end if;
  update wa_proofs set status='expired' where user_id=uid and status='pending';
  loop
    pcode := '7S';
    for i in 1..6 loop pcode := pcode || substr(alpha, 1+floor(random()*length(alpha))::int, 1); end loop;
    exit when not exists(select 1 from wa_proofs where wa_proofs.code=pcode and status='pending');
  end loop;
  insert into wa_proofs(user_id,phone,code,expires_at) values(uid,ph,pcode,now()+make_interval(mins=>c.code_ttl_minutes));
  return jsonb_build_object('ok',true,'code',pcode,'expires_minutes',c.code_ttl_minutes,
    'wa_number',c.wa_business_number,'message',replace(c.wa_inbound_text,'{code}',pcode));
end $$;

create or replace function whatsapp_proof_status() returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce((select jsonb_build_object('status',case when status='pending' and expires_at<=now() then 'expired' else status end)
    from wa_proofs where user_id=auth.uid() order by created_at desc limit 1), jsonb_build_object('status','none')) $$;

-- Called by the wa-webhook function (service role) for each inbound text message.
create or replace function wa_receive(p_from text, p_text text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare cd text; r wa_proofs%rowtype; from_phone text:=norm_phone(p_from); linked int;
begin
  cd := (regexp_match(upper(coalesce(p_text,'')), '7S[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}'))[1];
  if cd is null then return jsonb_build_object('ok',false,'why','no_code'); end if;
  select * into r from wa_proofs where code=cd and status='pending' for update;
  if not found then return jsonb_build_object('ok',false,'why','unknown_code'); end if;
  if r.expires_at<=now() then update wa_proofs set status='expired' where id=r.id; return jsonb_build_object('ok',false,'why','expired'); end if;
  if r.phone is distinct from from_phone then
    update wa_proofs set attempts=attempts+1, status=case when attempts+1>=3 then 'expired' else status end where id=r.id;
    return jsonb_build_object('ok',false,'why','sender_mismatch');
  end if;
  update wa_proofs set status='verified', verified_at=now() where id=r.id;
  linked := finish_phone_proof(r.user_id, r.phone);
  return jsonb_build_object('ok',true,'orders_linked',linked);
end $$;

revoke all on function finish_phone_proof(uuid,text), wa_receive(text,text) from public, anon, authenticated;
grant execute on function finish_phone_proof(uuid,text), wa_receive(text,text) to service_role;
revoke all on function start_whatsapp_proof(), whatsapp_proof_status() from public, anon;
grant execute on function start_whatsapp_proof(), whatsapp_proof_status() to authenticated;
