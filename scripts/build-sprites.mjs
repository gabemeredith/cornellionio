// Authors every PNG in public/sprites/. Run: npm run sprites
// Art is drawn once here and saved as plain image files the game displays.
// Anyone can later open these PNGs in a pixel editor (Piskel, Aseprite) and redraw them.
import fs from 'node:fs';
import { Img, rng, mix, dither } from './art/raster.mjs';
import { WORLD, GROUND_Y, TOWER, LIBRARY, BEAR, CLOCK_HANDS } from '../src/scene/layout.js';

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

// ---------- McGraw Tower ----------
function tower() {
  const t = new Img(TOWER.w, TOWER.h);
  const { x0, x1, top, bottom } = TOWER.shaft;
  const cx = 22;

  // Spire: steep slate pyramid with shingle rows, lit left face, ridge line.
  const apex = 6, base = 54;
  for (let y = apex; y < base; y++) {
    const half = ((y - apex) / (base - apex)) * 16.5;
    for (let x = Math.floor(cx - half); x <= Math.ceil(cx + half) - 1; x++) {
      const row = Math.floor((base - y) / 3);
      const seam = (x + (row % 2) * 2) % 4 === 0;
      let c = x < cx ? SLATE.hi : SLATE.base;
      if (x < cx && dither(x, y, (cx - x) / 18)) c = SLATE.base;
      if (x >= cx && dither(x, y, (x - cx) / 14)) c = SLATE.dark;
      if (seam || (base - y) % 3 === 0) c = mix(c, SLATE.deep, 0.45);
      t.px(x, y, c);
    }
  }
  t.line(cx, apex, cx, base - 1, mix(SLATE.hi, '#ffffff', 0.2)); // ridge
  // Little gablet (lucarne) at the spire's foot, like the real tower.
  t.poly([[16, base], [28, base], [22, base - 12]], STONE.light);
  t.poly([[18, base], [26, base], [22, base - 8]], STONE.base);
  t.rect(21, base - 6, 2, 6, VOID);
  // Finial.
  t.rect(cx, 0, 1, apex, SLATE.deep);
  t.ellipse(cx + 0.5, 3, 1.5, 1.5, GOLD.dark);
  t.px(cx, 2, GOLD.hi);

  // Cornice with dentils.
  t.rect(5, 54, 34, 1, STONE.hi);
  t.rect(5, 55, 34, 2, STONE.light);
  for (let x = 5; x < 39; x++) t.px(x, 57, x % 2 ? STONE.dark : STONE.light);
  t.rect(5, 58, 34, 1, STONE.mid);
  t.rect(x0, 59, x1 - x0, 1, STONE.deep);

  // Belfry and clock stages + shaft share the stone texture.
  stone(t, x0, 60, x1, bottom, 3);

  // Belfry: three tall arched openings with bells inside.
  for (const ax of [13, 21, 29]) {
    t.ellipse(ax + 1.5, 67, 3.5, 3.5, STONE.hi); // voussoir ring
    t.rect(ax - 2, 67, 7, 16, STONE.light);
    t.ellipse(ax + 1.5, 67, 2.5, 2.5, VOID);
    t.rect(ax - 1, 67, 5, 15, VOID);
    t.rect(ax - 1, 67, 1, 15, '#3a302a');
    // bell
    t.poly([[ax, 76], [ax + 3, 76], [ax + 2.4, 71], [ax + 0.6, 71]], GOLD.base);
    t.px(ax + 1, 72, GOLD.hi);
    t.rect(ax, 76, 4, 1, GOLD.dark);
  }
  t.rect(x0, 82, x1 - x0, 1, STONE.hi); // sill
  t.rect(x0, 83, x1 - x0, 1, STONE.dark);

  // Clock face (hands are a separate animated sprite).
  const { cy, r } = TOWER.clock;
  t.ellipse(cx + 0.5, cy + 0.5, r + 1.5, r + 1.5, STONE.hi);
  t.ellipse(cx + 0.5, cy + 0.5, r + 0.5, r + 0.5, INK);
  t.ellipse(cx + 0.5, cy + 0.5, r - 0.5, r - 0.5, '#f6f1e2');
  t.ellipse(cx + 1.5, cy + 1.5, r - 2.5, r - 2.5, '#ece4cf'); // soft inner shade
  t.ellipse(cx + 0.5, cy + 0.5, r - 2.5, r - 2.5, '#f6f1e2');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rr = r - 1.6;
    t.px(cx + Math.sin(a) * rr + 0.5, cy - Math.cos(a) * rr + 0.5, INK);
    if (i % 3 === 0) t.px(cx + Math.sin(a) * (rr - 1) + 0.5, cy - Math.cos(a) * (rr - 1) + 0.5, INK);
  }

  // String course below the clock.
  t.rect(6, 110, 32, 1, STONE.hi);
  t.rect(6, 111, 32, 1, STONE.light);
  t.rect(x0, 112, x1 - x0, 1, STONE.deep);

  // Narrow slit windows up the shaft, plus the cluster near the base.
  for (let y = top + 10; y < bottom - 44; y += 24) {
    t.rect(cx - 1, y, 2, 8, VOID);
    t.rect(cx - 2, y + 8, 4, 1, STONE.hi);
  }
  for (const wx of [15, 21, 27]) {
    t.rect(wx, bottom - 30, 2, 9, VOID);
    t.rect(wx - 1, bottom - 21, 4, 1, STONE.hi);
  }

  // Plinth.
  t.rect(5, bottom, 34, 1, STONE.hi);
  stone(t, 5, bottom + 1, 39, TOWER.h, 9, { rowH: 4, blockW: 6, litL: 2, shadeR: 4 });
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
function sky() {
  const S = new Img(WORLD.w, WORLD.h);
  const stops = ['#2c5799', '#3a6ab0', '#4f84c6', '#6b9fd6', '#8fbce4', '#b8daf1'];
  const horizon = 225;
  for (let y = 0; y < WORLD.h; y++)
    for (let x = 0; x < WORLD.w; x++) {
      const f = Math.min(1, y / horizon) * (stops.length - 1);
      const i = Math.min(stops.length - 2, Math.floor(f));
      S.px(x, y, dither(x, y, f - i) ? stops[i + 1] : stops[i]);
    }
  // Far shore hills, hazy.
  for (let x = 0; x < WORLD.w; x++) {
    const top = Math.round(206 + 7 * Math.sin(x / 57) + 4 * Math.sin(x / 19 + 1));
    for (let y = top; y < 240; y++) S.px(x, y, y === top ? '#a9bccb' : dither(x, y, (y - top) / 30) ? '#6f8aa0' : '#869db1');
  }
  // Cayuga Lake.
  const r = rng(5);
  for (let y = 236; y < 252; y++) for (let x = 0; x < WORLD.w; x++) S.px(x, y, y < 238 ? '#7fa9cf' : '#4d7cad');
  for (let k = 0; k < 90; k++) S.rect(Math.floor(r() * WORLD.w), 239 + Math.floor(r() * 12), 2 + Math.floor(r() * 6), 1, '#9cc3e4');
  S.rect(0, 252, WORLD.w, WORLD.h - 252, '#5b8a45');
  return S;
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
function groundTop(x) {
  if (x < 470) return GROUND_Y;
  const t = (x - 470) / (WORLD.w - 470);
  return Math.round(GROUND_Y + (t * t * (3 - 2 * t)) * 54);
}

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
  // Trees: fall color on the plateau and slope, the pine by the library.
  for (const [x, s, seed] of [[40, 22, 1], [110, 28, 2], [180, 20, 3], [520, 24, 4], [600, 30, 5]])
    tree(G, x, groundTop(x) + 2, s, seed);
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
    b.rect(ex, 5 + o, 1, 2, BR.E);
    b.px(ex, 5 + o, '#3b3030');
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

const assets = {
  'tower.png': tower(),
  'library.png': library(),
  'sky.png': sky(),
  'ground.png': ground(),
  'cloud-a.png': cloud(46, 16, 11),
  'cloud-b.png': cloud(30, 12, 12),
  'bear.png': bearSheet(),
  'clock-hands.png': clockHands(),
  'note.png': note(),
};
for (const [name, img] of Object.entries(assets)) img.save(OUT + name);

// Contact sheet at 4x so a human can eyeball every sprite in one image.
const big = new Img(260, 300);
const place = [['tower.png', 0, 0], ['bear.png', 50, 0], ['clock-hands.png', 50, 30], ['note.png', 50, 55], ['cloud-a.png', 70, 55]];
for (const [n, x, y] of place) big.blit(assets[n], x, y);
fs.mkdirSync(new URL('../art-preview/', import.meta.url).pathname, { recursive: true });
big.save(new URL('../art-preview/contact.png', import.meta.url).pathname);
console.log('sprites written:', Object.keys(assets).join(', '));
