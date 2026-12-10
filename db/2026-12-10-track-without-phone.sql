-- Public order tracking without a phone number.
--
-- The customer types one thing: the tracking code he was given (the order ref) or the
-- order id, and either one resolves the order on its own. The phone check is gone, and
-- the p_phone argument stays in the signature only so older clients that still send it
-- keep working; it is ignored.
--
-- What a stranger sees is unchanged: the short payload below, never cost, never the
-- customer's phone or name.

create or replace function public.get_order(p_ref text, p_phone text default null::text)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare o orders_base; j jsonb; ok boolean; k text := trim(coalesce(p_ref,''));
begin
  if k = '' then return null; end if;

  select * into o
    from orders_base
   where lower(ref) = lower(k)
      or lower(id::text) = lower(k)
   order by created_at desc
   limit 1;
  if not found then return null; end if;

  ok := coalesce(public.is_admin(),false)
        or (auth.uid() is not null and o.user_id = auth.uid());

  j := to_jsonb(o) - case when public.is_admin() then '' else 'cost' end;
  if not ok then
    j := jsonb_build_object(
           'ref', o.ref,
           'status', o.status,
           'game_name', o.game_name,
           'package_name', o.package_name,
           'created_at', o.created_at,
           'updated_at', o.updated_at,
           'price', o.price,
           'discount', o.discount,
           'events', '[]'::jsonb,
           'verified_name', o.verified_name,
           'redeem_result', o.redeem_result);
  end if;
  return j;
end $function$;
