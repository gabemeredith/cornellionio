-- Cornellion schema v0.
-- Answers are private (never readable by the browser). Scoring happens in the
-- score-answer edge function using the service role.

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  netid text unique not null,           -- parsed from the @cornell.edu email
  display_name text,
  class_year int,
  created_at timestamptz default now()
);

create table public.prompts (
  id text primary key,
  text text not null,
  category text,
  created_at timestamptz default now()
);

create table public.answers (
  id text not null,
  prompt_id text not null references public.prompts on delete cascade,
  canonical text not null,
  aliases text[] not null default '{}',
  editorial_tier text not null check (editorial_tier in
    ('FRESHMAN','BEARLY','SCHOOLER','GRIZZLY','TOUCHDOWN','CORNELLIAN')),
  times_given int not null default 0,   -- crowd counter, feeds rarity once plays >= 200
  primary key (prompt_id, id)
);

-- Which 7 prompts run on which day.
create table public.daily_puzzles (
  day date primary key,
  prompt_ids text[] not null check (array_length(prompt_ids, 1) = 7)
);

create table public.submissions (
  user_id uuid references auth.users on delete cascade,
  day date not null references public.daily_puzzles,
  prompt_id text not null references public.prompts,
  guess text not null,
  answer_id text,                       -- null if rejected
  points int not null default 0,
  created_at timestamptz default now(),
  primary key (user_id, day, prompt_id) -- one scored attempt per prompt per day
);

-- Raw unmatched guesses are gold: they show us valid answers missing from the list.
create view public.unmatched_guesses as
  select prompt_id, lower(guess) as guess, count(*) as n
  from public.submissions where answer_id is null and guess <> ''
  group by 1, 2 order by n desc;

create view public.daily_leaderboard as
  select s.day, p.netid, p.display_name, sum(s.points) as points
  from public.submissions s join public.profiles p on p.id = s.user_id
  group by 1, 2, 3;

alter table public.profiles enable row level security;
alter table public.prompts enable row level security;
alter table public.answers enable row level security;
alter table public.daily_puzzles enable row level security;
alter table public.submissions enable row level security;

create policy "profiles readable" on public.profiles for select using (true);
create policy "own profile" on public.profiles for update using (auth.uid() = id);
create policy "prompts readable" on public.prompts for select using (true);
create policy "puzzles readable" on public.daily_puzzles for select using (day <= current_date);
create policy "own submissions" on public.submissions for select using (auth.uid() = user_id);
-- No policies on answers: only the service role (edge function) can read them.
-- No insert policy on submissions: only the edge function writes scores.
