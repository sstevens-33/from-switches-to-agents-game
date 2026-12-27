// A real compiler for a very small language: words, then a tree, then machine code for the CPU.
//
//   PAY = (HOURS + SUNDAY) × RATE
//   PRINT PAY
//
// The result is the same list of numbers chapter 2's programs are, so `Cpu` runs it unchanged.
import { decode, encode, needsBox, type Op } from './cpu';
import { BOXES } from './words';

export type Sign = '+' | '-' | '×';
export type Tree =
  | { kind: 'name'; name: string }
  | { kind: 'number'; value: number }
  | { kind: 'sign'; sign: Sign; left: Tree; right: Tree };
export type Statement = { kind: 'set'; name: string; value: Tree } | { kind: 'print'; value: Tree };

export interface Fault {
  /** Which line, counted from 1. */
  line: number;
  /** Said by the translator: what it could not make sense of. */
  message: string;
}
export const isFault = (x: unknown): x is Fault => typeof (x as Fault | null)?.message === 'string';

/** Splits a line into words: names, numbers and single signs. */
export function tokenize(text: string): string[] {
  const found = text.toUpperCase().match(/[A-Z]+|[0-9]+|\S/g) ?? [];
  // 'x' and '*' are what people type for times.
  return found.map((t) => (t === '*' || t === 'X' ? '×' : t === '−' || t === '–' ? '-' : t));
}

const isName = (t: string | undefined): t is string => t !== undefined && /^[A-Z]+$/.test(t) && t !== 'PRINT';

/** One line into a tree. Times binds tighter than plus and minus; brackets bind tightest. */
export function parse(text: string, line = 1): Statement | Fault {
  const words = tokenize(text);
  let at = 0;
  const fault = (message: string): Fault => ({ line, message });

  function value(): Tree | Fault {
    const t = words[at++];
    if (t === '(') {
      const inner = sum();
      if (isFault(inner)) return inner;
      if (words[at++] !== ')') return fault('A bracket is opened and never closed.');
      return inner;
    }
    if (t === undefined) return fault('The line stops where I expected a name or a number.');
    if (/^[0-9]+$/.test(t)) return Number(t) > 255 ? fault(`${t} is too big. My boxes stop at 255.`) : { kind: 'number', value: Number(t) };
    if (isName(t)) return { kind: 'name', name: t };
    return fault(`I expected a name or a number, and found ${t}.`);
  }
  function chain(signs: readonly string[], next: () => Tree | Fault): Tree | Fault {
    let left = next();
    while (!isFault(left) && signs.includes(words[at] ?? '')) {
      const sign = words[at++] as Sign;
      const right = next();
      if (isFault(right)) return right;
      left = { kind: 'sign', sign, left, right };
    }
    return left;
  }
  const product = () => chain(['×'], value);
  const sum = (): Tree | Fault => chain(['+', '-'], product);

  let name: string | null = null;
  if (words[0] === 'PRINT') at = 1;
  else if (isName(words[0]) && words[1] === '=') {
    name = words[0];
    at = 2;
  } else return fault("A line starts with PRINT, or with a name and '='.");
  const tree = sum();
  if (isFault(tree)) return tree;
  if (at < words.length) {
    const extra = words[at]!;
    return fault(extra === ')' ? 'A bracket is closed that was never opened.' : `I did not expect ${extra} there. Is a sign missing?`);
  }
  return name === null ? { kind: 'print', value: tree } : { kind: 'set', name, value: tree };
}

export const signsIn = (tree: Tree): number => (tree.kind === 'sign' ? 1 + signsIn(tree.left) + signsIn(tree.right) : 0);

/** A tree written flat, with brackets round every branch: the shape, unambiguously. */
export const shapeOf = (tree: Tree): string =>
  tree.kind === 'name' ? tree.name : tree.kind === 'number' ? String(tree.value) : `(${shapeOf(tree.left)} ${tree.sign} ${shapeOf(tree.right)})`;

/** What a tree is worth, worked out directly. Numbers wrap at 256, as in the machine. */
export function evaluate(tree: Tree, values: Readonly<Record<string, number>>): number {
  if (tree.kind === 'number') return tree.value;
  if (tree.kind === 'name') return values[tree.name] ?? 0;
  const [a, b] = [evaluate(tree.left, values), evaluate(tree.right, values)];
  return (tree.sign === '+' ? a + b : tree.sign === '-' ? a - b : a * b) & 255;
}

// ---- The rules ----

/** The four things a rule for two branches is made of. */
export type Move = 'left' | 'right' | 'aside' | 'join';
export interface Rules {
  /** What to do for a plain name or number. */
  name: 'LOAD' | 'STORE' | 'ADD';
  /** The order of work for plus and minus. 'join' adds or takes away what was put aside. */
  branches: readonly (Move | null)[];
  /** What to do with the answer of 'NAME = ...'. */
  set: 'LOAD' | 'STORE' | 'ADD';
}
export const RULES: Rules = { name: 'LOAD', branches: ['right', 'aside', 'left', 'join'], set: 'STORE' };

/** Ways to leave out work. The first two never change what is printed; the last two can. */
export interface Shortcuts {
  /** A plain name on the right is used where it lies, without putting it aside first. */
  direct?: boolean;
  /** 'STORE X' then 'LOAD X': A holds it already. */
  reload?: boolean;
  /** Never write a name back to its box. */
  noStore?: boolean;
  /** Drop every LOAD that follows a STORE. */
  noLoad?: boolean;
}

export interface Code {
  /** The program, one number per line, ready for the CPU. */
  lines: number[];
  /** What must be in the boxes before it starts. */
  data: Record<number, number>;
  /** A name for every box the program uses for numbers. */
  names: Record<number, string>;
  /** Which line of the card each instruction came from, counted from 1. */
  from: number[];
}

interface Order {
  op: Op;
  /** A box by name, or for jumps the line to go to. */
  to: string | number;
  from: number;
}

/**
 * Turns a card into machine code. 'inputs' are the numbers already known, by name.
 * A name that is neither given nor set on an earlier line is a mistake, found before anything runs.
 */
export function compile(
  card: readonly string[],
  inputs: Readonly<Record<string, number>>,
  rules: Rules = RULES,
  shortcuts: Shortcuts = {},
): Code | Fault {
  const statements: [Statement, number][] = [];
  const known = new Set(Object.keys(inputs));
  for (const [i, text] of card.entries()) {
    if (!text.trim()) continue;
    const s = parse(text, i + 1);
    if (isFault(s)) return s;
    const unknown = namesIn(s.value).find((n) => !known.has(n));
    if (unknown) return { line: i + 1, message: `I do not know any ${unknown}. Nothing gives it a number.` };
    if (s.kind === 'set') known.add(s.name);
    statements.push([s, i + 1]);
  }
  if (!statements.length) return { line: 1, message: 'The card is empty.' };

  const orders: Order[] = [];
  let line = 1;
  const busy = new Set<string>();
  const emit = (op: Op, to: string | number = 0) => orders.push({ op, to, from: line });
  /** Numbers need boxes too. A constant's box is named after the number itself. */
  const boxOf = (tree: Tree) => (tree.kind === 'name' ? tree.name : tree.kind === 'number' ? String(tree.value) : null);
  /** A box to park a number in for a while. It is handed back once used, to save room. */
  const temp = () => {
    let n = 1;
    while (busy.has(`SPARE ${n}`)) n++;
    busy.add(`SPARE ${n}`);
    return `SPARE ${n}`;
  };
  const free = (...held: (string | null)[]) => held.forEach((h) => h && busy.delete(h));

  function work(tree: Tree): void {
    if (tree.kind !== 'sign') return void emit(rules.name, boxOf(tree)!);
    const { sign, left, right } = tree;
    if (sign === '×') return times(left, right);
    const op: Op = sign === '+' ? 'ADD' : 'SUB';
    if (shortcuts.direct && boxOf(right) !== null) {
      work(left);
      emit(op, boxOf(right)!);
      return;
    }
    let held: string | null = null;
    for (const move of rules.branches) {
      if (move === 'left') work(left);
      else if (move === 'right') work(right);
      else if (move === 'aside') emit('STORE', (held = temp()));
      else if (move === 'join') emit(op, held ?? temp());
    }
    free(held);
  }

  /** The CPU cannot multiply, so times becomes a loop: the one from chapter 2. */
  function times(left: Tree, right: Tree): void {
    work(left);
    const count = temp();
    emit('STORE', count);
    const plain = boxOf(right);
    let each = plain;
    if (each === null) {
      work(right);
      emit('STORE', (each = temp()));
    }
    const total = temp();
    emit('LOAD', '0');
    emit('STORE', total);
    const top = orders.length;
    emit('LOAD', count);
    emit('JUMP0', top + 8);
    emit('SUB', '1');
    emit('STORE', count);
    emit('LOAD', total);
    emit('ADD', each);
    emit('STORE', total);
    emit('JUMP', top);
    emit('LOAD', total);
    free(count, total, plain === null ? each : null);
  }

  for (const [s, at] of statements) {
    line = at;
    work(s.value);
    if (s.kind === 'print') emit('OUT');
    else emit(rules.set, s.name);
  }
  emit('HALT');

  const kept = shorten(orders, shortcuts);

  // Numbers live at the top of memory, going down.
  const boxes = new Map<string, number>();
  const box = (name: string) => {
    if (!boxes.has(name)) boxes.set(name, BOXES - 1 - boxes.size);
    return boxes.get(name)!;
  };
  for (const name of Object.keys(inputs)) if (kept.some((o) => o.to === name)) box(name);
  const lines = kept.map((o) => encode(o.op, !needsBox(o.op) ? 0 : typeof o.to === 'number' ? o.to : box(o.to)));
  if (lines.length + boxes.size > BOXES) {
    return { line: statements.at(-1)![1], message: `Too long: ${lines.length} orders and ${boxes.size} numbers will not fit in ${BOXES} boxes.` };
  }
  const data: Record<number, number> = {};
  const names: Record<number, string> = {};
  for (const [name, at] of boxes) {
    names[at] = name;
    data[at] = /^\d+$/.test(name) ? Number(name) : (inputs[name] ?? 0);
  }
  return { lines, data, names, from: kept.map((o) => o.from) };
}

/** Leaves orders out, and moves the jumps to match. */
function shorten(orders: Order[], { reload, noStore, noLoad }: Shortcuts): Order[] {
  const written = (name: string | number) => typeof name === 'string' && !name.startsWith('SPARE ');
  const keep = orders.map((o, i) => {
    const before = orders[i - 1];
    // A jump can land here with something else in A, so those loads stay.
    const landed = orders.some((j) => (j.op === 'JUMP' || j.op === 'JUMP0') && j.to === i);
    if (noStore && o.op === 'STORE' && written(o.to)) return false;
    if (before?.op !== 'STORE' || o.op !== 'LOAD' || landed) return true;
    return !(noLoad || (reload && before.to === o.to));
  });
  const moved = (line: number) => keep.slice(0, line).filter(Boolean).length;
  return orders
    .filter((_, i) => keep[i])
    .map((o) => (o.op === 'JUMP' || o.op === 'JUMP0' ? { ...o, to: moved(o.to as number) } : o));
}

export function namesIn(tree: Tree): string[] {
  if (tree.kind === 'name') return [tree.name];
  return tree.kind === 'sign' ? [...namesIn(tree.left), ...namesIn(tree.right)] : [];
}

/** An instruction with names in place of box numbers, for people to read. */
export function readable(code: Code, i: number): string {
  const { op, box } = decode(code.lines[i]!);
  if (!needsBox(op)) return op;
  if (op === 'JUMP') return `JUMP to ${box}`;
  if (op === 'JUMP0') return `JUMP IF 0 to ${box}`;
  return `${op} ${code.names[box] ?? box}`;
}
