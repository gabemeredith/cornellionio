-- How everyone scored on a day, for the curve on the results screen.
-- Returns only (score, how many people got it). No names or ids, so anyone may read it.
create or replace function public.get_score_curve(p_day date)
returns table (score int, n bigint)
language sql stable security definer set search_path = public as $$
  select g.score, count(*)::bigint as n
  from public.games g
  where g.day = p_day
  group by g.score
  order by g.score
$$;

revoke execute on function public.get_score_curve(date) from public;
grant execute on function public.get_score_curve(date) to anon, authenticated;
