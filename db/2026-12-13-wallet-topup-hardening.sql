-- 13 Dec 2026: harden the wallet top-up request flow.
alter table public.wallet_topups add column if not exists proof_url text;

drop function if exists public.wallet_request(numeric, text, text);

create or replace function public.wallet_request(p_amount numeric, p_sender text, p_ref text, p_proof text default null)
returns uuid language plpgsql security definer set search_path to 'public' as $function$
declare v uuid;
begin
  if auth.uid() is null then raise exception 'سجل دخولك الأول'; end if;
  if exists(select 1 from profiles where id=auth.uid() and blocked) then raise exception 'الخدمة غير متاحة'; end if;
  perform 1 from profiles where id=auth.uid() for update;
  if p_amount is null or p_amount<>round(p_amount,2) or p_amount<=0 or p_amount>10000 then
    raise exception 'أقصى مبلغ لطلب الشحن 10,000 جنيه. لو محتاج أكتر كلم الدعم';
  end if;
  if p_sender !~ '^01[0-9]{9}$' or length(trim(p_ref))<4 or length(p_ref)>120 then
    raise exception 'راجع المبلغ ورقم التحويل والرقم المرجعي';
  end if;
  if p_proof is not null and p_proof !~ '^[0-9a-zA-Z/_.-]{8,200}$' then raise exception 'صورة التحويل غير صحيحة'; end if;
  if exists(select 1 from wallet_topups where user_id=auth.uid() and status='pending' and transfer_ref=trim(p_ref)) then
    select id into v from wallet_topups where user_id=auth.uid() and status='pending' and transfer_ref=trim(p_ref) limit 1;
    return v;
  end if;
  if exists(select 1 from wallet_topups where user_id=auth.uid() and status='pending') then
    raise exception 'عندك طلب شحن لسه تحت المراجعة. استنى ردنا عليه قبل ما تبعت طلب جديد';
  end if;
  if (select count(*) from wallet_topups where user_id=auth.uid() and created_at>now()-interval '24 hours')>=3 then
    raise exception 'وصلت الحد الأقصى لطلبات الشحن في اليوم. جرب تاني بكرة أو كلم الدعم';
  end if;
  insert into wallet_topups(user_id,amount,sender_phone,transfer_ref,proof_url)
  values(auth.uid(),p_amount,p_sender,trim(p_ref),nullif(trim(coalesce(p_proof,'')),'')) returning id into v;
  return v;
end $function$;

create or replace function public.wallet_adjust(p_user uuid, p_amount numeric, p_reason text)
returns void language plpgsql security definer set search_path to 'public' as $function$
begin
if not public.is_admin() then raise exception 'غير مصرح';end if;
if p_amount is null or p_amount=0 or p_amount<>round(p_amount,2) or abs(p_amount)>100000 or length(trim(coalesce(p_reason,'')))<5 then raise exception 'اكتب مبلغ صحيح وسبب واضح';end if;
perform 1 from profiles where id=p_user for update;if not found then raise exception 'العميل غير موجود';end if;
if coalesce((select sum(amount) from wallet_ledger where user_id=p_user),0)+p_amount<0 then raise exception 'الرصيد لا يكفي';end if;
insert into wallet_ledger(user_id,amount,kind,reason,actor) values(p_user,p_amount,'adjustment',left(p_reason,500),auth.uid());
if abs(p_amount)>=10000 then
  perform public.tg_notify_admin('تعديل رصيد كبير: '||p_amount||' جنيه للعميل '||p_user||' — '||left(coalesce(p_reason,''),120));
end if;
end $function$;
