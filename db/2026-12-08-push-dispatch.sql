-- 2026-12-08 push-dispatch: give push its own claim, stop the old dispatcher
-- from taking push rows, and schedule the new function.
--
-- Why: notification-dispatch only sends push to subscriptions whose site_scope
-- is the old surge.sh or github.io host, so every subscription made on the live
-- domain was skipped. It also cannot be patched (it is deployed as a compiled
-- bundle), so push moves to a new function, push-dispatch.

-- 1. Claim push deliveries only.
create or replace function public.claim_push_deliveries(p_limit integer default 15)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare ids uuid[];
begin
  update notification_deliveries set status = 'unknown'
   where channel = 'push' and status = 'sending' and attempted_at < now() - interval '5 minutes';

  select array_agg(id) into ids from (
    select id from notification_deliveries
     where channel = 'push' and status = 'pending'
     order by id
     limit least(greatest(p_limit, 1), 20)
     for update skip locked
  ) x;

  update notification_deliveries set status = 'sending', attempted_at = now()
   where id = any(coalesce(ids, '{}'));

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'delivery', to_jsonb(d),
      'event', to_jsonb(e),
      'subscription', s.subscription,
      'wallet', case when w.id is not null then jsonb_build_object('amount', w.amount) end,
      'order', jsonb_build_object(
        'ref', o.ref,
        'game', o.game_name,
        'package', o.package_name,
        'amount', o.price - coalesce(o.discount, 0),
        'method', o.method,
        'status', o.status
      )
    ))
    from notification_deliveries d
    join push_events e on e.id = d.event_id
    left join orders_base o on o.id = e.order_id
    left join wallet_topups w on w.id = e.wallet_topup_id
    left join push_subscriptions s on s.id = d.subscription_id
    where d.id = any(coalesce(ids, '{}'))
  ), '[]'::jsonb);
end $$;

revoke all on function public.claim_push_deliveries(integer) from public;
revoke all on function public.claim_push_deliveries(integer) from anon;
revoke all on function public.claim_push_deliveries(integer) from authenticated;
grant execute on function public.claim_push_deliveries(integer) to service_role;

-- 2. Report the outcome of one delivery.
create or replace function public.finish_push_delivery(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if p_status not in ('sent', 'skipped', 'failed') then
    raise exception 'bad status %', p_status;
  end if;
  update notification_deliveries set status = p_status, finished_at = now() where id = p_id;
end $$;

revoke all on function public.finish_push_delivery(uuid, text) from public;
revoke all on function public.finish_push_delivery(uuid, text) from anon;
revoke all on function public.finish_push_delivery(uuid, text) from authenticated;
grant execute on function public.finish_push_delivery(uuid, text) to service_role;

-- 3. A push service that answers 404/410 means the device is gone.
create or replace function public.drop_push_subscription(p_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  delete from push_subscriptions where id = p_id;
end $$;

revoke all on function public.drop_push_subscription(uuid) from public;
revoke all on function public.drop_push_subscription(uuid) from anon;
revoke all on function public.drop_push_subscription(uuid) from authenticated;
grant execute on function public.drop_push_subscription(uuid) to service_role;

-- 4. The old dispatcher keeps creating push deliveries (that is how an event
--    becomes a delivery) but must not claim them any more.
do $$
declare d text;
begin
  d := pg_get_functiondef('public.claim_notifications'::regproc);
  d := replace(d,
    'set status=''unknown'' where status=''sending''',
    'set status=''unknown'' where status=''sending'' and channel<>''push''');
  d := replace(d,
    'where status=''pending'' order by id',
    'where status=''pending'' and channel<>''push'' order by id');
  execute d;
end $$;

-- 5. Run push-dispatch every minute with the same shared secret.
do $$
begin
  if exists (select 1 from cron.job where jobname = 'push-dispatch') then
    perform cron.unschedule('push-dispatch');
  end if;
end $$;

select cron.schedule(
  'push-dispatch',
  '* * * * *',
  $cmd$
  select net.http_post(
    url := 'https://sqwwcgvtpbmhsksyrtol.supabase.co/functions/v1/push-dispatch',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-dispatch-secret', (select decrypted_secret from vault.decrypted_secrets where name = '7store_notification_dispatch')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
  $cmd$
);
