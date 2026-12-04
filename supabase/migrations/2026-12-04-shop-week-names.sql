-- Pro shop "Add 45 test players": use the golfers who played a men's league week (names + course handicap only).
-- Needs the pro shop code. Safe to run on the live database: it only adds one function.
create or replace function public.shop_week_names(s text, code text, d date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare lid uuid := public.shop_league(s, code);
begin
  return coalesce((select jsonb_agg(jsonb_build_object('name', p.value->>'name', 'ch', p.value->'ch') order by p.value->>'name')
    from public.published_weeks w, jsonb_each(w.data->'players') p
    where w.league_id = lid and w.week_date = d and coalesce(p.value->>'name','') <> ''), '[]'::jsonb);
end $$;
revoke execute on function public.shop_week_names(text, text, date) from public;
grant execute on function public.shop_week_names(text, text, date) to anon, authenticated;
