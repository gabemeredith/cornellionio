// Polite HTTP for the scanners: a clear User-Agent, timeouts, retries with backoff, and a
// one-day disk cache (research/.scan-cache, gitignored) so re-running a scan doesn't re-hit sites.
import fs from 'node:fs';
import crypto from 'node:crypto';

export const USER_AGENT = 'CornellionResearch/1.0 (Cornell trivia game answer refresh)';
const CACHE = new URL('../../research/.scan-cache/', import.meta.url);
const DAY = 86400000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class FetchError extends Error {}

// One request at a time per site, spaced out, so we never trip rate limits (Wikipedia 429s
// as soon as a few requests overlap).
const queues = new Map();
const SPACING_MS = 700;
function perHost(url, task) {
  const host = new URL(url).host;
  const prev = queues.get(host) ?? Promise.resolve();
  const next = prev.then(task, task).finally(() => sleep(SPACING_MS));
  queues.set(host, next.catch(() => {}).then(() => sleep(SPACING_MS)));
  return next;
}

export async function fetchText(url, { method = 'GET', body, headers = {}, timeout = 45000, retries = 3, cache = true } = {}) {
  const key = crypto.createHash('sha1').update(`${method} ${url} ${body ?? ''}`).digest('hex');
  const file = new URL(`${key}.json`, CACHE);
  if (process.env.CORNELLION_NO_CACHE) cache = false;
  if (cache && fs.existsSync(file)) {
    const hit = JSON.parse(fs.readFileSync(file));
    if (Date.now() - hit.at < DAY) return hit;
  }
  return perHost(url, () => fetchLive(url, { method, body, headers, timeout, retries, cache, file }));
}

async function fetchLive(url, { method, body, headers, timeout, retries, cache, file }) {
  let lastError;
  let wait = 0;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt) await sleep(Math.max(wait, 2000 * 2 ** (attempt - 1)));
    try {
      const res = await fetch(url, {
        method,
        body,
        headers: { 'User-Agent': USER_AGENT, ...headers },
        redirect: 'follow',
        signal: AbortSignal.timeout(timeout),
      });
      const text = await res.text();
      if (!res.ok) {
        lastError = new FetchError(`${url} answered HTTP ${res.status}`);
        wait = Number(res.headers.get('retry-after') ?? 0) * 1000;
        if (res.status < 500 && res.status !== 429) break; // 404 etc. won't fix itself
        continue;
      }
      const out = { url: res.url, status: res.status, lastModified: res.headers.get('last-modified'), text, at: Date.now() };
      if (cache) {
        fs.mkdirSync(CACHE, { recursive: true });
        fs.writeFileSync(file, JSON.stringify(out));
      }
      return out;
    } catch (e) {
      lastError = new FetchError(`${url}: ${e.name === 'TimeoutError' ? 'timed out' : e.message}`);
    }
  }
  throw lastError;
}
