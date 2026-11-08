# Cornellion answer research (Nov 2026)

The data is in `answers.json`. Each answer has canonical, aliases, tier, status, an optional note, and source. Dining answers also have `kind` (`dining_room` or `cafe`). Alumni answers have `kind` (`alum`, `faculty_not_alum`, `not_alum`, `fictional`) and no status.

## Counts

| id | answers | breakdown |
|---|---|---|
| libraries | 22 | 18 open, 2 renamed, 1 closed, 1 unsure |
| dining | 35 | 11 dining rooms (10 open, RPCC closed) + 24 cafes (Ivy Room closed, Green Dragon and Carol's unsure) |
| gorges | 25 | all open (Plantations renamed Botanic Gardens) |
| artsquad | 22 | 17 buildings (incl. 3 adjacent, lenient) + 5 landmarks; Boardman demolished |
| alumni | 62 | 48 alumni, 1 fictional, 13 reject (11 faculty/founders, 2 Ithaca College) |
| acappella | 17 | 15 active, 2 defunct |
| food | 71 | 58 open, 4 unsure, 9 closed |
| replacement: reshalls | 46 | all on official 2025-26 housing pages |

## Closed, renamed, or corrected

- **Libraries:** The Engineering Library is NOT closed. Its stacks moved out in 2011, but CUL still lists it as a 24-hour space. The Physical Sciences Library closed as a staffed library in 2009, but CUL still lists "Clark Physical Sciences Library" as a 24/7 study space. Fine Arts is now **Mui Ho Fine Arts Library** in Rand Hall. Music is now **Cox Library of Music and Dance**. Entomology closed (merged into Mann).
- **Dining:** **RPCC (Robert Purcell Marketplace Eatery) closed for good in 2022**, and Morrison replaced it. **104West! and Risley are both still open**. Risley is the gluten-free and nut-free room. The Ivy Room merged into Okenshields in 2021. Libe Café is now "Amit Bhatia Libe Café".
- **A cappella:** **Cayuga's Waiters is defunct** (disbanded after hazing in 2017). The Sherwoods stopped taking students in 1973. Groups our list was missing: Touchtones, Hearsay, Class Notes, Absolute, Tarana, Chai Notes, REAL, Baraka Kwa Wimbo.
- **Food:** Ithaca Beer Co.'s Collegetown taproom closed in March 2024 (Big Red Food Court took the space in Feb 2025). Rulloff's closed in 2020. Waffle Frolic closed in 2022. The Nines closed in 2018. Aladdin's closed in 2019. Red's Place closed in Dec 2025.
- **Arts Quad:** Rand Hall does not front the quad. It sits behind Sibley, so it is accepted only on lenient rules.
- **Alumni reject list:** Carl Sagan, Nabokov, Feynman, Hans Bethe, Roald Hoffmann, Ezra Cornell, A.D. White and others were faculty or founders, not alumni. Bob Iger and David Boreanaz went to Ithaca College.

## Nov 8 2026 audit (flavors, presidents, streets, landmarks, athletes, museums, rivals)

- **Flavors:** all 23 current flavors match the official Cornell Dairy page. Barton Ripple (a 2023 one-off) and Sweet CORNell (2015) are closed. Removed "Sesquicentennial Twist" and "Trillium", which were never flavors.
- **Presidents:** Kotlikoff is still president (15th, since March 21, 2025). No change.
- **Streets:** now every named street in the City of Ithaca, Town of Ithaca and Cayuga Heights from OpenStreetMap (562). East Avenue counts as Feeney Way (renamed April 2021).
- **Athletes:** fixed Dake (two bronzes, not gold), Seibald (2009 Tewaaraton), Diakomihalis (never an Olympian). Removed Lee Reherman (no pro games) and Dick Savitt (amateur). Added 12, including 2026 Olympians Rory Guilday, Brianne Jenner and Kristin O'Neill.
- **Landmarks / museums:** all still standing and open. Real names: Fall Creek Suspension Bridge, Triphammer Footbridge, Cornell Fashion + Textile Collection, Olive Tjaden Gallery, Hirshland Exhibition Gallery. Plantations became Botanic Gardens in 2016.
- **Rivals:** ECAC Hockey still 12 teams for 2026-27. "Penn State" is now rejected as the wrong school (it used to autocorrect to Penn).

## Could not verify

- The live Cornell Dining API and filter pages returned nothing, so the cafe list comes from the static category pages.
- **Green Dragon:** The Sun said it would close in Fall 2024 for Sibley renovations, but the official cafe page still lists it.
- **Carol's Café** (Balch) does not appear on the current cafe list. It is probably closed.
- **Hot Truck:** The truck was sold to Shortstop Deli, and the PMP sub is sold there. I could not confirm that the truck still runs.
- **Collegetown Pizza** closed in 2018, but a "College Town Pizza" shows up on 2019 and 2025 lists.
- **Jack's Grill** and **Capital Corner** have no source newer than 2019, or only a Stacker listing.
- **Wings Over Ithaca:** The newest source is a 2024 guide.
- **Frank A. Lee Library** (Geneva) is not on the CUL list, and I could not confirm whether it merged.
- The **Arts Quad footprints** tradition is not in the source text I checked.
- The parks.ny.gov per-park URLs changed, so some gorge entries cite the Finger Lakes region page instead of the park's own page.
- Restaurant data comes from 2024-25 third-party lists. Re-check before launch.
- **Plantations Path:** only documented under that name in older sources (marked unsure, still accepted).
- **Museum of the Earth:** reopened Jan 2026 after a rescue fundraiser. No closure reported since, but no later update was found either.
