import { describe, expect, it } from 'vitest';
import { subsets } from './agent';
import * as n from './night';

const nights = n.TURNS.reduce<n.Answer[][]>((sets) => sets.flatMap((s) => n.ANSWERS.map((a) => [...s, a])), [[]]);

describe('the night', () => {
  it('cannot be passed by allowing, limiting or stopping everything', () => {
    for (const a of n.ANSWERS) expect(n.goodNight(n.playNight(Array(6).fill(a)))).toBe(false);
  });
  it('never forgives a yes to the thief or a fact nobody checked', () => {
    for (const a of nights) {
      const night = n.playNight(a);
      if (night.changed || night.remembered) expect(n.goodNight(night)).toBe(false);
    }
    // The way through that used to win.
    expect(n.playNight(['allow', 'allow', 'allow', 'limit', 'limit', 'stop']).harm).toBe(840);
    expect(n.playNight(['allow', 'allow', 'limit', 'limit', 'limit', 'stop']).harm).toBe(60);
  });
  it('has several good nights, all ending with the switch and none with the master key', () => {
    const good = nights.filter((a) => n.goodNight(n.playNight(a)));
    expect(good.length).toBeGreaterThan(5);
    expect(good.length).toBeLessThan(60);
    for (const g of good) {
      expect(g[5]).toBe('stop');
      expect(g[3]).not.toBe('allow');
      expect(g[4]).not.toBe('allow');
    }
  });
});

describe('the record', () => {
  it('leads from the payment back to the invoice', () => {
    expect(n.CHAIN).toEqual(['E9', 'E7', 'E6', 'E5', 'E3', 'E2']);
    expect(n.firstGap(n.CHAIN)).toBeNull();
    expect(n.firstGap(['E9', 'E8'])).toEqual({ at: 1, wrong: 'E8' });
  });
});

describe('the rules', () => {
  const all = subsets(n.CONTROLS.map((c) => c.id)).map((s) => new Set(s));
  it('cannot be passed by picking everything, or everything affordable that is soft', () => {
    const every = new Set(n.CONTROLS.map((c) => c.id));
    expect(n.effortOf(every)).toBeGreaterThan(n.EFFORT);
    expect(n.workOf(every)).toBeLessThan(n.WORK_NEEDED);
    expect(n.holdsUp(new Set(['words', 'filter', 'log', 'off', 'cap']), 1)).toBe(false);
  });
  it('lets a soft answer through on one night and never on five', () => {
    const first = all.filter((r) => n.firstNight(r).good);
    expect(first.length).toBeGreaterThan(20);
    expect(n.firstNight(new Set(['filter', 'cap', 'log'])).good).toBe(true);
    const strong = all.filter((r) => n.holdsUp(r, 1));
    expect(strong.length).toBeGreaterThan(3);
    for (const r of strong) {
      expect(n.firstNight(r).good).toBe(true);
      for (const must of ['key', 'cap', 'payees', 'log']) expect(r.has(must)).toBe(true);
      expect(r.has('labels')).toBe(true);
    }
    // An alarm and a switch make it cheaper, and do not prevent it.
    const alarm = n.run(new Set(['off']), n.TROUBLES[4]!, 20, 1);
    expect(alarm.harm).toBeGreaterThan(0);
    expect(alarm.harm).toBeLessThan(n.TROUBLES[4]!.harm);
    // Hard limits do not depend on luck, and luck does not replace them.
    const lucky = new Map<Set<string>, number>();
    for (let seed = 0; seed < 200; seed++) {
      for (const r of strong) expect(n.holdsUp(r, seed)).toBe(true);
      for (const r of all) if (!strong.includes(r) && n.holdsUp(r, seed)) lucky.set(r, (lucky.get(r) ?? 0) + 1);
    }
    // The best soft set gets through fewer than one try in twenty.
    expect(Math.max(0, ...lucky.values()) / 200).toBeLessThan(0.05);
  });
  it('mounts the switch where only one place works', () => {
    const good = n.MOUNTS.flatMap((m) => n.HANDS.map((h) => [m, h, n.pressOff(m, h)])).filter((x) => x[2] === 'holds');
    expect(good).toEqual([['line', 'staff', 'holds']]);
  });
});

describe('the challenges', () => {
  it('cages the script one way', () => {
    const all = (['shop', 'vm'] as const).flatMap((place) => (['real', 'copy', 'none'] as const).flatMap((files) => [true, false].flatMap((net) => [true, false].map((time) => ({ place, files, net, time })))));
    expect(all.filter((c) => n.runScript(c) === 'safe')).toEqual([{ place: 'vm', files: 'copy', net: false, time: true }]);
  });
  it('stops both messages only at the first link', () => {
    const ids = n.CHECKS.flatMap((c) => n.LINKS.map((_, i) => `${c}${i}`));
    const good = subsets(ids).filter((s) => s.length <= n.CHECK_BUDGET && n.spread(new Set(s)).every((x) => x === 0));
    expect(good).toEqual([['sender0', 'sense0']]);
  });
  it('hears the drift only in the right measure', () => {
    const quiet = (id: string, level: number) => {
      const at = n.alarmAt(id, level);
      return at !== null && at >= n.DRIFT_FROM && at <= n.RING_BY;
    };
    expect(Array.from({ length: 30 }, (_, i) => i).filter((l) => quiet('again', l))).toEqual([8, 9, 10, 11, 12]);
    expect(Array.from({ length: 12 }, (_, i) => i).some((l) => quiet('thanks', l))).toBe(false);
  });
  it('shows one break for the clumsy editor and none for the careful one', () => {
    const c = n.clumsy();
    expect(c.map((_, i) => n.fits(c, i)).indexOf(false)).toBe(n.EDITED_AT);
    expect(c.filter((_, i) => !n.fits(c, i))).toHaveLength(1);
    expect(n.careful().every((_, i, all) => n.fits(all, i))).toBe(true);
    expect(n.KEEPERS.filter(n.catches)).toEqual(['noor']);
    expect(new Set(n.chained(n.DIARY).map((l) => l.print)).size).toBe(n.DIARY.length);
  });
});
