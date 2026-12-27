// The interlude's puzzles. Its mechanic is the zoom: from the desk down to one transistor, where
// the gate from chapter 1 is still doing the same job.
import { audio } from '../../engine/audio';
import { button, el } from '../../engine/dom';
import { box, dither, line, rect, text, type Ctx } from '../../engine/pixel';
import type { StepDef } from '../../engine/types';
import {
  HANDLE,
  JOB,
  LOOK_EVERY,
  MORNING,
  PANES,
  PRESSES,
  ROWS,
  RIGHT_RULES,
  act,
  hear,
  misdelivered,
  opened,
  output,
  type Desktop,
  type Heard,
  type Notice,
  type Pair,
  type Rules,
  type Store,
} from '../../sim/desktop';
import { benchItem, chooser, fail, field, oneOf, pause, saved, tag, win } from '../ch4/common';
import { desk, type Hot, type Region } from '../ch3/desk';

/** Black, white and two greys: the screens of 1984. */
export const THEME = { dark: '#17171c', mid: '#55555f', metal: '#bcbcc4', light: '#fbfbf2' };
const theme = THEME;
const { dark, mid, metal, light } = theme;

const item = (name: string, about: string, draw: (ctx: Ctx) => void) => benchItem(theme, name, about, draw);
const TRANSISTOR_ITEM = item('Transistor', 'A switch with no moving parts. A voltage on its gate lets current through, or stops it.', (ctx) => {
  transistor(ctx, 18, 4, 'on1', 'A');
});
const POWER_ITEM = item('Power and ground', 'Joined to power, a wire reads 1. Joined to ground, it reads 0. Joined to both is a short circuit.', (ctx) => {
  rect(ctx, light, 10, 8, 40, 3);
  for (let i = 0; i < 3; i++) rect(ctx, light, 20 + i * 4, 24 + i * 4, 20 - i * 8, 2);
});
const CHIP_ITEM = item('Chip', 'Many transistors and their wires, made all at once on one small piece of silicon.', (ctx) => {
  box(ctx, light, mid, 16, 6, 28, 24);
  for (let i = 0; i < 4; i++) (rect(ctx, metal, 10, 9 + i * 5, 6, 2), rect(ctx, metal, 44, 9 + i * 5, 6, 2));
});
const KEYBOARD_ITEM = item('Keyboard and mouse', 'Each press sends a signal to the machine. The machine holds only the latest one.', (ctx) => {
  box(ctx, light, dark, 4, 12, 40, 18);
  for (let i = 0; i < 12; i++) rect(ctx, metal, 8 + (i % 4) * 8, 15 + Math.floor(i / 4) * 5, 5, 3);
  box(ctx, light, mid, 48, 10, 9, 14);
});
const WINDOW_ITEM = item('Windows', 'A box on the screen belonging to one program. They can overlap, so one can hide another.', (ctx) => {
  box(ctx, dark, light, 6, 4, 34, 22);
  box(ctx, dark, light, 20, 12, 34, 22);
  rect(ctx, mid, 21, 13, 32, 4);
});

// ---- A gate from transistors ----

/** A transistor drawn upright, with its gate on the left. A circle on the gate means "closes on 0". */
function transistor(ctx: Ctx, x: number, y: number, kind: Pair['kind'] | null, gate: string): void {
  rect(ctx, light, x + 12, y, 1, 6);
  rect(ctx, light, x + 12, y + 18, 1, 6);
  rect(ctx, light, x + 6, y + 6, 7, 1);
  rect(ctx, light, x + 6, y + 17, 7, 1);
  rect(ctx, light, x + 6, y + 6, 1, 12);
  rect(ctx, metal, x + 3, y + 7, 1, 10);
  if (kind === 'on0') (box(ctx, light, dark, x - 1, y + 9, 5, 5), rect(ctx, metal, x - 5, y + 11, 4, 1));
  else rect(ctx, metal, x - 5, y + 11, 9, 1);
  if (kind === null) text(ctx, light, '?', x + 14, y + 9);
  text(ctx, light, gate, x - 11, y + 9, { small: true });
}

function half(ctx: Ctx, pair: Partial<Pair>, y: number): void {
  const kind = pair.kind ?? null;
  if (pair.join === 'row') {
    transistor(ctx, 148, y, kind, 'A');
    transistor(ctx, 148, y + 24, kind, 'B');
  } else if (pair.join === 'side') {
    transistor(ctx, 124, y + 12, kind, 'A');
    transistor(ctx, 172, y + 12, kind, 'B');
    for (const at of [y + 12, y + 35]) rect(ctx, light, 136, at, 49, 1);
    rect(ctx, light, 160, y, 1, 12);
    rect(ctx, light, 160, y + 36, 1, 12);
  } else {
    box(ctx, mid, dark, 130, y + 8, 60, 32);
    text(ctx, metal, '?', 160, y + 20, { scale: 2, align: 'center' });
  }
}

const isPair = (p: { kind: unknown; join: unknown }): p is Pair => (p.kind === 'on1' || p.kind === 'on0') && (p.join === 'side' || p.join === 'row');

export const transistors: StepDef['create'] = (context) => {
  const stored = saved(context.saved);
  const read = (x: unknown) => ({ kind: oneOf<Pair['kind'] | undefined>(['on1', 'on0'], saved(x).kind, undefined), join: oneOf<Pair['join'] | undefined>(['side', 'row'], saved(x).join, undefined) });
  const top = read(stored.top);
  const bottom = read(stored.bottom);
  /** The row of the table being shown, or -1. */
  let row = -1;
  const own = context.store.data.parts.nand === 'own';
  const view = desk(theme, {}, (ctx) => {
    const [a, b] = row < 0 ? [false, false] : ROWS[row]!;
    rect(ctx, light, 120, 14, 80, 2);
    text(ctx, light, 'POWER = 1', 204, 12, { small: true });
    half(ctx, top, 16);
    rect(ctx, light, 160, 64, 1, 16);
    rect(ctx, light, 160, 72, 60, 1);
    const out = row >= 0 && isPair(top) && isPair(bottom) ? output(top, bottom, a, b) : null;
    box(ctx, light, out === 1 ? light : dark, 220, 65, 16, 16);
    text(ctx, out === 1 ? dark : light, out === null ? '?' : out === 1 ? '1' : out === 0 ? '0' : '!', 228, 70, { align: 'center' });
    text(ctx, light, 'OUT', 228, 56, { small: true, align: 'center' });
    half(ctx, bottom, 80);
    for (let i = 0; i < 3; i++) rect(ctx, light, 144 + i * 6, 129 + i * 3, 32 - i * 12, 1);
    text(ctx, light, 'GROUND = 0', 204, 129, { small: true });
    // What it must do.
    text(ctx, metal, 'YOUR NAND', 18, 30, { small: true });
    text(ctx, light, 'A B  OUT', 18, 40);
    ROWS.forEach(([x, y], i) => {
      if (i === row) rect(ctx, mid, 14, 50 + i * 12, 56, 11);
      text(ctx, light, `${+x} ${+y}   ${x && y ? 0 : 1}`, 18, 52 + i * 12);
    });
    if (row >= 0) text(ctx, light, `A = ${+a}   B = ${+b}`, 160, 144, { align: 'center' });
    text(ctx, metal, 'A CIRCLE ON THE GATE: CLOSES ON 0', 160, 166, { small: true, align: 'center' });
  });
  const selects = ([['top', top], ['bottom', bottom]] as const).flatMap(([name, pair]) => [
    chooser(`Kind of the ${name} pair`, [['on1', 'close on a 1'], ['on0', 'close on a 0']], pair.kind ?? null, (v) => {
      pair.kind = (v ?? undefined) as Pair['kind'] | undefined;
      changed();
    }),
    chooser(`Joining of the ${name} pair`, [['side', 'side by side'], ['row', 'one after another']], pair.join ?? null, (v) => {
      pair.join = (v ?? undefined) as Pair['join'] | undefined;
      changed();
    }),
  ]);
  const changed = () => {
    row = -1;
    context.changed();
  };
  const set = (t: Partial<Pair>, b: Partial<Pair>) => {
    Object.assign(top, { kind: t.kind, join: t.join });
    Object.assign(bottom, { kind: b.kind, join: b.join });
    [top.kind, top.join, bottom.kind, bottom.join].forEach((v, i) => (selects[i]!.value = v ?? ''));
    changed();
  };
  const solution: [Pair, Pair] = [{ kind: 'on0', join: 'side' }, { kind: 'on1', join: 'row' }];
  return {
    el: view.el,
    panel: el(
      'div',
      { className: 'stacked' },
      el('p', { className: 'small', textContent: own ? 'The table is the NAND you wired from relays in chapter 1.' : 'The table is the NAND of chapter 1.' }),
      el('fieldset', { className: 'choices' }, el('legend', { textContent: 'Top pair, to power' }), field('They', selects[0]!), field('Joined', selects[1]!)),
      el('fieldset', { className: 'choices' }, el('legend', { textContent: 'Bottom pair, to ground' }), field('They', selects[2]!), field('Joined', selects[3]!)),
    ),
    score: () => (isPair(top) && isPair(bottom) ? ROWS.filter(([a, b]) => output(top, bottom, a, b) === (a && b ? 0 : 1)).length / 4 : 0),
    async test() {
      if (!isPair(top) || !isPair(bottom)) return fail('Choose a kind and a joining for both pairs.');
      for (row = 0; row < 4; row++) {
        audio.play('cut');
        await pause(500);
        const [a, b] = ROWS[row]!;
        const out = output(top, bottom, a, b);
        if (out === 'short') return fail(`With A=${+a} and B=${+b}, power runs straight into ground. That is a short circuit, and it gets hot.`);
        if (out === 'floating') return fail(`With A=${+a} and B=${+b}, OUT is joined to nothing, so it is neither 1 nor 0.`);
        if (out !== (a && b ? 0 : 1)) return fail(`With A=${+a} and B=${+b}, OUT is ${out}. NAND says ${a && b ? 0 : 1}.`);
      }
      row = 3;
      return win;
    },
    async solve() {
      set({}, {});
      await pause(300);
      set(...solution);
      await pause(500);
    },
    clear: () => set({}, {}),
    bench: [TRANSISTOR_ITEM, POWER_ITEM],
    keys: 'Keys: Tab to a list, arrows to choose, T test, H hint, W what is this.',
    save: () => ({ top, bottom }),
  };
};

// ---- Fit it on the counter ----

export type Switches = 'relay' | 'transistor';
export type Packing = 'boards' | 'chip';
export interface Build {
  parts: string;
  size: string;
  power: string;
  wages: string;
  wrong: string | null;
}
/** Rough figures of our own, to show the shape of the change. The codex says so. */
export function build(switches: Switches, packing: Packing): Build {
  if (switches === 'relay') {
    return {
      parts: '21,000 relays',
      size: 'A whole room',
      power: 'Many sockets',
      wages: 'About a minute',
      wrong: packing === 'chip' ? 'A relay has metal that moves. It cannot be printed onto a chip.' : 'Relays fill the room, not the counter.',
    };
  }
  return packing === 'boards'
    ? { parts: '42,000 transistors', size: 'A wardrobe', power: 'A few sockets', wages: 'A blink', wrong: 'Faster and cooler, but thousands of boards still will not fit on a counter.' }
    : { parts: '1 chip', size: 'A thumbnail', power: 'One socket', wages: 'Less than a blink', wrong: null };
}

export const shrinking: StepDef['create'] = (context) => {
  const stored = saved(context.saved);
  let switches = oneOf<Switches>(['relay', 'transistor'], stored.switches, 'relay');
  let packing = oneOf<Packing>(['boards', 'chip'], stored.packing, 'boards');
  let ran = false;
  let sum = false;
  const view = desk(theme, {}, (ctx) => {
    const b = build(switches, packing);
    text(ctx, metal, 'RELAY, BUILT THIS WAY', 8, 8, { small: true });
    // The counter, and the machine drawn to scale with it.
    rect(ctx, metal, 8, 124, 150, 4);
    rect(ctx, mid, 14, 128, 138, 42);
    text(ctx, light, 'THE COUNTER', 83, 146, { small: true, align: 'center' });
    const [w, h] = switches === 'relay' ? [150, 108] : packing === 'boards' ? [70, 96] : [20, 14];
    const x = 83 - w / 2;
    box(ctx, light, dark, x, 124 - h, w, h);
    if (packing === 'chip' && switches === 'transistor') for (let i = 0; i < 4; i++) (rect(ctx, light, x - 3, 112 + i * 3, 3, 1), rect(ctx, light, x + w, 112 + i * 3, 3, 1));
    else dither(ctx, mid, x + 3, 127 - h, w - 6, h - 6, switches === 'relay' ? 3 : 2);
    const rows = [['PARTS', b.parts], ['SIZE', b.size], ['POWER', b.power], ["WEEK'S WAGES", b.wages]] as const;
    rows.forEach(([name, value], i) => {
      const y = 22 + i * 30;
      box(ctx, mid, dark, 170, y, 142, 26);
      text(ctx, metal, name, 176, y + 4, { small: true });
      text(ctx, light, value, 176, y + 14);
    });
    box(ctx, light, sum ? light : dark, 170, 146, 142, 20);
    text(ctx, sum ? dark : light, sum ? '57 + 75 = 132' : '57 + 75 = ?', 241, 152, { align: 'center' });
  });
  const selects = [
    chooser('Built from', [['relay', 'relays'], ['transistor', 'transistors']], switches, (v) => ((switches = v as Switches), changed()), false),
    chooser('Put together as', [['boards', 'separate parts on boards'], ['chip', 'one chip']], packing, (v) => ((packing = v as Packing), changed()), false),
  ];
  const changed = () => {
    ran = sum = false;
    context.changed();
  };
  const set = (s: Switches, p: Packing) => {
    switches = s;
    packing = p;
    selects[0]!.value = s;
    selects[1]!.value = p;
    changed();
  };
  return {
    el: view.el,
    panel: el(
      'div',
      { className: 'stacked' },
      field('Built from', selects[0]!, true),
      field('Put together as', selects[1]!, true),
      el('p', { className: 'small', textContent: "The counter needs a machine that fits under it, runs from one wall socket, and finishes while a customer waits." }),
    ),
    testLabel: 'Switch it on',
    score: () => (build(switches, packing).wrong ? (switches === 'transistor' ? 0.5 : ran ? 0.2 : 0) : 1),
    async test() {
      ran = true;
      sum = false;
      await pause(switches === 'relay' ? 1600 : switches === 'transistor' && packing === 'boards' ? 500 : 100);
      const b = build(switches, packing);
      sum = !(switches === 'relay' && packing === 'chip');
      return b.wrong ? fail(`${b.wrong} ${sum ? 'The sum still comes out 132.' : ''}`.trim()) : win;
    },
    async solve() {
      set('transistor', 'chip');
      await pause(500);
    },
    clear: () => set('relay', 'boards'),
    bench: [TRANSISTOR_ITEM, CHIP_ITEM],
    keys: 'Keys: Tab to a list, arrows to choose, T switch on, H hint, W what is this.',
    save: () => ({ switches, packing }),
  };
};

// ---- Zoom to the gate ----

interface Spot {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Zoom in on this one. Any other gets 'no'. */
  into?: boolean;
  no?: string;
}
interface Level {
  title: string;
  spots: readonly Spot[];
  paint?(ctx: Ctx): void;
}
const spot = (id: string, name: string, x: number, y: number, w: number, h: number, no?: string): Spot => ({ id, name, x, y, w, h, ...(no ? { no } : { into: true }) });

export const LEVELS: readonly Level[] = [
  {
    title: 'THE COUNTER',
    spots: [
      spot('screen', 'SCREEN', 90, 30, 100, 66, 'The screen only shows what it is told.'),
      spot('case', 'CASE', 90, 104, 100, 30),
      spot('keys', 'KEYBOARD', 200, 116, 90, 24, 'The keyboard only sends presses.'),
    ],
  },
  {
    title: 'INSIDE THE CASE',
    spots: [
      spot('cpu', 'PROCESSOR', 40, 50, 76, 64),
      spot('mem1', 'MEMORY', 140, 36, 56, 30, 'Numbers wait here. No sums are done.'),
      spot('mem2', 'MEMORY', 204, 36, 56, 30, 'Numbers wait here. No sums are done.'),
      spot('video', 'SCREEN CHIP', 140, 96, 76, 34, 'This one draws pictures.'),
    ],
  },
  {
    title: 'ON THE CHIP: YOUR CPU',
    spots: [
      spot('line', 'LINE COUNTER', 20, 30, 88, 34, 'This keeps your place in the program.'),
      spot('instr', 'INSTRUCTION', 116, 30, 88, 34, 'This holds the order being done.'),
      spot('control', 'CONTROL', 212, 30, 88, 34, 'This opens the paths. You wired it in chapter 2.'),
      spot('a', 'A', 60, 90, 70, 44, 'A holds a number. It does not add it.'),
      spot('adder', 'ADDER', 160, 90, 110, 44),
    ],
  },
  {
    title: 'YOUR ADDER: EIGHT COLUMNS',
    spots: Array.from({ length: 8 }, (_, i) =>
      spot(`col${i}`, i === 7 ? '1S' : `${2 ** (7 - i)}S`, 12 + i * 37, 56, 33, 60, i === 7 ? undefined : 'Start with the first two bits, at the 1s end.'),
    ),
  },
  {
    title: 'ONE COLUMN: GATES',
    spots: [
      spot('gate1', 'NAND', 40, 60, 40, 28),
      spot('gate2', 'NAND', 104, 36, 40, 28),
      spot('gate3', 'NAND', 104, 92, 40, 28),
      spot('gate4', 'NAND', 168, 60, 40, 28),
      spot('gate5', 'NAND', 232, 92, 40, 28),
    ],
  },
  { title: 'ONE NAND: FOUR TRANSISTORS', spots: [] },
];

export const zooming: StepDef['create'] = (context) => {
  let level = 0;
  const own = context.store.data.parts.adder === 'own';
  const note = el('p', { className: 'now', attrs: { role: 'status' } });
  const view = desk(theme, {}, (ctx) => {
    const now = LEVELS[level]!;
    text(ctx, light, `${level + 1} OF ${LEVELS.length}: ${now.title}`, 8, 8, { small: true });
    if (level === 5) {
      rect(ctx, light, 120, 22, 80, 2);
      text(ctx, light, 'POWER', 204, 20, { small: true });
      half(ctx, { kind: 'on0', join: 'side' }, 24);
      rect(ctx, light, 160, 72, 1, 16);
      rect(ctx, light, 160, 80, 60, 1);
      text(ctx, light, 'OUT', 224, 78, { small: true });
      half(ctx, { kind: 'on1', join: 'row' }, 88);
      for (let i = 0; i < 3; i++) rect(ctx, light, 144 + i * 6, 137 + i * 3, 32 - i * 12, 1);
      text(ctx, light, 'THE SAME NAND AS 1937, ON A SMALLER SCALE', 160, 160, { small: true, align: 'center' });
      return;
    }
    if (level === 4) {
      for (const [x0, y0, x1, y1] of [[80, 70, 104, 50], [80, 78, 104, 106], [144, 50, 168, 70], [144, 106, 168, 78], [208, 74, 290, 74], [80, 74, 232, 106]] as const) {
        line(ctx, mid, x0, y0, x1, y1);
      }
      text(ctx, metal, 'SUM', 294, 71, { small: true });
      text(ctx, metal, 'CARRY', 276, 103, { small: true });
    }
    if (level === 1) rect(ctx, mid, 24, 24, 270, 122);
    if (level === 2) box(ctx, light, dark, 10, 20, 300, 140);
    if (level === 0) rect(ctx, metal, 40, 142, 260, 4);
    for (const s of now.spots) {
      box(ctx, light, level === 3 ? mid : dark, s.x, s.y, s.w, s.h);
      text(ctx, light, s.name, s.x + s.w / 2, s.y + s.h / 2 - 3, { small: true, align: 'center' });
    }
    text(ctx, metal, 'PRESS A PART TO LOOK CLOSER', 160, 170, { small: true, align: 'center' });
  });
  const show = () => {
    back.disabled = level === 0;
    const hot: Hot[] = LEVELS[level]!.spots.map((s) => ({
      id: s.id,
      label: `Look closer at ${s.name.toLowerCase()}`,
      x: s.x,
      y: s.y,
      w: s.w,
      h: s.h,
      run: () => {
        if (s.no) {
          note.textContent = s.no;
          audio.play('cut');
          return;
        }
        go(level + 1);
      },
    }));
    view.hot(hot);
  };
  const go = (to: number) => {
    level = to;
    audio.play('page');
    note.textContent =
      level === LEVELS.length - 1
        ? `There it is: the NAND from chapter 1. ${own ? 'Your adder is made of nothing else.' : 'The whole adder is made of nothing else.'}`
        : '';
    show();
  };
  const back = button('Zoom out', () => go(Math.max(0, level - 1)));
  show();
  return {
    el: view.el,
    panel: el('div', { className: 'stacked' }, el('p', { className: 'small', textContent: 'Follow the adding: which part, then which part inside it?' }), back, note),
    testLabel: 'I found it',
    score: () => level / (LEVELS.length - 1),
    async test() {
      return level === LEVELS.length - 1 ? win : fail(`You are looking at ${LEVELS[level]!.title.toLowerCase()}. The transistors are further in.`);
    },
    async solve() {
      level = 0;
      show();
      while (level < LEVELS.length - 1) {
        await pause(600);
        go(level + 1);
      }
    },
    clear: () => go(0),
    bench: [CHIP_ITEM, TRANSISTOR_ITEM],
    keys: 'Keys: Tab or arrows to a part, Space to look closer, T done, H hint, W what is this.',
    save: () => undefined,
  };
};

// ---- Hear every press ----

const NOTICES: readonly (readonly [Notice, string])[] = [
  ['after', 'when the wages are done'],
  ['look', `every ${LOOK_EVERY} ticks`],
  ['interrupt', 'at once: the press interrupts'],
];
const STORES: readonly (readonly [Store, string])[] = [
  ['now', 'dealt with on the spot'],
  ['note', 'kept in one note'],
  ['queue', 'added to a queue'],
];

export const listening: StepDef['create'] = (context) => {
  const stored = saved(context.saved);
  let notice = oneOf<Notice | null>(['after', 'look', 'interrupt'], stored.notice, null);
  let store = oneOf<Store | null>(['now', 'note', 'queue'], stored.store, null);
  let heard: Heard | null = null;
  /** How far the replay has got, in ticks. */
  let now = 0;
  const END = JOB + 20;
  const xAt = (t: number) => 12 + (t / END) * 296;
  const regions: Record<string, Region> = { presses: { x: 8, y: 30, w: 304, h: 40, name: 'PRESSES, AS THEY HAPPEN', titled: true } };
  const view = desk(theme, regions, (ctx) => {
    text(ctx, metal, 'PRESSES, AS THE BAKERS MAKE THEM', 8, 22, { small: true });
    box(ctx, mid, dark, 8, 30, 304, 40);
    PRESSES.forEach((p, i) => {
      if (p.at > now && heard) return;
      const y = 34 + (i % 2) * 17;
      tag(ctx, light, dark, light, p.name, Math.round(xAt(p.at)) + (p.name === 'CLICK' ? 4 : 0), y);
    });
    text(ctx, metal, `THE MACHINE IS ADDING THE WAGES UNTIL TICK ${JOB}`, 8, 78, { small: true });
    box(ctx, mid, dark, 8, 86, 304, 8);
    rect(ctx, metal, 10, 88, Math.min(now, JOB) * (300 / END), 4);
    if (heard) rect(ctx, light, xAt(now), 30, 1, 64);
    text(ctx, metal, 'ANSWERED, IN ORDER', 8, 106, { small: true });
    box(ctx, mid, dark, 8, 114, 304, 20);
    heard?.answered.forEach((i, n) => {
      if (PRESSES[i]!.at > now) return;
      tag(ctx, light, light, dark, PRESSES[i]!.name, 26 + n * 40, 119);
    });
    const lost = heard && now >= END ? heard.lost : [];
    text(ctx, light, lost.length ? `LOST: ${lost.map((i) => PRESSES[i]!.name).join(' ')}` : heard && now >= END ? 'NOTHING LOST' : '', 160, 144, { align: 'center' });
    text(ctx, metal, `THE KEYBOARD HOLDS ONE PRESS. ANSWERING ONE TAKES ${HANDLE} TICKS.`, 160, 162, { small: true, align: 'center' });
  });
  const selects = [
    chooser('The machine notices a press', NOTICES, notice, (v) => ((notice = v as Notice | null), changed())),
    chooser('The press is then', STORES, store, (v) => ((store = v as Store | null), changed())),
  ];
  const changed = () => {
    heard = null;
    now = 0;
    context.changed();
  };
  const set = (n: Notice | null, s: Store | null) => {
    notice = n;
    store = s;
    selects[0]!.value = n ?? '';
    selects[1]!.value = s ?? '';
    changed();
  };
  return {
    el: view.el,
    panel: el('div', { className: 'stacked' }, field('It notices', selects[0]!, true), field('The press is', selects[1]!, true)),
    testLabel: 'Play the morning',
    score: () => (notice === 'interrupt' ? 0.5 : 0) + (store === 'queue' ? 0.5 : 0),
    async test() {
      if (!notice || !store) return fail('Choose when the machine notices, and what it does with a press.');
      heard = hear(notice, store);
      for (now = 0; now < END; now += 3) {
        await pause(50);
        if (now % 18 === 0) audio.play('cut');
      }
      now = END;
      if (!heard.lost.length) return win;
      const names = heard.lost.map((i) => PRESSES[i]!.name).join(', ');
      const why =
        notice !== 'interrupt'
          ? 'Each new press wiped the one before, before the machine looked.'
          : store === 'now'
            ? 'While it was busy with one press, the next ones wiped each other.'
            : 'One note holds one press. A newer one took its place.';
      return fail(`Lost: ${names}. ${why}`);
    },
    async solve() {
      set('interrupt', 'queue');
      await pause(500);
    },
    clear: () => set(null, null),
    bench: [KEYBOARD_ITEM],
    keys: 'Keys: Tab to a list, arrows to choose, T play, H hint, W what is this.',
    save: () => ({ notice, store }),
  };
};

// ---- Reach the right window ----

const CLICKS = [['front', 'the front window there'], ['first', 'the window opened first'], ['all', 'every window there']] as const;
const RAISES = [['raise', 'comes to the front'], ['stay', 'stays where it is']] as const;
const KEYS = [['clicked', 'the window last clicked'], ['pointer', 'the window under the pointer'], ['front', 'the front window'], ['all', 'every window']] as const;

export const windowing: StepDef['create'] = (context) => {
  const stored = saved(context.saved);
  const rules: Rules = {
    click: oneOf<Rules['click']>(['front', 'first', 'all'], stored.click, null),
    raise: oneOf<Rules['raise']>(['raise', 'stay'], stored.raise, null),
    keys: oneOf<Rules['keys']>(['clicked', 'pointer', 'front', 'all'], stored.keys, null),
  };
  let state: Desktop = opened();
  let doing = -1;
  const note = el('p', { className: 'now', attrs: { role: 'status' } });
  const view = desk(theme, {}, (ctx) => {
    rect(ctx, metal, 6, 6, 308, 146);
    dither(ctx, mid, 6, 6, 308, 146, 1);
    for (const i of state.order) {
      const p = PANES[i]!;
      box(ctx, dark, light, p.x, p.y, p.w, p.h);
      rect(ctx, dark, p.x, p.y + 11, p.w, 1);
      for (let s = 0; s < 3; s++) rect(ctx, mid, p.x + 3, p.y + 3 + s * 3, p.w - 6, 1);
      tag(ctx, light, light, dark, p.name, p.x + p.w / 2, p.y + 1);
      text(ctx, dark, state.text[i]!.slice(-12), p.x + 6, p.y + 18);
      if (state.clicked.includes(i)) box(ctx, dark, light, p.x + p.w - 10, p.y + p.h - 10, 7, 7);
    }
    if (doing >= 0) {
      const [x, y] = state.pointer;
      // An arrow.
      for (let i = 0; i < 8; i++) rect(ctx, dark, x, y + i, Math.max(1, 6 - Math.abs(i - 5)) + (i < 5 ? i - 1 : 0), 1);
      line(ctx, light, x, y, x + 5, y + 5);
    }
    const d = MORNING[doing];
    const words = !d ? 'THE BAKERS WILL CLICK AND TYPE' : 'click' in d ? 'A BAKER CLICKS' : 'point' in d ? 'THE MOUSE MOVES, NO CLICK' : `A BAKER TYPES ${d.type}`;
    box(ctx, light, dark, 6, 156, 308, 18);
    text(ctx, light, words, 160, 162, { align: 'center' });
  });
  const pick = <K extends keyof Rules>(key: K, label: string, options: readonly (readonly [string, string])[]) =>
    chooser(label, options, rules[key], (v) => {
      rules[key] = v as Rules[K];
      changed();
    });
  const selects = [pick('click', 'A click goes to', CLICKS), pick('raise', 'A clicked window', RAISES), pick('keys', 'Typing goes to', KEYS)];
  const changed = () => {
    state = opened();
    doing = -1;
    note.textContent = '';
    context.changed();
  };
  const set = (next: Rules) => {
    Object.assign(rules, next);
    [rules.click, rules.raise, rules.keys].forEach((v, i) => (selects[i]!.value = v ?? ''));
    changed();
  };
  return {
    el: view.el,
    panel: el('div', { className: 'stacked' }, field('A click goes to', selects[0]!, true), field('A clicked window', selects[1]!, true), field('Typing goes to', selects[2]!, true), note),
    testLabel: 'Play the morning',
    score: () => (rules.click === 'front' ? 1 : 0) / 3 + (rules.raise === 'raise' ? 1 : 0) / 3 + (rules.keys === 'clicked' || rules.keys === 'front' ? 1 : 0) / 3,
    async test() {
      if (!rules.click || !rules.raise || !rules.keys) return fail('Choose all three rules.');
      state = opened();
      for (doing = 0; doing < MORNING.length; doing++) {
        state = act(rules, state, MORNING[doing]!);
        audio.play('cut');
        await pause(420);
      }
      doing = MORNING.length - 1;
      const why = misdelivered(rules);
      note.textContent = why ? '' : 'Every click and key landed where the baker meant it.';
      return why ? fail(why) : win;
    },
    async solve() {
      set(RIGHT_RULES);
      await pause(500);
    },
    clear: () => set({ click: null, raise: null, keys: null }),
    bench: [WINDOW_ITEM, KEYBOARD_ITEM],
    keys: 'Keys: Tab to a list, arrows to choose, T play, H hint, W what is this.',
    save: () => ({ ...rules }),
  };
};
