import { describe, it, expect } from 'vitest';
import { shareText, shareHtml, emojiRow, puzzleNumber } from '../src/game/share.js';
import { TIERS } from '../src/scoring/tiers.js';

const hit = (id) => ({ accepted: true, tier: TIERS[id] });
const miss = { accepted: false };

describe('Wordle-style share', () => {
  it('numbers puzzles from launch day', () => {
    expect(puzzleNumber('2026-11-06')).toBe(1);
    expect(puzzleNumber('2026-11-20')).toBe(15);
  });
  it('one square per prompt, colored by tier, black for a miss', () => {
    expect(emojiRow([hit('CORNELLIAN'), hit('TOUCHDOWN'), hit('GRIZZLY'), hit('SCHOOLER'), hit('FRESHMAN'), hit('BEARLY'), miss])).toBe('🟨🟪🟦🟩⬜🟧⬛');
  });
  it('builds the message with score, row, steps, and link', () => {
    const t = shareText({ dayKey: '2026-11-07', total: 190, steps: 44, results: [hit('GRIZZLY'), miss] });
    expect(t).toBe('Cornellion #2 🐻 190/700\n🟦⬛\n44/161 steps up McGraw Tower\nhttps://cornellion.vercel.app');
  });
  it('a perfect climb rings the bell', () => {
    const t = shareText({ dayKey: '2026-11-06', total: 700, steps: 161, results: Array(7).fill(hit('CORNELLIAN')) });
    expect(t.split('\n')[0]).toBe('Cornellion #1 🔔 700/700');
    expect(t).toContain('Rang the McGraw chimes!');
  });
});

describe('share link', () => {
  it('pastes as a real hyperlink in rich apps', () => {
    const html = shareHtml('Cornellion #1 🐻 10/700\n⬜\n6/161 steps up McGraw Tower\nhttps://cornellion.vercel.app');
    expect(html).toContain('<a href="https://cornellion.vercel.app">cornellion.vercel.app</a>');
    expect(html.split('<br>')).toHaveLength(4);
  });
});
