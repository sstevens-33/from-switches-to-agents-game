// What an operating system does, small enough to watch: hand out turns, translate addresses,
// keep programs apart, and let them share without losing anything.
import { decode } from './cpu';

/** The two numbers a paused program needs to carry on: where it was, and what it held. */
export interface Regs {
  line: number;
  a: number;
}

export interface Memory {
  /** Null means the hardware refused. */
  read(address: number): number | null;
  write(address: number, value: number): boolean;
}

export type Stepped = 'ran' | 'halted' | 'fault';

export interface Fault {
  address: number;
  wrote: boolean;
}

/** One instruction of chapter 2's machine. A refused address stops it before anything changes. */
export function execute(memory: Memory, regs: Regs, out: number[]): Stepped | Fault {
  const byte = memory.read(regs.line);
  if (byte === null) return { address: regs.line, wrote: false };
  const { op, box } = decode(byte);
  const next = (regs.line + 1) & 31;
  if (op === 'HALT') return 'halted';
  if (op === 'OUT') out.push(regs.a);
  else if (op === 'STORE') {
    if (!memory.write(box, regs.a)) return { address: box, wrote: true };
  } else if (op === 'LOAD' || op === 'ADD' || op === 'SUB') {
    const value = memory.read(box);
    if (value === null) return { address: box, wrote: false };
    regs.a = (op === 'LOAD' ? value : op === 'ADD' ? regs.a + value : regs.a - value) & 255;
  }
  regs.line = op === 'JUMP' || (op === 'JUMP0' && regs.a === 0) ? box : next;
  return 'ran';
}

export const plain = (boxes: number[]): Memory => ({
  read: (at) => boxes[at] ?? 0,
  write: (at, value) => ((boxes[at] = value), true),
});

// ---- Taking turns ----

export interface Job {
  id: string;
  name: string;
  /** The program and its numbers, as chapter 2 lays them out. */
  boxes: readonly number[];
  /** What it must print. Null for a program that never gets there. */
  want: readonly number[] | null;
  /** The step of time at which it asks to run. */
  arrives?: number;
}

export interface Running {
  job: Job;
  boxes: number[];
  regs: Regs;
  out: number[];
  halted: boolean;
  /** When it printed its last number and stopped. */
  finished: number | null;
}

export const start = (job: Job): Running => ({ job, boxes: [...job.boxes], regs: { line: 0, a: 0 }, out: [], halted: false, finished: null });
export const right = (p: Running): boolean => p.halted && p.job.want !== null && p.out.join() === p.job.want.join();

/** What to put away when a program loses the machine. */
export interface Keep {
  line: boolean;
  a: boolean;
  boxes: boolean;
}

/** Instructions lost to copying, each time the machine changes hands. */
export const COST = { line: 2, a: 2, boxes: 64 } as const;
export const switchCost = (keep: Keep): number => (keep.line ? COST.line : 0) + (keep.a ? COST.a : 0) + (keep.boxes ? COST.boxes : 0);

export interface Slice {
  /** Index into the jobs, or -1 while the machine is changing hands. */
  who: number;
  from: number;
  length: number;
}

export interface Shared {
  programs: Running[];
  slices: Slice[];
  time: number;
}

/**
 * Round robin: each waiting program gets 'turn' instructions, then the timer rings. With no timer
 * ('turn' is Infinity) a program keeps the machine until it stops by itself.
 */
export function share(jobs: readonly Job[], turn: number, keep: Keep, limit = 4000): Shared {
  const programs = jobs.map(start);
  const slices: Slice[] = [];
  const queue: number[] = [];
  /** The one set of registers in the machine. */
  const cpu: Regs = { line: 0, a: 0 };
  let time = 0;
  let last = -1;
  const arrived = new Set<number>();
  const admit = () =>
    jobs.forEach((j, i) => {
      if (!arrived.has(i) && (j.arrives ?? 0) <= time) (arrived.add(i), queue.push(i));
    });
  const done = () => programs.every((p) => p.halted || p.job.want === null);
  admit();
  while (time < limit && !done()) {
    const who = queue.shift();
    if (who === undefined) {
      time++;
      admit();
      continue;
    }
    const p = programs[who]!;
    if (who !== last) {
      const cost = switchCost(keep);
      if (cost && last >= 0) slices.push({ who: -1, from: time, length: cost });
      if (last >= 0) time += cost;
      // What is put away comes back. What is not is simply whatever the last program left there.
      if (keep.line) cpu.line = p.regs.line;
      if (keep.a) cpu.a = p.regs.a;
    }
    const from = time;
    for (let i = 0; i < turn && !p.halted && time < limit; i++) {
      const what = execute(plain(p.boxes), cpu, p.out);
      time++;
      if (what !== 'ran') (p.halted = true), (p.finished = time);
    }
    p.regs = { ...cpu };
    slices.push({ who, from, length: time - from });
    last = who;
    admit();
    if (!p.halted) queue.push(who);
  }
  return { programs, slices, time };
}

/** One turn given by hand, as the scheduler. Returns false if the program never gave the machine back. */
export function turn(p: Running, length: number, limit = 3000): boolean {
  for (let i = 0; i < Math.min(length, limit); i++) {
    if (p.halted) return true;
    if (execute(plain(p.boxes), p.regs, p.out) !== 'ran') p.halted = true;
  }
  return p.halted || length <= limit;
}

// ---- Whose box is it? ----

export const PAGE = 8;
export type Access = 'write' | 'read' | 'none';

/** A program's page table: which real frame each of its pages is in, and what it may do there. */
export type Table = Readonly<Record<number, { frame: number; access: Access }>>;

/** Turns a program's own address into a real one, or null if the table does not allow it. */
export function translate(table: Table, address: number, writing: boolean): number | null {
  const entry = table[Math.floor(address / PAGE)];
  if (!entry || entry.access === 'none' || (writing && entry.access !== 'write')) return null;
  return entry.frame * PAGE + (address % PAGE);
}

export const paged = (real: number[], table: Table): Memory => ({
  read: (at) => {
    const to = translate(table, at, false);
    return to === null ? null : (real[to] ?? 0);
  },
  write: (at, value) => {
    const to = translate(table, at, true);
    if (to === null) return false;
    real[to] = value;
    return true;
  },
});

export interface Process {
  name: string;
  table: Table;
}
export interface Ended {
  name: string;
  out: number[];
  halted: boolean;
  fault: Fault | null;
}

/** Runs programs against one real memory, a few instructions each in turn. */
export function runTogether(real: number[], processes: readonly Process[], slice: number, limit = 4000): Ended[] {
  const state = processes.map((p) => ({ name: p.name, memory: paged(real, p.table), regs: { line: 0, a: 0 }, out: [] as number[], halted: false, fault: null as Fault | null }));
  for (let time = 0; time < limit; ) {
    const live = state.filter((s) => !s.halted && !s.fault);
    if (!live.length) break;
    for (const s of live) {
      for (let i = 0; i < slice && !s.halted && !s.fault; i++, time++) {
        const what = execute(s.memory, s.regs, s.out);
        if (what === 'halted') s.halted = true;
        else if (what !== 'ran') s.fault = what as Fault;
      }
    }
  }
  return state.map(({ name, out, halted, fault }) => ({ name, out, halted, fault }));
}

// ---- Two hands, one jar ----

/** 'take' and 'give' name a lock. 'load', 'add' and 'store' work on the one shared count. */
export type Line = 'load' | 'add' | 'store' | `take ${string}` | `give ${string}`;

export interface Jar {
  at: number[];
  a: number[];
  count: number;
  /** Who holds each lock. */
  held: Record<string, number>;
}

export const jar = (programs: number): Jar => ({ at: Array(programs).fill(0), a: Array(programs).fill(0), count: 0, held: {} });

/** True if this program could do its next line now. */
export function ready(programs: readonly (readonly Line[])[], state: Jar, who: number): boolean {
  const line = programs[who]![state.at[who]!];
  if (line === undefined) return false;
  return !line.startsWith('take ') || state.held[line.slice(5)] === undefined;
}

/** Does one line. Returns a new state. */
export function deal(programs: readonly (readonly Line[])[], state: Jar, who: number): Jar {
  const next: Jar = { at: [...state.at], a: [...state.a], count: state.count, held: { ...state.held } };
  if (!ready(programs, state, who)) return next;
  const line = programs[who]![state.at[who]!]!;
  next.at[who]!++;
  if (line === 'load') next.a[who] = state.count;
  else if (line === 'add') next.a[who] = state.a[who]! + 1;
  else if (line === 'store') next.count = state.a[who]!;
  else if (line.startsWith('take ')) next.held[line.slice(5)] = who;
  else if (next.held[line.slice(5)] === who) delete next.held[line.slice(5)];
  return next;
}

export const finished = (programs: readonly (readonly Line[])[], state: Jar): boolean => programs.every((p, i) => state.at[i] === p.length);
export const stuck = (programs: readonly (readonly Line[])[], state: Jar): boolean =>
  !finished(programs, state) && programs.every((_, i) => !ready(programs, state, i));

export interface Explored {
  /** Every final count, with one order of turns that gives it. */
  counts: Map<number, number[]>;
  /** An order of turns after which nobody can move, if there is one. */
  stuck: number[] | null;
}

/** Tries every possible order of turns. The programs are tiny, so this is quick. */
export function explore(programs: readonly (readonly Line[])[]): Explored {
  const found: Explored = { counts: new Map(), stuck: null };
  const seen = new Set<string>();
  const walk = (state: Jar, turns: number[]) => {
    const key = JSON.stringify(state);
    if (seen.has(key)) return;
    seen.add(key);
    if (finished(programs, state)) {
      if (!found.counts.has(state.count)) found.counts.set(state.count, turns);
      return;
    }
    if (stuck(programs, state)) {
      found.stuck ??= turns;
      return;
    }
    programs.forEach((_, i) => ready(programs, state, i) && walk(deal(programs, state, i), [...turns, i]));
  };
  walk(jar(programs.length), []);
  return found;
}

// ---- Too little memory ----

export interface Paging {
  frames: (string | null)[];
  /** How many requests have been met. */
  at: number;
  /** Times a page had to be fetched. */
  loads: number;
}

export const paging = (frames: number): Paging => ({ frames: Array(frames).fill(null), at: 0, loads: 0 });

/**
 * Meets requests until one needs a page sent out, or all are done. 'out' is the frame to empty
 * for the request now waiting.
 */
export function fetch(requests: readonly string[], state: Paging, out: number | null = null): Paging {
  const next: Paging = { frames: [...state.frames], at: state.at, loads: state.loads };
  if (out !== null && next.at < requests.length) {
    next.frames[out] = requests[next.at]!;
    next.at++;
    next.loads++;
  }
  for (; next.at < requests.length; next.at++) {
    const page = requests[next.at]!;
    if (next.frames.includes(page)) continue;
    const free = next.frames.indexOf(null);
    if (free < 0) break;
    next.frames[free] = page;
    next.loads++;
  }
  return next;
}

/** The fewest fetches possible: always send out the page wanted furthest ahead (Belady). */
export function fewest(requests: readonly string[], frames: number): number {
  let state = fetch(requests, paging(frames));
  while (state.at < requests.length) {
    const next = state.frames.map((p) => {
      const i = requests.indexOf(p!, state.at);
      return i < 0 ? Infinity : i;
    });
    state = fetch(requests, state, next.indexOf(Math.max(...next)));
  }
  return state.loads;
}
