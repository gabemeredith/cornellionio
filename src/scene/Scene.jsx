// The pixel-art world: stacked PNG layers in one div, scaled up with crisp pixels.
// Desktop shows the whole scene (Libe Slope, Uris Library, the lake).
// Phones crop to McGraw Tower and the camera follows the bear.
import { useEffect, useState } from 'react';
import { WORLD, TOWER, LIBRARY, BEAR, BEAR_X, BEAR_Y_BOTTOM, BEAR_Y_TOP, CLOCK_HANDS, PHONE_VIEW_W } from './layout.js';
import { TOWER_STEPS } from '../scoring/tiers.js';

const S = '/sprites/';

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

export default function Scene({ steps, phase, cheer }) {
  const vp = useViewport();
  const wide = vp.w >= 768 && vp.w > vp.h;
  const y = bearY(steps);
  const atTop = steps >= TOWER_STEPS;

  // Bear climbs (walk cycle) only while it is moving to a new height.
  const [climbing, setClimbing] = useState(false);
  useEffect(() => {
    setClimbing(true);
    const id = setTimeout(() => setClimbing(false), 1300);
    return () => clearTimeout(id);
  }, [steps]);

  let scale, tx, ty;
  if (wide) {
    // Cover the whole screen (no empty bands). Anchor right + bottom so the slope,
    // tower and ground always stay in view; extra width/height crops the far-left trees and sky.
    scale = Math.max(vp.w / WORLD.w, vp.h / WORLD.h);
    tx = vp.w - WORLD.w * scale;
    ty = vp.h - WORLD.h * scale;
  } else {
    scale = Math.max(2, Math.floor(vp.w / PHONE_VIEW_W));
    const viewH = vp.h / scale;
    const towerCx = TOWER.x + TOWER.w / 2;
    tx = vp.w / 2 - towerCx * scale;
    // Title screen shows the clock and spire; in play the camera tracks the bear.
    const focus = phase === 'title' ? 0 : y - viewH * 0.35;
    const camY = Math.max(0, Math.min(WORLD.h - viewH, focus));
    ty = -camY * scale;
  }

  const frame = cheer || atTop ? 'cheer' : climbing ? null : 'idle';
  const handsFast = phase === 'suspense';

  return (
    <div className={`scene ${wide ? 'wide' : 'phone'}`} aria-hidden="true">
      <div
        className="world"
        style={{ width: WORLD.w, height: WORLD.h, transform: `translate(${tx}px, ${ty}px) scale(${scale})` }}
      >
        <img className="layer" src={S + 'sky.png'} alt="" style={{ left: 0, top: 0 }} />
        <img className="cloud drift-a" src={S + 'cloud-a.png'} alt="" style={{ top: 40 }} />
        <img className="cloud drift-b" src={S + 'cloud-b.png'} alt="" style={{ top: 92 }} />
        <img className="cloud drift-c" src={S + 'cloud-a.png'} alt="" style={{ top: 140 }} />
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
        <div
          className={`bear ${frame ? '' : 'climbing'}`}
          style={{
            left: BEAR_X,
            top: y,
            width: BEAR.w,
            height: BEAR.h,
            backgroundImage: `url(${S}bear.png)`,
            backgroundPosition: frame ? `-${BEAR.frames.indexOf(frame) * BEAR.w}px 0` : undefined,
          }}
        />
        {atTop &&
          [0, 1, 2, 3].map((i) => (
            <img
              key={i}
              className="note"
              src={S + 'note.png'}
              alt=""
              style={{ left: TOWER.x + 6 + i * 9, top: TOWER.y + 64, animationDelay: `${i * 0.35}s` }}
            />
          ))}
      </div>
    </div>
  );
}
