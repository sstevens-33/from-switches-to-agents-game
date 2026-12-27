import { describe, expect, it } from 'vitest';
import type { CircuitPuzzle } from '../../board/activity';
import { explain } from '../../board/activity';
import { placePins } from '../../board/parts';
import { settle, toBits, toNumber, tryRows, type Inputs, type Wire } from '../../sim/circuit';
import { CPU_PARTS, CPU_WIRES, Cpu, OPS, usualControl } from '../../sim/cpu';
import { NandNet } from '../../sim/netlist';
import { WORDS } from '../../sim/words';
import * as c from './circuits';
import * as p from './programs';

const { keep, latch, bit, register, total, pick, control } = c;
const BOARDS: Record<string, CircuitPuzzle> = { keep, latch, bit, register, total, pick, control };
const attempt = (b: CircuitPuzzle, wires: readonly Wire[]) => tryRows(b.circuit, wires, b.rows, b.inOrder);
const passes = (b: CircuitPuzzle, wires: readonly Wire[]) => attempt(b, wires).every((r) => r.ok);

describe.each(Object.entries(BOARDS))('%s', (_, board) => {
  it('is solved by its answer, and by nothing less', () => {
    expect(passes(board, [])).toBe(false);
    expect(passes(board, board.solution)).toBe(true);
    board.solution.forEach((w, i) => {
      expect(passes(board, board.solution.filter((_, k) => k !== i)), w.join(' to ')).toBe(false);
    });
  });
  it('only uses pins that exist', () => {
    const names = new Set(placePins(board.circuit.parts).map((x) => x.pin));
    for (const pin of [...board.circuit.fixed, ...board.solution].flat()) expect(names.has(pin), pin).toBe(true);
  });
});

describe('other answers, and failures that explain themselves', () => {
  const why = (b: CircuitPuzzle, wires: readonly Wire[]) => {
    const results = attempt(b, wires);
    const i = results.findIndex((r) => !r.ok);
    return explain(b, b.rows[i]!, results[i]!);
  };
  it('accepts the classic one-bit cell without a NOT', () => {
    const wires = bit.solution.filter((w) => !w.some((pin) => pin.startsWith('not.')));
    expect(passes(bit, [...wires, ['n1.out', 'n2.a']])).toBe(true);
  });
  it('accepts the latch with its buttons on the other screws', () => {
    expect(passes(latch, [['SET.out', 'n1.b'], ['n2.out', 'n1.a'], ['CLEAR.out', 'n2.a'], ['n1.out', 'n2.b'], ['n1.out', 'lamp.in']])).toBe(true);
  });
  it('says what the machine did', () => {
    expect(why(keep, [['P.out', 'or.a'], ['or.out', 'lamp.in']])).toBe('Let go: the lamp should be on, not off.');
    expect(why(register, register.solution.slice(1))).toBe('Turn the crank: the cells should say 57, not 56.');
    expect(why(total, [['cards.out', 'adder.b'], ['adder.sum', 'adder.a'], ['reg.q', 'screen.in']])).toMatch(/waits for the beat/);
    expect(why(control, [])).toBe('With the instruction LOAD, the A takes lamp should be on. It is off.');
  });
  it('cannot be fooled by showing the adder instead of the register', () => {
    const wires = total.solution.filter((w) => w[1] !== 'screen.in');
    expect(passes(total, [...wires, ['adder.sum', 'screen.in']])).toBe(false);
  });
});

describe('looking inside', () => {
  // A box and the board inside it must agree, whatever the box remembers.
  it.each(['latch', 'bit', 'cell'])('%s: the board inside holds what the box holds', (kind) => {
    const inside = c.WORKSHOP[kind]!;
    const wires = inside.solution;
    for (const held of [0, 1]) {
      let reading = settle(inside.circuit, wires, {});
      let inputs: Inputs = {};
      for (const set of inside.recall!([held])) {
        inputs = { ...inputs, ...set };
        reading = settle(inside.circuit, wires, inputs, reading);
      }
      expect(reading.on.lamp, `${kind} holding ${held}`).toBe(held === 1);
    }
  });
  it('a register opens with the number it holds', () => {
    let reading = settle(register.circuit, register.solution, {});
    for (const set of c.WORKSHOP.accumulator!.recall!([132])) reading = settle(register.circuit, register.solution, { ...toBits(c.D8, 132), ...set }, reading);
    expect(toNumber(c.Q8, reading.on)).toBe(132);
  });
});

const PROGRAMS: Record<string, p.ProgramPuzzle> = {
  sum: p.sum, countdown: p.countdown, wages: p.wages, shorter: p.shorter, endless: p.endless,
};
describe.each(Object.entries(PROGRAMS))('program %s', (name, puzzle) => {
  const answer = p.program(puzzle.solution, puzzle.lines);
  it('starts unsolved, and its answer does every job', () => {
    const start = p.program(puzzle.start, puzzle.lines);
    const solves = (lines: p.Program) =>
      puzzle.jobs.every((j) => p.runJob(lines, j).ok) && p.used(lines) <= (puzzle.most ?? Infinity);
    expect(solves(start)).toBe(false);
    expect(solves(answer)).toBe(true);
    expect(puzzle.solution.length).toBeLessThanOrEqual(puzzle.lines);
  });
  it('fits beside its numbers in 32 boxes', () => {
    expect(puzzle.lines).toBeLessThanOrEqual(28);
    for (const j of puzzle.jobs) for (const box of Object.keys(j.data)) expect(puzzle.names[Number(box)], name).toBeDefined();
  });
});

describe('programs', () => {
  const wages = p.program(p.wages.solution);
  it('the wages program and its numbers take 15 boxes', () => {
    expect(p.used(wages) + Object.keys(p.wages.names).length).toBe(15);
  });
  it('accepts a loop over the rate instead of the hours', () => {
    const other = ['LOAD 29', 'JUMP0 8', 'SUB 30', 'STORE 29', 'LOAD 31', 'ADD 28', 'STORE 31', 'JUMP 0', 'LOAD 31', 'OUT', 'HALT'];
    expect(p.wages.jobs.every((j) => p.runJob(p.program(other), j).ok)).toBe(true);
  });
  it('the broken one really never stops, and one line mends it', () => {
    expect(p.runJob(p.program(p.endless.start), p.endless.jobs[0]!).stopped).toBe(false);
    expect(p.endless.start.filter((l, i) => l !== p.endless.solution[i])).toHaveLength(1);
  });
  it('ignores saved programs that make no sense', () => {
    expect(p.savedProgram(undefined, 3)).toBeUndefined();
    expect(p.savedProgram({ program: 'x' }, 3)).toBeUndefined();
    expect(p.savedProgram({ program: [60, 'x', 999, 1] }, 3)).toEqual([60, null, null]);
  });
});

it('near and far: the busiest boxes are in the loop', () => {
  const { order, count } = p.visits(p.program(p.wages.solution), p.wages.jobs[0]!);
  expect(count.reduce((a, b) => a + b)).toBe(order.length);
  // The hours and the pay are each visited twice on every round.
  expect(count[28]).toBeGreaterThan(80);
  expect(count[9]).toBe(1);
  const best = p.bestCost(count);
  expect(best).toBeLessThan(p.cost(count, new Set([8, 9, 10, 30])) * 0.9);
  expect(p.cost(count, new Set([28, 31, 0, 1]))).toBeLessThanOrEqual(best * 1.02);
});

it("the player's control wiring runs the CPU, right or wrong", () => {
  const mine = c.controlFrom(control.solution);
  for (const op of OPS) expect(mine(op)).toEqual(usualControl(op));
  const job = p.wages.jobs[0]!;
  const lines = p.program(p.wages.solution);
  expect(p.runJob(lines, job, mine).ok).toBe(true);
  const broken = c.controlFrom(control.solution.filter((w) => w[1] !== 'boxTakes.in'));
  expect(p.runJob(lines, job, broken).ok).toBe(false);
});

it('the CPU runs the wages program on nothing but NANDs, all the way down', () => {
  const net = new NandNet(c.WORKSHOP);
  const gate = (kind: string, ...ins: number[]) => net.part(kind, ins)[0]!;
  const not = (a: number) => gate('not', a);
  const and = (...ins: number[]) => ins.reduce((a, b) => gate('and', a, b));
  const or = (...ins: number[]) => ins.reduce((a, b) => gate('or', a, b));
  const choose = (a: number, b: number, s: number) => or(and(a, not(s)), and(b, s));
  const wide = (a: number[], f: (bit: number, i: number) => number) => a.map(f);
  /** A cell that keeps its digit unless 'take' is on. */
  const hold = (d: number, take: number, beat: number) => {
    const q = net.net();
    net.join(net.part('cell', [choose(q, d, take), beat])[0]!, q);
    return q;
  };
  /** All eight, or all 32, combinations of some address lines. */
  const lines = (code: number[]) => {
    const no = code.map(not);
    return Array.from({ length: 2 ** code.length }, (_, n) => and(...code.map((b, i) => ((n >> i) & 1 ? b : no[i]!))));
  };

  // Numbers are lists of digits, smallest first, one for each output pin of the CPU circuit.
  const one = net.net();
  const pins: Record<string, number[]> = { 'beat.out': [net.net()] };
  for (const { id, kind } of CPU_PARTS) {
    const def = WORDS[kind];
    const outs = def?.outs ?? (kind === 'not1' ? { out: 1 } : kind === 'control' ? { fetch: 1, aTakes: 1, fromAdder: 1, minus: 1, boxTakes: 1, jump: 1, print: 1, stop: 1, takeLine: 1 } : {});
    for (const [name, width] of Object.entries(outs)) pins[`${id}.${name}`] = Array.from({ length: width }, () => net.net());
  }
  const hear = (pin: string) => pins[CPU_WIRES.find((w) => w[1] === pin)![0]]!;
  const drive = (pin: string, bits: number[]) => bits.forEach((b, i) => net.join(b, pins[pin]![i]!));
  // A loader, used once before the start: its own way into the boxes.
  const nets = (n: number) => Array.from({ length: n }, () => net.net());
  const [loading, loadBeat, loadBox, loadByte] = [net.net(), net.net(), nets(5), nets(8)];
  // What a latch holds at power-on is luck, so real CPUs have a reset line too.
  const running = not(loading);
  for (const { id, kind } of CPU_PARTS) {
    const at = (name: string) => hear(`${id}.${name}`);
    const beat = pins['beat.out']![0]!;
    if (/^take|^reg/.test(kind)) {
      const take = kind === 'reg1' ? one : or(at('take')[0]!, loading);
      drive(`${id}.q`, wide(at('d'), (d) => hold(and(d, running), take, beat)));
    }
    else if (/^choose/.test(kind)) drive(`${id}.out`, wide(at('a'), (a, i) => choose(a, at('b')[i]!, at('pick')[0]!)));
    else if (kind === 'next5' || kind === 'addsub8') {
      let carry = kind === 'next5' ? one : at('minus')[0]!;
      drive(`${id}.sum`, wide(at('a'), (a, i) => {
        const b = kind === 'next5' ? 0 : gate('xor', at('b')[i]!, at('minus')[0]!);
        const [sum, out] = net.part('full', [a, b, carry]);
        carry = out!;
        return sum!;
      }));
    } else if (kind === 'split') {
      drive('split.box', at('all').slice(0, 5));
      drive('split.op', at('all').slice(5));
    } else if (kind === 'isZero') drive('zero.out', [not(or(...at('a')))]);
    else if (kind === 'not1') drive('flip.out', [not(at('a')[0]!)]);
    else if (kind === 'memory') {
      const picked = lines(wide(at('box'), (b, i) => choose(b, loadBox[i]!, loading)));
      const data = wide(at('d'), (d, i) => choose(d, loadByte[i]!, loading));
      const take = or(at('take')[0]!, loading);
      const memoryBeat = or(beat, loadBeat);
      const memory = picked.map((line) => wide(data, (d) => hold(d, and(line, take), memoryBeat)));
      drive('memory.q', wide(at('d'), (_, i) => or(...memory.map((box, n) => and(box[i]!, picked[n]!)))));
    } else if (kind === 'control') {
      const doing = at('doing')[0]!;
      const op = lines(at('op')).map((l) => and(l, doing));
      // The player's own control wiring, unpacked like everything else.
      const wired = (id: string): number => {
        const from = control.solution.find((w) => w[1] === id)![0];
        const code = /^codes\.o(\d)$/.exec(from);
        if (code) return op[Number(code[1])]!;
        const [box] = from.split('.');
        return gate('or', wired(`${box}.a`), wired(`${box}.b`));
      };
      for (const id of ['aTakes', 'fromAdder', 'minus', 'boxTakes']) drive(`control.${id}`, [wired(`${id}.in`)]);
      const jump = or(op[5]!, and(op[6]!, at('zero')[0]!));
      const fetch = not(doing);
      drive('control.jump', [jump]);
      drive('control.fetch', [fetch]);
      drive('control.takeLine', [or(fetch, jump)]);
      drive('control.print', [op[7]!]);
      drive('control.stop', [op[0]!]);
    }
  }
  net.finish();
  net.set(one, 1);
  const value = (bits: number[]) => bits.reduce((sum, b, i) => sum + net.get(b) * 2 ** i, 0);

  const boxes = p.fill(p.program(p.wages.solution), { 28: 4, 29: 3, 30: 1, 31: 0 });
  const settled = () => expect(net.settle()).toBe(true);
  settled();
  net.set(loading, 1);
  boxes.forEach((byte, box) => {
    loadBox.forEach((n, i) => net.set(n, (box >> i) & 1));
    loadByte.forEach((n, i) => net.set(n, (byte >> i) & 1));
    settled();
    for (const up of [1, 0]) (net.set(loadBeat, up), settled());
  });
  const beat = pins['beat.out']![0]!;
  for (const up of [1, 0]) (net.set(beat, up), settled());
  net.set(loading, 0);
  settled();
  // The codex says 'about ten thousand'.
  expect(net.size).toBeGreaterThan(9000);
  expect(net.size).toBeLessThan(11000);
  const cpu = new Cpu(boxes);
  expect([value(pins['line.q']!), value(pins['a.q']!), value(pins['doing.q']!)]).toEqual([0, 0, 0]);
  const tape: number[] = [];
  for (let i = 0; i < 400 && !net.get(pins['control.stop']![0]!); i++) {
    if (net.get(pins['control.print']![0]!)) tape.push(value(pins['a.q']!));
    for (const up of [1, 0]) {
      net.set(beat, up);
      settled();
    }
    cpu.beat();
    expect([value(pins['line.q']!), value(pins['a.q']!), value(pins['instruction.q']!)]).toEqual([cpu.line, cpu.a, cpu.instruction]);
  }
  expect(tape).toEqual([12]);
});
