import { describe, expect, it } from 'vitest';
import { Cpu, OPS, decode, encode, spell, usualControl, type Op } from './cpu';

/** Builds memory from lines such as 'ADD 29' and data by box number. */
const load = (lines: string[], data: Record<number, number> = {}): number[] => {
  const boxes = Array<number>(32).fill(0);
  lines.forEach((l, i) => {
    const [op, box] = l.split(' ');
    boxes[i] = encode(op as Op, Number(box ?? 0));
  });
  for (const [i, v] of Object.entries(data)) boxes[Number(i)] = v;
  return boxes;
};
const WAGES = ['LOAD 28', 'JUMP0 8', 'SUB 30', 'STORE 28', 'LOAD 31', 'ADD 29', 'STORE 31', 'JUMP 0', 'LOAD 31', 'OUT', 'HALT'];

describe('instructions', () => {
  it('fit one byte: three bits of what, five of where', () => {
    expect(encode('ADD', 29)).toBe(0b01111101);
    for (const op of OPS) for (const box of [0, 17, 31]) expect(decode(encode(op, box))).toEqual({ op, box });
    expect(spell(encode('OUT'))).toBe('OUT');
    expect(spell(0)).toBe('HALT');
  });
});

describe('the CPU', () => {
  it('takes two beats per instruction: fetch, then do', () => {
    const cpu = new Cpu(load(['LOAD 28', 'ADD 29', 'STORE 31', 'HALT'], { 28: 57, 29: 75 }));
    expect(cpu.beat()).toMatchObject({ signals: { fetch: true, aTakes: false }, box: 0, value: encode('LOAD', 28) });
    expect([cpu.line, spell(cpu.instruction), cpu.a]).toEqual([1, 'LOAD 28', 0]);
    expect(cpu.beat()).toMatchObject({ signals: { aTakes: true, fromAdder: false }, box: 28, value: 57 });
    expect(cpu.a).toBe(57);
    cpu.beat();
    expect(cpu.beat()).toMatchObject({ signals: { fromAdder: true }, box: 29, value: 132 });
    expect(cpu.run()).toBe(true);
    expect(cpu.boxes[31]).toBe(132);
    expect(cpu.beats).toBe(8);
    expect(cpu.beat()).toBeNull();
  });

  it.each([[42, 3, 126], [30, 5, 150], [0, 4, 0], [1, 255, 255]])('works out wages with a loop: %i x %i', (hours, rate, pay) => {
    const cpu = new Cpu(load(WAGES, { 28: hours, 29: rate, 30: 1 }));
    expect(cpu.run()).toBe(true);
    expect(cpu.tape).toEqual([pay]);
  });

  it('counts round from 0 to 255, and back', () => {
    const cpu = new Cpu(load(['SUB 30', 'OUT', 'ADD 30', 'OUT', 'HALT'], { 30: 1 }));
    cpu.run();
    expect(cpu.tape).toEqual([255, 0]);
  });

  it('gives up on a program that never stops', () => {
    const cpu = new Cpu(load(['JUMP 0']));
    expect(cpu.run(500)).toBe(false);
    expect(cpu.beats).toBe(500);
  });

  it('can change its own program, because a program is only numbers', () => {
    // Adds one to the instruction in box 3, turning LOAD 28 into LOAD 29.
    const cpu = new Cpu(load(['LOAD 3', 'ADD 30', 'STORE 3', 'LOAD 28', 'OUT', 'HALT'], { 28: 5, 29: 9, 30: 1 }));
    cpu.run();
    expect(cpu.tape).toEqual([9]);
  });

  it('obeys the control wiring it is given', () => {
    const cpu = new Cpu(load(['LOAD 28', 'ADD 29', 'OUT'], { 28: 1, 29: 2 }), (op) => ({ ...usualControl(op), fromAdder: false }));
    cpu.run();
    expect(cpu.tape).toEqual([2]);
  });

  it('can be worked by hand, and put back', () => {
    const cpu = new Cpu(load(['LOAD 28', 'ADD 29'], { 28: 57, 29: 75 }));
    cpu.beat({ fetch: true });
    const before = cpu.keep();
    cpu.beat({ fetch: true });
    expect(spell(cpu.instruction)).toBe('ADD 29');
    cpu.restore(before);
    expect(spell(cpu.instruction)).toBe('LOAD 28');
    cpu.beat({ aTakes: true });
    cpu.beat({ fetch: true });
    cpu.beat({ aTakes: true, fromAdder: true });
    expect(cpu.a).toBe(132);
    expect(cpu.line).toBe(2);
  });
});
