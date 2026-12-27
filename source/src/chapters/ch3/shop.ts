// The Switchyard in 1957: cream walls, teal steel and stacks of punched cards.
import { HEIGHT, WIDTH, box, dither, disc, line, rect, text, type Ctx } from '../../engine/pixel';
import type { Actor, SceneState } from '../../engine/types';
import { people } from '../people';
import { CAST as CAST_1948 } from '../ch2/shop';
import { THEME } from './cards';

const { dark, mid, metal, light } = THEME;
const { person, face, body } = people(THEME);
const BENCH = 132;

/** A punched card standing or lying, with its corner cut. */
function punched(ctx: Ctx, x: number, y: number, w = 26, h = 13, seed = 1): void {
  rect(ctx, light, x, y, w, h);
  rect(ctx, mid, x, y, 2, 1);
  rect(ctx, mid, x, y + 1, 1, 1);
  for (let i = 0; i < w - 6; i += 3) for (let j = 2; j < h - 2; j += 3) if ((i * 5 + j * 7 + seed) % 4 === 0) rect(ctx, dark, x + 3 + i, y + j, 1, 2);
}

let still: HTMLCanvasElement | null = null;
/** Walls, window, chalkboard and drawers, drawn once. */
function furniture(ctx: Ctx): void {
  rect(ctx, mid, 0, 0, WIDTH, HEIGHT);
  rect(ctx, light, 0, 0, WIDTH, 92);
  rect(ctx, metal, 0, 92, WIDTH, 3);
  dither(ctx, metal, 0, 74, WIDTH, 18, 1);
  // Window: the bakery across the yard, by day.
  box(ctx, dark, metal, 12, 16, 66, 62);
  rect(ctx, light, 13, 17, 64, 20);
  rect(ctx, mid, 32, 40, 46, 37);
  text(ctx, light, 'PENN', 55, 45, { align: 'center', small: true });
  box(ctx, dark, light, 38, 58, 15, 12);
  rect(ctx, dark, 60, 60, 9, 17);
  rect(ctx, dark, 44, 16, 2, 62);
  rect(ctx, dark, 12, 48, 66, 1);
  box(ctx, dark, mid, 8, 77, 74, 5);
  box(ctx, dark, light, 10, 2, 70, 12);
  text(ctx, dark, 'SWITCHYARD', 45, 5, { align: 'center' });
  // Card cabinet: small drawers, each with a label and a pull.
  box(ctx, dark, mid, 252, 20, 62, 112);
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 3; col++) {
      box(ctx, dark, metal, 255 + col * 19, 24 + row * 18, 18, 16);
      rect(ctx, light, 259 + col * 19, 27 + row * 18, 10, 5);
      rect(ctx, dark, 262 + col * 19, 35 + row * 18, 4, 2);
    }
  }
}

function room(ctx: Ctx): void {
  if (!still) {
    still = document.createElement('canvas');
    still.width = WIDTH;
    still.height = HEIGHT;
    furniture(still.getContext('2d')!);
  }
  ctx.drawImage(still, 0, 0);
}

function bench(ctx: Ctx): void {
  rect(ctx, dark, 0, BENCH, WIDTH, 2);
  rect(ctx, metal, 0, BENCH + 2, WIDTH, 5);
  rect(ctx, dark, 0, BENCH + 7, WIDTH, HEIGHT);
  for (let x = 0; x < WIDTH; x += 80) box(ctx, mid, dark, x + 8, BENCH + 13, 64, 26);
  for (let x = 0; x < WIDTH; x += 80) rect(ctx, metal, x + 34, BENCH + 23, 12, 2);
}

/** A round screen with a face, as fitted in 1948. */
function screenFace(ctx: Ctx, cx: number, cy: number, r: number, talking: boolean, time: number): void {
  disc(ctx, dark, cx, cy, r + 1.7);
  disc(ctx, metal, cx, cy, r - 0.3);
  disc(ctx, dark, cx, cy, r - 2.3);
  const blink = time % 3900 > 3780;
  for (const side of [-1, 1]) rect(ctx, light, cx + side * 5 - 1.5, cy - (blink ? 1 : 4), 3, blink ? 1 : 5);
  const open = talking && Math.floor(time / 130) % 2 === 0;
  rect(ctx, light, cx - 3, cy + 5, 6, open ? 3 : 1);
}

/** Relay's cabinet. With 'reader' it has the new card slot, sliding in from the right as 'fit' goes to 1. */
function cabinet(ctx: Ctx, cx: number, reader: number, talking: boolean, time: number): void {
  const x = cx - 34;
  // The first switch, still outside, still within reach.
  line(ctx, dark, x + 68, BENCH - 8, x + 76, BENCH - 3);
  box(ctx, dark, metal, x + 74, BENCH - 5, 18, 5);
  line(ctx, dark, x + 77, BENCH - 8, x + 89, BENCH - 10);

  box(ctx, dark, mid, x, 40, 68, BENCH - 39);
  rect(ctx, metal, x + 2, 42, 64, 2);
  screenFace(ctx, cx, 66, 19, talking, time);
  for (let i = 0; i < 8; i++) rect(ctx, Math.sin(time / 500 + i * 1.9) > -0.2 ? light : dark, x + 8 + i * 7, 92, 4, 4);
  rect(ctx, '#7a5a2a', x + 10, BENCH - 28, 48, 22);
  rect(ctx, '#ffd27a', x + 10, BENCH - 28, 48, 1);
  text(ctx, '#ffd27a', '057', cx, BENCH - 20, { align: 'center' });

  if (reader <= 0) return;
  const slide = Math.round((1 - Math.min(1, reader * 1.4)) * 90);
  const left = cx - 92 + -slide;
  box(ctx, dark, metal, left, BENCH - 30, 56, 30);
  rect(ctx, mid, left + 3, BENCH - 27, 50, 3);
  rect(ctx, dark, left + 6, BENCH - 16, 44, 3);
  text(ctx, dark, 'CARDS', left + 28, BENCH - 10, { align: 'center', small: true });
  line(ctx, dark, left + 56, BENCH - 8, x, BENCH - 8, 2);
  if (reader >= 1) {
    // A card being read, again and again.
    const t = (time / 1600) % 1;
    punched(ctx, left + 15, BENCH - 44 + Math.min(14, t * 24), 26, 13, 3);
    rect(ctx, metal, left + 6, BENCH - 15, 44, 2);
    rect(ctx, dark, left + 6, BENCH - 16, 44, 3);
  }
}

/** A chalkboard with whatever has been worked out so far. */
function chalk(ctx: Ctx, stage: number): void {
  box(ctx, dark, dark, 86, 16, 46, 50);
  rect(ctx, metal, 86, 66, 46, 2);
  if (stage < 1) return text(ctx, mid, '?', 109, 34, { align: 'center', scale: 2 });
  // The tree of Penn's rule.
  line(ctx, metal, 111, 27, 101, 38);
  line(ctx, metal, 111, 27, 123, 38);
  line(ctx, metal, 101, 43, 93, 54);
  line(ctx, metal, 101, 43, 110, 54);
  for (const [word, x, y] of [['×', 111, 19], ['+', 101, 36], ['R', 124, 38], ['H', 93, 54], ['S', 111, 54]] as const) text(ctx, light, word, x, y, { align: 'center' });
}

/** Loose cards, and the slips the machine has printed. */
function things(ctx: Ctx, stage: number): void {
  if (stage >= 2) for (let i = 0; i < 4; i++) punched(ctx, 204 + i * 2, BENCH - 7 - i * 3, 34, 8, i);
  if (stage >= 3) {
    ['174', '200', '0'].forEach((n, i) => {
      box(ctx, dark, light, 30 + i * 3, BENCH - 11 - i * 10, 26, 11);
      text(ctx, dark, n, 43 + i * 3, BENCH - 9 - i * 10, { align: 'center' });
    });
  }
}

const STAGE: Record<string, number> = { open: 0, shaped: 1, orders: 3, payday: 3, install: 3 };

export function drawShop(ctx: Ctx, time: number, state: SceneState): void {
  const { beat, since, speaker, talking, waiting } = state;
  room(ctx);
  const stage = STAGE[beat] ?? 0;
  chalk(ctx, stage);
  const arrive = beat === 'open' ? Math.max(0, 1 - since / 900) : 0;
  person(ctx, 'penn', 234 + Math.round(arrive ** 2 * 100), 60, time, speaker === 'penn' && talking);
  bench(ctx);
  const fit = beat === 'install' && !waiting ? Math.min(1, since / 1500) : 0;
  cabinet(ctx, 170, fit, speaker === 'relay' && talking, time);
  if (beat === 'open') {
    // Penn's new rule on paper, and a card of numbers nobody can read.
    punched(ctx, 210, BENCH - 16, 30, 15, 5);
  }
  if (!fit) things(ctx, stage);
  if (fit >= 1 && since < 2100) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = (since - 1500) / 8 + 8;
      rect(ctx, dark, 106 + Math.cos(a) * r, 110 + Math.sin(a) * r * 0.7, 2, 2);
    }
  }
}

const portrait =
  (draw: (ctx: Ctx, time: number, talking: boolean) => void): Actor['portrait'] =>
  (ctx, time, talking) => {
    rect(ctx, mid, 0, 0, 40, 40);
    dither(ctx, metal, 0, 0, 40, 40, 1, (x, y) => Math.hypot(x - 20, y - 14) < 19);
    draw(ctx, time, talking);
  };

export const CAST: Record<string, Actor> = {
  relay: {
    name: 'Relay',
    portrait: portrait((ctx, t, talking) => {
      rect(ctx, metal, 12, 33, 17, 7);
      rect(ctx, dark, 13, 35, 15, 1);
      screenFace(ctx, 20, 19, 16, talking, t);
    }),
  },
  penn: {
    name: 'Mr. Penn',
    portrait: portrait((ctx, t, talking) => {
      body(ctx, 'penn', 20, 33);
      face(ctx, 'penn', 7, 7, t, talking);
    }),
  },
  // The notebook has not changed since 1948.
  ida: CAST_1948.ida!,
};
