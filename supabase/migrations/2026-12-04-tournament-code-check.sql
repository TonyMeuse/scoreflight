-- League Admin: opening a tournament asks for that tournament's access code every time.
-- tourn_ok lets the league owner in without a code, so this checks the code itself.
-- Safe to run on the live database: it only adds one function.
create or replace function public.tourn_code_check(tid uuid, code text) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from public.tournaments t where t.id = tid and public.is_owner(t.league_id)
    and t.code_hash is not null and coalesce(code,'') <> '' and t.code_hash = crypt(code, t.code_hash));
$$;
revoke execute on function public.tourn_code_check(uuid, text) from public, anon;
grant execute on function public.tourn_code_check(uuid, text) to authenticated;
