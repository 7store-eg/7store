-- bring the store back
grant execute on function public.create_order(uuid,text,text,text,text,text,text,jsonb) to authenticated;
grant execute on function public.create_order(uuid,text,text,text,text,text,text,jsonb,text) to authenticated;
grant execute on function public.create_redeem_order(text,text,text,text,text,text,numeric) to authenticated;
grant execute on function public.wallet_order(uuid,text,text,text,text,text,text) to authenticated;
grant insert on public.orders_base to authenticated;
update settings set value = jsonb_build_object('on', false, 'at', now()) where key = 'maintenance';
