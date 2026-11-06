// Turns the researched answer lists (research/answers.json) into game prompts.
import research from '../../research/answers.json';
import overrides from '../../research/tier-overrides.json';
import { toPrompt } from './prepare.js';

export const BANK = [...research.prompts, ...(research.replacement_prompts ?? [])].map((p) => toPrompt(p, overrides));
const byId = Object.fromEntries(BANK.map((p) => [p.id, p]));

// Today's 7. Later the server picks 7 per day from the bank.
export const DAY = {
  prompts: ['libraries', 'dining', 'gorges', 'artsquad', 'alumni', 'acappella', 'food'].map((id) => byId[id]),
};
