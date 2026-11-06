// Camera math in one place, shared by the Scene (to draw) and the App (to place the
// question panel right next to the tower on desktop).
import { useEffect, useState } from 'react';
import { WORLD, TOWER, BEAR, BEAR_Y_BOTTOM, BEAR_Y_TOP, PHONE_VIEW_W } from './layout.js';
import { TOWER_STEPS } from '../scoring/tiers.js';

export function useViewport() {
  const read = () => ({ w: window.innerWidth, h: window.innerHeight });
  const [vp, setVp] = useState(read);
  useEffect(() => {
    const on = () => setVp(read());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return vp;
}

export const bearY = (steps) => BEAR_Y_BOTTOM - (steps / TOWER_STEPS) * (BEAR_Y_BOTTOM - BEAR_Y_TOP);
const PANEL_W = 420;
const PANEL_GAP = 36;
export const isWide = (vp) => vp.w >= 768 && vp.w > vp.h;

export function computeCamera({ vp, phase, steps, occlude = 0 }) {
  const y = bearY(steps);
  if (isWide(vp)) {
    // Cover the screen (no empty bands), anchored bottom-right so the tower and slope stay
    // in view. A little over-scan leaves room for parallax.
    const scale = Math.max(vp.w / WORLD.w, vp.h / WORLD.h) * 1.04;
    // Slide sideways so [panel + gap + tower] is centered on screen, but never so far that
    // the art stops covering the screen (keep the small parallax margin on both sides).
    const groupW = PANEL_W + PANEL_GAP + TOWER.w * scale;
    const wantTowerLeft = vp.w / 2 - groupW / 2 + PANEL_W + PANEL_GAP;
    const minTx = vp.w - WORLD.w * scale * 0.985, maxTx = -WORLD.w * scale * 0.015;
    const tx = Math.min(maxTx, Math.max(minTx, wantTowerLeft - TOWER.x * scale));
    return { wide: true, scale, tx, ty: vp.h - WORLD.h * scale * 0.99, camY: 0, y };
  }
  // Phone: crop to the tower. Title shows clock + spire; in play keep the bear in the
  // strip of sky ABOVE the question panel covering the bottom of the screen.
  const scale = Math.max(2, Math.floor(vp.w / PHONE_VIEW_W));
  const viewH = vp.h / scale;
  const tx = vp.w / 2 - (TOWER.x + TOWER.w / 2) * scale;
  const occ = Math.min(occlude, vp.h * 0.6) / scale;
  const focus = phase === 'title' ? 0 : y + BEAR.h - (viewH - occ) * 0.72;
  const camY = Math.max(0, Math.min(WORLD.h - viewH + occ, focus));
  return { wide: false, scale, tx, ty: -camY * scale, camY, y };
}

// Desktop: put the panel just left of the tower so panel + tower read as one centered group.
export function panelPlacement(cam) {
  if (!cam.wide) return null;
  const towerLeft = cam.tx + TOWER.x * cam.scale;
  const gap = PANEL_GAP;
  const width = Math.max(300, Math.min(PANEL_W, towerLeft - gap - 16));
  return { left: Math.max(16, towerLeft - gap - width), width };
}
