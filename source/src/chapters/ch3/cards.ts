// The cards of chapter 3: what each puzzle asks of the translator, as data and checks without any screen code.
import { RULES, compile, evaluate, isFault, parse, tokenize, type Code, type Fault, type Rules, type Shortcuts, type Tree } from '../../sim/compiler';
import { Cpu, decode, encode, type Op } from '../../sim/cpu';
import { fill } from '../ch2/programs';

/** Teal ink and cream card, 1957. */
export const THEME = { dark: '#0e3437', mid: '#256661', metal: '#93cfbd', light: '#f7ebca' };

export type Values = Readonly<Record<string, number>>;
export interface Baker {
  name: string;
  values: Values;
}

const baker = (name: string, HOURS: number, SUNDAY: number, RATE: number): Baker => ({ name, values: { HOURS, SUNDAY, RATE } });
/** HOURS is the whole week. SUNDAY is how many of them were on a Sunday. */
export const BAKERS: readonly Baker[] = [baker('Tom', 42, 8, 3), baker('Rose', 30, 5, 5), baker('Albert', 0, 0, 4)];

/** Runs finished code on the machine and returns what it printed, or null if it never stopped. */
export function printed(code: Pick<Code, 'lines' | 'data'>): number[] | null {
  const cpu = new Cpu(fill(code.lines, code.data));
  return cpu.run() ? cpu.tape : null;
}

// ---- Cut the line apart ----

export const CUT_LINE = 'PAY=(HOURS+SUNDAY)×RATE';

/** The pieces left by cutting after these positions. */
export function pieces(line: string, cuts: ReadonlySet<number>): string[] {
  const found: string[] = [];
  let from = 0;
  for (let i = 0; i < line.length; i++) {
    if (cuts.has(i) || i === line.length - 1) {
      found.push(line.slice(from, i + 1));
      from = i + 1;
    }
  }
  return found;
}

/** The right places to cut: after every word. */
export function rightCuts(line: string): number[] {
  const cuts: number[] = [];
  let at = 0;
  for (const word of tokenize(line)) cuts.push((at += word.length) - 1);
  return cuts.slice(0, -1);
}

/** What the translator says about the first bad piece, or null if every piece is one word. */
export function cutFault(line: string, cuts: ReadonlySet<number>): string | null {
  const words = tokenize(line);
  const got = pieces(line, cuts);
  for (let i = 0; i < got.length; i++) {
    if (got[i] === words[i]) continue;
    const piece = got[i]!;
    if (tokenize(piece).length > 1) return `I read ${piece} as one word. I know no such word.`;
    return `I read ${piece} and then ${got[i + 1] ?? 'nothing'}. That is one name, cut in two.`;
  }
  return null;
}

// ---- Choose what joins first ----

/** Penn's rule, the way it must come out. */
export const PENN_RULE = parsed('PAY = (HOURS + SUNDAY) × RATE');
export const FLAT = ['HOURS', '+', 'SUNDAY', '×', 'RATE'] as const;

function parsed(text: string): Tree {
  const s = parse(text);
  if (isFault(s)) throw new Error(s.message);
  return s.value;
}

/** Joins the sign at 'i' to what stands on either side of it. */
export function join(forest: readonly (Tree | string)[], i: number): (Tree | string)[] | null {
  const [left, sign, right] = [forest[i - 1], forest[i], forest[i + 1]];
  if (typeof sign !== 'string' || left === undefined || right === undefined) return null;
  const branch = (x: Tree | string): Tree | null => (typeof x !== 'string' ? x : /^[A-Z]+$/.test(x) ? { kind: 'name', name: x } : null);
  const [a, b] = [branch(left), branch(right)];
  if (!a || !b || (sign !== '+' && sign !== '×' && sign !== '-')) return null;
  return [...forest.slice(0, i - 1), { kind: 'sign', sign, left: a, right: b }, ...forest.slice(i + 2)];
}

/** What the tree pays each baker against what Penn's rule pays. Null if it is right for all. */
export function payFault(tree: Tree, rule: Tree = PENN_RULE, bakers = BAKERS): string | null {
  for (const b of bakers) {
    const [got, want] = [evaluate(tree, b.values), evaluate(rule, b.values)];
    if (got !== want) return `For ${b.name} this pays ${got}. Penn's rule pays ${want}.`;
  }
  return null;
}

// ---- Make the card say so ----

/** Where a bracket can go: before or after each name. */
export const BRACKETS = [
  { before: 'HOURS', mark: '(' },
  { after: 'HOURS', mark: ')' },
  { before: 'SUNDAY', mark: '(' },
  { after: 'SUNDAY', mark: ')' },
  { before: 'RATE', mark: '(' },
  { after: 'RATE', mark: ')' },
] as const;

export function bracketed(on: ReadonlySet<number>): string {
  const words: string[] = ['PAY', '='];
  for (const word of FLAT) {
    BRACKETS.forEach((b, i) => on.has(i) && 'before' in b && b.before === word && words.push('('));
    words.push(word);
    BRACKETS.forEach((b, i) => on.has(i) && 'after' in b && b.after === word && words.push(')'));
  }
  return words.join(' ').replaceAll('( ', '(').replaceAll(' )', ')');
}

// ---- Work out two sides ----

export const SIDES_LINE = 'LEFT = (LOAVES + ROLLS) - (STALE + BURNT)';
export const SIDES_NAMES: Readonly<Record<number, string>> = { 31: 'LOAVES', 30: 'ROLLS', 29: 'STALE', 28: 'BURNT', 27: 'SPARE' };
export const SIDES_JOBS = [
  { name: 'Monday', values: { LOAVES: 40, ROLLS: 30, STALE: 4, BURNT: 6 }, print: 60 },
  { name: 'Tuesday', values: { LOAVES: 55, ROLLS: 12, STALE: 9, BURNT: 2 }, print: 56 },
] as const;

/** What the player can do: work out a side, park A, or join the two. */
export type Act = 'first' | 'second' | 'aside' | 'join';
export interface Order {
  text: string;
  op: Op;
  box: string | null;
}
export interface Hand {
  orders: Order[];
  /** What A and the spare box stand for. */
  a: 'first' | 'second' | 'both' | null;
  spare: 'first' | 'second' | null;
  done: boolean;
  /** Said when an act cannot be done, or loses work. */
  note: string;
}
const SIDE = { first: ['LOAVES', 'ROLLS'], second: ['STALE', 'BURNT'] } as const;
export const SIDE_NAME = { first: 'what was baked', second: 'what was lost', both: 'the answer' } as const;

const order = (op: Op, box: string | null): Order => ({ text: box ? `${op} ${box}` : op, op, box });

/** Plays the player's acts in order, writing the orders each one stands for. */
export function byHand(acts: readonly Act[]): Hand {
  const hand: Hand = { orders: [], a: null, spare: null, done: false, note: '' };
  for (const act of acts) {
    hand.note = '';
    if (act === 'first' || act === 'second') {
      if (hand.a && hand.a !== 'both') hand.note = `A held ${SIDE_NAME[hand.a]}. It has been written over.`;
      hand.orders.push(order('LOAD', SIDE[act][0]), order('ADD', SIDE[act][1]));
      hand.a = act;
    } else if (act === 'aside') {
      if (!hand.a) {
        hand.note = 'A holds nothing to put aside yet.';
        continue;
      }
      hand.orders.push(order('STORE', 'SPARE'));
      hand.spare = hand.a === 'both' ? null : hand.a;
    } else if (!hand.a || !hand.spare) {
      hand.note = 'To join two sides, one must wait in SPARE while the other is in A.';
    } else {
      hand.orders.push(order('SUB', 'SPARE'), order('OUT', null), order('HALT', null));
      hand.done = hand.a === 'first' && hand.spare === 'second';
      hand.note = hand.done ? '' : `A held ${SIDE_NAME[hand.a]}, SPARE held ${SIDE_NAME[hand.spare]}. A - SPARE takes the wrong one from the wrong one.`;
      hand.a = 'both';
    }
  }
  return hand;
}

/** The orders as the machine's numbers, with the numbers in their boxes. */
export function assemble(orders: readonly Order[], values: Values): Pick<Code, 'lines' | 'data'> {
  const boxes = Object.entries(SIDES_NAMES);
  const at = (name: string) => Number(boxes.find(([, n]) => n === name)![0]);
  return {
    lines: orders.map((o) => encode(o.op, o.box ? at(o.box) : 0)),
    data: Object.fromEntries(boxes.map(([box, name]) => [box, values[name] ?? 0])),
  };
}

export const SIDES_ANSWER: readonly Act[] = ['second', 'aside', 'first', 'join'];

// ---- Give Relay the rules ----

/** Cards the rules are tried on, each with its numbers. All use only plus and minus. */
export const RULE_CARDS: readonly { card: readonly string[]; values: Values }[] = [
  { card: [SIDES_LINE, 'PRINT LEFT'], values: SIDES_JOBS[0].values },
  { card: ['PRINT TILL - (PAID - CHANGE)'], values: { TILL: 90, PAID: 20, CHANGE: 5 } },
  { card: ['PRINT (MADE - SOLD) - (ORDERS - SPOILT)'], values: { MADE: 200, SOLD: 50, ORDERS: 70, SPOILT: 10 } },
];

export type Blank = { name: Rules['name'] | null; branches: Rules['branches']; set: Rules['set'] | null };
export const EMPTY_RULES: Blank = { name: null, branches: [null, null, null, null], set: null };
export const complete = (r: Blank): r is Rules => r.name !== null && r.set !== null && r.branches.every(Boolean);

export interface CardResult {
  ok: boolean;
  got: number[] | null;
  want: number[];
}

/** Compiles a card with these rules, runs it, and compares with working it out by the usual rules. */
export function tryRules(rules: Rules, test: (typeof RULE_CARDS)[number], shortcuts: Shortcuts = {}): CardResult {
  const want = printed(mustCompile(test.card, test.values))!;
  const code = compile(test.card, test.values, rules, shortcuts);
  const got = isFault(code) ? null : printed(code);
  return { ok: got !== null && got.join() === want.join(), got, want };
}

export function mustCompile(card: readonly string[], values: Values, rules = RULES, shortcuts: Shortcuts = {}): Code {
  const code = compile(card, values, rules, shortcuts);
  if (isFault(code)) throw new Error(code.message);
  return code;
}

// ---- Write Penn's new rule ----

export const OLD_CARD = 'PAY = (HOURS + SUNDAY) × RATE\nPRINT PAY';
export const NEW_CARD = 'PAY = (HOURS + SUNDAY + SUNDAY) × RATE\nPRINT PAY';

export const lines = (card: string): string[] => card.split('\n');

/** What the new rule pays: Sunday hours count three times. */
export const newPay = (b: Baker): number => ((b.values.HOURS! + 2 * b.values.SUNDAY!) * b.values.RATE!) & 255;

export interface PayResult {
  fault: Fault | null;
  /** What each baker's run printed. */
  got: (number[] | null)[];
  ok: boolean;
}

export function tryCard(card: string): PayResult {
  const codes = BAKERS.map((b) => compile(lines(card), b.values));
  const fault = codes.find(isFault) ?? null;
  if (fault) return { fault, got: [], ok: false };
  const got = (codes as Code[]).map(printed);
  return { fault: null, got, ok: got.every((g, i) => g?.length === 1 && g[0] === newPay(BAKERS[i]!)) };
}

// ---- Now or later ----

export type Method = 'first' | 'along';
/** Beats to translate one line. Our own figure; running a line is counted on the real machine. */
export const TRANSLATE = 60;

export const HOURS_CARD: readonly string[] = ['PRINT TOM + TOMSUN', 'PRINT ROSE + ROSESUN', 'PRINT ALBERT + ALBERTSUN'];
export const HOURS_VALUES: Values = { TOM: 42, TOMSUN: 8, ROSE: 30, ROSESUN: 5, ALBERT: 20, ALBERTSUN: 2 };

export interface Block {
  kind: 'translate' | 'run';
  /** The card line, from 0, or -1 when the whole card is run at once. */
  line: number;
  beats: number;
}

const runBeats = (card: readonly string[]): number => {
  const code = mustCompile(card, HOURS_VALUES);
  const cpu = new Cpu(fill(code.lines, code.data));
  cpu.run();
  return cpu.beats;
};

/** What happens, in order, when a card is run this many times. */
export function timeline(method: Method, card: readonly string[], runs: number): Block[] {
  const blocks: Block[] = [];
  if (method === 'first') card.forEach((_, line) => blocks.push({ kind: 'translate', line, beats: TRANSLATE }));
  for (let r = 0; r < runs; r++) {
    card.forEach((text, line) => {
      if (method === 'along') blocks.push({ kind: 'translate', line, beats: TRANSLATE });
      blocks.push({ kind: 'run', line, beats: runBeats([text]) });
    });
  }
  return blocks;
}

export const total = (blocks: readonly Block[]): number => blocks.reduce((sum, b) => sum + b.beats, 0);
/** Beats until the first slip comes out. */
export const firstSlip = (blocks: readonly Block[]): number => total(blocks.slice(0, blocks.findIndex((b) => b.kind === 'run') + 1));

export const CASES = [
  { id: 'payday', label: 'Ten paydays from one card', ask: 'All the slips done soonest', runs: 10, score: total },
  { id: 'counter', label: 'Penn tries a rule once', ask: 'First slip soonest', runs: 1, score: firstSlip },
] as const;

export const bestMethod = (c: (typeof CASES)[number]): Method =>
  c.score(timeline('first', HOURS_CARD, c.runs)) < c.score(timeline('along', HOURS_CARD, c.runs)) ? 'first' : 'along';

// ---- Pay everyone or nobody ----

/** Weeks of cards, each with one name mistyped. The word at 'word' of line 'line' is wrong. */
export const TYPOS = [
  { line: 2, wrong: 'ALBERTSUM', right: 'ALBERTSUN' },
  { line: 1, wrong: 'ROSSUN', right: 'ROSESUN' },
  { line: 2, wrong: 'ALBRET', right: 'ALBERT' },
] as const;

export const typoCard = (week: number, fixed: boolean): string[] => {
  const t = TYPOS[week % TYPOS.length]!;
  return HOURS_CARD.map((text, i) => (i === t.line && !fixed ? text.replace(new RegExp(`\\b${t.right}\\b`), t.wrong) : text));
};

export interface Payday {
  slips: number[];
  fault: Fault | null;
}

export function payday(method: Method, card: readonly string[]): Payday {
  if (method === 'first') {
    const code = compile(card, HOURS_VALUES);
    return isFault(code) ? { slips: [], fault: code } : { slips: printed(code)!, fault: null };
  }
  const slips: number[] = [];
  for (const [i, text] of card.entries()) {
    const code = compile([text], HOURS_VALUES);
    if (isFault(code)) return { slips, fault: { ...code, line: i + 1 } };
    slips.push(...printed(code)!);
  }
  return { slips, fault: null };
}

// ---- Challenges ----

export const SKIP_CARD = ['PAY = HOURS + SUNDAY', 'PRINT PAY'];
export const SKIP_MOST = 5;
/** Other cards from the shop. A shortcut must not change what any of them prints. */
export const SKIP_TESTS: readonly { card: readonly string[]; values: Values }[] = [
  { card: SKIP_CARD, values: BAKERS[0]!.values },
  { card: ['TOTAL = HOURS + RATE', 'PRINT SUNDAY', 'PRINT TOTAL'], values: BAKERS[1]!.values },
  { card: ['KEPT = HOURS', 'PRINT SUNDAY'], values: BAKERS[0]!.values },
  { card: [OLD_CARD.split('\n')[0]!, 'PRINT PAY'], values: BAKERS[0]!.values },
];

export const SHORTCUTS: readonly { id: keyof Shortcuts; label: string }[] = [
  { id: 'direct', label: 'A plain name on the right: use its box directly, park nothing' },
  { id: 'noStore', label: 'Never write a name back to its box' },
  { id: 'reload', label: 'STORE X then LOAD X: skip the LOAD' },
  { id: 'noLoad', label: 'After any STORE, skip the next LOAD' },
];

export interface SkipResult {
  lines: number;
  /** The first card whose printing changed, or null. */
  broken: (typeof SKIP_TESTS)[number] | null;
}

export function trySkip(shortcuts: Shortcuts): SkipResult {
  const broken = SKIP_TESTS.find((t) => !tryRules(RULES, t, shortcuts).ok) ?? null;
  return { lines: mustCompile(SKIP_CARD, SKIP_TESTS[0]!.values, RULES, shortcuts).lines.length, broken };
}

/** The second machine's words for the same eight things, and its numbers for them. */
export const MANUAL: readonly { op: Op; says: string; code: number }[] = [
  { op: 'HALT', says: 'Rest', code: 0 },
  { op: 'LOAD', says: 'Fetch a box into the worker', code: 6 },
  { op: 'STORE', says: 'File the worker away in a box', code: 1 },
  { op: 'ADD', says: 'Heap a box onto the worker', code: 2 },
  { op: 'SUB', says: 'Take a box out of the worker', code: 7 },
  { op: 'JUMP', says: 'Carry on from another line', code: 3 },
  { op: 'JUMP0', says: 'Carry on from another line, if the worker is empty', code: 5 },
  { op: 'OUT', says: 'Show the worker', code: 4 },
];

/** Our eight, in the order the player meets them. */
export const PORT_OPS: readonly Op[] = ['LOAD', 'STORE', 'ADD', 'SUB', 'JUMP', 'JUMP0', 'OUT', 'HALT'];
export type Back = Partial<Record<Op, number>>;
export const PORT_CARD = lines(OLD_CARD);

/** The card's code, with the second machine's numbers as chosen. */
export function portLines(code: Code, back: Back): number[] {
  return code.lines.map((byte) => {
    const { op, box } = decode(byte);
    return ((back[op] ?? 0) << 5) | box;
  });
}

/** What the second machine does with those numbers: it reads them by its own manual. */
export function runSecond(code: Code, back: Back): number[] | null {
  const theirs = portLines(code, back).map((byte) => {
    const meant = MANUAL.find((m) => m.code === byte >> 5)!;
    return encode(meant.op, byte & 31);
  });
  return printed({ lines: theirs, data: code.data });
}
