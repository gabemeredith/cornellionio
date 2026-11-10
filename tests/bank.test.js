import { describe, it, expect } from 'vitest';
import { BANK, DAY } from '../src/data/bank.js';
import { TIERS } from '../src/scoring/tiers.js';
import { normalize } from '../src/scoring/match.js';
import { scoreGuess, isAcceptable } from '../src/scoring/index.js';

const P = Object.fromEntries(BANK.map((p) => [p.id, p]));

describe('researched answer bank', () => {
  it('has 7 prompts today, each with plenty of answers', () => {
    expect(DAY.prompts).toHaveLength(7);
    for (const p of DAY.prompts) expect(p.answers.filter(isAcceptable).length).toBeGreaterThanOrEqual(12);
  });

  it('every answer has a valid tier and a unique id', () => {
    for (const p of BANK) {
      const ids = new Set();
      for (const a of p.answers) {
        expect(TIERS[a.tier], `${p.id}: ${a.canonical} tier ${a.tier}`).toBeTruthy();
        expect(ids.has(a.id)).toBe(false);
        ids.add(a.id);
      }
    }
  });

  it('no two answers in a prompt share the same name or nickname (autocorrect would be ambiguous)', () => {
    const clashes = [];
    for (const p of BANK) {
      const owner = new Map();
      for (const a of p.answers)
        for (const f of [a.canonical, ...a.aliases]) {
          const n = normalize(f);
          if (owner.has(n) && owner.get(n) !== a.id) clashes.push(`${p.id}: "${f}" (${owner.get(n)} vs ${a.id})`);
          owner.set(n, a.id);
        }
    }
    expect(clashes).toEqual([]);
  });

  it('spot checks from the research', () => {
    expect(scoreGuess('africana', P.libraries).accepted).toBe(true);
    expect(scoreGuess('olin', P.libraries).tier.id).toBe('FRESHMAN');
    expect(scoreGuess('rpcc', P.dining)).toMatchObject({ accepted: false, reject: 'closed' });
    expect(scoreGuess('risley', P.dining).accepted).toBe(true); // still open (gluten-free dining)
    expect(scoreGuess("cayuga's waiters", P.acappella)).toMatchObject({ accepted: false, reject: 'closed' });
    expect(scoreGuess('carl sagan', P.alumni)).toMatchObject({ accepted: false, reject: 'faculty' });
    expect(scoreGuess('toni morrison', P.alumni).accepted).toBe(true);
    expect(scoreGuess('taughannock', P.gorges).accepted).toBe(true);
  });
});

describe('2026 food refresh', () => {
  it('has a big, current restaurant list', () => {
    expect(P.food.answers.filter(isAcceptable).length).toBeGreaterThanOrEqual(100);
  });
  it('knows new spots and closures', () => {
    expect(scoreGuess("patsy's pizzeria", P.food).accepted).toBe(true);
    expect(scoreGuess('dairy queen', P.food).accepted).toBe(true);
    expect(scoreGuess("jack's grill", P.food)).toMatchObject({ accepted: false, reject: 'closed' });
    expect(scoreGuess("red's place", P.food)).toMatchObject({ accepted: false, reject: 'closed' });
  });

  // Nov 8 2026 audit: facts re-checked against official pages (see the notes in research/prompts/).
  it('Nov 8 prompts: real answers count, invented or retired ones do not', () => {
    const ok = (g, id) => expect(scoreGuess(g, P[id]), `${id}: ${g}`).toMatchObject({ accepted: true, corrected: false });
    const no = (g, id) => expect(scoreGuess(g, P[id]).accepted, `${id}: ${g}`).toBe(false);
    for (const g of ['Central Avenue', 'East Ave', 'Court Street', 'Jessup Road', 'Program House Drive', 'Hanshaw Rd', '4th St', 'W State St']) ok(g, 'streets');
    expect(scoreGuess('East Avenue', P.streets).answer).toBe('Feeney Way'); // renamed 2021
    expect(scoreGuess('Penn State', P.rivals)).toMatchObject({ accepted: false, reject: 'wrong_school' });
    ok('Penn', 'rivals');
    for (const g of ['Coffee', 'Mango', 'Lemon', 'Coconut']) ok(g, 'flavors');
    expect(scoreGuess('Barton Ripple', P.flavors)).toMatchObject({ accepted: false, reject: 'closed' });
    no('Trillium', 'flavors');
    no('Sesquicentennial Twist', 'flavors');
    no('Lee Reherman', 'athletes');
    for (const g of ['Brianne Jenner', 'Rory Guilday', 'Jeff Teat']) ok(g, 'athletes');
    ok('Fashion and Textile Collection', 'museums');
    ok('Triphammer Bridge', 'landmarks');
  });
});
