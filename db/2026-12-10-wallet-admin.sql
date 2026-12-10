-- Wallet control from the admin panel: open an account, add or deduct money with a
-- reason, and void a transfer that was added by mistake.
--
-- The ledger stays append-only (wallet_immutable blocks every update and delete), so a
-- void is a reversing row plus a wallet_voids record that keeps who voided it, when and
-- why. Balance is always sum(wallet_ledger.amount), so the reversal fixes the balance by
-- itself and the original row stays in the history marked as voided.
-- Every manual change and every void also lands in admin_logs with the amount, the reason
-- and the balance before and after.

-- the ledger only knew topup/order/refund/adjustment; a void is its own kind so the
-- history shows the reversal for what it is instead of another adjustment
alter table public.wallet_ledger drop constraint if exists wallet_ledger_kind_check;
alter table public.wallet_ledger add constraint wallet_ledger_kind_check
  check (kind in ('topup','order','refund','adjustment','void'));

create table if not exists public.wallet_voids(
  ledger_id          uuid primary key references public.wallet_ledger(id),
  reversed_ledger_id uuid not null references public.wallet_ledger(id),
  voided_by          uuid not null,
  voided_at          timestamptz not null default now(),
  reason             text
);
alter table public.wallet_voids enable row level security;

-- ---- pick an account: name, email, phone, balance, last movement
create or replace function public.admin_wallet_accounts(p_query text default '')
returns jsonb
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare v_q text := trim(coalesce(p_query,'')); v_out jsonb;
begin
  if not public.is_admin() then raise exception 'غير مصرح'; end if;

  select coalesce(jsonb_agg(x order by (x->>'balance')::numeric desc, x->>'name'), '[]'::jsonb)
    into v_out
  from (
    select jsonb_build_object(
             'id', p.id::text,
             'name', coalesce(nullif(trim(p.name),''),'عميل'),
             'email', coalesce(p.email,''),
             'phone', coalesce(p.phone,''),
             'balance', coalesce((select sum(l.amount) from wallet_ledger l where l.user_id=p.id),0),
             'last', (select max(l.created_at) from wallet_ledger l where l.user_id=p.id)
           ) as x
      from profiles p
     where v_q = ''
        or p.name  ilike '%'||v_q||'%'
        or p.email ilike '%'||v_q||'%'
        or p.phone ilike '%'||v_q||'%'
     order by p.created_at desc
     limit 40
  ) t;

  return v_out;
end $function$;

-- ---- one account: balance plus its history, with the voids marked
create or replace function public.admin_wallet_history(p_user uuid)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare v_out jsonb; v_bal numeric; v_name text; v_mail text; v_phone text;
begin
  if not public.is_admin() then raise exception 'غير مصرح'; end if;

  select coalesce(nullif(trim(p.name),''),'عميل'), coalesce(p.email,''), coalesce(p.phone,'')
    into v_name, v_mail, v_phone
    from profiles p where p.id = p_user;
  if not found then raise exception 'العميل غير موجود'; end if;

  select coalesce(sum(l.amount),0) into v_bal from wallet_ledger l where l.user_id = p_user;

  select coalesce(jsonb_agg(x order by x->>'created_at' desc), '[]'::jsonb) into v_out
  from (
    select jsonb_build_object(
             'id', l.id::text,
             'amount', l.amount,
             'kind', l.kind,
             'reason', coalesce(l.reason,''),
             'created_at', l.created_at,
             'actor', coalesce(ap.email,''),
             'order_id', l.order_id,
             'topup_id', l.topup_id,
             'voided_at', v.voided_at,
             'voided_by', coalesce(vp.email,''),
             'reversal_of', v2.ledger_id::text
           ) as x
      from wallet_ledger l
      left join wallet_voids v  on v.ledger_id = l.id
      left join profiles vp     on vp.id = v.voided_by
      left join wallet_voids v2 on v2.reversed_ledger_id = l.id
      left join profiles ap     on ap.id = l.actor
     where l.user_id = p_user
     order by l.created_at desc
     limit 300
  ) t;

  return jsonb_build_object('id', p_user::text, 'name', v_name, 'email', v_mail,
                            'phone', v_phone, 'balance', v_bal, 'rows', v_out);
end $function$;

-- ---- add or deduct, with the balance before and after written to the admin log
create or replace function public.admin_wallet_change(p_user uuid, p_amount numeric, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare v_before numeric; v_after numeric; v_reason text := trim(coalesce(p_reason,''));
begin
  if not public.is_admin() then raise exception 'غير مصرح'; end if;
  if p_amount is null or p_amount = 0 or p_amount <> round(p_amount,2) or abs(p_amount) > 100000 then
    raise exception 'اكتب مبلغ صحيح';
  end if;
  if length(v_reason) < 5 then raise exception 'اكتب سبب واضح للمبلغ'; end if;

  perform 1 from profiles where id = p_user for update;
  if not found then raise exception 'العميل غير موجود'; end if;

  select coalesce(sum(amount),0) into v_before from wallet_ledger where user_id = p_user;
  v_after := v_before + p_amount;
  if v_after < 0 then
    raise exception 'الخصم أكبر من الرصيد: المتاح % ج.م', round(v_before,2);
  end if;

  insert into wallet_ledger(user_id, amount, kind, reason, actor)
  values (p_user, p_amount, 'adjustment', left(v_reason,500), auth.uid());

  insert into admin_logs(actor, action, details)
  values (lower(coalesce(auth.jwt()->>'email','')), 'wallet_adjust',
          jsonb_build_object('user', p_user, 'amount', p_amount, 'reason', left(v_reason,500),
                             'balance_before', v_before, 'balance_after', v_after));

  return jsonb_build_object('ok', true, 'before', v_before, 'after', v_after);
end $function$;

-- ---- void a transfer: reverse its effect, keep the row and mark it voided
create or replace function public.admin_wallet_void(p_ledger_id uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare v_row public.wallet_ledger; v_before numeric; v_after numeric; v_new uuid;
        v_reason text := trim(coalesce(p_reason,''));
begin
  if not public.is_admin() then raise exception 'غير مصرح'; end if;
  if length(v_reason) < 5 then raise exception 'اكتب سبب واضح للإلغاء'; end if;

  select * into v_row from wallet_ledger where id = p_ledger_id;
  if not found then raise exception 'الحركة مش موجودة'; end if;
  if exists (select 1 from wallet_voids where ledger_id = p_ledger_id) then
    raise exception 'الحركة دي ملغية بالفعل';
  end if;
  if exists (select 1 from wallet_voids where reversed_ledger_id = p_ledger_id) then
    raise exception 'دي حركة إلغاء، مش ينفع تتلغي';
  end if;
  if v_row.kind not in ('adjustment','topup') then
    raise exception 'ينفع تلغي إضافة يدوية أو شحن محفظة بس';
  end if;

  perform 1 from profiles where id = v_row.user_id for update;
  select coalesce(sum(amount),0) into v_before from wallet_ledger where user_id = v_row.user_id;
  v_after := v_before - v_row.amount;
  if v_after < 0 then
    raise exception 'الرصيد لا يكفي للإلغاء: العميل صرف جزء من المبلغ، المتاح % ج.م', round(v_before,2);
  end if;

  insert into wallet_ledger(user_id, amount, kind, reason, actor)
  values (v_row.user_id, -v_row.amount, 'void', left('إلغاء حركة: '||v_reason,500), auth.uid())
  returning id into v_new;

  insert into wallet_voids(ledger_id, reversed_ledger_id, voided_by, reason)
  values (p_ledger_id, v_new, auth.uid(), left(v_reason,500));

  insert into admin_logs(actor, action, details)
  values (lower(coalesce(auth.jwt()->>'email','')), 'wallet_void',
          jsonb_build_object('user', v_row.user_id, 'ledger', p_ledger_id,
                             'amount', v_row.amount, 'kind', v_row.kind,
                             'reason', left(v_reason,500),
                             'balance_before', v_before, 'balance_after', v_after));

  return jsonb_build_object('ok', true, 'before', v_before, 'after', v_after);
end $function$;

-- ---- balances at a glance for the other admin lists (customers, users)
create or replace function public.admin_wallet_balances()
returns jsonb
language sql
stable security definer
set search_path to 'public'
as $function$
  select coalesce(jsonb_agg(jsonb_build_object(
           'user_id', p.id::text,
           'phone', coalesce(p.phone,''),
           'email', coalesce(p.email,''),
           'balance', b.bal
         )), '[]'::jsonb)
    from (select user_id, sum(amount) as bal from wallet_ledger group by 1 having sum(amount) <> 0) b
    join profiles p on p.id = b.user_id
   where public.is_admin();
$function$;
