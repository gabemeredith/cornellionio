# Architecture

```
index.html               loads React + the pixel font
src/App.jsx              screens: Title, Play (answer / suspense / reveal), Results
src/game/reducer.js      PURE game state machine (unit tested)
src/game/useGame.js      connects the reducer to real time (25s countdown, suspense, reveal)
src/scoring/             PURE: normalize + fuzzy match, tiers, crowd blending (unit tested)
src/scene/Scene.jsx      the pixel world: stacked PNG layers, camera, bear, clock hands
src/scene/layout.js      world coordinates shared by the art script AND the scene
src/auth/auth.js         Cornell login (Supabase magic link to @cornell.edu)
src/data/                dev-only sample day
scripts/build-sprites.mjs  draws every PNG in public/sprites/ (npm run sprites)
public/sprites/          the actual art the game shows
supabase/                Postgres schema + score-answer edge function (stub)
```

## Art: plain 2D web assets (the Krillion approach)

Krillion is a Next.js (React) site whose sprites are ordinary PNG files shown as images,
with no game engine. We do the same:

- Every sprite is a PNG in `public/sprites/`. The game only *displays* them as `<img>` or
  CSS backgrounds, scaled up with `image-rendering: pixelated` so pixels stay crisp.
- Animation is CSS: the bear's climb cycle and the clock hands are sprite sheets stepped
  with `steps()`. Movement is a CSS transition.
- The PNGs are authored once by `scripts/build-sprites.mjs`. To hand-edit art, open a
  PNG in Piskel/Aseprite, save it, and stop regenerating that file in the script.

| Sprite | Size (art px) | Notes |
|---|---|---|
| tower.png | 44x292 | McGraw Tower: slate spire, 3-bell belfry, clock face, slit windows |
| library.png | 176x80 | Uris Library with its 3-window gable |
| sky.png / ground.png | 640x360 | sky, Cayuga Lake, Libe Slope, walkway, fall trees |
| bear.png | 6 frames of 24x24 | climb x4, idle, cheer |
| clock-hands.png | 8 frames of 21x21 | spins fast during suspense |

## Camera

- **Desktop / landscape tablet:** the whole world covers the screen, anchored to the
  bottom-right so the tower and slope are always visible.
- **Phone:** cropped to about 120 art px around the tower, scaled by a whole number. The
  title screen shows the clock and spire. During play the camera follows the bear.

## Game timing

answer (25s) -> **suspense 2.2s** (clock hands spin, guess pulses) -> **reveal 2s**
(tier stamps in, points count up, bear climbs) -> next prompt. Timings live in
`src/game/reducer.js`.

## Other decisions

- **Answers never ship to the browser in production.** The sample day is bundled only for
  local dev. Real scoring will run in the edge function.
- **Login = magic link to NetID@cornell.edu.** Real CUWebLogin (Shibboleth/SAML) later.
- **Guest mode:** with no Supabase env vars set, the game runs fully offline.
