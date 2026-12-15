-- Platform on every build: تليفون (Android) or كمبيوتر (Windows).
-- Shown as a badge in the owner's list and on the shared page, and it picks the
-- install notes the person downloading sees.
begin;

alter table public.appstore_versions add column if not exists platform text;
update public.appstore_versions
   set platform = case when file_name ilike '%.exe' then 'pc' else 'phone' end
 where platform is null;
alter table public.appstore_versions alter column platform set default 'phone';
alter table public.appstore_versions alter column platform set not null;
alter table public.appstore_versions drop constraint if exists appstore_platform_chk;
alter table public.appstore_versions add constraint appstore_platform_chk check (platform in ('phone', 'pc'));

alter table public.appstore_upload_tickets add column if not exists platform text;
update public.appstore_upload_tickets
   set platform = case when file_name ilike '%.exe' then 'pc' else 'phone' end
 where platform is null;
alter table public.appstore_upload_tickets alter column platform set default 'phone';
alter table public.appstore_upload_tickets alter column platform set not null;

-- start: the platform comes from the caller, or from the file extension
drop function if exists public.appstore_upload_start(text, text, text, text);
create or replace function public.appstore_upload_start(
  p_key text, p_app text, p_version text, p_file_name text, p_platform text default null)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $fn$
declare
  v_app_id uuid;
  v_app    text := trim(coalesce(p_app, ''));
  v_ver    text := trim(coalesce(p_version, ''));
  v_file   text := public.appstore_clean_name(p_file_name);
  v_plat   text := lower(trim(coalesce(p_platform, '')));
  v_ticket text := encode(gen_random_bytes(12), 'hex');
begin
  if not public.appstore_key_ok(p_key) then
    return jsonb_build_object('ok', false, 'error', 'bad_key');
  end if;
  if v_app = '' or char_length(v_app) > 60 then
    return jsonb_build_object('ok', false, 'error', 'bad_app');
  end if;
  if v_ver = '' or char_length(v_ver) > 40 then
    return jsonb_build_object('ok', false, 'error', 'bad_version');
  end if;
  if v_plat not in ('phone', 'pc') then
    v_plat := case when v_file ilike '%.exe' or v_file ilike '%.msi' then 'pc' else 'phone' end;
  end if;

  insert into public.appstore_apps (name) values (v_app)
  on conflict (name) do update set name = excluded.name
  returning id into v_app_id;

  insert into public.appstore_upload_tickets (id, app_id, version, file_path, file_name, platform)
  values (v_ticket, v_app_id, v_ver, v_ticket || '/' || v_file, v_file, v_plat);

  return jsonb_build_object('ok', true, 'ticket', v_ticket, 'path', v_ticket || '/' || v_file, 'platform', v_plat);
end $fn$;

create or replace function public.appstore_upload_commit(p_key text, p_ticket text, p_size bigint, p_icon_path text default null)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $fn$
declare
  t       public.appstore_upload_tickets;
  v_slug  text;
  v_id    uuid;
  v_alpha text := 'abcdefghijkmnpqrstuvwxyz23456789';
  i       int;
begin
  if not public.appstore_key_ok(p_key) then
    return jsonb_build_object('ok', false, 'error', 'bad_key');
  end if;

  select * into t from public.appstore_upload_tickets
  where id = p_ticket and not used and expires_at > now()
  for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'bad_ticket');
  end if;

  update public.appstore_upload_tickets set used = true where id = t.id;

  v_slug := '';
  for i in 1..12 loop
    v_slug := v_slug || substr(v_alpha, 1 + floor(random() * 32)::int, 1);
  end loop;

  insert into public.appstore_versions (app_id, version, size_bytes, file_path, file_name, slug, platform)
  values (t.app_id, t.version, greatest(coalesce(p_size, 0), 0), t.file_path, t.file_name, v_slug, t.platform)
  returning id into v_id;

  if p_icon_path is not null and p_icon_path like t.id || '/%' then
    update public.appstore_apps set icon_path = p_icon_path where id = t.app_id;
  end if;

  return jsonb_build_object('ok', true, 'id', v_id, 'slug', v_slug, 'platform', t.platform);
end $fn$;

create or replace function public.appstore_list(p_key text)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $fn$
declare v_items jsonb;
begin
  if not public.appstore_key_ok(p_key) then
    return jsonb_build_object('ok', false, 'error', 'bad_key');
  end if;
  select coalesce(jsonb_agg(x order by x->>'created_at' desc), '[]'::jsonb) into v_items
  from (
    select jsonb_build_object(
             'id',         v.id,
             'app_id',     a.id,
             'app',        a.name,
             'version',    v.version,
             'size',       v.size_bytes,
             'created_at', v.created_at,
             'slug',       v.slug,
             'file_path',  v.file_path,
             'file_name',  v.file_name,
             'platform',   v.platform,
             'icon_path',  a.icon_path
           ) as x
    from public.appstore_versions v
    join public.appstore_apps a on a.id = v.app_id
  ) s;
  return jsonb_build_object('ok', true, 'items', v_items);
end $fn$;

create or replace function public.appstore_share(p_slug text)
returns jsonb language sql security definer set search_path to 'public' as $fn$
  select coalesce(
    (select jsonb_build_object(
              'ok',         true,
              'app',        a.name,
              'version',    v.version,
              'size',       v.size_bytes,
              'created_at', v.created_at,
              'file_path',  v.file_path,
              'file_name',  v.file_name,
              'platform',   v.platform,
              'icon_path',  a.icon_path)
     from public.appstore_versions v
     join public.appstore_apps a on a.id = v.app_id
     where v.slug = lower(trim(coalesce(p_slug, '')))
     limit 1),
    jsonb_build_object('ok', false)
  );
$fn$;

revoke execute on function public.appstore_upload_start(text, text, text, text, text) from public;
grant  execute on function public.appstore_upload_start(text, text, text, text, text) to anon, authenticated;

commit;
