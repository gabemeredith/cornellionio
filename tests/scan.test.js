// Offline tests for the code scanners and the 2026 guard (no network: live pages are checked by
// the scan's own health checks every time it runs).
import { describe, it, expect } from 'vitest';
import { sameName, samePerson, diff, toCandidate } from '../scripts/scan/diff.mjs';
import { scanPrompt, applyScan } from '../scripts/scan/run.mjs';
import { changes, publishedYear, datedIn } from '../scripts/scan/guard.mjs';
import { wikiFirstLinks, wikiTablePeopleAffiliatedWith } from '../scripts/scan/sources.mjs';
import { validatePrompt } from '../scripts/lib/research.mjs';

const answer = (canonical, extra = {}) => ({ canonical, aliases: [], tier: 'SCHOOLER', status: 'open', source: 'https://example.com', ...extra });
const prompt = (answers, extra = {}) => ({ id: 't', text: 'Name a thing', refresh_every_days: 90, checked: '2026-11-01', where_to_look: ['x'], answers, ...extra });

describe('name matching', () => {
  it('forgives what players are forgiven, nothing more', () => {
    expect(sameName('Morrison Dining', 'Morrison Dining Room')).toBe(true); // generic words
    expect(sameName('The Ithaca Beer Co.', 'Ithaca Beer Co')).toBe(true);
    expect(sameName('Main Street', 'Plain Street')).toBe(false); // a typo is not a match
  });
  it('matches people by first and last name', () => {
    expect(samePerson('Robert Coleman Richardson', 'Robert C. Richardson')).toBe(true);
    expect(samePerson('George Wells Beadle', 'George Beadle')).toBe(true);
    expect(samePerson('Robert Richardson', 'Robert Redford')).toBe(false);
  });
});

describe('diff', () => {
  const p = prompt([answer('Olin Library'), answer('Uris Library'), answer('Temple of Zeus'), answer('RPCC', { status: 'closed' }), answer('Mui Ho', { status: 'unsure' })]);
  it('sorts names into confirmed, new, missing and status conflicts', () => {
    const d = diff(p, ['Olin', 'Uris Library', 'RPCC', 'Mui Ho', 'Brand New Library', 'Urris Libary'], { roster: true, offRoster: ['Temple of Zeus'] }, ['Junk Heading']);
    expect(d.matched).toEqual(['Olin Library', 'Uris Library', 'RPCC', 'Mui Ho']);
    expect(d.candidates).toEqual(['Brand New Library']);
    expect(d.near).toEqual([{ name: 'Urris Libary', answer: 'Uris Library' }]);
    expect(d.missing).toEqual([]); // Temple of Zeus is off-roster, RPCC is closed
    expect(d.listedButClosed).toEqual(['RPCC']);
    expect(d.listedButUnsure).toEqual(['Mui Ho']);
  });
  it('skips ignored names and only a roster can call something missing', () => {
    expect(diff(p, ['Junk Heading', 'Olin'], { roster: false }, ['Junk Heading'])).toMatchObject({ candidates: [], missing: [] });
    expect(diff(p, ['Olin'], { roster: true }).missing).toEqual(['Uris Library', 'Temple of Zeus', 'Mui Ho']);
  });
});

describe('scan health (a broken scraper must fail loudly)', () => {
  const p = prompt([answer('A Hall'), answer('B Hall'), answer('C Hall'), answer('D Hall')]);
  const scans = (names, extra = {}) => ({ t: { roster: true, confirms: true, minNames: 3, minCoverage: 0.75, sources: [async () => ({ url: 'https://scl.cornell.edu/x', names })], ...extra } });
  it('passes a healthy roster and confirms what it saw', async () => {
    const r = await scanPrompt(p, '2026-11-10', scans(['A Hall', 'B Hall', 'C Hall', 'D Hall']), {});
    expect(r).toMatchObject({ ok: true, needsReview: false, coverage: 1 });
    const copy = structuredClone(p);
    expect(applyScan(copy, r, scans([]).t)).toEqual({ answers: 4, prompt: true }); // clean roster: whole list current
    expect(copy.checked).toBe('2026-11-10');
  });
  it('fails when the page returns too few names or the wrong part of the page', async () => {
    expect((await scanPrompt(p, '2026-11-10', scans(['A Hall']), {})).problems.join()).toMatch(/only 1 names/);
    expect((await scanPrompt(p, '2026-11-10', scans(['North Pine River Street', 'Dilts Road', 'Main']), {})).problems.join()).toMatch(/matched only 0%/);
  });
  it('fails when a source throws, and says so', async () => {
    const r = await scanPrompt(p, '2026-11-10', { t: { ...scans([]).t, sources: [async () => { throw new Error('HTTP 503'); }] } }, {});
    expect(r.ok).toBe(false);
    expect(r.problems[0]).toMatch(/source failed: HTTP 503/);
  });
  it('a prompt with no scanner is never "ok"', async () => {
    expect(await scanPrompt(p, '2026-11-10', {}, {})).toMatchObject({ scanner: false, ok: false });
  });
});

describe('data shape stays the same', () => {
  it('--apply only touches checked dates', async () => {
    const p = prompt([answer('A Hall'), answer('B Hall', { status: 'closed' }), answer('C Hall')]);
    const before = structuredClone(p);
    const cfg = { roster: true, confirms: true, minNames: 1, minCoverage: 0.5, sources: [async () => ({ url: 'u', names: ['A Hall', 'B Hall', 'C Hall'] })] };
    const r = await scanPrompt(p, '2026-11-10', { t: cfg }, {});
    applyScan(p, r, cfg);
    expect(Object.keys(p)).toEqual(Object.keys(before));
    const strip = (x) => ({ ...x, checked: undefined, answers: x.answers.map(({ checked, ...rest }) => rest) });
    expect(strip(p)).toEqual(strip(before)); // nothing but dates changed
    expect(p.answers.map((a) => a.checked)).toEqual(['2026-11-10', undefined, '2026-11-10']); // closed stays unconfirmed
    expect(p.checked).toBe('2026-11-01'); // closed B Hall is on the roster: a conflict, so the list is NOT marked current
    expect(validatePrompt(p, { overrides: {}, today: '2026-11-10' })).toEqual([]);
  });
  it('candidates come out in the exact answer shape and pass validation', () => {
    const c = toCandidate('Gola Osteria', 'https://www.openstreetmap.org/node/1', '2026-11-10');
    expect(Object.keys(c).sort()).toEqual(['aliases', 'canonical', 'note', 'source', 'status', 'tier']);
    expect(validatePrompt(prompt([c]), { overrides: {}, today: '2026-11-10' })).toEqual([]);
  });
  it('sources that lag reality never confirm (OpenStreetMap keeps closed restaurants)', async () => {
    const p = prompt([answer('A Cafe')]);
    const cfg = { roster: false, confirms: false, minNames: 1, minCoverage: 0.5, sources: [async () => ({ url: 'u', names: ['A Cafe'] })] };
    applyScan(p, await scanPrompt(p, '2026-11-10', { t: cfg }, {}), cfg);
    expect(p.answers[0].checked).toBeUndefined();
  });
});

describe('2026 guard', () => {
  it('finds additions, status changes, source changes and deletions, but not date bumps', () => {
    const before = prompt([answer('A'), answer('B'), answer('C'), answer('D')]);
    const after = prompt([answer('A', { checked: '2026-11-10' }), answer('B', { status: 'closed' }), answer('C', { source: 'https://new.example' }), answer('E')]);
    expect(changes(before, after).map((c) => `${c.kind} ${c.answer.canonical}`)).toEqual(['status B', 'source C', 'added E', 'deleted D']);
  });
  it('trusts the publish date over dates mentioned in the text', () => {
    expect(publishedYear('https://www.cornellsun.com/article/2025/12/the-ivy', 'opens fall 2026')).toEqual({ year: 2025, how: 'date in the link' });
    expect(publishedYear('https://x.com/a', '<meta property="article:published_time" content="2026-03-02T10:00">')).toMatchObject({ year: 2026 });
    expect(publishedYear('https://x.com/a', 'no dates here')).toBe(null);
  });
  it('ignores copyright footers when looking for a date', () => {
    expect(datedIn('<footer>© 2026 Cornell University</footer>', 2026)).toBe(false);
    expect(datedIn('<p>Posted Nov 3, 2026</p>', 2026)).toBe(true);
    expect(datedIn('<p>Updated 2026-09-14</p>', 2026)).toBe(true);
  });
});

describe('wikitext extractors', () => {
  it('takes the first link of each list row', () => {
    expect(wikiFirstLinks('* [[Toni Morrison]] (MA 1955), [[Nobel Prize]]\n* [[Bill Nye|Bill Nye the Science Guy]]\n[[Category:Lists]]')).toEqual(['Toni Morrison', 'Bill Nye the Science Guy']);
  });
  it('keeps laureates whose rows mention Cornell, including rowspan continuation rows', () => {
    const t = '|-\n|{{sortname|Hans|Bethe}}\n|[[Cornell University]]\n|-\n|{{sortname|Ada|Other}}\n|[[MIT]]\n|-\n| rowspan="2" |{{sortname|Roald|Hoffmann}}\n|[[Harvard]]\n|-\n|[[Cornell University]]';
    expect(wikiTablePeopleAffiliatedWith('[[Cornell University')(t)).toEqual(['Hans Bethe', 'Roald Hoffmann']);
  });
});

describe('whole-list confirmation', () => {
  it('an off-roster answer nobody saw keeps the list from counting as fully checked', async () => {
    const p = prompt([answer('A Hall'), answer('Law Cafe', { status: 'unsure' })]);
    const cfg = { roster: true, confirms: true, offRoster: ['Law Cafe'], minNames: 1, minCoverage: 0.5, sources: [async () => ({ url: 'u', names: ['A Hall'] })] };
    const r = await scanPrompt(p, '2026-11-10', { t: cfg }, {});
    expect(r).toMatchObject({ ok: true, needsReview: false });
    expect(applyScan(p, r, cfg)).toEqual({ answers: 1, prompt: false });
  });
});
