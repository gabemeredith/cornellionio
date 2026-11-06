// Tiny pixel sprites as character maps. One char = one pixel. '.' = transparent.
export const PALETTE = {
  b: '#5a3a22', // bear fur
  d: '#3b2414', // bear outline / dark fur
  m: '#c89a6a', // muzzle
  k: '#111111', // eye / nose
  r: '#b31b1b', // Cornell red (scarf)
};

// 10x10 bear, two walk frames.
export const BEAR = [
  [
    '.dd....dd.',
    '.db....bd.',
    '.dbbbbbbd.',
    'dbkbbbbkbd',
    'dbbbmmbbbd',
    'dbbmkkmbbd',
    '.rrrrrrrr.',
    '.dbbbbbbd.',
    '.db.dd.bd.',
    '.dd....dd.',
  ],
  [
    '.dd....dd.',
    '.db....bd.',
    '.dbbbbbbd.',
    'dbkbbbbkbd',
    'dbbbmmbbbd',
    'dbbmkkmbbd',
    '.rrrrrrrr.',
    '.dbbbbbbd.',
    '..dbddbd..',
    '..dd..dd..',
  ],
];

export function drawSprite(ctx, rows, x, y, palette = PALETTE) {
  for (let j = 0; j < rows.length; j++) {
    const row = rows[j];
    for (let i = 0; i < row.length; i++) {
      const c = palette[row[i]];
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(x + i, y + j, 1, 1);
    }
  }
}
