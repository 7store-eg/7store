-- App order feed: lets the Android app poll for new orders without FCM.
-- Token lives in public.app_device_tokens; the APK carries one token.

create table if not exists public.app_device_tokens (
  token         text primary key,
  label         text,
  active        boolean not null default true,
  last_order_at timestamptz,
  last_seen_at  timestamptz,
  created_at    timestamptz not null default now()
);

alter table public.app_device_tokens enable row level security;
revoke all on public.app_device_tokens from anon, authenticated;

create or replace function public.app_order_feed(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_last  timestamptz;
  v_rows  jsonb;
  v_max   timestamptz;
begin
  select last_order_at into v_last
    from app_device_tokens
   where token = p_token and active;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;

  update app_device_tokens set last_seen_at = now() where token = p_token;

  if v_last is null then
    update app_device_tokens set last_order_at = now() where token = p_token;
    return jsonb_build_object('ok', true, 'orders', '[]'::jsonb, 'baseline', true);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'ref', o.ref,
           'package', o.package_name,
           'amount', o.price,
           'customer', coalesce(nullif(o.customer_name, ''), o.phone, ''),
           'phone', coalesce(o.phone, ''),
           'method', o.method,
           'status', o.status,
           'created_at', o.created_at
         ) order by o.created_at), '[]'::jsonb),
         max(o.created_at)
    into v_rows, v_max
    from orders_base o
   where o.created_at > v_last
     and o.created_at > now() - interval '2 hours'
     and not exists (
       select 1 from push_suppressed_orders s where s.order_id = o.id
     );

  update app_device_tokens
     set last_order_at = greatest(coalesce(v_max, v_last), now() - interval '2 hours')
   where token = p_token;

  return jsonb_build_object('ok', true, 'orders', v_rows);
end $$;

revoke all on function public.app_order_feed(text) from public;
grant execute on function public.app_order_feed(text) to anon, authenticated;
