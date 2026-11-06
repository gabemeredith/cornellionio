// All sounds are synthesized with the Web Audio API: no audio files to load.
// Browsers only allow sound after a tap/click, so the first sound plays after "Climb".
let ctx = null;
let muted = false;
try {
  muted = localStorage.getItem('cornellion:muted') === '1';
} catch {}

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone({ freq, type = 'sine', dur = 0.15, vol = 0.15, at = 0, slideTo }) {
  if (muted) return;
  const a = ac();
  if (!a) return;
  const t = a.currentTime + at;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// Bell: a fundamental plus the inharmonic partials that make metal sound like metal.
function bell(freq, at = 0, vol = 0.12) {
  tone({ freq, dur: 1.6, vol, at });
  tone({ freq: freq * 2.76, dur: 0.7, vol: vol * 0.35, at });
  tone({ freq: freq * 5.4, dur: 0.3, vol: vol * 0.15, at });
}

// D major, like a chime peal climbing upward.
const PEAL = [587.3, 740, 880, 1174.7, 1480, 1760];

export const sfx = {
  type: () => tone({ freq: 520 + Math.random() * 380, type: 'square', dur: 0.025, vol: 0.025 }),
  submit: () => tone({ freq: 880, type: 'triangle', dur: 0.05, vol: 0.06 }),
  check: () => {
    tone({ freq: 1200, type: 'triangle', dur: 0.04, vol: 0.05 });
    tone({ freq: 900, type: 'triangle', dur: 0.04, vol: 0.05, at: 0.2 });
  },
  miss: () => {
    tone({ freq: 160, type: 'square', dur: 0.22, vol: 0.12, slideTo: 60 });
    tone({ freq: 90, type: 'sawtooth', dur: 0.12, vol: 0.06 });
  },
  dupe: () => {
    tone({ freq: 300, type: 'square', dur: 0.06, vol: 0.06 });
    tone({ freq: 300, type: 'square', dur: 0.06, vol: 0.06, at: 0.1 });
  },
  roll: () => tone({ freq: 1400 + Math.random() * 400, type: 'square', dur: 0.02, vol: 0.02 }),
  tick: (urgent) => tone({ freq: urgent ? 1500 : 1100, type: 'triangle', dur: 0.05, vol: urgent ? 0.09 : 0.05 }),
  // Freshman gets a sad trombone. Everything else rings bells, more for rarer tiers,
  // and the top two get a full fanfare.
  reveal: (rarity) => {
    if (rarity === 0) {
      tone({ freq: 311, type: 'sawtooth', dur: 0.32, vol: 0.06, slideTo: 293 });
      tone({ freq: 277, type: 'sawtooth', dur: 0.6, vol: 0.06, at: 0.34, slideTo: 196 });
      return;
    }
    const n = rarity + 1;
    for (let i = 0; i < n; i++) bell(PEAL[i], i * 0.13, 0.11);
    if (rarity >= 4) [PEAL[0], PEAL[2], PEAL[3]].forEach((f) => bell(f, n * 0.13 + 0.1, 0.09));
    if (rarity >= 5) {
      // rising sparkle run, then the full peal again an octave up
      for (let i = 0; i < 12; i++) tone({ freq: 880 * Math.pow(2, i / 12), type: 'triangle', dur: 0.08, vol: 0.04, at: 1.0 + i * 0.04 });
      PEAL.forEach((f, i) => bell(f * 2, 1.55 + i * 0.1, 0.06));
    }
  },
  firework: () => {
    tone({ freq: 220, type: 'square', dur: 0.08, vol: 0.06, slideTo: 60 });
    for (let i = 0; i < 6; i++) tone({ freq: 2000 + Math.random() * 1500, type: 'square', dur: 0.03, vol: 0.02, at: 0.06 + i * 0.05 });
  },
  timeout: () => {
    tone({ freq: 392, type: 'square', dur: 0.18, vol: 0.08 });
    tone({ freq: 262, type: 'square', dur: 0.35, vol: 0.08, at: 0.2 });
  },
  // Impact on a correct answer: a low punch, then a bright sparkle that grows with rarity.
  hit: (rarity) => {
    if (rarity === 0) return; // no impact for the obvious answer
    tone({ freq: 140, type: 'sine', dur: 0.25, vol: 0.22, slideTo: 50 });
    tone({ freq: 2400, type: 'triangle', dur: 0.05, vol: 0.05 });
    for (let i = 0; i <= rarity; i++) tone({ freq: 1400 + i * 260, type: 'square', dur: 0.05, vol: 0.025, at: 0.06 + i * 0.045 });
  },
  // Points landing in the SCORE box.
  coin: (rarity) => {
    if (rarity === 0) return tone({ freq: 392, type: 'triangle', dur: 0.08, vol: 0.03 });
    tone({ freq: 988, type: 'square', dur: 0.06, vol: 0.05 });
    tone({ freq: 1319, type: 'square', dur: rarity >= 4 ? 0.3 : 0.16, vol: 0.05, at: 0.07 });
  },
  landmark: () => [3, 5].forEach((i, k) => bell(PEAL[i], k * 0.09, 0.05)),
  start: () => [0, 2, 3].forEach((i, k) => bell(PEAL[i], k * 0.12, 0.08)),
};

export const isMuted = () => muted;
export function setMuted(m) {
  muted = m;
  try {
    localStorage.setItem('cornellion:muted', m ? '1' : '0');
  } catch {}
}
