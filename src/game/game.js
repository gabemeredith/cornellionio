// Game loop: title -> 7 prompts (25s each) -> results.
// Pure state + DOM wiring; scoring lives in ../scoring, drawing in ../scene.
import { scoreGuess } from '../scoring/index.js';
import { SECONDS_PER_PROMPT, pointsToSteps, TOWER_STEPS } from '../scoring/tiers.js';

export function createGame({ day, ui, scene }) {
  let idx = 0;
  let total = 0;
  let results = [];
  let timer = null;
  let remaining = 0;

  function start() {
    idx = 0;
    total = 0;
    results = [];
    scene.setSteps(0);
    ui.show('play');
    nextPrompt();
  }

  function nextPrompt() {
    if (idx >= day.prompts.length) return finish();
    const p = day.prompts[idx];
    ui.setPrompt(p.text, idx + 1, day.prompts.length);
    ui.clearInput();
    remaining = SECONDS_PER_PROMPT;
    ui.setTimer(remaining);
    clearInterval(timer);
    timer = setInterval(() => {
      remaining -= 1;
      ui.setTimer(remaining);
      if (remaining <= 0) submit('');
    }, 1000);
  }

  function submit(guess) {
    clearInterval(timer);
    const p = day.prompts[idx];
    const r = scoreGuess(guess, p);
    total += r.points;
    results.push({ prompt: p.text, guess, ...r });
    const steps = pointsToSteps(total);
    scene.setSteps(steps);
    ui.flash(r);
    ui.setScore(total, steps, TOWER_STEPS);
    idx += 1;
    setTimeout(nextPrompt, 1400);
  }

  function finish() {
    ui.showResults({ total, steps: pointsToSteps(total), results });
  }

  return { start, submit };
}
