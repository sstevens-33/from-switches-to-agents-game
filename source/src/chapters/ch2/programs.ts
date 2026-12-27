// The programs of chapter 2: what each must do, what is already written, and one answer.
import { Cpu, decode, encode, type Control, type Op } from '../../sim/cpu';
import { BOXES } from '../../sim/words';

/** One line of a program: its number as the machine sees it, or null while it is blank. */
export type Program = readonly (number | null)[];

export interface Job {
  /** Such as 'Tom: 42 hours at 3'. */
  label: string;
  /** What is in the named boxes when the program starts. */
  data: Readonly<Record<number, number>>;
  /** What must be printed, in order. */
  print: readonly number[];
}

export interface ProgramPuzzle {
  /** Boxes that hold numbers, with their names. */
  names: Readonly<Record<number, string>>;
  /** What is written at the start. */
  start: readonly string[];
  /** How many lines the player can fill. */
  lines: number;
  /** The program may use no more lines than this. */
  most?: number;
  jobs: readonly Job[];
  solution: readonly string[];
}

export const write = (line: string): number | null => {
  if (!line) return null;
  const [op, box] = line.split(' ');
  return encode(op as Op, Number(box ?? 0));
};
export const program = (lines: readonly string[], length = lines.length): Program =>
  Array.from({ length }, (_, i) => write(lines[i] ?? ''));

/** The program and its numbers, side by side in the same boxes. */
export function fill(lines: Program, data: Job['data']): number[] {
  const boxes = Array<number>(BOXES).fill(0);
  lines.forEach((l, i) => (boxes[i] = l ?? 0));
  for (const [box, value] of Object.entries(data)) boxes[Number(box)] = value;
  return boxes;
}

export interface JobResult {
  ok: boolean;
  stopped: boolean;
  print: number[];
  beats: number;
}

export function runJob(lines: Program, job: Job, control?: Control): JobResult {
  const cpu = new Cpu(fill(lines, job.data), control);
  const stopped = cpu.run();
  const ok = stopped && cpu.tape.length === job.print.length && job.print.every((n, i) => cpu.tape[i] === n);
  return { ok, stopped, print: cpu.tape, beats: cpu.beats };
}

export const used = (lines: Program): number => lines.filter((l) => l !== null).length;

/** Reads a program out of a save, or returns undefined if it is not one. */
export function savedProgram(saved: unknown, length: number): Program | undefined {
  const list = (saved as { program?: unknown } | undefined)?.program;
  if (!Array.isArray(list)) return undefined;
  const byte = (n: unknown) => (Number.isInteger(n) && (n as number) >= 0 && (n as number) < 256 ? (n as number) : null);
  return Array.from({ length }, (_, i) => byte(list[i]));
}

export const sum: ProgramPuzzle = {
  names: { 28: 'MON', 29: 'TUE', 30: 'WED' },
  start: [],
  lines: 6,
  jobs: [
    { label: 'Tom: 8, 9 and 7', data: { 28: 8, 29: 9, 30: 7 }, print: [24] },
    { label: 'Rose: 10, 10 and 12', data: { 28: 10, 29: 10, 30: 12 }, print: [32] },
  ],
  solution: ['LOAD 28', 'ADD 29', 'ADD 30', 'OUT', 'HALT'],
};

export const countdown: ProgramPuzzle = {
  names: { 28: 'START', 29: 'ONE' },
  start: ['LOAD 28', 'OUT', 'SUB 29'],
  lines: 8,
  jobs: [
    { label: 'Start at 5', data: { 28: 5, 29: 1 }, print: [5, 4, 3, 2, 1] },
    { label: 'Start at 3', data: { 28: 3, 29: 1 }, print: [3, 2, 1] },
  ],
  solution: ['LOAD 28', 'OUT', 'SUB 29', 'JUMP0 5', 'JUMP 1', 'HALT'],
};

const pay = (who: string, hours: number, rate: number): Job => ({
  label: `${who}: ${hours} hours at ${rate}`,
  data: { 28: hours, 29: rate, 30: 1, 31: 0 },
  print: [hours * rate],
});

export const wages: ProgramPuzzle = {
  names: { 28: 'HOURS', 29: 'RATE', 30: 'ONE', 31: 'PAY' },
  start: ['LOAD 28', 'JUMP0 8', 'SUB 30', 'STORE 28', '', '', '', '', 'LOAD 31', 'OUT', 'HALT'],
  lines: 11,
  jobs: [pay('Tom', 42, 3), pay('Rose', 30, 5), pay('Albert', 0, 4)],
  solution: [
    'LOAD 28', 'JUMP0 8', 'SUB 30', 'STORE 28',
    'LOAD 31', 'ADD 29', 'STORE 31', 'JUMP 0',
    'LOAD 31', 'OUT', 'HALT',
  ],
};

export const shorter: ProgramPuzzle = {
  names: { 28: 'TRAYS', 29: 'SPARE' },
  start: ['LOAD 28', ...Array<string>(7).fill('ADD 28'), 'OUT', 'HALT'],
  lines: 10,
  most: 8,
  jobs: [
    { label: '3 trays', data: { 28: 3 }, print: [24] },
    { label: '11 trays', data: { 28: 11 }, print: [88] },
  ],
  solution: ['LOAD 28', 'ADD 28', 'STORE 29', 'ADD 29', 'STORE 29', 'ADD 29', 'OUT', 'HALT'],
};

const bags = (buns: number, size: number): Job => ({
  label: `${buns} buns, ${size} to a bag`,
  data: { 28: buns, 29: size, 30: 1, 31: 0 },
  print: [buns / size],
});

export const endless: ProgramPuzzle = {
  names: { 28: 'BUNS', 29: 'SIZE', 30: 'ONE', 31: 'BAGS' },
  start: [
    'LOAD 28', 'JUMP0 8', 'SUB 29', 'STORE 29',
    'LOAD 31', 'ADD 30', 'STORE 31', 'JUMP 0',
    'LOAD 31', 'OUT', 'HALT',
  ],
  lines: 11,
  jobs: [bags(24, 6), bags(10, 5), bags(0, 6)],
  solution: [
    'LOAD 28', 'JUMP0 8', 'SUB 29', 'STORE 28',
    'LOAD 31', 'ADD 30', 'STORE 31', 'JUMP 0',
    'LOAD 31', 'OUT', 'HALT',
  ],
};

// ---- Near and far ----

export const NEAR_SPOTS = 4;
export const FAR_COST = 10;

/** How often each box is visited while a job runs, for instructions and for numbers. */
export function visits(lines: Program, job: Job): { order: number[]; count: number[] } {
  const cpu = new Cpu(fill(lines, job.data));
  const order: number[] = [];
  while (!cpu.stopped && cpu.beats < 6000) {
    const { op } = decode(cpu.instruction);
    const beat = cpu.beat()!;
    if (beat.signals.fetch || ['LOAD', 'STORE', 'ADD', 'SUB'].includes(op)) order.push(beat.box);
  }
  const count = Array<number>(BOXES).fill(0);
  for (const box of order) count[box]!++;
  return { order, count };
}

export const cost = (count: readonly number[], near: ReadonlySet<number>): number =>
  count.reduce((sum, n, box) => sum + n * (near.has(box) ? 1 : FAR_COST), 0);

/** The best that any choice of near boxes could do. */
export function bestCost(count: readonly number[]): number {
  const top = count.map((n, box) => [n, box] as const).sort((a, b) => b[0] - a[0]).slice(0, NEAR_SPOTS);
  return cost(count, new Set(top.map(([, box]) => box)));
}
