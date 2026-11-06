// Pure helpers shared by the game (bank.js) and the database seed script, so the
// browser and the server always agree on answer ids.
export const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function toPrompt(p) {
  const seen = new Set();
  return {
    id: p.id,
    text: p.text,
    answers: p.answers.map((a) => {
      let id = slug(a.canonical);
      while (seen.has(id)) id += '-x';
      seen.add(id);
      return { id, canonical: a.canonical, aliases: a.aliases ?? [], tier: a.tier, status: a.status, kind: a.kind, note: a.note };
    }),
  };
}
