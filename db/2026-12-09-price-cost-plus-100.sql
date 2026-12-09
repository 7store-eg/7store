-- Approved rule: every active package priced >= 2000 EGP gets price = cost + 100, price_locked so syncs keep it.
update public.packages_base set price = cost + 100, price_locked = true where active and price >= 2000 and cost > 0;
