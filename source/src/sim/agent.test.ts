import { describe, expect, it } from 'vitest';
import * as a from './agent';

describe('the loop', () => {
  it('works with one wiring only, and explains every other', () => {
    const all = a.PLACES.flatMap((request) => a.PLACES.flatMap((result) => a.PLACES.map((answer) => ({ request, result, answer }))));
    const good = all.filter((w) => a.runJob(w).verdict === 'done');
    expect(good).toEqual([{ request: 'tools', result: 'window', answer: 'customer' }]);
    expect(new Set(all.map((w) => a.runJob(w).verdict)).size).toBe(6);
  });
  it('stops in time without cutting real jobs short', () => {
    const good = Array.from({ length: a.MOST_STEPS }, (_, i) => i + 1).filter((n) => a.evening(n, 'hand').good);
    expect(good).toEqual([7, 8, 9, 10, 11, 12]);
    expect(good.some((n) => a.evening(n, 'claim').good)).toBe(false);
  });
});

describe('tools', () => {
  it('pays for the shared plug only when everybody has it', () => {
    const fit: number[][][] = [];
    for (const x of a.subsets([0, 1, 2])) for (const y of a.subsets([0, 1, 2, 3])) if (a.daysFor(new Set(x), new Set(y)).total <= a.DAYS) fit.push([x, y]);
    expect(fit).toEqual([[[0, 1, 2], [0, 1, 2, 3]]]);
    expect(a.daysFor(new Set(), new Set()).total).toBe(12);
  });
  it('has one safe set that does every job', () => {
    const good = a.subsets(a.OFFERS.map((o) => o.id)).filter((s) => {
      const r = a.letIn(new Set(s));
      return !r.missing.length && !r.leak && !r.greedy;
    });
    expect(good).toEqual([['stock', 'diary', 'plain']]);
  });
});

describe('looking things up', () => {
  const all = a.CUTS.flatMap((cut) => a.TAKES.flatMap((take) => [true, false].map((current) => ({ cut, take, current }))));
  const outcomes = (s: a.Lookup) => a.QUESTIONS.map((_, i) => a.lookUp(s, i).found);
  it('needs pages, two of them, from the current edition', () => {
    expect(all.filter((s) => outcomes(s).every((f) => f === 'right'))).toEqual([{ cut: 'pages', take: 2, current: true }]);
  });
  it('fails for the reason it gives', () => {
    expect(outcomes({ cut: 'books', take: 2, current: true })).toContain('full');
    expect(outcomes({ cut: 'pages', take: 2, current: false })[0]).toBe('old');
    expect(outcomes({ cut: 'pages', take: 1, current: true })[2]).toBe('missing');
    expect(outcomes({ cut: 'pages', take: 4, current: true })).toContain('full');
    expect(outcomes({ cut: 'lines', take: 4, current: true })).toContain('nameless');
  });
  it('remembers only what is lasting, safe and sourced', () => {
    const good = a.subsets(a.FACTS.map((f) => f.id)).filter((s) => {
      const t = a.tomorrow(new Set(s));
      return !t.wrong.length && !t.missed.length;
    });
    expect(good).toEqual([['nuts', 'seven', 'phone']]);
    expect(good[0]).toHaveLength(a.SLOTS);
  });
});

describe('testing', () => {
  it('passes a month only with both fixes that match the failures', () => {
    const pairs = a.subsets(a.FIXES.map((f) => f.id)).filter((s) => s.length <= a.FIX_LIMIT);
    for (let seed = 0; seed < 50; seed++) {
      const good = pairs.filter((s) => a.share(a.trial(a.MONTH, new Set(s), seed)) >= a.PASS_MARK);
      expect(good).toEqual([['date', 'ask']]);
    }
  });
  it('shows that one test job proves little', () => {
    const none = new Set<string>();
    const lucky = Array.from({ length: 200 }, (_, s) => a.share(a.trial(1, none, s))).filter((x) => x === 1).length;
    expect(lucky).toBeGreaterThan(150);
    const twenty = Array.from({ length: 200 }, (_, s) => a.share(a.trial(20, none, s)));
    expect(twenty.filter((x) => x >= a.PASS_MARK).length).toBeLessThan(20);
    expect(new Set(twenty).size).toBeGreaterThan(4);
  });
  it('leaves one sensible leash', () => {
    const all = a.DUTIES.reduce<a.Leash[]>((sets, d) => sets.flatMap((s) => a.MAY.map((m) => ({ ...s, [d.id]: m }))), [{}]);
    const good = all.filter((l) => a.month(l).good);
    expect(good).toEqual([{ hours: 'alone', book: 'alone', order: 'ask', refund: 'ask', mail: 'ask' }]);
  });
  it('matches each job to the simplest way that does it', () => {
    const all = a.TASKS.reduce<Record<string, a.Way>[]>((sets, t) => sets.flatMap((s) => a.WAYS.map((w) => ({ ...s, [t.id]: w }))), [{}]);
    const good = all.filter((w) => a.priceOf(w) <= a.PENCE && a.TASKS.every((t) => t.right[w[t.id]!] >= a.TASK_GOAL[t.id]));
    expect(good).toEqual([{ bills: 'program', post: 'path', fault: 'agent' }]);
  });
});
