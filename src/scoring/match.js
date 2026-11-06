// Turn a typed answer into an accepted answer (or null).
// Mirrors Krillion: curated list + aliases + forgiving spelling.

export function normalize(s) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // strip accents
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(the|a|an) /, '');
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

// Short words must be exact ("Uris" vs "Iris" are different libraries' worth of different).
const allowedTypos = (len) => (len < 5 ? 0 : len < 10 ? 1 : 2);

/**
 * @param {string} input what the player typed
 * @param {{id:string, canonical:string, aliases?:string[], tier:string}[]} answers
 * @returns the matched answer object, or null
 */
export function matchAnswer(input, answers) {
  const q = normalize(input);
  if (!q) return null;

  let best = null;
  let bestDist = Infinity;
  for (const ans of answers) {
    for (const form of [ans.canonical, ...(ans.aliases ?? [])]) {
      const f = normalize(form);
      if (f === q) return ans;
      const d = levenshtein(q, f);
      if (d <= allowedTypos(f.length) && d < bestDist) {
        best = ans;
        bestDist = d;
      }
    }
  }
  return best;
}
