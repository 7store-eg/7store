-- Telegram notifications for the store owner: new orders and status changes.
-- Free channel, bot already bound. Sends immediately from the trigger via pg_net.

create table if not exists public.tg_admin_config(
  id int primary key default 1,
  phone text not null,
  updated_at timestamptz not null default now(),
  constraint tg_admin_config_one_row check (id = 1)
);

insert into public.tg_admin_config(id, phone) values (1, '01016311869')
on conflict (id) do update set phone = excluded.phone, updated_at = now();

alter table public.tg_admin_config enable row level security;
revoke all on public.tg_admin_config from anon, authenticated;

create or replace function public.tg_notify_admin(p_text text)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_phone text;
  v_chat bigint;
  v_token text;
begin
  if coalesce(p_text,'') = '' then return false; end if;

  select phone into v_phone from public.tg_admin_config where id = 1;
  if coalesce(v_phone,'') = '' then return false; end if;

  select chat_id into v_chat from public.tg_bindings where phone = v_phone;
  if v_chat is null then return false; end if;

  select decrypted_secret into v_token from vault.decrypted_secrets where name = 'tg_bot_token';
  if coalesce(v_token,'') = '' then return false; end if;

  perform net.http_post(
    url := 'https://api.telegram.org/bot' || v_token || '/sendMessage',
    body := jsonb_build_object('chat_id', v_chat, 'text', p_text, 'disable_web_page_preview', true),
    headers := '{"Content-Type":"application/json"}'::jsonb,
    timeout_milliseconds := 8000
  );
  return true;
end $function$;

revoke all on function public.tg_notify_admin(text) from anon, authenticated;

create or replace function public.tg_order_notify()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_method text;
  v_msg text;
begin
  if exists (select 1 from public.push_suppressed_orders s where s.order_id = new.id) then
    return new;
  end if;

  v_method := case coalesce(new.method,'')
    when 'vodafone' then 'فودافون كاش'
    when 'instapay' then 'إنستاباي'
    when 'wallet' then 'المحفظة'
    else coalesce(nullif(new.method,''),'—')
  end;

  if tg_op = 'INSERT' then
    v_msg := 'أوردر جديد — 7 Store' || E'\n'
      || 'رقم الأوردر: ' || coalesce(new.ref,'—') || E'\n'
      || 'اللعبة: ' || coalesce(new.game_name,'—') || E'\n'
      || 'الباقة: ' || coalesce(new.package_name,'—') || E'\n'
      || 'المبلغ: ' || to_char(coalesce(new.price,0),'FM999999990.00') || ' ج.م' || E'\n'
      || 'العميل: ' || coalesce(nullif(new.customer_name,''),'—') || E'\n'
      || 'الموبايل: ' || coalesce(nullif(new.phone,''),'—') || E'\n'
      || 'الدفع: ' || v_method;
    perform public.tg_notify_admin(v_msg);
    return new;
  end if;

  if new.status is distinct from old.status then
    v_msg := 'تغيير حالة أوردر — 7 Store' || E'\n'
      || 'رقم الأوردر: ' || coalesce(new.ref,'—') || E'\n'
      || 'من: ' || coalesce(old.status,'—') || ' إلى: ' || coalesce(new.status,'—') || E'\n'
      || 'اللعبة: ' || coalesce(new.game_name,'—') || E'\n'
      || 'الباقة: ' || coalesce(new.package_name,'—') || E'\n'
      || 'المبلغ: ' || to_char(coalesce(new.price,0),'FM999999990.00') || ' ج.م' || E'\n'
      || 'الموبايل: ' || coalesce(nullif(new.phone,''),'—') || E'\n'
      || 'الدفع: ' || v_method;
    perform public.tg_notify_admin(v_msg);
  end if;

  return new;
end $function$;

revoke all on function public.tg_order_notify() from anon, authenticated;

drop trigger if exists tg_order_notify_insert on public.orders_base;
create trigger tg_order_notify_insert
  after insert on public.orders_base
  for each row execute function public.tg_order_notify();

drop trigger if exists tg_order_notify_update on public.orders_base;
create trigger tg_order_notify_update
  after update on public.orders_base
  for each row execute function public.tg_order_notify();
