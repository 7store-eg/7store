-- Approved: the 145 packages that were >= 2000 EGP get price = round(cost * 1.10), kept price_locked.
-- Rows identified as price_locked with price = cost + 100 (set by 2026-12-09-price-cost-plus-100.sql).
update public.packages_base set price = round(cost * 1.10)
 where active and price_locked and cost > 0 and round(price - cost, 2) = 100;
