# Launch notes

Two small tables in Supabase tell you how the launch is going. Run the SQL below in the
Supabase SQL editor. Apply `supabase/migrations/0002_events.sql` first.

Page views and visitor counts also show up in the Vercel Analytics tab (no setup beyond deploying).

## How many people played?

```sql
select * from public.daily_funnel();
```

One row per day (New York time): visits, starts (pressed Climb), finishes, finish_rate
(finishes as a percent of starts), shares, and signins. Each number counts distinct browser
tabs, so a refresh does not count twice.

## What scores are people getting?

```sql
select day, count(*) as finishes, round(avg(score)) as avg_score, max(score) as best
from public.events where kind = 'finish' group by day order by day desc;
```

## What is breaking?

```sql
-- Most common errors in the last 24 hours
select message, count(*) as times, max(created_at) as last_seen
from public.client_errors
where created_at > now() - interval '24 hours'
group by message order by times desc limit 20;

-- Full detail for the newest ones
select created_at, message, url, user_agent, stack
from public.client_errors order by created_at desc limit 10;
```

## Good to know

- Guest mode (no Supabase keys) sends nothing.
- Each browser tab sends at most 10 error reports, and each message only once.
- If 500 errors arrive in one hour, logging pauses until the hour rolls over.
- One tab can log at most 50 funnel events a day.
- Nothing here stores names, emails, or NetIDs. The session id is random.
