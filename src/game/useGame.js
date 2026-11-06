import { useEffect, useReducer } from 'react';
import { reducer, initialState, CHECK_MS, SUSPENSE_MIN_MS, SUSPENSE_JITTER_MS, REVEAL_MS, REVEAL_MS_BY_TIER } from './reducer.js';

// Wires the pure reducer to real time: countdown, the check beat, suspense, reveal.
export function useGame(day) {
  const [state, dispatch] = useReducer(reducer, day, initialState);
  const ticking = state.phase === 'answering' || state.phase === 'checking';

  // The countdown keeps running while you retry (and during the quick check beat).
  useEffect(() => {
    if (!ticking) return;
    const id = setInterval(() => dispatch({ type: 'TICK' }), 1000);
    return () => clearInterval(id);
  }, [ticking, state.idx]);

  useEffect(() => {
    const wait = {
      checking: CHECK_MS,
      suspense: SUSPENSE_MIN_MS + Math.random() * SUSPENSE_JITTER_MS,
      reveal: REVEAL_MS_BY_TIER[state.pending?.tier?.id] ?? REVEAL_MS,
    }[state.phase];
    if (!wait) return;
    const next = { checking: 'CHECKED', suspense: 'REVEAL', reveal: 'NEXT' }[state.phase];
    const id = setTimeout(() => dispatch({ type: next }), wait);
    return () => clearTimeout(id);
  }, [state.phase, state.idx, state.missKey]);

  return [state, dispatch];
}
