// Turns the researched answer lists (research/prompts/<id>.json) into game prompts, and picks each day's 7.
import overrides from '../../research/tier-overrides.json';
import schedule from '../../research/schedule.json';
import { toPrompt } from './prepare.js';
import { cornellDay } from './api.js';
import { PROMPTS_PER_DAY } from '../scoring/tiers.js';

// Vite bundles every prompt file; sorted by file name so the date-seeded pick below is stable.
const files = import.meta.glob('../../research/prompts/*.json', { eager: true, import: 'default' });
export const BANK = Object.keys(files).sort().map((f) => toPrompt(files[f], overrides));
const byId = Object.fromEntries(BANK.map((p) => [p.id, p]));
export const SCHEDULE = Object.fromEntries(Object.entries(schedule).filter(([k]) => /^\d{4}-\d{2}-\d{2}$/.test(k)));

// Same shuffle for everyone on the same date (a tiny seeded random number generator).
function seededPick(dayKey, n) {
  let s = [...dayKey].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const ids = BANK.map((p) => p.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, n);
}

// The 7 prompts for an Ithaca date. Scheduled dates win; otherwise a date-seeded pick, so even an
// unplanned day is different from yesterday and the same for every player.
export function dayFor(dayKey) {
  const ids = SCHEDULE[dayKey] ?? seededPick(dayKey, PROMPTS_PER_DAY);
  return { key: dayKey, prompts: ids.map((id) => byId[id]).filter(Boolean) };
}

export const today = () => dayFor(cornellDay());
export const DAY = today();
