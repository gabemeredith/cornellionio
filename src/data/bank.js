// Turns the researched answer lists (research/answers.json) into game prompts.
// Each answer gets a stable id; status/kind decide whether it scores or gets a special miss.
import research from '../../research/answers.json';

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function toPrompt(p) {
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

export const BANK = [...research.prompts, ...(research.replacement_prompts ?? [])].map(toPrompt);
const byId = Object.fromEntries(BANK.map((p) => [p.id, p]));

// Today's 7 (dev). Later the server picks 7 per day from the bank.
export const DAY = {
  date: 'dev',
  prompts: ['libraries', 'dining', 'gorges', 'artsquad', 'alumni', 'acappella', 'food'].map((id) => byId[id]),
};
