-- One build per app: a new upload replaces the old one, so a stale link can
-- never be sent. The old row and its share slug die immediately; the client
-- removes the old file from storage with the delete tickets handed back here.
begin;

-- a new upload keeps the app's label when the caller leaves it blank
drop function if exists public.appstore_upload_start(text, text, text, text, text, text);
create or replace function public.appstore_upload_start(
  p_key text, p_app text, p_version text, p_file_name text,
  p_platform text default null, p_label text default null)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $fn$
declare
  v_app_id  uuid;
  v_app     text := trim(coalesce(p_app, ''));
  v_ver     text := trim(coalesce(p_version, ''));
  v_file    text := public.appstore_clean_name(p_file_name);
  v_plat    text := lower(trim(coalesce(p_platform, '')));
  v_label   text := btrim(coalesce(p_label, ''));
  v_old_ver text;
  v_ticket  text := encode(gen_random_bytes(12), 'hex');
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

  select a.id,
         (select v.version from public.appstore_versions v
           where v.app_id = a.id order by v.created_at desc limit 1)
    into v_app_id, v_old_ver
    from public.appstore_apps a where a.name = v_app;

  if v_app_id is null then
    insert into public.appstore_apps (name) values (v_app) returning id into v_app_id;
  end if;

  -- no label typed: keep the one this app already carries
  if v_label = '' then
    select v.label into v_label from public.appstore_versions v
     where v.app_id = v_app_id order by v.created_at desc limit 1;
  end if;
  if v_label is null or v_label = '' then
    v_label := case when v_plat = 'pc' then 'نسخة كمبيوتر' else 'نسخة تليفون' end;
  end if;
  v_label := left(v_label, 60);

  insert into public.appstore_upload_tickets (id, app_id, version, file_path, file_name, platform, label)
  values (v_ticket, v_app_id, v_ver, v_ticket || '/' || v_file, v_file, v_plat, v_label);

  return jsonb_build_object('ok', true, 'ticket', v_ticket, 'path', v_ticket || '/' || v_file,
                            'platform', v_plat, 'label', v_label, 'replaces', v_old_ver);
end $fn$;

create or replace function public.appstore_upload_commit(p_key text, p_ticket text, p_size bigint, p_icon_path text default null)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $fn$
declare
  t        public.appstore_upload_tickets;
  v_slug   text;
  v_id     uuid;
  v_alpha  text := 'abcdefghijkmnpqrstuvwxyz23456789';
  v_old    text[];
  v_icon   text;
  i        int;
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

  -- the app keeps its icon across a replace
  select icon_path into v_icon from public.appstore_apps where id = t.app_id;

  -- everything the app had before this upload goes away
  select coalesce(array_agg(file_path), '{}') into v_old
    from public.appstore_versions where app_id = t.app_id;
  delete from public.appstore_versions where app_id = t.app_id;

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

  if array_length(v_old, 1) > 0 then
    insert into public.appstore_delete_tickets (id, object_path)
    select encode(gen_random_bytes(8), 'hex'), unnest(v_old);
  end if;

  return jsonb_build_object('ok', true, 'id', v_id, 'slug', v_slug, 'platform', t.platform,
                            'label', t.label, 'removed', to_jsonb(v_old));
end $fn$;

revoke execute on function public.appstore_upload_start(text, text, text, text, text, text) from public;
grant  execute on function public.appstore_upload_start(text, text, text, text, text, text) to anon, authenticated;

commit;
