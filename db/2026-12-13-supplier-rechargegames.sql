-- RechargeGames supplier API — test path only.
--
-- The supplier opened API access on our account (ticket T-10053). This adds the
-- key storage, a switch that stays off, and one path that can only ever place a
-- TEST order ("test": true): free, never delivered, no alert to them, and it
-- finishes on its own after about ten seconds. Nothing here can place a real
-- order or touch a customer's wallet.
--
-- Calls leave from the database through pg_net, so the key never goes near the
-- browser: it lives in a table no API role can read.
--
-- pg_net is asynchronous: a request queued inside a transaction is only sent
-- when that transaction commits, so the answer cannot be waited for in the same
-- call. The pattern is therefore call → id, then poll the id.

-- earlier drafts of these returned the body directly; pg_net cannot wait inside
-- the transaction, so they now return a request id and the panel polls it.
drop function if exists public.supplier_ping();
drop function if exists public.supplier_catalog(text);
drop function if exists public.supplier_test_order(text, text, text, text);
drop function if exists public.supplier_http(text, text, jsonb);
drop function if exists public.supplier_key(text);

create table if not exists public.supplier_api_config (
  provider    text primary key,
  base_url    text not null,
  api_key     text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.supplier_api_config enable row level security;
revoke all on public.supplier_api_config from anon, authenticated, public;

-- the key itself is NOT in this file: this repo is public. It is set once,
-- out of band, with:
--   update public.supplier_api_config set api_key = '<key>', updated_at = now()
--    where provider = 'rechargegames';
insert into public.supplier_api_config (provider, base_url, api_key)
values ('rechargegames', 'https://api.rechargegame.games', '')
on conflict (provider) do update set base_url = excluded.base_url, updated_at = now();

-- the switch: off means no real order can ever be placed through the supplier
insert into public.settings (key, value)
values ('supplier_live', jsonb_build_object('on', false, 'at', now(), 'note', 'off until the owner funds the account and approves going live'))
on conflict (key) do nothing;

create or replace function public.supplier_live_on()
returns boolean language sql security definer set search_path = public as $$
  select coalesce((select (value->>'on')::boolean from public.settings where key = 'supplier_live'), false);
$$;
grant execute on function public.supplier_live_on() to authenticated;

-- ---------------------------------------------------------------------------
-- the call itself, no gate: only the functions below may run it
-- ---------------------------------------------------------------------------
create or replace function public.supplier_call_raw(
  p_method text,
  p_path   text,
  p_body   jsonb default null
) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  v_key  text;
  v_base text;
begin
  select api_key, base_url into v_key, v_base from public.supplier_api_config where provider = 'rechargegames';
  if v_key is null or v_key = '' then
    raise exception 'مفتاح المورد مش متسجل' using errcode = '55000';
  end if;

  if upper(p_method) = 'GET' then
    return net.http_get(
      url := v_base || p_path,
      headers := jsonb_build_object('X-API-Key', v_key, 'Accept', 'application/json'),
      timeout_milliseconds := 20000
    );
  end if;

  return net.http_post(
    url := v_base || p_path,
    body := coalesce(p_body, '{}'::jsonb),
    headers := jsonb_build_object('X-API-Key', v_key, 'Content-Type', 'application/json', 'Accept', 'application/json'),
    timeout_milliseconds := 20000
  );
end $$;
revoke all on function public.supplier_call_raw(text, text, jsonb) from anon, authenticated, public;

create or replace function public.supplier_result_raw(p_id bigint)
returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object(
           'http_status', status_code,
           'body', case when content is null or content = '' then null else content::jsonb end,
           'raw', content,
           'error', error_msg
         )
    from net._http_response where id = p_id;
$$;
revoke all on function public.supplier_result_raw(bigint) from anon, authenticated, public;

-- ---------------------------------------------------------------------------
-- admin-facing
-- ---------------------------------------------------------------------------
create or replace function public.supplier_ping()
returns bigint language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return public.supplier_call_raw('GET', '/v1/ping', null);
end $$;
grant execute on function public.supplier_ping() to authenticated;

create or replace function public.supplier_catalog(p_game text)
returns bigint language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return public.supplier_call_raw('GET', '/v1/products?game=' || coalesce(p_game, ''), null);
end $$;
grant execute on function public.supplier_catalog(text) to authenticated;

create or replace function public.supplier_test_order(
  p_product_key text,
  p_player_id   text,
  p_region      text default null,
  p_buyer_ref   text default null
) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  v_body jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if coalesce(btrim(p_product_key), '') = '' then
    raise exception 'product_key مطلوب' using errcode = '22023';
  end if;

  -- the API wants the product name as well as the key, even when the key is exact
  v_body := jsonb_build_object(
    'product', coalesce(nullif(btrim(split_part(p_product_key, '/', 4)), ''), p_product_key),
    'product_key', p_product_key,
    'player_id', p_player_id,
    'quantity', 1,
    'test', true
  );
  if p_region is not null and btrim(p_region) <> '' then v_body := v_body || jsonb_build_object('region', p_region); end if;
  if p_buyer_ref is not null and btrim(p_buyer_ref) <> '' then v_body := v_body || jsonb_build_object('buyer_ref', p_buyer_ref); end if;

  return public.supplier_call_raw('POST', '/v1/orders', v_body);
end $$;
grant execute on function public.supplier_test_order(text, text, text, text) to authenticated;

-- poll any supplier request by the id the calls above returned
create or replace function public.supplier_result(p_id bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return coalesce(public.supplier_result_raw(p_id), jsonb_build_object('pending', true));
end $$;
grant execute on function public.supplier_result(bigint) to authenticated;

-- ---------------------------------------------------------------------------
-- the live path exists but is refused while the switch is off, and it is not
-- wired to anything in the store yet
-- ---------------------------------------------------------------------------
create or replace function public.supplier_live_order(
  p_product_key text,
  p_player_id   text,
  p_region      text default null,
  p_buyer_ref   text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if not public.supplier_live_on() then
    raise exception 'الربط الحقيقي مقفول (supplier_live = off)' using errcode = '55000';
  end if;
  raise exception 'الطلب الحقيقي لسه مش مبني — الوضع التجريبي بس' using errcode = '55000';
end $$;
revoke all on function public.supplier_live_order(text, text, text, text) from anon, authenticated, public;

select 'config rows: ' || count(*)::text as a from public.supplier_api_config;
select 'supplier_live: ' || public.supplier_live_on()::text as b;
