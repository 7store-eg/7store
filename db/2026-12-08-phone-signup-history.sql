-- Phone+password signup: a number with past orders registers normally (Abdo, Dec 8 2026).
-- Removes only the orders_base has_history refusal. Existing-account checks (exists, profile phone) stay.
-- Orders are not reassigned: guest orders stay as they are until that decision is made.
do $m$
declare src text; begin
  select prosrc into src from pg_proc where oid='public.signup_phone_password(text,text)'::regprocedure;
  src := replace(src, $x$if exists (select 1 from public.orders_base where public.norm_phone(phone) = v_phone or public.norm_phone(sender_phone) = v_phone) then return jsonb_build_object('ok',false,'error','has_history'); end if; $x$, '');
  if src like '%orders_base%' then raise exception 'patch did not apply'; end if;
  execute 'create or replace function public.signup_phone_password(p_phone text, p_password text) returns jsonb language plpgsql security definer set search_path to ''public'', ''extensions'' as $f$' || src || '$f$';
end $m$;
