-- track_event silently dropped every error type: the allowlist had only the six
-- funnel steps, so the app's own catalog_error call never landed and failures
-- were invisible in the funnel. Add the error types.
create or replace function public.track_event(
  p_vid text, p_type text, p_path text default null, p_game text default null
) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_type not in ('pageview','game_view','package_selected','checkout_started',
                    'order_placed','proof_uploaded','error','catalog_error','checkout_error') then
    return;
  end if;
  if p_vid is null or length(p_vid) < 8 or length(p_vid) > 40 then return; end if;
  insert into site_events(vid, type, path, game)
  values (p_vid, p_type, left(coalesce(p_path,''),120), left(p_game,60));
end $$;
grant execute on function public.track_event(text, text, text, text) to anon, authenticated;
