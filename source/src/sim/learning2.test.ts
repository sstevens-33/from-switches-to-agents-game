import { describe, expect, it } from 'vitest';
import * as l from './letters';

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

describe('training at a poor step', () => {
  it.each([0.01, 0.03, 1, 3])('does not beat counting with step %s', (step) => {
    expect(l.doubt(learn(1, step, l.TRAINING), fresh)).toBeGreaterThan(best);
  });
});
