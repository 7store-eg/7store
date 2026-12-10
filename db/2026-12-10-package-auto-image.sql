-- A package with no picture of its own takes the game's picture.
-- Runs in the database on packages_base, so it covers the admin panel, a
-- script, or any other path that inserts a package. An admin can still set
-- its own image; that one is kept.

create or replace function public.pkg_default_image()
returns trigger language plpgsql as $$
begin
  if new.image is null or btrim(new.image) = '' then
    select nullif(btrim(g.image), '') into new.image
      from public.games g where g.id = new.game_id;
  end if;
  return new;
end $$;

drop trigger if exists trg_pkg_default_image on public.packages_base;
create trigger trg_pkg_default_image
  before insert or update of game_id, image on public.packages_base
  for each row execute function public.pkg_default_image();

-- the admin panel writes packages through the view; carry the image through
create or replace function public.packages_view_write()
returns trigger language plpgsql security definer set search_path to 'public' as $fn$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode='42501'; end if;
  if tg_op = 'DELETE' then
    delete from public.packages_base where id = old.id; return old;
  elsif tg_op = 'UPDATE' then
    update public.packages_base set game_id=new.game_id, name=new.name, amount=new.amount, cost=coalesce(new.cost,0),
      price=new.price, old_price=new.old_price, badge=new.badge, sort=new.sort, active=new.active,
      image=coalesce(nullif(btrim(new.image),''), image) where id=old.id;
    return new;
  else
    insert into public.packages_base(id,game_id,name,amount,cost,price,old_price,badge,sort,active,image)
    values (coalesce(new.id,gen_random_uuid()),new.game_id,new.name,new.amount,coalesce(new.cost,0),new.price,new.old_price,new.badge,coalesce(new.sort,0),coalesce(new.active,true),new.image);
    return new;
  end if;
end $fn$;

-- fill the packages that were created before this existed
update public.packages_base p
   set image = nullif(btrim(g.image), '')
  from public.games g
 where g.id = p.game_id
   and (p.image is null or btrim(p.image) = '')
   and nullif(btrim(g.image), '') is not null;
