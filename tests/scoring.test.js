import { describe, it, expect } from 'vitest';
import { normalize, matchAnswer } from '../src/scoring/match.js';
import { resolveTier, tierFromFrequency, pointsToSteps, TIERS } from '../src/scoring/tiers.js';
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
