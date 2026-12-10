-- Public order tracking: one field, either the tracking code the customer was given or
-- his in-game Player ID. No phone number, no order number.
--
-- A tracking code resolves to exactly one order. A Player ID may belong to several
-- orders (same player, more than one purchase), and then the caller gets a short list to
-- pick from instead of a guess. What a stranger sees per order is the same short payload
-- get_order already returns: never cost, never the customer's phone or name.

create or replace function public.track_lookup(p_q text)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare k text := trim(coalesce(p_q,'')); o orders_base; v_n int; v_rows jsonb;
begin
  if k = '' then return jsonb_build_object('kind','none'); end if;

  -- 1) the tracking code (the order ref he was given)
  select * into o from orders_base where lower(ref) = lower(k) limit 1;
  if found then
    return jsonb_build_object('kind','order','order',public.get_order(o.ref));
  end if;

  -- 2) the game Player ID
  select count(*) into v_n
    from orders_base
   where coalesce(trim(player_id),'') <> ''
     and lower(trim(player_id)) = lower(k);
  if v_n = 0 then return jsonb_build_object('kind','none'); end if;

  if v_n = 1 then
    select * into o from orders_base
     where lower(trim(player_id)) = lower(k)
     order by created_at desc limit 1;
    return jsonb_build_object('kind','order','order',public.get_order(o.ref));
  end if;

  select jsonb_agg(jsonb_build_object(
           'ref', t.ref,
           'game_name', t.game_name,
           'package_name', t.package_name,
           'status', t.status,
           'created_at', t.created_at
         ) order by t.created_at desc)
    into v_rows
    from (select ref, game_name, package_name, status, created_at
            from orders_base
           where lower(trim(player_id)) = lower(k)
           order by created_at desc
           limit 20) t;

  return jsonb_build_object('kind','list','player_id',k,'orders',coalesce(v_rows,'[]'::jsonb));
end $function$;
