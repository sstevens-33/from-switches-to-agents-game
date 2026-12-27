import { audio } from '../engine/audio';
import { el, reducedMotion, wait } from '../engine/dom';
import type { Activity, ActivityContext, BenchItem, Outcome } from '../engine/types';
import { rect, type Ctx } from '../engine/pixel';
import { toNumber, tryRows, type Circuit, type Inputs, type Row, type RowResult, type Values, type Wire } from '../sim/circuit';
import { Board, faultText } from './board';
import { openInside, opens, type Workshop } from './inside';
import { aboutPart, placePins, shapeOf, type PlacedPart, type Theme } from './parts';

interface Column {
  id: string;
  /** Table heading, and the name used in messages. */
  label: string;
}

/** Shows rows as sums instead of on and off. */
interface NumberView {
  /** Such as '57 + 75'. */
  label?(row: Row): string;
  /** The lamps to read as one number, smallest place first. */
  read: readonly string[];
}

export interface CircuitPuzzle {
  circuit: Circuit<PlacedPart>;
  rows: readonly Row[];
  /** The rows happen one after another, and the machine keeps what it remembers. Each row says what to do. */
  inOrder?: boolean;
  inputs: readonly Column[];
  outputs: readonly Column[];
  /** Say 'on' and 'off' instead of 1 and 0. */
  words?: boolean;
  numbers?: NumberView;
  /** One answer that works. The player's may differ. */
  solution: readonly Wire[];
  /** How the switches stand at the start. */
  start?: Inputs;
  /** Once this many of the solution's wires are right, a helper adds the rest. */
  helper?: { after: number; says: string };
  workshop?: Workshop;
  /** Wires that show a new part working. They are gone again before the player starts. */
  demo?: readonly Wire[];
  /** Pins to mark until the first wire is drawn, to show how it's done. */
  startHere?: Wire;
  paint?(ctx: Ctx, board: Board, time: number): void;
}

const sameWire = (a: Wire, b: Wire) => (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);

/** Reads wires out of a save, ignoring anything that no longer fits this board. */
export function savedWires(circuit: Circuit<PlacedPart>, saved: unknown): Wire[] {
  const list = (saved as { wires?: unknown } | undefined)?.wires;
  if (!Array.isArray(list)) return [];
  const pins = new Set(placePins(circuit.parts).map((p) => p.pin));
  return list.filter(
    (w): w is Wire => Array.isArray(w) && w.length === 2 && pins.has(w[0] as string) && pins.has(w[1] as string),
  );
}

/** One entry for each kind of part on the board, with its picture. */
export function benchItems(circuit: Circuit<PlacedPart>, theme: Theme): BenchItem[] {
  const kinds = new Map(circuit.parts.map((p) => [p.kind, circuit.parts.filter((q) => q.kind === p.kind)]));
  return [...kinds].map(([kind, same]) => {
    const part = same[0]!;
    const { w, h, draw } = shapeOf(part);
    const picture = el('canvas', { width: w + 24, height: h + 16, attrs: { 'aria-hidden': 'true' } });
    const ctx = picture.getContext('2d')!;
    rect(ctx, theme.dark, 0, 0, w + 24, h + 16);
    draw(ctx, theme, { ...part, x: 12, y: 10, label: undefined }, false, 0);
    const several = part.name.replace(/( \d+|, worth \d+| [A-Z]| \d+ from the left)$/, '');
    return { name: same.length > 1 ? several : part.name, about: aboutPart(kind), picture };
  });
}

export function explain(puzzle: CircuitPuzzle, row: Row, result: RowResult): string {
  if (result.reading.fault) return faultText(result.reading.fault, puzzle.circuit.level);
  if (puzzle.inOrder) {
    const { read } = puzzle.numbers ?? {};
    const show = (values: Values) =>
      read ? toNumber(read, values) : Object.values(values).map((v) => (typeof v === 'number' ? v : v ? 'on' : 'off'))[0];
    const what = puzzle.outputs[0]!.label;
    return `${row.does}: the ${what} should ${read || typeof Object.values(row.want)[0] === 'number' ? 'say' : 'be'} ${show(row.want)}, not ${show(result.got)}.`;
  }
  if (puzzle.numbers) {
    const { label, read } = puzzle.numbers;
    return `${label!(row)} should be ${toNumber(read, row.want)}. The machine says ${toNumber(read, result.got)}.`;
  }
  const word = (on: boolean | number | undefined) => (on ? 'on' : 'off');
  const state = puzzle.inputs.map((c) => `${c.label.length > 1 ? `the ${c.label.toLowerCase()}` : c.label} ${word(row.set[c.id])}`);
  const given = row.does ? `the instruction ${row.does}` : state.length > 2 ? `${state.slice(0, -1).join(', ')} and ${state.at(-1)}` : state.join(' and ');
  const wrong = puzzle.outputs.find((c) => result.got[c.id] !== row.want[c.id])!;
  return `With ${given}, the ${wrong.label} lamp should be ${word(row.want[wrong.id])}. It is ${word(result.got[wrong.id])}.`
    .replace('lamp lamp', 'lamp')
    .replace('sign lamp', 'sign');
}

class RowTable {
  readonly el: HTMLElement;
  private readonly body = el('tbody');
  private readonly marks: HTMLTableCellElement[] = [];

  constructor(
    private readonly puzzle: CircuitPuzzle,
    pick: (row: Row) => void,
  ) {
    const { inputs, outputs, rows, numbers } = puzzle;
    const several = outputs.length > 1 && !numbers;
    const heads = puzzle.inOrder
      ? ['Do this', 'Want', 'Yours']
      : rows[0]!.does ? ['Order', 'Want', 'Yours'] : numbers ? ['Sum', 'Want', 'Yours'] : [...inputs.map((c) => c.label), 'Want', 'Yours'];
    this.el = el(
      'div',
      { className: 'rows' },
      el(
        'table',
        {},
        several && el('caption', { textContent: `Lamps in order: ${outputs.map((o) => o.label).join(', ')}` }),
        el('thead', {}, el('tr', {}, ...heads.map((h) => el('th', { textContent: h, scope: 'col' })))),
        this.body,
      ),
    );
    for (const row of rows) {
      const mark = el('td', { className: 'got', textContent: '' });
      this.marks.push(mark);
      const cells = row.does !== undefined
        ? [row.does]
        : numbers
        ? [numbers.label!(row)]
        : inputs.map((c) => this.bit(row.set[c.id] === true));
      const tr = el(
        'tr',
        // Rows in order depend on the ones before, so they can't be picked one at a time.
        puzzle.inOrder ? {} : { onclick: () => pick(row), title: 'Set the switches to this row' },
        ...cells.map((t) => el('td', { textContent: t })),
        el('td', { className: 'want', textContent: this.value(row.want) }),
        mark,
      );
      this.body.append(tr);
    }
  }

  private bit(on: boolean): string {
    return this.puzzle.words ? (on ? 'on' : 'off') : on ? '1' : '0';
  }

  private value(values: Values): string {
    const { numbers, outputs } = this.puzzle;
    const first = Object.values(values)[0];
    if (typeof first === 'number') return String(first);
    return numbers ? String(toNumber(numbers.read, values)) : outputs.map((c) => this.bit(values[c.id] === true)).join(' ');
  }

  mark(index: number, result: RowResult | null): void {
    const cell = this.marks[index]!;
    cell.textContent = result ? `${this.value(result.got)} ${result.ok ? '✓' : '✗'}` : '';
    cell.className = `got ${result ? (result.ok ? 'right' : 'wrong') : ''}`;
  }

  reset(): void {
    this.marks.forEach((_, i) => this.mark(i, null));
  }

  point(index: number): void {
    this.puzzle.rows.forEach((_, i) => this.body.children[i]!.classList.toggle('here', i === index));
    this.body.children[index]?.scrollIntoView({ block: 'nearest' });
  }

  /** Points at the row that matches the switches. */
  follow(inputs: Inputs): void {
    if (this.puzzle.inOrder) return;
    this.puzzle.rows.forEach((row, i) => {
      const here = Object.entries(row.set).every(([id, on]) => (inputs[id] === true) === on);
      this.body.children[i]!.classList.toggle('here', here);
    });
  }
}

export function circuitActivity(context: ActivityContext, puzzle: CircuitPuzzle): Activity {
  const { circuit, rows, solution, inOrder = false } = puzzle;
  const attempt = () => tryRows(circuit, board.wires, rows, inOrder);
  let helping = false;
  let stale = false;

  const table = new RowTable(puzzle, (row) => {
    if (board.busy) return;
    board.setInputs(row.set);
    table.follow(board.inputs);
  });
  const board: Board = new Board({
    theme: context.theme,
    circuit,
    wires: savedWires(circuit, context.saved),
    inputs: puzzle.start,
    paint: puzzle.paint,
    onMessage: context.say,
    tips: () => context.store.data.settings.partTips,
    onInspect: puzzle.workshop && ((part) => openInside(puzzle.workshop!, part, board, context)),
    canInspect: (part) => opens(puzzle.workshop, part),
    onChange: (change) => {
      table.follow(board.inputs);
      if (change !== 'wires') return;
      if (!helping) board.point([]);
      if (stale) table.reset();
      stale = false;
      context.changed();
      void help();
    },
  });
  table.follow(board.inputs);
  if (puzzle.startHere && !board.wires.length) board.point([...puzzle.startHere]);

  const missing = () => solution.filter((s) => !board.wires.some((w) => sameWire(w, s)));
  const add = async (wires: readonly Wire[], pause: number) => {
    for (const wire of wires) {
      board.point([...wire]);
      await wait(reducedMotion() ? 0 : pause);
      board.connect(...wire);
    }
    board.point([]);
  };
  const help = async () => {
    const { helper } = puzzle;
    if (!helper || helping || solution.length - missing().length < helper.after || !missing().length) return;
    helping = true;
    context.say(helper.says);
    board.busy = true;
    await add(missing(), 260);
    board.busy = false;
    helping = false;
  };

  return {
    el: board.el,
    panel: table.el,
    score: () => {
      const results = attempt();
      // In order, a right answer after a wrong one is luck.
      const right = inOrder ? results.findIndex((r) => !r.ok) : results.filter((r) => r.ok).length;
      return (right < 0 ? rows.length : right) / rows.length;
    },
    async test(): Promise<Outcome> {
      table.reset();
      stale = true;
      board.busy = true;
      const results = attempt();
      for (const [i, row] of rows.entries()) {
        board.setInputs(row.set, !inOrder || i === 0);
        if (inOrder) table.point(i);
        else table.follow(row.set);
        if (row.turn) {
          await wait(260);
          board.setInputs({ [row.turn]: true });
          audio.play('crank');
          await wait(240);
          board.setInputs({ [row.turn]: false });
        } else if (inOrder) audio.play('switch');
        await wait(rows.length > 5 ? 330 : 480);
        table.mark(i, results[i]!);
        if (!results[i]!.ok) {
          board.busy = false;
          audio.play('fail');
          return { solved: false, message: explain(puzzle, row, results[i]!) };
        }
        audio.play('row');
        await wait(130);
      }
      if (inOrder) table.point(-1);
      board.busy = false;
      return { solved: true, message: '' };
    },
    async solve() {
      helping = true;
      board.busy = true;
      if (board.wires.length) board.setWires([]);
      await add(solution, 380);
      board.busy = false;
      helping = false;
    },
    clear: () => board.clear(),
    undo: () => board.undo(),
    spotlight: (ids) => board.spotlight(ids),
    demo: (on) => board.demo(on ? (puzzle.demo ?? []) : null),
    bench: benchItems(circuit, context.theme),
    save: () => ({ wires: board.wires }),
  };
}

export interface DialPuzzle {
  circuit: Circuit<PlacedPart>;
  /** The player's own wires from an earlier step, if this board carries on from it. */
  wires?: readonly Wire[];
  /** What to set, one after another. */
  targets: readonly { label: string; set: Inputs; reply?: string }[];
  /** Describes what the switches say now: '5 loaves'. */
  read(on: Readonly<Record<string, boolean>>): string;
  workshop?: Workshop;
  paint?(ctx: Ctx, board: Board, time: number): void;
}

/** Nothing to wire: set the switches so that the machine shows what is asked for. */
export function dialActivity(context: ActivityContext, puzzle: DialPuzzle): Activity {
  const { circuit, targets } = puzzle;
  const saved = (context.saved as { reached?: unknown } | undefined)?.reached;
  let reached = Number.isInteger(saved) ? Math.max(0, Math.min(targets.length - 1, saved as number)) : 0;

  const list = el('ol', { className: 'targets' });
  const now = el('p', { className: 'now' });
  const board: Board = new Board({
    theme: context.theme,
    circuit,
    wires: puzzle.wires,
    readonly: true,
    paint: puzzle.paint,
    onMessage: context.say,
    tips: () => context.store.data.settings.partTips,
    onInspect: puzzle.workshop && ((part) => openInside(puzzle.workshop!, part, board, context)),
    canInspect: (part) => opens(puzzle.workshop, part),
    onChange: () => {
      show();
      context.changed();
    },
  });
  const show = () => {
    list.replaceChildren(
      ...targets.map((t, i) =>
        el('li', { className: i < reached ? 'right' : i === reached ? 'here' : '' }, `${t.label}${i < reached ? ' ✓' : ''}`),
      ),
    );
    now.textContent = `Now: ${puzzle.read(board.reading.on)}`;
  };
  show();

  const matches = (set: Inputs) => Object.entries(set).every(([id, on]) => (board.inputs[id] === true) === on);
  return {
    el: board.el,
    panel: el('div', {}, list, now),
    score: () => reached / targets.length,
    async test(): Promise<Outcome> {
      const target = targets[reached] ?? targets.at(-1)!;
      if (!matches(target.set)) {
        audio.play('fail');
        return { solved: false, message: `${target.label}? This is ${puzzle.read(board.reading.on)}.` };
      }
      reached = Math.min(targets.length, reached + 1);
      show();
      if (reached === targets.length) return { solved: true, message: '' };
      audio.play('win');
      return { solved: false, message: target.reply ?? `Yes. Next: ${targets[reached]!.label}.` };
    },
    async solve() {
      board.busy = true;
      for (; reached < targets.length; reached++) {
        for (const [id, on] of Object.entries(targets[reached]!.set)) {
          if ((board.inputs[id] === true) === on) continue;
          board.setInputs({ [id]: on });
          audio.play('switch');
          show();
          await wait(reducedMotion() ? 0 : 260);
        }
        await wait(500);
      }
      show();
      board.busy = false;
    },
    clear: () => {
      board.setInputs(Object.fromEntries(Object.keys(board.inputs).map((id) => [id, false])));
      show();
    },
    spotlight: (ids) => board.spotlight(ids),
    bench: benchItems(circuit, context.theme),
    save: () => ({ reached }),
  };
}
