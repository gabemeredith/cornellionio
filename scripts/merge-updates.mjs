// Merge refreshed answer lists from research/updates/<promptId>.json into research/answers.json.
// Validates each update first and prints what changed. Usage:
//   node scripts/merge-updates.mjs            # dry run: validate + show changes
//   node scripts/merge-updates.mjs --write    # apply
import fs from 'node:fs';
import { normalize } from '../src/scoring/match.js';
import { applyOverrides } from '../src/data/prepare.js';

const ROOT = new URL('../', import.meta.url);
const ANSWERS = new URL('research/answers.json', ROOT);
const UPDATES = new URL('research/updates/', ROOT);
const TIERS = new Set(['FRESHMAN', 'BEARLY', 'SCHOOLER', 'GRIZZLY', 'TOUCHDOWN', 'CORNELLIAN']);
const STATUSES = new Set(['open', 'closed', 'renamed', 'unsure', undefined]);
const write = process.argv.includes('--write');
const overrides = JSON.parse(fs.readFileSync(new URL('research/tier-overrides.json', ROOT)));

const data = JSON.parse(fs.readFileSync(ANSWERS));
const allPrompts = [...data.prompts, ...(data.replacement_prompts ?? [])];
const files = fs.readdirSync(UPDATES).filter((f) => f.endsWith('.json'));
let failed = false;

function validate(update) {
  const errors = [];
  const owner = new Map();
  for (const a of update.answers) {
    if (!a.canonical) errors.push('answer without a name');
    if (!TIERS.has(a.tier)) errors.push(`${a.canonical}: bad tier ${a.tier}`);
    if (!STATUSES.has(a.status)) errors.push(`${a.canonical}: bad status ${a.status}`);
    if (!a.source) errors.push(`${a.canonical}: no source`);
    for (const f of [a.canonical, ...(a.aliases ?? [])]) {
      const n = normalize(f);
      if (owner.has(n) && owner.get(n) !== a.canonical) errors.push(`"${f}" used by both ${owner.get(n)} and ${a.canonical}`);
      owner.set(n, a.canonical);
    }
  }
  // kind "landmark" means "reject: a statue, not a building" (Arts Quad). Anywhere else it silently rejects real answers.
  if (update.id !== 'artsquad') for (const a of update.answers) if (a.kind === 'landmark') errors.push(`${a.canonical}: kind "landmark" would reject it (only artsquad uses that)`);
  const open = update.answers.filter((a) => a.status !== 'closed' && !['faculty_not_alum', 'not_alum', 'landmark'].includes(a.kind));
  // Count what players will actually see: tiers after research/tier-overrides.json is applied.
  const top = open.filter((a) => applyOverrides(update.id, a, overrides) === 'CORNELLIAN').length;
  if (top > Math.max(2, Math.ceil(open.length * 0.06))) errors.push(`too many CORNELLIAN: ${top} of ${open.length} (keep about 5%)`);
  return errors;
}

for (const f of files) {
  const update = JSON.parse(fs.readFileSync(new URL(f, UPDATES)));
  let target = allPrompts.find((p) => p.id === update.id);
  if (!target && update.text) {
    // A brand-new prompt: add it (only kept if --write and every update validates).
    target = { id: update.id, text: update.text, answers: [] };
    data.prompts.push(target);
    console.log(`NEW prompt "${update.id}": ${update.text}`);
  }
  if (!target) {
    console.log(`SKIP ${f}: no prompt with id "${update.id}" (add "text" to create it)`);
    continue;
  }
  const errors = validate(update);
  const before = new Map(target.answers.map((a) => [normalize(a.canonical), a]));
  const after = new Map(update.answers.map((a) => [normalize(a.canonical), a]));
  const added = [...after.keys()].filter((k) => !before.has(k)).map((k) => after.get(k).canonical);
  const dropped = [...before.keys()].filter((k) => !after.has(k)).map((k) => before.get(k).canonical);
  const status = [...after.keys()]
    .filter((k) => before.has(k) && (before.get(k).status ?? 'open') !== (after.get(k).status ?? 'open'))
    .map((k) => `${after.get(k).canonical}: ${before.get(k).status ?? 'open'} -> ${after.get(k).status}`);
  const counts = update.answers.reduce((m, a) => ((m[a.status ?? 'open'] = (m[a.status ?? 'open'] ?? 0) + 1), m), {});
  console.log(`\n== ${update.id}: ${target.answers.length} -> ${update.answers.length} answers ${JSON.stringify(counts)}`);
  console.log(`   added (${added.length}): ${added.slice(0, 25).join(', ')}${added.length > 25 ? ' ...' : ''}`);
  console.log(`   dropped (${dropped.length}): ${dropped.join(', ') || 'none'}`);
  console.log(`   status changes (${status.length}): ${status.slice(0, 25).join('; ') || 'none'}`);
  if (errors.length) {
    failed = true;
    console.log(`   PROBLEMS:\n     - ${errors.slice(0, 20).join('\n     - ')}`);
    continue;
  }
  if (write) {
    target.answers = update.answers;
    if (update.notes) target.notes = update.notes;
  }
}

if (write && !failed) {
  data.researched = new Date().toISOString().slice(0, 7);
  fs.writeFileSync(ANSWERS, JSON.stringify(data, null, 2) + '\n');
  console.log('\nWritten to research/answers.json. Next: npm test && npm run seed, then load supabase/seed.sql.');
} else if (write) {
  console.log('\nNot written: fix the problems above first.');
}
process.exit(failed ? 1 : 0);
