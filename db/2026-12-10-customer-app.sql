-- Customer app: per-install device token bound to the signed-in customer,
-- and a feed that returns only that customer's own orders.

create table if not exists public.app_customer_tokens (
  token         text primary key,
  user_id       uuid references auth.users(id) on delete cascade,
  label         text,
  active        boolean not null default true,
  last_order_at timestamptz,
  last_seen_at  timestamptz,
  created_at    timestamptz not null default now()
);
create index if not exists app_customer_tokens_user_idx on public.app_customer_tokens(user_id);
alter table public.app_customer_tokens enable row level security;
revoke all on public.app_customer_tokens from anon, authenticated;

-- Bind an install to the caller's account. Requires a signed-in customer JWT.
create or replace function public.app_customer_bind(p_token text, p_label text default null)
returns jsonb
language plpgsql security definer set search_path to public
as $fn$
declare v_uid uuid := auth.uid();
begin
  if p_token is null or length(p_token) < 16 then
    return jsonb_build_object('ok', false, 'error', 'bad_token');
  end if;
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;

  insert into app_customer_tokens(token, user_id, label, active, last_order_at)
  values (p_token, v_uid, left(coalesce(p_label, ''), 80), true, now())
  on conflict (token) do update
    set user_id = excluded.user_id,
        label = coalesce(nullif(excluded.label, ''), app_customer_tokens.label),
        active = true,
        last_order_at = case when app_customer_tokens.user_id is distinct from excluded.user_id
                             then now() else app_customer_tokens.last_order_at end;

  return jsonb_build_object('ok', true);
end $fn$;

-- Detach an install (logout): no more notifications for it.
create or replace function public.app_customer_unbind(p_token text)
returns jsonb
language sql security definer set search_path to public
as $fn$
  update app_customer_tokens set user_id = null, active = false where token = p_token
  returning jsonb_build_object('ok', true);
$fn$;

-- The only thing the customer app polls: this install's own orders, nothing else.
create or replace function public.app_customer_feed(p_token text)
returns jsonb
language plpgsql security definer set search_path to public
as $fn$
declare
  v_uid  uuid;
  v_last timestamptz;
  v_rows jsonb;
  v_max  timestamptz;
begin
  select user_id, last_order_at into v_uid, v_last
    from app_customer_tokens
   where token = p_token and active;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'unauthorized');
  end if;

  update app_customer_tokens set last_seen_at = now() where token = p_token;

  if v_uid is null then
    return jsonb_build_object('ok', true, 'bound', false, 'orders', '[]'::jsonb);
  end if;

  if v_last is null then
    update app_customer_tokens set last_order_at = now() where token = p_token;
    return jsonb_build_object('ok', true, 'bound', true, 'orders', '[]'::jsonb, 'baseline', true);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'ref', o.ref,
           'package', o.package_name,
           'amount', o.price,
           'status', o.status,
           'created_at', o.created_at
         ) order by o.created_at), '[]'::jsonb),
         max(o.created_at)
    into v_rows, v_max
    from orders_base o
   where o.user_id = v_uid
     and o.created_at > v_last
     and o.created_at > now() - interval '7 days';

  update app_customer_tokens
     set last_order_at = greatest(coalesce(v_max, v_last), now() - interval '7 days')
   where token = p_token;

  return jsonb_build_object('ok', true, 'bound', true, 'orders', v_rows);
end $fn$;

revoke all on function public.app_customer_bind(text, text) from anon;
revoke all on function public.app_customer_unbind(text) from anon;
grant execute on function public.app_customer_bind(text, text) to authenticated;
grant execute on function public.app_customer_unbind(text) to authenticated;
grant execute on function public.app_customer_feed(text) to anon, authenticated;
