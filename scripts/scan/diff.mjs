// Compare names a scraper found with a prompt's answers, using the game's own name rules.
import { normalize, stripGeneric, levenshtein } from '../../src/scoring/match.js';

const REJECT_KINDS = new Set(['faculty_not_alum', 'not_alum', 'landmark', 'fictional']);
export const isActive = (a) => a.status !== 'closed' && !REJECT_KINDS.has(a.kind);

function forms(s) {
  const n = normalize(s);
  const out = new Set([n, n.replace(/ /g, '')]);
  const g = stripGeneric(n);
  if (g.length >= 4) out.add(g);
  return out;
}

// Same thing, allowing only the forgiveness players get without a "did you mean": case,
// punctuation, spaces, a leading "the", and generic words like "hall" or "library".
export function sameName(a, b) {
  const fa = forms(a);
  for (const f of forms(b)) if (fa.has(f)) return true;
  return false;
}

// People: same first and last name, ignoring middle names, initials and suffixes.
const SUFFIX = new Set(['jr', 'sr', 'ii', 'iii', 'iv']);
function firstLast(s) {
  const w = normalize(s).split(' ').filter((x) => x.length > 1 && !SUFFIX.has(x));
  return w.length >= 2 ? `${w[0]} ${w[w.length - 1]}` : null;
}
export const samePerson = (a, b) => sameName(a, b) || (firstLast(a) !== null && firstLast(a) === firstLast(b));

export function diff(prompt, sourceNames, { roster, people = false, suggest = true, offRoster = [] }, ignore = []) {
  const answers = prompt.answers;
  const namesOf = (a) => [a.canonical, ...(a.aliases ?? [])];
  const same = people ? samePerson : sameName;
  const ignored = (n) => ignore.some((x) => sameName(x, n));
  const matched = new Map(); // canonical -> source names
  const candidates = []; // names we don't have at all
  const near = []; // probably a spelling variant of an answer, worth a look
  for (const name of sourceNames) {
    const hit = answers.find((a) => namesOf(a).some((n) => same(n, name)));
    if (hit) {
      matched.set(hit.canonical, [...(matched.get(hit.canonical) ?? []), name]);
      continue;
    }
    if (ignored(name)) continue;
    const n = normalize(name);
    const close = n.length >= 6 && answers.find((a) => namesOf(a).some((x) => levenshtein(normalize(x), n) <= (n.length < 12 ? 1 : 2)));
    if (close) near.push({ name, answer: close.canonical });
    else candidates.push(name);
  }
  const active = answers.filter(isActive);
  const byName = (c) => answers.find((a) => a.canonical === c);
  return {
    matched: [...matched.keys()],
    candidates: suggest ? candidates : [],
    near: suggest ? near : [],
    // Only a complete, current roster can say something is gone.
    missing: roster ? active.filter((a) => !matched.has(a.canonical) && !offRoster.includes(a.canonical)).map((a) => a.canonical) : [],
    listedButClosed: [...matched.keys()].filter((c) => byName(c).status === 'closed'),
    listedButUnsure: [...matched.keys()].filter((c) => byName(c).status === 'unsure'),
    coverage: (() => {
      const listable = active.filter((a) => !offRoster.includes(a.canonical));
      return listable.length ? listable.filter((a) => matched.has(a.canonical)).length / listable.length : 0;
    })(),
  };
}

// A new name, written in the exact answer shape so it can be pasted into the prompt file.
// Tier and aliases are a human (or agent) call; the defaults are deliberately middle-of-the-road.
export function toCandidate(name, sourceUrl, today) {
  return {
    canonical: name,
    aliases: [],
    tier: 'TOUCHDOWN',
    status: 'open',
    source: sourceUrl,
    note: `Found by the ${today} scan. Set the tier and aliases before adding.`,
  };
}
