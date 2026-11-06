import { matchGuess } from './match.js';
import { resolveTier } from './tiers.js';

/**
 * Score one guess. In production this runs server-side (supabase/functions/score-answer)
 * so answer lists never ship to the browser. Locally it runs on the sample data.
 *
 * Returns { accepted, points, tier, answer, corrected, closed }.
 * - corrected: we autocorrected the spelling or filled in the full name
 * - closed: they named a real place that has closed (not accepted, but a fun message)
 */
export function scoreGuess(input, prompt, stats = {}) {
  const hit = matchGuess(input, prompt.answers);
  if (!hit) return { accepted: false, points: 0, tier: null, answer: null, corrected: false, closed: false };
  const { answer: ans, corrected } = hit;
  if (ans.status === 'closed') return { accepted: false, points: 0, tier: null, answer: ans.canonical, corrected, closed: true, note: ans.note };
  if (ans.kind === 'faculty_not_alum') return { accepted: false, points: 0, tier: null, answer: ans.canonical, corrected, notAlum: true };
  const tier = resolveTier({
    editorialTier: ans.tier,
    timesGiven: stats[ans.id] ?? 0,
    totalPlays: stats.__total ?? 0,
  });
  return { accepted: true, points: tier.points, tier, answer: ans.canonical, answerId: ans.id, corrected, closed: false };
}
