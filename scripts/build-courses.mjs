// Builds "Name a Cornell <major> course listed in <term>" prompts from the official class roster API.
//   node scripts/build-courses.mjs            (writes research/prompts/courses-*.json for the roster below)
// Re-run with a new ROSTER each semester; famous intro courses are tiered by hand in FAMOUS.
import fs from 'fs';
import { normalize } from '../src/scoring/match.js';

const ROSTER = 'FA26';
const TERM = 'Fall 2026';
const TODAY = new Date().toISOString().slice(0, 10);

const PROMPTS = [
  { id: 'courses-ns', label: 'Nutritional Science', subjects: ['NS'], famous: ['NS 1150', 'NS 1600', 'NS 2450', 'NS 3410', 'NS 3450'] },
  { id: 'courses-cs', label: 'Computer Science (CS)', subjects: ['CS'], famous: ['CS 1110', 'CS 1112', 'CS 2110', 'CS 2800', 'CS 3110', 'CS 3410', 'CS 3780', 'CS 4820'] },
  { id: 'courses-mae', label: 'Mechanical Engineering (MAE)', subjects: ['MAE'], famous: ['MAE 2020', 'MAE 2030', 'MAE 2210', 'MAE 3230', 'MAE 3260', 'MAE 3270'] },
  { id: 'courses-bio', label: 'biology (BIO)', subjects: ['BIOG', 'BIOMG', 'BIOEE', 'BIONB', 'BIOMI', 'BIOAP', 'BIOCB', 'BIOMS'], famous: ['BIOMG 1350', 'BIOG 1440', 'BIOG 1445', 'BIOEE 1610', 'BIOMG 2800', 'BIOMG 3300', 'BIOMG 3310', 'BIOMI 2900', 'BIONB 2210'] },
  { id: 'courses-aem', label: 'Dyson (AEM)', subjects: ['AEM'], famous: ['AEM 1101', 'AEM 2010', 'AEM 2100', 'AEM 2200', 'AEM 2210', 'AEM 2240', 'AEM 2241', 'AEM 2400', 'AEM 2600'] },
];

// Not something a player would name: research credit, theses, TA credit, internships, colloquia.
const SKIP = /independent (study|research|reading)|individual (study|and group)|undergraduate research|directed research|accounting and tax research|honors thesis|\bthesis\b|internship|teaching (experience|leadership)|supervised teaching|practical training|team projects|master of engineering|professional development|colloquium|academic support|^special studies|directed readings|empirical research|supervised fieldwork|course assistant|honors problem|^research in |^individual and group|undergraduate supervised/i;

const api = (path) => fetch(`https://classes.cornell.edu/api/2.0/${path}`).then((r) => r.json());

for (const P of PROMPTS) {
  const raw = [];
  for (const s of P.subjects) {
    const d = await api(`search/classes.json?roster=${ROSTER}&subject=${s}`);
    if (d.status !== 'success') { console.log(`${s}: ${d.message}`); continue; }
    raw.push(...d.data.classes);
  }
  const keep = raw.filter((c) => +c.catalogNbr < 6000 && !SKIP.test(c.titleLong));
  const code = (c) => `${c.subject} ${c.catalogNbr}`;
  const byCode = new Map(keep.map((c) => [code(c), c]));

  // Merge same-subject cross-listings (CS 3780 = CS 5780) into the lower-numbered course.
  const answers = [];
  const merged = new Set();
  for (const c of [...keep].sort((a, b) => +a.catalogNbr - +b.catalogNbr)) {
    if (merged.has(code(c))) continue;
    const xl = (c.enrollGroups[0]?.simpleCombinations ?? []).map((x) => `${x.subject} ${x.catalogNbr}`);
    const twins = xl.filter((x) => byCode.has(x));
    twins.forEach((t) => merged.add(t));
    // Same course offered under two numbers without a cross-listing (e.g. MAE 4870/4871): same title, same subject.
    for (const o of keep) if (o !== c && o.titleLong === c.titleLong && o.subject === c.subject && !merged.has(code(o)) && +o.catalogNbr > +c.catalogNbr) { twins.push(code(o)); merged.add(code(o)); }
    const numbers = [code(c), ...twins, ...xl.filter((x) => !twins.includes(x))];
    const cands = new Set();
    for (const n of numbers) { cands.add(n); cands.add(n.replace(' ', '')); }
    for (const n of [c.catalogNbr, ...twins.map((t) => t.split(' ')[1])]) cands.add(n);
    cands.add(c.titleLong);
    const beforeColon = c.titleLong.split(':')[0];
    if (beforeColon !== c.titleLong && beforeColon.split(' ').length >= 2) cands.add(beforeColon);
    const n = +c.catalogNbr;
    const tier = P.famous.includes(code(c)) ? 'FRESHMAN' : n < 3000 ? 'SCHOOLER' : n < 4000 ? 'GRIZZLY' : 'TOUCHDOWN';
    answers.push({
      canonical: code(c),
      aliases: [...cands],
      tier,
      status: 'open',
      note: `${c.titleLong}${twins.length ? ` (also ${twins.join(', ')})` : ''}`,
      source: `https://classes.cornell.edu/browse/roster/${ROSTER}/class/${c.subject}/${c.catalogNbr}`,
      checked: TODAY,
    });
  }

  // An alias is only safe if exactly one answer claims it (two Biology courses can share a bare number or title).
  const count = new Map();
  for (const a of answers) for (const al of new Set(a.aliases.map(normalize))) count.set(al, (count.get(al) ?? 0) + 1);
  for (const a of answers) {
    const seen = new Set([normalize(a.canonical)]);
    a.aliases = a.aliases.filter((al) => {
      const k = normalize(al);
      if (seen.has(k) || count.get(k) > 1) return false;
      seen.add(k);
      return true;
    });
  }

  const prompt = {
    id: P.id,
    text: `Name a Cornell ${P.label} course listed in ${TERM}`,
    refresh_every_days: 120,
    checked: TODAY,
    where_to_look: [
      `https://classes.cornell.edu/api/2.0/search/classes.json?roster=${ROSTER}&subject=${P.subjects[0]} (official class roster API; regenerate with node scripts/build-courses.mjs)`,
    ],
    notes: `Generated from the official ${TERM} class roster (${P.subjects.join(', ')}), undergraduate and 5000-level only. Skipped independent study, research, thesis, TA, internship and colloquium listings. Players can type the number with or without the subject ("3110", "CS 3110") or the course title. Famous intro courses tiered by hand; the rest by level.`,
    answers,
  };
  fs.writeFileSync(`research/prompts/${P.id}.json`, JSON.stringify(prompt, null, 2) + '\n');
  const t = {}; for (const a of answers) t[a.tier] = (t[a.tier] ?? 0) + 1;
  console.log(`${P.id}: ${answers.length} courses`, JSON.stringify(t));
}
