import { box, disc, line, rect, text, textWidth, type Ctx } from '../engine/pixel';
import type { Part, Pin } from '../sim/circuit';
import { bulb, chip, label, lampBox, lever, pin, type PlacedPart, type Shape, type Theme } from './draw';
import { ABOUT_MEMORY, MEMORY_SHAPES } from './memoryParts';
import { GRID, type Facing, type RouteSpace } from './router';

export type { PlacedPart, Theme } from './draw';

/** What each thing on the bench is, in one short line. Shown when the player points at it. */
export const ABOUT: Record<string, string> = {
  battery: 'Pushes current out of its plus end (+) and takes it back at its minus end (-).',
  plus: "Joined to the battery's plus end. Current comes out here.",
  minus: "Joined to the battery's minus end. Current goes back in here.",
  switch: 'Click it to close or open the gap.',
  smallSwitch: 'Click it to close or open the gap. Too thin for a big current.',
  lamp: 'Glows when current runs through it, from one screw to the other.',
  sign: 'A whole row of lamps, so it takes far more current than one lamp.',
  relay: 'With no current in the coil, the arm rests on OFF. Current makes the coil a magnet, which pulls the arm onto ON.',
  relaySimple: 'Current makes the coil a magnet, which pulls the springy arm down onto ON. No current, and the arm springs back.',
  input: 'Click it to flip it. 1 is on, 0 is off.',
  output: 'Shows 1 when the wire into it is on, and 0 when it is off.',
  not: 'Turns its input around: 1 becomes 0, and 0 becomes 1.',
  nand: 'Two inputs on the left, one output on the right. The output is 0 only when both inputs are 1.',
  and: 'Two inputs on the left, one output on the right. The output is 1 only when both inputs are 1.',
  or: 'Two inputs on the left, one output on the right. The output is 1 when either input is 1, or both.',
  xor: 'The output is 1 when exactly one of its two inputs is 1.',
  half: 'Adds its two inputs. 1S and 2S on the right are the answer.',
  full: 'Adds the two digits above it and the carry from its right. The answer goes down, the carry goes left.',
  ...ABOUT_MEMORY,
};
export const aboutPart = (kind: string): string => ABOUT[kind] ?? ABOUT[kind.replace(/V$/, '')] ?? '';

function knife(ctx: Ctx, t: Theme, p: PlacedPart, on: boolean, width: number, small: boolean): void {
  const { x, y } = p;
  const base = y + 12;
  box(ctx, t.metal, t.mid, x + 4, base, width - 8, 7);
  rect(ctx, t.metal, x, base, 5, 1);
  rect(ctx, t.metal, x + width - 5, base, 5, 1);
  rect(ctx, t.metal, x + 7, base - 4, 3, 5);
  rect(ctx, t.metal, x + width - 10, base - 4, 3, 5);
  const [ex, ey] = on ? [x + width - 8, base - 3] : [x + width - 14, base - 12];
  line(ctx, t.light, x + 8, base - 3, ex, ey, small ? 1 : 2);
  // The handle.
  rect(ctx, t.light, ex - 1, ey - 3, 4, 4);
  rect(ctx, t.mid, ex, ey - 2, 2, 2);
  if (p.label) text(ctx, t.light, p.label, x + width / 2, base + 1, { small: true, align: 'center' });
}

function relay(ctx: Ctx, t: Theme, p: PlacedPart, on: boolean, resting: boolean): void {
  const { x, y } = p;
  box(ctx, t.metal, t.mid, x, y, 57, 49);
  rect(ctx, t.dark, x + 4, y + 3, 49, 42);
  // Coil and iron core. The core glows with lines of force when current runs.
  rect(ctx, t.metal, x + 25, y + 24, 7, 4);
  rect(ctx, t.metal, x + 13, y + 40, 31, 2);
  for (let i = 0; i < 9; i++) rect(ctx, i % 2 ? t.mid : t.metal, x + 15 + i * 3, y + 28, 3, 12);
  // The coil's name sits on a plate across the windings.
  rect(ctx, t.dark, x + 19, y + 30, 19, 8);
  text(ctx, t.light, 'COIL', x + 29, y + 31, { small: true, align: 'center' });
  line(ctx, t.metal, x + 12, y + 47, x + 12, y + 36);
  line(ctx, t.metal, x + 44, y + 47, x + 44, y + 36);
  rect(ctx, t.metal, x + 12, y + 36, 4, 1);
  rect(ctx, t.metal, x + 41, y + 36, 4, 1);
  if (on) {
    for (const dx of [19, 28, 37]) {
      rect(ctx, t.light, x + dx - 2, y + 25, 1, 2);
      rect(ctx, t.light, x + dx + 2, y + 25, 1, 2);
    }
  }
  // Contacts.
  if (resting) {
    rect(ctx, t.metal, x + 42, y + 8, 14, 1);
    rect(ctx, t.metal, x + 42, y + 8, 3, 3);
  } else rect(ctx, t.mid, x + 42, y + 8, 4, 3);
  rect(ctx, t.metal, x + 42, y + 20, 14, 1);
  rect(ctx, t.metal, x + 42, y + 18, 3, 3);
  // The arm pivots at the left and is pulled down by the coil.
  rect(ctx, t.metal, x, y + 16, 8, 1);
  rect(ctx, t.metal, x + 6, y + 14, 4, 5);
  line(ctx, t.light, x + 9, y + 15, x + 43, on ? y + 16 : y + 11, 2);
  label(ctx, t, p, 24, 4);
}

const relayPins = {
  arm: pin(0, 16, 'left', 'arm', 'ARM'),
  on: pin(56, 20, 'right', 'ON contact', 'ON'),
  off: pin(56, 8, 'right', 'OFF contact', 'OFF'),
  coilA: pin(12, 48, 'down', 'coil, left end'),
  coilB: pin(44, 48, 'down', 'coil, right end'),
};

/** Draws one of the classic gate shapes, filled, pointing right. */
function gateShape(ctx: Ctx, t: Theme, p: PlacedPart, kind: string): void {
  const { x, y } = p;
  const round = kind === 'or' || kind === 'xor';
  const bubble = kind === 'nand' || kind === 'not';
  const tip = bubble ? 31 : 35;
  // Leads run from the pins into the body.
  if (kind === 'not') rect(ctx, t.metal, x, y + 12, 8, 1);
  else {
    rect(ctx, t.metal, x, y + 4, 12, 1);
    rect(ctx, t.metal, x, y + 20, 12, 1);
  }
  rect(ctx, t.metal, x + 30, y + 12, 6, 1);
  const edge = (row: number): [number, number] => {
    const v = (row - 12) / 12;
    if (kind === 'not') return [6, 6 + (tip - 6) * (1 - Math.abs(v))];
    if (round) return [4 + Math.sqrt(1 - v * v) * 4, 14 + (tip - 14) * Math.sqrt(1 - Math.abs(v) ** 1.6)];
    return [4, 18 + (tip - 18) * Math.sqrt(1 - v * v)];
  };
  for (const [inset, color] of [[0, t.metal], [1, t.mid]] as const) {
    for (let row = inset; row <= 24 - inset; row++) {
      const [l, r] = edge(row);
      if (r - l > inset * 2) rect(ctx, color, x + Math.round(l) + inset, y + row, Math.round(r - l) + 1 - inset * 2, 1);
    }
  }
  if (kind === 'xor') {
    for (let row = 0; row <= 24; row++) rect(ctx, t.metal, x + Math.round(edge(row)[0]) - 3, y + row, 1, 1);
  }
  if (bubble) {
    disc(ctx, t.metal, x + 33, y + 12, 2);
    rect(ctx, t.dark, x + 32, y + 11, 3, 3);
  }
  text(ctx, t.light, kind, x + (kind === 'not' ? 14 : 18), y + 10, { small: true, align: 'center' });
}

const gate = (kind: string): Shape => ({
  w: 36,
  h: 24,
  pins: {
    a: kind === 'not' ? pin(0, 12, 'left', 'input') : pin(0, 4, 'left', 'top input'),
    ...(kind === 'not' ? {} : { b: pin(0, 20, 'left', 'bottom input') }),
    out: pin(36, 12, 'right', 'output'),
  },
  draw: (ctx, t, p) => gateShape(ctx, t, p, kind),
});

export const SHAPES: Record<string, Shape> = {
  battery: {
    w: 32,
    h: 56,
    pins: { plus: pin(16, 0, 'up', 'plus end'), minus: pin(16, 56, 'down', 'minus end') },
    draw: (ctx, t, { x, y }) => {
      rect(ctx, t.metal, x + 12, y + 2, 9, 5);
      box(ctx, t.metal, t.mid, x + 2, y + 6, 29, 46);
      rect(ctx, t.metal, x + 3, y + 7, 27, 9);
      rect(ctx, t.light, x + 5, y + 7, 2, 44);
      text(ctx, t.dark, '+', x + 14, y + 8);
      text(ctx, t.light, 'DRY', x + 18, y + 22, { small: true, align: 'center' });
      text(ctx, t.light, 'CELL', x + 18, y + 29, { small: true, align: 'center' });
      text(ctx, t.light, '-', x + 14, y + 41);
      rect(ctx, t.metal, x + 13, y + 52, 7, 4);
    },
  },
  plus: { w: 16, h: 16, pins: { p: pin(16, 8, 'right', 'post') }, draw: (ctx, t, p) => post(ctx, t, p, '+') },
  minus: { w: 16, h: 16, pins: { p: pin(0, 8, 'left', 'post') }, draw: (ctx, t, p) => post(ctx, t, p, '-') },
  switch: {
    w: 32,
    h: 20,
    pins: { a: pin(0, 12, 'left', 'left end'), b: pin(32, 12, 'right', 'right end') },
    draw: (ctx, t, p, on) => knife(ctx, t, p, on, 33, false),
  },
  smallSwitch: {
    w: 48,
    h: 20,
    pins: { a: pin(0, 12, 'left', 'left end'), b: pin(48, 12, 'right', 'right end') },
    draw: (ctx, t, p, on) => knife(ctx, t, p, on, 49, true),
  },
  lamp: {
    w: 24,
    h: 32,
    pins: { a: pin(0, 28, 'left', 'left end'), b: pin(24, 28, 'right', 'right end') },
    draw: (ctx, t, p, on) => {
      bulb(ctx, t, p.x + 12, p.y + 11, 8, on);
      rect(ctx, t.metal, p.x + 8, p.y + 19, 9, 5);
      rect(ctx, t.mid, p.x + 8, p.y + 21, 9, 1);
      box(ctx, t.metal, t.mid, p.x + 4, p.y + 24, 17, 8);
      rect(ctx, t.metal, p.x, p.y + 28, 25, 1);
      label(ctx, t, p, 13, -15);
    },
  },
  sign: {
    w: 64,
    h: 40,
    pins: { a: pin(0, 36, 'left', 'left end'), b: pin(64, 36, 'right', 'right end') },
    draw: (ctx, t, p, on, time) => {
      const { x, y } = p;
      box(ctx, t.metal, on ? t.metal : t.dark, x, y, 65, 31);
      text(ctx, on ? t.dark : t.metal, 'BREAD', x + 33, y + 12, { align: 'center' });
      const chase = Math.floor(time / 180);
      for (let i = 0; i < 9; i++) {
        for (const row of [3, 25]) {
          const bright = on && (i + chase + row) % 3 !== 0;
          rect(ctx, bright ? t.light : on ? t.mid : t.mid, x + 4 + i * 7, y + row, 3, 3);
        }
      }
      if (on) for (let i = 0; i < 6; i++) rect(ctx, t.light, x + 6 + i * 10, y - 4, 1, 3);
      rect(ctx, t.metal, x + 15, y + 31, 3, 6);
      rect(ctx, t.metal, x + 47, y + 31, 3, 6);
      rect(ctx, t.metal, x, y + 36, 65, 1);
    },
  },
  relay: { w: 56, h: 48, pins: relayPins, draw: (ctx, t, p, on) => relay(ctx, t, p, on, true) },
  /** The same relay with its OFF contact left out, until the player needs it. */
  relaySimple: {
    w: 56,
    h: 48,
    pins: { arm: relayPins.arm, on: relayPins.on, coilA: relayPins.coilA, coilB: relayPins.coilB },
    draw: (ctx, t, p, on) => relay(ctx, t, p, on, false),
  },

  input: {
    w: 20,
    h: 16,
    pins: { out: pin(20, 8, 'right', 'output') },
    draw: (ctx, t, p, on) => {
      rect(ctx, t.metal, p.x + 16, p.y + 8, 5, 1);
      lever(ctx, t, p.x, p.y, on);
      label(ctx, t, p, -7, 5);
    },
  },
  inputV: {
    w: 16,
    h: 20,
    pins: { out: pin(8, 20, 'down', 'output') },
    draw: (ctx, t, p, on) => {
      rect(ctx, t.metal, p.x + 8, p.y + 16, 1, 5);
      lever(ctx, t, p.x, p.y, on);
      label(ctx, t, p, 8, -13);
    },
  },
  output: {
    w: 20,
    h: 24,
    pins: { in: pin(0, 12, 'left', 'input') },
    draw: (ctx, t, p, on) => {
      rect(ctx, t.metal, p.x, p.y + 12, 8, 1);
      lampBox(ctx, t, p.x + 13, p.y + 12, on);
      label(ctx, t, p, 13, 23);
    },
  },
  outputV: {
    w: 16,
    h: 20,
    pins: { in: pin(8, 0, 'up', 'input') },
    draw: (ctx, t, p, on) => {
      rect(ctx, t.metal, p.x + 8, p.y, 1, 8);
      lampBox(ctx, t, p.x + 8, p.y + 13, on);
      if (p.label) text(ctx, t.light, p.label, p.x + 9, p.y + 23, { small: true, align: 'center' });
    },
  },
  nand: gate('nand'),
  and: gate('and'),
  or: gate('or'),
  xor: gate('xor'),
  not: gate('not'),
  half: {
    w: 48,
    h: 40,
    pins: {
      a: pin(0, 12, 'left', 'top input'),
      b: pin(0, 28, 'left', 'bottom input'),
      sum: pin(48, 12, 'right', 'sum, worth 1', '1S'),
      carry: pin(48, 28, 'right', 'carry, worth 2', '2S'),
    },
    draw: (ctx, t, p) => chip(ctx, t, p, 48, 40, ['HALF', 'ADDER']),
  },
  fullV: {
    w: 24,
    h: 24,
    pins: {
      a: pin(4, 0, 'up', 'A input'),
      b: pin(20, 0, 'up', 'B input'),
      cin: pin(24, 12, 'right', 'carry in'),
      cout: pin(0, 12, 'left', 'carry out'),
      sum: pin(12, 24, 'down', 'sum'),
    },
    draw: (ctx, t, p) => chip(ctx, t, p, 24, 24, ['ADD']),
  },
  xorV: {
    w: 24,
    h: 24,
    pins: {
      a: pin(4, 0, 'up', 'left input'),
      b: pin(20, 0, 'up', 'right input'),
      out: pin(12, 24, 'down', 'output'),
    },
    draw: (ctx, t, p) => chip(ctx, t, p, 24, 24, ['XOR']),
  },
  ...MEMORY_SHAPES,
};

function post(ctx: Ctx, t: Theme, p: PlacedPart, sign: string): void {
  box(ctx, t.metal, t.mid, p.x, p.y, 17, 17);
  text(ctx, t.light, sign, p.x + 6, p.y + 5);
}

export const shapeOf = (part: Part): Shape => {
  const shape = SHAPES[part.kind];
  if (!shape) throw new Error(`No drawing for part: ${part.kind}`);
  return shape;
};

export interface PlacedPin {
  pin: Pin;
  part: PlacedPart;
  x: number;
  y: number;
  facing: Facing;
  /** Such as 'Relay A, arm'. */
  name: string;
  mark?: string;
}

const EDGE: Record<Facing, readonly [number, number]> = {
  left: [0, 8],
  right: [16, 8],
  up: [8, 0],
  down: [8, 16],
};

export function placePins(parts: readonly PlacedPart[]): PlacedPin[] {
  return parts.flatMap((part) => {
    const shape = shapeOf(part);
    if (part.x % GRID || part.y % GRID) throw new Error(`${part.id} is off the grid`);
    return Object.entries(shape.pins).map(([key, { at, name, mark }]) => {
      const facing = part.face ?? at[2];
      const [dx, dy] = part.face ? EDGE[part.face] : at;
      const alone = Object.keys(shape.pins).length === 1;
      return {
        pin: `${part.id}.${key}`,
        part,
        x: part.x + dx,
        y: part.y + dy,
        facing,
        name: alone ? part.name : `${part.name}, ${name}`,
        mark,
      };
    });
  });
}

/** Where a screw's small label goes: x, y, width, height. */
export function markBox(p: PlacedPin, pins: readonly PlacedPin[]): readonly [number, number, number, number] {
  const wide = textWidth(p.mark ?? '', { small: true });
  const below = pins.some((q) => q.part === p.part && q.mark && q.x === p.x && q.y < p.y);
  return [p.facing === 'left' ? p.x - 3 - wide : p.x + 5, below ? p.y + 4 : p.y - 8, wide, 5];
}

/** Everything the wire router has to know about a board. */
export const wireSpace = (parts: readonly PlacedPart[], pins = placePins(parts)): RouteSpace => ({
  width: 320,
  height: 180,
  blocks: parts.map((p) => [p.x, p.y, shapeOf(p).w, shapeOf(p).h] as const),
  pins: new Map(pins.map((p) => [p.pin, p])),
  labels: [
    ...pins.filter((p) => p.mark).map((p) => markBox(p, pins)),
    // Long names under lamps reach out into the wiring.
    ...parts
      .filter((p) => p.kind === 'output' && (p.label?.length ?? 0) > 2)
      .map((p) => [p.x + 13 - textWidth(p.label!) / 2, p.y + 23, textWidth(p.label!), 7] as const),
  ]
    .map(([x, y, w, h]) => [x - 2, y - 2, w + 4, h + 4] as const),
});
