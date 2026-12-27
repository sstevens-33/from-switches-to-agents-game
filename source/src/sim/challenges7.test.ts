import { describe, expect, it } from 'vitest';
import * as l from './letters';
import { READY_NET } from './readyNet';

const old = l.written(l.OLD);
const fresh = l.written(l.NEW);
const learn = (seed: number, step: number, count: number, from: l.Lessons) => {
  const roll = l.dice(seed);
  const net = new l.Net(roll);
  for (let i = 0; i < count; i++) net.lesson(from, roll, step);
  return net;
};

describe('the challenges', () => {
  it('has one machine that memorized, one that learned and one that barely started', () => {
    const [a, b, c] = l.LEARNERS.map((m) => learn(9, m.step, m.lessons, l.lessons(old.slice(0, m.tickets)))) as [l.Net, l.Net, l.Net];
    const seen = old.slice(0, 25);
    expect(l.doubt(b, seen)).toBeLessThan(l.doubt(a, seen));
    expect(l.doubt(b, fresh)).toBeGreaterThan(2 * l.doubt(a, fresh));
    expect(l.doubt(c, seen)).toBeGreaterThan(5);
    expect(l.doubt(c, fresh) / l.doubt(c, seen)).toBeLessThan(1.3);
  });
  it('needs little chance for codes and some for ideas', () => {
    const net = l.unpack(READY_NET)!;
    const code = (heat: number) => [1, 2, 3].every((s) => l.finishCode(net, heat, l.dice(s)).every((x) => x === l.CODE.right));
    const ideas = (heat: number) => {
      const said = l.invent(net, heat, l.dice(1));
      return new Set(said).size >= l.WANT_DIFFERENT && said.filter(l.readable).length >= l.WANT_READABLE;
    };
    expect([0, 0.3].map(code)).toEqual([true, true]);
    expect([1.5, 2].map(code)).toEqual([false, false]);
    expect([0, 0.3].map(ideas)).toEqual([false, false]);
    expect([0.6, 0.9].map(ideas)).toEqual([true, true]);
    expect([1.5, 2].map(ideas)).toEqual([false, false]);
  });
});
