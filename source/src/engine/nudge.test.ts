import { expect, it } from 'vitest';
import { Nudge } from './nudge';

it('offers once after two quiet minutes', () => {
  const n = new Nudge(0);
  expect(n.tick(119_000)).toBe(false);
  expect(n.tick(1_000)).toBe(true);
  expect(n.tick(500_000)).toBe(false);
});

it('waits again after real progress, and ignores changes that do not help', () => {
  const n = new Nudge(0.25);
  n.tick(100_000);
  n.update(0.25);
  n.update(0.1);
  expect(n.tick(20_000)).toBe(true);
  n.update(0.5);
  expect(n.tick(100_000)).toBe(false);
  n.rest();
  expect(n.tick(100_000)).toBe(false);
  expect(n.tick(20_000)).toBe(true);
});
