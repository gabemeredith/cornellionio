// Run code scanners for prompts and turn the results into a report, safe file updates, and an
// agent queue. Reports go to research/scan/<id>.json (gitignored, regenerated every run).
import fs from 'node:fs';
import { SCANS } from './config.mjs';
import { diff, toCandidate, isActive } from './diff.mjs';

export const SCAN_DIR = new URL('../../research/scan/', import.meta.url);
const IGNORE = new URL('../../research/scan-ignore.json', import.meta.url);
export const loadIgnore = () => (fs.existsSync(IGNORE) ? JSON.parse(fs.readFileSync(IGNORE)) : {});

export async function scanPrompt(p, today, scans = SCANS, ignore = loadIgnore(), others = {}) {
  const cfg = scans[p.id];
  const report = { id: p.id, scanned: today, scanner: Boolean(cfg), ok: false, problems: [], sources: [] };
  if (!cfg) {
    report.problems.push('no code scanner for this prompt (no clean list source)');
    return report;
  }
  const names = [];
  const firstUrl = {};
  for (const source of cfg.sources) {
    try {
      const { url, names: found, links = {} } = await source();
      report.sources.push({ url, ok: true, names: found.length });
      for (const n of found) {
        names.push(n);
        firstUrl[n] ??= links[n] ?? url;
      }
    } catch (e) {
      report.sources.push({ ok: false, error: e.message });
      report.problems.push(`source failed: ${e.message}`);
    }
  }
  // Names that belong to another prompt (cfg.exclude) are skipped like ignored ones.
  const borrowed = (cfg.exclude ?? []).flatMap((id) => (others[id]?.answers ?? []).flatMap((a) => [a.canonical, ...(a.aliases ?? [])]));
  const d = diff(p, [...new Set(names)], cfg, [...(ignore[p.id] ?? []), ...borrowed]);
  Object.assign(report, {
    names: new Set(names).size,
    coverage: Math.round(d.coverage * 100) / 100,
    matched: d.matched,
    missing: d.missing,
    near: d.near,
    listedButClosed: d.listedButClosed,
    listedButUnsure: d.listedButUnsure,
    candidates: d.candidates.map((n) => toCandidate(n, firstUrl[n], today)),
  });
  // Health: a broken scraper must never look like "everything closed" or "nothing changed".
  if (report.names < cfg.minNames) report.problems.push(`only ${report.names} names found (expected at least ${cfg.minNames}): the page or API probably changed`);
  if (d.coverage < cfg.minCoverage) report.problems.push(`matched only ${Math.round(d.coverage * 100)}% of our open answers (expected ${Math.round(cfg.minCoverage * 100)}%+): the scraper is probably reading the wrong part of the page`);
  report.ok = report.problems.length === 0;
  report.needsReview = report.ok && Boolean(report.missing.length || report.candidates.length || report.near.length || report.listedButClosed.length || report.listedButUnsure.length);
  return report;
}

// Only ever touches `checked` dates, so the prompt file keeps exactly the same shape and every
// status, tier and name stays a human (or guarded agent) decision.
export function applyScan(p, report, cfg = SCANS[p.id]) {
  if (!report.ok || !cfg?.confirms) return { answers: 0, prompt: false };
  let answers = 0;
  for (const a of p.answers)
    if (report.matched.includes(a.canonical) && a.status !== 'closed' && (a.checked ?? '') < report.scanned) {
      a.checked = report.scanned;
      answers++;
    }
  // A complete roster that saw every active answer and found nothing new: the whole list is
  // current. Off-roster answers (another office runs them) were not seen, so they block this.
  const unseen = p.answers.filter((a) => isActive(a) && !report.matched.includes(a.canonical));
  const prompt = cfg.roster && !report.needsReview && unseen.length === 0 && p.checked < report.scanned;
  if (prompt) p.checked = report.scanned;
  return { answers, prompt };
}

export function writeReport(report) {
  fs.mkdirSync(SCAN_DIR, { recursive: true });
  fs.writeFileSync(new URL(`${report.id}.json`, SCAN_DIR), JSON.stringify(report, null, 2) + '\n');
}

// Big and impossible to miss. Used whenever code could not do the job.
export function loud(lines) {
  const width = Math.max(60, ...lines.map((l) => l.length + 6));
  const bar = '!'.repeat(width);
  return ['', bar, ...lines.map((l) => `!! ${l.padEnd(width - 6)} !!`), bar, ''].join('\n');
}
