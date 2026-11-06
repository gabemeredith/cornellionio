// Camera math in one place, shared by the Scene (to draw), the Ruler (to line up ticks),
// and the App (to place the question panel right next to the tower on desktop).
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
// World y of the bear's middle at a given step count (what landmarks and ruler ticks align to).
export const stepToWorldY = (steps) => bearY(steps) + BEAR.h / 2;

const PANEL_W = 420;
const PANEL_GAP = 36;
const DESKTOP_PLAY_VIEW_H = 205; // art px visible vertically while climbing on desktop (the zoom)
export const isWide = (vp) => vp.w >= 768 && vp.w > vp.h;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function computeCamera({ vp, phase, steps, occlude = 0 }) {
  const y = bearY(steps);
  const playing = phase !== 'title';

  if (isWide(vp)) {
    // Title: wide establishing shot of the whole scene. Play: zoom in and follow the bear.
    const cover = Math.max(vp.w / WORLD.w, vp.h / WORLD.h) * 1.04;
    const scale = playing ? Math.max(cover, vp.h / DESKTOP_PLAY_VIEW_H) : cover;
    const viewH = vp.h / scale;
    // Keep [panel + gap + tower] centered, without uncovering the screen edges.
    const groupW = PANEL_W + PANEL_GAP + TOWER.w * scale;
    const wantTowerLeft = vp.w / 2 - groupW / 2 + PANEL_W + PANEL_GAP;
    const tx = clamp(wantTowerLeft - TOWER.x * scale, vp.w - WORLD.w * scale * 0.985, -WORLD.w * scale * 0.015);
    if (!playing) return { wide: true, scale, tx, ty: vp.h - WORLD.h * scale * 0.99, camY: 0, y, viewH };
    const camY = clamp(y + BEAR.h / 2 - viewH * 0.55, 0, WORLD.h - viewH);
    return { wide: true, scale, tx, ty: -camY * scale, camY, y, viewH };
  }

  // Phone: crop to the tower. Title shows clock + spire; in play keep the bear in the
  // strip of sky ABOVE the question panel covering the bottom of the screen.
  const scale = Math.max(2, Math.floor(vp.w / PHONE_VIEW_W));
  const viewH = vp.h / scale;
  const tx = vp.w / 2 - (TOWER.x + TOWER.w / 2) * scale;
  const occ = Math.min(occlude, vp.h * 0.6) / scale;
  const focus = playing ? y + BEAR.h - (viewH - occ) * 0.72 : 0;
  const camY = clamp(focus, 0, WORLD.h - viewH + occ);
  return { wide: false, scale, tx, ty: -camY * scale, camY, y, viewH };
}

// Desktop: put the panel just left of the tower so panel + tower read as one centered group.
export function panelPlacement(cam) {
  if (!cam.wide) return null;
  const towerLeft = cam.tx + TOWER.x * cam.scale;
  const width = clamp(towerLeft - PANEL_GAP - 16, 300, PANEL_W);
  return { left: Math.max(16, towerLeft - PANEL_GAP - width), width };
}

// Longer climbs take longer, so a big answer feels like a big journey.
export const travelSeconds = (deltaSteps) => clamp(0.9 + Math.abs(deltaSteps) / 32, 0.9, 3.4);
