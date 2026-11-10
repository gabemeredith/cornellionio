// Source adapters. Each returns { url, names: [string] } or throws. No LLM anywhere.
import { parse } from 'node-html-parser';
import { fetchText, FetchError } from './fetch.mjs';

const clean = (s) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&#0?39;|&rsquo;|&#8217;/g, "'")
    .replace(/&nbsp;| /g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const uniq = (xs) => [...new Set(xs.map(clean).filter(Boolean))];

// ---- Official web pages: CSS selector picks the elements whose text is a name ----
// keep(el) can drop elements by their attributes (for example only links to /sports/<name>).
export async function html({ url, select, keep = () => true, filter = () => true, map = (s) => s }) {
  const page = await fetchText(url);
  const root = parse(page.text);
  const names = uniq(root.querySelectorAll(select).filter(keep).map((el) => map(clean(el.text)))).filter(filter);
  return { url: page.url, names };
}

// ---- Wikipedia: MediaWiki API, whole page (or one section) of wikitext in one request ----
const WIKI_API = 'https://en.wikipedia.org/w/api.php';
export async function wikitext(page, section) {
  const qs = new URLSearchParams({ action: 'parse', page, prop: 'wikitext', format: 'json', formatversion: '2', redirects: '1' });
  if (section !== undefined) qs.set('section', String(section));
  const res = await fetchText(`${WIKI_API}?${qs}`);
  const data = JSON.parse(res.text);
  if (data.error) throw new FetchError(`Wikipedia ${page}: ${data.error.info}`);
  return data.parse.wikitext;
}

export async function wikiSections(page) {
  const qs = new URLSearchParams({ action: 'parse', page, prop: 'sections', format: 'json', formatversion: '2', redirects: '1' });
  const data = JSON.parse((await fetchText(`${WIKI_API}?${qs}`)).text);
  if (data.error) throw new FetchError(`Wikipedia ${page}: ${data.error.info}`);
  return data.parse.sections; // [{index, line, level}]
}

// [[Target|Label]] -> Label (or Target). Skips files, categories and other namespaces.
export function wikiLinks(text) {
  const out = [];
  for (const m of text.matchAll(/\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g)) {
    if (/^(file|image|category|wikipedia|wp|help|template|portal|list of)\b|:/i.test(m[1])) continue;
    out.push(clean((m[2] ?? m[1]).replace(/''+/g, '')));
  }
  return out;
}

// The first link on each bullet or table row: how Wikipedia lists usually name their subject.
export function wikiFirstLinks(text) {
  const out = [];
  for (const line of text.split('\n')) {
    if (!/^\s*(\*|#|\|)/.test(line) || /^\s*\|[-+}]/.test(line)) continue;
    const link = wikiLinks(line)[0];
    if (link) out.push(link);
  }
  return out;
}

// Wikitable rows with {{sortname|First|Last}} laureates, keeping people whose row (or rowspan
// continuation rows) mentions `needle`. Used for the all-universities Nobel list.
export function wikiTablePeopleAffiliatedWith(needle) {
  return (text) => {
    const people = new Set();
    let current = null;
    for (const row of text.split(/\n\|-[^\n]*/)) {
      const m = row.match(/\{\{sortname\|([^|}]+)\|([^|}]+)/);
      if (m) current = `${m[1].trim()} ${m[2].trim()}`;
      if (current && row.includes(needle)) people.add(current);
    }
    return [...people];
  };
}

export async function wiki({ page, sections, extract = wikiFirstLinks, filter = () => true }) {
  let text;
  if (sections) {
    const all = await wikiSections(page);
    const picked = all.filter((s) => sections.some((want) => (want instanceof RegExp ? want.test(s.line) : s.line === want)));
    if (!picked.length) throw new FetchError(`Wikipedia ${page}: none of the sections ${sections.join(', ')} exist anymore`);
    text = (await Promise.all(picked.map((s) => wikitext(page, s.index)))).join('\n');
  } else text = await wikitext(page);
  return { url: `https://en.wikipedia.org/wiki/${page}`, names: uniq(extract(text)).filter(filter) };
}

// ---- OpenStreetMap: Overpass API, with mirrors because the main server is often busy ----
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
export const ITHACA_BBOX = '42.40,-76.56,42.48,-76.45';

export async function overpass({ query, filter = () => true }) {
  const q = `[out:json][timeout:90];${query.replaceAll('{{bbox}}', ITHACA_BBOX)}out tags;`;
  const errors = [];
  for (const endpoint of OVERPASS) {
    try {
      const res = await fetchText(endpoint, { method: 'POST', body: new URLSearchParams({ data: q }).toString(), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 100000, retries: 1 });
      const data = JSON.parse(res.text);
      if (data.remark && /error|timed out/i.test(data.remark)) throw new FetchError(data.remark);
      // Mappers sometimes leave a note as the name ("Former restaurant. Vacant as of August 2026.").
      const named = data.elements.filter((e) => e.tags?.name && !/\b(former|vacant|closed|disused|abandoned)\b/i.test(e.tags.name) && !e.tags['disused:amenity']);
      const links = {};
      for (const e of named) links[clean(e.tags.name)] ??= `https://www.openstreetmap.org/${e.type}/${e.id}`;
      const names = uniq(named.map((e) => e.tags.name)).filter(filter);
      return { url: 'https://www.openstreetmap.org/', names, links };
    } catch (e) {
      errors.push(`${new URL(endpoint).host}: ${e.message.slice(0, 120)}`);
    }
  }
  throw new FetchError(`every Overpass server failed (${errors.join('; ')})`);
}
