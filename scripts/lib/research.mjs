// Shared by scripts/research.mjs, scripts/build-seed.mjs and the tests.
// One file per prompt lives in research/prompts/<id>.json. Each prompt says how fast it goes
// stale (refresh_every_days) and when it was last fully checked (checked). Single answers can
// carry their own newer `checked` date, plus `verified` when a person confirmed it locally.
import fs from 'node:fs';
import { normalize } from '../../src/scoring/match.js';
import { applyOverrides } from '../../src/data/prepare.js';

const ROOT = new URL('../../', import.meta.url);
export const PROMPTS_DIR = new URL('research/prompts/', ROOT);
export const fileFor = (id) => new URL(`${id}.json`, PROMPTS_DIR);
export const readJson = (rel) => JSON.parse(fs.readFileSync(new URL(rel, ROOT)));

export function loadPrompts() {
  return fs
    .readdirSync(PROMPTS_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => ({ file: f, ...JSON.parse(fs.readFileSync(new URL(f, PROMPTS_DIR))) }))
    .map(({ file, ...p }) => Object.defineProperty(p, 'file', { value: file, enumerable: false }));
}

export function savePrompt(p) {
  fs.writeFileSync(fileFor(p.id), JSON.stringify(p, null, 2) + '\n');
}

// ---- dates ----
const DAY_MS = 86400000;
export const isoDay = (d = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY_MS);
export const addDays = (day, n) => new Date(Date.parse(day) + n * DAY_MS).toISOString().slice(0, 10);

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
// "Final day Thu Nov 12, 2026. Flip to closed after." -> "2026-11-12". Only notes that ask for a
// flip count, so ordinary history ("opened Aug 27, 2026") is ignored.
export function flipDate(note) {
  if (!note || !/flip to/i.test(note)) return null;
  const m = note.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/i);
  if (!m) return null;
  const month = String(MONTHS.indexOf(m[1].toLowerCase()) + 1).padStart(2, '0');
  return `${m[3]}-${month}-${m[2].padStart(2, '0')}`;
}

// ---- freshness ----
const REJECT_KINDS = new Set(['faculty_not_alum', 'not_alum', 'landmark', 'fictional']);

export function nextPlays(id, schedule, today) {
  return Object.keys(schedule)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= today && schedule[d].includes(id))
    .sort();
}

// Everything the "due" queue and the agent brief need to know about one prompt.
export function freshness(p, { today, schedule = {}, soonDays = 14 }) {
  const age = daysBetween(p.checked, today);
  const dueOn = addDays(p.checked, p.refresh_every_days);
  const plays = nextPlays(p.id, schedule, today);
  const playsSoon = plays.length > 0 && daysBetween(today, plays[0]) <= soonDays;
  const answerAge = (a) => daysBetween(a.checked && a.checked > p.checked ? a.checked : p.checked, today);
  const flips = p.answers.filter((a) => a.status !== 'closed' && flipDate(a.note) && flipDate(a.note) <= today);
  const unsure = p.answers.filter((a) => a.status === 'unsure');
  const noSource = p.answers.filter((a) => !a.source);
  const stale = p.answers.filter(
    (a) => a.status !== 'closed' && !REJECT_KINDS.has(a.kind) && answerAge(a) > p.refresh_every_days,
  );
  const overdue = age > p.refresh_every_days;
  // Lower rank = do it first.
  let rank = 9;
  let reason = '';
  if (flips.length) [rank, reason] = [0, `${flips.length} announced closing date(s) have passed`];
  else if (overdue && playsSoon) [rank, reason] = [1, `overdue and plays ${plays[0]}`];
  else if (overdue) [rank, reason] = [2, `overdue since ${dueOn}`];
  else if (playsSoon && unsure.length) [rank, reason] = [3, `plays ${plays[0]} with ${unsure.length} unsure answer(s)`];
  else if (playsSoon && age > p.refresh_every_days / 2) [rank, reason] = [4, `plays ${plays[0]}, half its refresh window used`];
  return { id: p.id, age, dueOn, plays, playsSoon, overdue, flips, unsure, noSource, stale, rank, reason };
}

export function statusCounts(p) {
  const c = {};
  for (const a of p.answers) c[a.status ?? (a.kind ?? 'open')] = (c[a.status ?? (a.kind ?? 'open')] ?? 0) + 1;
  return c;
}

// ---- validation (run by `npm run research -- check` and by the tests) ----
const TIERS = new Set(['FRESHMAN', 'BEARLY', 'SCHOOLER', 'GRIZZLY', 'TOUCHDOWN', 'CORNELLIAN']);
const STATUSES = new Set(['open', 'closed', 'renamed', 'unsure', undefined]);
const PROMPT_KEYS = new Set(['id', 'text', 'replaces', 'refresh_every_days', 'checked', 'where_to_look', 'notes', 'answers']);
const ANSWER_KEYS = new Set(['canonical', 'aliases', 'tier', 'status', 'kind', 'note', 'source', 'verified', 'checked']);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function validatePrompt(p, { overrides, today = isoDay() } = {}) {
  const errors = [];
  const err = (m) => errors.push(`${p.id}: ${m}`);
  if (p.file && p.file !== `${p.id}.json`) err(`file is ${p.file} but id is "${p.id}"`);
  if (!p.text) err('no question text');
  for (const k of Object.keys(p)) if (!PROMPT_KEYS.has(k)) err(`unknown field "${k}"`);
  if (!Number.isInteger(p.refresh_every_days) || p.refresh_every_days < 1) err('refresh_every_days must be a whole number of days');
  if (!DATE.test(p.checked ?? '')) err(`checked must be YYYY-MM-DD, got ${p.checked}`);
  else if (p.checked > today) err(`checked ${p.checked} is in the future`);
  if (!Array.isArray(p.where_to_look) || !p.where_to_look.length) err('where_to_look needs at least one source to start from');
  if (!Array.isArray(p.answers) || !p.answers.length) return [...errors, `${p.id}: no answers`];

  const owner = new Map();
  for (const a of p.answers) {
    const name = a.canonical ?? '(no name)';
    if (!a.canonical) err('answer without a name');
    for (const k of Object.keys(a)) if (!ANSWER_KEYS.has(k)) err(`${name}: unknown field "${k}"`);
    if (!TIERS.has(a.tier)) err(`${name}: bad tier ${a.tier}`);
    if (!STATUSES.has(a.status)) err(`${name}: bad status ${a.status}`);
    if (!a.source) err(`${name}: no source`);
    if (a.checked !== undefined && (!DATE.test(a.checked) || a.checked > today)) err(`${name}: checked must be a past YYYY-MM-DD`);
    if (a.verified !== undefined && !/^\d{4}-\d{2}/.test(a.verified)) err(`${name}: verified should start with the date, like "2026-11-06 owner"`);
    for (const f of [a.canonical, ...(a.aliases ?? [])]) {
      const n = normalize(f ?? '');
      if (owner.has(n) && owner.get(n) !== a.canonical) err(`"${f}" used by both ${owner.get(n)} and ${a.canonical}`);
      owner.set(n, a.canonical);
    }
  }
  // kind "landmark" means "reject: a statue, not a building" (Arts Quad). Anywhere else it silently rejects real answers.
  if (p.id !== 'artsquad') for (const a of p.answers) if (a.kind === 'landmark') err(`${a.canonical}: kind "landmark" would reject it (only artsquad uses that)`);
  // Count what players will actually see: tiers after research/tier-overrides.json is applied.
  const open = p.answers.filter((a) => a.status !== 'closed' && !REJECT_KINDS.has(a.kind));
  const top = open.filter((a) => applyOverrides(p.id, a, overrides) === 'CORNELLIAN').length;
  if (top > Math.max(2, Math.ceil(open.length * 0.06))) err(`too many CORNELLIAN: ${top} of ${open.length} (keep about 5%)`);
  return errors;
}

// ---- search ----
export function find(prompts, query) {
  const q = normalize(query);
  const hits = [];
  for (const p of prompts)
    for (const a of p.answers) {
      const names = [a.canonical, ...(a.aliases ?? [])];
      const exact = names.some((n) => normalize(n) === q);
      if (exact || names.some((n) => normalize(n).includes(q)) || normalize(a.note ?? '').includes(q))
        hits.push({ prompt: p.id, answer: a, exact, checked: a.checked && a.checked > p.checked ? a.checked : p.checked });
    }
  return hits.sort((x, y) => y.exact - x.exact);
}
