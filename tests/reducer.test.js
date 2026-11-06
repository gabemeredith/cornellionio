import { describe, it, expect } from 'vitest';
import { reducer, initialState } from '../src/game/reducer.js';

const day = {
  prompts: [
    { text: 'P1', answers: [{ id: 'a', canonical: 'Olin Library', aliases: ['Olin'], tier: 'CORNELLIAN' }] },
    { text: 'P2', answers: [{ id: 'b', canonical: 'Mann Library', tier: 'FRESHMAN' }] },
  ],
};
const run = (actions, s = initialState(day)) => actions.reduce(reducer, s);

describe('game reducer', () => {
  it('holds points back during suspense, then adds them on reveal', () => {
    const s = run([{ type: 'START' }, { type: 'SUBMIT', guess: 'olin' }]);
    expect(s.phase).toBe('suspense');
    expect(s.total).toBe(0);
    expect(s.pending.points).toBe(100);
    const r = reducer(s, { type: 'REVEAL' });
    expect(r.phase).toBe('reveal');
    expect(r.total).toBe(100);
  });

  it('ignores typing or ticks while in suspense', () => {
    const s = run([{ type: 'START' }, { type: 'SUBMIT', guess: 'olin' }]);
    expect(reducer(s, { type: 'SUBMIT', guess: 'mann' })).toBe(s);
    expect(reducer(s, { type: 'TICK' })).toBe(s);
  });

  it('auto-submits a blank answer when time runs out', () => {
    let s = run([{ type: 'START' }]);
    for (let i = 0; i < 25; i++) s = reducer(s, { type: 'TICK' });
    expect(s.phase).toBe('suspense');
    expect(s.pending).toMatchObject({ guess: '', accepted: false, points: 0 });
  });

  it('ends with results after the last prompt', () => {
    const s = run([
      { type: 'START' }, { type: 'SUBMIT', guess: 'olin' }, { type: 'REVEAL' }, { type: 'NEXT' },
      { type: 'SUBMIT', guess: 'mann library' }, { type: 'REVEAL' }, { type: 'NEXT' },
    ]);
    expect(s.phase).toBe('results');
    expect(s.total).toBe(110);
    expect(s.results).toHaveLength(2);
  });
});
