-- Private app store for the owner's own builds.
--
-- One private page (unlocked by a long random key that lives only in the URL
-- fragment, so it never reaches the server) lists every build, and one public
-- page per build is what he sends to people. The public page shows a single
-- app and cannot enumerate anything.
--
-- The files live in a public storage bucket under <ticket>/<file>. The ticket is
-- 24 random hex characters, so a path cannot be guessed from the list page, and
-- the bucket has no list policy: you can only fetch a file whose path you were
-- given.
--
-- Uploads and deletes are authorised by one-shot ticket rows: an RPC (which
-- checks the owner key) mints a ticket, and the storage policy accepts a write
-- only while a matching, unused, unexpired ticket exists. Nothing in the API
-- surface can read or write these tables directly.
begin;

create table if not exists public.appstore_config (
  id          int primary key default 1 check (id = 1),
  key_hash    text not null,
  created_at  timestamptz not null default now(),
  rotated_at  timestamptz
);

create table if not exists public.appstore_apps (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  icon_path   text,
  created_at  timestamptz not null default now()
);

create table if not exists public.appstore_versions (
  id          uuid primary key default gen_random_uuid(),
  app_id      uuid not null references public.appstore_apps(id) on delete cascade,
  version     text not null,
  size_bytes  bigint not null default 0,
  file_path   text not null,
  file_name   text not null,
  slug        text not null unique,
  created_at  timestamptz not null default now()
);
create index if not exists appstore_versions_app_idx on public.appstore_versions (app_id, created_at desc);

create table if not exists public.appstore_upload_tickets (
  id          text primary key,
  app_id      uuid not null references public.appstore_apps(id) on delete cascade,
  version     text not null,
  file_path   text not null,
  file_name   text not null,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '3 hours',
  used        boolean not null default false
);

create table if not exists public.appstore_delete_tickets (
  id           text primary key,
  object_path  text not null,
  expires_at   timestamptz not null default now() + interval '1 hour'
);

alter table public.appstore_config          enable row level security;
alter table public.appstore_apps            enable row level security;
alter table public.appstore_versions        enable row level security;
alter table public.appstore_upload_tickets  enable row level security;
alter table public.appstore_delete_tickets  enable row level security;

revoke all on public.appstore_config         from anon, authenticated;
revoke all on public.appstore_apps           from anon, authenticated;
revoke all on public.appstore_versions       from anon, authenticated;
revoke all on public.appstore_upload_tickets from anon, authenticated;
revoke all on public.appstore_delete_tickets from anon, authenticated;

-- the one key: only its sha256 is stored
insert into public.appstore_config (id, key_hash)
select 1, encode(digest(encode(gen_random_bytes(32), 'hex'), 'sha256'), 'hex')
where not exists (select 1 from public.appstore_config where id = 1);

-- ---------------------------------------------------------------- helpers

create or replace function public.appstore_key_ok(p_key text)
returns boolean language sql security definer set search_path to 'public', 'extensions' as $fn$
  select exists (
    select 1 from public.appstore_config c
    where c.key_hash = encode(digest(coalesce(p_key, ''), 'sha256'), 'hex')
  );
$fn$;

create or replace function public.appstore_clean_name(p_name text)
returns text language sql immutable as $fn$
  select case
    when coalesce(trim(p_name), '') = '' then 'app.apk'
    else regexp_replace(regexp_replace(trim(p_name), '[^A-Za-z0-9._-]+', '-', 'g'), '-+', '-', 'g')
  end;
$fn$;

-- storage policies call these; they read the ticket tables as the owner
create or replace function public.appstore_upload_allowed(p_name text)
returns boolean language sql security definer set search_path to 'public' as $fn$
  select exists (
    select 1 from public.appstore_upload_tickets t
    where t.id = split_part(p_name, '/', 1)
      and not t.used
      and t.expires_at > now()
  );
$fn$;

create or replace function public.appstore_delete_allowed(p_name text)
returns boolean language sql security definer set search_path to 'public' as $fn$
  select exists (
    select 1 from public.appstore_delete_tickets d
    where d.object_path = p_name and d.expires_at > now()
  );
$fn$;

-- ---------------------------------------------------------------- owner API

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
             'icon_path',  a.icon_path
           ) as x
    from public.appstore_versions v
    join public.appstore_apps a on a.id = v.app_id
  ) s;
  return jsonb_build_object('ok', true, 'items', v_items);
end $fn$;

create or replace function public.appstore_upload_start(p_key text, p_app text, p_version text, p_file_name text)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $fn$
declare
  v_app_id uuid;
  v_app    text := trim(coalesce(p_app, ''));
  v_ver    text := trim(coalesce(p_version, ''));
  v_file   text := public.appstore_clean_name(p_file_name);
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

  insert into public.appstore_apps (name) values (v_app)
  on conflict (name) do update set name = excluded.name
  returning id into v_app_id;

  insert into public.appstore_upload_tickets (id, app_id, version, file_path, file_name)
  values (v_ticket, v_app_id, v_ver, v_ticket || '/' || v_file, v_file);

  return jsonb_build_object('ok', true, 'ticket', v_ticket, 'path', v_ticket || '/' || v_file);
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

  insert into public.appstore_versions (app_id, version, size_bytes, file_path, file_name, slug)
  values (t.app_id, t.version, greatest(coalesce(p_size, 0), 0), t.file_path, t.file_name, v_slug)
  returning id into v_id;

  if p_icon_path is not null and p_icon_path like t.id || '/%' then
    update public.appstore_apps set icon_path = p_icon_path where id = t.app_id;
  end if;

  return jsonb_build_object('ok', true, 'id', v_id, 'slug', v_slug);
end $fn$;

create or replace function public.appstore_delete(p_key text, p_version_id uuid)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $fn$
declare
  v_row   public.appstore_versions;
  v_icon  text;
  v_paths text[] := '{}';
  v_left  int;
begin
  if not public.appstore_key_ok(p_key) then
    return jsonb_build_object('ok', false, 'error', 'bad_key');
  end if;

  select * into v_row from public.appstore_versions where id = p_version_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  select icon_path into v_icon from public.appstore_apps where id = v_row.app_id;

  delete from public.appstore_versions where id = v_row.id;
  v_paths := array_append(v_paths, v_row.file_path);

  select count(*) into v_left from public.appstore_versions where app_id = v_row.app_id;
  if v_left = 0 then
    delete from public.appstore_apps where id = v_row.app_id;
    if v_icon is not null then
      v_paths := array_append(v_paths, v_icon);
    end if;
  end if;

  insert into public.appstore_delete_tickets (id, object_path)
  select encode(gen_random_bytes(8), 'hex'), unnest(v_paths);

  return jsonb_build_object('ok', true, 'paths', to_jsonb(v_paths));
end $fn$;

create or replace function public.appstore_rotate_key(p_key text)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $fn$
declare v_new text;
begin
  if not public.appstore_key_ok(p_key) then
    return jsonb_build_object('ok', false, 'error', 'bad_key');
  end if;
  v_new := encode(gen_random_bytes(32), 'hex');
  update public.appstore_config
     set key_hash = encode(digest(v_new, 'sha256'), 'hex'), rotated_at = now()
   where id = 1;
  return jsonb_build_object('ok', true, 'key', v_new);
end $fn$;

-- ---------------------------------------------------------------- public API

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
              'icon_path',  a.icon_path)
     from public.appstore_versions v
     join public.appstore_apps a on a.id = v.app_id
     where v.slug = lower(trim(coalesce(p_slug, '')))
     limit 1),
    jsonb_build_object('ok', false)
  );
$fn$;

revoke execute on function public.appstore_key_ok(text)        from public, anon, authenticated;
revoke execute on function public.appstore_clean_name(text)    from public, anon, authenticated;
grant  execute on function public.appstore_upload_allowed(text) to anon, authenticated;
grant  execute on function public.appstore_delete_allowed(text) to anon, authenticated;
grant  execute on function public.appstore_list(text)           to anon, authenticated;
grant  execute on function public.appstore_upload_start(text, text, text, text) to anon, authenticated;
grant  execute on function public.appstore_upload_commit(text, text, bigint, text) to anon, authenticated;
grant  execute on function public.appstore_delete(text, uuid)   to anon, authenticated;
grant  execute on function public.appstore_rotate_key(text)     to anon, authenticated;
grant  execute on function public.appstore_share(text)          to anon, authenticated;

-- ---------------------------------------------------------------- storage

insert into storage.buckets (id, name, public, file_size_limit)
values ('apps', 'apps', true, 314572800)
on conflict (id) do update set public = true, file_size_limit = 314572800;

drop policy if exists appstore_upload on storage.objects;
create policy appstore_upload on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'apps' and public.appstore_upload_allowed(name));

drop policy if exists appstore_delete on storage.objects;
create policy appstore_delete on storage.objects
  for delete to anon, authenticated
  using (bucket_id = 'apps' and public.appstore_delete_allowed(name));

commit;
