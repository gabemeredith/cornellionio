# Food prompt refresh (November 2026)

Prompt: "Name an Ithaca or Collegetown food spot" (id `food`) in `research/answers.json`.

## Counts

- Total entries: 162 (was 71)
- open: 136 (was 62)
- closed: 19
- unsure: 7
- Newly added: 91 (79 open, 12 closed or unsure)

## Newly added open places

- Fresh Marché (GRIZZLY)
- Ninja Chicken & Friends (GRIZZLY)
- Komonz Grill (GRIZZLY)
- DE Mohka Coffee (TOUCHDOWN)
- Patsy's Pizzeria (GRIZZLY)
- Dairy Queen (GRIZZLY)
- Steamy Dumpling (TOUCHDOWN)
- Smart Tart Froyo (CORNELLIAN)
- Adelina's Pizza (TOUCHDOWN)
- Dos Amigos (GRIZZLY)
- Gangnam Station (GRIZZLY)
- De Tasty Hot Pot (GRIZZLY)
- Kung Fu Tea (GRIZZLY)
- Forty Weight Coffee Roasters (GRIZZLY)
- Maru Ramen (GRIZZLY)
- Maru Korea (TOUCHDOWN)
- Xi'an Street Food (TOUCHDOWN)
- BiBiBowl Asian Grill (TOUCHDOWN)
- Pokelava (TOUCHDOWN)
- Plum Tree Restaurant (TOUCHDOWN)
- Shi Miao Dao (TOUCHDOWN)
- Sangam (TOUCHDOWN)
- Fusia Bento Bar (TOUCHDOWN)
- Hideaway (TOUCHDOWN)
- Bar Argos (TOUCHDOWN)
- Angelhearts Donuts (TOUCHDOWN)
- Hawi Ethiopian Cuisine (GRIZZLY)
- Maxie's Supper Club & Oyster Bar (GRIZZLY)
- Milkstand (GRIZZLY)
- Cayuga Lake Creamery (TOUCHDOWN)
- Sweet Melissa's Ice Cream (TOUCHDOWN)
- Yellow Deli (TOUCHDOWN)
- Revelry Yards (TOUCHDOWN)
- The Rook (TOUCHDOWN)
- Tavern on the Commons (TOUCHDOWN)
- Tamarind (TOUCHDOWN)
- Ithaca 5 & Dime (TOUCHDOWN)
- The Westy (TOUCHDOWN)
- Boatyard Grill (TOUCHDOWN)
- FairPour Coffee Roasters (CORNELLIAN)
- Bank Coffee (CORNELLIAN)
- Alley Cat Cafe (TOUCHDOWN)
- Cafe Dewitt (TOUCHDOWN)
- Bickering Twins (CORNELLIAN)
- Hound & Mare (CORNELLIAN)
- Food Lab (CORNELLIAN)
- Woodpepper (CORNELLIAN)
- Wide Awake Bakery (CORNELLIAN)
- Eta Pie (CORNELLIAN)
- Tibetan Momo Bar (TOUCHDOWN)
- Lev Kitchen (TOUCHDOWN)
- Saigon Kitchen (TOUCHDOWN)
- Thai Basil (TOUCHDOWN)
- Sushi Osaka (TOUCHDOWN)
- Marrakech Pizzeria & Mediterranean Cuisine (CORNELLIAN)
- More than Pizza (CORNELLIAN)
- Salt & Pepper (CORNELLIAN)
- Authentic Jerk Restaurant & Grill (CORNELLIAN)
- Adam Grill (CORNELLIAN)
- Asia Cuisine (CORNELLIAN)
- Ooy's Cafe and Deli (CORNELLIAN)
- Agava (CORNELLIAN)
- Old Mexico Express (CORNELLIAN)
- Frida's Mexican Grill (CORNELLIAN)
- Pizza Aroma (CORNELLIAN)
- Pizza and Bones (CORNELLIAN)
- Chipotle (GRIZZLY)
- Five Guys (GRIZZLY)
- Texas Roadhouse (GRIZZLY)
- Panera Bread (TOUCHDOWN)
- Domino's (TOUCHDOWN)
- Jimmy John's (TOUCHDOWN)
- Dunkin' (TOUCHDOWN)
- McDonald's (TOUCHDOWN)
- Chili's (CORNELLIAN)
- Taco Bell (CORNELLIAN)
- Cold Stone Creamery (CORNELLIAN)
- Sunset Grill (CORNELLIAN)
- Dream Tea & Poke (CORNELLIAN)

## Newly added closed or unsure places

- Monks on the Commons (unsure): 14850 Dining says a new neighbor is moving into Monks' space; OSM still lists it.
- Mama Said Hand Pies (closed): Asked for community support Jan 2026 and appears to have closed (14850 Dining, Feb 2026). OSM still lists it.
- Modern Ohana (unsure): Replaced MIX Kitchen & Bar on Elmira Rd (MIX closed Jan 2026); reopening as Modern Ohana was announced, OSM lists it, opening not confirmed.
- MIX Kitchen & Bar (closed): Closed Jan 2026 after about a decade on Elmira Rd.
- Asempe Kitchen (closed): Ghanaian restaurant on Press Bay Alley; closed its storefront Jan/Feb 2026.
- The Embassy (closed): Dryden Rd brunch and late-night spot, opened Jan 2024, closed summer 2024.
- Royal Court Restaurant (closed): Closed fall 2025 after 53 years on S Meadow St.
- Kelly's Dock-Side Cafe (closed): Closed fall 2025 when owner retired.
- Kilpatrick's Publick House (closed): Closed around early 2026 (14850 Dining, Feb 2026; OpenTable shows permanently closed).
- Firehouse Subs (closed): Closed Jan 2025.
- Mango Mango (closed): Closed Jan 2024 (Sun).
- Moe's Southwest Grill (unsure): Elmira Rd; a local radio report describes an abrupt permanent closure (undated), OSM still lists it.

## Status and tier changes to existing entries

- Koko: open to unsure, SCHOOLER to GRIZZLY. Sun (Dec 2025) says it closed in spring 2025 and The Ivy developers plan to reopen it; no reopening confirmed.
- Jack's Grill: unsure to closed (summer 2024, Sun Sept 2024).
- Thompson & Bleecker: open to unsure. A Fresh Marche took over the space (Oct 2024) but OSM still lists it.
- Capital Corner Restaurant: unsure to open (OSM node exists on W State St; may be stale).
- Wings Over Ithaca: note updated (named as a popular student spot in a March 2026 Sun article).
- Big Red Food Court: tier kept TOUCHDOWN.
- Red's Place, Ithaca Beer Co. Collegetown and the older closures were already closed and are unchanged.
- Hot Truck and Collegetown Pizza stay unsure (no new information).

## Method

1. Overpass API query (nodes, ways, relations; amenity restaurant, cafe, fast_food, bar, pub, ice_cream, food_court and shop bakery, deli, coffee) in bbox 42.40,-76.56,42.48,-76.45. Raw result: `research/osm-ithaca-food.json` (202 elements, OSM snapshot 2026-11-06). The first attempt got HTTP 406 until a User-Agent header was sent.
2. Excluded Cornell Dining units (Risley, Okenshields, RPCC, Trillium, Atrium, Libe Cafe, Mac's, Novick's, Temple of Zeus aside, etc.), hotel and hospital outlets, and most national chains. Kept a handful of chains students plausibly name (capped at TOUCHDOWN or below, with Chipotle, Five Guys, Texas Roadhouse at GRIZZLY).
3. Recency from web search: Cornell Sun, 14850 Dining, FingerLakes1, Tompkins Weekly, WHCU/Z95.5/103.7 radio news, Ithaca.com. No Google Maps scraping. Ithaca Voice itself did not appear in search results.
4. Tiers: popular Collegetown spots higher, Route 13, Elmira Rd and downtown side streets lower. Only one FRESHMAN (Collegetown Bagels) exists, as before. The tier of new entries is a judgment call, not survey data.
5. Aliases were kept distinct; `npm test` (43 tests, including alias collision and tier checks) passes. Note the matcher drops a leading "the" and punctuation, so for example "Ithaca Beer Co." would have collided with an existing alias; I did not add a separate entry.

## Uncertain or not verified

- Koko: reopened inside The Ivy (due Aug 2026)? Unknown.
- Thompson & Bleecker, Monks on the Commons (new tenant), Modern Ohana (replaced MIX, opening not confirmed), Moe's (undated closure report), Hot Truck, Collegetown Pizza.
- Mercato Bar & Kitchen and The State Diner: search surfaced fire closures with no dates; kept as open since OSM lists them and no closing was found.
- Loco Cantina: 14850 Dining says it is closing (Feb 2026) but I found no detail; not in OSM, so not added.
- Adelina's Pizza: listed as open; a calendar says final day is Nov 12, 2026. Flip to closed after that date.
- Smart Tart Froyo, Steamy Dumpling: from 14850 Dining headlines only; no exact dates. A new pub at Hotel Ithaca (burger bar) was announced but unnamed, so skipped.
- OSM can be stale. Existing entries absent from the OSM extract (not re-verified this pass): Hot Truck, Glenwood Pines, Insomnia Cookies, Jack's Grill, Big Red Food Court, Thompson & Bleecker, Northstar Public House, Hazelnut Kitchen, Khmer Angkor, Salt Point Brewing Co., Village Taqueria, Antlers, Dandy @ Rogan's Corner, Circus Truck, Gorgers Subs, Sopoong, Sal's Pizzeria, Casablanca Pizzeria, Ling Ling Garden, Sicilian Delight, Lansing Pizzeria, Capital Corner Restaurant, Collegetown Pizza, Ithaca Farmers Market, Wegmans, Ithaca Beer Co. Collegetown, Rulloff's, Waffle Frolic, The Nines, Aladdin's Natural Eatery, Stella's, Sammy's Pizzeria, Red's Place, Denny's.
- Wegmans, Farmers Market, Dairy Bar and Temple of Zeus are kept from before (not true Collegetown restaurants, Cornell units overlap the dining prompt).
- Mama Said Hand Pies, Kilpatrick's and Asempe closures come from 14850 Dining and radio reports; exact dates were not shown.
- Firehouse Subs, MIX, Royal Court, Kelly's Dockside, The Embassy and Mango Mango were added as closed so the game can say RIP. Applebee's (closed May 2025) and Wendy's (fire Feb 2025) were not added.
