// Krillion-style journey UI: top HUD, a step ruler with landmarks, and "you passed X" banners.
import { useEffect, useRef, useState } from 'react';
import { FLY_MS } from './Celebrate.jsx';
import { TOWER_STEPS } from '../scoring/tiers.js';
import { stepToWorldY } from '../scene/camera.js';
import { LANDMARKS, SPIRE_NOTE } from '../scene/landmarks.js';
import { TOWER } from '../scene/layout.js';

export function Hud({ steps, total, results, idx, count, dur = 1.2 }) {
  // STEPS ticks up in step with the bear's climb.
  const [stepsShown, setStepsShown] = useState(steps);
  const stepsFrom = useRef(steps);
  useEffect(() => {
    const start = stepsFrom.current;
    stepsFrom.current = steps;
    if (steps <= start) return setStepsShown(steps);
    let raf, t0;
    const tick = (t) => {
      t0 ??= t;
      const k = Math.min(1, (t - t0) / (dur * 1000));
      const eased = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      setStepsShown(Math.round(start + (steps - start) * eased));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [steps]);

  // The score waits for the flying "+points" to land, then counts up and pops.
  const [shown, setShown] = useState(total);
  const [pop, setPop] = useState(0);
  const from = useRef(total);
  useEffect(() => {
    if (total <= from.current) {
      from.current = total;
      setShown(total);
      return;
    }
    const start = from.current;
    from.current = total;
    let raf, t0;
    const wait = setTimeout(() => {
      setPop((p) => p + 1);
      const step = (t) => {
        t0 ??= t;
        const k = Math.min(1, (t - t0) / 450);
        setShown(Math.round(start + (total - start) * k));
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, FLY_MS);
    return () => {
      clearTimeout(wait);
      cancelAnimationFrame(raf);
    };
  }, [total]);

  return (
    <div className="hud-top">
      <div className="hud-box">
        <span className="hud-label">STEPS</span>
        <span className="hud-value">
          {stepsShown}
          <small>/{TOWER_STEPS}</small>
        </span>
      </div>
      <div className="pips" aria-label={`prompt ${idx + 1} of ${count}`}>
        {Array.from({ length: count }, (_, i) => {
          const r = results[i];
          const cls = r ? (r.accepted ? `done tier-bg-${r.tier.id}` : 'done missed') : i === idx ? 'now' : '';
          return <span key={i} className={`pip ${cls}`} />;
        })}
      </div>
      <div key={pop} className={`hud-box right ${pop ? 'pop' : ''}`}>
        <span className="hud-label">SCORE</span>
        <span className="hud-value">{shown}</span>
      </div>
    </div>
  );
}

// Ticks and landmarks live in WORLD space (scaled by the camera) but are drawn in a screen-space
// column, so they scroll in lockstep with the tower while the text stays crisp.
export function Ruler({ cam, steps, dur, wide }) {
  const ticks = [];
  for (let s = 0; s <= TOWER_STEPS; s += 20) ticks.push(s);
  const at = (worldY) => worldY * cam.scale;
  return (
    <div className={`ruler ${wide ? 'wide' : 'phone'}`} aria-hidden="true">
      <div className="ruler-track" style={{ transform: `translateY(${cam.ty}px)`, transitionDuration: `${dur}s` }}>
        <div className="ruler-line" style={{ top: at(stepToWorldY(TOWER_STEPS)), height: at(stepToWorldY(0)) - at(stepToWorldY(TOWER_STEPS)) }} />
        {ticks.map((s) => (
          <div key={s} className="tick" style={{ top: at(stepToWorldY(s)) }}>
            <span>{s}</span>
          </div>
        ))}
        {LANDMARKS.map((l) => (
          <div key={l.title} className={`mark ${steps >= l.steps ? 'reached' : ''}`} style={{ top: at(stepToWorldY(l.steps)) }}>
            <b>── {l.title}</b>
            {wide && <i>{l.fact}</i>}
          </div>
        ))}
        <div className="mark goal" style={{ top: at(TOWER.y + 28) }}>
          <b>── {SPIRE_NOTE.title}</b>
          {wide && <i>{SPIRE_NOTE.fact}</i>}
        </div>
        <div className="you" style={{ top: at(stepToWorldY(steps)), transitionDuration: `${dur}s` }}>
          ◀ {steps}
        </div>
      </div>
    </div>
  );
}

// Banner when the bear climbs past a landmark.
export function LandmarkToast({ toast }) {
  const [shown, setShown] = useState(null);
  useEffect(() => {
    if (!toast) return;
    const show = setTimeout(() => setShown(toast), toast.delay);
    const hide = setTimeout(() => setShown(null), toast.delay + 2600);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [toast]);
  if (!shown) return null;
  return (
    <div key={shown.n} className="landmark-toast">
      <span className="lt-up">▲ PASSED</span>
      <b>{shown.title}</b>
      <i>{shown.fact}</i>
    </div>
  );
}
