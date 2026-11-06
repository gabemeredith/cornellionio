// Turn a typed answer into an accepted answer (or null). Like Krillion: a curated list,
// aliases, and forgiving "autocorrect": typos, missing generic words ("library", "hall"),
// punctuation, accents, and leading "the".

export function normalize(s) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // strip accents
    .toLowerCase()
    .replace(/['’]/g, '') // "cayuga's" -> "cayugas"
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(the|a|an) /, '');
}

// Words that describe the KIND of place, so players can leave them off:
// "africana" -> Africana Library, "taughannock" -> Taughannock Falls.
const GENERIC = new Set([
  'library', 'libraries', 'hall', 'house', 'dining', 'room', 'center', 'centre', 'cafe', 'eatery',
  'restaurant', 'falls', 'fall', 'gorge', 'state', 'park', 'creek', 'glen', 'trail', 'building',
  'group', 'acappella', 'cappella', 'a', 'of', 'at', 'the', 'and',
]);
export function stripGeneric(norm) {
  const kept = norm.split(' ').filter((w) => !GENERIC.has(w));
  return kept.join(' ');
}

export function levenshtein(a, b) {
  if (a === b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

// Short words must be exact ("Uris" vs "Iris"); longer ones forgive more typos.
const allowedTypos = (len) => (len < 5 ? 0 : len < 9 ? 1 : len < 14 ? 2 : 3);

// Every way a player might reasonably type an answer.
function formsOf(ans) {
  const forms = new Set();
  for (const f of [ans.canonical, ...(ans.aliases ?? [])]) {
    const n = normalize(f);
    if (!n) continue;
    forms.add(n);
    forms.add(n.replace(/ /g, '')); // "olinlibrary", "collegetownbagels"
    const g = stripGeneric(n);
    if (g.length >= 3) forms.add(g);
  }
  return [...forms];
}

/**
 * @param {string} input what the player typed
 * @param {{id:string, canonical:string, aliases?:string[], tier:string}[]} answers
 * @returns {{answer: object, corrected: boolean} | null}
 *   corrected = true when we had to fix spelling or fill in the name (show "autocorrected").
 */
export function matchGuess(input, answers) {
  const q = normalize(input);
  if (!q) return null;
  const qForms = new Set([q, q.replace(/ /g, ''), stripGeneric(q)].filter((f) => f.length >= 2));

  // 1) exact hit on canonical/alias (not corrected)
  for (const ans of answers)
    for (const f of [ans.canonical, ...(ans.aliases ?? [])]) if (normalize(f) === q) return { answer: ans, corrected: false };

  // 2) exact hit on a forgiving form, then 3) closest typo match
  let best = null, bestDist = Infinity;
  for (const ans of answers)
    for (const f of formsOf(ans))
      for (const qf of qForms) {
        if (qf === f) return { answer: ans, corrected: true };
        const d = levenshtein(qf, f);
        if (d <= allowedTypos(f.length) && d < bestDist) {
          best = ans;
          bestDist = d;
        }
      }
  return best ? { answer: best, corrected: true } : null;
}

// Back-compat helper: just the answer.
export const matchAnswer = (input, answers) => matchGuess(input, answers)?.answer ?? null;
