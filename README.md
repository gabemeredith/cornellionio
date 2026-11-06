# Cornellion

A daily Cornell trivia game inspired by Krillion. You get 7 prompts like "Name a Cornell
library." Obvious answers score a little. Niche answers score a lot. Your points move a
pixel-art bear up the 161 steps of McGraw Tower. A perfect day rings the chimes.

_Fan-made game. Not affiliated with Cornell University._

## Run it

```sh
npm install
npm run dev      # http://localhost:5173 (also on your LAN, so you can test on a phone)
npm test         # scoring + game-flow tests
npm run sprites  # redraw the PNG art in public/sprites
```

No setup needed to play locally. It runs in guest mode with a bundled sample day.
To turn on Cornell sign-in and the leaderboard, follow [docs/SETUP-SUPABASE.md](docs/SETUP-SUPABASE.md).

## Docs

- [How scoring works](docs/SCORING.md), including how Krillion does it
- [Architecture](docs/ARCHITECTURE.md)
- [Launch checklist: funnel and error queries](docs/LAUNCH.md)
