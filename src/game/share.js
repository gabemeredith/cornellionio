// Wordle-style share: a short message with one colored square per prompt.
import { TOWER_STEPS, MAX_POINTS } from '../scoring/tiers.js';

export const SHARE_EMOJI = { CORNELLIAN: '🟨', TOUCHDOWN: '🟪', GRIZZLY: '🟦', SCHOOLER: '🟩', BEARLY: '🟧', FRESHMAN: '⬜' };
export const MISS_EMOJI = '⬛';
export const SITE = 'cornellion.vercel.app';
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
    SITE,
  ].join('\n');
}

// Phones: native share sheet. Computers (or if sharing is cancelled/unavailable): clipboard,
// with an old-school fallback for pages where the clipboard API is blocked.
export async function shareResult(text) {
  const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.share) {
    try {
      await navigator.share({ text });
      return 'shared';
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(text);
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
