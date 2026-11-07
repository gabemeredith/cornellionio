import { describe, it, expect } from 'vitest';
import { BANK, SCHEDULE, dayFor } from '../src/data/bank.js';
import { isAcceptable, scoreGuess } from '../src/scoring/index.js';

const ids = new Set(BANK.map((p) => p.id));

describe('daily schedule', () => {
  it('every scheduled day has 7 different prompts that all exist', () => {
    for (const [day, list] of Object.entries(SCHEDULE)) {
      expect(list, day).toHaveLength(7);
      expect(new Set(list).size, day).toBe(7);
      for (const id of list) expect(ids.has(id), `${day}: ${id}`).toBe(true);
    }
  });

  it('Nov 7 shares no prompt with Nov 6, and each has at least 12 acceptable answers', () => {
    const a = dayFor('2026-11-06').prompts.map((p) => p.id);
    const b = dayFor('2026-11-07').prompts;
    expect(b).toHaveLength(7);
    for (const p of b) {
      expect(a).not.toContain(p.id);
      expect(p.answers.filter(isAcceptable).length, p.id).toBeGreaterThanOrEqual(12);
    }
  });

  it('no prompt comes back within 3 days of its last appearance', () => {
    const days = Object.keys(SCHEDULE).sort();
    const last = {};
    const tooSoon = [];
    days.forEach((d, i) => {
      for (const id of SCHEDULE[d]) {
        if (last[id] != null && i - last[id] <= 3) tooSoon.push(`${id} on ${days[last[id]]} and ${d}`);
        last[id] = i;
      }
    });
    expect(tooSoon).toEqual([]);
  });

  it('an unscheduled day still gets 7 distinct prompts, the same for everyone', () => {
    const d = dayFor('2027-03-15');
    expect(d.prompts).toHaveLength(7);
    expect(new Set(d.prompts.map((p) => p.id)).size).toBe(7);
    expect(dayFor('2027-03-15').prompts.map((p) => p.id)).toEqual(d.prompts.map((p) => p.id));
  });

  it('the most famous answer to each new prompt counts', () => {
    const must = { landmarks: 'McGraw Tower', streets: 'College Ave', presidents: 'A.D. White', flavors: 'Bear Tracks', traditions: 'Slope Day', museums: 'Johnson Museum', agquad: 'Mann Library', rivals: 'Harvard', professors: 'Carl Sagan', groceries: 'Wegmans' };
    const P = Object.fromEntries(BANK.map((p) => [p.id, p]));
    for (const [id, guess] of Object.entries(must)) expect(scoreGuess(guess, P[id]).accepted, `${id}: ${guess}`).toBe(true);
  });
});
