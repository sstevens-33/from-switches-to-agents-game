import { describe, expect, it } from 'vitest';
import * as s from './search';

describe('the word list', () => {
  it('finds the pages holding every word', () => {
    const list = s.index(s.PAGES);
    expect(s.search(list, s.QUERY)).toEqual(['bakery', 'diary', 'watches']);
    expect(s.search(list, ['rye', 'trains'])).toEqual([]);
    expect(list.get('rye')!.filter((id) => id === 'watches')).toHaveLength(1);
  });
  it('matches the pages that are ranked', () => {
    expect([...s.RANKED]).toEqual(s.search(s.index(s.PAGES), s.QUERY));
  });
});

describe('ranking', () => {
  it('is fooled by repeated words, then by empty pages', () => {
    expect(s.rank('words', s.LINKS)[0]).toBe('watches');
    expect(s.rank('links', s.LINKS)[0]).toBe('bakery');
    const farmed = [...s.LINKS, ...s.FARM];
    expect(s.rank('links', farmed)[0]).toBe('watches');
    expect(s.rank('weighted', farmed)[0]).toBe('bakery');
    expect(s.score(farmed, 'watches', true)).toBe(0);
  });
});

describe('dealing the reading', () => {
  it('can finish in time', () => {
    expect(s.goodDeal()).toHaveLength(s.PILE.length);
    expect(s.finishTime(s.goodDeal())).toBeLessThanOrEqual(s.DEADLINE);
  });
  it('cannot if one machine does it all, or two share it', () => {
    expect(s.finishTime(s.PILE.map(() => 0))).toBeGreaterThan(s.DEADLINE);
    expect(s.finishTime(s.PILE.map((_, i) => i % 2))).toBeGreaterThan(s.DEADLINE);
  });
});

describe('machines that die', () => {
  const morning = (copies: number) => {
    let shelf = s.newShelf(copies);
    while (shelf.dead < s.DEATHS.length) {
      shelf = s.die(shelf);
      for (let b = s.waiting(shelf); b !== null && s.survivors(shelf, b).length; b = s.waiting(shelf)) {
        shelf = s.hand(shelf, s.survivors(shelf, b)[0]!);
      }
    }
    return shelf;
  };
  it('loses pages with one or two copies, and none with three', () => {
    for (const copies of [1, 2]) {
      expect(s.lost(morning(copies)).length).toBeGreaterThan(0);
      expect(s.allRead(morning(copies))).toBe(false);
    }
    expect(s.lost(morning(3))).toEqual([]);
    expect(s.allRead(morning(3))).toBe(true);
  });
  it('has room for three copies and not for four', () => {
    expect([1, 2, 3, 4].filter(s.fits)).toEqual([1, 2, 3]);
  });
  it('only hands work to a live machine that holds a copy', () => {
    const shelf = s.die(s.newShelf(3));
    expect(s.waiting(shelf)).toBe(2);
    expect(s.hand(shelf, 0)).toBe(shelf);
    expect(s.hand(shelf, 2)).toBe(shelf);
    expect(s.hand(shelf, 3).worker[2]).toBe(3);
  });
});
