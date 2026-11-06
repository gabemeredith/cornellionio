// Pixel-art McGraw Tower climb. Renders at a low logical resolution and scales up
// by whole-number factors so pixels stay crisp on any phone or monitor.
import { BEAR, drawSprite } from './sprites.js';
import { TOWER_STEPS } from '../scoring/tiers.js';

const W = 120; // logical pixels wide
const H = 200; // logical pixels tall (visible window)
const GROUND = 40; // height of Libe Slope at the bottom of the world
const TOWER_H = 360; // logical height of the tower in world space
const WORLD_H = TOWER_H + GROUND + 60;
const TX = 40; // tower left edge
const TW = 40; // tower width

export function createTowerScene(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = W;
  canvas.height = H;

  let targetSteps = 0;
  let shownSteps = 0;
  let t = 0;
  let ringing = 0;

  const stepToWorldY = (s) => GROUND + (s / TOWER_STEPS) * (TOWER_H - 30);

  function draw() {
    t += 1;
    shownSteps += (targetSteps - shownSteps) * 0.06;
    const bearY = stepToWorldY(shownSteps);
    // Camera keeps the bear about 1/3 from the bottom; world y grows upward.
    const camY = Math.max(0, Math.min(WORLD_H - H, bearY - H / 3));
    const sy = (worldY) => H - (worldY - camY); // world -> screen y

    // Sky bands, darker as you climb.
    const bands = ['#9fd3f0', '#86c3e8', '#6eaedc', '#5a98cc', '#4a82b8'];
    for (let i = 0; i < H; i++) {
      const worldY = camY + (H - i);
      ctx.fillStyle = bands[Math.min(bands.length - 1, Math.floor((worldY / WORLD_H) * bands.length))];
      ctx.fillRect(0, i, W, 1);
    }

    // Cayuga Lake on the horizon + Libe Slope.
    ctx.fillStyle = '#3d6e9e';
    ctx.fillRect(0, sy(GROUND + 6), W, 6);
    ctx.fillStyle = '#4f8a3b';
    for (let x = 0; x < W; x++) {
      const h = GROUND - Math.floor(x * 0.15);
      ctx.fillRect(x, sy(h), 1, h + 2);
    }

    // Tower body with brick rows.
    const top = GROUND + TOWER_H;
    ctx.fillStyle = '#8c8577';
    ctx.fillRect(TX, sy(top), TW, TOWER_H);
    ctx.fillStyle = '#756f62';
    for (let y = GROUND; y < top; y += 6) {
      ctx.fillRect(TX, sy(y), TW, 1);
      const off = (y / 6) % 2 ? 0 : 5;
      for (let x = TX + off; x < TX + TW; x += 10) ctx.fillRect(x, sy(y + 6), 1, 6);
    }
    // Windows.
    ctx.fillStyle = '#2d2a26';
    for (let y = GROUND + 30; y < top - 60; y += 50) ctx.fillRect(TX + TW / 2 - 3, sy(y + 12), 6, 12);

    // Clock faces.
    const clockY = top - 40;
    ctx.fillStyle = '#efe8d0';
    ctx.fillRect(TX + 12, sy(clockY + 16), 16, 16);
    ctx.fillStyle = '#2d2a26';
    ctx.fillRect(TX + 19, sy(clockY + 12), 2, 5);
    ctx.fillRect(TX + 20, sy(clockY + 8), 4, 1);

    // Belfry + roof. Bells shake when ringing.
    const shake = ringing > 0 ? Math.round(Math.sin(t * 0.8)) : 0;
    ctx.fillStyle = '#5c574d';
    ctx.fillRect(TX - 2, sy(top + 2), TW + 4, 4);
    ctx.fillStyle = '#c9a227';
    ctx.fillRect(TX + 16 + shake, sy(top - 4), 8, 6);
    ctx.fillStyle = '#4a4740';
    for (let i = 0; i < 12; i++) ctx.fillRect(TX + i * 1.7, sy(top + 4 + i), TW - i * 3.4, 1);

    // Bear, hugging the tower's right side.
    const frame = Math.abs(targetSteps - shownSteps) > 0.3 ? Math.floor(t / 8) % 2 : 0;
    const bob = frame ? 1 : 0;
    drawSprite(ctx, BEAR[frame], TX + TW - 2, Math.round(sy(bearY + 10)) + bob);

    if (ringing > 0) ringing -= 1;
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);

  return {
    setSteps(steps) {
      targetSteps = Math.max(0, Math.min(TOWER_STEPS, steps));
      if (targetSteps >= TOWER_STEPS) ringing = 240;
    },
  };
}
