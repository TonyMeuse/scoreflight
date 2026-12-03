-- Golfer app: sign in first (no league picker), and "My tournaments" (every tournament the golfer is registered in).
-- Safe to run on the live database: it adds two functions and adds "myRegs" to golfer_data.

-- Before signing up, without a league link: which league has this email + Golf Canada # on its master list?
-- Answers only the league's web-address name (or nothing). The demo league is never picked.
create or replace function public.golfer_find(em text, gc text) returns text
language sql stable security definer set search_path = public as $$
  select l.slug from public.leagues l
   where l.slug <> 'demo-league' and public.dir_match(l.id, em, gc) is not null
   order by l.created_at limit 1;
$$;

-- After signing in: the golfer's league. Links the login to the golfer the first time
-- (email + Golf Canada # must be on a course's master list).
create or replace function public.golfer_home(gc text) returns text
language plpgsql security definer set search_path = public as $$
declare sl text; lid uuid; em text; g text; nm text;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  select l.slug into sl from public.golfer_accounts a join public.leagues l on l.id = a.league_id where a.user_id = auth.uid();
  if sl is not null then return sl; end if;
  em := auth.jwt()->>'email';
  g := regexp_replace(coalesce(nullif(gc,''), auth.jwt()->'user_metadata'->>'gcn', ''),'\D','','g');
  if length(g) < 4 then raise exception 'need-gcn'; end if;
  select l.id, l.slug, public.dir_match(l.id, em, g) into lid, sl, nm from public.leagues l
   where l.slug <> 'demo-league' and public.dir_match(l.id, em, g) is not null order by l.created_at limit 1;
  if lid is null then raise exception 'no-match'; end if;
  if exists (select 1 from public.golfer_accounts a where a.league_id = lid and a.gcn = g and a.user_id <> auth.uid()) then raise exception 'taken'; end if;
  insert into public.golfer_accounts(user_id, league_id, gcn, name) values (auth.uid(), lid, g, nm)
    on conflict (user_id) do update set league_id = excluded.league_id, gcn = excluded.gcn, name = excluded.name;
  return sl;
end $$;

-- The tournaments a golfer is registered in (by Golf Canada #), with his own registration details
create or replace function public.golfer_regs(lid uuid, g text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x.j order by x.d nulls last, x.n), '[]'::jsonb) from (
    select t.name as n, (t.data#>>'{rounds,0,date}') as d,
      jsonb_build_object('id', t.id, 'name', t.name, 'year', t.year,
        'rounds', (select jsonb_agg(jsonb_build_object('date', r->>'date', 'course', r#>>'{course,name}')) from
                    (select r from jsonb_array_elements(t.data->'rounds') with ordinality as e(r, i)
                      where i <= greatest(1, coalesce((t.data#>>'{settings,rounds}')::int, 1))) q),
        'settings', jsonb_build_object('gender', t.data#>>'{settings,gender}', 'divisions', t.data#>>'{settings,divisions}',
                      'flightSkins', t.data#>>'{settings,flightSkins}', 'par3Skins', t.data#>'{settings,par3Skins}',
                      'maxPlayers', t.data#>'{settings,maxPlayers}'),
        'me', jsonb_build_object('paid', coalesce((p.data->>'paid')::boolean, false), 'skins', p.data->'skins', 'div', p.data->'div', 'partner', p.data->>'partner'),
        'pos', o.rn, 'count', o.cnt) as j
    from public.tournaments t
    join public.tourn_players p on p.tournament_id = t.id
    join lateral (select z.rn, z.cnt from (select pid, row_number() over (order by reg_at, pid) as rn, count(*) over () as cnt
                                             from public.tourn_players where tournament_id = t.id) z where z.pid = p.pid) o on true
    where t.league_id = lid and regexp_replace(coalesce(p.data->>'gcn',''),'\D','','g') = g and g <> ''
  ) x;
$$;
revoke execute on function public.golfer_regs(uuid, text) from public, anon, authenticated;

-- golfer_data: same as before, plus "myRegs"
create or replace function public.golfer_data(s text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare lid uuid; a public.golfer_accounts; rid text;
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '28000'; end if;
  select id into lid from public.leagues where slug = s;
  select * into a from public.golfer_accounts where user_id = auth.uid() and league_id = lid;
  if a.user_id is null then raise exception 'no account' using errcode = '28000'; end if;
  -- his id on the league roster (matched by Golf Canada #)
  select r->>'id' into rid from public.public_roster pr, jsonb_array_elements(pr.data) r
   where pr.league_id = lid and regexp_replace(coalesce(r->>'gcn',''),'\D','','g') = a.gcn limit 1;
  return jsonb_build_object(
    'name', (select name from public.leagues where id = lid),
    'me', jsonb_build_object('name', a.name, 'gcn', a.gcn, 'id', rid),
    'weeks', coalesce((select jsonb_agg((w.data - 'scores') || jsonb_build_object('scores',
                 case when rid is not null and w.data->'scores' ? rid then jsonb_build_object(rid, w.data->'scores'->rid) else '{}'::jsonb end)
               order by w.week_date) from public.published_weeks w where w.league_id = lid), '[]'::jsonb),
    'tournaments', coalesce((select jsonb_agg(t.published || jsonb_build_object('id', t.id) order by t.published_at desc)
               from public.tournaments t where t.league_id = lid and t.published is not null), '[]'::jsonb),
    'myRegs', public.golfer_regs(lid, a.gcn));
end $$;

grant execute on function public.golfer_find(text, text) to anon, authenticated;
grant execute on function public.golfer_home(text) to authenticated;
revoke execute on function public.golfer_home(text) from public, anon;
grant execute on function public.golfer_data(text) to authenticated;
