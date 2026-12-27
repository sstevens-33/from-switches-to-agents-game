import { describe, expect, it } from 'vitest';
import type { CircuitPuzzle } from '../../board/activity';
import { explain, savedWires } from '../../board/activity';
import { placePins, shapeOf } from '../../board/parts';
import { routeWires } from '../../board/router';
import { toBits, toNumber, tryRows, type Wire } from '../../sim/circuit';
import { boxed, settleLogic, type LogicDef } from '../../sim/logic';
import * as c from './circuits';

const { loop, relay, and, or, not, nand, nandNot, nandAnd, nandOr, half, full, chain, xor, subtract } = c;
const PUZZLES: Record<string, CircuitPuzzle> = {
  loop, relay, and, or, not, nand, nandNot, nandAnd, nandOr, half, full, chain, xor, subtract,
};
const passes = (p: CircuitPuzzle, wires: readonly Wire[]) => tryRows(p.circuit, wires, p.rows).every((r) => r.ok);

describe.each(Object.entries(PUZZLES))('%s', (_, puzzle) => {
  it('is solved by its answer, and by nothing less', () => {
    expect(passes(puzzle, [])).toBe(false);
    expect(passes(puzzle, puzzle.solution)).toBe(true);
    puzzle.solution.forEach((w, i) => {
      expect(passes(puzzle, puzzle.solution.filter((_, k) => k !== i)), w.join(' to ')).toBe(false);
    });
  });

  it('only uses pins that exist, and routes without passing through parts', () => {
    const pins = placePins(puzzle.circuit.parts);
    const names = new Set(pins.map((p) => p.pin));
    const wires = [...puzzle.circuit.fixed, ...puzzle.solution];
    for (const pin of wires.flat()) expect(names.has(pin), pin).toBe(true);
    const blocks = puzzle.circuit.parts.map((p) => [p.x, p.y, shapeOf(p).w, shapeOf(p).h] as const);
    for (const [x, y, w, h] of blocks) expect(x >= 0 && y >= 0 && x + w <= 320 && y + h <= 180).toBe(true);
    const paths = routeWires({ width: 320, height: 180, blocks, pins: new Map(pins.map((p) => [p.pin, p])) }, wires);
    paths.forEach((path, i) => {
      for (let k = 0; k + 1 < path.length; k++) {
        const [[ax, ay], [bx, by]] = [path[k]!, path[k + 1]!];
        const crosses = blocks.some(
          ([x, y, w, h]) =>
            Math.max(ax, bx) > x + 2 && Math.min(ax, bx) < x + w - 2 && Math.max(ay, by) > y + 2 && Math.min(ay, by) < y + h - 2,
        );
        expect(crosses, wires[i]!.join(' to ')).toBe(false);
      }
    });
  });
});

describe('other answers', () => {
  it('accepts AND with the relays the other way round', () => {
    expect(passes(and, [['plus.p', 'relayB.arm'], ['relayB.on', 'relayA.arm'], ['relayA.on', 'lamp.a']])).toBe(true);
  });

  it('accepts a NAND wired as NOT with the other box', () => {
    expect(passes(nandNot, [['A.out', 'n2.a'], ['A.out', 'n2.b'], ['n2.out', 'lamp.in']])).toBe(true);
  });

  it('explains why the small switch cannot feed the sign directly', () => {
    const direct: Wire[] = [['battery.plus', 'S.a'], ['S.b', 'sign.a']];
    const results = tryRows(relay.circuit, direct, relay.rows);
    expect(results.map((r) => r.ok)).toEqual([true, false]);
    expect(explain(relay, relay.rows[1]!, results[1]!)).toMatch(/overheating/);
  });
});

describe('explanations', () => {
  const why = (p: CircuitPuzzle, wires: Wire[], row: number) => explain(p, p.rows[row]!, tryRows(p.circuit, wires, p.rows)[row]!);
  it('say what the machine did', () => {
    expect(why(and, [], 3)).toBe('With A on and B on, the lamp should be on. It is off.');
    expect(why(full, [], 7)).toBe('With A on, B on and C on, the 2s lamp should be on. It is off.');
    expect(why(chain, [], 2)).toBe('57 + 75 should be 132. The machine says 114.');
  });
});

it('ignores saved wires that no longer fit', () => {
  const saved = { wires: [['plus.p', 'relayA.arm'], ['plus.p', 'gone.x'], 'nonsense', [1, 2], ['plus.p']] };
  expect(savedWires(and.circuit, saved)).toEqual([['plus.p', 'relayA.arm']]);
  for (const bad of [undefined, null, 7, {}, { wires: {} }]) expect(savedWires(and.circuit, bad)).toEqual([]);
});

it('adds using nothing but the player\'s relays, all the way down', () => {
  // Every box is replaced by the circuit inside it, down to coils and contacts.
  const parts: Record<string, LogicDef> = {};
  const defs = (kind: string) => parts[kind.replace(/V$/, '')];
  const nested = (p: CircuitPuzzle, ins: Record<string, string>, outs: Record<string, string>): LogicDef => {
    const inIds = Object.values(ins);
    return {
      ins: Object.keys(ins),
      outs: Object.keys(outs),
      run: (values) => {
        const inputs = Object.fromEntries(inIds.map((id, i) => [id, values[i] === true]));
        const { on } = settleLogic(p.circuit.parts, [...p.circuit.fixed, ...p.solution], inputs, undefined, defs);
        return Object.values(outs).map((id) => on[id] === true);
      },
    };
  };
  const two = { a: 'A', b: 'B' };
  parts.nand = boxed(nand.circuit, nand.solution, two, { out: 'lamp' });
  parts.and = nested(nandAnd, two, { out: 'lamp' });
  parts.or = nested(nandOr, two, { out: 'lamp' });
  parts.half = nested(half, two, { sum: 'ones', carry: 'twos' });
  parts.full = nested(full, { ...two, cin: 'C' }, { sum: 'ones', cout: 'twos' });

  const { rolls, loaves } = c.PENN_ORDER;
  const { on } = settleLogic(
    chain.circuit.parts,
    [...chain.circuit.fixed, ...chain.solution],
    { ...toBits(c.A8, rolls), ...toBits(c.B8, loaves) },
    undefined,
    defs,
  );
  expect(toNumber(c.S8, on)).toBe(132);
});
