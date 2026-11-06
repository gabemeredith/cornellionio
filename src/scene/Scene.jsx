// The pixel-art world: stacked PNG layers in one div, scaled up with crisp pixels.
// Desktop shows the whole scene (Libe Slope, Uris Library, the lake).
// Phones crop to McGraw Tower and the camera follows the bear.
// `fx` is a stream of moments ({kind, n, ...}) the world reacts to: typing, misses, reveals.
import { useEffect, useMemo, useRef, useState } from 'react';
import { WORLD, GROUND_Y, TOWER, LIBRARY, BEAR, BIRD, BEAR_X, CLOCK_HANDS, DEPTH, SKY_EXTRA, TREES, STUDENT, WALKWAY, groundTop } from './layout.js';
import { TOWER_STEPS } from '../scoring/tiers.js';

const S = '/sprites/';
const LEAF_COLORS = ['#c2471f', '#e0752b', '#f0a94a', '#8f2f1a'];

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

export default function Scene({ steps, phase, cheer, fx, cam, dur = 1.2, camDur, rocket = false }) {
  const worldRef = useRef(null);
  useParallax(worldRef);
  const { wide, scale, tx, ty, camY, y } = cam;
  const atTop = steps >= TOWER_STEPS;
  const sceneRef = useRef(null);
  const bearRef = useRef(null);
  const [pops, setPops] = useState([]); // floating "+100" texts and sparkle bursts
  const [ringing, setRinging] = useState(false);

  // Bear climbs (walk cycle) only while it is moving to a new height.
  const [climbing, setClimbing] = useState(false);
  useEffect(() => {
    setClimbing(true);
    const id = setTimeout(() => {
      setClimbing(false);
      // Rocket climbs land with a squash-and-bounce.
      if (rocket)
        bearRef.current?.animate(
          [{ transform: 'translateY(0) scale(1,1)' }, { transform: 'translateY(2px) scale(1.15,0.82)', offset: 0.2 }, { transform: 'translateY(-6px) scale(0.92,1.1)', offset: 0.5 }, { transform: 'translateY(0) scale(1,1)' }],
          { duration: 520, easing: 'ease-out' },
        );
    }, dur * 1000 + 50);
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
      // No whole-scene shake on a miss: players said it felt like the screen moved.
    }
    if (fx.kind === 'dupe') shake(bear, 1, 300);
    if (fx.kind === 'timeout') {
      bear?.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(3px)', offset: 0.3 }, { transform: 'translateY(3px)', offset: 0.7 }, { transform: 'translateY(0)' }], { duration: 1200 });
      add([{ id: `f${fx.n}`, type: 'float', text: 'time!', cls: 'miss' }], 1400);
    }
    if (fx.kind === 'reveal') {
      const items = []; // the "+points" now fly from the panel to the SCORE box (Celebrate.jsx)
      if (fx.rarity >= 3) {
        const count = fx.rarity >= 5 ? 22 : 12;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
          const d = 14 + Math.random() * (fx.rarity >= 5 ? 26 : 14);
          items.push({ id: `s${fx.n}-${i}`, type: 'spark', dx: Math.cos(a) * d, dy: Math.sin(a) * d - 6, c: i % 3 ? '#f1d36a' : '#ffffff' });
        }
      }
      add(items, 1600);
      if (fx.rarity === 0) {
        bear?.animate([{ transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(2px) rotate(6deg)', offset: 0.3 }, { transform: 'translateY(2px) rotate(6deg)', offset: 0.75 }, { transform: 'translateY(0) rotate(0)' }], { duration: 1200 });
      } else if (fx.rarity >= 5) {
        bear?.animate([{ transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(-14px) rotate(-180deg)', offset: 0.45 }, { transform: 'translateY(-4px) rotate(-360deg)', offset: 0.8 }, { transform: 'translateY(0) rotate(-360deg)' }], { duration: 900, easing: 'ease-out' });
      } else {
        bear?.animate([{ transform: 'translateY(0)' }, { transform: `translateY(-${2 + fx.rarity * 1.5}px)`, offset: 0.35 }, { transform: 'translateY(0)' }], { duration: 500, easing: 'ease-out' });
      }
      if (fx.rarity >= 4) {
        setRinging(true);
        setTimeout(() => setRinging(false), 2200);
      }
      if (fx.rarity >= 5) shake(sceneRef.current, 8, 500);
    }
  }, [fx?.n]);

  // Ambient life. Each leaf starts inside a real tree canopy and lands on that tree's grass.
  const leaves = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const [x, size] = TREES[i % TREES.length];
        const base = groundTop(x) + 2;
        const startY = base - size * 1.25 + (Math.random() * size * 0.5 - size * 0.25);
        return {
          x: x + (Math.random() * size - size / 2),
          y: startY,
          dx: 6 + Math.random() * 18,
          fall: base + 2 + Math.random() * 6 - startY,
          dur: 5 + Math.random() * 5,
          delay: -Math.random() * 10,
          c: LEAF_COLORS[i % LEAF_COLORS.length],
        };
      }),
    [],
  );

  const state = cheer || atTop ? 'cheer' : climbing ? 'climbing' : 'idle';
  const handsFast = phase === 'suspense' || phase === 'checking';
  const bearCx = BEAR_X + BEAR.w / 2;

  return (
    <div className={`scene ${wide ? 'wide' : 'phone'}`} aria-hidden="true">
      <div ref={sceneRef} className="shaker">
        <div
          ref={worldRef}
          className="world"
          style={{ width: WORLD.w, height: WORLD.h, transform: `translate(${tx}px, ${ty}px) scale(${scale})`, '--cam': camY, transitionDuration: `${camDur ?? dur}s, ${camDur ?? dur}s` }}
        >
          <img className="layer px" src={S + 'sky.png'} alt="" style={{ left: 0, top: -SKY_EXTRA, ...layer(DEPTH.sky) }} />
          {/* Sunset sky fades in with height: the higher you climb, the more golden the light. */}
          <img
            className="layer px sunset"
            src={S + 'sky-sunset.png'}
            alt=""
            style={{ left: 0, top: -SKY_EXTRA, opacity: Math.pow(steps / TOWER_STEPS, 1.3) * 0.95, ...layer(DEPTH.sky) }}
          />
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
              style={{ left: l.x, top: l.y, background: l.c, '--dx': `${l.dx}px`, '--fall': `${l.fall}px`, animationDuration: `${l.dur}s`, animationDelay: `${l.delay}s` }}
            />
          ))}
          <GroundLife />
          <div
            className={`bear-pos ${rocket && climbing ? 'rocket' : ''}`}
            style={{ left: BEAR_X, top: y, width: BEAR.w, height: BEAR.h, transitionDuration: `${dur}s` }}
          >
            {rocket && climbing && <div className="speedlines" />}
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

// The bottom half: swaying grass, people on Libe Slope, a frisbee game, a squirrel,
// and students walking the path to the tower (shrinking with distance = depth).
const WALKERS = [
  { look: 0, dir: 'away', u: -0.45, dur: 17, delay: -2 },
  { look: 1, dir: 'toward', u: 0.4, dur: 21, delay: -9 },
  { look: 2, dir: 'away', u: 0.2, dur: 19, delay: -14 },
  { look: 3, dir: 'toward', u: -0.15, dur: 24, delay: -4 },
  { look: 4, dir: 'away', u: 0.55, dur: 23, delay: -18 },
  { look: 5, dir: 'toward', u: -0.55, dur: 20, delay: -12 },
];
const SITTERS = [
  { look: 3, x: 546, delay: 0 },
  { look: 4, x: 558, delay: -1.3 },
  { look: 1, x: 614, delay: -0.6 },
  { look: 5, x: 250, delay: -2 },
];
const sprite = (look) => ({ width: STUDENT.w, height: STUDENT.h, backgroundImage: `url(${S}student-${look}.png)` });

function GroundLife() {
  const rise = WORLD.h + 4 - GROUND_Y;
  return (
    <>
      <div className="grass" style={{ backgroundImage: `url(${S}grass-a.png)` }} />
      <div className="grass b" style={{ backgroundImage: `url(${S}grass-b.png)` }} />
      {SITTERS.map((p, i) => (
        <div key={i} className="sitter" style={{ ...sprite(p.look), left: p.x, top: groundTop(p.x) + 3 - STUDENT.h, animationDelay: `${p.delay}s` }} />
      ))}
      {/* frisbee on the lawn */}
      <div className="player" style={{ ...sprite(0), left: 66, top: GROUND_Y + 14 - STUDENT.h }} />
      <div className="player late" style={{ ...sprite(2), left: 150, top: GROUND_Y + 14 - STUDENT.h }} />
      <div className="frisbee-x" style={{ left: 74, top: GROUND_Y + 2 }}>
        <div className="frisbee" />
      </div>
      <div className="squirrel" style={{ left: 330, top: GROUND_Y + 4, width: 9, height: 7, backgroundImage: `url(${S}squirrel.png)` }} />
      {WALKERS.map((w, i) => (
        <div
          key={i}
          className={`walker ${w.dir}`}
          style={{
            ...sprite(w.look),
            left: WALKWAY.cx - STUDENT.w / 2,
            top: WORLD.h + 4 - STUDENT.h,
            '--x0': `${w.u * WALKWAY.halfBottom}px`,
            '--x1': `${w.u * WALKWAY.halfTop}px`,
            '--rise': `${-rise}px`,
            animationDuration: `${w.dur}s, 0.42s`,
            animationDelay: `${w.delay}s, 0s`,
          }}
        />
      ))}
    </>
  );
}
