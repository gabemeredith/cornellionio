import { useEffect, useReducer } from 'react';
import { reducer, initialState, SUSPENSE_MS, REVEAL_MS } from './reducer.js';

// Wires the pure reducer to real time: the countdown, the suspense pause, the reveal pause.
export function useGame(day) {
  const [state, dispatch] = useReducer(reducer, day, initialState);

  useEffect(() => {
    if (state.phase === 'answering') {
      const id = setInterval(() => dispatch({ type: 'TICK' }), 1000);
      return () => clearInterval(id);
    }
    if (state.phase === 'suspense') {
      const id = setTimeout(() => dispatch({ type: 'REVEAL' }), SUSPENSE_MS);
      return () => clearTimeout(id);
    }
    if (state.phase === 'reveal') {
      const id = setTimeout(() => dispatch({ type: 'NEXT' }), REVEAL_MS);
      return () => clearTimeout(id);
    }
  }, [state.phase, state.idx]);

  return [state, dispatch];
}
