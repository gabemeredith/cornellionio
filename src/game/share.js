// Wordle-style share: a short message with one colored square per prompt.
import { TOWER_STEPS, MAX_POINTS } from '../scoring/tiers.js';

export const SHARE_EMOJI = { CORNELLIAN: '🟨', TOUCHDOWN: '🟪', GRIZZLY: '🟦', SCHOOLER: '🟩', BEARLY: '🟧', FRESHMAN: '⬜' };
export const MISS_EMOJI = '⬛';
export const SITE = 'cornellion.vercel.app';
// Full https link: bare domains don't turn into tappable links in every chat app.
export const SITE_URL = `https://${SITE}`;
const LAUNCH = '2026-11-06'; // puzzle #1

// Puzzle number for a game day ("YYYY-MM-DD", Ithaca time).
export function puzzleNumber(dayKey) {
  const ms = Date.parse(`${dayKey}T00:00:00Z`) - Date.parse(`${LAUNCH}T00:00:00Z`);
  return Math.max(1, Math.round(ms / 86400000) + 1);
}

export const emojiRow = (results) => results.map((r) => (r.accepted ? SHARE_EMOJI[r.tier.id] ?? '⬜' : MISS_EMOJI)).join('');

export function shareText({ dayKey, total, steps, results }) {
  const top = steps >= TOWER_STEPS ? '🔔' : '🐻';
  return [
    `Cornellion #${puzzleNumber(dayKey)} ${top} ${total}/${MAX_POINTS}`,
    emojiRow(results),
    steps >= TOWER_STEPS ? 'Rang the McGraw chimes!' : `${steps}/${TOWER_STEPS} steps up McGraw Tower`,
    SITE_URL,
  ].join('\n');
}

// Same message as HTML, so pasting into email, Slack, Notes or Docs gives a real hyperlink.
export function shareHtml(text) {
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return text
    .split('\n')
    .map((line) => (line === SITE_URL ? `<a href="${SITE_URL}">${SITE}</a>` : esc(line)))
    .join('<br>');
}

// Phones: native share sheet, with the link passed as a real link (Messages shows the preview
// card). Computers (or if sharing is unavailable): copy, as plain text AND as HTML with a
// hyperlink, with an old-school fallback for pages where the clipboard API is blocked.
export async function shareResult(text) {
  const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.share) {
    try {
      await navigator.share({ text: text.replace(`\n${SITE_URL}`, ''), url: SITE_URL });
      return 'shared';
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/plain': new Blob([text], { type: 'text/plain' }),
          'text/html': new Blob([shareHtml(text)], { type: 'text/html' }),
        }),
      ]);
    } else {
      await navigator.clipboard.writeText(text);
    }
    return 'copied';
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok ? 'copied' : 'failed';
  }
}
