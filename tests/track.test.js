import { describe, it, expect } from 'vitest';
import { track, getSessionId } from '../src/data/track.js';
import { reportError, installErrorReporting } from '../src/data/errors.js';

const fakeStorage = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
};

describe('session id', () => {
  it('is short enough for the database and stays the same', () => {
    const s = fakeStorage();
    const a = getSessionId(s);
    expect(a.length).toBeGreaterThan(5);
    expect(a.length).toBeLessThanOrEqual(40);
    expect(getSessionId(s)).toBe(a);
  });
  it('still works when storage throws', () => {
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    const a = getSessionId(broken);
    expect(a.length).toBeLessThanOrEqual(40);
    expect(getSessionId(broken)).toBe(a);
  });
});

describe('guest mode', () => {
  it('track does nothing and does not throw', () => {
    expect(() => track('visit')).not.toThrow();
    expect(() => track('finish', 120)).not.toThrow();
  });
  it('error reporting does nothing and does not throw', () => {
    expect(() => reportError('boom', 'stack')).not.toThrow();
    expect(() => installErrorReporting()).not.toThrow();
  });
});
