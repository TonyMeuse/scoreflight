-- Pro shop registration for tournaments.
-- Safe to run on the live database: it only ADDS tables and functions (and adds the player list to tourn_open).
--
--  • shop_codes:     one pro shop code per league (scrambled). The pro shop page uses it for every tournament.
--  • tourn_players:  the players registered in each tournament, one row each, so the pro shop and the
--                    league program can both add players at the same time without overwriting each other.

create table if not exists public.shop_codes (
  league_id uuid primary key references public.leagues on delete cascade,
  code_hash text not null,
  updated_at timestamptz default now()
);
alter table public.shop_codes enable row level security;
revoke all on public.shop_codes from anon, authenticated;
grant all on public.shop_codes to service_role;

create table if not exists public.tourn_players (
  tournament_id uuid not null references public.tournaments on delete cascade,
  pid text not null check (length(pid) between 1 and 60),
  data jsonb not null default '{}'::jsonb,   -- name, gcn, index, club, gender, skins, paid, partner, notOnMaster, email, by
  reg_at timestamptz not null default now(), -- registration order (decides who is on the waiting list)
  updated_at timestamptz default now(),
  primary key (tournament_id, pid)
);
alter table public.tourn_players enable row level security;
revoke all on public.tourn_players from anon, authenticated;
grant all on public.tourn_players to service_role;

------------------------------------------------------------------------------------------------
-- The master list for a league (no contact details). Used by the league program and the pro shop.
------------------------------------------------------------------------------------------------
create or replace function public.directory_for(lid uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((
    with people as (
      select p,
        (select regexp_replace(v.value,'\D','','g') from jsonb_each_text(p) v where v.key ~* 'golf canada' limit 1) as gcn,
        (select v.value from jsonb_each_text(p) v where v.key ~* '^(handicap )?index$' limit 1) as idx,
        exists (select 1 from jsonb_each_text(p) v where v.key ~* 'e-?mail$' and v.value like '%@%') as has_email,
        (select v.value from jsonb_each_text(p) v where v.key ~* 'affiliation|club' limit 1) as club,
        (select v.value from jsonb_each_text(p) v where v.key ~* '^(gender|sex)$' limit 1) as gender
      from public.course_directory d, jsonb_array_elements(d.data->'people') p where d.league_id = lid),
    roster as (
      select regexp_replace(coalesce(g->>'gcn',''),'\D','','g') as gcn, g->'index' as idx
      from public.league_state s, jsonb_array_elements(s.data->'golfers') g where s.league_id = lid and coalesce(g->>'gcn','') <> '')
    select jsonb_agg(jsonb_build_object('name', p->>'_name', 'gcn', nullif(gcn,''), 'club', club, 'gender', gender,
             'index', coalesce(nullif(idx,''), (select r.idx #>> '{}' from roster r where r.gcn = people.gcn and nullif(people.gcn,'') is not null limit 1)),
             'hasEmail', has_email) order by p->>'_name')
    from people), '[]'::jsonb);
$$;
revoke execute on function public.directory_for(uuid) from public, anon, authenticated;

create or replace function public.tourn_directory(tid uuid, code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.tourn_ok(tid, code) then raise exception 'wrong code' using errcode = '28P01'; end if;
  return public.directory_for((select league_id from public.tournaments where id = tid));
end $$;

------------------------------------------------------------------------------------------------
-- Players of a tournament (league admin / tournament manager)
------------------------------------------------------------------------------------------------
create or replace function public.tplayers_of(tid uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('pid', pid, 'data', data, 'regAt', reg_at) order by reg_at, pid), '[]'::jsonb)
  from public.tourn_players where tournament_id = tid;
$$;
revoke execute on function public.tplayers_of(uuid) from public, anon, authenticated;

create or replace function public.tplayers_list(tid uuid, code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.tourn_ok(tid, code) then raise exception 'wrong code' using errcode = '28P01'; end if;
  return public.tplayers_of(tid);
end $$;

create or replace function public.tplayers_set(tid uuid, code text, p text, pdata jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.tourn_ok(tid, code) then raise exception 'wrong code' using errcode = '28P01'; end if;
  insert into public.tourn_players(tournament_id, pid, data) values (tid, p, coalesce(pdata,'{}'::jsonb))
  on conflict (tournament_id, pid) do update set data = excluded.data, updated_at = now();
end $$;

create or replace function public.tplayers_del(tid uuid, code text, p text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.tourn_ok(tid, code) then raise exception 'wrong code' using errcode = '28P01'; end if;
  delete from public.tourn_players where tournament_id = tid and pid = p;
end $$;

-- tourn_open now also returns the registered players
create or replace function public.tourn_open(tid uuid, code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare t public.tournaments;
begin
  if not public.tourn_ok(tid, code) then raise exception 'wrong code' using errcode = '28P01'; end if;
  select * into t from public.tournaments where id = tid;
  return jsonb_build_object('id', t.id, 'name', t.name, 'year', t.year, 'data', t.data, 'version', t.version,
    'published_at', t.published_at, 'owner', public.is_owner(t.league_id), 'players', public.tplayers_of(t.id),
    'league', (select jsonb_build_object('id', l.id, 'slug', l.slug, 'name', l.name) from public.leagues l where l.id = t.league_id),
    'courses', coalesce((select jsonb_agg(jsonb_build_object('name', c->>'name', 'pars', c->'pars', 'slope', c->'slope', 'rating', c->'rating'))
                         from public.league_state s, jsonb_array_elements(s.data->'courses') c where s.league_id = t.league_id), '[]'::jsonb));
end $$;

------------------------------------------------------------------------------------------------
-- The pro shop
------------------------------------------------------------------------------------------------
-- League admin: set / check the pro shop code
create or replace function public.shop_set_code(lid uuid, code text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.is_owner(lid) then raise exception 'not allowed'; end if;
  if length(coalesce(trim(code),'')) < 4 then raise exception 'code too short'; end if;
  insert into public.shop_codes(league_id, code_hash) values (lid, crypt(trim(code), gen_salt('bf')))
  on conflict (league_id) do update set code_hash = excluded.code_hash, updated_at = now();
end $$;

create or replace function public.shop_has_code(lid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_owner(lid) and exists (select 1 from public.shop_codes where league_id = lid);
$$;

-- The league (by its web-address name) when the pro shop code is right; otherwise an error
create or replace function public.shop_league(s text, code text) returns uuid
language plpgsql stable security definer set search_path = public, extensions as $$
declare lid uuid;
begin
  select l.id into lid from public.leagues l join public.shop_codes c on c.league_id = l.id
   where l.slug = s and coalesce(code,'') <> '' and c.code_hash = crypt(code, c.code_hash);
  if lid is null then raise exception 'wrong code' using errcode = '28P01'; end if;
  return lid;
end $$;
revoke execute on function public.shop_league(text, text) from public, anon, authenticated;

-- The pro shop's list of tournaments
create or replace function public.shop_tourns(s text, code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare lid uuid := public.shop_league(s, code);
begin
  return jsonb_build_object('league', (select name from public.leagues where id = lid),
    'tournaments', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'year', t.year,
        'settings', t.data->'settings', 'dates', (select jsonb_agg(r->>'date') from jsonb_array_elements(t.data->'rounds') r),
        'count', (select count(*) from public.tourn_players p where p.tournament_id = t.id))
      order by t.year desc nulls last, t.created_at desc) from public.tournaments t where t.league_id = lid), '[]'::jsonb));
end $$;

-- One tournament for the pro shop: settings, round 1 tee sheet and the players (no scores)
create or replace function public.shop_open(s text, code text, tid uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare lid uuid := public.shop_league(s, code); t public.tournaments;
begin
  select * into t from public.tournaments where id = tid and league_id = lid;
  if t.id is null then raise exception 'not found'; end if;
  return jsonb_build_object('id', t.id, 'name', t.name, 'year', t.year, 'settings', t.data->'settings',
    'rounds', (select jsonb_agg(jsonb_build_object('date', r->>'date', 'course', r#>>'{course,name}', 'draw', r->'draw')) from jsonb_array_elements(t.data->'rounds') r),
    'flights', t.data->'flights', 'players', public.tplayers_of(t.id));
end $$;

create or replace function public.shop_directory(s text, code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  return public.directory_for(public.shop_league(s, code));
end $$;

create or replace function public.shop_reg_set(s text, code text, tid uuid, p text, pdata jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare lid uuid := public.shop_league(s, code); st jsonb;
begin
  select data->'settings' into st from public.tournaments where id = tid and league_id = lid;
  if st is null then raise exception 'not found'; end if;
  if coalesce((st->>'regOpen')::boolean, true) = false
     and not exists (select 1 from public.tourn_players where tournament_id = tid and pid = p) then
    raise exception 'registration closed';
  end if;
  insert into public.tourn_players(tournament_id, pid, data) values (tid, p, coalesce(pdata,'{}'::jsonb))
  on conflict (tournament_id, pid) do update set data = excluded.data, updated_at = now();
end $$;

create or replace function public.shop_reg_del(s text, code text, tid uuid, p text) returns void
language plpgsql security definer set search_path = public as $$
declare lid uuid := public.shop_league(s, code);
begin
  delete from public.tourn_players tp using public.tournaments t
   where tp.tournament_id = tid and tp.pid = p and t.id = tid and t.league_id = lid;
end $$;

grant execute on function public.tourn_directory(uuid, text) to anon, authenticated;
grant execute on function public.tplayers_list(uuid, text) to anon, authenticated;
grant execute on function public.tplayers_set(uuid, text, text, jsonb) to anon, authenticated;
grant execute on function public.tplayers_del(uuid, text, text) to anon, authenticated;
grant execute on function public.tourn_open(uuid, text) to anon, authenticated;
grant execute on function public.shop_set_code(uuid, text) to authenticated;
grant execute on function public.shop_has_code(uuid) to authenticated;
grant execute on function public.shop_tourns(text, text) to anon, authenticated;
grant execute on function public.shop_open(text, text, uuid) to anon, authenticated;
grant execute on function public.shop_directory(text, text) to anon, authenticated;
grant execute on function public.shop_reg_set(text, text, uuid, text, jsonb) to anon, authenticated;
grant execute on function public.shop_reg_del(text, text, uuid, text) to anon, authenticated;
revoke execute on function public.shop_set_code(uuid, text) from public, anon;
revoke execute on function public.shop_has_code(uuid) from public, anon;

-- The pro shop page finds its league from the pro shop code alone (no web-address ending needed)
create or replace function public.shop_find(code text) returns text
language plpgsql stable security definer set search_path = public, extensions as $$
declare sl text;
begin
  select l.slug into sl from public.leagues l join public.shop_codes c on c.league_id = l.id
   where coalesce(code,'') <> '' and c.code_hash = crypt(code, c.code_hash) limit 1;
  if sl is null then raise exception 'wrong code' using errcode = '28P01'; end if;
  return sl;
end $$;
grant execute on function public.shop_find(text) to anon, authenticated;
