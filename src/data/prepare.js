// Pure helpers shared by the game (bank.js) and the database seed script, so the
// browser and the server always agree on answer ids.
export const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Editorial tier adjustments (research/tier-overrides.json): cap One in a Cornellian to a
// hand-picked few per prompt, and pin specific answers (like national chains) to a tier.
export function applyOverrides(promptId, answer, overrides) {
  if (!overrides) return answer.tier;
  const pinned = overrides.tier?.[promptId]?.[answer.canonical];
  if (pinned) return pinned;
  const keep = overrides.cornellian_keep?.[promptId];
  if (keep && answer.tier === 'CORNELLIAN' && !keep.includes(answer.canonical)) return 'TOUCHDOWN';
  return answer.tier;
}

export function toPrompt(p, overrides) {
  const seen = new Set();
  return {
    id: p.id,
    text: p.text,
    answers: p.answers.map((a) => {
      let id = slug(a.canonical);
      while (seen.has(id)) id += '-x';
      seen.add(id);
      return { id, canonical: a.canonical, aliases: a.aliases ?? [], tier: applyOverrides(p.id, a, overrides), status: a.status, kind: a.kind, note: a.note };
    }),
  };
}
