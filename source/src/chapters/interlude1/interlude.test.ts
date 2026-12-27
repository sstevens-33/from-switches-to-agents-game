import { describe, expect, it } from 'vitest';
import { RIGHT_RULES, ROWS, hear, misdelivered, output, type Notice, type Pair, type Rules, type Store } from '../../sim/desktop';
import { LEVELS, build } from './activities';

const pairs: Pair[] = (['on1', 'on0'] as const).flatMap((kind) => (['side', 'row'] as const).map((join) => ({ kind, join })));

describe('a NAND from transistors', () => {
  it('works with exactly one choice of pairs', () => {
    const good = pairs.flatMap((top) => pairs.filter((bottom) => ROWS.every(([a, b]) => output(top, bottom, a, b) === (a && b ? 0 : 1))).map((bottom) => [top, bottom]));
    expect(good).toEqual([[{ kind: 'on0', join: 'side' }, { kind: 'on1', join: 'row' }]]);
  });
  it('names shorts and loose ends', () => {
    expect(output({ kind: 'on1', join: 'side' }, { kind: 'on1', join: 'row' }, true, true)).toBe('short');
    expect(output({ kind: 'on1', join: 'row' }, { kind: 'on1', join: 'row' }, false, true)).toBe('floating');
  });
});

describe('the counter', () => {
  it('takes only transistors on a chip', () => {
    expect(build('transistor', 'chip').wrong).toBeNull();
    for (const [s, p] of [['relay', 'boards'], ['relay', 'chip'], ['transistor', 'boards']] as const) expect(build(s, p).wrong).not.toBeNull();
  });
  it('has one way in at each level of the zoom', () => {
    for (const level of LEVELS.slice(0, 4)) expect(level.spots.filter((s) => s.into)).toHaveLength(1);
    expect(LEVELS[4]!.spots.every((s) => s.into)).toBe(true);
    expect(LEVELS.at(-1)!.spots).toHaveLength(0);
  });
});

describe('keys and clicks', () => {
  it('loses nothing only with an interrupt and a queue', () => {
    for (const notice of ['after', 'look', 'interrupt'] as Notice[]) {
      for (const store of ['now', 'note', 'queue'] as Store[]) {
        const heard = hear(notice, store);
        expect(heard.lost.length === 0, `${notice} ${store}: lost ${heard.lost}`).toBe(notice === 'interrupt' && store === 'queue');
      }
    }
    expect(hear('interrupt', 'queue').answered).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
  it('delivers to the right window only with front, raise and focus', () => {
    const passing: Rules[] = [];
    for (const click of ['front', 'first', 'all'] as const) {
      for (const raise of ['raise', 'stay'] as const) {
        for (const keys of ['clicked', 'pointer', 'front', 'all'] as const) if (!misdelivered({ click, raise, keys })) passing.push({ click, raise, keys });
      }
    }
    // With clicked windows brought forward, "last clicked" and "front" are the same window.
    expect(passing).toEqual([RIGHT_RULES, { ...RIGHT_RULES, keys: 'front' }]);
  });
});
