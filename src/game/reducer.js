// Pure game state machine. No timers or DOM here, so it's easy to test.
//
//   title -> answering -> checking -+-> (wrong)  back to answering, timer keeps running
//                                   +-> (right)  suspense -> reveal -> next prompt
//   timer hits 0 while still guessing -> reveal (time's up) -> next prompt
//   after the last prompt -> results
import { scoreGuess, isAcceptable } from '../scoring/index.js';
import { normalize } from '../scoring/match.js';
import { SECONDS_PER_PROMPT, TIERS } from '../scoring/tiers.js';

export const CHECK_MS = 420; // quick beat for every guess, so wrong answers feel "considered"
export const SUSPENSE_MIN_MS = 1700; // right answers: tier roll before the verdict
export const SUSPENSE_JITTER_MS = 900; // random extra, so it never feels rehearsed
export const REVEAL_MS = 2300;
export const REVEAL_MS_BY_TIER = { FRESHMAN: 1700, BEARLY: 2100, SCHOOLER: 2300, GRIZZLY: 2500, TOUCHDOWN: 3900, CORNELLIAN: 4800 } // banner, then the rocket climb, then the landing;

const RARITY = Object.keys(TIERS); // FRESHMAN ... CORNELLIAN

export const initialState = (day) => ({
  day,
  phase: 'title',
  idx: 0,
  total: 0,
  results: [],
  remaining: SECONDS_PER_PROMPT,
  pending: null,
  misses: [], // wrong guesses on the current prompt
  missKey: 0, // bumps on every wrong guess (drives the slam animation)
  nudgeKey: 0, // bumps when a guess repeats a miss
  lastMiss: null, // the most recent wrong guess's result (closed place? faculty, not alum?)
  suggestion: null, // autocorrect waiting for confirmation: { from: 'peppe', to: 'Red bell pepper' }
  suggestKey: 0,
});

// The niche answer we show when time runs out.
export function suggestion(prompt) {
  const best = [...prompt.answers]
    .filter((a) => a.tier !== 'BEARLY' && isAcceptable(a))
    .sort((a, b) => RARITY.indexOf(b.tier) - RARITY.indexOf(a.tier))[0];
  return best?.canonical ?? null;
}

function timeUp(state) {
  const prompt = state.day.prompts[state.idx];
  const pending = {
    prompt: prompt.text,
    guess: '',
    accepted: false,
    points: 0,
    tier: null,
    timedOut: true,
    misses: state.misses,
    suggestion: suggestion(prompt),
  };
  return { ...state, remaining: 0, phase: 'reveal', pending, results: [...state.results, pending] };
}

export function reducer(state, action) {
  switch (action.type) {
    case 'START':
      // A new day's prompts can arrive with START, so a tab left open past midnight gets them.
      return { ...initialState(action.day ?? state.day), phase: 'answering' };

    case 'TICK': {
      if (state.phase !== 'answering' && state.phase !== 'checking') return state;
      const remaining = state.remaining - 1;
      if (remaining > 0) return { ...state, remaining };
      // A right answer that is mid-check still counts. Anything else is time's up.
      if (state.phase === 'checking' && state.pending.accepted) return { ...state, remaining: 0 };
      return timeUp(state);
    }

    case 'EDIT':
      return state.suggestion ? { ...state, suggestion: null } : state;

    case 'SUBMIT': {
      if (state.phase !== 'answering') return state;
      const guess = action.guess.trim();
      if (!guess) return state;
      if (state.misses.some((m) => normalize(m) === normalize(guess))) return { ...state, nudgeKey: state.nudgeKey + 1 };
      const prompt = state.day.prompts[state.idx];
      const result = scoreGuess(guess, prompt);
      // Like Krillion: a near-match doesn't score yet. Offer the corrected name; submitting it
      // again (now an exact match) confirms. Exact names and known nicknames score right away.
      if (result.corrected && result.answer) {
        return { ...state, suggestion: { from: guess, to: result.answer }, suggestKey: state.suggestKey + 1 };
      }
      return { ...state, phase: 'checking', suggestion: null, pending: { prompt: prompt.text, guess, ...result } };
    }

    case 'CHECKED': {
      if (state.phase !== 'checking') return state;
      if (state.pending.accepted) return { ...state, phase: 'suspense' };
      const misses = [...state.misses, state.pending.guess];
      if (state.remaining <= 0) return timeUp({ ...state, misses });
      return { ...state, phase: 'answering', pending: null, misses, missKey: state.missKey + 1, lastMiss: state.pending };
    }

    case 'REVEAL': {
      if (state.phase !== 'suspense') return state;
      const pending = { ...state.pending, misses: state.misses };
      return { ...state, phase: 'reveal', pending, total: state.total + pending.points, results: [...state.results, pending] };
    }

    case 'NEXT': {
      if (state.phase !== 'reveal') return state;
      const idx = state.idx + 1;
      if (idx >= state.day.prompts.length) return { ...state, phase: 'results', pending: null };
      return { ...state, phase: 'answering', idx, remaining: SECONDS_PER_PROMPT, pending: null, misses: [], suggestion: null };
    }

    default:
      return state;
  }
}
