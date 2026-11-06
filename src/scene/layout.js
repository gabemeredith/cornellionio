// World coordinates in art pixels. Shared by the sprite build script and the React scene,
// so the art and the camera always agree on where things are.
export const WORLD = { w: 640, h: 360 };
export const GROUND_Y = 300; // top of the plateau the tower stands on

// McGraw Tower PNG and its placement in the world.
export const TOWER = {
  x: 398,
  y: 8,
  w: 56, // front face 30px + shaded side face 12px + trim
  h: 292,
  shaft: { x0: 7, x1: 37, top: 112, bottom: 284 }, // inside the PNG
  clock: { cx: 22, cy: 97, r: 10 }, // inside the PNG
  belfryTop: 60,
};

export const LIBRARY = { x: 226, y: 222, w: 176, h: 80 }; // Uris Library, left of the tower

export const BEAR = { w: 24, h: 24, frames: ['climb0', 'climb1', 'climb2', 'climb3', 'idle', 'blink', 'cheer'] };

// Bear hugs the tower's right face. steps 0 = ground, 161 = beside the bells.
export const BEAR_X = TOWER.x + TOWER.shaft.x1 + 12 - 3; // on the side face's back edge
export const BEAR_Y_BOTTOM = GROUND_Y - BEAR.h;
export const BEAR_Y_TOP = TOWER.y + TOWER.belfryTop + 2;

export const CLOCK_HANDS = { size: 21, frames: 8 };

// Phone view: crop to this many art pixels wide, centered on the tower.
export const PHONE_VIEW_W = 120;

export const BIRD = { w: 9, h: 6, frames: 2 };

// Parallax depth per layer: 0 = infinitely far, 1 = the tower's plane, >1 = closer than the tower.
export const DEPTH = { sky: 0.1, clouds: 0.25, hills: 0.45, world: 1, foreground: 1.6 };

// Height of the grass at x (plateau, then Libe Slope falls away to the right).
export function groundTop(x) {
  if (x < 470) return GROUND_Y;
  const t = (x - 470) / (WORLD.w - 470);
  return Math.round(GROUND_Y + t * t * (3 - 2 * t) * 54);
}

// Trees baked into ground.png: [x, size]. Leaves fall from these canopies.
export const TREES = [[40, 22], [110, 28], [180, 20], [520, 24], [600, 30], [340, 18]];
export const STUDENT = { w: 10, h: 18, looks: 6 };
// The path to the tower: half-width at the tower base and at the bottom of the world.
export const WALKWAY = { cx: 421, halfTop: 17, halfBottom: 63 };

export const SKY_EXTRA = 100;
