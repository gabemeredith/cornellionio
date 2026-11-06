// The pixel-art world: stacked PNG layers in one div, scaled up with crisp pixels.
// Desktop shows the whole scene (Libe Slope, Uris Library, the lake).
// Phones crop to McGraw Tower and the camera follows the bear.
// `fx` is a stream of moments ({kind, n, ...}) the world reacts to: typing, misses, reveals.
import { useEffect, useMemo, useRef, useState } from 'react';
import { WORLD, TOWER, LIBRARY, BEAR, BIRD, BEAR_X, BEAR_Y_BOTTOM, BEAR_Y_TOP, CLOCK_HANDS, PHONE_VIEW_W, DEPTH, SKY_EXTRA } from './layout.js';
import { TOWER_STEPS } from '../scoring/tiers.js';

const S = '/sprites/';
const TREE_XS = [40, 110, 180, 340, 520, 600];
const LEAF_COLORS = ['#c2471f', '#e0752b', '#f0a94a', '#8f2f1a'];

function useViewport() {
  const read = () => ({ w: window.innerWidth, h: window.innerHeight });
  const [vp, setVp] = useState(read);
  useEffect(() => {
    const on = () => setVp(read());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return vp;
}

export function bearY(steps) {
  return BEAR_Y_BOTTOM - (steps / TOWER_STEPS) * (BEAR_Y_BOTTOM - BEAR_Y_TOP);
}

const shake = (el, px, ms) =>
  el?.animate(
    [0, -1, 1, -0.6, 0.6, 0].map((k) => ({ transform: `translate(${k * px}px, ${Math.abs(k) * px * 0.4}px)` })),
    { duration: ms, easing: 'ease-out' },
  );

// Pseudo-3D: layers at different depths slide by different amounts.
// Drives CSS vars --mx/--my from the pointer (desktop), device tilt (some phones),
// and a slow idle sway so the world never sits perfectly still.
function useParallax(ref) {
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let target = { x: 0, y: 0 }, cur = { x: 0, y: 0 }, raf;
    const onMove = (e) => {
      target = { x: -((e.clientX / window.innerWidth) * 2 - 1) * 7, y: -((e.clientY / window.innerHeight) * 2 - 1) * 4 };
    };
    const onTilt = (e) => {
      if (e.gamma == null) return;
      target = { x: -Math.max(-1, Math.min(1, e.gamma / 25)) * 7, y: -Math.max(-1, Math.min(1, (e.beta - 45) / 25)) * 4 };
    };
    const loop = (t) => {
      const sway = reduce ? { x: 0, y: 0 } : { x: Math.sin(t / 3800) * 2.2, y: Math.cos(t / 5100) * 1.2 };
      cur.x += (target.x + sway.x - cur.x) * 0.06;
      cur.y += (target.y + sway.y - cur.y) * 0.06;
      ref.current?.style.setProperty('--mx', cur.x.toFixed(2));
      ref.current?.style.setProperty('--my', cur.y.toFixed(2));
      raf = requestAnimationFrame(loop);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('deviceorientation', onTilt);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('deviceorientation', onTilt);
    };
  }, []);
}

const layer = (depth) => ({ '--k': 1 - depth });

export default function Scene({ steps, phase, cheer, fx, occlude = 0 }) {
  const worldRef = useRef(null);
  useParallax(worldRef);
  const vp = useViewport();
  const wide = vp.w >= 768 && vp.w > vp.h;
  const y = bearY(steps);
  const atTop = steps >= TOWER_STEPS;
  const sceneRef = useRef(null);
  const bearRef = useRef(null);
  const [pops, setPops] = useState([]); // floating "+100" texts and sparkle bursts
  const [ringing, setRinging] = useState(false);

  // Bear climbs (walk cycle) only while it is moving to a new height.
  const [climbing, setClimbing] = useState(false);
  useEffect(() => {
    setClimbing(true);
    const id = setTimeout(() => setClimbing(false), 1300);
    return () => clearTimeout(id);
  }, [steps]);

  // React to moments.
  useEffect(() => {
    if (!fx?.n) return;
    const bear = bearRef.current;
    const add = (items, ms) => {
      setPops((p) => [...p, ...items]);
      setTimeout(() => setPops((p) => p.filter((x) => !items.includes(x))), ms);
    };
    if (fx.kind === 'type') {
      bear?.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-1px)' }, { transform: 'translateY(0)' }], { duration: 140 });
    }
    if (fx.kind === 'miss') {
      bear?.animate(
        [
          { transform: 'translate(0,0) rotate(0)' },
          { transform: 'translate(1px,3px) rotate(4deg)', offset: 0.2 },
          { transform: 'translate(-1px,4px) rotate(-3deg)', offset: 0.45 },
          { transform: 'translate(0,2px) rotate(1deg)', offset: 0.7 },
          { transform: 'translate(0,0) rotate(0)' },
        ],
        { duration: 650, easing: 'ease-out' },
      );
      shake(sceneRef.current, 5, 260);
    }
    if (fx.kind === 'dupe') shake(bear, 1, 300);
    if (fx.kind === 'timeout') {
      bear?.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(3px)', offset: 0.3 }, { transform: 'translateY(3px)', offset: 0.7 }, { transform: 'translateY(0)' }], { duration: 1200 });
      add([{ id: `f${fx.n}`, type: 'float', text: 'time!', cls: 'miss' }], 1400);
    }
    if (fx.kind === 'reveal') {
      const items = [{ id: `f${fx.n}`, type: 'float', text: `+${fx.points}`, cls: `tier-${fx.tierId}` }];
      if (fx.rarity >= 3) {
        const count = fx.rarity >= 5 ? 22 : 12;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
          const d = 14 + Math.random() * (fx.rarity >= 5 ? 26 : 14);
          items.push({ id: `s${fx.n}-${i}`, type: 'spark', dx: Math.cos(a) * d, dy: Math.sin(a) * d - 6, c: i % 3 ? '#f1d36a' : '#ffffff' });
        }
      }
      add(items, 1600);
      bear?.animate([{ transform: 'translateY(0)' }, { transform: `translateY(-${2 + fx.rarity}px)`, offset: 0.35 }, { transform: 'translateY(0)' }], { duration: 500, easing: 'ease-out' });
      if (fx.rarity >= 4) {
        setRinging(true);
        setTimeout(() => setRinging(false), 2200);
      }
      if (fx.rarity >= 5) shake(sceneRef.current, 8, 500);
    }
  }, [fx?.n]);

  // Ambient life: falling leaves and birds, randomized once.
  const leaves = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => ({
        x: TREE_XS[i % TREE_XS.length] + (Math.random() * 16 - 8),
        y: 262 + Math.random() * 20,
        dx: 10 + Math.random() * 30,
        dur: 6 + Math.random() * 6,
        delay: -Math.random() * 12,
        c: LEAF_COLORS[i % LEAF_COLORS.length],
      })),
    [],
  );

  let scale, tx, ty;
  if (wide) {
    // Cover the whole screen (no empty bands). Anchor right + bottom so the slope,
    // tower and ground always stay in view; extra width/height crops the far-left trees and sky.
    scale = Math.max(vp.w / WORLD.w, vp.h / WORLD.h) * 1.04; // a little over-scan for parallax
    tx = vp.w - WORLD.w * scale * 0.985;
    ty = vp.h - WORLD.h * scale * 0.99;
  } else {
    scale = Math.max(2, Math.floor(vp.w / PHONE_VIEW_W));
    const viewH = vp.h / scale;
    const towerCx = TOWER.x + TOWER.w / 2;
    tx = vp.w / 2 - towerCx * scale;
    // Title screen shows the clock and spire. In play the camera keeps the bear in the
    // strip of sky ABOVE the question panel (which covers the bottom of the phone).
    const occ = Math.min(occlude, vp.h * 0.6) / scale;
    const usable = viewH - occ;
    const focus = phase === 'title' ? 0 : y + BEAR.h - usable * 0.72;
    const camY = Math.max(0, Math.min(WORLD.h - viewH + occ, focus));
    ty = -camY * scale;
  }
  const camY = wide ? 0 : -ty / scale;

  const state = cheer || atTop ? 'cheer' : climbing ? 'climbing' : 'idle';
  const handsFast = phase === 'suspense' || phase === 'checking';
  const bearCx = BEAR_X + BEAR.w / 2;

  return (
    <div className={`scene ${wide ? 'wide' : 'phone'}`} aria-hidden="true">
      <div ref={sceneRef} className="shaker">
        <div
          ref={worldRef}
          className="world"
          style={{ width: WORLD.w, height: WORLD.h, transform: `translate(${tx}px, ${ty}px) scale(${scale})`, '--cam': camY }}
        >
          <img className="layer px" src={S + 'sky.png'} alt="" style={{ left: 0, top: -SKY_EXTRA, ...layer(DEPTH.sky) }} />
          <div className="px" style={{ inset: 0, ...layer(DEPTH.clouds) }}>
            <img className="cloud drift-a" src={S + 'cloud-a.png'} alt="" style={{ top: 40 }} />
            <img className="cloud drift-b" src={S + 'cloud-b.png'} alt="" style={{ top: 92 }} />
            <img className="cloud drift-c" src={S + 'cloud-a.png'} alt="" style={{ top: 140 }} />
            {[{ top: 70, dur: 34, delay: -5 }, { top: 120, dur: 46, delay: -28 }, { top: 96, dur: 40, delay: -16 }].map((b, i) => (
              <div
                key={i}
                className="bird"
                style={{ top: b.top, width: BIRD.w, height: BIRD.h, backgroundImage: `url(${S}bird.png)`, animationDuration: `${b.dur}s, 0.32s`, animationDelay: `${b.delay}s, 0s` }}
              />
            ))}
          </div>
          <img className="layer px" src={S + 'hills.png'} alt="" style={{ left: -20, top: 0, ...layer(DEPTH.hills) }} />
          <img className="layer" src={S + 'library.png'} alt="" style={{ left: LIBRARY.x, top: LIBRARY.y }} />
          <img className="layer" src={S + 'tower.png'} alt="" style={{ left: TOWER.x, top: TOWER.y }} />
          <div
            className={`clock-hands ${handsFast ? 'fast' : ''}`}
            style={{
              left: TOWER.x + TOWER.clock.cx - (CLOCK_HANDS.size - 1) / 2,
              top: TOWER.y + TOWER.clock.cy - (CLOCK_HANDS.size - 1) / 2,
              width: CLOCK_HANDS.size,
              height: CLOCK_HANDS.size,
              backgroundImage: `url(${S}clock-hands.png)`,
            }}
          />
          <img className="layer" src={S + 'ground.png'} alt="" style={{ left: 0, top: 0 }} />
          {leaves.map((l, i) => (
            <div
              key={i}
              className="leaf"
              style={{ left: l.x, top: l.y, background: l.c, '--dx': `${l.dx}px`, animationDuration: `${l.dur}s`, animationDelay: `${l.delay}s` }}
            />
          ))}
          <div className="bear-pos" style={{ left: BEAR_X, top: y, width: BEAR.w, height: BEAR.h }}>
            <div ref={bearRef} className={`bear ${state}`} style={{ backgroundImage: `url(${S}bear.png)` }} />
          </div>
          {(atTop || ringing) &&
            [0, 1, 2, 3].map((i) => (
              <img
                key={i}
                className="note"
                src={S + 'note.png'}
                alt=""
                style={{ left: TOWER.x + 6 + i * 9, top: TOWER.y + 64, animationDelay: `${i * 0.35}s` }}
              />
            ))}
          <img className="layer px near" src={S + 'foreground.png'} alt="" style={{ left: -20, top: -10, ...layer(DEPTH.foreground) }} />
          {pops.map((p) =>
            p.type === 'float' ? (
              <div key={p.id} className={`float ${p.cls}`} style={{ left: bearCx, top: y - 4 }}>
                {p.text}
              </div>
            ) : (
              <div key={p.id} className="spark" style={{ left: bearCx, top: y + 8, background: p.c, '--dx': `${p.dx}px`, '--dy': `${p.dy}px` }} />
            ),
          )}
        </div>
      </div>
    </div>
  );
}
