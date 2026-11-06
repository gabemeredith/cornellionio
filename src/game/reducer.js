// Pure game state machine. No timers or DOM here, so it's easy to test.
//   title -> answering -> suspense -> reveal -> answering ... -> results
import { scoreGuess } from '../scoring/index.js';
import { SECONDS_PER_PROMPT } from '../scoring/tiers.js';

export const SUSPENSE_MS = 2200; // ticking clock before the verdict
export const REVEAL_MS = 2000; // time to enjoy the verdict before the next prompt

export const initialState = (day) => ({
  day,
  phase: 'title',
  idx: 0,
  total: 0,
  results: [],
  remaining: SECONDS_PER_PROMPT,
  pending: null,
});

export function reducer(state, action) {
  switch (action.type) {
    case 'START':
      return { ...initialState(state.day), phase: 'answering' };

    case 'TICK':
      if (state.phase !== 'answering') return state;
      if (state.remaining <= 1) return reducer({ ...state, remaining: 0 }, { type: 'SUBMIT', guess: '' });
      return { ...state, remaining: state.remaining - 1 };

    case 'SUBMIT': {
      if (state.phase !== 'answering') return state;
      const prompt = state.day.prompts[state.idx];
      const result = scoreGuess(action.guess, prompt);
      return { ...state, phase: 'suspense', pending: { prompt: prompt.text, guess: action.guess, ...result } };
    }

    case 'REVEAL':
      if (state.phase !== 'suspense') return state;
      return {
        ...state,
        phase: 'reveal',
        total: state.total + state.pending.points,
        results: [...state.results, state.pending],
      };

    case 'NEXT': {
      if (state.phase !== 'reveal') return state;
      const idx = state.idx + 1;
      if (idx >= state.day.prompts.length) return { ...state, phase: 'results', pending: null };
      return { ...state, phase: 'answering', idx, remaining: SECONDS_PER_PROMPT, pending: null };
    }

    default:
      return state;
  }
}
