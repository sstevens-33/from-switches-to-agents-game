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

// Kept apart from letters.test.ts so the training runs side by side.
describe('training at a good step', () => {
  it.each([[0.1, 1], [0.1, 2], [0.3, 1], [0.3, 2], [0.3, 3]])('beats counting with step %s, seed %s', (step, seed) => {
    expect(l.doubt(learn(seed, step, l.TRAINING), fresh)).toBeLessThan(best);
  });
});
