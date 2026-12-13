-- One switch the owner flips himself: the store goes into maintenance and comes back
-- without a deploy. Nothing about it can be flipped by anyone but an admin, and every
-- flip is written to admin_logs with who, when and from which address.
begin;

insert into public.settings(key, value)
values ('maintenance', jsonb_build_object('on', true, 'at', now(), 'by', 'system',
        'note', 'closed after the 13 Dec wallet incident'))
on conflict (key) do nothing;

-- what the pages read: public, tiny, no customer data
create or replace function public.maintenance_state()
returns jsonb language sql stable security definer set search_path to 'public' as $fn$
  select jsonb_build_object(
    'on', coalesce((value->>'on')::boolean, false),
    'at', value->>'at',
    'note', value->>'note'
  ) from public.settings where key = 'maintenance';
$fn$;
grant execute on function public.maintenance_state() to anon, authenticated;

-- the switch itself
create or replace function public.admin_maintenance_set(p_on boolean, p_note text default '')
returns jsonb language plpgsql security definer set search_path to 'public' as $fn$
declare
  v_ip text;
  v_mail text := lower(coalesce(auth.jwt()->>'email',''));
  v_phone text;
  v_state jsonb;
begin
  if not public.is_admin() then raise exception 'غير مصرح'; end if;
  if p_on is null then raise exception 'حدد الحالة'; end if;

  select public.norm_phone(phone) into v_phone from public.profiles where id = auth.uid();

  begin
    v_ip := coalesce(nullif(current_setting('request.headers',true),'')::jsonb->>'x-forwarded-for','');
  exception when others then v_ip := ''; end;
  v_ip := split_part(v_ip, ',', 1);

  update public.settings
     set value = jsonb_build_object('on', p_on, 'at', now(),
                                    'by', coalesce(nullif(v_mail,''), v_phone, 'admin'),
                                    'note', left(coalesce(p_note,''), 200))
   where key = 'maintenance'
   returning value into v_state;

  insert into public.admin_logs(actor, actor_id, ip, action, details)
  values (v_mail, auth.uid(), v_ip,
          case when p_on then 'maintenance_on' else 'maintenance_off' end,
          jsonb_build_object('on', p_on, 'note', left(coalesce(p_note,''),200),
                             'phone', v_phone, 'session_id', coalesce(auth.jwt()->>'session_id',''),
                             'at', now()));

  return v_state;
end $fn$;
grant execute on function public.admin_maintenance_set(boolean, text) to authenticated;

-- who flipped it, when
create or replace function public.admin_maintenance_log(p_limit integer default 20)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $fn$
begin
  if not public.is_admin() then raise exception 'غير مصرح'; end if;
  return coalesce((
    select jsonb_agg(x order by x->>'at' desc)
    from (
      select jsonb_build_object('action', action, 'actor', actor, 'ip', ip,
                                'note', details->>'note', 'at', created_at) as x
      from public.admin_logs
      where action in ('maintenance_on', 'maintenance_off')
      order by created_at desc
      limit least(coalesce(p_limit, 20), 100)
    ) t
  ), '[]'::jsonb);
end $fn$;
grant execute on function public.admin_maintenance_log(integer) to authenticated;

-- while the store is closed, no order can be created by anyone but an admin
create or replace function public.guard_orders_maintenance() returns trigger
language plpgsql security definer set search_path to 'public' as $fn$
declare v_on boolean;
begin
  select coalesce((value->>'on')::boolean, false) into v_on
    from public.settings where key = 'maintenance';
  if not coalesce(v_on, false) then return new; end if;
  if coalesce(public.is_admin(), false) then return new; end if;
  raise exception 'المتجر تحت التحديث دلوقتي — الطلبات متوقفة مؤقتًا';
end $fn$;

drop trigger if exists guard_orders_maintenance_bi on public.orders_base;
create trigger guard_orders_maintenance_bi before insert on public.orders_base
  for each row execute function public.guard_orders_maintenance();

revoke execute on function public.guard_orders_maintenance() from anon, authenticated, public;

commit;
