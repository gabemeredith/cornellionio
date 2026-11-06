// The payoff for a correct answer, drawn over the whole screen and scaled by rarity:
// confetti bursting out of the question box, the points flying up into the SCORE box,
// and a quick flash on big hits. Freshman gets a little pop; One in a Cornellian gets fireworks.
import { useEffect, useState } from 'react';
import { sfx } from '../audio/sfx.js';

export const TIER_COLOR = {
  FRESHMAN: '#d6d6d6',
  BEARLY: '#f0b46a',
  SCHOOLER: '#8fe08f',
  GRIZZLY: '#86bdff',
  TOUCHDOWN: '#d9a3ff',
  CORNELLIAN: '#e8c547',
};
const CONFETTI = [10, 14, 22, 34, 50, 80]; // pieces per rarity (0 = Freshman ... 5 = One in a Cornellian)
export const FLY_MS = 950; // when the points land in the SCORE box

const center = (sel) => {
  const r = document.querySelector(sel)?.getBoundingClientRect();
  return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
};

export default function Celebrate({ fx }) {
  const [bursts, setBursts] = useState([]);

  useEffect(() => {
    if (fx?.kind !== 'reveal' || !fx.points) return;
    const burstAt = center('.verdict .points') ?? center('.verdict'); // confetti bursts from the points
    const panel = document.querySelector('.panel.play')?.getBoundingClientRect();
    // The flying "+points" leaves from the panel's top edge, so it never crosses the tier name.
    const launch = burstAt && panel ? { x: burstAt.x, y: panel.top } : burstAt;
    const to = center('.hud-box.right');
    const from = burstAt;
    if (!from) return;
    const color = TIER_COLOR[fx.tierId];
    const n = CONFETTI[fx.rarity] ?? 12;
    const pieces = Array.from({ length: n }, (_, i) => {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5; // mostly upward fan
      const v = 120 + Math.random() * (160 + fx.rarity * 60);
      return {
        i,
        dx: Math.cos(a) * v,
        up: Math.sin(a) * v,
        fall: 220 + Math.random() * 260,
        rot: (Math.random() - 0.5) * 900,
        size: 6 + Math.round(Math.random() * 5),
        dur: 1.1 + Math.random() * 0.8,
        c: [color, color, '#ffffff', '#e8c547', '#b31b1b'][i % 5],
      };
    });
    const burst = { id: fx.n, from, launch, to, pieces, points: fx.points, color, flash: fx.rarity >= 3 };
    setBursts((b) => [...b, burst]);

    // Haptics on phones: longer pattern for rarer answers.
    try {
      navigator.vibrate?.(fx.rarity >= 5 ? [30, 40, 30, 40, 90] : fx.rarity >= 3 ? [25, 40, 50] : [20]);
    } catch {}
    const coin = setTimeout(() => sfx.coin(fx.rarity), FLY_MS);
    const done = setTimeout(() => setBursts((b) => b.filter((x) => x.id !== burst.id)), 2200);
    return () => {
      clearTimeout(coin);
      clearTimeout(done);
    };
  }, [fx?.n]);

  return (
    <div className="celebrate" aria-hidden="true">
      {bursts.map((b) => (
        <div key={b.id}>
          {b.flash && <div className="flash" style={{ background: b.color }} />}
          {b.pieces.map((p) => (
            <span
              key={p.i}
              className="confetti"
              style={{
                left: b.from.x,
                top: b.from.y,
                width: p.size,
                height: p.size * 0.6,
                background: p.c,
                '--dx': `${p.dx}px`,
                '--up': `${p.up}px`,
                '--fall': `${p.fall}px`,
                '--rot': `${p.rot}deg`,
                animationDuration: `${p.dur}s`,
              }}
            />
          ))}
          {b.to && (
            <span
              className="flyer"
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
