// The "how did everyone do" curve on the results screen.
import { MAX_POINTS } from './tiers.js';

// Below this many players a curve is mostly noise, so we show a placeholder instead.
export const MIN_PLAYERS_FOR_CURVE = 5;

// Share of players you beat (strictly lower score), as a whole percent. counts = [{ score, n }].
export function betterThan(counts, mine) {
  const total = counts.reduce((s, c) => s + Number(c.n), 0);
  if (!total) return null;
  const below = counts.reduce((s, c) => s + (c.score < mine ? Number(c.n) : 0), 0);
  return Math.round((below / total) * 100);
}

// A smooth curve through the scores: every player adds a small bell at their score and we
// add the bells up (a "kernel density estimate"). Returns `samples` points [{ x, y }] with
// x in points (0..700) and y scaled so the tallest point is 1.
export function smoothCurve(counts, { samples = 141, width = 35 } = {}) {
  const ys = Array.from({ length: samples }, (_, i) => {
    const x = (i / (samples - 1)) * MAX_POINTS;
    return counts.reduce((s, c) => s + Number(c.n) * Math.exp(-0.5 * ((x - c.score) / width) ** 2), 0);
  });
  const top = Math.max(...ys) || 1;
  return ys.map((y, i) => ({ x: (i / (samples - 1)) * MAX_POINTS, y: y / top }));
}
