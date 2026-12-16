-- LIVE (scoreflightgolf.com) database only. Not for the demo.
-- Only a Score Flight owner (a login listed in app_owners) can create a club/league.
-- Anyone else who signs in gets "not allowed", so nobody can set up a club for free.

create or replace function public.create_league(league_name text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare base text; s text; new_id uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from public.app_owners where user_id = auth.uid()) then
    raise exception 'not allowed' using errcode = '42501';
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
