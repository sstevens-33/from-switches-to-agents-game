import { describe, expect, it } from 'vitest';
import { settle, toBits, toNumber, tryRows, type Circuit, type Wire } from './circuit';
import { boxed, settleLogic, LOGIC } from './logic';

const bench: Circuit = {
  level: 'electric',
  parts: [
    { id: 'bat', kind: 'battery' },
    { id: 's', kind: 'smallSwitch' },
    { id: 't', kind: 'switch' },
    { id: 'l', kind: 'lamp' },
    { id: 'm', kind: 'lamp' },
    { id: 'sign', kind: 'sign' },
    { id: 'r', kind: 'relay' },
    { id: 'q', kind: 'relay' },
  ],
  fixed: [],
};
const run = (wires: Wire[], inputs = {}, before?: ReturnType<typeof settle>) => settle(bench, wires, inputs, before);

describe('electric level', () => {
  const loop: Wire[] = [
    ['bat.plus', 's.a'],
    ['s.b', 'l.a'],
    ['l.b', 'bat.minus'],
  ];

  it('needs a closed loop, and reports which way current runs', () => {
    expect(run(loop).on.l).toBe(false);
    const lit = run(loop, { s: true });
    expect(lit.on.l).toBe(true);
    expect(lit.fault).toBeNull();
    expect(lit.flow.every((amps) => amps > 0.1 && amps < 0.13)).toBe(true);
    expect(run(loop.slice(0, 2), { s: true }).on.l).toBe(false);
  });

  it('works whichever way round the parts are wired', () => {
    const reversed = loop.map(([a, b]) => [b, a] as const);
    const lit = run(reversed, { s: true });
    expect(lit.on.l).toBe(true);
    expect(lit.flow.every((amps) => amps < 0)).toBe(true);
  });

  it('shares voltage between lamps in series, and not in parallel', () => {
    const series = run([['bat.plus', 'l.a'], ['l.b', 'm.a'], ['m.b', 'bat.minus'], ['m.b', 'sign.a'], ['m.a', 'sign.b']]);
    expect(series.on.m).toBe(false);
    const parallel = run([['bat.plus', 'l.a'], ['l.b', 'bat.minus'], ['bat.plus', 'm.a'], ['m.b', 'bat.minus']]);
    expect(parallel.on).toMatchObject({ l: true, m: true });
  });

  it('spots a short circuit and an overloaded switch', () => {
    expect(run([['bat.plus', 'bat.minus']]).fault).toEqual({ kind: 'short' });
    const direct: Wire[] = [['bat.plus', 's.a'], ['s.b', 'sign.a'], ['sign.b', 'bat.minus']];
    expect(run(direct, { s: true }).fault).toEqual({ kind: 'overload', part: 's' });
    expect(run(direct).fault).toBeNull();
  });

  const coil: Wire[] = [['bat.plus', 's.a'], ['s.b', 'r.coilA'], ['r.coilB', 'bat.minus']];

  it('moves the arm between the resting and the working contact', () => {
    const both: Wire[] = [
      ...coil,
      ['bat.plus', 'r.arm'],
      ['r.on', 'sign.a'],
      ['sign.b', 'bat.minus'],
      ['r.off', 'l.a'],
      ['l.b', 'bat.minus'],
    ];
    expect(run(both).on).toMatchObject({ r: false, sign: false, l: true });
    const pulled = run(both, { s: true });
    expect(pulled.on).toMatchObject({ r: true, sign: true, l: false });
    expect(pulled.fault).toBeNull();
  });

  it('buzzes when a relay cuts its own power', () => {
    const buzzer: Wire[] = [['bat.plus', 'r.arm'], ['r.off', 'r.coilA'], ['r.coilB', 'bat.minus']];
    expect(run(buzzer).fault).toEqual({ kind: 'unstable' });
  });

  it('remembers when a relay holds itself on', () => {
    const latch: Wire[] = [...coil, ['bat.plus', 'r.arm'], ['r.on', 'r.coilA']];
    expect(run(latch).on.r).toBe(false);
    const pressed = run(latch, { s: true });
    expect(run(latch, {}, pressed).on.r).toBe(true);
  });

  it('chains relays: one can drive another', () => {
    const chain: Wire[] = [...coil, ['bat.plus', 'r.arm'], ['r.on', 'q.coilA'], ['q.coilB', 'bat.minus']];
    expect(run(chain, { s: true }).on).toMatchObject({ r: true, q: true });
  });
});

describe('logic level', () => {
  const parts = [
    { id: 'S', kind: 'input' },
    { id: 'R', kind: 'input' },
    { id: 'n1', kind: 'nand' },
    { id: 'n2', kind: 'nand' },
    { id: 'Q', kind: 'output' },
  ];

  it('treats an unconnected input as off', () => {
    const out = settle({ level: 'logic', parts, fixed: [['n1.out', 'Q.in']] }, [], {});
    expect(out.on.Q).toBe(true);
  });

  it('accepts wires drawn from either end', () => {
    const out = settleLogic(parts, [['Q.in', 'S.out']], { S: true });
    expect(out.on.Q).toBe(true);
    expect(out.flow).toEqual([-1]);
  });

  it('lets two crossed NANDs hold a bit (needed in chapter 2)', () => {
    const latch: Circuit = {
      level: 'logic',
      parts,
      fixed: [['S.out', 'n1.a'], ['n2.out', 'n1.b'], ['R.out', 'n2.a'], ['n1.out', 'n2.b'], ['n1.out', 'Q.in']],
    };
    const set = settle(latch, [], { S: false, R: true });
    expect(set.on.Q).toBe(true);
    const held = settle(latch, [], { S: true, R: true }, set);
    expect(held.on.Q).toBe(true);
    const reset = settle(latch, [], { S: true, R: false }, held);
    expect(settle(latch, [], { S: true, R: true }, reset).on.Q).toBe(false);
  });

  it('reports a loop that never settles', () => {
    const ring: Circuit = { level: 'logic', parts, fixed: [['n1.out', 'n1.a'], ['n1.out', 'n1.b']] };
    expect(settle(ring, [], {}).fault).toEqual({ kind: 'unstable' });
  });

  it('boxes a circuit so it can be used as a part', () => {
    const not: Circuit = { level: 'logic', parts: [parts[0]!, parts[2]!, parts[4]!], fixed: [] };
    const wires: Wire[] = [['S.out', 'n1.a'], ['S.out', 'n1.b'], ['n1.out', 'Q.in']];
    const mine = boxed(not, wires, { a: 'S' }, { out: 'Q' });
    for (const a of [false, true]) expect(mine.run([a], [])).toEqual(LOGIC.not!.run([a], []));
  });

  it('judges rows by behaviour', () => {
    const wire: Circuit = { level: 'logic', parts, fixed: [] };
    const rows = [
      { set: { S: false }, want: { Q: false } },
      { set: { S: true }, want: { Q: true } },
    ];
    expect(tryRows(wire, [['S.out', 'Q.in']], rows).map((r) => r.ok)).toEqual([true, true]);
    expect(tryRows(wire, [], rows).map((r) => r.ok)).toEqual([true, false]);
  });
});

it('converts between switches and numbers', () => {
  const bits = ['a', 'b', 'c', 'd'];
  for (let n = 0; n < 16; n++) expect(toNumber(bits, toBits(bits, n))).toBe(n);
  expect(toBits(bits, 6)).toEqual({ a: false, b: true, c: true, d: false });
});
