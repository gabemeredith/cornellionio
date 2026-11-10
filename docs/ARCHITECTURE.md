# Architecture

```
index.html               loads React + the pixel font
src/App.jsx              screens: Title, Play (answer / suspense / reveal), Results
src/game/reducer.js      PURE game state machine (unit tested)
src/game/useGame.js      connects the reducer to real time (25s countdown, suspense, reveal)
src/scoring/             PURE: normalize + fuzzy match, tiers, crowd blending (unit tested)
src/scene/Scene.jsx      the pixel world: stacked PNG layers, camera, bear, clock hands
src/scene/layout.js      world coordinates shared by the art script AND the scene
src/scene/camera.js      camera math (shared by Scene and App, which places the panel by the tower)
src/auth/auth.js         Cornell login (Supabase magic link to @cornell.edu)
src/data/                the answer bank (bundles research/prompts/*.json) and the daily schedule
research/prompts/        one JSON file per prompt: answers plus freshness (see research/README.md)
scripts/research.mjs     the research desk: due queue, scan, 2026 guard, agent briefs, search, confirm, validation
scripts/scan/            code scrapers (official pages, Wikipedia, OpenStreetMap), the 2026 guard, the LLM fallback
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
| tower.png | 56x292 | McGraw Tower in three-quarter view: front + side face, spire, bells, clocks |
| hills.png / foreground.png | world size | far and near parallax layers |
| bird.png | 2 frames of 9x6 | ambient flapping birds |
| library.png | 176x80 | Uris Library with its 3-window gable |
| sky.png / ground.png | 640x460 / 640x360 | sky; Libe Slope, walkway, trees, cast shadows |
| bear.png | 7 frames of 24x24 | climb x4, idle, blink, cheer |
| clock-hands.png | 8 frames of 21x21 | spins fast during suspense |

## Camera

- **Desktop / landscape tablet:** the world covers the screen, slid sideways so the question
  panel plus the tower sit as one centered group (the panel is placed just left of the tower).
- **Phone:** cropped to about 120 art px around the tower, scaled by a whole number. The
  title screen shows the clock and spire. During play the camera follows the bear.

## Game flow

answer (25s, guess as many times as you like) -> **check beat 0.4s** on every guess ->
- wrong: the panel slams, the guess becomes a crossed-out tag, the timer keeps running
- right: **suspense 1.7 to 2.6s** (random, tier names roll like a slot machine) -> **reveal 2.3s**
- timer hits 0: "Time's up" plus a niche answer you could have given

Pure logic and timings: `src/game/reducer.js`. Real-time wiring: `src/game/useGame.js`.

## Making it feel alive

- **Every input gets a reaction:** keystroke blips plus a bear hop, a slam and flinch on a miss,
  a nudge on a repeat, and a heartbeat in the last 3 seconds.
- **Sound** is synthesized with Web Audio (`src/audio/sfx.js`), so there are no audio files. Rarer tiers
  ring more chime bells. There's a mute button, and the setting is saved per device.
- **Randomness:** suspense length, reaction lines (`src/game/copy.js`), leaves, birds.
- **Ground life:** students walk the path to the tower (shrinking with distance), people sit
  on Libe Slope, a frisbee game on the lawn, a squirrel, swaying grass, and leaves that fall from
  their own tree's canopy onto its grass.

## Layer order (back to front)

sky, clouds and birds, hills and lake, Uris Library, McGraw Tower, clock hands, ground and trees,
leaves, grass, people and squirrel, walkers, bear, notes, near grass, floating text. Everything is
`position: absolute` with no z-index, so DOM order in `Scene.jsx` IS the paint order.

## Pseudo-3D

- **Parallax:** sky, clouds, hills, the tower plane, and the foreground sit at different depths
  (`DEPTH` in layout.js). They slide by different amounts with the mouse, phone tilt (where allowed),
  a slow idle sway, and the vertical camera on phones.
- **Three-quarter tower:** a lit front face plus a sheared, shaded side face with a squashed
  clock, and a two-faced spire.
- **Cast shadows** on the grass, a drop shadow behind the bear, and extruded UI slabs
  that tip in 3D when they slam.

## Other decisions

- **Answers never ship to the browser in production.** The sample day is bundled only for
  local dev. Real scoring will run in the edge function.
- **Login = magic link to NetID@cornell.edu.** Real CUWebLogin (Shibboleth/SAML) later.
- **Guest mode:** with no Supabase env vars set, the game runs fully offline.
