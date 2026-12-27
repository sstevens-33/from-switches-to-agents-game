// Chapter 4's puzzles as data and checks, without any screen code.
import { compile, isFault } from '../../sim/compiler';
import {
  PAGE,
  execute,
  explore,
  paged,
  right,
  runTogether,
  share,
  type Access,
  type Fault,
  type Job,
  type Keep,
  type Line,
  type Process,
  type Shared,
  type Table,
} from '../../sim/os';
import { BOXES } from '../../sim/words';
import * as p from '../ch2/programs';
import * as k3 from '../ch3/cards';

/** Green on black, 1969. */
export const THEME = { dark: '#06160c', mid: '#17492a', metal: '#66d685', light: '#dcffdc' };

// ---- The programs: chapter 2's wages loop and chapter 3's card, the player's own where they work ----

export interface Carried {
  /** Chapter 2's wages loop. */
  wages: p.Program;
  wagesOwn: boolean;
  /** Chapter 3's card. */
  card: string;
  cardOwn: boolean;
}
export const READY: Carried = { wages: p.program(p.wages.solution, p.wages.lines), wagesOwn: false, card: k3.NEW_CARD, cardOwn: false };

/** True if a program prints every wage right and stays in its own pages: 0, 1 and 3. */
function sound(wages: p.Program): boolean {
  const table: Table = { 0: { frame: 0, access: 'write' }, 1: { frame: 1, access: 'write' }, 3: { frame: 3, access: 'write' } };
  return p.wages.jobs.every((job) => {
    const real = p.fill(wages, job.data);
    const [end] = runTogether(real, [{ name: '', table }], 6000);
    return end!.halted && end!.out.join() === job.print.join();
  });
}

/** What the player built earlier, falling back to ready-made parts. Saves are never trusted. */
export function carried(creations: Record<string, unknown>): Carried {
  const own = p.savedProgram(creations['2.wages'], p.wages.lines);
  const card = (creations['3.penn'] as { card?: unknown } | undefined)?.card;
  const wagesOwn = own !== undefined && sound(own);
  const cardOwn = typeof card === 'string' && card.length <= 200 && k3.tryCard(card).ok;
  return { wages: wagesOwn ? own : READY.wages, wagesOwn, card: cardOwn ? card : READY.card, cardOwn };
}

const TOM = k3.BAKERS[0]!;
const ROSE = k3.BAKERS[1]!;

export function tomJob(c: Carried): Job {
  const job = p.wages.jobs[0]!;
  return { id: 'tom', name: "TOM'S WEEK", boxes: p.fill(c.wages, job.data), want: job.print };
}
export function roseJob(c: Carried): Job {
  const code = k3.mustCompile(k3.lines(c.card), ROSE.values);
  return { id: 'rose', name: "ROSE'S CARD", boxes: p.fill(code.lines, code.data), want: [k3.newPay(ROSE)] };
}
/** The bug from chapter 2's challenge: it takes from SIZE instead of BUNS, so it never ends. */
export const ALBERT_JOB: Job = { id: 'albert', name: "ALBERT'S CARD", boxes: p.fill(p.program(p.endless.start, p.endless.lines), p.endless.jobs[0]!.data), want: null };

export function ovenJob(arrives: number): Job {
  const code = compile(['HEAT = LOW + EXTRA', 'PRINT HEAT'], { LOW: 180, EXTRA: 40 });
  if (isFault(code)) throw new Error(code.message);
  return { id: 'oven', name: 'OVEN CARD', boxes: p.fill(code.lines, code.data), want: [220], arrives };
}
export const tomPay = TOM.values.HOURS! * TOM.values.RATE!;

// ---- Take the machine back ----

/** Instructions in one turn by hand, when there is a timer. */
export const HAND_TURN = 120;

// ---- Remember where it was ----

export const KEEP_TURN = 50;
export const KEEP_LIMIT = 1600;

export function tryKeep(c: Carried, keep: Keep): { run: Shared; fault: string | null } {
  const run = share([tomJob(c), roseJob(c), ALBERT_JOB], KEEP_TURN, keep);
  const [tom, rose] = run.programs;
  const wrong = [tom!, rose!].find((x) => !right(x));
  let fault: string | null = null;
  if (wrong) {
    const got = wrong.out.length ? `printed ${wrong.out.slice(0, 4).join(' ')}` : 'never printed';
    const why = !keep.line
      ? 'It came back at the line another program had reached.'
      : !keep.a
        ? 'It came back holding a number another program had left in A.'
        : 'It ran out of time.';
    fault = `${wrong.job.name} ${got}. It should print ${wrong.job.want![0]}. ${why}`;
  } else if (Math.max(tom!.finished!, rose!.finished!) > KEEP_LIMIT) {
    fault = `Both slips are right, but too late: most of the time went on copying. ${keep.boxes ? 'The boxes were never touched by anyone else.' : ''}`.trim();
  }
  return { run, fault };
}

// ---- Choose the turn length ----

export const TURNS = [1, 2, 5, 10, 20, 50, 100, Infinity] as const;
export const OVEN_ARRIVES = 200;
export const OVEN_WAIT = 120;
export const SLIPS_BY = 1700;
const KEPT: Keep = { line: true, a: true, boxes: false };

export interface SliceResult {
  run: Shared;
  /** Steps from asking to answer, or null if never. */
  oven: number | null;
  slips: number | null;
  fault: string | null;
}

export function trySlice(c: Carried, turnLength: number): SliceResult {
  const run = share([tomJob(c), roseJob(c), ALBERT_JOB, ovenJob(OVEN_ARRIVES)], turnLength, KEPT, 6000);
  const [tom, rose, , oven] = run.programs;
  const wait = oven!.finished === null ? null : oven!.finished - OVEN_ARRIVES;
  const slips = right(tom!) && right(rose!) ? Math.max(tom!.finished!, rose!.finished!) : null;
  const lost = run.slices.reduce((n, x) => n + (x.who < 0 ? x.length : 0), 0) / run.time;
  const late = slips === null || slips > SLIPS_BY;
  const slow = wait === null || wait > OVEN_WAIT;
  let fault: string | null = null;
  if (turnLength === Infinity) fault = "Tom and Rose finished. Then Albert's card took the machine and never gave it back, so the oven never got a turn.";
  else if ((late || slow) && lost > 0.25)
    fault = `${Math.round(lost * 100)}% of all the time went on changing hands. The oven answered after ${wait ?? 'never'} steps and the slips were done at ${slips ?? 'never'}.`;
  else if (slow)
    fault = `The oven answer took ${wait ?? 'more than 6000'} steps. The bread burns after ${OVEN_WAIT}. Each turn is so long that the others wait.`;
  else if (late) fault = `The slips were done at step ${slips ?? 'never'}, after the shop shut at ${SLIPS_BY}.`;
  return { run, oven: wait, slips, fault };
}

// ---- Whose box is it? ----

export const FRAMES = 8;
/** Frame 0 holds Relay's own orders. */
export const OWN_FRAME = 0;
/** The pages a wages program uses: two of orders and one of numbers. */
export const PAGES = [0, 1, 3] as const;
export const MAP_PEOPLE = ['Tom', 'Rose'] as const;
export const pageName = (page: number): string => (page === 3 ? 'numbers' : page === 0 ? 'orders, part 1' : 'orders, part 2');

/** Which frame each page of each program is in, or null while unset. Tom's three, then Rose's. */
export type Mapping = readonly (number | null)[];

export function tryMap(c: Carried, mapping: Mapping): { real: number[]; fault: string | null } {
  const real = Array<number>(FRAMES * PAGE).fill(0);
  if (mapping.some((f) => f === null)) return { real, fault: 'Some pages have nowhere to go. Every page needs a place in memory.' };
  const jobs = [p.wages.jobs[0]!, p.wages.jobs[1]!];
  const tables: Process[] = [];
  /** Who wrote each frame last. */
  const owner = Array<string>(FRAMES).fill('');
  let trampled = '';
  MAP_PEOPLE.forEach((name, i) => {
    const own = p.fill(c.wages, jobs[i]!.data);
    const table: Record<number, { frame: number; access: Access }> = {};
    PAGES.forEach((page, n) => {
      const frame = mapping[i * PAGES.length + n]!;
      table[page] = { frame, access: 'write' };
      const bytes = own.slice(page * PAGE, (page + 1) * PAGE);
      if (frame === OWN_FRAME) trampled = `${name}'s ${pageName(page)} landed on Relay's own orders, and Relay forgot how to run anything.`;
      else if (owner[frame] && bytes.some((b, j) => b !== real[frame * PAGE + j]))
        trampled = `${name}'s ${pageName(page)} went into frame ${frame}, on top of ${owner[frame]}.`;
      owner[frame] = `${name}'s ${pageName(page)}`;
      bytes.forEach((b, j) => (real[frame * PAGE + j] = b));
    });
    tables.push({ name, table });
  });
  if (trampled) return { real, fault: trampled };
  const ends = runTogether(real, tables, 5);
  const bad = ends.findIndex((e, i) => e.out.join() !== jobs[i]!.print.join());
  if (bad < 0) return { real, fault: null };
  return {
    real,
    fault: `${MAP_PEOPLE[bad]}'s slip says ${ends[bad]!.out.join(' ') || 'nothing'}, not ${jobs[bad]!.print[0]}. Two programs are using the same boxes.`,
  };
}

export const MAP_ANSWER: Mapping = [1, 2, 3, 4, 5, 6];

// ---- Stop the trespasser ----

export const GUARD_PROGRAMS = ["PENN'S PRICES", "ROSE'S TILL", "ALBERT'S CARD"] as const;
export const GUARD_PAGES = ['the price list', "Rose's till"] as const;
/** Three rows of two: the price list, then Rose's till. */
export type Rights = readonly Access[];
export const GUARD_START: Rights = Array<Access>(6).fill('write');
/** The least each program needs. */
export const GUARD_NEEDS: Rights = ['write', 'none', 'read', 'write', 'read', 'none'];

export const GUARD_CODE: readonly (readonly string[])[] = [
  // The new price, 4, waits in box 7 of Penn's own page.
  ['LOAD 7', 'STORE 8', 'HALT'],
  ['LOAD 8', 'ADD 8', 'STORE 16', 'LOAD 16', 'OUT', 'HALT'],
  // A card for reading out the price. The last two orders are a mistake.
  ['LOAD 8', 'OUT', 'SUB 8', 'STORE 16', 'STORE 8', 'HALT'],
];
/** Who has the machine, and for how many instructions. */
export const GUARD_TURNS: readonly (readonly [number, number])[] = [[0, 3], [1, 3], [2, 6], [1, 3]];

export interface GuardResult {
  price: number;
  out: number[][];
  stopped: (Fault | null)[];
  fault: string | null;
}

export function tryGuard(rights: Rights): GuardResult {
  const real = Array<number>(FRAMES * PAGE).fill(0);
  real[PAGE] = 3; // the old price, in frame 1
  const programs = GUARD_CODE.map((code, i) => {
    const frame = 3 + i;
    p.program(code).forEach((b, j) => (real[frame * PAGE + j] = b ?? 0));
    if (i === 0) real[frame * PAGE + 7] = 4;
    const table: Table = { 0: { frame, access: 'read' }, 1: { frame: 1, access: rights[i * 2]! }, 2: { frame: 2, access: rights[i * 2 + 1]! } };
    return { memory: paged(real, table), regs: { line: 0, a: 0 }, out: [] as number[], done: false, fault: null as Fault | null };
  });
  for (const [who, count] of GUARD_TURNS) {
    const x = programs[who]!;
    for (let i = 0; i < count && !x.done && !x.fault; i++) {
      const what = execute(x.memory, x.regs, x.out);
      if (what === 'halted') x.done = true;
      else if (what !== 'ran') x.fault = what as Fault;
    }
  }
  const price = real[PAGE]!;
  const out = programs.map((x) => x.out);
  const stopped = programs.map((x) => x.fault);
  const penn = programs[0]!;
  const rose = programs[1]!;
  const albert = programs[2]!;
  const spare = GUARD_NEEDS.findIndex((need, i) => rank(rights[i]!) > rank(need));
  let fault: string | null = null;
  if (penn.fault) fault = 'Penn could not write the new price. The one who sets prices must be able to change them.';
  else if (price !== 4) fault = `The price list now says ${price}, not 4. Albert's mistake wrote over it.`;
  else if (rose.fault) fault = `Rose's till was stopped at box ${rose.fault.address}. It lacks something its job needs.`;
  else if (rose.out.join() !== '8') fault = `Rose's slip says ${rose.out.join(' ') || 'nothing'}, not 8. Somebody else wrote in her till.`;
  else if (albert.out.join() !== '4') fault = "Albert's card could not even read the price. It needs that much.";
  else if (spare >= 0)
    fault = `It came out right, but ${GUARD_PROGRAMS[Math.floor(spare / 2)]} can ${rights[spare] === 'write' ? 'change' : 'read'} ${GUARD_PAGES[spare % 2]}. Its job never needs that.`;
  return { price, out, stopped, fault };
}
const rank = (a: Access): number => ['none', 'read', 'write'].indexOf(a);

// ---- Two hands, one jar ----

export const COUNTING: readonly Line[] = ['load', 'add', 'store'];
export const RACE: readonly (readonly Line[])[] = [COUNTING, COUNTING];

/** Where each program takes the jar and gives it back: the index of a counting line, or null for never. */
export interface Locking {
  take: number | null;
  give: number | null;
}
export function locked({ take, give }: Locking): Line[] {
  return COUNTING.flatMap((line, i) => [...(take === i ? ['take jar' as Line] : []), line, ...(give === i ? ['give jar' as Line] : [])]);
}

export function tryLocks(locks: readonly Locking[]): { fault: string | null; turns: number[] | null; programs: Line[][] } {
  const programs = locks.map(locked);
  const found = explore(programs);
  const lost = [...found.counts.keys()].find((n) => n !== programs.length);
  if (found.stuck) return { programs, turns: found.stuck, fault: 'One program waits for the key for ever, because it is never given back.' };
  if (lost !== undefined) return { programs, turns: found.counts.get(lost)!, fault: `In one order of turns, two orders go in and the count says ${lost}. Watch it.` };
  return { programs, turns: null, fault: null };
}
export const LOCK_ANSWER: readonly Locking[] = [{ take: 0, give: 2 }, { take: 0, give: 2 }];

// ---- A machine inside a machine ----

export type Handled = 'real' | 'monitor' | 'ignore';
export interface Order {
  id: string;
  /** What a system inside tries to do. */
  order: string;
  /** What goes wrong with each way of handling it, or null if it works. */
  wrong: Readonly<Record<Handled, string | null>>;
}
export const ORDERS: readonly Order[] = [
  {
    id: 'sum',
    order: 'Add two numbers',
    wrong: {
      real: null,
      monitor: 'I checked every single sum by hand. Both systems crawl, and nobody is paid today.',
      ignore: 'The sum was never done. Every slip from both systems is wrong.',
    },
  },
  {
    id: 'timer',
    order: 'Set the timer',
    wrong: {
      real: "The cousin's system set my timer to never. It kept the machine, and the bakery's system froze.",
      monitor: null,
      ignore: "The cousin's system never gets its timer, so one of its programs takes it over for good.",
    },
  },
  {
    id: 'map',
    order: 'Change the memory map',
    wrong: {
      real: "The cousin's system mapped its first page onto frame 0, on top of the bakery's system. Gone.",
      monitor: null,
      ignore: "The cousin's system cannot place its programs, so none of them can run.",
    },
  },
  {
    id: 'halt',
    order: 'Stop the machine',
    wrong: {
      real: "The cousin finished for the day and stopped the machine. The bakery's system stopped with it.",
      monitor: null,
      ignore: "The cousin's system believes it has stopped, but runs on into nonsense.",
    },
  },
  {
    id: 'reader',
    order: 'Read the card reader',
    wrong: {
      real: "The cousin's system took the next card: the bakery's wages. It read every figure.",
      monitor: null,
      ignore: "The cousin's system waits for its own cards for ever.",
    },
  },
];
export type Handling = Readonly<Record<string, Handled | null>>;
export function tryMonitor(handling: Handling): { fault: string | null; at: number } {
  const at = ORDERS.findIndex((o) => {
    const how = handling[o.id];
    return !how || o.wrong[how] !== null;
  });
  if (at < 0) return { fault: null, at: ORDERS.length };
  const how = handling[ORDERS[at]!.id];
  return { at, fault: how ? ORDERS[at]!.wrong[how] : `Nothing says what to do with "${ORDERS[at]!.order}".` };
}
export const MONITOR_ANSWER: Handling = { sum: 'real', timer: 'monitor', map: 'monitor', halt: 'monitor', reader: 'monitor' };

// ---- How strong a wall ----

export type Wall = 'none' | 'process' | 'machine';
/** Pages of memory: the bakery's system, then what each kind of wall costs. */
export const MEMORY = 11;
export const SYSTEM_PAGES = 4;
export const WALL_PAGES: Readonly<Record<Wall, number>> = { none: 1, process: 1, machine: 5 };
export const WALL_JOBS = [
  { id: 'albert', name: "Albert's new card", about: 'Albert writes it. It may never stop, or write anywhere.' },
  { id: 'stall', name: "The market stall's card", about: 'A stranger wrote it. It must not see the wages.' },
  { id: 'cousin', name: "The cousin's new system", about: 'Changes to the operating system itself. It may crash the whole thing.' },
] as const;

export function tryWalls(walls: readonly (Wall | null)[]): { fault: string | null; used: number; falls: boolean[] } {
  const used = SYSTEM_PAGES + walls.reduce((n, w) => n + (w ? WALL_PAGES[w] : 0), 0);
  /** Whose failure takes the bakery's system with it. */
  const falls = walls.map((w, i) => w === 'none' || (i === 2 && w !== 'machine'));
  let fault: string | null = null;
  if (walls.some((w) => !w)) fault = 'Every job needs somewhere to run.';
  else if (walls[0] === 'none') fault = "Albert's card ran loose inside the system and wrote over it. Everyone stopped.";
  else if (walls[1] === 'none') fault = "The stall's card ran as part of the system, and could read every wage.";
  else if (walls[2] === 'none') fault = 'The new system code crashed, and it was the only system. Everyone stopped.';
  else if (walls[2] === 'process') fault = "A process runs on top of the bakery's system. To try changes to the system, the cousin needs a system of its own.";
  else if (used > MEMORY) fault = `That needs ${used} pages, and the machine has ${MEMORY}. Each virtual machine carries a whole system inside it.`;
  return { fault, used, falls };
}
export const WALL_ANSWER: readonly Wall[] = ['process', 'process', 'machine'];

// ---- Challenges ----

export const TOOLS = ['scales', 'oven', 'mixer'] as const;
export type Tool = (typeof TOOLS)[number];
export const COOKS = [
  { name: 'ROSE', needs: ['scales', 'oven'] },
  { name: 'ALBERT', needs: ['oven', 'mixer'] },
  { name: 'MRS PENN', needs: ['mixer', 'scales'] },
] as const;
/** Each takes one tool, then the other, uses them, and gives both back. */
export const cookLines = (cook: number, first: Tool): Line[] => {
  const second = COOKS[cook]!.needs.find((t) => t !== first)!;
  return [`take ${first}`, `take ${second}`, `give ${second}`, `give ${first}`];
};
export const COOK_FIRST: readonly Tool[] = ['scales', 'oven', 'mixer'];
export const ORDER_ANSWER: readonly Tool[] = ['scales', 'oven', 'scales'];
export function tryOrder(first: readonly Tool[]): { fault: string | null; turns: number[] | null; programs: Line[][] } {
  const programs = first.map((t, i) => cookLines(i, t));
  const { stuck } = explore(programs);
  return { programs, turns: stuck, fault: stuck ? 'There is still an order of turns where all three wait. Watch it happen.' : null };
}

export const REQUESTS = ['A', 'B', 'C', 'D', 'A', 'B', 'E', 'A', 'B', 'C', 'D', 'E'] as const;
export const SWAP_FRAMES = 3;

export const BOX_COUNT = BOXES;
