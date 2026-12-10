-- Client error logging: when the storefront throws in someone's browser we need the actual
-- message, the route, the build and the device, not a screenshot of the crash card.
--
-- Writes go through a security definer function so the anon key can only append a row,
-- never read one. Reads are admin-only.

create table if not exists public.client_errors(
  id      bigserial primary key,
  ts      timestamptz not null default now(),
  vid     text,
  path    text,
  build   text,
  source  text,
  message text,
  stack   text,
  ua      text
);
create index if not exists client_errors_ts_idx on public.client_errors (ts desc);
alter table public.client_errors enable row level security;

create or replace function public.log_client_error(
  p_vid text, p_path text, p_build text, p_message text, p_stack text, p_source text, p_ua text)
returns void
language sql
security definer
set search_path to 'public'
as $function$
  insert into public.client_errors(vid, path, build, source, message, stack, ua)
  values (left(coalesce(p_vid,''),64), left(coalesce(p_path,''),300), left(coalesce(p_build,''),40),
          left(coalesce(p_source,''),40), left(coalesce(p_message,''),500),
          left(coalesce(p_stack,''),4000), left(coalesce(p_ua,''),300));
$function$;

create or replace function public.admin_client_errors(p_limit int default 100)
returns jsonb
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare v_out jsonb;
begin
  if not public.is_admin() then raise exception 'غير مصرح'; end if;
  select coalesce(jsonb_agg(x order by x->>'ts' desc), '[]'::jsonb) into v_out
  from (
    select jsonb_build_object('id', e.id, 'ts', e.ts, 'path', e.path, 'build', e.build,
                              'source', e.source, 'message', e.message, 'stack', e.stack,
                              'vid', e.vid, 'ua', e.ua) as x
      from public.client_errors e
     order by e.ts desc
     limit greatest(1, least(coalesce(p_limit,100), 500))
  ) t;
  return v_out;
end $function$;
