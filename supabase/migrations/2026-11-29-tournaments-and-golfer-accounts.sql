-- Tournaments + personal golfer accounts.
-- Safe to run on the live database: it only ADDS tables and functions, and switches the golfer app
-- from the shared league password to personal accounts (the old password functions are turned off).

------------------------------------------------------------------------------------------------
-- TOURNAMENTS
-- One row per tournament. The league's admin owns it; a tournament manager opens it with its access code.
------------------------------------------------------------------------------------------------
create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues on delete cascade,
  name text not null,
  year int,
  code_hash text,                       -- the tournament's access code, scrambled
  data jsonb not null default '{}'::jsonb,
  version int not null default 1,       -- stops two people overwriting each other
  published jsonb,                      -- what golfers see on the app (draw, leaderboard, results)
  published_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
alter table public.tournaments enable row level security;
revoke all on public.tournaments from anon;
grant select, insert, update, delete on public.tournaments to authenticated;
grant all on public.tournaments to service_role;
drop policy if exists own_tournaments on public.tournaments;
create policy own_tournaments on public.tournaments for all to authenticated
  using (public.is_owner(league_id)) with check (public.is_owner(league_id));

-- true when the caller is the league's admin, or typed the tournament's access code
create or replace function public.tourn_ok(tid uuid, code text) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from public.tournaments t where t.id = tid and (
    public.is_owner(t.league_id) or (t.code_hash is not null and coalesce(code,'') <> '' and t.code_hash = crypt(code, t.code_hash))));
$$;

-- Names of all tournaments (for the "Open a Tournament" screen). No other information.
create or replace function public.tourn_list() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'year', t.year, 'league', l.name,
           'mine', public.is_owner(t.league_id)) order by t.year desc nulls last, t.name), '[]'::jsonb)
  from public.tournaments t join public.leagues l on l.id = t.league_id;
$$;

create or replace function public.tourn_create(lid uuid, tname text, tyear int, code text, tdata jsonb) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare new_id uuid;
begin
  if not public.is_owner(lid) then raise exception 'not allowed'; end if;
  if coalesce(trim(tname),'') = '' then raise exception 'name required'; end if;
  if coalesce(trim(code),'') = '' then raise exception 'code required'; end if;
  insert into public.tournaments(league_id, name, year, code_hash, data)
    values (lid, trim(tname), tyear, crypt(trim(code), gen_salt('bf')), coalesce(tdata,'{}'::jsonb)) returning id into new_id;
  return new_id;
end $$;

create or replace function public.tourn_open(tid uuid, code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare t public.tournaments;
begin
  if not public.tourn_ok(tid, code) then raise exception 'wrong code' using errcode = '28P01'; end if;
  select * into t from public.tournaments where id = tid;
  return jsonb_build_object('id', t.id, 'name', t.name, 'year', t.year, 'data', t.data, 'version', t.version,
    'published_at', t.published_at, 'owner', public.is_owner(t.league_id),
    'league', (select jsonb_build_object('id', l.id, 'slug', l.slug, 'name', l.name) from public.leagues l where l.id = t.league_id),
    'courses', coalesce((select jsonb_agg(jsonb_build_object('name', c->>'name', 'pars', c->'pars', 'slope', c->'slope', 'rating', c->'rating'))
                         from public.league_state s, jsonb_array_elements(s.data->'courses') c where s.league_id = t.league_id), '[]'::jsonb));
end $$;

-- Saves the tournament. Fails with 'conflict' if someone else saved in the meantime.
create or replace function public.tourn_save(tid uuid, code text, tdata jsonb, ver int) returns int
language plpgsql security definer set search_path = public as $$
declare nv int;
begin
  if not public.tourn_ok(tid, code) then raise exception 'wrong code' using errcode = '28P01'; end if;
  update public.tournaments set data = tdata, version = version + 1, updated_at = now(),
         name = coalesce(nullif(trim(tdata->>'name'),''), name), year = coalesce((tdata->>'year')::int, year)
   where id = tid and version = ver returning version into nv;
  if nv is null then raise exception 'conflict' using errcode = '40001'; end if;
  return nv;
end $$;

create or replace function public.tourn_set_code(tid uuid, code text, new_code text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not public.tourn_ok(tid, code) then raise exception 'wrong code' using errcode = '28P01'; end if;
  if coalesce(trim(new_code),'') = '' then raise exception 'code required'; end if;
  update public.tournaments set code_hash = crypt(trim(new_code), gen_salt('bf')) where id = tid;
end $$;

create or replace function public.tourn_publish(tid uuid, code text, pub jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.tourn_ok(tid, code) then raise exception 'wrong code' using errcode = '28P01'; end if;
  update public.tournaments set published = pub, published_at = case when pub is null then null else now() end where id = tid;
end $$;

create or replace function public.tourn_delete(tid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.tournaments t where t.id = tid and public.is_owner(t.league_id)) then raise exception 'not allowed'; end if;
  delete from public.tournaments where id = tid;
end $$;

-- The course's master list, for adding players to a tournament. Contact details are NOT included,
-- only whether the golfer has the required email / Golf Canada # / handicap.
-- The handicap comes from the master list, or else from the league roster (matched by Golf Canada #).
create or replace function public.tourn_directory(tid uuid, code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare lid uuid;
begin
  if not public.tourn_ok(tid, code) then raise exception 'wrong code' using errcode = '28P01'; end if;
  select league_id into lid from public.tournaments where id = tid;
  return coalesce((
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
end $$;

grant execute on function public.tourn_list() to anon, authenticated;
grant execute on function public.tourn_ok(uuid, text) to anon, authenticated;
grant execute on function public.tourn_create(uuid, text, int, text, jsonb) to authenticated;
grant execute on function public.tourn_open(uuid, text) to anon, authenticated;
grant execute on function public.tourn_save(uuid, text, jsonb, int) to anon, authenticated;
grant execute on function public.tourn_set_code(uuid, text, text) to anon, authenticated;
grant execute on function public.tourn_publish(uuid, text, jsonb) to anon, authenticated;
grant execute on function public.tourn_delete(uuid) to authenticated;
grant execute on function public.tourn_directory(uuid, text) to anon, authenticated;

------------------------------------------------------------------------------------------------
-- PERSONAL GOLFER ACCOUNTS
-- A golfer signs up with email + Golf Canada # + password. Both must belong to the same golfer
-- in the course's master list, and the email must be confirmed. Each golfer only ever receives
-- his own scorecards; everyone signed in sees the results.
------------------------------------------------------------------------------------------------
create table if not exists public.golfer_accounts (
  user_id uuid primary key references auth.users on delete cascade,
  league_id uuid not null references public.leagues on delete cascade,
  gcn text not null,                    -- Golf Canada number, digits only
  name text,
  created_at timestamptz default now(),
  unique (league_id, gcn)
);
alter table public.golfer_accounts enable row level security;
revoke all on public.golfer_accounts from anon, authenticated;
grant all on public.golfer_accounts to service_role;

-- Finds the master-list golfer with this email AND this Golf Canada #. Returns his name, or null.
create or replace function public.dir_match(lid uuid, em text, gc text) returns text
language sql stable security definer set search_path = public as $$
  select p->>'_name' from public.course_directory d, jsonb_array_elements(d.data->'people') p
  where d.league_id = lid
    and coalesce(trim(em),'') <> '' and length(regexp_replace(coalesce(gc,''),'\D','','g')) >= 4
    and exists (select 1 from jsonb_each_text(p) v where v.key ~* 'e-?mail$' and lower(trim(v.value)) = lower(trim(em)))
    and exists (select 1 from jsonb_each_text(p) v where v.key ~* 'golf canada' and regexp_replace(v.value,'\D','','g') = regexp_replace(gc,'\D','','g'))
  limit 1;
$$;
revoke execute on function public.dir_match(uuid, text, text) from public, anon, authenticated;

-- Before signing up: is this email + Golf Canada # on the course's master list? (answers yes / no / taken only)
create or replace function public.golfer_check(s text, em text, gc text) returns text
language plpgsql stable security definer set search_path = public as $$
declare lid uuid; nm text;
begin
  select id into lid from public.leagues where slug = s;
  if lid is null then return 'no-league'; end if;
  nm := public.dir_match(lid, em, gc);
  if nm is null then return 'no-match'; end if;
  if exists (select 1 from public.golfer_accounts a where a.league_id = lid and a.gcn = regexp_replace(gc,'\D','','g')) then return 'taken'; end if;
  return 'ok';
end $$;

-- After the email is confirmed: link the signed-in login to the golfer (uses the Golf Canada # given at sign-up)
create or replace function public.golfer_claim(s text, gc text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare lid uuid; nm text; em text; g text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id into lid from public.leagues where slug = s;
  if lid is null then raise exception 'no league'; end if;
  em := auth.jwt()->>'email';
  g := regexp_replace(coalesce(nullif(gc,''), auth.jwt()->'user_metadata'->>'gcn', ''),'\D','','g');
  nm := public.dir_match(lid, em, g);
  if nm is null then raise exception 'no-match'; end if;
  if exists (select 1 from public.golfer_accounts a where a.league_id = lid and a.gcn = g and a.user_id <> auth.uid()) then raise exception 'taken'; end if;
  insert into public.golfer_accounts(user_id, league_id, gcn, name) values (auth.uid(), lid, g, nm)
    on conflict (user_id) do update set league_id = excluded.league_id, gcn = excluded.gcn, name = excluded.name;
  return jsonb_build_object('name', nm, 'gcn', g);
end $$;

-- Everything the signed-in golfer may see: everyone's results, but only HIS OWN scorecards.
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
               from public.tournaments t where t.league_id = lid and t.published is not null), '[]'::jsonb));
end $$;

create or replace function public.golfer_save_push(s text, sub jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare lid uuid; g text;
begin
  select l.id, a.gcn into lid, g from public.leagues l join public.golfer_accounts a on a.league_id = l.id
   where l.slug = s and a.user_id = auth.uid();
  if lid is null then raise exception 'no account'; end if;
  insert into public.push_subs(endpoint, league_id, golfer_id, sub) values (sub->>'endpoint', lid, g, sub)
  on conflict (endpoint, league_id) do update set golfer_id = excluded.golfer_id, sub = excluded.sub;
end $$;

create or replace function public.golfer_remove_push(s text, ep text) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.push_subs p using public.leagues l
   where p.endpoint = ep and p.league_id = l.id and l.slug = s;
end $$;

-- For the admin: how many golfers have accounts
create or replace function public.golfer_account_count(lid uuid) returns int
language sql stable security definer set search_path = public as $$
  select case when public.is_owner(lid) then (select count(*)::int from public.golfer_accounts where league_id = lid) else null end;
$$;

grant execute on function public.golfer_check(text, text, text) to anon, authenticated;
grant execute on function public.golfer_claim(text, text) to authenticated;
grant execute on function public.golfer_data(text) to authenticated;
grant execute on function public.golfer_save_push(text, jsonb) to authenticated;
grant execute on function public.golfer_remove_push(text, text) to authenticated;
grant execute on function public.golfer_account_count(uuid) to authenticated;

-- The old shared-password access is turned off: it let anyone pick any name and see that golfer's scorecards.
revoke execute on function public.get_league_data(text, text) from anon, authenticated, public;
revoke execute on function public.save_push_sub(text, text, text, jsonb) from anon, authenticated, public;
revoke execute on function public.remove_push_sub(text, text, text) from anon, authenticated, public;
