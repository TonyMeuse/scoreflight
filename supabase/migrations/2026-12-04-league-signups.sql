-- Pro shop signs golfers up for the next men's league night (the "League night" date on League Admin → Check-In).
-- Sign-ups live in their own table so the pro shop and League Admin never overwrite each other.
-- Safe to run on the live database: it adds one table and a few functions; nothing existing changes.

create table if not exists public.league_signups (
  league_id uuid not null references public.leagues on delete cascade,
  week_date date not null,
  golfer_id text not null check (length(golfer_id) between 1 and 60),   -- the golfer's id on the league roster
  data jsonb not null default '{}'::jsonb,                              -- skins (false = out), paid, by ('shop' / 'admin')
  reg_at timestamptz not null default now(),
  updated_at timestamptz default now(),
  primary key (league_id, week_date, golfer_id)
);
alter table public.league_signups enable row level security;
revoke all on public.league_signups from anon, authenticated;
grant select, insert, update, delete on public.league_signups to authenticated;
grant all on public.league_signups to service_role;
-- League Admin (the league's owner) reads and writes its own league's sign-ups directly
drop policy if exists "owner reads signups" on public.league_signups;
create policy "owner reads signups" on public.league_signups for select to authenticated using (public.is_owner(league_id));
drop policy if exists "owner writes signups" on public.league_signups;
create policy "owner writes signups" on public.league_signups for all to authenticated using (public.is_owner(league_id)) with check (public.is_owner(league_id));

-- Pro shop: the next league night (date, course), the roster, and who is signed up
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
    'golfers', coalesce((select jsonb_agg(jsonb_build_object('id', g->>'id', 'name', g->>'name', 'index', g->'index', 'gcn', g->>'gcn') order by g->>'name')
                 from jsonb_array_elements(coalesce(d->'golfers','[]'::jsonb)) g where coalesce((g->>'active')::boolean, true)), '[]'::jsonb),
    'signups', coalesce((select jsonb_agg(jsonb_build_object('gid', x.golfer_id, 'data', x.data, 'regAt', x.reg_at) order by x.reg_at)
                 from public.league_signups x where x.league_id = lid and x.week_date = wd), '[]'::jsonb));
end $$;

create or replace function public.shop_signup_set(s text, code text, d date, g text, pdata jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare lid uuid := public.shop_league(s, code);
begin
  insert into public.league_signups(league_id, week_date, golfer_id, data) values (lid, d, g, coalesce(pdata, '{}'::jsonb))
  on conflict (league_id, week_date, golfer_id) do update set data = excluded.data, updated_at = now();
end $$;

create or replace function public.shop_signup_del(s text, code text, d date, g text) returns void
language plpgsql security definer set search_path = public as $$
declare lid uuid := public.shop_league(s, code);
begin
  delete from public.league_signups where league_id = lid and week_date = d and golfer_id = g;
end $$;

grant execute on function public.shop_league_week(text, text) to anon, authenticated;
grant execute on function public.shop_signup_set(text, text, date, text, jsonb) to anon, authenticated;
grant execute on function public.shop_signup_del(text, text, date, text) to anon, authenticated;
