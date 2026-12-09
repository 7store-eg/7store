-- Customer notice when an admin approves a wallet top-up: Web Push (existing customer path) + email.
-- No payment number, transfer ref or phone is ever put in the notice.

-- one event per (top-up, reason): the admin "new top-up" event and the customer "approved" event can coexist
drop index if exists public.push_wallet_event_once;
create unique index if not exists push_wallet_event_once on public.push_events (wallet_topup_id, reason) where wallet_topup_id is not null;

create table if not exists public.wallet_mail_queue (
  id uuid primary key default gen_random_uuid(),
  topup_id uuid not null unique references public.wallet_topups(id),
  user_id uuid not null references auth.users(id),
  status text not null default 'pending' check (status in ('pending','sending','sent','skipped','failed','unknown')),
  created_at timestamptz not null default now(),
  attempted_at timestamptz,
  finished_at timestamptz
);
alter table public.wallet_mail_queue enable row level security;

create or replace function public.queue_wallet_approved() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if new.kind = 'topup' and new.topup_id is not null then
    insert into push_events(wallet_topup_id, user_id, kind, reason) values (new.topup_id, new.user_id, 'customer', 'wallet_approved') on conflict do nothing;
    insert into wallet_mail_queue(topup_id, user_id) values (new.topup_id, new.user_id) on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists queue_wallet_approved on public.wallet_ledger;
create trigger queue_wallet_approved after insert on public.wallet_ledger for each row execute function public.queue_wallet_approved();

create or replace function public.claim_wallet_mail(p_limit integer default 10) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare ids uuid[];
begin
  update wallet_mail_queue set status='unknown' where status='sending' and attempted_at < now() - interval '5 minutes';
  -- phone-only accounts have a placeholder address: nothing to send to
  update wallet_mail_queue q set status='skipped', finished_at=now()
   where q.status='pending' and not exists (select 1 from auth.users u where u.id=q.user_id and u.email is not null and u.email not like '%@phone.7store.app');
  select array_agg(id) into ids from (select id from wallet_mail_queue where status='pending' order by created_at limit least(greatest(p_limit,1),20) for update skip locked) x;
  update wallet_mail_queue set status='sending', attempted_at=now() where id = any(coalesce(ids,'{}'));
  return coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'email', u.email, 'amount', w.amount,
            'balance', (select coalesce(sum(l.amount),0) from wallet_ledger l where l.user_id=q.user_id)))
     from wallet_mail_queue q join auth.users u on u.id=q.user_id join wallet_topups w on w.id=q.topup_id where q.id = any(coalesce(ids,'{}'))), '[]'::jsonb);
end $$;

create or replace function public.finish_wallet_mail(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if p_status not in ('sent','skipped','failed') then raise exception 'bad status %', p_status; end if;
  update wallet_mail_queue set status=p_status, finished_at=now() where id=p_id;
end $$;

-- push claim: the wallet payload now carries the current balance too
create or replace function public.claim_push_deliveries(p_limit integer default 15) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare ids uuid[];
begin
  update notification_deliveries set status='unknown' where channel='push' and status='sending' and attempted_at < now() - interval '5 minutes';
  select array_agg(id) into ids from (select id from notification_deliveries where channel='push' and status='pending' order by id limit least(greatest(p_limit,1),20) for update skip locked) x;
  update notification_deliveries set status='sending', attempted_at=now() where id = any(coalesce(ids,'{}'));
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'delivery', to_jsonb(d), 'event', to_jsonb(e), 'subscription', s.subscription,
      'wallet', case when w.id is not null then jsonb_build_object('amount', w.amount,
                 'balance', (select coalesce(sum(l.amount),0) from wallet_ledger l where l.user_id=w.user_id)) end,
      'order', jsonb_build_object('ref', o.ref,'game', o.game_name,'package', o.package_name,'amount', o.price - coalesce(o.discount,0),'method', o.method,'status', o.status)))
    from notification_deliveries d
    join push_events e on e.id=d.event_id
    left join orders_base o on o.id=e.order_id
    left join wallet_topups w on w.id=e.wallet_topup_id
    left join push_subscriptions s on s.id=d.subscription_id
    where d.id = any(coalesce(ids,'{}'))), '[]'::jsonb);
end $$;

do $$ declare f text; begin
  foreach f in array array['claim_wallet_mail(integer)','finish_wallet_mail(uuid,text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
  revoke all on function public.queue_wallet_approved() from public, anon, authenticated;
end $$;
