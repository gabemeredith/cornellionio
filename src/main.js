import './style.css';
import { createTowerScene } from './scene/tower.js';
import { createGame } from './game/game.js';
import { SAMPLE_DAY } from './data/sample-daily.js';
import { isGuestMode, sendLoginLink, currentUser } from './auth/auth.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const scene = createTowerScene($('scene'));

const ui = {
  show(screen) {
    for (const el of document.querySelectorAll('[data-screen]')) el.hidden = el.dataset.screen !== screen;
    if (screen === 'play') $('guess').focus();
  },
  setPrompt(text, n, of) {
    $('prompt').textContent = text;
    $('progress').textContent = `${n}/${of}`;
  },
  setTimer(s) {
    $('timer').textContent = s;
    $('timer').classList.toggle('low', s <= 5);
  },
  clearInput() {
    $('guess').value = '';
    $('guess').disabled = false;
    $('guess').focus();
  },
  flash(r) {
    $('guess').disabled = true;
    const el = $('flash');
    el.textContent = r.accepted ? `${r.tier.name} +${r.points}` : 'Not on the list';
    el.className = r.accepted ? `flash tier-${r.tier.id}` : 'flash miss';
  },
  setScore(points, steps, of) {
    $('score').textContent = `${points} pts · ${steps}/${of} steps`;
  },
  showResults({ total, steps, results }) {
    this.show('results');
    $('final').textContent = `${total} pts · ${steps} steps up McGraw Tower`;
    $('recap').innerHTML = results
      .map((r) => `<li><b>${esc(r.prompt)}</b><br>${esc(r.guess || '(no answer)')} → ${r.accepted ? `${r.tier.name} +${r.points}` : '0'}</li>`)
      .join('');
  },
};

const game = createGame({ day: SAMPLE_DAY, ui, scene });

$('start').addEventListener('click', () => game.start());
$('again').addEventListener('click', () => game.start());
$('answer-form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!$('guess').disabled) game.submit($('guess').value);
});

// Login (hidden in guest mode).
if (isGuestMode) {
  $('login').hidden = true;
} else {
  currentUser().then((u) => {
    if (u) $('login').innerHTML = `<p class="sub">Signed in as ${esc(u.email)}</p>`;
  });
  $('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const email = await sendLoginLink($('netid').value);
      $('login-msg').textContent = `Check ${email} for your login link.`;
    } catch (err) {
      $('login-msg').textContent = err.message;
    }
  });
}

ui.show('title');
