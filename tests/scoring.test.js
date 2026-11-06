import { describe, it, expect } from 'vitest';
import { normalize, matchAnswer, matchGuess } from '../src/scoring/match.js';
import { resolveTier, tierFromFrequency, pointsToSteps, stepsFor, TIER_STEPS, TIERS } from '../src/scoring/tiers.js';
import { scoreGuess } from '../src/scoring/index.js';

const libs = [
  { id: 'olin', canonical: 'Olin Library', aliases: ['Olin'], tier: 'FRESHMAN' },
  { id: 'uris', canonical: 'Uris Library', aliases: ['Uris'], tier: 'SCHOOLER' },
  { id: 'mann', canonical: 'Mann Library', aliases: ['Mann'], tier: 'SCHOOLER' },
  { id: 'mathlib', canonical: 'Mathematics Library', aliases: ['Math Library'], tier: 'TOUCHDOWN' },
];

describe('normalize', () => {
  it('strips case, accents, punctuation, leading articles', () => {
    expect(normalize('  The Café-Olin!! ')).toBe('cafe olin');
  });
});

describe('matchAnswer', () => {
  it('matches aliases exactly', () => expect(matchAnswer('olin', libs).id).toBe('olin'));
  it('forgives a typo on longer words', () => expect(matchAnswer('Mathmatics Library', libs).id).toBe('mathlib'));
  it('is strict on short words', () => expect(matchAnswer('Urus', libs)).toBeNull());
  it('rejects unknown answers', () => expect(matchAnswer('Cornell Store', libs)).toBeNull());
  it('rejects empty input', () => expect(matchAnswer('   ', libs)).toBeNull());
});

describe('tiers', () => {
  it('uses editorial tier until enough plays', () => {
    expect(resolveTier({ editorialTier: 'GRIZZLY', timesGiven: 150, totalPlays: 199 })).toBe(TIERS.GRIZZLY);
  });
  it('switches to crowd frequency after enough plays', () => {
    expect(resolveTier({ editorialTier: 'GRIZZLY', timesGiven: 150, totalPlays: 500 })).toBe(TIERS.FRESHMAN);
  });
  it('keeps BEARLY editorial', () => {
    expect(resolveTier({ editorialTier: 'BEARLY', timesGiven: 0, totalPlays: 9999 })).toBe(TIERS.BEARLY);
  });
  it('maps frequency bands', () => {
    expect(tierFromFrequency(0.3)).toBe(TIERS.FRESHMAN);
    expect(tierFromFrequency(0.001)).toBe(TIERS.CORNELLIAN);
  });
  it('a perfect day climbs all 161 steps', () => expect(pointsToSteps(700)).toBe(161));
});

describe('scoreGuess', () => {
  it('scores accepted and rejected guesses', () => {
    const p = { answers: libs };
    expect(scoreGuess('math library', p).points).toBe(85);
    expect(scoreGuess('nope', p)).toMatchObject({ accepted: false, points: 0 });
  });
});

describe('autocorrect', () => {
  const gorges = [
    { id: 'taughannock', canonical: 'Taughannock Falls', tier: 'SCHOOLER' },
    { id: 'ithacafalls', canonical: 'Ithaca Falls', tier: 'SCHOOLER' },
    { id: 'sixmile', canonical: 'Six Mile Creek', tier: 'TOUCHDOWN' },
  ];
  const groups = [{ id: 'waiters', canonical: "Cayuga's Waiters", aliases: ['The Waiters'], tier: 'FRESHMAN' }];
  const dining = [
    { id: 'becker', canonical: 'Becker House Dining', tier: 'SCHOOLER' },
    { id: 'risley', canonical: 'Risley Dining', tier: 'GRIZZLY', status: 'closed', note: 'closed' },
  ];
  const alumni = [
    { id: 'nye', canonical: 'Bill Nye', tier: 'FRESHMAN' },
    { id: 'sagan', canonical: 'Carl Sagan', tier: 'FRESHMAN', kind: 'faculty_not_alum' },
  ];
  const m = (q, list) => matchGuess(q, list);

  it('accepts the name without the generic word, flagged as corrected', () => {
    expect(m('africana', libs.concat([{ id: 'af', canonical: 'Africana Library', tier: 'CORNELLIAN' }]))).toMatchObject({ answer: { id: 'af' }, corrected: true });
    expect(m('taughannock', gorges).answer.id).toBe('taughannock');
    expect(m('becker', dining).answer.id).toBe('becker');
  });
  it('fixes typos in the short form too', () => expect(m('taughanock', gorges).answer.id).toBe('taughannock'));
  it('handles apostrophes and spacing', () => {
    expect(m('cayugas waiters', groups).answer.id).toBe('waiters');
    expect(m('olinlibrary', libs).answer.id).toBe('olin');
  });
  it('exact alias match is not marked corrected', () => expect(m('Olin', libs).corrected).toBe(false));
  it('typo match is marked corrected', () => expect(m('Mathmatics Library', libs).corrected).toBe(true));
  it('does not over-match unrelated words', () => {
    expect(m('library', libs)).toBeNull();
    expect(m('falls', gorges)).toBeNull();
    expect(m('ithaca bakery', gorges)).toBeNull();
  });
  it('closed places are not accepted but are recognized', () => {
    expect(scoreGuess('risley', { answers: dining })).toMatchObject({ accepted: false, closed: true, answer: 'Risley Dining' });
  });
  it('faculty are recognized as not alumni', () => {
    expect(scoreGuess('carl sagan', { answers: alumni })).toMatchObject({ accepted: false, notAlum: true });
    expect(scoreGuess('bill nye', { answers: alumni }).accepted).toBe(true);
  });
});

describe('steps per tier', () => {
  const r = (id) => ({ accepted: true, tier: TIERS[id] });
  const day = (...ids) => ids.map(r);
  it('a strong day reaches the bells', () => {
    expect(stepsFor(day('TOUCHDOWN', 'TOUCHDOWN', 'TOUCHDOWN', 'GRIZZLY', 'GRIZZLY', 'GRIZZLY', 'GRIZZLY'))).toBe(161);
    expect(stepsFor(Array(6).fill(r('TOUCHDOWN')))).toBe(161);
  });
  it('but it still takes some rare answers', () => {
    expect(stepsFor(Array(7).fill(r('GRIZZLY')))).toBeLessThan(161);
    expect(stepsFor(Array(7).fill(r('SCHOOLER')))).toBeLessThan(110);
  });
  it('never climbs past the bells', () => expect(stepsFor(Array(7).fill(r('CORNELLIAN')))).toBe(161));
  it('misses and time-outs climb nothing', () => expect(stepsFor([{ accepted: false }, r('GRIZZLY')])).toBe(21));
  it('rare answers climb much farther than obvious ones', () => expect(TIER_STEPS.CORNELLIAN / TIER_STEPS.FRESHMAN).toBeGreaterThan(5));
});
