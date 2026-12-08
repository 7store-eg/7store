-- Supabase security advisor (2026-12-06 email): RLS disabled on three public tables,
-- readable by the publishable (anon) key that ships in the store's JavaScript.
-- Applied to project sqwwcgvtpbmhsksyrtol on 2026-12-08 22:37 Cairo.
--
-- Contents when it was fixed:
--   player_names           1 row   (game player_id + player name + source)
--   push_suppressed_orders 5 rows  (order id, order ref, suppression reason)
--   package_art_defaults   12 rows (game slug -> default package art URL)
--
-- anon had SELECT only (no insert/update/delete grants) on all three.
-- None of them is read by the storefront, the app or the admin panel client-side,
-- so RLS with no anon policy is safe; the admin keeps access through is_admin().

alter table public.player_names            enable row level security;
alter table public.push_suppressed_orders  enable row level security;
alter table public.package_art_defaults    enable row level security;

create policy admin_read on public.player_names           for select to authenticated using (is_admin());
create policy admin_read on public.push_suppressed_orders for select to authenticated using (is_admin());
create policy admin_read on public.package_art_defaults   for select to authenticated using (is_admin());

-- Deliberately NOT changed: the public.orders and public.packages views are
-- SECURITY DEFINER on purpose. orders filters to (user_id = auth.uid() or is_admin())
-- and masks cost unless admin; packages masks cost unless admin and applies the
-- first-order discount. anon has no grant on the orders view; packages is the
-- storefront catalog and needs to stay readable. Switching them to security_invoker
-- would break the storefront because orders_base / packages_base are not granted to anon.
