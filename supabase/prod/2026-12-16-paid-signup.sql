-- LIVE database only. Pay-first sign-up: the "billing" server function (service role) checks whether an
-- email already has a login, and makes the club for a brand-new login right after its payment.
-- Neither function can be called from the website directly.

create or replace function public.login_exists(e text) returns boolean
language sql security definer set search_path = public, auth as $$
  select exists (select 1 from auth.users where lower(email) = lower(trim(e)));
$$;

create or replace function public.create_league_for(uid uuid, league_name text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare base text; s text; new_id uuid;
begin
  if coalesce(trim(league_name), '') = '' then raise exception 'name required'; end if;
  select id, slug into new_id, s from public.leagues where owner = uid limit 1;   -- already made: return it
  if new_id is not null then
    return jsonb_build_object('id', new_id, 'slug', s, 'name', (select name from public.leagues where id = new_id));
  end if;
  base := trim(both '-' from regexp_replace(replace(lower(league_name), '''', ''), '[^a-z0-9]+', '-', 'g'));
  if base = '' then base := 'league'; end if;
  s := left(base, 24);
  while exists (select 1 from public.leagues where slug = s) loop
    s := left(base, 19) || '-' || substr(md5(random()::text), 1, 4);
  end loop;
  insert into public.leagues(slug, name, owner) values (s, trim(league_name), uid) returning id into new_id;
  return jsonb_build_object('id', new_id, 'slug', s, 'name', trim(league_name));
end $$;

revoke all on function public.login_exists(text) from public, anon, authenticated;
revoke all on function public.create_league_for(uuid, text) from public, anon, authenticated;
grant execute on function public.login_exists(text) to service_role;
grant execute on function public.create_league_for(uuid, text) to service_role;
