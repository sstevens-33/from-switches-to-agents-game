import { describe, expect, it } from 'vitest';
import * as l from './letters';
import { READY_NET } from './readyNet';

const old = l.written(l.OLD);
const fresh = l.written(l.NEW);
const data = l.lessons(old);
const learn = (seed: number, step: number, count: number, from = data) => {
  const roll = l.dice(seed);
  const net = new l.Net(roll);
  for (let i = 0; i < count; i++) net.lesson(from, roll, step);
  return net;
};
const best = l.doubt(new l.Counts(old, l.BEST_BACK), fresh);

describe('the shop’s tickets', () => {
  it('are the same every time, and all understood when tidy', () => {
    expect(l.tickets(5, 1)).toEqual(l.OLD.slice(0, 5));
    for (const t of l.OLD) expect(l.understand(t.meant), t.meant).not.toBeNull();
    expect(l.OLD.filter((t) => t.meant !== t.written).length).toBeGreaterThan(100);
  });
  it('can be looked up by customer and wording', () => {
    const one = l.OLD[0]!.meant;
    expect(l.lookUp(one)).toContain(one);
    expect(l.isReal(one)).toBe(true);
    expect(l.isReal('JO WANTS NINE CAKES')).toBe(false);
    expect(l.lookUp('NONSENSE')).toEqual([]);
  });
});

describe('counting', () => {
  it('gives chances that add up to one, even for a beginning never seen', () => {
    const c = new l.Counts(old, 3);
    for (const before of ['', 'PLEASE', 'QQQQ']) expect(c.chances(before).reduce((a, b) => a + b)).toBeCloseTo(1);
    expect(c.seen('QQQQ')).toBe(false);
  });
  it('is best at a middling look back, and gets worse on both sides', () => {
    const all = Array.from({ length: 8 }, (_, i) => l.doubt(new l.Counts(old, i + 1), fresh));
    expect(all.indexOf(Math.min(...all)) + 1).toBe(l.BEST_BACK);
    expect(all[0]).toBeGreaterThan(2 * best);
    expect(all[7]).toBeGreaterThan(best + 1);
    expect(all.filter((d) => d <= l.COUNT_PASS)).toHaveLength(1);
  });
  it('knows its old tickets better and better, the further it looks', () => {
    expect(l.doubt(new l.Counts(old, 8), old)).toBeLessThan(l.doubt(new l.Counts(old, 2), old));
  });
});

describe('the small network', () => {
  it('moves its settings the way calculus says', () => {
    // Compare one lesson with nudging a setting by hand.
    const one: l.Lessons = { before: data.before.slice(0, l.BACK), next: data.next.slice(0, 1) };
    const loss = (net: l.Net) => -Math.log(net.chances(l.LETTERS[one.before[l.BACK - 1]!]!)[one.next[0]!]!);
    for (const at of [3, 300, 5400, 6000, 7220]) {
      const [a, b, c] = [1, 2, 3].map(() => new l.Net(l.dice(4))) as [l.Net, l.Net, l.Net];
      a.p[at]! += 0.01;
      b.p[at]! -= 0.01;
      const slope = (loss(a) - loss(b)) / 0.02;
      const before = c.p[at]!;
      c.lesson(one, () => 0, 1, 1);
      expect(before - c.p[at]!).toBeCloseTo(slope, 2);
    }
  });
  it('survives being saved, and refuses a damaged save', () => {
    const net = learn(1, 0.3, 300);
    const text = l.pack(net);
    expect(text.length).toBeLessThan(11_000);
    expect(l.doubt(l.unpack(text)!, fresh)).toBeCloseTo(l.doubt(net, fresh), 1);
    for (const bad of [undefined, 7, '', 'a;b', '1,1,1,1,1;AAAA', text.slice(0, -40), `x${text}`]) expect(l.unpack(bad)).toBeNull();
  });
  it('writes both true and made-up messages', () => {
    for (const net of [l.unpack(READY_NET)!, learn(5, 0.3, l.TRAINING)]) {
      const said = l.claims(net, l.dice(1));
      expect(said).toHaveLength(5);
      expect(said.some((m) => l.isReal(m))).toBe(true);
      expect(said.filter((m) => !l.isReal(m)).length).toBeGreaterThan(1);
    }
  });

  it('still shows five messages when a model mostly copies the book', () => {
    const texts = l.tickets(20000, 1, 0).map((t) => t.meant).filter((m) => l.isReal(m)).slice(0, 60);
    const said = l.claims(new l.Counts(texts, 18), l.dice(2));
    expect(new Set(said).size).toBe(5);
  });
  it('always has something made up, even from a careful learner or a perfect copier', () => {
    const copier = new l.Counts(l.tickets(20000, 1, 0).map((t) => t.meant).filter((m) => l.isReal(m)).slice(0, 60), 18);
    const careful = learn(3, 0.1, l.TRAINING);
    for (const model of [copier, careful]) {
      for (let seed = 0; seed < 6; seed++) {
        const said = l.claims(model, l.dice(seed));
        expect(new Set(said).size).toBe(5);
        expect(said.filter((m) => !l.isReal(m)).length).toBeGreaterThanOrEqual(l.MADE_UP);
        expect(said.some((m) => l.isReal(m))).toBe(true);
        for (const m of said) expect(l.lookUp(m).length).toBeGreaterThan(0);
      }
    }
  });
});
