-- LIVE (scoreflightgolf.com / scoreflight.ca) database only. Not for the demo.
-- Visitor counter: the Coming Soon page logs a visit (no names, emails or IP addresses:
-- just the time, which address, and a random id kept in that browser).
-- Anyone can add a visit through log_visit(); only a Score Flight owner can read the totals.

create table if not exists public.site_visits (
  id bigserial primary key,
  at timestamptz not null default now(),
  host text not null,
  visitor text not null
);
create index if not exists site_visits_at on public.site_visits(at);
create index if not exists site_visits_visitor on public.site_visits(visitor, at);
alter table public.site_visits enable row level security;   -- no policies: nobody reads or writes it directly
revoke all on public.site_visits from anon, authenticated;

create or replace function public.log_visit(site text, who text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if site not in ('scoreflightgolf.com', 'scoreflight.ca') then return; end if;
  if who is null or length(who) < 8 or length(who) > 64 then return; end if;
  -- the same browser reopening the page within 30 minutes is one visit
  if exists (select 1 from public.site_visits where visitor = who and host = site and at > now() - interval '30 minutes') then return; end if;
  insert into public.site_visits(host, visitor) values (site, who);
end $$;

create or replace function public.site_visit_stats() returns jsonb
language plpgsql security definer set search_path = public as $$
declare today_start timestamptz := date_trunc('day', now() at time zone 'America/Halifax') at time zone 'America/Halifax';
begin
  if auth.uid() is null or not exists (select 1 from public.app_owners where user_id = auth.uid()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'today',      (select count(distinct visitor) from site_visits where at >= today_start),
    'week',       (select count(distinct visitor) from site_visits where at >= now() - interval '7 days'),
    'total',      (select count(distinct visitor) from site_visits),
    'visits',     (select count(*) from site_visits),
    'com',        (select count(distinct visitor) from site_visits where host = 'scoreflightgolf.com'),
    'ca',         (select count(distinct visitor) from site_visits where host = 'scoreflight.ca'));
end $$;

revoke all on function public.log_visit(text, text) from public;
revoke all on function public.site_visit_stats() from public;
grant execute on function public.log_visit(text, text) to anon, authenticated;
grant execute on function public.site_visit_stats() to authenticated;
