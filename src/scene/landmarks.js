// Landmarks along the climb, like Krillion's depth zones. `steps` is where the bear's
// center lines up with the feature in the art (see bearY in camera.js).
// Facts are well-known Cornell lore; double-check before launch.
export const LANDMARKS = [
  { steps: 0, title: 'HO PLAZA', fact: 'the climb begins' },
  { steps: 17, title: 'TREETOPS', fact: "the squirrels can't follow you now" },
  { steps: 39, title: 'URIS LIBRARY ROOF', fact: 'below: the A.D. White reading room' },
  { steps: 72, title: 'LIBE SLOPE VIEW', fact: 'sledders ride dining trays down it' },
  { steps: 108, title: 'HAWK ALTITUDE', fact: "Big Red and Ezra's airspace" },
  { steps: 143, title: 'THE CLOCK', fact: 'keeping campus time since 1891' },
  { steps: 161, title: 'THE CHIMES', fact: '21 bells. a perfect climb rings them' },
];

// Above the reachable top, like Krillion's "the trench floor: a perfect dive ends here".
export const SPIRE_NOTE = { title: 'THE SPIRE', fact: 'a pumpkin sat up here for 5 months in 1997' };

// Highest landmark crossed when moving from `from` steps up to `to` steps (or null).
export function crossed(from, to) {
  const hit = LANDMARKS.filter((l) => l.steps > from && l.steps <= to);
  return hit.length ? hit[hit.length - 1] : null;
}
