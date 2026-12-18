-- LIVE database, BEFORE real clubs only: back to a clean slate, as if no club had ever signed up.
-- Permanently deletes every club (with its golfers, leagues, tournaments, results, pro shop login, phone alerts)
-- and every login, except the Score Flight owner's. Keeps the owner login, the visitor counter and all the software.
-- NEVER run it once a real club has signed up. Run it only when the user asks, after confirming what is there.
do $$ begin
  if not exists (select 1 from public.app_owners o join auth.users u on u.id = o.user_id) then
    raise exception 'no owner login found: nothing was deleted';
  end if;
  if (select count(*) from public.leagues) > 5 then
    raise exception 'more than 5 clubs: this does not look like testing, nothing was deleted';
  end if;
  delete from public.leagues where true;       -- everything that belongs to a club goes with it
  delete from auth.users u where not exists (select 1 from public.app_owners o where o.user_id = u.id);
end $$;
select (select count(*) from public.leagues) as clubs, (select count(*) from auth.users) as logins,
  (select count(*) from public.app_owners) as owners, (select count(*) from public.course_directory) as golfer_lists,
  (select count(*) from public.tournaments) as tournaments, (select count(*) from public.golfer_accounts) as golfer_accounts,
  (select count(*) from public.push_subs) as phone_alerts, (select count(*) from public.shop_logins) as shop_logins,
  (select count(*) from public.club_subs) as subscriptions, (select count(*) from public.site_visits) as visits_kept;
