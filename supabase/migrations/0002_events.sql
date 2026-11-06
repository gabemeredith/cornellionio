-- Launch polish: a tiny game funnel and a tiny error log.
-- Both tables are locked down (RLS on, no policies). The only way in is the two
-- security definer functions below, which validate and rate limit what they accept.

-- ---------- game funnel ----------
create table if not exists public.events (
  id bigserial primary key,
  kind text not null check (kind in ('visit','start','finish','share','signin')),
  day date not null default (now() at time zone 'America/New_York')::date,
  session text not null check (char_length(session) <= 40),
  score int,
  created_at timestamptz default now()
);
create index if not exists events_day_kind_idx on public.events (day, kind);
create index if not exists events_session_day_idx on public.events (session, day);
alter table public.events enable row level security;

create or replace function public.log_event(p_kind text, p_session text, p_score int default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_kind is null or p_kind not in ('visit','start','finish','share','signin') then
    return;
  end if;
  if p_session is null or char_length(p_session) = 0 or char_length(p_session) > 40 then
    return;
  end if;
  -- Abuse guard: one session can log at most 50 events per day.
  if (select count(*) from public.events
        where session = p_session
          and day = (now() at time zone 'America/New_York')::date) > 50 then
    return;
  end if;
  insert into public.events (kind, session, score) values (p_kind, p_session, p_score);
end;
$$;

revoke all on function public.log_event(text, text, int) from public;
grant execute on function public.log_event(text, text, int) to anon, authenticated;

-- One row per day: how many people visited, started, finished, and so on.
-- Counts distinct sessions, so a refresh does not count twice.
create or replace function public.daily_funnel()
returns table (day date, visits bigint, starts bigint, finishes bigint, finish_rate numeric, shares bigint, signins bigint)
language sql
security definer
set search_path = public
as $$
  select e.day,
         count(distinct session) filter (where kind = 'visit'),
         count(distinct session) filter (where kind = 'start'),
         count(distinct session) filter (where kind = 'finish'),
         round(100.0 * count(distinct session) filter (where kind = 'finish')
               / nullif(count(distinct session) filter (where kind = 'start'), 0), 1),
         count(distinct session) filter (where kind = 'share'),
         count(distinct session) filter (where kind = 'signin')
  from public.events e
  group by e.day
  order by e.day desc;
$$;

-- Owner-only: read it from the Supabase SQL editor (select * from daily_funnel();), not from the game.
revoke all on function public.daily_funnel() from public, anon, authenticated;

-- ---------- error log ----------
create table if not exists public.client_errors (
  id bigserial primary key,
  message text not null check (char_length(message) <= 500),
  stack text check (char_length(stack) <= 4000),
  url text check (char_length(url) <= 300),
  user_agent text check (char_length(user_agent) <= 300),
  created_at timestamptz default now()
);
create index if not exists client_errors_created_idx on public.client_errors (created_at);
alter table public.client_errors enable row level security;

create or replace function public.log_client_error(p_message text, p_stack text, p_url text, p_ua text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_message is null or char_length(p_message) = 0 then
    return;
  end if;
  -- Global flood guard: stop logging if 500 errors came in during the last hour.
  if (select count(*) from public.client_errors where created_at > now() - interval '1 hour') > 500 then
    return;
  end if;
  insert into public.client_errors (message, stack, url, user_agent)
  values (left(p_message, 500), left(p_stack, 4000), left(p_url, 300), left(p_ua, 300));
end;
$$;

revoke all on function public.log_client_error(text, text, text, text) from public;
grant execute on function public.log_client_error(text, text, text, text) to anon, authenticated;
