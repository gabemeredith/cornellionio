# Data refresh brief (shared by all refresh agents)

Goal: every answer list must reflect reality as of NOVEMBER 2026. Players are current Cornell
students; dated or dead answers make the game feel stale.

Data: research/answers.json. Each prompt has answers: {canonical, aliases, tier, status, kind?, note?, source}.
- status: open | closed | renamed | unsure. Closed things stay in the list with status "closed" and a
  short note with the year (the game tells players "RIP X. It closed."). Defunct student groups = closed.
- tier = how many current students would think of it: FRESHMAN (most), SCHOOLER, GRIZZLY, TOUCHDOWN,
  CORNELLIAN (very niche, keep to about 5% of a list). National chains are BEARLY.
- aliases: what students actually type (short names, nicknames, acronyms). Never give two answers the
  same alias (matching ignores case, punctuation, accents, and a leading "the").
- source: one URL, preferably dated 2025 or 2026, that supports the CURRENT status.

Method (fast, no rate-limit traps):
1. Start from the official/current list for the category (one or two fetches), not item-by-item lookups.
2. Recency evidence beats old lists: 2025-2026 dated pages (Cornell Daily Sun, 14850 Dining,
   Ithaca.com, FingerLakes1, Tompkins Weekly, official Cornell pages, CampusGroups, the group's or
   business's own site/Instagram). Search results that show "Permanently closed" or a 2026 post count.
3. Do web searches in batches by theme ("Ithaca restaurant closed 2026", "Cornell a cappella 2026"),
   not one per item. Only look up individual items whose status is genuinely unclear.
4. Do NOT scrape Google Maps (against Google's terms). OpenStreetMap Overpass and official pages are fine.
5. If you cannot confirm something is still active, set status "unsure" with a note. Never invent entries.
6. SAVE AS YOU GO: write your output file after finishing each prompt, so stopping never loses work.

Output: write research/updates/<promptId>.json containing ONLY {"id": "<promptId>", "answers": [ ...full
replacement list... ], "notes": "..."} and research/updates/<promptId>.md with: counts (open/closed/unsure),
what you added, what changed status and why (with source), and what you could not verify.
Do NOT edit research/answers.json or any other file. Do not commit, deploy, or touch the database.
Never use em dashes in anything you write.
