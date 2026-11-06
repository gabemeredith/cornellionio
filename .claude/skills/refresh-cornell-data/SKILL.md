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
| `research/answers.json` | Source of truth. Every prompt and its answers. |
| `research/tier-overrides.json` | Editorial tweaks on top: which answers keep "One in a Cornellian" (about 5% per prompt), and pins like "national chains are BEARLY". |
| `research/updates/BRIEF.md` | The shared brief every refresh agent follows. Read it. |
| `research/updates/<promptId>.json` | Where a refresh writes its new list. Never edit `answers.json` directly. |
| `scripts/merge-updates.mjs` | Validates updates, shows what changed, merges them. |
| `scripts/build-seed.mjs` | Regenerates `supabase/seed.sql` so the server scores with the same answers. |

Each answer: `{canonical, aliases, tier, status, kind?, note?, source}`.
- `status`: `open` / `closed` / `renamed` / `unsure`. **Closed stays in the list** (the game says
  "RIP X. It closed."). Defunct student groups are `closed`.
- `tier`: how many current students would think of it. FRESHMAN, SCHOOLER, GRIZZLY, TOUCHDOWN,
  CORNELLIAN (about 5% max), BEARLY for national chains and cheeky answers.
- `kind` rejections: `faculty_not_alum`, `not_alum`, `landmark` (statue, not a building).

## How to find current information (the part that matters)

1. **Start from the official, current list for the category**, in one or two fetches. Never start
   item by item. What actually worked (Nov 2026):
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
  `"2026-11 owner (local knowledge)"`) were confirmed in person by the owner or players. Never downgrade
  them to `unsure` just because no recent article turned up; only change them on real closure evidence.
  When the owner confirms something, add `verified` with the month and who confirmed it.
- **Announced future closures stay `open`** with a note like "Final day Nov 12, 2026. Flip to closed
  after." A student who types it today shouldn't get a RIP message. Search the notes for "Flip to
  closed" at the start of each refresh.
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
- **Nickname collisions.** Two answers must never share a name or alias. Matching ignores case,
  punctuation, accents, and a leading "the", so "Ithaca Beer Co." and "The Ithaca Beer Co" collide.
- **Tier inflation.** Research tends to over-rate obscure answers. Keep One in a Cornellian rare
  (about 5%). Chains such as Taco Bell are never rare: BEARLY.
- **The bundle grows** with every answer, since answers ship in the page until server-side scoring exists.
- **Don't fake a browser to get past bot checks.** If a site blocks automated requests, use another source.
- **An agent reporting "no changes" may just mean its sources were unreachable.** Check its notes for
  unreachable sources before trusting it, and do one targeted search yourself.

## Workflow

1. **Refresh.** For each prompt (or group of small prompts), run one agent (Sonnet is enough) with
   `research/updates/BRIEF.md` as its brief, owning specific prompt ids and writing
   `research/updates/<id>.json` plus a `<id>.md` change log. Run agents in parallel; each owns
   different files, so they can't overwrite each other.
2. **Review.** `node scripts/merge-updates.mjs` (dry run) validates tiers, statuses, sources,
   nickname collisions, and the One-in-a-Cornellian cap, and lists every addition, removal, and status
   change. Spot-check a few status changes by opening their sources.
3. **Merge.** `node scripts/merge-updates.mjs --write`. Then update `cornellian_keep` in
   `research/tier-overrides.json` so it names the answers that should stay One in a Cornellian.
4. **Test.** `npm test`. `tests/bank.test.js` and `tests/goal.test.js` check ids, tiers, collisions,
   rarity caps, and must-pass answers. Add a must-pass test for any answer a player reported.
5. **Ship.** `npm run seed`, load `supabase/seed.sql` into the live database (it upserts and prunes
   only removed answers), deploy (`vercel --prod`), then `scripts/launch-check.sh`.
6. **Spot-check live.** Play to the refreshed prompt on the live site: one new answer should score,
   and one closed answer should show the RIP message.
