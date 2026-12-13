-- Two anon-callable holes found in the sweep.
--
-- 1. tg_notify_admin had no check at all: anyone could post any text into the admin's
--    Telegram chat, which is where order and wallet alerts arrive. The internal callers
--    are SECURITY DEFINER functions running as postgres, so they keep working after the
--    grant is removed from the API roles.
--
-- 2. log_login let an anonymous caller write a "successful sign-in" row for any email,
--    which is exactly the page the owner reads to see who got in. Anonymous callers can
--    still record a failure (that is what a bad password attempt is), never a success, and
--    a signed-in caller can only record their own address.
begin;

revoke execute on function public.tg_notify_admin(text) from anon, authenticated, public;

create or replace function public.guard_login_events() returns trigger
language plpgsql security definer set search_path to 'public' as $fn$
declare v_uid uuid := auth.uid(); v_mail text := lower(coalesce(auth.jwt()->>'email',''));
begin
  if current_user in ('postgres', 'service_role', 'supabase_admin') then
    return new;
  end if;
  if v_uid is null then
    if coalesce(new.ok, false) then
      raise exception 'مش مسموح بتسجيل دخول ناجح من غير جلسة';
    end if;
    new.user_id := null;
  else
    new.user_id := v_uid;
    if coalesce(v_mail, '') <> '' then
      new.email := v_mail;
    end if;
  end if;
  return new;
end $fn$;

drop trigger if exists guard_login_events_bi on public.login_events;
create trigger guard_login_events_bi before insert on public.login_events
  for each row execute function public.guard_login_events();

-- trigger helpers and admin internals should not be reachable from the API at all
revoke execute on function public.verify_phone_from_payment() from anon, authenticated, public;
revoke execute on function public.queue_order_push() from anon, authenticated, public;
revoke execute on function public.orders_attach_player_name() from anon, authenticated, public;
revoke execute on function public.handle_new_user() from anon, authenticated, public;
revoke execute on function public.guard_admin_role() from anon, authenticated, public;
revoke execute on function public.guard_admin_tables() from anon, authenticated, public;
revoke execute on function public.guard_order_verified() from anon, authenticated, public;
revoke execute on function public.guard_profile_flags() from anon, authenticated, public;
revoke execute on function public.admin_set_ok() from anon, authenticated, public;

commit;
