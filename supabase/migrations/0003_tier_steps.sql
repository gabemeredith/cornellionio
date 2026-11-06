-- Steps now follow tiers, not raw points (an obvious answer barely moves the bear, a rare one
-- launches it). Seven One-in-a-Cornellians = 161 = the bells. Mirrors TIER_STEPS in src/scoring/tiers.js.
create or replace function public.tier_steps(t text) returns int
language sql immutable as $$
  select case t when 'FRESHMAN' then 2 when 'BEARLY' then 4 when 'SCHOOLER' then 7
                when 'GRIZZLY' then 13 when 'TOUCHDOWN' then 19 when 'CORNELLIAN' then 23 else 0 end
$$;

create or replace function public.submit_game(p_day date, p_results jsonb) returns jsonb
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

  select coalesce(sum(public.tier_points(a.tier)), 0), least(161, coalesce(sum(public.tier_steps(a.tier)), 0))
    into v_score, v_steps
  from jsonb_array_elements(p_results) r
  left join public.answers a
    on a.prompt_id = r->>'prompt_id' and a.id = r->>'answer_id' and a.accepted;

  insert into public.games (user_id, day, score, steps, results)
  values (v_uid, p_day, v_score, v_steps, p_results)
  on conflict (user_id, day) do nothing;
  if not found then raise exception 'already played today'; end if;

  select count(*) + 1 into v_rank from public.games where day = p_day and score > v_score;
  return jsonb_build_object('score', v_score, 'steps', v_steps, 'rank', v_rank);
end $$;

revoke execute on function public.submit_game(date, jsonb) from public, anon;
grant execute on function public.submit_game(date, jsonb) to authenticated;
