-- Pro shop league night: also say whether the league has a skins game and money prizes
-- (League Settings → Skins & prizes). Missing = yes, like before.
create or replace function public.shop_league_week(s text, code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare lid uuid := public.shop_league(s, code); d jsonb; wd date;
begin
  select data into d from public.league_state where league_id = lid;
  if d is null then return null; end if;
  wd := nullif(d#>>'{week,date}', '')::date;
  return jsonb_build_object(
    'date', wd,
    'course', (select c->>'name' from jsonb_array_elements(coalesce(d->'courses','[]'::jsonb)) c where c->>'id' = d#>>'{week,courseId}' limit 1),
    'requireInfo', coalesce((d#>>'{settings,requireInfo}')::boolean, true),
    'skinsFee', d#>'{settings,skinsFee}',
    'skins', coalesce((d#>>'{settings,skins}')::boolean, true),
    'money', coalesce((d#>>'{settings,money}')::boolean, true),
    'golfers', coalesce((select jsonb_agg(jsonb_build_object('id', g->>'id', 'name', g->>'name', 'index', g->'index', 'gcn', g->>'gcn') order by g->>'name')
                 from jsonb_array_elements(coalesce(d->'golfers','[]'::jsonb)) g where coalesce((g->>'active')::boolean, true)), '[]'::jsonb),
    'signups', coalesce((select jsonb_agg(jsonb_build_object('gid', x.golfer_id, 'data', x.data, 'regAt', x.reg_at) order by x.reg_at)
                 from public.league_signups x where x.league_id = lid and x.week_date = wd), '[]'::jsonb));
end $$;
