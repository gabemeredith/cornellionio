# Architecture

```
index.html            screens: title / play / results (DOM, so mobile keyboards work)
src/main.js           wires UI, game, scene, auth
src/game/game.js      game loop: 7 prompts, 25s timer, running score
src/scoring/          PURE: normalize + fuzzy match, tiers, crowd blending (unit tested)
src/scene/            pixel-art canvas: McGraw Tower climb, bear sprite
src/auth/auth.js      Cornell login (Supabase magic link to @cornell.edu)
src/data/             dev-only sample day
supabase/migrations   Postgres schema + row-level security
supabase/functions    score-answer edge function (stub)
```

## Key decisions

- **Vanilla JS + Vite, no framework.** The game is a few screens and a canvas.
- **Canvas renders at 120x200 and scales up** with `image-rendering: pixelated` for crisp pixels.
  UI text and inputs are real HTML layered on top, so they're accessible and work with
  phone keyboards.
- **Answers never ship to the browser in production.** The sample day is bundled only for
  local dev. Real scoring runs in the edge function so nobody can read the answer list
  from devtools.
- **Login = magic link to NetID@cornell.edu.** Proves inbox ownership with no university
  approval needed. Real CUWebLogin (Shibboleth/SAML through Cornell IT) is a later upgrade.
- **Guest mode:** with no Supabase env vars set, the game runs fully offline with local scoring.
