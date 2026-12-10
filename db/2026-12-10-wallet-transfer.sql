-- Customer to customer wallet transfer, plus an admin transfer with no minimum.
alter table public.wallet_ledger add column if not exists counterpart uuid references auth.users(id);
alter table public.wallet_ledger add column if not exists transfer_id uuid;
create index if not exists wallet_ledger_transfer_idx on public.wallet_ledger(transfer_id);

alter table public.wallet_ledger drop constraint if exists wallet_ledger_kind_check;
alter table public.wallet_ledger add constraint wallet_ledger_kind_check
  check (kind = any (array['topup','order','refund','adjustment','void','transfer_out','transfer_in']));

insert into public.settings(key, value)
values ('wallet', jsonb_build_object('min_transfer', 200))
on conflict (key) do update
  set value = coalesce(public.settings.value, '{}'::jsonb) || jsonb_build_object(
        'min_transfer', coalesce((public.settings.value->>'min_transfer')::numeric, 200));

create or replace function public.wallet_min_transfer()
returns numeric language sql stable security definer set search_path to public
as $fn$
  select coalesce((select (value->>'min_transfer')::numeric from settings where key = 'wallet'), 200);
$fn$;

create or replace function public.admin_wallet_min_transfer(p_amount numeric)
returns jsonb language plpgsql security definer set search_path to public
as $fn$
declare v_old numeric;
begin
  if not public.is_admin() then raise exception 'غير مصرح'; end if;
  if p_amount is null or p_amount < 0 or p_amount > 100000 or p_amount <> round(p_amount,2) then
    raise exception 'اكتب حد أدنى صحيح';
  end if;
  v_old := public.wallet_min_transfer();
  insert into settings(key, value) values ('wallet', jsonb_build_object('min_transfer', p_amount))
  on conflict (key) do update
    set value = coalesce(settings.value,'{}'::jsonb) || jsonb_build_object('min_transfer', p_amount);
  insert into admin_logs(actor, action, details)
  values (lower(coalesce(auth.jwt()->>'email','')), 'wallet_min_transfer',
          jsonb_build_object('old', v_old, 'new', p_amount));
  return jsonb_build_object('ok', true, 'min_transfer', p_amount);
end $fn$;

create or replace function public.wallet_find_recipient(p_query text)
returns jsonb language plpgsql stable security definer set search_path to public
as $fn$
declare v_key text := lower(trim(coalesce(p_query,''))); v_name text;
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', 'unauthorized'); end if;
  if length(v_key) < 6 then return jsonb_build_object('ok', true, 'found', false); end if;
  select coalesce(nullif(name,''), 'عميل') into v_name
    from profiles
   where (lower(coalesce(phone,'')) = v_key or lower(coalesce(email,'')) = v_key)
     and id <> auth.uid()
   order by created_at limit 1;
  if v_name is null then return jsonb_build_object('ok', true, 'found', false); end if;
  return jsonb_build_object('ok', true, 'found', true, 'name', v_name);
end $fn$;

create or replace function public.wallet_transfer(p_to text, p_amount numeric, p_note text default null)
returns jsonb language plpgsql security definer set search_path to public
as $fn$
declare
  v_from uuid := auth.uid();
  v_to uuid; v_min numeric; v_admin boolean;
  v_before numeric; v_after numeric; v_to_before numeric; v_to_after numeric;
  v_key text := lower(trim(coalesce(p_to,'')));
  v_note text := left(trim(coalesce(p_note,'')), 200);
  v_tid uuid := gen_random_uuid();
  v_from_name text; v_to_name text;
begin
  if v_from is null then return jsonb_build_object('ok', false, 'error', 'unauthorized'); end if;
  v_admin := public.is_admin();

  if p_amount is null or p_amount <= 0 or p_amount <> round(p_amount,2) or p_amount > 100000 then
    raise exception 'اكتب مبلغ صحيح';
  end if;
  v_min := public.wallet_min_transfer();
  if not v_admin and p_amount < v_min then
    raise exception 'أقل مبلغ للتحويل % ج.م', round(v_min,2);
  end if;
  if v_key = '' then raise exception 'اكتب رقم أو إيميل المستلم'; end if;

  select id, coalesce(nullif(name,''), phone, email, '') into v_to, v_to_name
    from profiles
   where lower(coalesce(phone,'')) = v_key or lower(coalesce(email,'')) = v_key
   order by created_at limit 1;
  if v_to is null then raise exception 'مفيش حساب بالرقم أو الإيميل ده'; end if;
  if v_to = v_from then raise exception 'مش ممكن تحوّل لنفسك'; end if;

  perform pg_advisory_xact_lock(hashtext(least(v_from::text, v_to::text)));
  perform pg_advisory_xact_lock(hashtext(greatest(v_from::text, v_to::text)));

  select coalesce(sum(amount),0) into v_before from wallet_ledger where user_id = v_from;
  if v_before < p_amount then raise exception 'الرصيد مش كافي: المتاح % ج.م', round(v_before,2); end if;
  select coalesce(sum(amount),0) into v_to_before from wallet_ledger where user_id = v_to;

  v_after := v_before - p_amount;
  v_to_after := v_to_before + p_amount;
  select coalesce(nullif(name,''), phone, email, '') into v_from_name from profiles where id = v_from;

  insert into wallet_ledger(user_id, amount, kind, reason, actor, counterpart, transfer_id)
  values (v_from, -p_amount, 'transfer_out',
          left(coalesce(nullif(v_note,''), 'تحويل إلى ' || coalesce(nullif(v_to_name,''), 'عميل')), 200),
          v_from, v_to, v_tid);

  insert into wallet_ledger(user_id, amount, kind, reason, actor, counterpart, transfer_id)
  values (v_to, p_amount, 'transfer_in',
          left(coalesce(nullif(v_note,''), 'تحويل من ' || coalesce(nullif(v_from_name,''), 'عميل')), 200),
          v_from, v_from, v_tid);

  -- the recipient's phone alert: the customer wallet branch of push-dispatch reads
  -- the amount and the new balance straight off this transfer
  insert into push_events(user_id, kind, reason, detail, transfer_id)
  values (v_to, 'customer', 'wallet_approved',
          left(coalesce(nullif(v_from_name,''),'عميل') || ' حوّل لك ' || round(p_amount,2)::text || ' ج.م', 200), v_tid);

  insert into admin_logs(actor, action, details)
  values (lower(coalesce(auth.jwt()->>'email','')), case when v_admin then 'wallet_transfer_admin' else 'wallet_transfer' end,
          jsonb_build_object('from', v_from, 'to', v_to, 'amount', p_amount,
                             'from_before', v_before, 'from_after', v_after,
                             'to_before', v_to_before, 'to_after', v_to_after,
                             'transfer_id', v_tid, 'note', v_note));

  return jsonb_build_object('ok', true, 'transfer_id', v_tid, 'amount', p_amount,
                            'to_name', v_to_name, 'balance_before', v_before, 'balance_after', v_after);
end $fn$;

grant execute on function public.wallet_min_transfer() to authenticated, anon;
grant execute on function public.wallet_transfer(text, numeric, text) to authenticated;
grant execute on function public.wallet_find_recipient(text) to authenticated;
grant execute on function public.admin_wallet_min_transfer(numeric) to authenticated;
