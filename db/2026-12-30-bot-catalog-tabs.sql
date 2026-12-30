CREATE OR REPLACE FUNCTION public.bot_catalog(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare r jsonb;
begin
  if not public.bot_ok(p_token) then raise exception 'unauthorized'; end if;
  select coalesce(jsonb_agg(x order by (x->>'sort')::int), '[]'::jsonb) into r from (
    select jsonb_build_object(
      'slug', g.slug, 'name', g.name_ar, 'name_en', g.name_en, 'unit', coalesce(g.unit,''),
      'id_label', coalesce(g.id_label,'آي دي اللاعب'), 'id_regex', coalesce(g.id_regex,''),
      'needs_server', coalesce(g.needs_server,false), 'server_label', coalesce(g.server_label,''),
      'image', coalesce(g.image,''), 'sort', g.sort, 'category', coalesce(g.category,'games'),
      'packages', coalesce((
         select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'amount',p.amount,'price',p.price,
                'old_price',p.old_price,'first_discount',coalesce(p.first_discount,0),'badge',p.badge,
                'tab', coalesce(nullif(p.midas_tab,''),
                                (select m.tab from public.midas_catalog m where m.name = p.name and m.active limit 1),
                                'uc'),
                'image',coalesce(p.image,'')) order by p.sort, p.price)
           from public.packages_base p where p.game_id = g.id and p.active), '[]'::jsonb)
    ) x
    from public.games g where g.active
  ) q;
  return r;
end $function$;
