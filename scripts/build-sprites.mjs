// Authors every PNG in public/sprites/. Run: npm run sprites
// Art is drawn once here and saved as plain image files the game displays.
// Anyone can later open these PNGs in a pixel editor (Piskel, Aseprite) and redraw them.
import fs from 'node:fs';
import { Img, rng, mix, dither } from './art/raster.mjs';
import { WORLD, GROUND_Y, TOWER, LIBRARY, BEAR, BIRD, CLOCK_HANDS, TREES, groundTop } from '../src/scene/layout.js';

const OUT = new URL('../public/sprites/', import.meta.url).pathname;
fs.mkdirSync(OUT, { recursive: true });

// ---------- palettes ----------
const STONE = { hi: '#ead2a2', light: '#d8bb88', base: '#c4a272', mid: '#ad8b5d', dark: '#8a6c47', deep: '#5e4a31', mortar: '#9f8158' };
const SLATE = { hi: '#8a95a3', base: '#636d79', dark: '#48505a', deep: '#30353d' };
const VOID = '#211c18';
const GOLD = { hi: '#f1d36a', base: '#c9a227', dark: '#8a6d16' };
const INK = '#2a211a';

// Ashlar stone texture with per-block tone, mortar, and side lighting.
function stone(img, x0, y0, x1, y1, seed, { rowH = 5, blockW = 8, litL = 3, shadeR = 5 } = {}) {
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const row = Math.floor((y - y0) / rowH);
      const off = row % 2 ? blockW / 2 : 0;
      const bx = Math.floor((x - x0 + off) / blockW);
      const r = rng(seed * 7919 + row * 131 + bx * 17)();
      let c = mix(STONE.base, r < 0.5 ? STONE.light : STONE.mid, Math.abs(r - 0.5) * 1.2);
      if ((y - y0) % rowH === rowH - 1 || (x - x0 + off) % blockW === 0) c = STONE.mortar;
      if (x - x0 < litL) c = mix(c, STONE.hi, 0.45);
      if (x1 - x <= shadeR) c = mix(c, STONE.dark, 0.25 + 0.1 * (shadeR - (x1 - x)));
      img.px(x, y, c);
    }
}

// ---------- helpers for shading existing pixels ----------
const toHex = (p) => '#' + [p[0], p[1], p[2]].map((v) => v.toString(16).padStart(2, '0')).join('');
function tint(img, x0, y0, x1, y1, toward, t, test = () => true) {
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const p = img.get(x, y);
      if (p && p[3] && test(x, y)) img.px(x, y, mix(toHex(p), toward, t));
    }
}
function insideTri(x, y, [a, b, c]) {
  const s = (p, q, r) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1]);
  const pt = [x + 0.5, y + 0.5];
  const d1 = s(pt, a, b), d2 = s(pt, b, c), d3 = s(pt, c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}

// ---------- McGraw Tower (three-quarter view: lit front face + shaded side face) ----------
const SIDE_W = 12; // depth of the side face in pixels
const RISE = 0.5; // side face recedes up-right, 1px up per 2px across

function towerSide() {
  const { top, bottom } = TOWER.shaft;
  const sd = new Img(SIDE_W + 2, TOWER.h);
  const W = SIDE_W;
  stone(sd, 0, 60, W, bottom, 31, { blockW: 6, litL: 0, shadeR: 0 });
  // cornice + dentils
  sd.rect(0, 54, W + 2, 1, STONE.light);
  sd.rect(0, 55, W + 2, 2, STONE.base);
  for (let x = 0; x < W + 2; x++) sd.px(x, 57, x % 2 ? STONE.deep : STONE.base);
  sd.rect(0, 58, W + 2, 1, STONE.dark);
  // one belfry arch
  sd.ellipse(6, 67, 3, 3, STONE.light);
  sd.rect(3, 67, 6, 16, STONE.light);
  sd.ellipse(6, 67, 2, 2, VOID);
  sd.rect(4, 67, 4, 15, VOID);
  sd.poly([[4.5, 76], [7, 76], [6.6, 72], [5, 72]], GOLD.dark);
  sd.rect(0, 82, W, 1, STONE.light);
  sd.rect(0, 83, W, 1, STONE.deep);
  // foreshortened clock: a squashed oval reads instantly as "round thing seen at an angle"
  const cy = TOWER.clock.cy + 0.5;
  sd.ellipse(6, cy, 4.6, 11.6, STONE.light);
  sd.ellipse(6, cy, 3.6, 10.6, INK);
  sd.ellipse(6, cy, 2.6, 9.6, '#ddd5c0');
  sd.px(5, cy - 8, INK); sd.px(5, cy + 7, INK);
  sd.rect(5, cy - 6, 1, 6, INK);
  // string course
  sd.rect(0, 110, W + 1, 1, STONE.light);
  sd.rect(0, 111, W + 1, 1, STONE.base);
  sd.rect(0, 112, W, 1, STONE.deep);
  // slits
  for (let y = top + 10; y < bottom - 44; y += 24) sd.rect(5, y, 2, 8, VOID);
  // plinth
  sd.rect(0, bottom, W + 2, 1, STONE.light);
  stone(sd, 0, bottom + 1, W + 2, TOWER.h, 33, { rowH: 4, blockW: 6, litL: 0, shadeR: 0 });
  // the side faces away from the light
  tint(sd, 0, 0, sd.w, sd.h, STONE.deep, 0.42);
  return sd;
}

function tower() {
  const t = new Img(TOWER.w, TOWER.h);
  const { x0, x1, top, bottom } = TOWER.shaft;
  const cx = 22;

  // 1) Side face, sheared so its horizontal lines rise as they recede.
  const sd = towerSide();
  for (let sx = 0; sx < sd.w; sx++) {
    const off = Math.round(sx * RISE);
    for (let y = 0; y < sd.h; y++) {
      const p = sd.get(sx, y);
      if (p[3] && y - off >= 0) t.d.set(p, ((y - off) * t.w + x1 + sx) * 4);
    }
  }

  // 2) Spire: a pyramid whose apex sits over the middle of the square, so we see two faces.
  const apex = 6, base = 54;
  const backX = x1 + SIDE_W + 1, backY = base - Math.round(SIDE_W * RISE);
  const apexX = Math.round(cx + (SIDE_W * 0.5) + 0.5);
  const front = [[6, base], [x1 + 1, base], [apexX, apex]];
  const right = [[x1 + 1, base], [backX, backY], [apexX, apex]];
  for (let y = apex; y <= base; y++)
    for (let x = 4; x < TOWER.w; x++) {
      const row = Math.floor((base - y) / 3);
      const seam = (x + (row % 2) * 2) % 4 === 0 || (base - y) % 3 === 0;
      if (insideTri(x, y, front)) {
        let c = dither(x, y, (x - 6) / 40) ? SLATE.base : SLATE.hi;
        t.px(x, y, seam ? mix(c, SLATE.deep, 0.4) : c);
      } else if (insideTri(x, y, right)) {
        const c = dither(x, y, 0.3) ? SLATE.deep : SLATE.dark;
        t.px(x, y, seam ? mix(c, '#000000', 0.25) : c);
      }
    }
  t.line(x1 + 1, base, apexX, apex, mix(SLATE.hi, '#ffffff', 0.35)); // lit hip ridge
  // gablet (lucarne) on the front face
  t.poly([[16, base], [28, base], [22, base - 12]], STONE.light);
  t.poly([[18, base], [26, base], [22, base - 8]], STONE.base);
  t.rect(21, base - 6, 2, 6, VOID);
  // finial
  t.rect(apexX, 0, 1, apex, SLATE.deep);
  t.ellipse(apexX + 0.5, 3, 1.5, 1.5, GOLD.dark);
  t.px(apexX, 2, GOLD.hi);

  // 3) Front face (lit).
  t.rect(5, 54, 34, 1, STONE.hi);
  t.rect(5, 55, 34, 2, STONE.light);
  for (let x = 5; x < 39; x++) t.px(x, 57, x % 2 ? STONE.dark : STONE.light);
  t.rect(5, 58, 34, 1, STONE.mid);
  t.rect(x0, 59, x1 - x0, 1, STONE.deep);
  stone(t, x0, 60, x1, bottom, 3, { shadeR: 2 });

  for (const ax of [13, 21, 29]) {
    t.ellipse(ax + 1.5, 67, 3.5, 3.5, STONE.hi);
    t.rect(ax - 2, 67, 7, 16, STONE.light);
    t.ellipse(ax + 1.5, 67, 2.5, 2.5, VOID);
    t.rect(ax - 1, 67, 5, 15, VOID);
    t.rect(ax - 1, 67, 1, 15, '#3a302a');
    t.poly([[ax, 76], [ax + 3, 76], [ax + 2.4, 71], [ax + 0.6, 71]], GOLD.base);
    t.px(ax + 1, 72, GOLD.hi);
    t.rect(ax, 76, 4, 1, GOLD.dark);
  }
  t.rect(x0, 82, x1 - x0, 1, STONE.hi);
  t.rect(x0, 83, x1 - x0, 1, STONE.dark);

  const { cy, r } = TOWER.clock;
  t.ellipse(cx + 0.5, cy + 0.5, r + 1.5, r + 1.5, STONE.hi);
  t.ellipse(cx + 0.5, cy + 0.5, r + 0.5, r + 0.5, INK);
  t.ellipse(cx + 0.5, cy + 0.5, r - 0.5, r - 0.5, '#f6f1e2');
  t.ellipse(cx + 1.5, cy + 1.5, r - 2.5, r - 2.5, '#ece4cf');
  t.ellipse(cx + 0.5, cy + 0.5, r - 2.5, r - 2.5, '#f6f1e2');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rr = r - 1.6;
    t.px(cx + Math.sin(a) * rr + 0.5, cy - Math.cos(a) * rr + 0.5, INK);
    if (i % 3 === 0) t.px(cx + Math.sin(a) * (rr - 1) + 0.5, cy - Math.cos(a) * (rr - 1) + 0.5, INK);
  }

  t.rect(6, 110, 32, 1, STONE.hi);
  t.rect(6, 111, 32, 1, STONE.light);
  t.rect(x0, 112, x1 - x0, 1, STONE.deep);

  for (let y = top + 10; y < bottom - 44; y += 24) {
    t.rect(cx - 1, y, 2, 8, VOID);
    t.rect(cx - 2, y + 8, 4, 1, STONE.hi);
  }
  for (const wx of [15, 21, 27]) {
    t.rect(wx, bottom - 30, 2, 9, VOID);
    t.rect(wx - 1, bottom - 21, 4, 1, STONE.hi);
  }

  t.rect(5, bottom, 34, 1, STONE.hi);
  stone(t, 5, bottom + 1, 39, TOWER.h, 9, { rowH: 4, blockW: 6, litL: 2, shadeR: 1 });
  t.outline(INK);
  return t;
}

// ---------- Uris Library ----------
function library() {
  const L = new Img(LIBRARY.w, LIBRARY.h);
  const W = LIBRARY.w, H = LIBRARY.h;
  // Main roof (slate trapezoid).
  for (let y = 16; y < 36; y++) {
    const inset = Math.round(((36 - y) / 20) * 16);
    for (let x = inset; x < W - inset; x++) {
      let c = (y + (x >> 2)) % 3 === 0 ? SLATE.dark : SLATE.base;
      if (y < 20) c = SLATE.hi;
      L.px(x, y, c);
    }
  }
  stone(L, 0, 36, W, H - 8, 21, { litL: 0, shadeR: 0 });
  stone(L, 0, H - 8, W, H, 22, { rowH: 4, litL: 0, shadeR: 0 });
  for (let y = H - 8; y < H; y++) for (let x = 0; x < W; x++) L.px(x, y, mix(L.get(x, y) ? '#9a5a45' : '#9a5a45', '#7a4434', (x * 7 + y * 3) % 5 === 0 ? 0.6 : 0));
  // Gable with three little arched windows (the photo's signature).
  L.poly([[34, 37], [96, 37], [65, 2]], STONE.light);
  stone(L, 36, 6, 95, 37, 23, { litL: 0, shadeR: 0 });
  // Re-mask the gable triangle: clear stone outside it.
  for (let y = 0; y < 37; y++)
    for (let x = 30; x < 100; x++) {
      const half = ((y - 2) / 35) * 31;
      if (x < 65 - half || x > 65 + half) if (y < 16 || x < 16 || x > W - 16) L.px(x, y, '#00000000');
    }
  for (let y = 16; y < 37; y++) {
    const half = ((y - 2) / 35) * 31;
    for (let x = 30; x < 100; x++) if ((x < 65 - half || x > 65 + half) && y >= 16) L.px(x, y, (y + (x >> 2)) % 3 === 0 ? SLATE.dark : SLATE.base);
  }
  L.line(34, 37, 65, 2, STONE.hi);
  L.line(65, 2, 96, 37, STONE.mid);
  for (const wx of [57, 64, 71]) {
    L.ellipse(wx + 1.5, 22, 1.5, 1.5, VOID);
    L.rect(wx, 22, 3, 6, VOID);
  }
  // Window rows.
  for (const wy of [42, 56]) for (let x = 5; x < W - 4; x += 9) {
    L.rect(x, wy, 4, 9, VOID);
    L.rect(x, wy, 4, 1, STONE.hi);
    L.px(x + 1, wy + 2, '#4a5a6a');
  }
  L.outline(INK);
  return L;
}

// ---------- sky, hills, Cayuga Lake ----------
const SKY_EXTRA = 100;
function sky() {
  const S = new Img(WORLD.w, WORLD.h + SKY_EXTRA);
  const stops = ['#24498a', '#2c5799', '#3a6ab0', '#4f84c6', '#6b9fd6', '#8fbce4', '#b8daf1'];
  const horizon = 225 + SKY_EXTRA;
  for (let y = 0; y < S.h; y++)
    for (let x = 0; x < S.w; x++) {
      const f = Math.min(1, y / horizon) * (stops.length - 1);
      const i = Math.min(stops.length - 2, Math.floor(f));
      S.px(x, y, dither(x, y, f - i) ? stops[i + 1] : stops[i]);
    }
  return S;
}

// Sunset sky, cross-faded in as the bear climbs (the "world changes with height" cue).
function skySunset() {
  const S = new Img(WORLD.w, WORLD.h + SKY_EXTRA);
  const stops = ['#2a2160', '#3d2a72', '#6a3a80', '#a3497f', '#d8607a', '#f08a5d', '#ffb870'];
  const horizon = 225 + SKY_EXTRA;
  for (let y = 0; y < S.h; y++)
    for (let x = 0; x < S.w; x++) {
      const f = Math.min(1, y / horizon) * (stops.length - 1);
      const i = Math.min(stops.length - 2, Math.floor(f));
      S.px(x, y, dither(x, y, f - i) ? stops[i + 1] : stops[i]);
    }
  // a low pixel sun with a soft glow ring, sitting over the far hills
  S.ellipse(150, horizon - 8, 26, 26, '#ffcf86');
  for (let y = horizon - 40; y < horizon + 20; y++)
    for (let x = 110; x < 190; x++) {
      const d = Math.hypot(x - 150, y - (horizon - 8));
      if (d > 26 && d < 34 && dither(x, y, 0.5)) S.px(x, y, '#ffcf86');
    }
  S.ellipse(150, horizon - 8, 14, 14, '#fff0c2');
  return S;
}

// Far layer: hills across Cayuga Lake. Hazy and low-contrast = reads as far away.
function hills() {
  const S = new Img(WORLD.w + 40, WORLD.h);
  for (let x = 0; x < S.w; x++) {
    const top = Math.round(206 + 7 * Math.sin(x / 57) + 4 * Math.sin(x / 19 + 1));
    for (let y = top; y < 240; y++) S.px(x, y, y === top ? '#a9bccb' : dither(x, y, (y - top) / 30) ? '#6f8aa0' : '#869db1');
  }
  const r = rng(5);
  for (let y = 236; y < 252; y++) for (let x = 0; x < S.w; x++) S.px(x, y, y < 238 ? '#7fa9cf' : '#4d7cad');
  for (let k = 0; k < 90; k++) S.rect(Math.floor(r() * S.w), 239 + Math.floor(r() * 12), 2 + Math.floor(r() * 6), 1, '#9cc3e4');
  for (let y = 252; y < WORLD.h; y++) for (let x = 0; x < S.w; x++) S.px(x, y, dither(x, y, (y - 252) / 40) ? '#5b8a45' : '#6e9a58');
  return S;
}

// Near layer: grass tufts along the bottom edge (ground-level only, nothing floating).
// It moves MORE than the tower when the camera moves, which sells the depth.
function foreground() {
  const F = new Img(WORLD.w + 40, WORLD.h + 20);
  const r = rng(77);
  // grass tufts along the bottom edge
  for (let x = 0; x < F.w; x += 2 + Math.floor(r() * 3)) {
    const h = 4 + Math.floor(r() * 9);
    const lean = r() * 2 - 1;
    F.line(x, F.h, x + lean * 3, F.h - h, r() < 0.5 ? '#3f6e2a' : '#5a9440');
    if (r() < 0.3) F.line(x + 1, F.h, x + 1 + lean * 2, F.h - h + 3, '#7fb85a');
  }
  return F;
}

function cloud(w, h, seed) {
  const C = new Img(w, h);
  const r = rng(seed);
  for (let k = 0; k < 7; k++) {
    const cx = 6 + r() * (w - 12), cy = h * 0.55 + r() * 2;
    const rx = 4 + r() * (w / 5);
    C.ellipse(cx, cy + 1, rx, rx * 0.6, '#d5e5f2');
    C.ellipse(cx, cy, rx, rx * 0.6, '#ffffff');
  }
  return C;
}

// ---------- ground: plateau, Libe Slope, walkway, trees ----------
function tree(G, x, base, s, seed, fall = true) {
  const r = rng(seed);
  G.rect(x - 1, base - s, 3, s, '#4a3220');
  G.rect(x - 1, base - s, 1, s, '#6b4a30');
  const leaves = fall ? ['#8f2f1a', '#c2471f', '#e0752b', '#f0a94a'] : ['#1f3d29', '#2f5a3a', '#3f7349', '#5a8f5e'];
  for (let k = 0; k < 14; k++) {
    const a = r() * Math.PI * 2, d = r() * s * 0.55;
    const cx = x + Math.cos(a) * d, cy = base - s - s * 0.2 + Math.sin(a) * d * 0.7;
    const rr = 2 + r() * s * 0.25;
    G.ellipse(cx + 1, cy + 1, rr, rr, leaves[0]);
    G.ellipse(cx, cy, rr, rr, leaves[1 + Math.floor(r() * 2)]);
    G.ellipse(cx - rr * 0.35, cy - rr * 0.35, rr * 0.45, rr * 0.45, leaves[3]);
  }
}

function pine(G, x, base, s) {
  G.rect(x - 1, base - 4, 2, 4, '#4a3220');
  for (let k = 0; k < 4; k++) {
    const y0 = base - 4 - k * (s / 5), w = (s / 2.2) * (1 - k * 0.2);
    G.poly([[x - w, y0], [x + w, y0], [x, y0 - s / 3]], k % 2 ? '#2f5a3a' : '#264a30');
    G.poly([[x - w * 0.6, y0 - 1], [x, y0 - 1], [x, y0 - s / 3]], '#3f7349');
  }
}

function ground() {
  const G = new Img(WORLD.w, WORLD.h);
  for (let x = 0; x < WORLD.w; x++) {
    const top = groundTop(x);
    for (let y = top; y < WORLD.h; y++) {
      const stripe = Math.floor((x + (y - top) * 1.5) / 9) % 2;
      let c = stripe ? '#5f9a3e' : '#6aa646';
      if (dither(x, y, (y - top) / 80)) c = '#4f8434';
      if (y === top) c = '#9ccf6c';
      if (y === top + 1) c = '#82bb58';
      G.px(x, y, c);
    }
  }
  // Libe Slope footpaths.
  for (let x = 478; x < WORLD.w; x++) {
    const y = groundTop(x) + 4 + Math.round((x - 478) * 0.12);
    G.rect(x, y, 1, 2, '#c9c0a8');
  }
  // Walkway to the tower (like the photo, viewed down the path).
  for (let y = GROUND_Y + 1; y < WORLD.h; y++) {
    const t = (y - GROUND_Y) / (WORLD.h - GROUND_Y);
    const l = 404 - t * 46, rr = 438 + t * 46;
    for (let x = Math.floor(l); x < rr; x++) {
      let c = '#b9b3a6';
      if ((y - GROUND_Y) % Math.max(2, Math.round(3 + t * 9)) === 0) c = '#9f998c';
      if (x === Math.floor(l) || x === Math.ceil(rr) - 1) c = '#8d877a';
      if (dither(x, y, 0.15 + t * 0.1) && c === '#b9b3a6') c = '#c4beb1';
      G.px(x, y, c);
    }
  }
  // Cast shadows (light comes from the upper left, so shadows fall right and back).
  const tx1 = TOWER.x + TOWER.shaft.x1 + SIDE_W + 1;
  for (let y = GROUND_Y; y < GROUND_Y + 14; y++)
    for (let x = TOWER.x + 30; x < tx1 + 110; x++) {
      const k = (y - GROUND_Y) / 14;
      const xs = tx1 - 10 + k * 18, xe = tx1 + 96 - k * 30;
      if (x >= xs && x < xe && G.get(x, y)?.[3] && dither(x, y, 0.85 - k * 0.5)) G.px(x, y, mix(toHex(G.get(x, y)), '#1d3a17', 0.45));
    }
  for (const [x, s] of [[40, 22], [110, 28], [180, 20], [520, 24], [600, 30], [340, 18], [380, 22]]) {
    const gy = groundTop(x) + 2;
    tint(G, x - s, gy - 2, x + s + 8, gy + 4, '#1d3a17', 0.4, (px, py) => ((px - x - 4) / (s * 0.75)) ** 2 + ((py - gy - 0.5) / 2.4) ** 2 <= 1);
  }
  // Trees: fall color on the plateau and slope, the pine by the library.
  TREES.filter(([x]) => x !== 340).forEach(([x, s], i) => tree(G, x, groundTop(x) + 2, s, i + 1));
  pine(G, 380, GROUND_Y + 4, 30);
  tree(G, 340, GROUND_Y + 3, 18, 8);
  // Lamp post.
  G.rect(470, GROUND_Y - 22, 1, 24, '#222');
  G.rect(468, GROUND_Y - 25, 5, 3, '#222');
  G.px(470, GROUND_Y - 24, '#ffe9a0');
  return G;
}

// ---------- the bear (6 frames, 24x24) ----------
const BR = { O: '#1c1009', D: '#3a2213', M: '#5e3a20', L: '#80522e', H: '#a06a3d', MU: '#d4ab7e', MUd: '#a8805a', R: '#c0262b', Rd: '#7a1414', E: '#0b0705' };
const POSES = {
  climb0: { fa: 3, ba: 10, fl: 21, bl: 17, bob: 0, tail: 0 },
  climb1: { fa: 6, ba: 7, fl: 19, bl: 19, bob: -1, tail: 1 },
  climb2: { fa: 10, ba: 3, fl: 17, bl: 21, bob: 0, tail: 2 },
  climb3: { fa: 7, ba: 6, fl: 19, bl: 19, bob: -1, tail: 1 },
  idle: { fa: 8, ba: 8, fl: 20, bl: 20, bob: 0, tail: 0 },
  blink: { fa: 8, ba: 8, fl: 20, bl: 20, bob: 0, tail: 0, blink: true },
  cheer: { fa: 6, ba: 8, fl: 20, bl: 20, bob: -1, tail: 2, cheer: true },
};

// Limb with its own dark outline, so it reads separately from the body.
function outlinedLimb(b, x0, y0, x1, y1, r, fill, hi) {
  b.limb(x0, y0, x1, y1, r + 1, BR.O);
  b.limb(x0, y0, x1, y1, r, fill);
  if (hi) b.limb(x0 - 0.4, y0 - 0.4, x1 - 0.4, y1 - 0.4, r * 0.4, hi);
}

// Side-on body hugging the tower (tower is on the left), head turned to the viewer.
function bearFrame(p) {
  const b = new Img(BEAR.w, BEAR.h);
  const o = p.bob;
  // far limbs (darker, behind the body)
  outlinedLimb(b, 11, 13 + o, 2.5, p.ba + o, 1.3, BR.D);
  outlinedLimb(b, 13, 20 + o, 3, p.bl, 1.4, BR.D);
  // body
  b.ellipse(14.5, 16 + o, 6, 6, BR.M);
  b.ellipse(13.8, 15.2 + o, 4.6, 4.6, BR.L);
  b.ellipse(12.8, 14 + o, 2, 2, BR.H);
  b.ellipse(20.5, 19 + o, 1.6, 1.6, BR.L); // tail
  // near leg
  outlinedLimb(b, 14, 20 + o, 4, p.fl, 1.7, BR.M, BR.L);
  b.px(2, p.fl, BR.MU);
  // scarf: Cornell red with white stripes, tail flutters
  const ty = [15, 13, 16][p.tail];
  b.limb(17, 12.5 + o, 21.5, ty + o, 0.9, BR.R);
  b.px(22, ty + o, '#f3eee6');
  b.rect(9, 11 + o, 11, 2, BR.R);
  b.rect(9, 12 + o, 11, 1, BR.Rd);
  b.px(12, 11 + o, '#f3eee6');
  b.px(16, 11 + o, '#f3eee6');
  // head, facing the viewer
  for (const ex of [10, 18]) {
    b.ellipse(ex, 2.5 + o, 2.2, 2.2, BR.M);
    b.px(ex, 2 + o, BR.MUd);
  }
  b.ellipse(14, 6.5 + o, 5.5, 4.8, BR.M);
  b.ellipse(13.4, 5.8 + o, 4.4, 3.6, BR.L);
  b.ellipse(12.6, 4.4 + o, 1.8, 1, BR.H);
  b.ellipse(14, 8.6 + o, 2.6, 1.9, BR.MU);
  b.rect(13, 7.5 + o, 2, 1, BR.E); // nose
  b.px(14, 9 + o, BR.MUd); // mouth
  for (const ex of [11, 17]) {
    if (p.blink) b.rect(ex - (ex === 11 ? 1 : 0), 6 + o, 2, 1, BR.D);
    else {
      b.rect(ex, 5 + o, 1, 2, BR.E);
      b.px(ex, 5 + o, '#3b3030');
    }
  }
  b.px(10, 8 + o, '#c9786a'); // cheeks
  b.px(18, 8 + o, '#c9786a');
  // near arm on top (raised high when cheering)
  if (p.cheer) outlinedLimb(b, 18, 13 + o, 22, 2, 1.5, BR.M, BR.L);
  else outlinedLimb(b, 10, 14 + o, 2.5, p.fa + o, 1.5, BR.M, BR.L);
  b.outline(BR.O);
  return b;
}

function bearSheet() {
  const sheet = new Img(BEAR.w * BEAR.frames.length, BEAR.h);
  BEAR.frames.forEach((f, i) => sheet.blit(bearFrame(POSES[f]), i * BEAR.w, 0));
  return sheet;
}

// ---------- clock hands (8 frames, minute hand sweeps) ----------
function clockHands() {
  const { size, frames } = CLOCK_HANDS;
  const sheet = new Img(size * frames, size);
  const c = (size - 1) / 2;
  for (let f = 0; f < frames; f++) {
    const ox = f * size;
    const hourA = (-60 / 360) * Math.PI * 2 + (f / frames) * (Math.PI / 6);
    const minA = (f / frames) * Math.PI * 2;
    for (let k = 0; k <= 5; k++) sheet.px(ox + c + Math.sin(hourA) * k + 0.5, c - Math.cos(hourA) * k + 0.5, INK);
    for (let k = 0; k <= 4; k++) sheet.px(ox + c + Math.sin(hourA) * k + 1, c - Math.cos(hourA) * k + 0.5, INK);
    for (let k = 0; k <= 8; k++) sheet.px(ox + c + Math.sin(minA) * k + 0.5, c - Math.cos(minA) * k + 0.5, INK);
    sheet.px(ox + c + 0.5, c + 0.5, GOLD.dark);
  }
  return sheet;
}

function note() {
  const n = new Img(9, 11);
  n.ellipse(3, 8.5, 2.6, 2, GOLD.base);
  n.rect(5, 1, 1, 8, GOLD.base);
  n.rect(5, 1, 3, 2, GOLD.base);
  n.px(2, 8, GOLD.hi);
  n.outline(INK);
  return n;
}

// Bird: 2-frame flap.
function birdSheet() {
  const sheet = new Img(BIRD.w * BIRD.frames, BIRD.h);
  const c = '#2b2b36';
  // wings up
  sheet.line(0, 1, 3, 3, c); sheet.line(4, 3, 4, 3, c); sheet.line(5, 3, 8, 1, c); sheet.px(4, 4, c);
  // wings down
  const o = BIRD.w;
  sheet.line(o + 0, 4, o + 3, 2, c); sheet.px(o + 4, 2, c); sheet.line(o + 5, 2, o + 8, 4, c); sheet.px(o + 4, 3, c);
  return sheet;
}

// ---------- students (5 frames of 10x18: back x2, front x2, sitting) ----------
const P = { w: 10, h: 18 };
const STUDENT_LOOKS = [
  { shirt: '#b31b1b', hair: '#2a1a10', skin: '#f1c9a5', pack: '#2b2b33' },
  { shirt: '#2d3e6e', hair: '#d9b46a', skin: '#f5d5b8', pack: '#7a4a2a' },
  { shirt: '#3e7d4a', hair: '#111111', skin: '#8d5a3b', pack: '#c9a227' },
  { shirt: '#e8e2d4', hair: '#6b4426', skin: '#c98e5f', pack: '#b31b1b' },
  { shirt: '#d9a933', hair: '#111111', skin: '#f1c9a5', pack: '#2d3e6e' },
  { shirt: '#7a7f8a', hair: '#3b2414', skin: '#8d5a3b', pack: '#3e7d4a' },
];
function student(look) {
  const sheet = new Img(P.w * 5, P.h);
  const pants = '#33384a', shoe = '#1a1410', shade = mix(look.shirt, '#000000', 0.25);
  const frame = (f) => {
    const o = f * P.w, im = new Img(P.w, P.h);
    const back = f < 2, sit = f === 4, step = f % 2;
    const top = sit ? 3 : 1;
    // head
    im.rect(3, top, 4, 2, look.hair);
    im.rect(3, top + 2, 4, 3, back ? look.hair : look.skin);
    if (!back) { im.px(4, top + 3, '#1a1410'); im.px(6, top + 3, '#1a1410'); im.rect(3, top + 2, 4, 1, look.hair); }
    // torso + arms
    im.rect(2, top + 5, 6, 5, look.shirt);
    im.rect(2, top + 5, 1, 4, shade); im.rect(7, top + 5, 1, 4, shade);
    im.px(2, top + 9, look.skin); im.px(7, top + 9, look.skin);
    if (back) { im.rect(3, top + 5, 4, 4, look.pack); im.rect(3, top + 5, 4, 1, mix(look.pack, '#ffffff', 0.2)); }
    if (sit) {
      im.rect(2, top + 10, 6, 2, pants);
      im.rect(1, top + 12, 3, 1, shoe); im.rect(6, top + 12, 3, 1, shoe);
    } else {
      // legs alternate for the walk cycle
      im.rect(3, 11, 2, step ? 4 : 5, pants); im.rect(5, 11, 2, step ? 5 : 4, pants);
      im.rect(3, step ? 15 : 16, 2, 1, shoe); im.rect(5, step ? 16 : 15, 2, 1, shoe);
    }
    im.outline('#1a1410');
    sheet.blit(im, o, 0);
  };
  [0, 1, 2, 3, 4].forEach(frame);
  return sheet;
}

// ---------- squirrel (2 frames of 9x7) ----------
function squirrel() {
  const sheet = new Img(18, 7);
  for (let f = 0; f < 2; f++) {
    const im = new Img(9, 7), fur = '#8a6a4a', dark = '#5a4430';
    im.ellipse(1.5, 2 + f * 0.5, 1.8, 2.2, dark); // bushy tail
    im.ellipse(4.5, 4.5, 2.6, 1.6, fur);
    im.ellipse(7, 3.5, 1.4, 1.3, fur);
    im.px(7, 3, '#111111');
    im.px(f ? 3 : 4, 6, dark); im.px(f ? 6 : 5, 6, dark);
    im.outline('#2a2018');
    sheet.blit(im, f * 9, 0);
  }
  return sheet;
}

// ---------- swaying grass: world-size, 2 frames side by side (lean left / lean right) ----------
function grassSway(seed) {
  const sheet = new Img(WORLD.w * 2, WORLD.h);
  const r = rng(seed);
  const tufts = [];
  for (let x = 2; x < WORLD.w; x += 5 + Math.floor(r() * 9)) {
    if (x > 352 && x < 490) continue; // keep the walkway and tower base clean
    tufts.push({ x, y: groundTop(x) + 1 + Math.floor(r() * 14), h: 3 + Math.floor(r() * 3), c: r() < 0.5 ? '#3f6e2a' : '#7fb85a' });
  }
  for (let f = 0; f < 2; f++)
    for (const t of tufts) {
      const lean = f ? 1 : -1;
      sheet.line(f * WORLD.w + t.x, t.y, f * WORLD.w + t.x + lean, t.y - t.h, t.c);
      sheet.line(f * WORLD.w + t.x + 1, t.y, f * WORLD.w + t.x + 1 + lean * 2, t.y - t.h + 1, '#5a9440');
    }
  return sheet;
}

const assets = {
  'squirrel.png': squirrel(),
  'grass-a.png': grassSway(41),
  'grass-b.png': grassSway(42),
  'bird.png': birdSheet(),
  'tower.png': tower(),
  'library.png': library(),
  'sky.png': sky(),
  'sky-sunset.png': skySunset(),
  'hills.png': hills(),
  'foreground.png': foreground(),
  'ground.png': ground(),
  'cloud-a.png': cloud(46, 16, 11),
  'cloud-b.png': cloud(30, 12, 12),
  'bear.png': bearSheet(),
  'clock-hands.png': clockHands(),
  'note.png': note(),
};
STUDENT_LOOKS.forEach((look, i) => (assets[`student-${i}.png`] = student(look)));
for (const [name, img] of Object.entries(assets)) img.save(OUT + name);

// Contact sheet at 4x so a human can eyeball every sprite in one image.
const big = new Img(260, 300);
const place = [['tower.png', 0, 0], ['bear.png', 50, 0], ['clock-hands.png', 50, 30], ['note.png', 50, 55], ['cloud-a.png', 70, 55]];
for (const [n, x, y] of place) big.blit(assets[n], x, y);
fs.mkdirSync(new URL('../art-preview/', import.meta.url).pathname, { recursive: true });
big.save(new URL('../art-preview/contact.png', import.meta.url).pathname);
console.log('sprites written:', Object.keys(assets).join(', '));
