// Talking to the server: save a finished game, read the leaderboard.
import { supabase } from '../auth/auth.js';

// The game day follows Ithaca time, so everyone's "today" flips at midnight Eastern.
export function cornellDay(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

// Only ids go to the server. It looks up the points itself, so a browser can't send "700".
export function toSubmission(day, results) {
  return day.prompts.map((p, i) => ({
    prompt_id: p.id,
    answer_id: results[i]?.accepted ? results[i].answerId : null,
    guess: results[i]?.guess ?? '',
    misses: results[i]?.misses ?? [],
  }));
}

export async function submitGame(dayKey, submission) {
  const { data, error } = await supabase.rpc('submit_game', { p_day: dayKey, p_results: submission });
  if (error) {
    if (/already played/i.test(error.message)) return { alreadyPlayed: true };
    throw new Error(error.message);
  }
  return data; // { score, steps, rank }
}

export async function getLeaderboard(dayKey /* null = all time */) {
  const { data, error } = await supabase.rpc('get_leaderboard', { p_day: dayKey, p_limit: 10 });
  if (error) throw new Error(error.message);
  return data;
}

// Everyone's scores for a day, as [{ score, n }]. Empty in guest mode or on any error,
// because the curve is a nice-to-have and should never break the results screen.
export async function getScoreCurve(dayKey) {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('get_score_curve', { p_day: dayKey });
  return error ? [] : data ?? [];
}
