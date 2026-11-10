# Data refresh brief (shared by all refresh agents)

Goal: every answer list must reflect reality as of today. Players are current Cornell students;
dated or dead answers make the game feel stale, and missing real answers feel broken.

**Start with your prompt's own brief:** `npm run research -- brief <promptId>`. It tells you where
to look, which answers need a decision, and which ones are past their refresh window. Spend your
time there, not on re-checking answers that were confirmed recently.

If a code scan ran, `research/scan/<promptId>.json` lists what it found: `candidates` (new names in
the exact answer shape, with a placeholder tier and note you must replace), `missing` (our answers an
official roster no longer lists), `near` (probable spelling variants) and status conflicts. Names
that are not valid answers go in `research/scan-ignore.json` under the prompt id.

**Every added answer, status change and source change must cite a source published this year** (or,
only when adding an open answer, a live official Cornell page that lists it). A guard fetches each
source and reverts anything without that evidence.

Data: `research/prompts/<promptId>.json`, one file per prompt. Each answer is
`{canonical, aliases, tier, status, kind?, note?, source, checked?, verified?}`.
- status: open | closed | renamed | unsure. Closed things stay in the list with status "closed" and a
  short note with the year (the game tells players "RIP X. It closed."). Defunct student groups = closed.
- tier = how many current students would think of it: FRESHMAN (most), SCHOOLER, GRIZZLY, TOUCHDOWN,
  CORNELLIAN (very niche, keep to about 5% of a list). National chains are BEARLY.
- aliases: what students actually type (short names, nicknames, acronyms). Never give two answers the
  same alias (matching ignores case, punctuation, accents, and a leading "the").
- source: one URL, preferably dated this year or last, that supports the CURRENT status.
- checked: the date (YYYY-MM-DD) someone last confirmed this one answer. Set it on answers you confirm.
- verified: a person confirmed it in person (for example "2026-11-06 owner (local knowledge)").
  Never downgrade these to unsure for lack of articles. Only change them on real closure evidence.

Method (fast, no rate-limit traps):
1. Start from the sources in your brief (one or two fetches each), not item-by-item lookups.
2. Recency evidence beats old lists: dated pages from this year (Cornell Daily Sun, 14850 Dining,
   Ithaca.com, FingerLakes1, Tompkins Weekly, official Cornell pages, the group's or business's own
   site). Search results that show "Permanently closed" or a post from this year count.
3. Do web searches in batches by theme ("Ithaca restaurant closed 2026", "Cornell a cappella 2026"),
   not one per item. Only look up individual items whose status is genuinely unclear.
4. Do NOT scrape Google Maps (against Google's terms). OpenStreetMap Overpass and official pages are fine.
5. If you cannot confirm something is still active, set status "unsure" with a note. Never invent entries.
6. Save as you go: edit the prompt file after each batch, so stopping never loses work.

Output:
- Edit `research/prompts/<promptId>.json` in place. Only touch the prompt ids you own.
- If you reviewed the whole list, set the prompt's top-level `"checked"` to today. If you only
  confirmed some answers, set `checked` on those answers (or run
  `npm run research -- confirm <id> "Name" "Name"`).
- If you learned a better place to look, add it to the prompt's `where_to_look`.
- Run `npm run research -- check` and fix everything it reports.
- Append a dated section to `research/log/<promptId>.md`: counts (open/closed/unsure), what you
  added, what changed status and why (with source), and what you could not verify, including any
  source that was unreachable.

Do not edit other prompts, `tier-overrides.json`, or `schedule.json`. Do not commit, deploy, or
touch the database. Never use em dashes in anything you write.
