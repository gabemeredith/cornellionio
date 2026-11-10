import { describe, it, expect } from 'vitest';
import { loadPrompts, readJson, validatePrompt, flipDate, freshness, find } from '../scripts/lib/research.mjs';
import { BANK } from '../src/data/bank.js';

const prompts = loadPrompts();
const overrides = readJson('research/tier-overrides.json');

describe('research/prompts files', () => {
  it('every prompt file passes validation', () => {
    expect(prompts.flatMap((p) => validatePrompt(p, { overrides }))).toEqual([]);
  });

  it('the game bundles exactly the prompt files', () => {
    expect(BANK.map((p) => p.id)).toEqual(prompts.map((p) => p.id));
    expect(BANK.reduce((n, p) => n + p.answers.length, 0)).toBe(prompts.reduce((n, p) => n + p.answers.length, 0));
  });

  it('keeps the answers the owner confirmed in person', () => {
    const food = prompts.find((p) => p.id === 'food');
    const verified = food.answers.filter((a) => a.verified).map((a) => a.canonical);
    expect(verified).toEqual(expect.arrayContaining(['Moosewood', 'Purity Ice Cream', 'Ithaca Bakery', 'Gangnam Station']));
  });

  it('catches typos in field names and bad dates', () => {
    const p = { id: 'x', text: 'Q', refresh_every_days: 30, checked: '2026-13-1', where_to_look: ['a'], answers: [{ canonical: 'A', tier: 'FRESHMAN', staus: 'open', source: 's' }] };
    const errors = validatePrompt(p, { overrides: {}, today: '2026-11-10' }).join('\n');
    expect(errors).toMatch(/unknown field "staus"/);
    expect(errors).toMatch(/checked must be YYYY-MM-DD/);
  });
});

describe('freshness', () => {
  it('reads announced closing dates only from notes that ask for a flip', () => {
    expect(flipDate('Final day Thu Nov 12, 2026. Flip to closed after.')).toBe('2026-11-12');
    expect(flipDate('Final day announced for Nov 12, 2026 (14850). Flip to closed after that date.')).toBe('2026-11-12');
    expect(flipDate('Opened Aug 27, 2026.')).toBe(null);
  });

  const base = { id: 'p', text: 'Q', refresh_every_days: 60, checked: '2026-11-01', where_to_look: ['a'] };
  const a = (canonical, extra = {}) => ({ canonical, tier: 'SCHOOLER', status: 'open', source: 's', ...extra });

  it('puts passed closing dates first, then overdue lists that play soon', () => {
    const flip = freshness({ ...base, answers: [a('X', { note: 'Final day Nov 12, 2026. Flip to closed after.' })] }, { today: '2026-11-13' });
    expect(flip.rank).toBe(0);
    const overdue = freshness({ ...base, answers: [a('X')] }, { today: '2027-01-15', schedule: { '2027-01-20': ['p'] } });
    expect(overdue).toMatchObject({ rank: 1, overdue: true, plays: ['2027-01-20'] });
    expect(overdue.stale.map((s) => s.canonical)).toEqual(['X']);
  });

  it('an answer confirmed recently is not stale even when its list is', () => {
    const f = freshness({ ...base, answers: [a('Old'), a('Fresh', { checked: '2027-01-10' }), a('Gone', { status: 'closed' })] }, { today: '2027-01-15' });
    expect(f.stale.map((s) => s.canonical)).toEqual(['Old']);
  });

  it('nothing is due inside the refresh window', () => {
    expect(freshness({ ...base, answers: [a('X')] }, { today: '2026-11-10' }).rank).toBe(9);
  });
});

describe('find', () => {
  it('finds answers by alias across prompts, exact matches first', () => {
    const hits = find(prompts, 'olin'); // Olin Library is both a library and an Arts Quad building
    const exact = hits.filter((h) => h.exact).map((h) => h.prompt);
    expect(exact).toEqual(expect.arrayContaining(['libraries', 'artsquad']));
    expect(hits.findIndex((h) => !h.exact)).toBeGreaterThanOrEqual(exact.length);
  });
});
