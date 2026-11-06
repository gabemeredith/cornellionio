import { matchAnswer } from './match.js';
import { resolveTier } from './tiers.js';

/**
 * Score one guess. In production this runs server-side (supabase/functions/score-answer)
 * so answer lists never ship to the browser. Locally it runs on the sample data.
 */
export function scoreGuess(input, prompt, stats = {}) {
  const ans = matchAnswer(input, prompt.answers);
  if (!ans) return { accepted: false, points: 0, tier: null, answer: null };
  const tier = resolveTier({
    editorialTier: ans.tier,
    timesGiven: stats[ans.id] ?? 0,
    totalPlays: stats.__total ?? 0,
  });
  return { accepted: true, points: tier.points, tier, answer: ans.canonical };
}
