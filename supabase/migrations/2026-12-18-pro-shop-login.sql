-- The pro shop signs in with its own email + password (a normal Supabase login) instead of a shared code.
-- The club always comes from WHO is signed in, so two clubs can never open each other's pro shop.
-- The logins are made by the "shop-login" Edge Function (club admin only). Run on demo AND live.

create table if not exists public.shop_logins (
  league_id uuid primary key references public.leagues on delete cascade,
  user_id uuid not null unique references auth.users on delete cascade,
  email text not null,
  updated_at timestamptz not null default now()
);
alter table public.shop_logins enable row level security;
revoke all on public.shop_logins from anon, authenticated;
grant select on public.shop_logins to authenticated;
grant all on public.shop_logins to service_role;
drop policy if exists own_shop_login on public.shop_logins;
create policy own_shop_login on public.shop_logins for select to authenticated using (public.is_owner(league_id));

-- Every shop_* function gets its club here. The old s (club name) and code values are ignored.
create or replace function public.shop_league(s text, code text) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare lid uuid;
begin
  select league_id into lid from public.shop_logins where user_id = auth.uid();
  if lid is null then raise exception 'not a pro shop login' using errcode = '42501'; end if;
  return lid;
end $$;
revoke execute on function public.shop_league(text, text) from public, anon, authenticated;

-- The club's name when the signed-in login is a pro shop login, otherwise null
-- (Admin uses it when the pro shop signs in on the wrong page)
create or replace function public.shop_me() returns text
language sql stable security definer set search_path = public as $$
  select l.name from public.shop_logins x join public.leagues l on l.id = x.league_id where x.user_id = auth.uid();
$$;
revoke execute on function public.shop_me() from public, anon;
grant execute on function public.shop_me() to authenticated;

-- Nobody who is not signed in can call the pro shop functions at all
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace
     and p.proname in ('shop_tourns','shop_open','shop_directory','shop_reg_set','shop_reg_del',
                       'shop_league_week','shop_signup_set','shop_signup_del','shop_week_names') loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop; end $$;

-- The shared code no longer opens anything
drop function if exists public.shop_find(text);
drop function if exists public.shop_set_code(uuid, text);
drop function if exists public.shop_has_code(uuid);
-- (the old shop_codes table stays, locked and unused; nothing reads it any more)
