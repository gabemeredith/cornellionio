import { describe, it, expect } from 'vitest';
import { betterThan, smoothCurve } from '../src/scoring/curve.js';

const counts = [
  { score: 100, n: 2 },
  { score: 200, n: 5 },
  { score: 300, n: 3 },
];

describe('score curve', () => {
  it('counts only players with a strictly lower score', () => {
    expect(betterThan(counts, 200)).toBe(20); // 2 of 10
    expect(betterThan(counts, 301)).toBe(100);
    expect(betterThan(counts, 50)).toBe(0);
  });
  it('has no percent when nobody has played', () => {
    expect(betterThan([], 200)).toBe(null);
  });
  it('peaks at the most common score and spans 0..700', () => {
    const c = smoothCurve(counts);
    const peak = c.reduce((a, b) => (b.y > a.y ? b : a));
    expect(peak.y).toBe(1);
    expect(Math.abs(peak.x - 200)).toBeLessThanOrEqual(25);
    expect(c[0].x).toBe(0);
    expect(c.at(-1).x).toBe(700);
  });
});
