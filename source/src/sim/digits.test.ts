import { describe, expect, it } from 'vitest';
import * as d from './digits';

const score = (ids: readonly string[]) => d.rightByNeuron(d.trained(d.dealt(new Set(ids)))).filter(Boolean).length;
const everyHand = d.STACKS.slice(0, 8).map((s) => s.id);

describe('a rule of pixels', () => {
  it('can pass the morning, but never the whole afternoon', () => {
    let passed = 0;
    let best = 0;
    let sum = 0;
    for (let a = 0; a < 200; a++) {
      for (let b = a; b < 200; b++) {
        const rule = new Array<number>(d.CELLS).fill(0);
        rule[a >> 1] = a % 2 ? -1 : 1;
        rule[b >> 1] = b % 2 ? -1 : 1;
        if (!d.rightByRule(rule, d.MORNING).every(Boolean)) continue;
        const right = d.rightByRule(rule, d.AFTERNOON).filter(Boolean).length;
        passed++;
        sum += right;
        best = Math.max(best, right);
      }
    }
    expect(passed).toBeGreaterThan(50);
    expect(best).toBeLessThan(d.AFTERNOON.length);
    expect(sum / passed / d.AFTERNOON.length).toBeLessThan(0.85);
  });
  it('has an answer the game can show', () => {
    const rule = d.exampleRule();
    expect(d.rightByRule(rule, d.MORNING).every(Boolean)).toBe(true);
    expect(d.rightByRule(rule, d.AFTERNOON).filter(Boolean).length).toBeLessThan(d.PASS);
  });
});

describe('one neuron', () => {
  it('reads new slips once it has seen every hand', () => {
    expect(score(everyHand)).toBeGreaterThanOrEqual(d.PASS);
    expect(d.neuronProblem(new Set(everyHand))).toBeNull();
  });
  it('learns badly from a lopsided pile, and says why', () => {
    expect(d.neuronProblem(new Set())).toBe('nothing');
    expect(d.neuronProblem(new Set(everyHand.slice(0, 4)))).toBe('one-sided');
    expect(score(everyHand.slice(0, 4))).toBe(24);
    expect(d.neuronProblem(new Set(['three-neat', 'other-neat', 'three-more', 'three-again']))).toBe('hands');
    expect(d.neuronProblem(new Set([...everyHand.filter((id) => !id.includes('shaky')), 'three-tom', 'other-tom']))).toBe('labels');
  });
  it('moves its weights towards the right answer', () => {
    const n = d.newNeuron();
    const slip = d.STACKS[0]!.slips[0]!;
    const before = d.sure(n, slip.ink);
    d.teach(n, slip);
    expect(d.sure(n, slip.ink)).toBeGreaterThan(before);
  });
});
