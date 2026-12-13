-- 13 Dec 2026: storefront maintenance mode. Ordering is refused server-side.
revoke execute on function public.create_order(uuid,text,text,text,text,text,text,jsonb) from anon, authenticated, public;
revoke execute on function public.create_order(uuid,text,text,text,text,text,text,jsonb,text) from anon, authenticated, public;
revoke execute on function public.create_redeem_order(text,text,text,text,text,text,numeric) from anon, authenticated, public;
revoke execute on function public.wallet_order(uuid,text,text,text,text,text,text) from anon, authenticated, public;
revoke insert on public.orders_base from anon, authenticated;
insert into settings(key,value) values ('maintenance', jsonb_build_object('on', true, 'at', now()))
on conflict (key) do update set value = jsonb_build_object('on', true, 'at', now());
