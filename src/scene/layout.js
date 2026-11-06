// World coordinates in art pixels. Shared by the sprite build script and the React scene,
// so the art and the camera always agree on where things are.
export const WORLD = { w: 640, h: 360 };
export const GROUND_Y = 300; // top of the plateau the tower stands on

// McGraw Tower PNG and its placement in the world.
export const TOWER = {
  x: 398,
  y: 8,
  w: 44,
  h: 292,
  shaft: { x0: 7, x1: 37, top: 112, bottom: 284 }, // inside the PNG
  clock: { cx: 22, cy: 97, r: 10 }, // inside the PNG
  belfryTop: 60,
};

export const LIBRARY = { x: 226, y: 222, w: 176, h: 80 }; // Uris Library, left of the tower

export const BEAR = { w: 24, h: 24, frames: ['climb0', 'climb1', 'climb2', 'climb3', 'idle', 'cheer'] };

// Bear hugs the tower's right face. steps 0 = ground, 161 = beside the bells.
export const BEAR_X = TOWER.x + TOWER.shaft.x1 - 3;
export const BEAR_Y_BOTTOM = GROUND_Y - BEAR.h;
export const BEAR_Y_TOP = TOWER.y + TOWER.belfryTop + 2;

export const CLOCK_HANDS = { size: 21, frames: 8 };

// Phone view: crop to this many art pixels wide, centered on the tower.
export const PHONE_VIEW_W = 120;
