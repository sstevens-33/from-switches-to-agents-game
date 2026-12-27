import { describe, expect, it } from 'vitest';
import * as m from './mind';

describe('pieces', () => {
  it('fuses a pair wherever it stands', () => {
    expect(m.fuse(['T', 'H', 'E', 'T', 'H'], 'T', 'H')).toEqual(['TH', 'E', 'TH']);
    expect(m.fuse(['A', 'A', 'A'], 'A', 'A')).toEqual(['AA', 'A']);
  });
  it('never loses a letter', () => {
    for (const l of m.LINES) expect(m.cut(l, m.bestPairs()).join('')).toBe(l);
  });
  it('is reached by common pairs, and missed by rare ones', () => {
    expect(m.countPieces(m.bestPairs())).toBeLessThanOrEqual(m.MOST_PIECES);
    expect(m.countPieces([['T', 'H'], ['L', 'O'], ['A', 'F'], ['N', 'O'], ['A', 'D'], ['F', 'O'], ['M', 'O']])).toBeGreaterThan(m.MOST_PIECES);
    const [everyday, odd] = m.TRY_WORDS.map((w) => m.cut(w, m.bestPairs()).length);
    expect(odd).toBeGreaterThan(2 * everyday! - 1);
  });
});

describe('bets', () => {
  it('punish a letter with no chips without limit', () => {
    expect(m.betDoubt(m.BETS[1]!, [10, 0, 0, 0])).toBe(Infinity);
  });
  it('pass when they follow what was seen and keep one chip back', () => {
    expect(m.allBets([[3, 3, 3, 1], [9, 0, 0, 1], [4, 5, 0, 1]])).toBeLessThanOrEqual(m.BET_PASS);
    expect(m.allBets([[4, 3, 2, 1], [8, 0, 0, 2], [4, 4, 0, 2]])).toBeLessThanOrEqual(m.BET_PASS);
    expect(m.allBets([[3, 3, 2, 2], [3, 3, 2, 2], [3, 3, 2, 2]])).toBeGreaterThan(m.BET_PASS);
  });
});

describe('many hands', () => {
  const works = m.CLOCKS.flatMap((clock) => m.WORKERS.flatMap((workers) => (['layer', 'sums'] as const).map((split) => ({ clock, workers, split }))));
  const good = works.filter((w) => m.heatOf(w) <= m.HEAT_LIMIT && m.timeOf(w) <= m.TIME_LIMIT);
  it('is never solved by one fast worker or by handing out whole layers', () => {
    expect(good.length).toBeGreaterThan(2);
    expect(good.every((w) => w.workers >= 8 && w.split === 'sums')).toBe(true);
    expect(m.heatOf({ clock: 5, workers: 1, split: 'sums' })).toBeGreaterThan(m.HEAT_LIMIT);
  });
  it('leaves the lone step no faster with more workers', () => {
    expect(m.partsOf({ clock: 1, workers: 64, split: 'sums' })[2]).toBe(m.partsOf({ clock: 1, workers: 1, split: 'sums' })[2]);
  });
});

describe('which words matter', () => {
  it('has exactly one set of three looks that reads both messages', () => {
    const n = m.ATTEND_WORDS.length;
    const good: number[][] = [];
    for (let a = 0; a < n; a++)
      for (let b = a + 1; b < n; b++)
        for (let c = b + 1; c < n; c++) if (m.MESSAGES.every((q) => m.reads(new Set([a, b, c]), q.clue) === q.means)) good.push([a, b, c]);
    expect(good).toEqual([[m.CAKE_AT, m.BOX_AT, m.CLUE_AT]]);
  });
});

describe('the window', () => {
  it('has exactly one choice that fits and answers both questions', () => {
    const good: string[][] = [];
    for (let k = 0; k < 2 ** m.SHEETS.length; k++) {
      const ids = m.SHEETS.filter((_, i) => (k >> i) & 1).map((s) => s.id);
      const view = new Set(ids);
      const said = m.answers(view);
      if (m.filled(view) <= m.WINDOW && said.order.good && said.missing.good) good.push(ids);
    }
    expect(good).toEqual([['last', 'hours', 'honest']]);
  });
});
