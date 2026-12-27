// Chapter 6: the shop as a service. Tables and indexes, a command built from typed words, boxes
// on rented machines meeting a rush, a phone that loses its signal, roles, and lent keys.
// Everything on screen is computed here.

// ---- Tables, not piles ----

export interface PileRow {
  customer: string;
  cake: string;
  address: string;
  price: string;
  day: string;
  count: string;
}
const row = (customer: string, cake: string, address: string, price: string, day: string, count: string): PileRow => ({ customer, cake, address, price, day, count });
export const PILE: readonly PileRow[] = [
  row('FINCH', 'PLUM', '3 MILL LANE', '4', 'MON', '1'),
  row('HARRIS', 'LEMON', '9 HIGH ST', '3', 'MON', '2'),
  row('FINCH', 'LEMON', '3 MILL LANE', '3', 'TUE', '1'),
  row('OKORO', 'PLUM', '2 BANK ROW', '4', 'TUE', '1'),
  row('FINCH', 'PLUM', '3 MILL LANE', '4', 'FRI', '2'),
  row('HARRIS', 'PLUM', '9 HIGH ST', '4', 'FRI', '1'),
];

export const MOVABLE = ['address', 'price', 'day', 'count'] as const;
export type Column = (typeof MOVABLE)[number];
export const TABLES = ['orders', 'customers', 'cakes'] as const;
export type Table = (typeof TABLES)[number];
export type Homes = Record<Column, Table>;
export const allInOrders = (): Homes => ({ address: 'orders', price: 'orders', day: 'orders', count: 'orders' });
export const TIDY: Readonly<Homes> = { address: 'customers', price: 'cakes', day: 'orders', count: 'orders' };

const keyOf = { customers: 'customer', cakes: 'cake' } as const;
export const distinct = <T>(items: readonly T[]): T[] => [...new Set(items)];

/** What one line of a linked table holds for a column: every different value the pile has for it. */
export const valuesFor = (table: 'customers' | 'cakes', key: string, column: Column): string[] =>
  distinct(PILE.filter((r) => r[keyOf[table]] === key).map((r) => r[column]));
export const keys = (table: 'customers' | 'cakes'): string[] => distinct(PILE.map((r) => r[keyOf[table]]));

export type Tidiness =
  | { ok: true }
  /** One line of the table would need two values at once. */
  | { ok: false; problem: 'clash'; column: Column; table: 'customers' | 'cakes'; key: string; values: string[] }
  /** The same fact is written over and over. */
  | { ok: false; problem: 'repeat'; column: Column; about: string; times: number };

export function tidiness(homes: Homes): Tidiness {
  for (const column of MOVABLE) {
    const table = homes[column];
    if (table === 'orders') continue;
    for (const key of keys(table)) {
      const values = valuesFor(table, key, column);
      if (values.length > 1) return { ok: false, problem: 'clash', column, table, key, values };
    }
  }
  for (const column of MOVABLE) {
    if (homes[column] !== 'orders' || TIDY[column] === 'orders') continue;
    const by = keyOf[TIDY[column] as 'customers' | 'cakes'];
    const about = distinct(PILE.map((r) => r[by]))[0]!;
    return { ok: false, problem: 'repeat', column, about, times: PILE.filter((r) => r[by] === about).length };
  }
  return { ok: true };
}

/** How many places must be rewritten when this customer moves house. */
export const placesToChange = (homes: Homes, customer = 'FINCH'): number =>
  homes.address === 'orders' ? PILE.filter((r) => r.customer === customer).length : 1;

// ---- Finding it without reading it all ----

export const ORDER_ROWS = 40_000;
export const SEARCHABLE = ['customer', 'cake', 'day', 'count'] as const;
export type Searchable = (typeof SEARCHABLE)[number];
/** What people actually ask for, each minute of the lunch rush. */
export const SEARCHES: readonly { by: Searchable; perMinute: number; matches: number; says: string }[] = [
  { by: 'customer', perMinute: 300, matches: 5, says: 'WHERE IS MY CAKE?' },
  { by: 'day', perMinute: 20, matches: 200, says: "WHAT DO WE BAKE TODAY?" },
];
export const NEW_PER_MINUTE = 100;
/** Steps to walk down a sorted list of 40,000. */
export const INDEX_STEPS = 16;

export const rowsRead = (indexed: ReadonlySet<Searchable>, by: Searchable): number =>
  indexed.has(by) ? INDEX_STEPS + SEARCHES.find((s) => s.by === by)!.matches : ORDER_ROWS;
/** One write for the order, and one more for every index that must learn about it. */
export const writesPerOrder = (indexed: ReadonlySet<Searchable>): number => 1 + indexed.size;
export const readsPerMinute = (indexed: ReadonlySet<Searchable>): number =>
  SEARCHES.reduce((sum, s) => sum + s.perMinute * rowsRead(indexed, s.by), 0);
export const missingIndex = (indexed: ReadonlySet<Searchable>): Searchable | null => SEARCHES.find((s) => !indexed.has(s.by))?.by ?? null;
export const idleIndex = (indexed: ReadonlySet<Searchable>): Searchable | null =>
  [...indexed].find((c) => !SEARCHES.some((s) => s.by === c)) ?? null;

// ---- A command made of typed words ----

export interface Order {
  number: string;
  name: string;
  cake: string;
}
export const ORDERS: readonly Order[] = [
  { number: '101', name: 'FINCH', cake: 'PLUM' },
  { number: '102', name: 'HARRIS', cake: 'LEMON' },
  { number: '103', name: "O'BRIEN", cake: 'SEED' },
  { number: '104', name: 'OKORO', cake: 'PLUM' },
];

export type Box = 'name' | 'number';
export const template = (box: Box): [before: string, after: string] =>
  box === 'name' ? ["FIND ORDERS WHERE NAME = '", "'"] : ['FIND ORDERS WHERE NUMBER = ', ''];

interface Token {
  kind: 'word' | 'text' | 'equals';
  value: string;
}

/** Splits a command into words and quoted text. Null if a quote is never closed. */
export function tokens(command: string): Token[] | null {
  const out: Token[] = [];
  let i = 0;
  while (i < command.length) {
    const c = command[i]!;
    if (c === ' ') i++;
    else if (c === '=') (out.push({ kind: 'equals', value: '=' }), i++);
    else if (c === "'") {
      const end = command.indexOf("'", i + 1);
      if (end < 0) return null;
      out.push({ kind: 'text', value: command.slice(i + 1, end) });
      i = end + 1;
    } else {
      let j = i;
      while (j < command.length && !" ='".includes(command[j]!)) j++;
      out.push({ kind: 'word', value: command.slice(i, j) });
      i = j;
    }
  }
  return out;
}

export interface Value {
  /** A column of the table, or something written out. */
  column: boolean;
  value: string;
}
export type Condition =
  | { kind: 'is'; left: Value; right: Value }
  | { kind: 'and' | 'or'; left: Condition; right: Condition };

/** Reads the part after WHERE into a tree, as chapter 3's translator did. Null if it makes no sense. */
export function parse(command: string): Condition | null {
  const all = tokens(command);
  if (!all) return null;
  const at = all.findIndex((t) => t.kind === 'word' && t.value === 'WHERE');
  if (at < 0) return null;
  let i = at + 1;
  const value = (): Value | null => {
    const t = all[i++];
    if (!t || t.kind === 'equals') return null;
    if (t.kind === 'text') return { column: false, value: t.value };
    if (t.value === 'NAME' || t.value === 'NUMBER') return { column: true, value: t.value };
    return /^[0-9]+$/.test(t.value) ? { column: false, value: t.value } : null;
  };
  const is = (): Condition | null => {
    const left = value();
    if (!left || all[i++]?.kind !== 'equals') return null;
    const right = value();
    return right ? { kind: 'is', left, right } : null;
  };
  const joined = (word: 'OR' | 'AND', next: () => Condition | null): Condition | null => {
    let tree = next();
    while (tree && all[i]?.kind === 'word' && all[i]!.value === word) {
      i++;
      const right = next();
      tree = right ? { kind: word === 'OR' ? 'or' : 'and', left: tree, right } : null;
    }
    return tree;
  };
  const tree = joined('OR', () => joined('AND', is));
  return i === all.length ? tree : null;
}

export function matches(condition: Condition, order: Order): boolean {
  if (condition.kind === 'is') {
    const read = (v: Value) => (!v.column ? v.value : v.value === 'NAME' ? order.name : order.number);
    return read(condition.left) === read(condition.right);
  }
  const a = matches(condition.left, order);
  const b = matches(condition.right, order);
  return condition.kind === 'or' ? a || b : a && b;
}

export type Found = Order[] | 'unreadable';
const run = (tree: Condition | null): Found => (tree ? ORDERS.filter((o) => matches(tree, o)) : 'unreadable');

/** The typed words are pasted into the command, and the whole thing is then read. */
export const glued = (box: Box, typed: string): { command: string; tree: Condition | null; found: Found } => {
  const [before, after] = template(box);
  const command = before + typed.toUpperCase() + after;
  const tree = parse(command);
  return { command, tree, found: run(tree) };
};

/** The command is read first, with a gap. The typed words go into the gap, whole. */
export function bound(box: Box, typed: string): Found {
  const value = typed.toUpperCase();
  return ORDERS.filter((o) => (box === 'name' ? o.name : o.number) === value);
}

export const seesOthers = (found: Found, mine: string): boolean => found !== 'unreadable' && found.some((o) => o.name !== mine);

export type Stage = 'read' | 'put' | 'strip';
export interface Visitor {
  who: string;
  box: Box;
  types: string;
  /** The lines this visitor should see. */
  own: readonly string[];
}
export const VISITORS: readonly Visitor[] = [
  { who: 'Mrs. Finch', box: 'name', types: 'FINCH', own: ['101'] },
  { who: "Mr. O'Brien", box: 'name', types: "O'BRIEN", own: ['103'] },
  { who: 'A trickster', box: 'name', types: "X' OR 'A' = 'A", own: [] },
  { who: 'Another, at the number box', box: 'number', types: '0 OR 1 = 1', own: [] },
];
export type Served = 'right' | 'others' | 'nothing' | 'broken';

/** Runs one visitor through the player's order of work. */
export function serve(stages: readonly Stage[], visitor: Visitor): Served {
  const at = (s: Stage) => stages.indexOf(s);
  if (at('read') < 0 || at('put') < 0) return 'broken';
  const strip = at('strip');
  let typed = visitor.types;
  let found: Found;
  if (strip >= 0 && strip < at('put')) typed = typed.replaceAll("'", '');
  if (at('read') < at('put')) {
    if (strip > at('put')) typed = typed.replaceAll("'", '');
    found = bound(visitor.box, typed);
  } else {
    const [before, after] = template(visitor.box);
    let command = before + typed + after;
    // Crossing out after pasting takes the shop's own quotes with it.
    if (strip > at('put') && strip < at('read')) command = command.replaceAll("'", '');
    found = run(parse(command));
  }
  if (found === 'unreadable') return 'broken';
  const got = found.map((o) => o.number);
  if (got.some((n) => !visitor.own.includes(n))) return 'others';
  return visitor.own.every((n) => got.includes(n)) ? 'right' : 'nothing';
}

// ---- Packing the shop up ----

export const PACKABLE = ['code', 'library', 'settings', 'password', 'system'] as const;
export type Packed = (typeof PACKABLE)[number];
export type PackProblem = 'code' | 'library' | 'settings' | 'password' | 'system';
export function packProblem(inside: ReadonlySet<Packed>): PackProblem | null {
  for (const need of ['code', 'library', 'settings'] as const) if (!inside.has(need)) return need;
  if (inside.has('password')) return 'password';
  return inside.has('system') ? 'system' : null;
}
/** How many of these boxes fit on one rented machine, and how long one takes to start. */
export const fits = (inside: ReadonlySet<Packed>): number => (inside.has('system') ? 2 : 4);
export const startSeconds = (inside: ReadonlySet<Packed>): number => (inside.has('system') ? 40 : 1);

// ---- Meeting the rush ----

export const MACHINES = 3;
export const SLOTS = 4;
export const PER_BOX = 3;
/** Orders that can wait at one box before people give up. */
export const QUEUE = 3;
export const MACHINE_COST = 4;
export const BOX_COST = 1;
export const BUDGET = 22;
/** Orders arriving in each moment of the lunch rush. */
export const CROWD: readonly number[] = [3, 3, 4, 6, 8, 10, 12, 14, 16, 18, 18, 18, 18, 18, 18, 18, 16, 12, 8, 5];
/** One machine stops at this moment. */
export const DIES_AT = 12;
/** Orders that may be lost in the blink before a dead machine is noticed. */
export const PATIENCE = 8;

export type Door = 'first' | 'shared';
export interface Setup {
  /** Boxes on each machine. A machine with none is not rented. */
  boxes: readonly number[];
  door: Door;
  /** Does the front door check who is still answering? */
  checks: boolean;
}
export const newSetup = (): Setup => ({ boxes: [1, 0, 0], door: 'first', checks: false });
export const cost = (s: Setup): number => s.boxes.reduce((sum, n) => sum + (n ? MACHINE_COST + n * BOX_COST : 0), 0);
/** The machine that fails is the one carrying most, which is the worst luck. */
export const doomed = (s: Setup): number => s.boxes.indexOf(Math.max(...s.boxes));

export interface Moment {
  arriving: number;
  served: number;
  lost: number;
  waiting: number;
  /** The machine that has stopped, if any. */
  dead: number | null;
  /** Orders waiting at each box, machine by machine. */
  queues: number[][];
}

export function rush(setup: Setup): Moment[] {
  const queues = setup.boxes.map((n) => Array<number>(n).fill(0));
  return CROWD.map((arriving, t) => {
    const dead = t >= DIES_AT ? doomed(setup) : null;
    const noticed = setup.checks && t > DIES_AT;
    let lost = 0;
    let served = 0;
    if (dead !== null) {
      // Whatever was waiting there is gone with it.
      lost += queues[dead]!.reduce((a, b) => a + b, 0);
      queues[dead]!.fill(0);
    }
    const open = queues.flatMap((q, m) => (noticed && m === dead ? [] : q.map((_, b) => [m, b] as const)));
    const incoming = queues.map((q) => q.map(() => 0));
    for (let i = 0; i < arriving; i++) {
      // The first box takes everyone; shared out, each goes to whoever has least.
      const to =
        setup.door === 'first'
          ? open[0]
          : open.reduce((best, at) => (queues[at[0]]![at[1]]! + incoming[at[0]]![at[1]]! < queues[best[0]]![best[1]]! + incoming[best[0]]![best[1]]! ? at : best), open[0]!);
      if (!to) lost++;
      else incoming[to[0]]![to[1]]!++;
    }
    queues.forEach((q, m) =>
      q.forEach((waiting, b) => {
        const load = waiting + incoming[m]![b]!;
        if (m === dead) return void (lost += load);
        const done = Math.min(load, PER_BOX);
        served += done;
        lost += Math.max(0, load - done - QUEUE);
        q[b] = Math.min(QUEUE, load - done);
      }),
    );
    return { arriving, served, lost, waiting: queues.flat().reduce((a, b) => a + b, 0), dead, queues: queues.map((q) => [...q]) };
  });
}
export const lostIn = (moments: readonly Moment[]): number => moments.reduce((sum, m) => sum + m.lost, 0);
export const rushPasses = (s: Setup): boolean => lostIn(rush(s)) <= PATIENCE && cost(s) <= BUDGET;

// ---- One kitchen, two doors ----

export type Reaches = 'api' | 'database';
export interface Doors {
  web: Reaches;
  phone: Reaches;
  /** Where the rule about closing time is written. */
  rule: 'api' | 'apps' | 'both';
}
export const oldDoors = (): Doors => ({ web: 'database', phone: 'database', rule: 'apps' });
export type DoorProblem = 'phone-key' | 'web-key' | 'old-apps' | 'two-copies';
export function doorProblem(d: Doors): DoorProblem | null {
  if (d.phone === 'database') return 'phone-key';
  if (d.web === 'database') return 'web-key';
  return d.rule === 'apps' ? 'old-apps' : d.rule === 'both' ? 'two-copies' : null;
}

// ---- A phone that loses its signal ----

/** For each try: does the message get there, and does the answer get back? */
export type Try = 'ok' | 'no-send' | 'no-answer';
export const JOURNEYS: readonly (readonly Try[])[] = [
  ['ok'],
  ['no-send', 'ok'],
  ['no-answer', 'ok'],
  ['no-answer', 'no-answer', 'ok'],
  ['no-send', 'no-answer', 'ok'],
];
export interface Retry {
  again: boolean;
  /** Each try carries the same order number, not a fresh one. */
  same: boolean;
  /** The kitchen remembers numbers it has already baked. */
  remembers: boolean;
}
export const cakesFor = (rules: Retry, journey: readonly Try[]): number => {
  const tries = rules.again ? journey : journey.slice(0, 1);
  const seen = new Set<number>();
  let cakes = 0;
  tries.forEach((t, i) => {
    if (t === 'no-send') return;
    const number = rules.same ? 0 : i;
    if (rules.remembers && seen.has(number)) return;
    seen.add(number);
    cakes++;
  });
  return cakes;
};
export const oneEach = (rules: Retry): boolean => JOURNEYS.every((j) => cakesFor(rules, j) === 1);

// ---- Who are you ----

export const PROOFS = ['name', 'password', 'code', 'daily'] as const;
export type Proof = (typeof PROOFS)[number];
export const KEPT = ['typed', 'salted', 'hashed'] as const;
export type Kept = (typeof KEPT)[number];
export interface Login {
  proof: Proof;
  kept: Kept;
}
export const CALLERS = ['jo', 'guesser', 'reused', 'thief'] as const;
export type Caller = (typeof CALLERS)[number];
/** Does this caller get what they came for? */
export function gets(login: Login, caller: Caller): boolean {
  // A password that changes every day is one that Jo cannot remember.
  if (caller === 'jo') return login.proof !== 'daily';
  if (caller === 'guesser') return login.proof === 'name';
  // Jo used the same password on another site, and that site spilled it.
  if (caller === 'reused') return login.proof === 'name' || login.proof === 'password';
  // Someone copies the shop's password file.
  return login.proof !== 'name' && login.kept !== 'salted';
}
export const loginHolds = (login: Login): boolean => CALLERS.every((c) => gets(login, c) === (c === 'jo'));

/** A toy scramble, only to show that the same word gives the same result unless salted. */
export function scramble(word: string, salt = ''): string {
  let h = 2166136261;
  for (const c of salt + word) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(16).padStart(8, '0').toUpperCase();
}

// ---- And may you ----

export const ROLES = ['customer', 'baker', 'driver', 'manager'] as const;
export type Role = (typeof ROLES)[number];
export const RIGHTS = ['own', 'orders', 'addresses', 'delivered', 'prices', 'refunds'] as const;
export type Right = (typeof RIGHTS)[number];
export const NEEDS: Readonly<Record<Role, readonly Right[]>> = {
  customer: ['own'],
  baker: ['orders'],
  driver: ['addresses', 'delivered'],
  manager: ['orders', 'prices', 'refunds'],
};
export type Grants = ReadonlySet<`${Role}:${Right}`>;
export const needed = (): Set<`${Role}:${Right}`> => new Set(ROLES.flatMap((r) => NEEDS[r].map((x) => `${r}:${x}` as const)));
export interface RoleProblem {
  kind: 'missing' | 'extra';
  role: Role;
  right: Right;
}
export function roleProblem(grants: Grants): RoleProblem | null {
  for (const role of ROLES) for (const right of NEEDS[role]) if (!grants.has(`${role}:${right}`)) return { kind: 'missing', role, right };
  for (const role of ROLES) {
    for (const right of RIGHTS) if (grants.has(`${role}:${right}`) && !NEEDS[role].includes(right)) return { kind: 'extra', role, right };
  }
  return null;
}

// ---- A key for a friend ----

export const CARDS = ['visit', 'login', 'consent', 'token', 'use', 'password'] as const;
export type Card = (typeof CARDS)[number];
export const HANDSHAKE: readonly Card[] = ['visit', 'login', 'consent', 'token', 'use'];
export type ShareProblem = 'password' | 'early' | 'short' | null;
/** The first thing wrong with the order the cards were laid in. */
export function shareProblem(laid: readonly Card[]): ShareProblem {
  if (laid.includes('password')) return 'password';
  if (laid.some((c, i) => c !== HANDSHAKE[i])) return 'early';
  return laid.length < HANDSHAKE.length ? 'short' : null;
}

export const SCOPES = ['addresses', 'orders', 'change', 'refunds'] as const;
export type Scope = (typeof SCOPES)[number];
export const LIVES = ['hour', 'shift', 'year', 'forever'] as const;
export type Life = (typeof LIVES)[number];
export interface Lent {
  scopes: ReadonlySet<Scope>;
  life: Life;
  /** May you cancel it before it runs out? */
  cancel: boolean;
}
export const HOURS: Readonly<Record<Life, number>> = { hour: 1, shift: 8, year: 24 * 365, forever: Infinity };
/** The key is stolen on the third day at noon, and you hear of it an hour later. */
export const NOTICED_AFTER = 1;
/** Hours the thief can still use the key. */
export const thiefHours = (lent: Lent): number => {
  // Stolen four hours into an eight hour shift.
  const left = lent.life === 'shift' ? 4 : lent.life === 'hour' ? 0.5 : HOURS[lent.life];
  return lent.cancel ? Math.min(left, NOTICED_AFTER) : left;
};
export type LentProblem = 'no-addresses' | 'extra' | 'too-short' | 'too-long' | 'no-cancel' | null;
export function lentProblem(lent: Lent): LentProblem {
  if (!lent.scopes.has('addresses')) return 'no-addresses';
  if (lent.scopes.size > 1) return 'extra';
  if (lent.life === 'hour') return 'too-short';
  if (lent.life !== 'shift') return 'too-long';
  return lent.cancel ? null : 'no-cancel';
}

// ---- Challenge: the last cake ----

export interface Till {
  /** Both halves of an order happen, or neither. */
  wrapped: boolean;
  /** Reading the count also holds it until the order is finished. */
  locks: boolean;
  /** The lock covers everything in the shop, not only this cake. */
  whole?: boolean;
}
export type Move = 'read' | 'write' | 'take';
export interface Sale {
  /** Orders written in the book. */
  orders: number;
  /** Cakes taken off the shelf count. */
  taken: number;
}

/**
 * Two people buy the last cake, taking turns as given. A lock only lasts to the end of its
 * transaction, so without one it is let go as soon as the read is done.
 */
export function twoBuyers(till: Till, turns: readonly (0 | 1)[]): Sale {
  let stock = 1;
  let orders = 0;
  const step = [0, 0];
  const saw = [0, 0];
  let holder: number | null = null;
  const holds = till.wrapped && till.locks;
  const move = (who: 0 | 1): boolean => {
    if (step[who]! >= 3) return false;
    if (step[who] === 0) {
      if (holds && holder !== null && holder !== who) return false;
      if (holds) holder = who;
      saw[who] = stock;
      step[who] = saw[who]! > 0 ? 1 : 3;
      if (step[who] === 3) holder = holder === who ? null : holder;
      return true;
    }
    if (step[who] === 1) orders++;
    else {
      stock = saw[who]! - 1;
      holder = holder === who ? null : holder;
    }
    step[who]!++;
    return true;
  };
  for (const who of turns) move(who);
  while (move(0) || move(1));
  return { orders, taken: 1 - stock };
}

/** Every order the two tills can take their turns in. */
export function everyTurn(left: number = 3, right: number = 3): (0 | 1)[][] {
  if (!left && !right) return [[]];
  return [
    ...(left ? everyTurn(left - 1, right).map((t) => [0, ...t] as (0 | 1)[]) : []),
    ...(right ? everyTurn(left, right - 1).map((t) => [1, ...t] as (0 | 1)[]) : []),
  ];
}
export const oversells = (till: Till): (0 | 1)[] | null => everyTurn().find((t) => twoBuyers(till, t).orders > 1) ?? null;
/** The till dies after writing the order and before taking the cake off the count. */
export const afterCrash = (till: Till): Sale => (till.wrapped ? { orders: 0, taken: 0 } : { orders: 1, taken: 0 });
export const tillHolds = (till: Till): boolean => !till.whole && !oversells(till) && afterCrash(till).orders === afterCrash(till).taken;

// ---- Challenge: the master key ----

export const PROGRAMS = ['website', 'till', 'backup', 'wheels'] as const;
export type Program = (typeof PROGRAMS)[number];
export const DOES = ['menu', 'add', 'read', 'addresses', 'refund', 'prices'] as const;
export type Act = (typeof DOES)[number];
export interface Entry {
  who: Program;
  did: Act;
  /** When and from where. */
  note: string;
  /** Not the program's own work. */
  stranger?: boolean;
}
export const LOG: readonly Entry[] = [
  { who: 'website', did: 'menu', note: 'ALL DAY' },
  { who: 'website', did: 'add', note: 'ALL DAY' },
  { who: 'till', did: 'add', note: 'SHOP HOURS' },
  { who: 'backup', did: 'read', note: 'EACH NIGHT' },
  { who: 'wheels', did: 'addresses', note: 'EACH MORNING' },
  { who: 'till', did: 'menu', note: 'EACH MORNING' },
  { who: 'till', did: 'refund', note: 'ONCE, ON THE 30TH' },
  { who: 'wheels', did: 'prices', note: '3 AM, UNKNOWN PLACE', stranger: true },
];
export type Keys = ReadonlySet<`${Program}:${Act}`>;
export const honest = (): Set<`${Program}:${Act}`> => new Set(LOG.filter((e) => !e.stranger).map((e) => `${e.who}:${e.did}` as const));
export interface KeyProblem {
  kind: 'missing' | 'extra' | 'stranger';
  who: Program;
  did: Act;
}
export function keyProblem(keys: Keys): KeyProblem | null {
  const need = honest();
  for (const e of LOG) if (!e.stranger && !keys.has(`${e.who}:${e.did}`)) return { kind: 'missing', who: e.who, did: e.did };
  for (const who of PROGRAMS) {
    for (const did of DOES) {
      if (!keys.has(`${who}:${did}`) || need.has(`${who}:${did}`)) continue;
      return { kind: LOG.some((e) => e.stranger && e.who === who && e.did === did) ? 'stranger' : 'extra', who, did };
    }
  }
  return null;
}
