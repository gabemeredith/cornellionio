# How scoring works

## What Krillion does (researched Nov 2026)

- **7 prompts a day**, same for everyone, one scored attempt. 25 seconds per prompt.
- Each prompt is an open category ("name a farm animal"). You type one answer.
- Your answer is matched against a **curated list of accepted answers**, with aliases and
  forgiving spelling. Not on the list = 0 points.
- Every accepted answer sits in a **rarity tier** with fixed points:
  10 / 15 / 30 / 60 / 85 / 100. Max 700 a day. (The 15 tier is for cheeky answers they chose to allow.)
- Rarity is **mostly editorial, not live crowd voting.** Lists come from dictionaries and
  reference datasets. Rarity comes from word-frequency data, LLM help, and human judgment.
  The top tier is partly picked for fun.

Sources: aiidelist.com Krillion guide, thewordfinder.com daily answer pages.

## What Cornellion does differently

Krillion can lean on word-frequency data because "farm animal" is general knowledge. For
Cornell trivia there is no frequency dataset, so we **blend editor and crowd**:

1. **Seed:** an editor writes the accepted answers and gives each one a starting tier.
2. **Crowd takeover:** once a prompt has 200+ plays, tier = share of players who gave that answer
   (more than 20% is Freshman, 5 to 20% Schooler, 1 to 5% Grizzly, 0.2 to 1% Touchdown, under 0.2% One in a Cornellian).
3. **Bearly Counts** answers (jokes like "Andy Bernard") always stay editorial.
4. **Unmatched guesses feed back:** `unmatched_guesses` view lists what people typed that
   wasn't accepted, so the editor can add missing valid answers.

Code: `src/scoring/` (pure functions, unit tested in `tests/scoring.test.js`).

## Tiers

| id | Shown as | Points |
|---|---|---|
| FRESHMAN | Freshman | 10 |
| BEARLY | Bearly Counts | 15 |
| SCHOOLER | Schooler | 30 |
| GRIZZLY | Grizzly | 60 |
| TOUCHDOWN | Touchdown | 85 |
| CORNELLIAN | One in a Cornellian | 100 |

## Open question: where do questions come from?

This is the hardest part and is not solved yet. Candidate sources:
Cornell directories (libraries, dining, buildings, majors, courses via the Class Roster API),
Wikipedia lists (alumni, traditions), student orgs (CampusGroups), and crowdsourced
submissions from players.
