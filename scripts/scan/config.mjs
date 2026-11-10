// Which prompts can be checked by code, and how. Prompts not listed here have no clean list
// source (quad buildings, gorges, books, ...) and always go to the LLM agent queue, loudly.
//
// roster:   the source is the complete, current list. Our open answers missing from it are
//           flagged as possibly gone, and a clean scan marks the whole prompt checked.
// confirms: a match counts as "seen open today", so the scan sets that answer's `checked` date.
//           Off for sources that lag reality (OpenStreetMap keeps closed restaurants for months)
//           or that say nothing about status (Wikipedia lists of people).
// minNames / minCoverage: health checks. Fewer names, or a smaller share of our open answers
//           matched, means the scraper broke (page redesign, API change), not that the world changed.
// people:   match "Robert Coleman Richardson" to "Robert C. Richardson" (first + last name).
// suggest:  false when the source mixes in too much that isn't an answer (company pages link
//           people, products and places); the scan then only confirms and health-checks.
// offRoster: answers we know are real but that this roster never lists (another office runs
//           them), so they are not reported as missing.
// exclude:  other prompts whose answers should never be suggested here (campus dining in food).
// Names someone already decided are not answers live in research/scan-ignore.json.
import { html, wiki, overpass, wikiLinks, wikiTablePeopleAffiliatedWith } from './sources.mjs';

const SCL = 'https://scl.cornell.edu/residential-life';
const isSchool = (s) => /University|College|Institute|Polytechnic/.test(s) && !/^Cornell University$|League|Conference|Scorecard|School of/.test(s);
const notIn = (...xs) => (s) => !xs.some((x) => (x instanceof RegExp ? x.test(s) : x === s));
const noParens = (s) => s.replace(/\s*\([^)]*\)\s*$/, '');
const childrenOfCurrentSection = 'li.current-menu-parent li.menu-item, li.current-menu-ancestor li.current-menu-parent li.menu-item';
const DINING_CATEGORIES = notIn('Dining Rooms', 'Cafés, Food Courts & Coffeehouses', 'Concessions & Suites', 'Convenience Stores', 'Nutrition & Special Diets', 'Meals on the Move', 'Order Ahead', 'Vending Machines', 'Discovery Kitchen', 'West Campus House Dinners');

export const SCANS = {
  // ---- official Cornell pages ----
  dining: {
    roster: true, confirms: true, minNames: 20, minCoverage: 0.7,
    // Run by the law school, vet school, Johnson and Statler, not Cornell Dining, so never on these pages.
    offRoster: ['Temple of Zeus', "Novick's Café", 'College of Veterinary Medicine Café', 'Fork and Gavel Café'],
    sources: [
      () => html({ url: `${SCL}/dining/eateries-menus/dining-rooms`, select: 'li.menu-item li.menu-item', filter: DINING_CATEGORIES }),
      () => html({ url: `${SCL}/dining/eateries-menus/cafes-food-courts-coffeehouses`, select: 'li.menu-item li.menu-item', filter: DINING_CATEGORIES }),
      () => html({ url: `${SCL}/dining/eateries-menus/convenience-stores`, select: 'li.menu-item li.menu-item', filter: DINING_CATEGORIES }),
    ],
  },
  libraries: {
    roster: true, confirms: true, minNames: 15, minCoverage: 0.7,
    sources: [() => html({ url: 'https://www.library.cornell.edu/libraries', select: 'h2', filter: notIn('Libraries', 'Alumni', 'MENU', 'SEARCH', 'POPULAR LINKS', 'HELP') })],
  },
  flavors: {
    roster: true, confirms: true, minNames: 15, minCoverage: 0.7,
    sources: [() => html({
      url: 'https://cals.cornell.edu/cornell-dairy/products/ice-cream/flavors',
      select: 'h2',
      filter: notIn(/navigation/i, 'Breadcrumb', 'Products', 'Information For', 'Follow Us', 'Footer menu', /^Cornell Dairy/),
      // "Barton Ripple (currently unavailable)" is a retired flavor: leave it out of the roster.
      map: (s) => (/currently unavailable/i.test(s) ? '' : s.replace(/\s*\((seasonal|available|limited)[^)]*\)?\*?.*$/i, '').replace(/\*+$/, '')),
    })],
  },
  majors: {
    roster: true, confirms: true, minNames: 60, minCoverage: 0.8,
    sources: [() => html({ url: 'https://admissions.cornell.edu/academics/majors', select: 'h2', filter: notIn('Search', 'Connect', 'Enrollment', 'University Resources', 'Top Enrollment Resources', /Office of Undergraduate Admissions/, /^(Explore|Find|Majors|Filter|Main)/) })],
  },
  colleges: {
    roster: false, confirms: true, minNames: 10, minCoverage: 0.5,
    sources: [() => html({ url: 'https://www.cornell.edu/academics/colleges.cfm', select: 'h3.cu-headline, h3.grid-title', map: noParens })],
  },
  reshalls: {
    roster: true, confirms: true, minNames: 30, minCoverage: 0.6,
    sources: [
      () => html({ url: `${SCL}/housing/campus-housing/first-year-undergraduates/residence-halls`, select: childrenOfCurrentSection, filter: (s) => s.length < 40 && /(Hall|Rise #\d+)$/.test(s) }),
      () => html({
        url: `${SCL}/housing/campus-housing/upperlevel-undergraduate-campus-housing`,
        select: 'main li',
        keep: (el) => !/menu-item/.test(el.getAttribute('class') ?? ''),
        map: noParens,
        filter: notIn('Home', 'Residential Life', 'Housing', 'On-Campus Housing', /Housing Selection/, /^(Cooperative Housing|Program Houses|Residence Halls|West Campus House System)$/),
      }),
    ],
  },
  sports: {
    roster: true, confirms: true, minNames: 15, minCoverage: 0.7,
    sources: [async () => {
      // Each sport's home page is /sports/<name>; schedules, rosters and news live deeper.
      return html({
        url: 'https://cornellbigred.com/',
        select: 'a',
        keep: (el) => /^(https:\/\/cornellbigred\.com)?\/sports\/[a-z-]+\/?$/.test(el.getAttribute('href') ?? ''),
        map: (s) => s.replace(/\s*-\s*(Heavyweight|Lightweight)$/, ''),
      });
    }],
  },
  venues: {
    roster: false, confirms: true, minNames: 20, minCoverage: 0.6,
    sources: [() => html({ url: 'https://cornellbigred.com/facilities', select: 'h3' })],
  },
  traditions: {
    roster: false, confirms: true, minNames: 5, minCoverage: 0.2,
    sources: [() => html({
      url: 'https://scl.cornell.edu/get-involved/campus-activities/annual-events-traditions',
      select: 'main strong',
      filter: (s) => s.length > 3 && s.length < 40 && !/photos|instagram|check out|read about|as each|signature events|^traditions$|^and$|^on$/i.test(s),
    })],
  },

  // ---- Wikipedia (MediaWiki API) ----
  presidents: {
    roster: true, confirms: false, people: true, minNames: 12, minCoverage: 0.8,
    sources: [() => wiki({ page: 'President_of_Cornell_University', sections: ['List of presidents'], filter: notIn('Cornell Chronicle', /^(Cornell University|Acting|Interim)$/) })],
  },
  nobel: {
    // Not a roster: our list also counts faculty laureates that neither page lists (Feynman, Bethe).
    roster: false, confirms: false, people: true, minNames: 20, minCoverage: 0.6,
    sources: [
      () => wiki({ page: 'List_of_Nobel_laureates_affiliated_with_Cornell_University', sections: ['List of laureates'], extract: wikiTablePeopleAffiliatedWith('[[Cornell University') }),
      () => wiki({ page: 'List_of_Cornell_University_alumni', sections: ['Chemistry', 'Physics', 'Peace, literature, or economics', /^Physiology/] }),
    ],
  },
  rivals: {
    roster: false, confirms: true, minNames: 10, minCoverage: 0.6,
    sources: [
      () => wiki({ page: 'ECAC_Hockey', sections: ['Members'], extract: wikiLinks, filter: isSchool }),
      () => wiki({ page: 'Ivy_League', sections: ['Current schools'], extract: wikiLinks, filter: isSchool }),
    ],
  },
  towns: {
    roster: false, confirms: true, minNames: 15, minCoverage: 0.4,
    sources: [() => wiki({ page: 'Tompkins_County,_New_York', sections: ['Larger Settlements', 'Towns', 'Hamlets/Villages', 'Communities'], extract: wikiLinks, filter: notIn(/county|new york$|census|township/i) })],
  },
  athletes: {
    roster: false, confirms: false, people: true, minNames: 30, minCoverage: 0.4,
    sources: [() => wiki({ page: 'List_of_Cornell_University_alumni', sections: [/^Sports?$/i, /athlet/i, /olymp/i] })],
  },
  companies: {
    roster: false, confirms: false, suggest: false, minNames: 30, minCoverage: 0.3,
    sources: [() => wiki({ page: 'List_of_Cornell_University_alumni', sections: ['Founders', 'Chairpersons, CEOs, and executives'], extract: wikiLinks })],
  },
  alumni: {
    roster: false, confirms: false, people: true, minNames: 300, minCoverage: 0.15,
    sources: [() => wiki({ page: 'List_of_Cornell_University_alumni' })],
  },

  // ---- OpenStreetMap (Overpass API) ----
  streets: {
    roster: false, confirms: true, minNames: 300, minCoverage: 0.7,
    // City of Ithaca, Town of Ithaca and Village of Cayuga Heights, by Wikidata id (a name match
    // once returned Ithaca, Michigan, and the health check caught it).
    sources: [() => overpass({ query: 'area["wikidata"~"^(Q217346|Q5695442|Q3453199)$"]->.a;way["highway"]["highway"!~"^(path|footway|cycleway|track|steps|bridleway|pedestrian|corridor|construction|proposed)$"]["name"](area.a);', filter: notIn(/Recreation Way$/, /Walkway$/, /^Ithaca High School$/) })],
  },
  hotels: {
    roster: false, confirms: false, minNames: 8, minCoverage: 0.4,
    sources: [() => overpass({ query: '(nwr["tourism"~"^(hotel|motel|guest_house)$"]({{bbox}}););', filter: notIn(/^Tent \d+$/, 'Ithaca Gorge', /^\d+ /) })],
  },
  groceries: {
    exclude: ['dining'],
    roster: false, confirms: false, minNames: 8, minCoverage: 0.4,
    sources: [() => overpass({ query: '(nwr["shop"~"^(supermarket|greengrocer|grocery|convenience|health_food|farm)$"]({{bbox}});nwr["amenity"="marketplace"]({{bbox}}););' })],
  },
  food: {
    // Campus eateries are the dining prompt's answers, not "Ithaca food spots".
    exclude: ['dining'],
    roster: false, confirms: false, minNames: 80, minCoverage: 0.4,
    sources: [() => overpass({ query: '(nwr["amenity"~"^(restaurant|cafe|fast_food|ice_cream|pub|bar|food_court)$"]({{bbox}});nwr["shop"~"^(bakery|deli)$"]({{bbox}}););' })],
  },
  artsvenues: {
    roster: false, confirms: false, minNames: 5, minCoverage: 0.3,
    sources: [() => overpass({ query: '(nwr["amenity"~"^(theatre|cinema|arts_centre|music_venue|nightclub)$"]({{bbox}}););' })],
  },
  cityparks: {
    roster: false, confirms: false, minNames: 15, minCoverage: 0.4,
    sources: [() => overpass({ query: '(nwr["leisure"~"^(park|nature_reserve)$"]["name"]({{bbox}});nwr["boundary"="protected_area"]["name"]({{bbox}}););' })],
  },
};

