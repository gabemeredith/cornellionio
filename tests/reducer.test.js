import { describe, it, expect } from 'vitest';
import { reducer, initialState, suggestion } from '../src/game/reducer.js';

const day = {
  prompts: [
    {
      text: 'P1',
      answers: [
        { id: 'a', canonical: 'Olin Library', aliases: ['Olin'], tier: 'CORNELLIAN' },
        { id: 'c', canonical: 'Uris Library', tier: 'FRESHMAN' },
        { id: 'j', canonical: 'Andy Bernard', tier: 'BEARLY' },
      ],
    },
    { text: 'P2', answers: [{ id: 'b', canonical: 'Mann Library', tier: 'FRESHMAN' }] },
  ],
};
const run = (actions, s = initialState(day)) => actions.reduce(reducer, s);
const ticks = (n) => Array.from({ length: n }, () => ({ type: 'TICK' }));

describe('game reducer', () => {
  it('a right answer goes check -> suspense -> reveal, adding points only on reveal', () => {
    let s = run([{ type: 'START' }, { type: 'SUBMIT', guess: 'olin' }]);
    expect(s.phase).toBe('checking');
    s = reducer(s, { type: 'CHECKED' });
    expect(s.phase).toBe('suspense');
    expect(s.total).toBe(0);
    s = reducer(s, { type: 'REVEAL' });
    expect(s).toMatchObject({ phase: 'reveal', total: 100 });
  });

  it('a wrong answer returns to answering, records the miss, and keeps the timer', () => {
    const s = run([{ type: 'START' }, ...ticks(3), { type: 'SUBMIT', guess: 'Cornell Store' }, { type: 'CHECKED' }]);
    expect(s).toMatchObject({ phase: 'answering', misses: ['Cornell Store'], missKey: 1, remaining: 22 });
  });

  it('allows a right answer after several wrong ones', () => {
    const s = run([
      { type: 'START' },
      { type: 'SUBMIT', guess: 'nope' }, { type: 'CHECKED' },
      { type: 'SUBMIT', guess: 'still no' }, { type: 'CHECKED' },
      { type: 'SUBMIT', guess: 'Olin' }, { type: 'CHECKED' }, { type: 'REVEAL' },
    ]);
    expect(s.total).toBe(100);
    expect(s.results[0].misses).toEqual(['nope', 'still no']);
  });

  it('nudges instead of re-checking a repeated wrong guess', () => {
    const s = run([{ type: 'START' }, { type: 'SUBMIT', guess: 'nope' }, { type: 'CHECKED' }, { type: 'SUBMIT', guess: '  NOPE ' }]);
    expect(s).toMatchObject({ phase: 'answering', nudgeKey: 1, misses: ['nope'] });
  });

  it('ignores blank submits', () => {
    const s = run([{ type: 'START' }]);
    expect(reducer(s, { type: 'SUBMIT', guess: '   ' })).toBe(s);
  });

  it("time's up reveals a niche suggestion (never a joke answer) and scores 0", () => {
    const s = run([{ type: 'START' }, { type: 'SUBMIT', guess: 'nope' }, { type: 'CHECKED' }, ...ticks(25)]);
    expect(s.phase).toBe('reveal');
    expect(s.pending).toMatchObject({ timedOut: true, points: 0, suggestion: 'Olin Library', misses: ['nope'] });
    expect(s.results).toHaveLength(1);
    expect(suggestion(day.prompts[0])).toBe('Olin Library');
  });

  it('a right answer still counts if the clock runs out mid-check', () => {
    const s = run([{ type: 'START' }, ...ticks(24), { type: 'SUBMIT', guess: 'olin' }, { type: 'TICK' }, { type: 'CHECKED' }, { type: 'REVEAL' }]);
    expect(s.total).toBe(100);
  });

  it('a wrong answer when the clock ran out mid-check becomes time up', () => {
    const s = run([{ type: 'START' }, ...ticks(24), { type: 'SUBMIT', guess: 'zzz' }, { type: 'TICK' }]);
    expect(s.pending.timedOut).toBe(true);
  });

  it('ends with results after the last prompt', () => {
    const s = run([
      { type: 'START' }, { type: 'SUBMIT', guess: 'olin' }, { type: 'CHECKED' }, { type: 'REVEAL' }, { type: 'NEXT' },
      { type: 'SUBMIT', guess: 'mann library' }, { type: 'CHECKED' }, { type: 'REVEAL' }, { type: 'NEXT' },
    ]);
    expect(s).toMatchObject({ phase: 'results', total: 110 });
    expect(s.misses).toEqual([]);
  });
});

describe('confirm-before-scoring autocorrect', () => {
  it('a near-match suggests the real name instead of scoring', () => {
    const s = run([{ type: 'START' }, { type: 'SUBMIT', guess: 'olin libary' }]);
    expect(s.phase).toBe('answering');
    expect(s.suggestion).toEqual({ from: 'olin libary', to: 'Olin Library' });
  });
  it('submitting the suggested name confirms and scores', () => {
    const s = run([{ type: 'START' }, { type: 'SUBMIT', guess: 'olin libary' }, { type: 'SUBMIT', guess: 'Olin Library' }, { type: 'CHECKED' }, { type: 'REVEAL' }]);
    expect(s.total).toBe(100);
    expect(s.suggestion).toBeNull();
  });
  it('editing clears the suggestion', () => {
    const s = run([{ type: 'START' }, { type: 'SUBMIT', guess: 'olin libary' }, { type: 'EDIT' }]);
    expect(s.suggestion).toBeNull();
  });
  it('exact names and nicknames still score right away', () => {
    expect(run([{ type: 'START' }, { type: 'SUBMIT', guess: 'olin' }]).phase).toBe('checking');
  });
});
