-- Score Flight Owner page: one read-only overview of every club using Score Flight.
-- Only logins listed in app_owners can call it. It never changes anything.

create table if not exists public.app_owners (
  user_id uuid primary key references auth.users on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.app_owners enable row level security;   -- no policies: nobody reads it directly
revoke all on public.app_owners from anon, authenticated;

-- The owner's login is added separately (not kept in this file):
--   insert into public.app_owners(user_id) select id from auth.users where email = '<owner email>';

create or replace function public.owner_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not exists (select 1 from public.app_owners where user_id = auth.uid()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(c order by (c->>'demo')::boolean, c->>'lastActive' desc nulls last)
    from (
      select jsonb_build_object(
        'id', l.id,
        'slug', l.slug,
        'name', l.name,
        'demo', l.slug = 'demo-league',
        'joined', l.created_at,
        'adminEmail', u.email,
        'leagueName', s.data#>>'{settings,leagueName}',
        'roster', (select count(*) from jsonb_array_elements(coalesce(s.data->'golfers','[]'::jsonb)) g
                    where coalesce((g->>'active')::boolean, true) and not coalesce((g->>'test')::boolean, false)),
        'skins', coalesce((s.data#>>'{settings,skins}')::boolean, true),
        'money', coalesce((s.data#>>'{settings,money}')::boolean, true),
        'listLoaded', d.data->>'loadedAt',
        'listCount', coalesce(jsonb_array_length(d.data->'people'), 0),
        'nights', (select count(*) from public.published_weeks w where w.league_id = l.id),
        'lastNight', (select max(w.week_date) from public.published_weeks w where w.league_id = l.id),
        'tournaments', (select count(*) from public.tournaments t where t.league_id = l.id),
        'lastTournament', (select t.name || coalesce(' ' || t.year, '') from public.tournaments t where t.league_id = l.id order by t.created_at desc limit 1),
        'accounts', (select count(*) from public.golfer_accounts a where a.league_id = l.id),
        'phones', (select count(distinct p.endpoint) from public.push_subs p where p.league_id = l.id),
        'lastActive', greatest(s.updated_at, d.updated_at,
                        (select max(t.updated_at) from public.tournaments t where t.league_id = l.id),
                        (select max(x.updated_at) from public.league_signups x where x.league_id = l.id),
                        (select max(w.published_at) from public.published_weeks w where w.league_id = l.id))
      ) c
      from public.leagues l
      join auth.users u on u.id = l.owner
      left join public.league_state s on s.league_id = l.id
      left join public.course_directory d on d.league_id = l.id
    ) x
  ), '[]'::jsonb);
end $$;

revoke execute on function public.owner_overview() from public, anon;
grant execute on function public.owner_overview() to authenticated;
