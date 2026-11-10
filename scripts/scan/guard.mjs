// The 2026 guard. Compares prompt files against a baseline (git HEAD, or a snapshot taken just
// before an agent ran) and demands current-year evidence for every new answer, status change and
// source change. Anything without it is reported, and with `revert` put back the way it was.
//
// Evidence that counts (the source page must also mention the answer by name):
//   dated:  the page carries a date in the required year (a byline, "Nov 3, 2026", 2026-11-03,
//           /2026/ in the URL, datePublished). Copyright footers ("© 2026") do not count.
//           Wikipedia: the article was edited in the required year.
//   live:   only for adding an open answer: an official Cornell page (cornell.edu,
//           cornellbigred.com) that lists it right now, and not next to "construction" or
//           "coming soon". Any status change (unsure -> open, open -> closed) needs a dated source,
//           because official pages also list buildings that are not open yet (Meinig Fieldhouse).
// Answers someone confirmed in person this year (`verified` starting with the year) pass.
import { execFileSync } from 'node:child_process';
import { normalize, stripGeneric } from '../../src/scoring/match.js';
import { fetchText } from './fetch.mjs';

const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const OFFICIAL = /(^|\.)(cornell\.edu|cornellbigred\.com)$/;

const gitShow = (ref, path) => JSON.parse(execFileSync('git', ['show', `${ref}:${path}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 }));

export function baselineFromGit(ids, ref = 'HEAD') {
  let legacy; // commits before Nov 10 2026 kept every prompt in research/answers.json
  const out = {};
  for (const id of ids) {
    try {
      out[id] = gitShow(ref, `research/prompts/${id}.json`);
    } catch {
      try {
        legacy ??= gitShow(ref, 'research/answers.json');
        out[id] = [...legacy.prompts, ...(legacy.replacement_prompts ?? [])].find((p) => p.id === id) ?? null;
      } catch {
        out[id] = null; // a brand-new prompt: every answer is new
      }
    }
  }
  return out;
}

// What changed in a way that makes a claim about the real world.
export function changes(before, after) {
  const key = (a) => normalize(a.canonical);
  const old = new Map((before?.answers ?? []).map((a) => [key(a), a]));
  const now = new Map(after.answers.map((a) => [key(a), a]));
  const out = [];
  for (const [k, a] of now) {
    const b = old.get(k);
    if (!b) out.push({ kind: 'added', answer: a });
    else if ((b.status ?? 'open') !== (a.status ?? 'open')) out.push({ kind: 'status', answer: a, was: b.status ?? 'open' });
    else if (b.source !== a.source) out.push({ kind: 'source', answer: a });
  }
  for (const [k, b] of old) if (!now.has(k)) out.push({ kind: 'deleted', answer: b });
  return out;
}

// When was this page published? A year in the URL path wins (news sites put the publish date
// there), then publish-date metadata. Text dates come last, because an article from 2025 can say
// "opens fall 2026". Returns { year, how } or null.
export function publishedYear(url, text) {
  const inUrl = new URL(url).pathname.match(/\/(20\d\d)\/(?:\d{1,2}\/)?/);
  if (inUrl) return { year: Number(inUrl[1]), how: 'date in the link' };
  const meta =
    text.match(/(?:article:published_time|datePublished|dateCreated|pubdate|publish-date)["']?\s*(?:content=|:)\s*["'](\d{4})-/i) ??
    text.match(/<time[^>]+datetime=["'](\d{4})-\d{2}-\d{2}/i);
  if (meta) return { year: Number(meta[1]), how: 'publish date on the page' };
  return null;
}

export function datedIn(text, year) {
  const t = text
    .replace(/<script(?![^>]*ld\+json)[\s\S]*?<\/script>/gi, ' ')
    .replace(/(©|&copy;|copyright)\s*(\d{4}\s*[-–]\s*)?\d{4}/gi, ' ');
  return [
    new RegExp(`\\b${MONTH}\\.?\\s+\\d{1,2}(st|nd|rd|th)?,?\\s+${year}\\b`, 'i'), // Nov 3, 2026
    new RegExp(`\\b\\d{1,2}\\s+${MONTH}\\.?,?\\s+${year}\\b`, 'i'), // 3 November 2026
    new RegExp(`\\b${MONTH}\\.?,?\\s+${year}\\b`, 'i'), // November 2026
    new RegExp(`\\b${year}-\\d{2}-\\d{2}\\b`), // 2026-11-03 (also datePublished)
    new RegExp(`\\b\\d{1,2}/\\d{1,2}/${year}\\b`), // 11/03/2026
  ].some((re) => re.test(t));
}

const NOT_OPEN_YET = /\b(under construction|construction|coming soon|opening (in|this|next|fall|spring|summer|winter)|opens (in|this|next)|groundbreaking|broke ground|renovation|temporarily closed|closed for)\b/;

// Text around each place the answer is named, so "listed" can be told apart from "listed as
// under construction" (official facility pages list buildings that are not open yet).
function around(text, a, radius = 250) {
  const page = normalize(text.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' '));
  const out = [];
  for (const n of [a.canonical, ...(a.aliases ?? [])]) {
    const f = normalize(n);
    if (f.length < 6) continue;
    for (let i = page.indexOf(f); i !== -1; i = page.indexOf(f, i + 1)) out.push(page.slice(Math.max(0, i - radius), i + f.length + radius));
  }
  return out;
}

function mentions(text, a) {
  const page = ` ${normalize(text.replace(/<[^>]+>/g, ' '))} `;
  // Short nicknames are too easy to hit by accident ("Hangs" in "the group hangs out"), so
  // evidence needs the full name or a long / multi-word alias.
  const strong = (n) => normalize(n).length > 5 || normalize(n).includes(' ');
  return [a.canonical, ...(a.aliases ?? []).filter(strong)].some((n) => {
    const f = normalize(n);
    const g = stripGeneric(f);
    return page.includes(` ${f} `) || (g.length >= 5 && page.includes(` ${g} `));
  });
}

async function wikiEditedIn(url, year) {
  const title = decodeURIComponent(new URL(url).pathname.replace(/^\/wiki\//, ''));
  const qs = new URLSearchParams({ action: 'query', prop: 'revisions', rvprop: 'timestamp', titles: title, format: 'json', formatversion: '2', redirects: '1' });
  const data = JSON.parse((await fetchText(`https://en.wikipedia.org/w/api.php?${qs}`)).text);
  return (data.query?.pages?.[0]?.revisions?.[0]?.timestamp ?? '').startsWith(String(year));
}

function liveListing(text, a, url) {
  const nearby = around(text, a);
  if (nearby.some((t) => NOT_OPEN_YET.test(t))) return { ok: false, why: `the official page lists it next to words like "construction" or "coming soon", so being listed does not prove it is open` };
  return { ok: true, why: `listed on a live official page (${url.host})` };
}

export async function evidence(change, year) {
  const a = change.answer;
  if (change.kind === 'deleted') return { ok: false, why: 'answers are never deleted (closed places stay with status "closed")' };
  if (a.verified?.startsWith(String(year))) return { ok: true, why: `confirmed in person (${a.verified})` };
  if (!a.source) return { ok: false, why: 'no source' };
  let url;
  try {
    url = new URL(a.source);
  } catch {
    return { ok: false, why: `source is not a URL: ${a.source}` };
  }
  let page;
  try {
    page = await fetchText(url.href);
  } catch (e) {
    return { ok: false, why: `source could not be fetched (${e.message}), so nothing proves it is current` };
  }
  if (!mentions(page.text, a)) return { ok: false, why: `the source never mentions "${a.canonical}"` };
  if (url.host.endsWith('wikipedia.org')) {
    return (await wikiEditedIn(url.href, year)) ? { ok: true, why: `Wikipedia article edited in ${year}` } : { ok: false, why: `Wikipedia article not edited since before ${year}` };
  }
  const pub = publishedYear(page.url ?? url.href, page.text);
  if (pub?.year === year) return { ok: true, why: `source published in ${year} (${pub.how})` };
  if (pub) {
    if (change.kind !== 'status' && (a.status ?? 'open') === 'open' && OFFICIAL.test(url.host)) return liveListing(page.text, a, url);
    return { ok: false, why: `source was published in ${pub.year} (${pub.how}), not ${year}` };
  }
  if (datedIn(page.text, year)) return { ok: true, why: `source carries a ${year} date` };
  if (change.kind !== 'status' && (a.status ?? 'open') === 'open' && OFFICIAL.test(url.host)) return liveListing(page.text, a, url);
  return { ok: false, why: `no ${year} date on the source${change.kind === 'status' ? ' (a status change needs a dated source)' : ''}` };
}

// Returns [{id, change, ok, why}]. With revert, failing changes are undone in `prompts` (mutated).
export async function guard(prompts, baseline, { year, revert = false } = {}) {
  const results = [];
  for (const p of prompts) {
    const before = baseline[p.id];
    for (const change of changes(before, p)) {
      const verdict = await evidence(change, year);
      results.push({ id: p.id, change, ...verdict });
      if (verdict.ok || !revert) continue;
      const key = normalize(change.answer.canonical);
      const i = p.answers.findIndex((a) => normalize(a.canonical) === key);
      if (change.kind === 'added') p.answers.splice(i, 1);
      else if (change.kind === 'deleted') p.answers.splice(Math.min(before.answers.findIndex((a) => normalize(a.canonical) === key), p.answers.length), 0, change.answer);
      else p.answers[i] = before.answers.find((a) => normalize(a.canonical) === key);
    }
  }
  return results;
}
