-- 2026-12-08: a package added in admin with no image gets the game's cover.
-- Anything the admin types in the image field wins; this only fills an empty one,
-- and only on insert, so editing a package never puts art back that was removed.
create or replace function public.packages_default_image()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if coalesce(new.image, '') = '' then
    select g.image into new.image
      from public.games g
     where g.id::text = new.game_id::text
        or g.slug = new.game_id::text
     limit 1;
  end if;
  return new;
end $$;

drop trigger if exists packages_default_image on public.packages_base;
create trigger packages_default_image
  before insert on public.packages_base
  for each row execute function public.packages_default_image();
