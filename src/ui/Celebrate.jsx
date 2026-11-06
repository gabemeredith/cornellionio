// The payoff for a correct answer, drawn over the whole screen. Deliberately UNEQUAL:
// Freshman (the obvious answer) is a letdown, the top two tiers are events.
import { useEffect, useState } from 'react';
import { sfx } from '../audio/sfx.js';

export const TIER_COLOR = {
  FRESHMAN: '#9a9a9a',
  BEARLY: '#f0b46a',
  SCHOOLER: '#8fe08f',
  GRIZZLY: '#86bdff',
  TOUCHDOWN: '#d9a3ff',
  CORNELLIAN: '#e8c547',
};

// How loud each tier celebrates.
export const PROFILE = {
  FRESHMAN: { confetti: 0, fireworks: 0, rain: 0, shake: 0, flash: false, banner: null },
  BEARLY: { confetti: 10, fireworks: 0, rain: 0, shake: 0, flash: false, banner: null },
  SCHOOLER: { confetti: 16, fireworks: 0, rain: 0, shake: 0, flash: false, banner: null },
  GRIZZLY: { confetti: 34, fireworks: 0, rain: 0, shake: 4, flash: true, banner: null },
  TOUCHDOWN: { confetti: 70, fireworks: 2, rain: 0, shake: 10, flash: true, banner: 'TOUCHDOWN!' },
  CORNELLIAN: { confetti: 110, fireworks: 3, rain: 70, shake: 16, flash: true, banner: 'ONE IN A CORNELLIAN' },
};
export const FLY_MS = 950; // when the points land in the SCORE box

const center = (sel) => {
  const r = document.querySelector(sel)?.getBoundingClientRect();
  return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
};
const rand = (a, b) => a + Math.random() * (b - a);

function shakeApp(px) {
  if (!px) return;
  document.getElementById('app')?.animate(
    [0, -1, 0.8, -0.6, 0.5, -0.3, 0.15, 0].map((k, i) => ({ transform: `translate(${k * px}px, ${(i % 2 ? 1 : -1) * Math.abs(k) * px * 0.6}px)` })),
    { duration: 520, easing: 'ease-out' },
  );
}

export default function Celebrate({ fx }) {
  const [bursts, setBursts] = useState([]);

  useEffect(() => {
    if (fx?.kind !== 'reveal' || !fx.points) return;
    const prof = PROFILE[fx.tierId] ?? PROFILE.SCHOOLER;
    const burstAt = center('.verdict .points') ?? center('.verdict');
    const panel = document.querySelector('.panel.play')?.getBoundingClientRect();
    const launch = burstAt && panel ? { x: burstAt.x, y: panel.top } : burstAt;
    const to = center('.hud-box.right');
    if (!burstAt) return;
    const color = TIER_COLOR[fx.tierId];
    const palette = [color, color, '#ffffff', '#e8c547', '#b31b1b'];
    const W = window.innerWidth, H = window.innerHeight;

    // Confetti fan from the points.
    const confetti = Array.from({ length: prof.confetti }, (_, i) => {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.6;
      const v = rand(140, 260 + fx.rarity * 70);
      return { i, x: burstAt.x, y: burstAt.y, dx: Math.cos(a) * v, up: Math.sin(a) * v, fall: rand(220, 480), rot: rand(-500, 500), size: rand(6, 11), dur: rand(1.1, 1.9), delay: 0, c: palette[i % 5] };
    });
    // Fireworks: radial bursts high on the screen, in waves.
    const fireworks = [];
    for (let w = 0; w < prof.fireworks; w++) {
      const cx = rand(W * 0.15, W * 0.85), cy = rand(H * 0.12, H * 0.42), c = [color, '#ffffff', '#e8c547'][w % 3];
      for (let k = 0; k < 26; k++) {
        const a = (k / 26) * Math.PI * 2, v = rand(90, 170);
        fireworks.push({ i: `f${w}-${k}`, x: cx, y: cy, dx: Math.cos(a) * v, up: Math.sin(a) * v, fall: 90, rot: 0, size: 5, dur: 1.2, delay: 0.25 + w * 0.38, c });
      }
    }
    // Gold rain from the top edge.
    const rain = Array.from({ length: prof.rain }, (_, i) => ({ i: `r${i}`, x: rand(0, W), y: -20, dx: rand(-40, 40), up: 0, fall: H + 60, rot: rand(-720, 720), size: rand(6, 10), dur: rand(1.8, 2.8), delay: rand(0.3, 1.4), c: i % 4 ? '#e8c547' : '#ffffff' }));

    const burst = { id: fx.n, launch, to, pieces: [...confetti, ...fireworks, ...rain], points: fx.points, color, tierId: fx.tierId, prof, meh: fx.rarity === 0 };
    setBursts((b) => [...b, burst]);

    shakeApp(prof.shake);
    const pops = Array.from({ length: prof.fireworks }, (_, w) => setTimeout(() => sfx.firework(), 250 + w * 380));
    try {
      navigator.vibrate?.(fx.rarity >= 5 ? [40, 50, 40, 50, 40, 50, 160] : fx.rarity >= 4 ? [30, 40, 30, 40, 90] : fx.rarity >= 2 ? [25] : []);
    } catch {}
    const coin = setTimeout(() => sfx.coin(fx.rarity), FLY_MS);
    const done = setTimeout(() => setBursts((b) => b.filter((x) => x.id !== burst.id)), 3800);
    return () => {
      pops.forEach(clearTimeout);
      clearTimeout(coin);
      clearTimeout(done);
    };
  }, [fx?.n]);

  return (
    <div className="celebrate" aria-hidden="true">
      {bursts.map((b) => (
        <div key={b.id}>
          {b.prof.banner && <div className={`dim dim-${b.tierId}`} />}
          {b.prof.flash && <div className="flash" style={{ background: b.color }} />}
          {b.pieces.map((p) => (
            <span
              key={p.i}
              className="confetti"
              style={{
                left: p.x,
                top: p.y,
                width: p.size,
                height: p.size * 0.6,
                background: p.c,
                '--dx': `${p.dx}px`,
                '--up': `${p.up}px`,
                '--fall': `${p.fall}px`,
                '--rot': `${p.rot}deg`,
                animationDuration: `${p.dur}s`,
                animationDelay: `${p.delay}s`,
              }}
            />
          ))}
          {b.prof.banner && (
            <div className={`banner banner-${b.tierId}`}>
              <div className="banner-rays" />
              <span>{b.prof.banner}</span>
              <small>+{b.points}</small>
            </div>
          )}
          {b.to && (
            <span
              className={`flyer ${b.meh ? 'meh' : ''}`}
              style={{ left: b.launch.x, top: b.launch.y, color: b.color, '--tx': `${b.to.x - b.launch.x}px`, '--ty': `${b.to.y - b.launch.y}px` }}
            >
              +{b.points}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
