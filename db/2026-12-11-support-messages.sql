-- Support form: a visitor writes a message on the site, it is stored here,
-- the admin gets the same kind of alert an order gets, and the admin panel
-- lists it. The owner's phone number is not needed on public pages anymore.
create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique,
  name text,
  contact text not null,
  message text not null,
  page text,
  status text not null default 'new',
  created_at timestamptz not null default now(),
  handled_at timestamptz,
  handled_by text
);
alter table public.support_messages enable row level security;
revoke all on public.support_messages from anon, authenticated;

create sequence if not exists public.support_ref_seq;

create or replace function public.support_submit(p_name text, p_contact text, p_message text, p_page text default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_ref text; v_msg text;
begin
  if length(btrim(coalesce(p_contact,''))) < 5 then raise exception 'اكتب وسيلة تواصل صحيحة'; end if;
  if length(btrim(coalesce(p_message,''))) < 5 then raise exception 'اكتب رسالتك'; end if;
  if length(p_contact) > 200 or length(coalesce(p_name,'')) > 120 or length(p_message) > 4000 then
    raise exception 'البيانات أطول من المسموح';
  end if;
  if (select count(*) from public.support_messages
       where contact = btrim(p_contact) and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'وصلتنا رسائل كتير من نفس الوسيلة، جرب بعد شوية';
  end if;
  v_ref := 'SUP-' || to_char(now(),'YYMMDD') || '-' || lpad(nextval('public.support_ref_seq')::text, 4, '0');
  insert into public.support_messages(ref, name, contact, message, page)
  values (v_ref, nullif(btrim(coalesce(p_name,'')),''), btrim(p_contact), btrim(p_message), nullif(btrim(coalesce(p_page,'')),''));
  v_msg := 'رسالة دعم جديدة — 7 Store' || E'\n'
    || 'المرجع: ' || v_ref || E'\n'
    || 'الاسم: ' || coalesce(nullif(btrim(coalesce(p_name,'')),''),'—') || E'\n'
    || 'التواصل: ' || btrim(p_contact) || E'\n'
    || 'الرسالة: ' || left(btrim(p_message), 500);
  begin
    perform public.tg_notify_admin(v_msg);
  exception when others then null;
  end;
  return jsonb_build_object('ok', true, 'ref', v_ref);
end $$;

create or replace function public.support_admin_list(p_status text default null)
returns setof public.support_messages language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode='42501'; end if;
  return query select * from public.support_messages
    where p_status is null or p_status = '' or status = p_status
    order by created_at desc limit 300;
end $$;

create or replace function public.support_admin_mark(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode='42501'; end if;
  if p_status not in ('new','open','done') then raise exception 'حالة غير معروفة'; end if;
  update public.support_messages
     set status = p_status,
         handled_at = case when p_status = 'done' then now() else handled_at end,
         handled_by = case when p_status = 'done' then coalesce(auth.jwt()->>'email','admin') else handled_by end
   where id = p_id;
end $$;

grant execute on function public.support_submit(text,text,text,text) to anon, authenticated;
grant execute on function public.support_admin_list(text) to authenticated;
grant execute on function public.support_admin_mark(uuid,text) to authenticated;
