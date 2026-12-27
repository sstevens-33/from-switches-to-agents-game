// The 1984 machine on the desk: a gate made of transistors, keys and clicks arriving, and windows.

// ---- Transistors ----

/** A transistor is a switch with no moving parts. One kind closes on a 1, the other on a 0. */
export type Kind = 'on1' | 'on0';
export type Join = 'side' | 'row';
export interface Pair {
  kind: Kind;
  join: Join;
}

export function conducts({ kind, join }: Pair, a: boolean, b: boolean): boolean {
  const [x, y] = kind === 'on1' ? [a, b] : [!a, !b];
  return join === 'side' ? x || y : x && y;
}

/** The top pair joins the output to power, the bottom pair to ground. */
export function output(top: Pair, bottom: Pair, a: boolean, b: boolean): 0 | 1 | 'short' | 'floating' {
  const up = conducts(top, a, b);
  const down = conducts(bottom, a, b);
  return up ? (down ? 'short' : 1) : down ? 0 : 'floating';
}

export const ROWS = [
  [false, false],
  [false, true],
  [true, false],
  [true, true],
] as const;

// ---- Keys and clicks ----

export type Notice = 'after' | 'look' | 'interrupt';
export type Store = 'now' | 'note' | 'queue';

export interface Press {
  at: number;
  name: string;
}
/** A morning at the counter, while the machine adds up the week's wages until 'JOB'. */
export const PRESSES: readonly Press[] = [
  { at: 12, name: 'C' },
  { at: 14, name: 'A' },
  { at: 16, name: 'K' },
  { at: 18, name: 'E' },
  { at: 47, name: 'CLICK' },
  { at: 71, name: '2' },
  { at: 73, name: 'CLICK' },
];
export const JOB = 90;
/** How long it takes to deal with one press properly, such as drawing a letter. */
export const HANDLE = 6;
export const LOOK_EVERY = 10;

export interface Heard {
  /** Presses dealt with, in the order they were. */
  answered: number[];
  lost: number[];
}

/**
 * The keyboard holds only one press: a new one wipes the old. Everything depends on how soon
 * someone collects it, and where it is put.
 */
export function hear(notice: Notice, store: Store, presses: readonly Press[] = PRESSES): Heard {
  const answered: number[] = [];
  const waiting: number[] = [];
  let latch: number | null = null;
  /** Ticks left on the press being dealt with. */
  let busy = 0;
  for (let t = 0; t < JOB + HANDLE * (presses.length + 2); t++) {
    presses.forEach((p, i) => p.at === t && (latch = i));
    const collect = notice === 'interrupt' || (notice === 'look' && t % LOOK_EVERY === 0) || (notice === 'after' && t >= JOB);
    // While a press is being dealt with on the spot, nothing else is collected.
    const deaf = store === 'now' && busy > 0;
    if (collect && latch !== null && !deaf) {
      if (store === 'now') (answered.push(latch), (busy = HANDLE));
      else if (store === 'note') waiting.splice(0, waiting.length, latch);
      else waiting.push(latch);
      latch = null;
    }
    if (busy > 0) busy--;
    // Notes and queues are read by the program when it next comes round.
    else if (store !== 'now' && t % HANDLE === 0 && waiting.length) (answered.push(waiting.shift()!), (busy = HANDLE - 1));
  }
  return { answered, lost: presses.map((_, i) => i).filter((i) => !answered.includes(i)) };
}

// ---- Windows ----

export interface Pane {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
}
/** Opened in this order, so the last starts in front. */
export const PANES: readonly Pane[] = [
  { name: 'ORDERS', x: 16, y: 20, w: 140, h: 82 },
  { name: 'WAGES', x: 84, y: 56, w: 140, h: 86 },
  { name: 'OVEN', x: 186, y: 30, w: 118, h: 76 },
];

export type Doing = { click: readonly [number, number] } | { point: readonly [number, number] } | { type: string };
export const MORNING: readonly Doing[] = [
  { click: [100, 90] },
  { type: '9' },
  { point: [40, 40] },
  { type: '1' },
  { click: [30, 40] },
  { type: '12' },
  { click: [100, 90] },
  { type: '5' },
  { click: [270, 50] },
  { point: [100, 130] },
  { type: '220' },
];

export interface Rules {
  click: 'front' | 'first' | 'all' | null;
  raise: 'raise' | 'stay' | null;
  keys: 'clicked' | 'pointer' | 'front' | 'all' | null;
}
export interface Desktop {
  /** Back to front. */
  order: number[];
  pointer: readonly [number, number];
  clicked: number[];
  text: string[];
  /** Where each click landed, for checking. */
  hits: string[];
}

export const opened = (): Desktop => ({ order: PANES.map((_, i) => i), pointer: [0, 0], clicked: [], text: PANES.map(() => ''), hits: [] });

const inside = (p: Pane, [x, y]: readonly [number, number]) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h;
/** The frontmost window at a point. */
const top = (order: readonly number[], at: readonly [number, number]): number[] => {
  const hit = [...order].reverse().find((i) => inside(PANES[i]!, at));
  return hit === undefined ? [] : [hit];
};

export function act(rules: Rules, state: Desktop, doing: Doing): Desktop {
  const next: Desktop = { order: [...state.order], pointer: state.pointer, clicked: [...state.clicked], text: [...state.text], hits: [...state.hits] };
  if ('point' in doing) next.pointer = doing.point;
  else if ('click' in doing) {
    next.pointer = doing.click;
    const under = PANES.map((_, i) => i).filter((i) => inside(PANES[i]!, doing.click));
    next.clicked = rules.click === 'all' ? under : rules.click === 'first' ? under.slice(0, 1) : rules.click === 'front' ? top(next.order, doing.click) : [];
    next.hits.push(next.clicked.map((i) => PANES[i]!.name).join('+'));
    if (rules.raise === 'raise') next.order = [...next.order.filter((i) => !next.clicked.includes(i)), ...next.clicked];
  } else {
    const to =
      rules.keys === 'all'
        ? PANES.map((_, i) => i)
        : rules.keys === 'pointer'
          ? top(next.order, next.pointer)
          : rules.keys === 'front'
            ? next.order.slice(-1)
            : rules.keys === 'clicked'
              ? next.clicked
              : [];
    for (const i of to) next.text[i] += doing.type;
  }
  return next;
}

export const morning = (rules: Rules): Desktop => MORNING.reduce((s, d) => act(rules, s, d), opened());

export const RIGHT_RULES: Rules = { click: 'front', raise: 'raise', keys: 'clicked' };

/** What went wrong, or null if every click and key landed where the staff meant it. */
export function misdelivered(rules: Rules): string | null {
  const got = morning(rules);
  const want = morning(RIGHT_RULES);
  const hit = want.hits.findIndex((h, i) => got.hits[i] !== h);
  if (hit >= 0) return `Click ${hit + 1} reached ${got.hits[hit] || 'nothing'}. The baker could see they were pressing ${want.hits[hit]}.`;
  const box = want.text.findIndex((t, i) => got.text[i] !== t);
  if (box >= 0) return `The ${PANES[box]!.name} window reads "${got.text[box]}". It should read "${want.text[box]}".`;
  return null;
}
