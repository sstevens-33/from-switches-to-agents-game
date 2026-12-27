import { describe, expect, it } from 'vitest';
import { Cpu } from '../../sim/cpu';
import { execute, explore, fewest, plain, runTogether, share, start, turn, type Access, type Keep } from '../../sim/os';
import * as p from '../ch2/programs';
import * as k from './cards';

const all = <T>(values: readonly T[], length: number): T[][] =>
  length ? all(values, length - 1).flatMap((rest) => values.map((v) => [v, ...rest])) : [[]];

describe('the instruction by instruction machine', () => {
  it('agrees with the circuit CPU on every program used here', () => {
    for (const job of [k.tomJob(k.READY), k.roseJob(k.READY), k.ovenJob(0)]) {
      const cpu = new Cpu(job.boxes);
      expect(cpu.run()).toBe(true);
      const boxes = [...job.boxes];
      const regs = { line: 0, a: 0 };
      const out: number[] = [];
      while (execute(plain(boxes), regs, out) === 'ran');
      expect(out, job.name).toEqual(cpu.tape);
      expect(out).toEqual(job.want);
    }
  });
  it("leaves Albert's card running for ever", () => {
    const albert = start(k.ALBERT_JOB);
    expect(turn(albert, Infinity)).toBe(false);
  });
});

describe('what was built before', () => {
  it('uses ready-made parts when a save has none', () => {
    expect(k.carried({})).toEqual(k.READY);
    expect(k.carried({ '2.wages': { program: [1, 2, 3] }, '3.penn': { card: 'PRINT NOTHING' } })).toEqual(k.READY);
    expect(k.carried({ '2.wages': 'junk', '3.penn': { card: 7 } })).toEqual(k.READY);
  });
  it("uses the player's own program and card when they work", () => {
    const own = [...p.wages.solution];
    // Adding in the other order still pays.
    [own[4], own[5]] = ['LOAD 29', 'ADD 31'];
    const card = 'PAY = (SUNDAY + HOURS + SUNDAY) × RATE\nPRINT PAY';
    const c = k.carried({ '2.wages': { program: p.program(own, p.wages.lines) }, '3.penn': { card } });
    expect([c.wagesOwn, c.cardOwn, c.card]).toEqual([true, true, card]);
  });
});

describe('take the machine back', () => {
  it('needs what was put away: the line and A, and no more', () => {
    for (const [line, a, boxes] of all([false, true], 3)) {
      const keep: Keep = { line: line!, a: a!, boxes: boxes! };
      expect(k.tryKeep(k.READY, keep).fault === null, JSON.stringify(keep)).toBe(line && a && !boxes);
    }
  });
  it('has turn lengths that are too short, right and too long', () => {
    const good = k.TURNS.filter((t) => k.trySlice(k.READY, t).fault === null);
    expect(good).toEqual([10, 20]);
    expect(k.trySlice(k.READY, 1).fault).toContain('changing hands');
    expect(k.trySlice(k.READY, 100).fault).toContain('bread burns');
    expect(k.trySlice(k.READY, Infinity).fault).toContain('never gave it back');
  });
  it('records who had the machine', () => {
    const run = share([k.tomJob(k.READY), k.roseJob(k.READY)], 50, { line: true, a: true, boxes: false });
    expect(run.slices[0]).toEqual({ who: 0, from: 0, length: 50 });
    expect(run.slices[1]).toMatchObject({ who: -1, length: 4 });
  });
});

describe('memory maps', () => {
  it('accepts any map that keeps the two apart', () => {
    expect(k.tryMap(k.READY, k.MAP_ANSWER).fault).toBeNull();
    expect(k.tryMap(k.READY, [7, 5, 2, 6, 4, 1]).fault).toBeNull();
    // Both may share the orders, which are the same and never written.
    expect(k.tryMap(k.READY, [1, 2, 3, 1, 2, 4]).fault).toBeNull();
  });
  it('rejects clashes', () => {
    expect(k.tryMap(k.READY, [1, 2, 3, 1, 2, 3]).fault).toContain('on top of');
    expect(k.tryMap(k.READY, [0, 2, 3, 4, 5, 6]).fault).toContain("Relay's own");
    expect(k.tryMap(k.READY, [1, 1, 3, 4, 5, 6]).fault).toContain('on top of');
    expect(k.tryMap(k.READY, [1, 2, null, 4, 5, 6]).fault).toContain('nowhere');
  });
  it('gives each program exactly what it needs', () => {
    const passing = all<Access>(['none', 'read', 'write'], 6).filter((r) => k.tryGuard(r).fault === null);
    expect(passing).toEqual([k.GUARD_NEEDS]);
    expect(k.tryGuard(k.GUARD_START).fault).toContain('price list now says 0');
    const fixed = k.tryGuard(k.GUARD_NEEDS);
    expect(fixed.stopped[2]).toEqual({ address: 16, wrote: true });
  });
  it('runs programs side by side', () => {
    const real = p.fill(k.READY.wages, p.wages.jobs[0]!.data);
    const table = { 0: { frame: 0, access: 'write' as const }, 1: { frame: 1, access: 'write' as const }, 3: { frame: 3, access: 'write' as const } };
    expect(runTogether(real, [{ name: 'Tom', table }], 5)[0]).toMatchObject({ halted: true, out: [k.tomPay], fault: null });
  });
});

describe('two hands, one jar', () => {
  it('can lose an order without a lock', () => {
    expect([...explore(k.RACE).counts.keys()].sort()).toEqual([1, 2]);
  });
  it('is safe only when both hold the lock from the first line to the last', () => {
    const positions = [null, 0, 1, 2];
    const locks = all(positions, 2).map(([take, give]) => ({ take: take!, give: give! }));
    const passing = all(locks, 2).filter((l) => k.tryLocks(l).fault === null);
    expect(passing).toEqual([k.LOCK_ANSWER]);
    expect(k.tryLocks([{ take: 0, give: null }, { take: 0, give: 2 }]).fault).toContain('for ever');
  });
});

describe('the monitor and the walls', () => {
  it('has one right way for each order', () => {
    expect(k.tryMonitor(k.MONITOR_ANSWER).fault).toBeNull();
    for (const order of k.ORDERS) {
      for (const how of ['real', 'monitor', 'ignore'] as const) {
        expect(k.tryMonitor({ ...k.MONITOR_ANSWER, [order.id]: how }).fault === null, `${order.id} ${how}`).toBe(how === k.MONITOR_ANSWER[order.id]);
      }
    }
  });
  it('fits one virtual machine, in the right place', () => {
    const passing = all<k.Wall>(['none', 'process', 'machine'], 3).filter((w) => k.tryWalls(w).fault === null);
    expect(passing).toEqual([[...k.WALL_ANSWER]]);
  });
});

describe('challenges', () => {
  it('starts stuck and can be made safe', () => {
    expect(k.tryOrder(k.COOK_FIRST).fault).not.toBeNull();
    expect(k.tryOrder(k.ORDER_ANSWER).fault).toBeNull();
  });
  it('can be done in seven fetches', () => {
    expect(fewest(k.REQUESTS, k.SWAP_FRAMES)).toBe(7);
  });
});
