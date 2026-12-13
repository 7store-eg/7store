-- 13 Dec 2026: a real login history the admin panel can read.
create table if not exists public.login_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  email text,
  ok boolean not null default false,
  reason text,
  ip text,
  city text,
  country text,
  ua text,
  device_model text,
  device_type text,
  browser text,
  os text,
  created_at timestamptz not null default now()
);
create index if not exists login_events_created_idx on public.login_events (created_at desc);
create index if not exists login_events_email_idx on public.login_events (lower(email), created_at desc);

create table if not exists public.ua_models (code text primary key, name text not null);
insert into public.ua_models(code,name) values
 ('ART-L29','Huawei Y7p'),('ART-L28','Huawei Y7p'),('JNY-LX1','Huawei P40 lite'),('MAR-LX1M','Huawei P30 lite'),
 ('SM-A125F','Samsung Galaxy A12'),('SM-A135F','Samsung Galaxy A13'),('SM-A045F','Samsung Galaxy A04'),('SM-A155F','Samsung Galaxy A15'),
 ('SM-A515F','Samsung Galaxy A51'),('SM-G991B','Samsung Galaxy S21'),('SM-S911B','Samsung Galaxy S23'),
 ('Redmi Note 8','Xiaomi Redmi Note 8'),('M2007J20CG','Xiaomi POCO X3'),('2201117TG','Xiaomi Redmi Note 11'),('2312DRA50G','Xiaomi Redmi 13C'),
 ('CPH2385','OPPO A77'),('CPH2477','OPPO A57'),('Infinix X6819','Infinix Hot 30'),('TECNO KI7','TECNO Spark 10'),
 ('iPhone','iPhone'),('iPad','iPad')
on conflict (code) do nothing;

create or replace function public.log_login(p_email text, p_ok boolean, p_reason text default null, p_city text default null, p_country text default null)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare
  v_ua text := ''; v_ip text := ''; v_type text := 'كمبيوتر'; v_browser text := ''; v_os text := '';
  v_model text := ''; v_code text := ''; v_uid uuid;
begin
  begin v_ua := coalesce(nullif(current_setting('request.headers',true),'')::jsonb->>'user-agent',''); exception when others then v_ua := ''; end;
  begin v_ip := coalesce(nullif(current_setting('request.headers',true),'')::jsonb->>'x-forwarded-for',''); exception when others then v_ip := ''; end;
  v_ip := split_part(v_ip, ',', 1);

  if v_ua ilike '%iPad%' or v_ua ilike '%Tablet%' then v_type := 'تابلت';
  elsif v_ua ilike '%Mobile%' or v_ua ilike '%Android%' or v_ua ilike '%iPhone%' then v_type := 'موبايل'; end if;

  if v_ua ilike '%Edg/%' then v_browser := 'Edge';
  elsif v_ua ilike '%OPR/%' or v_ua ilike '%Opera%' then v_browser := 'Opera';
  elsif v_ua ilike '%SamsungBrowser%' then v_browser := 'Samsung Internet';
  elsif v_ua ilike '%Firefox/%' then v_browser := 'Firefox';
  elsif v_ua ilike '%Chrome/%' or v_ua ilike '%CriOS%' then v_browser := 'Chrome';
  elsif v_ua ilike '%Safari%' then v_browser := 'Safari';
  elsif v_ua ilike '%curl%' or v_ua ilike '%python%' or v_ua ilike '%okhttp%' or v_ua = '' then v_browser := 'برنامج/سكربت';
  else v_browser := 'غير معروف'; end if;

  if v_ua ilike '%Android%' then v_os := 'Android';
  elsif v_ua ilike '%iPhone%' or v_ua ilike '%iPad%' or v_ua ilike '%iOS%' then v_os := 'iOS';
  elsif v_ua ilike '%Windows%' then v_os := 'Windows';
  elsif v_ua ilike '%Mac OS X%' then v_os := 'macOS';
  elsif v_ua ilike '%Linux%' then v_os := 'Linux'; end if;

  select m.code, m.name into v_code, v_model from public.ua_models m where v_ua ilike '%' || m.code || '%' order by length(m.code) desc limit 1;
  if v_model is null then
    v_code := (regexp_match(v_ua, '([A-Z0-9][A-Za-z0-9_-]{2,})\s+Build/'))[1];
    v_model := coalesce(nullif(v_code,''), case when v_type = 'موبايل' then 'موبايل غير معروف' when v_type = 'تابلت' then 'تابلت غير معروف' else 'كمبيوتر' end);
  end if;

  select id into v_uid from public.profiles where lower(coalesce(email,'')) = lower(coalesce(p_email,'')) limit 1;
  insert into public.login_events(user_id,email,ok,reason,ip,city,country,ua,device_model,device_type,browser,os)
  values (v_uid, lower(left(coalesce(p_email,''),200)), coalesce(p_ok,false), left(coalesce(p_reason,''),300), v_ip,
          left(coalesce(p_city,''),80), left(coalesce(p_country,''),80), left(v_ua,500), v_model, v_type, v_browser, v_os);
end $function$;

grant execute on function public.log_login(text, boolean, text, text, text) to anon, authenticated;

create or replace function public.admin_login_events(p_limit int default 200)
returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare v jsonb;
begin
  if not public.is_admin() then raise exception 'غير مصرح'; end if;
  select coalesce(jsonb_agg(t order by t.created_at desc),'[]'::jsonb) into v from (
    select e.*,
           (select count(*) from (select device_model from public.login_events x where x.user_id = e.user_id and x.ok and x.device_model is not null group by 1 order by count(*) desc limit 2) d where d.device_model = e.device_model) = 0 as new_device,
           (select count(*) from (select city from public.login_events x where x.user_id = e.user_id and x.ok and coalesce(x.city,'') <> '' group by 1 order by count(*) desc limit 2) c where c.city = e.city) = 0 as new_city
    from public.login_events e
    order by e.created_at desc
    limit least(greatest(coalesce(p_limit,200),1),500)
  ) t;
  return v;
end $function$;
