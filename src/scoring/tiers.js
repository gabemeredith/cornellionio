// Rarity tiers. Point values mirror Krillion (10/15/30/60/85/100, max 100 per prompt).
// The id is what the data uses; the name is what players see.
export const TIERS = {
  FRESHMAN: { id: 'FRESHMAN', name: 'Freshman', points: 10 }, // everyone said it
  BEARLY: { id: 'BEARLY', name: 'Bearly Counts', points: 15 }, // cheeky answer we chose to allow
  SCHOOLER: { id: 'SCHOOLER', name: 'Schooler', points: 30 },
  GRIZZLY: { id: 'GRIZZLY', name: 'Grizzly', points: 60 },
  TOUCHDOWN: { id: 'TOUCHDOWN', name: 'Touchdown', points: 85 }, // Cornell's original bear mascot
  CORNELLIAN: { id: 'CORNELLIAN', name: 'One in a Cornellian', points: 100 },
};

export const PROMPTS_PER_DAY = 7;
export const SECONDS_PER_PROMPT = 25;
export const MAX_POINTS = PROMPTS_PER_DAY * 100;

// McGraw Tower has 161 steps. A perfect day climbs all of them and rings the chimes.
export const TOWER_STEPS = 161;
// Steps climbed per answer (capped at 161, the bells). Steeper than points, so rare answers
// launch the bear. The top is reachable with a strong day, not a perfect one: about 23 steps a
// prompt on average, e.g. 3 Touchdowns + 4 Grizzlies, or 6 Touchdowns. 7 Grizzlies = 147, just short.
export const TIER_STEPS = { FRESHMAN: 6, BEARLY: 8, SCHOOLER: 14, GRIZZLY: 21, TOUCHDOWN: 27, CORNELLIAN: 34 };
export const stepsFor = (results) =>
  Math.min(TOWER_STEPS, results.reduce((n, r) => n + (r.accepted ? TIER_STEPS[r.tier.id] ?? 0 : 0), 0));

export const pointsToSteps = (points) =>
  Math.min(TOWER_STEPS, Math.round((points / MAX_POINTS) * TOWER_STEPS));

// Crowd-frequency thresholds (share of players who gave this answer).
// Used once a prompt has enough plays to trust the crowd over the editor.
const FREQ_BANDS = [
  [0.2, TIERS.FRESHMAN],
  [0.05, TIERS.SCHOOLER],
  [0.01, TIERS.GRIZZLY],
  [0.002, TIERS.TOUCHDOWN],
  [0, TIERS.CORNELLIAN],
];

export const MIN_PLAYS_FOR_CROWD = 200;

export function tierFromFrequency(share) {
  for (const [min, tier] of FREQ_BANDS) if (share >= min) return tier;
  return TIERS.CORNELLIAN;
}

/**
 * Pick the tier for an accepted answer.
 * - BEARLY is always editorial (a joke answer the editor chose to allow).
 * - Below MIN_PLAYS_FOR_CROWD plays, trust the editor's seeded tier.
 * - After that, the crowd decides how rare an answer really is at Cornell.
 */
export function resolveTier({ editorialTier, timesGiven = 0, totalPlays = 0 }) {
  if (editorialTier === 'BEARLY') return TIERS.BEARLY;
  if (totalPlays < MIN_PLAYS_FOR_CROWD) return TIERS[editorialTier] ?? TIERS.SCHOOLER;
  return tierFromFrequency(timesGiven / totalPlays);
}
