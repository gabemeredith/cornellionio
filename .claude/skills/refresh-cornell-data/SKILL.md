---
name: refresh-cornell-data
description: Refresh Cornellion's answer lists so they match the real Cornell and Ithaca of today (open restaurants, active a cappella groups, current dining halls, libraries, residence halls, alumni). Use when answers feel dated, players report a real answer not counting or a closed place still counting, before a new semester, or when adding a new prompt.
---

# Refresh Cornell data

Cornellion only works if its answers match what current students know. Places close, groups go
inactive, halls get renamed. This skill is the playbook for finding *current* information quickly
and getting it safely into the game.

## The files

| File | What it is |
|---|---|
| `research/prompts/<id>.json` | Source of truth, one file per prompt: question text, `refresh_every_days`, `checked` (last full review), `where_to_look`, notes, answers. Edit these directly. |
| `research/INDEX.md` | Generated table of every prompt: counts, last checked, due date, next play dates. |
| `research/log/<id>.md` | Dated change log per prompt (what changed, sources, what could not be verified). |
| `research/tier-overrides.json` | Editorial tweaks on top: which answers keep "One in a Cornellian" (about 5% per prompt), and pins like "national chains are BEARLY". |
| `research/BRIEF.md` | The shared brief every refresh agent follows. |
| `scripts/research.mjs` | The research desk (`npm run research -- <command>`): `due`, `scan`, `guard`, `brief`, `find`, `confirm`, `check`, `index`. |
| `scripts/scan/` | Code scrapers (no LLM): `config.mjs` says which prompt reads which source and the health thresholds; `guard.mjs` is the 2026 evidence guard; `agent.mjs` is the LLM fallback. |
| `research/scan-ignore.json` | Names a scan keeps finding that someone decided are not answers. Add to it so each decision is made once. |
| `scripts/build-seed.mjs` | Regenerates `supabase/seed.sql` so the server scores with the same answers. |

Each answer: `{canonical, aliases, tier, status, kind?, note?, source, checked?, verified?}`.
- `checked`: date this one answer was last confirmed, when newer than the prompt's `checked`.
- `verified`: confirmed in person, like `"2026-11-06 owner (local knowledge)"`.
- `status`: `open` / `closed` / `renamed` / `unsure`. **Closed stays in the list** (the game says
  "RIP X. It closed."). Defunct student groups are `closed`.
- `tier`: how many current students would think of it. FRESHMAN, SCHOOLER, GRIZZLY, TOUCHDOWN,
  CORNELLIAN (about 5% max), BEARLY for national chains and cheeky answers.
- `kind` rejections: `faculty_not_alum`, `not_alum`, `landmark` (statue, not a building).

## How to find current information (the part that matters)

1. **Start from the official, current list for the category**, in one or two fetches. Never start
   item by item. Each prompt's `where_to_look` holds its starting sources (the brief prints them);
   add to it whenever you find a better one. What actually worked (Nov 2026):
   - **Dining:** the `scl.cornell.edu` dining room, cafe, and convenience store pages. (The old
     `now.dining.cornell.edu` JSON feed now returns a web page, not data.)
   - **Libraries:** `library.cornell.edu/libraries` (about 20 units).
   - **Residence halls:** the `scl.cornell.edu` first-year and upper-level housing pages for the
     coming year, plus Cornell Daily Sun housing news (construction can pull a hall for a year).
   - **A cappella / student groups:** each group's own site (chordials.com, cornellabsolute.com,
     cornellclassnotes.com, menoflastcall.com, hangovers.com, cuchorus.com/after-eight), Varsity Vocals
     competitor pages, and Sun concert reviews. singatcornell.com only covers the Glee Club and Chorus
     groups, and CampusGroups is not searchable from outside. Expect about 15 active groups.
   - **Restaurants:** OpenStreetMap via the Overpass API (bounding box roughly
     42.40,-76.56,42.48,-76.45; send a `User-Agent` header or it returns 406) for the full list, then
     **14850.com** (its dining calendar and "new downtown Ithaca restaurants" roundups are the best
     source for openings and closing dates), Sun restaurant reviews, and Yelp "closed" signals.
   - **Gorges and trails:** the NY State Parks Finger Lakes page and ithacatrails.org alerts. A trail
     closure is a note, not a status: the place still exists.
   - **Alumni:** Wikipedia "List of Cornell University alumni" plus its sub-lists via the MediaWiki API
     (`action=parse&prop=wikitext`): every name in about 3 requests. Entries look like
     `* [[Name]] (degree) – what they did`.
2. **Recency beats completeness.** A dated 2025-2026 source outranks any old list: Cornell Daily
   Sun, 14850 Dining, Ithaca.com, FingerLakes1, Tompkins Weekly, official Cornell pages. Search
   snippets that say "Permanently closed", or a post from this year, count as evidence.
3. **Search in batches by theme**, not per item: "Collegetown new restaurant 2026", "Ithaca
   restaurant closing 2026", "Cornell a cappella auditions 2026". Look up single items only when
   their status is genuinely unclear.
4. **Can't confirm it? Mark it `unsure` with a note.** Never invent entries. Give every entry a
   `source`, ideally a dated one.

### Rules for edge cases
- **Local confirmation outranks search silence.** Entries with a `verified` field (for example
  `"2026-11-06 owner (local knowledge)"`) were confirmed in person by the owner or players. Never downgrade
  them to `unsure` just because no recent article turned up; only change them on real closure evidence.
  When the owner says something is open, record it in one command:
  `npm run research -- confirm food "Moosewood" --owner --status open`.
- **Announced future closures stay `open`** with a note like "Final day Nov 12, 2026. Flip to closed
  after." A student who types it today shouldn't get a RIP message. Keep that exact wording ("Flip to"
  plus a "Mon D, YYYY" date): `npm run research` reads it and puts the prompt at the top of the queue
  once the date passes.
- **A place that moved stays open** with its new address in the note (Thompson & Bleecker moved, it
  did not close). Check whether "replaced by" claims refer to the same business moving.
- **A brand that lives on elsewhere:** if the original is gone (Hot Truck the truck), mark it closed and
  say where it lives on in the note.

### Traps we already hit
- **Don't scrape Google Maps.** It breaks Google's terms and gets blocked. Use OpenStreetMap,
  official pages, or the paid Google Places API with a key.
- **Avoid one-request-per-item APIs** (for example Wikipedia pageviews per person). Hundreds of calls
  hit rate limits and turn a 3-minute job into 20+ minutes.
- **Save as you go.** An agent that writes only at the end loses everything if stopped.
- **Never write a full replacement list from an old snapshot.** The old `research/updates/*.json`
  flow did this and silently wiped the owner's Nov 6 confirmations a day later. Edit the prompt file
  in place so other people's changes survive.
- **Nickname collisions.** Two answers must never share a name or alias. Matching ignores case,
  punctuation, accents, and a leading "the", so "Ithaca Beer Co." and "The Ithaca Beer Co" collide.
- **Tier inflation.** Research tends to over-rate obscure answers. Keep One in a Cornellian rare
  (about 5%). Chains such as Taco Bell are never rare: BEARLY.
- **The bundle grows** with every answer, since answers ship in the page until server-side scoring exists.
- **Don't fake a browser to get past bot checks.** If a site blocks automated requests, use another source.
- **An agent reporting "no changes" may just mean its sources were unreachable.** Check its notes for
  unreachable sources before trusting it, and do one targeted search yourself.

## Workflow

**Code first, LLM second.** `npm run scan` checks 22 of the 34 prompts against official Cornell
pages, Wikipedia and OpenStreetMap with plain code. It never changes a status or adds an answer by
itself; `--apply` only records which answers it saw (`checked` dates). Everything code cannot
settle goes to an LLM agent, loudly:

- **Scraper failed** (site down, page redesigned, too few names, too few matches): a `!!!` banner
  and exit code 2. Never treat a failed scan as "nothing changed". The health checks exist because
  a broken scraper once matched Ithaca, Michigan.
- **No scraper** (quad buildings, gorges, books, ...) and the prompt is due: same banner.
- **Findings that need judgment** (new names, answers missing from a roster, spelling variants,
  status conflicts): listed in `research/scan/<id>.json` and `research/scan/AGENT-QUEUE.md`.

`npm run scan -- --agent` hands every queued prompt to a headless Claude agent (Sonnet, allowed to
edit only that prompt's file, its log and the ignore list), then runs the **2026 guard**: every
added answer, status change and source change must cite a source published in 2026 (or, only for
adding an open answer, a live official Cornell page listing it), and that page must name the
answer. The guard fetches each source and reverts anything that fails. It also runs on its own:
`npm run research -- guard` checks everything changed since the last commit (`--revert` to undo).

Known limits of the scrapers: OpenStreetMap keeps closed restaurants for months, so food, groceries,
hotels and arts venues never confirm anything by code, they only suggest new names. Official
facility pages list buildings still under construction (Meinig Fieldhouse), which is why a status
change always needs a dated source.

0. **See what is due.** `npm run research` prints the queue, most urgent first: announced closings
   whose date passed, then overdue lists that play soon, then overdue lists, then lists playing in
   the next 14 days that still have `unsure` answers. It also rewrites `research/INDEX.md`. Only
   refresh what is on the queue unless the user asked for something specific (a player report, a new
   prompt). `--today 2027-01-15` previews a future date. To answer "is X in the game?" use
   `npm run research -- find "X"`.
1. **Scan.** `npm run scan -- --apply`, then read the summary. Then `npm run scan -- --agent` for
   whatever it queued (or work the queue by hand with `brief`).
   **Manual refresh** (a player report, a new prompt): run one agent (Sonnet is enough). Its prompt: "Read
   research/BRIEF.md, then run `npm run research -- brief <id>` and work through it. You own
   research/prompts/<id>.json and research/log/<id>.md only." Run agents in parallel; each owns
   different files, so they can't overwrite each other.
2. **Review.** `npm run research -- guard` (2026 evidence for every change since the last commit),
   then `npm run research -- check` validates tiers, statuses, sources, field names, dates,
   nickname collisions, and the One-in-a-Cornellian cap. `git diff research/prompts/` is the change
   list. Spot-check a few status changes by opening their sources, and read each log's "could not
   verify" section (no changes can just mean the sources were unreachable).
3. **Overrides.** Update `cornellian_keep` in `research/tier-overrides.json` if the rare answers
   changed.
4. **Test.** `npm test`. `tests/bank.test.js`, `tests/goal.test.js` and `tests/research.test.js` check
   ids, tiers, collisions, rarity caps, file validity, and must-pass answers. Add a must-pass test for
   any answer a player reported.
5. **Ship.** `npm run seed` (validates, writes `supabase/seed.sql`, refreshes INDEX.md), load
   `supabase/seed.sql` into the live database (it upserts and prunes only removed answers), deploy
   (`vercel --prod`), then `scripts/launch-check.sh`.
6. **Spot-check live.** Play to the refreshed prompt on the live site: one new answer should score,
   and one closed answer should show the RIP message.

## Adding a prompt

Create `research/prompts/<id>.json` with `id`, `text`, `refresh_every_days` (60 for restaurants,
90 to 180 for campus services and student groups, 365 for buildings and people, 730+ for geography),
`checked`, `where_to_look`, and `answers`. `npm run research -- check` tells you what is missing.
