import { describe, it, expect } from 'vitest';
import { toCornellEmail, netidOf } from '../src/auth/auth.js';
import { toSubmission, cornellDay } from '../src/data/api.js';

describe('Cornell email check', () => {
  it('turns a NetID into a Cornell email', () => expect(toCornellEmail(' ABC123 ')).toBe('abc123@cornell.edu'));
  it('accepts a full Cornell email', () => expect(toCornellEmail('abc123@cornell.edu')).toBe('abc123@cornell.edu'));
  it('rejects other schools and lookalikes', () => {
    expect(toCornellEmail('abc123@gmail.com')).toBeNull();
    expect(toCornellEmail('abc123@cornell.edu.evil.com')).toBeNull();
    expect(toCornellEmail('abc123@ithaca.edu')).toBeNull();
    expect(toCornellEmail('')).toBeNull();
  });
  it('reads the NetID back', () => expect(netidOf('abc123@cornell.edu')).toBe('abc123'));
});

describe('what gets sent to the server', () => {
  const day = { prompts: [{ id: 'libraries' }, { id: 'dining' }] };
  it('sends only ids and guesses, never points', () => {
    const results = [
      { accepted: true, answerId: 'olin-library', guess: 'olin', misses: ['x'], points: 10 },
      { accepted: false, timedOut: true, guess: '', misses: [] },
    ];
    const sub = toSubmission(day, results);
    expect(sub).toEqual([
      { prompt_id: 'libraries', answer_id: 'olin-library', guess: 'olin', misses: ['x'] },
      { prompt_id: 'dining', answer_id: null, guess: '', misses: [] },
    ]);
    expect(JSON.stringify(sub)).not.toContain('points');
  });
  it('uses Ithaca time for the game day', () => {
    // 2026-11-07 02:00 UTC is still Nov 6 in Ithaca
    expect(cornellDay(new Date('2026-11-07T02:00:00Z'))).toBe('2026-11-06');
  });
});
