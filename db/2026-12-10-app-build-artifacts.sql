-- Durable home for the Android signing keystore and the wrapper sources.
-- No grants: reachable only through the database password.

create table if not exists public.app_build_artifacts (
  name        text primary key,
  content_b64 text not null,
  note        text,
  created_at  timestamptz not null default now()
);

alter table public.app_build_artifacts enable row level security;
revoke all on public.app_build_artifacts from anon, authenticated;
