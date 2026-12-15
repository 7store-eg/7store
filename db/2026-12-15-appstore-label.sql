-- A free-text label per build, e.g. «نسخة تليفون بربط الكمبيوتر».
-- The platform stays the file type (it picks the install notes); the label is
-- what the owner and the person receiving the link actually read.
begin;

alter table public.appstore_versions add column if not exists label text;
alter table public.appstore_upload_tickets add column if not exists label text;

update public.appstore_versions
   set label = case when platform = 'pc' then 'نسخة كمبيوتر' else 'نسخة تليفون' end
 where label is null or btrim(label) = '';

update public.appstore_upload_tickets
   set label = case when platform = 'pc' then 'نسخة كمبيوتر' else 'نسخة تليفون' end
 where label is null or btrim(label) = '';

drop function if exists public.appstore_upload_start(text, text, text, text, text);
create or replace function public.appstore_upload_start(
  p_key text, p_app text, p_version text, p_file_name text,
  p_platform text default null, p_label text default null)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $fn$
declare
  v_app_id uuid;
  v_app    text := trim(coalesce(p_app, ''));
  v_ver    text := trim(coalesce(p_version, ''));
  v_file   text := public.appstore_clean_name(p_file_name);
  v_plat   text := lower(trim(coalesce(p_platform, '')));
  v_label  text := btrim(coalesce(p_label, ''));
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
  if char_length(v_label) > 60 then
    v_label := left(v_label, 60);
  end if;
  if v_label = '' then
    v_label := case when v_plat = 'pc' then 'نسخة كمبيوتر' else 'نسخة تليفون' end;
  end if;

  insert into public.appstore_apps (name) values (v_app)
  on conflict (name) do update set name = excluded.name
  returning id into v_app_id;

  insert into public.appstore_upload_tickets (id, app_id, version, file_path, file_name, platform, label)
  values (v_ticket, v_app_id, v_ver, v_ticket || '/' || v_file, v_file, v_plat, v_label);

  return jsonb_build_object('ok', true, 'ticket', v_ticket, 'path', v_ticket || '/' || v_file,
                            'platform', v_plat, 'label', v_label);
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

  insert into public.appstore_versions (app_id, version, size_bytes, file_path, file_name, slug, platform, label)
  values (t.app_id, t.version, greatest(coalesce(p_size, 0), 0), t.file_path, t.file_name, v_slug, t.platform, t.label)
  returning id into v_id;

  if p_icon_path is not null and p_icon_path like t.id || '/%' then
    update public.appstore_apps set icon_path = p_icon_path where id = t.app_id;
  end if;

  return jsonb_build_object('ok', true, 'id', v_id, 'slug', v_slug, 'platform', t.platform, 'label', t.label);
end $fn$;

-- rename a build without uploading it again
create or replace function public.appstore_set_label(p_key text, p_version_id uuid, p_label text)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $fn$
declare v_label text := btrim(coalesce(p_label, ''));
begin
  if not public.appstore_key_ok(p_key) then
    return jsonb_build_object('ok', false, 'error', 'bad_key');
  end if;
  if v_label = '' then
    return jsonb_build_object('ok', false, 'error', 'empty');
  end if;
  if char_length(v_label) > 60 then
    v_label := left(v_label, 60);
  end if;
  update public.appstore_versions set label = v_label where id = p_version_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  return jsonb_build_object('ok', true, 'label', v_label);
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
             'label',      v.label,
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
              'label',      v.label,
              'icon_path',  a.icon_path)
     from public.appstore_versions v
     join public.appstore_apps a on a.id = v.app_id
     where v.slug = lower(trim(coalesce(p_slug, '')))
     limit 1),
    jsonb_build_object('ok', false)
  );
$fn$;

revoke execute on function public.appstore_upload_start(text, text, text, text, text, text) from public;
grant  execute on function public.appstore_upload_start(text, text, text, text, text, text) to anon, authenticated;
grant  execute on function public.appstore_set_label(text, uuid, text) to anon, authenticated;

commit;
