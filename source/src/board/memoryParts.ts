// Parts that arrive with chapter 2: buttons, the crank, things that remember, and thick wires.
import { box, disc, line, rect, text, type Ctx } from '../engine/pixel';
import { chip, label, pin, type PlacedPart, type Shape, type Theme } from './draw';

export const ABOUT_MEMORY: Record<string, string> = {
  push: 'Hold it down and it sends 1. Let go and it springs back to 0.',
  pushRest1: 'The other way round: it sends 1 all the time, and 0 only while you hold it down.',
  crank: 'One turn sends one beat: 1 for a moment, then 0 again.',
  latch: 'Your two crossed NANDs. A 0 on SET makes it 1. A 0 on CLR makes it 0. Otherwise it holds.',
  bit: 'Copies IN while COPY is 1. While COPY is 0 it holds what it has.',
  cell: 'Holds one digit. It takes the digit above it only at the moment a beat arrives on its left.',
  codes: 'Reads a three-digit code and turns on exactly one line: the one with that number.',
  cards: "Penn's slips, one number each. Click for the next slip.",
  adder8: 'Your eight-column adder from 1937, in one box. A thick wire is eight wires side by side.',
  reg8: 'Your eight cells in one box. It takes the number on its left when a beat arrives, and holds it.',
  screen: 'Shows the number on its thick wire.',
  tube: '32 numbered boxes, eight digits each, shown on a glass tube. A bright block is 1, a dot is 0.',
  lineCounter: 'Holds the number of the box to fetch next. It moves on by one after each fetch.',
  instruction: 'Holds the instruction being carried out: three digits for what, five for which box.',
  accumulator: 'The one number being worked on. Every sum starts here and ends here.',
  adderBox: 'Your adder, which can also subtract. It joins A and the box that is picked.',
  nearShelf: 'Four quick boxes right beside the machine. A trip here takes one beat.',
  tape: 'A paper strip. OUT prints the number in A on it.',
  bigCrank: 'Turn it once for one beat. It takes two beats to carry out one instruction: fetch, then do.',
};

/** A spring button on a plate, with what it is sending written on it. */
function button(ctx: Ctx, t: Theme, p: PlacedPart, down: boolean, sends: boolean): void {
  const { x, y } = p;
  rect(ctx, t.metal, x + 24, y + 12, 5, 1);
  box(ctx, t.metal, t.mid, x, y + 8, 25, 13);
  const top = down ? y + 5 : y;
  box(ctx, t.metal, sends ? t.light : t.dark, x + 4, top, 17, y + 11 - top);
  if (!down) text(ctx, sends ? t.dark : t.metal, sends ? '1' : '0', x + 10, y + 2);
  else text(ctx, t.light, sends ? '1' : '0', x + 10, y + 12);
  if (p.label) text(ctx, t.light, p.label, x + 13, y - 11, { align: 'center' });
}

/** The handle goes once round for each beat. 'angle' is in turns. */
export function crankWheel(ctx: Ctx, t: Theme, cx: number, cy: number, r: number, angle: number): void {
  const a = (angle - 0.25) * Math.PI * 2;
  disc(ctx, t.metal, cx, cy, r - 0.3);
  disc(ctx, t.dark, cx, cy, r - 1.3);
  disc(ctx, t.mid, cx, cy, r - 3.3);
  const [hx, hy] = [cx + Math.cos(a) * (r - 1), cy + Math.sin(a) * (r - 1)];
  line(ctx, t.light, cx - 1, cy - 1, hx - 1, hy - 1, 2);
  disc(ctx, t.metal, cx, cy, 2);
  disc(ctx, t.dark, hx, hy, 4);
  disc(ctx, t.light, hx, hy, 3);
}

export const TUBE = { w: 148, h: 148, left: 27, top: 25, column: 52, row: 6 };

/** The empty glass, before anything is written on it. */
export function glass(ctx: Ctx, t: Theme, x: number, y: number): void {
  const r = TUBE.w / 2;
  // A little under a whole number, or a disc grows a one-pixel point on each side.
  disc(ctx, t.metal, x + r, y + r, r - 0.3);
  disc(ctx, t.mid, x + r, y + r, r - 2.3);
  disc(ctx, t.dark, x + r, y + r, r - 4.3);
  text(ctx, t.metal, 'MEMORY', x + r, y + 11, { align: 'center' });
}

export function drawByte(ctx: Ctx, on: string, off: string, value: number, x: number, y: number): void {
  for (let i = 0; i < 8; i++) {
    if ((value >> (7 - i)) & 1) rect(ctx, on, x + i * 4, y, 3, 4);
    else rect(ctx, off, x + i * 4 + 1, y + 2, 1, 1);
  }
}

const picture = (w: number, h: number, title: string): Shape => ({
  w,
  h,
  pins: {},
  titled: true,
  draw: (ctx, t, p) => {
    box(ctx, t.metal, t.mid, p.x, p.y, w, h);
    text(ctx, t.light, title, p.x + 5, p.y + 3, { small: true });
  },
});

export const MEMORY_SHAPES: Record<string, Shape> = {
  push: {
    w: 28,
    h: 20,
    pins: { out: pin(28, 12, 'right', 'output') },
    draw: (ctx, t, p, on) => button(ctx, t, p, on, on),
  },
  pushRest1: {
    w: 28,
    h: 20,
    pins: { out: pin(28, 12, 'right', 'output') },
    draw: (ctx, t, p, on) => button(ctx, t, p, !on, on),
  },
  crank: {
    w: 32,
    h: 32,
    pins: { out: pin(32, 16, 'right', 'output') },
    draw: (ctx, t, p, on) => {
      rect(ctx, t.metal, p.x + 26, p.y + 16, 7, 1);
      crankWheel(ctx, t, p.x + 14, p.y + 16, 12, on ? 0.5 : 0);
      if (p.label) text(ctx, t.light, p.label, p.x + 15, p.y + 33, { align: 'center' });
    },
  },
  latch: {
    w: 48,
    h: 40,
    pins: {
      set: pin(0, 12, 'left', 'set', 'SET'),
      clear: pin(0, 28, 'left', 'clear', 'CLR'),
      q: pin(48, 20, 'right', 'output'),
    },
    draw: (ctx, t, p) => chip(ctx, t, p, 48, 40, ['LATCH']),
  },
  bit: {
    w: 48,
    h: 40,
    pins: {
      d: pin(0, 12, 'left', 'in', 'IN'),
      copy: pin(0, 28, 'left', 'copy', 'COPY'),
      q: pin(48, 20, 'right', 'output'),
    },
    draw: (ctx, t, p) => chip(ctx, t, p, 48, 40, ['ONE', 'BIT']),
  },
  cell: {
    w: 24,
    h: 24,
    pins: {
      d: pin(12, 0, 'up', 'input'),
      beat: pin(0, 12, 'left', 'beat'),
      q: pin(12, 24, 'down', 'output'),
    },
    draw: (ctx, t, p) => chip(ctx, t, p, 24, 24, ['CELL']),
  },
  codes: {
    w: 60,
    h: 136,
    pins: {
      c2: pin(0, 36, 'left', '4s digit'),
      c1: pin(0, 68, 'left', '2s digit'),
      c0: pin(0, 100, 'left', '1s digit'),
      o1: pin(60, 20, 'right', 'LOAD line'),
      o2: pin(60, 52, 'right', 'STORE line'),
      o3: pin(60, 84, 'right', 'ADD line'),
      o4: pin(60, 116, 'right', 'SUB line'),
    },
    draw: (ctx, t, p) => {
      chip(ctx, t, p, 60, 136, []);
      ['LOAD', 'STORE', 'ADD', 'SUB'].forEach((word, i) =>
        text(ctx, t.light, word, p.x + 54, p.y + 17 + i * 32, { align: 'right' }),
      );
    },
  },
  cards: {
    w: 48,
    h: 32,
    pins: { out: pin(48, 16, 'right', 'output') },
    draw: (ctx, t, p, _on, _time, value) => {
      rect(ctx, t.metal, p.x + 40, p.y + 16, 9, 1);
      for (const i of [2, 1, 0]) box(ctx, t.dark, i ? t.metal : t.light, p.x + i * 2, p.y + 6 - i * 3, 38, 24);
      text(ctx, t.dark, String(value ?? p.cards?.[0] ?? ''), p.x + 19, p.y + 14, { align: 'center' });
      label(ctx, t, p, 21, -12);
    },
  },
  adder8: {
    w: 56,
    h: 48,
    pins: {
      a: pin(0, 12, 'left', 'top number'),
      b: pin(0, 36, 'left', 'bottom number'),
      sum: pin(56, 24, 'right', 'answer'),
    },
    draw: (ctx, t, p) => chip(ctx, t, p, 56, 48, ['ADDER']),
  },
  reg8: {
    w: 56,
    h: 40,
    pins: {
      d: pin(0, 20, 'left', 'input'),
      beat: pin(28, 40, 'down', 'beat'),
      q: pin(56, 20, 'right', 'output'),
    },
    draw: (ctx, t, p, _on, _time, value) => {
      box(ctx, t.metal, t.mid, p.x, p.y, 57, 41);
      text(ctx, t.light, 'REGISTER', p.x + 29, p.y + 5, { small: true, align: 'center' });
      rect(ctx, t.dark, p.x + 12, p.y + 14, 33, 15);
      text(ctx, t.light, String(value ?? 0), p.x + 29, p.y + 18, { align: 'center' });
    },
  },
  screen: {
    w: 48,
    h: 44,
    pins: { in: pin(0, 24, 'left', 'input') },
    draw: (ctx, t, p, _on, _time, value) => {
      rect(ctx, t.metal, p.x, p.y + 24, 6, 1);
      disc(ctx, t.metal, p.x + 26, p.y + 22, 21.7);
      disc(ctx, t.dark, p.x + 26, p.y + 22, 19.7);
      text(ctx, t.light, String(value ?? 0), p.x + 27, p.y + 19, { align: 'center' });
    },
  },

  // ---- The finished machine, seen from the front. It has no wires to draw: chapter 2 paints them. ----
  lineCounter: picture(60, 28, 'LINE'),
  instruction: picture(132, 32, 'INSTRUCTION'),
  accumulator: picture(56, 28, 'A'),
  adderBox: picture(48, 28, 'ADDER'),
  nearShelf: picture(100, 60, 'NEAR'),
  tape: {
    w: 88,
    h: 24,
    pins: {},
    draw: (ctx, t, p) => {
      box(ctx, t.metal, t.mid, p.x, p.y + 4, 14, 18);
      disc(ctx, t.light, p.x + 7, p.y + 12, 4);
      rect(ctx, t.light, p.x + 14, p.y + 7, 74, 12);
      for (let i = 0; i < 18; i++) rect(ctx, t.metal, p.x + 16 + i * 4, p.y + 8, 1, 1);
    },
  },
  bigCrank: {
    w: 44,
    h: 32,
    pins: {},
    draw: (ctx, t, p) => {
      box(ctx, t.metal, t.mid, p.x, p.y, 44, 32);
      crankWheel(ctx, t, p.x + 22, p.y + 16, 12, 0);
    },
  },
  tube: {
    w: TUBE.w,
    h: TUBE.h,
    pins: {},
    titled: true,
    draw: (ctx, t, p) => glass(ctx, t, p.x, p.y),
  },
};
