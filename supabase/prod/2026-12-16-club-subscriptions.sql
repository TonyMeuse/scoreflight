-- LIVE (scoreflightgolf.com / scoreflight.ca) database only. Not for the demo.
-- Club subscriptions (Stripe). A login can create its club only while it has a paid subscription
-- (and only one club per subscription). Score Flight owners (app_owners) can always create clubs.
-- Rows are written only by the "billing" server function (service role); a login can read its own row.

create table if not exists public.club_subs (
  user_id uuid primary key references auth.users on delete cascade,
  stripe_customer text,
  stripe_sub text,
  status text not null default 'none',      -- Stripe's subscription status: active, trialing, past_due, canceled, ...
  plan text,                                -- month or year
  current_period_end timestamptz,
  updated_at timestamptz default now()
);
alter table public.club_subs enable row level security;
drop policy if exists own_sub on public.club_subs;
create policy own_sub on public.club_subs for select to authenticated using (user_id = auth.uid());
revoke all on public.club_subs from anon, authenticated;
grant select on public.club_subs to authenticated;

create or replace function public.create_league(league_name text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare base text; s text; new_id uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from public.app_owners where user_id = auth.uid()) then
    -- a paying club: one club per subscription
    if not exists (select 1 from public.club_subs where user_id = auth.uid() and status in ('active', 'trialing'))
       or exists (select 1 from public.leagues where owner = auth.uid()) then
      raise exception 'not allowed' using errcode = '42501';
    end if;
  end if;
  if coalesce(trim(league_name), '') = '' then raise exception 'name required'; end if;
  base := trim(both '-' from regexp_replace(replace(lower(league_name), '''', ''), '[^a-z0-9]+', '-', 'g'));
  if base = '' then base := 'league'; end if;
  s := left(base, 24);
  while exists (select 1 from public.leagues where slug = s) loop
    s := left(base, 19) || '-' || substr(md5(random()::text), 1, 4);
  end loop;
  insert into public.leagues(slug, name, owner) values (s, trim(league_name), auth.uid()) returning id into new_id;
  return jsonb_build_object('id', new_id, 'slug', s, 'name', trim(league_name));
end $$;

-- (added after testing) newer projects don't give the server's service role table access automatically
grant select, insert, update, delete on public.club_subs to service_role;
grant select on public.app_owners to service_role;
