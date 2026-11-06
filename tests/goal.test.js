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
    'pearl s buck', 'thomas pynchon', 'jimmy smits', 'barbara mcclintock', 'tsai ing-wen', 'ratan tata', 'harold bloom',
    'pynchon', 'floyd abrams', 'kyle dake', 'hu shih', 'paul wolfowitz',
  ];
  for (const name of alumni) it(`"${name}" counts`, () => expect(scoreGuess(name, P.alumni).accepted).toBe(true));
  it('has a big list', () => expect(P.alumni.answers.filter(isAcceptable).length).toBeGreaterThanOrEqual(250));
  for (const name of ['carl sagan', 'vladimir nabokov', 'ezra cornell', 'andrew dickson white'])
    it(`"${name}" is recognized but not an alum`, () => expect(scoreGuess(name, P.alumni)).toMatchObject({ accepted: false, reject: 'faculty' }));
});

describe('the top of the tower is reachable but not free', () => {
  const r = (id) => ({ accepted: true, tier: TIERS[id] });
  it('3 Touchdowns + 4 Grizzlies rings the bells', () => expect(stepsFor([...Array(3).fill(r('TOUCHDOWN')), ...Array(4).fill(r('GRIZZLY'))])).toBe(161));
  it('all Schoolers does not', () => expect(stepsFor(Array(7).fill(r('SCHOOLER')))).toBeLessThan(161));
});

describe('Nov 2026 data refresh is reflected', () => {
  it('restaurants: new openings count, real closures say RIP, moved places stay open', () => {
    for (const open of ['atabey', 'smpl burger', 'sedona mesa grill', 'thompson & bleecker', "patsy's pizzeria", 'modern ohana', "adelina's pizza"])
      expect(scoreGuess(open, P.food).accepted, open).toBe(true);
    for (const gone of ['monks on the commons', 'collegetown pizza', "jack's grill", "red's place"])
      expect(scoreGuess(gone, P.food).reject, gone).toBe('closed');
  });
  it('dining, a cappella, residence halls are current', () => {
    expect(scoreGuess("carol's cafe", P.dining).reject).toBe('closed');
    expect(scoreGuess('rpcc', P.dining).reject).toBe('closed');
    expect(scoreGuess("cayuga's waiters", P.acappella).reject).toBe('closed');
    expect(scoreGuess('hearsay', P.acappella).accepted).toBe(true);
    expect(scoreGuess('wait avenue cooperative', P.reshalls).accepted).toBe(true);
  });
});
