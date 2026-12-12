-- The customer's "طلباتي" page reads the orders view, and the view runs with
-- the caller's rights. The caller had no privilege on the underlying table,
-- so the query failed and the page showed zero orders for everyone.
-- Grant the columns the view needs, never the cost column: RLS still limits
-- every customer to their own rows, and cost stays hidden from them.
grant select (id, ref, user_id, game_slug, game_name, package_id, package_name, unit,
              player_id, server, price, customer_name, phone, method, status, idem,
              admin_note, events, created_at, updated_at, sender_phone,
              payment_proof_url, device, coupon_code, discount)
  on public.orders_base to authenticated;
