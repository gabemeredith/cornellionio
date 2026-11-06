-- Cornellion schema.
-- Sign-in: Supabase email code/link. Only @cornell.edu addresses can create accounts
-- (enforced here in the database, not just in the browser).
-- Scores: the server re-computes points from its own answer table; one game per person per day.

-- ---------- players ----------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  netid text unique not null,           -- the part before @cornell.edu
  display_name text check (char_length(display_name) between 1 and 24),
  created_at timestamptz not null default now()
);

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email is null or lower(new.email) !~ '^[a-z0-9._-]+@cornell\.edu$' then
    raise exception 'Cornellion is only for @cornell.edu emails';
  end if;
  insert into public.profiles (id, netid) values (new.id, split_part(lower(new.email), '@', 1));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- the answer bank (seeded from research/answers.json) ----------
create table public.prompts (
  id text primary key,
  text text not null
);

create table public.answers (
  prompt_id text not null references public.prompts on delete cascade,
  id text not null,
  canonical text not null,
  tier text not null check (tier in ('FRESHMAN','BEARLY','SCHOOLER','GRIZZLY','TOUCHDOWN','CORNELLIAN')),
  accepted boolean not null default true,  -- false: closed places, faculty, statues...
  primary key (prompt_id, id)
);

create function public.tier_points(t text) returns int
language sql immutable as $$
  select case t when 'FRESHMAN' then 10 when 'BEARLY' then 15 when 'SCHOOLER' then 30
                when 'GRIZZLY' then 60 when 'TOUCHDOWN' then 85 when 'CORNELLIAN' then 100 else 0 end
$$;

-- ---------- games ----------
create table public.games (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  score int not null check (score between 0 and 700),
  steps int not null check (steps between 0 and 161),
  results jsonb not null,               -- [{prompt_id, answer_id, guess, misses}]
  created_at timestamptz not null default now(),
  primary key (user_id, day)            -- only your first climb each day counts
);

create function public.cornell_today() returns date
language sql stable as $$ select (now() at time zone 'America/New_York')::date $$;

-- Save a finished game. Points come from the answer table, never from the browser.
create function public.submit_game(p_day date, p_results jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_score int;
  v_steps int;
  v_rank int;
  v_n int;
begin
  if v_uid is null then raise exception 'sign in first'; end if;
  if p_day not between public.cornell_today() - 1 and public.cornell_today() then
    raise exception 'that day is closed';
  end if;
  if jsonb_typeof(p_results) <> 'array' then raise exception 'bad results'; end if;
  v_n := jsonb_array_length(p_results);
  if v_n < 1 or v_n > 7 then raise exception 'bad results'; end if;
  if (select count(distinct r->>'prompt_id') from jsonb_array_elements(p_results) r) <> v_n then
    raise exception 'duplicate prompts';
  end if;

  select coalesce(sum(public.tier_points(a.tier)), 0) into v_score
  from jsonb_array_elements(p_results) r
  left join public.answers a
    on a.prompt_id = r->>'prompt_id' and a.id = r->>'answer_id' and a.accepted;

  v_steps := least(161, round(v_score / 700.0 * 161));

  insert into public.games (user_id, day, score, steps, results)
  values (v_uid, p_day, v_score, v_steps, p_results)
  on conflict (user_id, day) do nothing;
  if not found then raise exception 'already played today'; end if;

  select count(*) + 1 into v_rank from public.games where day = p_day and score > v_score;
  return jsonb_build_object('score', v_score, 'steps', v_steps, 'rank', v_rank);
end $$;

-- Top players for a day (p_day) or all time (p_day null). Includes the caller's own row.
create function public.get_leaderboard(p_day date default null, p_limit int default 10)
returns table (rank bigint, netid text, display_name text, score bigint, games bigint, is_me boolean)
language sql stable security definer set search_path = public as $$
  with totals as (
    select g.user_id, sum(g.score)::bigint as score, count(*)::bigint as games
    from public.games g
    where p_day is null or g.day = p_day
    group by g.user_id
  ), ranked as (
    select rank() over (order by t.score desc) as rank, p.netid, p.display_name, t.score, t.games,
           t.user_id = auth.uid() as is_me
    from totals t join public.profiles p on p.id = t.user_id
  )
  select * from ranked
  where rank <= least(p_limit, 50) or is_me
  order by rank, netid
$$;

-- ---------- access rules ----------
alter table public.profiles enable row level security;
alter table public.prompts enable row level security;
alter table public.answers enable row level security;
alter table public.games enable row level security;

create policy "profiles are readable" on public.profiles for select using (true);
create policy "edit your own name" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "prompts are readable" on public.prompts for select using (true);
create policy "see your own games" on public.games for select using (auth.uid() = user_id);
-- answers: no policies, so only the server functions above can read them.
-- games: no insert policy, so scores only enter through submit_game().

grant execute on function public.submit_game(date, jsonb) to authenticated;
grant execute on function public.get_leaderboard(date, int) to anon, authenticated;

-- Players may change only their display name (not their NetID).
revoke update on public.profiles from authenticated, anon;
grant update (display_name) on public.profiles to authenticated;
revoke execute on function public.submit_game(date, jsonb) from public, anon;
