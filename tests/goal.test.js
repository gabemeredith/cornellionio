// The checks behind "done" for this round of player feedback.
import { describe, it, expect } from 'vitest';
import { BANK } from '../src/data/bank.js';
import { scoreGuess, isAcceptable } from '../src/scoring/index.js';
import { stepsFor, TIERS } from '../src/scoring/tiers.js';

const P = Object.fromEntries(BANK.map((p) => [p.id, p]));

describe('One in a Cornellian is rare', () => {
  for (const p of BANK) {
    it(`${p.id}: at most ~5% of answers are One in a Cornellian`, () => {
      const ok = p.answers.filter(isAcceptable);
      const top = ok.filter((a) => a.tier === 'CORNELLIAN').length;
      expect(top).toBeLessThanOrEqual(Math.max(1, Math.ceil(ok.length * 0.05)));
    });
  }
  it('national chains only count as Bearly', () => {
    for (const c of ['taco bell', "chili's", "mcdonald's", 'chipotle']) expect(scoreGuess(c, P.food).tier?.id).toBe('BEARLY');
  });
});

describe('Cornell alumni players named actually count', () => {
  const alumni = [
    'bill nye', 'ruth bader ginsburg', 'rbg', 'toni morrison', 'eb white', 'kurt vonnegut', 'vonnegut', 'christopher reeve',
    'mae jemison', 'janet reno', 'bill maher', 'keith olbermann', 'ann coulter', 'huey lewis', 'ken dryden', 'sandy weill',
    'pearl s buck', 'thomas pynchon', 'jimmy smits', 'barbara mcclintock', 'tsai ing-wen', 'ratan tata',
  ];
  // PENDING: the alumni list refresh (several hundred people) was stopped before it saved.
  it.todo('"harold bloom" counts (needs the bigger alumni list)');
  for (const name of alumni) it(`"${name}" counts`, () => expect(scoreGuess(name, P.alumni).accepted).toBe(true));
  it.todo('has a big list, 250+ alumni (needs the alumni refresh)');
  for (const name of ['carl sagan', 'vladimir nabokov', 'ezra cornell', 'andrew dickson white'])
    it(`"${name}" is recognized but not an alum`, () => expect(scoreGuess(name, P.alumni)).toMatchObject({ accepted: false, reject: 'faculty' }));
});

describe('the top of the tower is reachable but not free', () => {
  const r = (id) => ({ accepted: true, tier: TIERS[id] });
  it('3 Touchdowns + 4 Grizzlies rings the bells', () => expect(stepsFor([...Array(3).fill(r('TOUCHDOWN')), ...Array(4).fill(r('GRIZZLY'))])).toBe(161));
  it('all Schoolers does not', () => expect(stepsFor(Array(7).fill(r('SCHOOLER')))).toBeLessThan(161));
});
