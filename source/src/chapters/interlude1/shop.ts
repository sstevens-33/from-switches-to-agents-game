// The Switchyard in 1984: a bakery counter, and a small computer with a black and white screen.
import { HEIGHT, WIDTH, box, dither, rect, text, type Ctx } from '../../engine/pixel';
import type { Actor, SceneState } from '../../engine/types';
import { CAST as CAST_1948 } from '../ch2/shop';
import { people } from '../people';
import { THEME } from './activities';

const { dark, mid, metal, light } = THEME;
const { person, face, body, loaf } = people(THEME);
const COUNTER = 128;

function room(ctx: Ctx): void {
  rect(ctx, metal, 0, 0, WIDTH, HEIGHT);
  rect(ctx, light, 0, 0, WIDTH, 100);
  dither(ctx, metal, 0, 0, WIDTH, 100, 1);
  // Shop window with the bakery sign, and shelves of bread.
  box(ctx, dark, light, 10, 12, 70, 62);
  text(ctx, dark, 'PENN & CO', 45, 20, { align: 'center', small: true });
  rect(ctx, dark, 10, 50, 70, 2);
  for (let i = 0; i < 4; i++) loaf(ctx, 14 + i * 16, 36);
  for (let i = 0; i < 4; i++) loaf(ctx, 14 + i * 16, 58);
  // A calendar.
  box(ctx, dark, light, 244, 16, 40, 36);
  rect(ctx, dark, 244, 16, 40, 9);
  text(ctx, light, '1984', 264, 18, { align: 'center', small: true });
  for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) rect(ctx, mid, 248 + c * 6, 30 + r * 7, 3, 3);
}

function counter(ctx: Ctx): void {
  rect(ctx, dark, 0, COUNTER, WIDTH, 2);
  rect(ctx, mid, 0, COUNTER + 2, WIDTH, 6);
  rect(ctx, dark, 0, COUNTER + 8, WIDTH, HEIGHT);
  for (let x = 6; x < WIDTH; x += 52) box(ctx, mid, dark, x, COUNTER + 16, 46, 34);
}

/** The little computer: case with screen, keyboard and mouse. */
function computer(ctx: Ctx, x: number, talking: boolean, time: number, windows: boolean): void {
  box(ctx, dark, metal, x, COUNTER - 58, 62, 58);
  box(ctx, dark, light, x + 7, COUNTER - 52, 48, 34);
  if (windows) {
    box(ctx, dark, light, x + 11, COUNTER - 49, 24, 18);
    box(ctx, dark, light, x + 24, COUNTER - 40, 27, 19);
    rect(ctx, dark, x + 11, COUNTER - 45, 24, 1);
    rect(ctx, dark, x + 24, COUNTER - 36, 27, 1);
  } else {
    const blink = time % 3800 > 3690;
    for (const side of [-1, 1]) rect(ctx, dark, x + 31 + side * 7 - 2, COUNTER - (blink ? 37 : 42), 4, blink ? 2 : 6);
    const open = talking && Math.floor(time / 130) % 2 === 0;
    rect(ctx, dark, x + 27, COUNTER - 29, 9, open ? 4 : 2);
  }
  rect(ctx, mid, x + 36, COUNTER - 11, 18, 3);
  box(ctx, dark, metal, x + 4, COUNTER + 1, 48, 8);
  for (let i = 0; i < 10; i++) rect(ctx, dark, x + 8 + i * 4, COUNTER + 3, 2, 2);
  box(ctx, dark, light, x + 66, COUNTER - 2, 9, 11);
}

/** The room-sized machine, still in the back, for as long as it is needed. */
function cabinets(ctx: Ctx, time: number): void {
  for (let i = 0; i < 2; i++) {
    const x = 92 + i * 40;
    box(ctx, dark, mid, x, 20, 36, COUNTER - 20);
    for (let j = 0; j < 12; j++) rect(ctx, (Math.floor(time / 350) + j * 3 + i) % 5 ? dark : light, x + 6 + (j % 4) * 7, 32 + Math.floor(j / 4) * 8, 3, 3);
    rect(ctx, dark, x + 6, 70, 24, 40);
  }
}

export function drawShop(ctx: Ctx, time: number, state: SceneState): void {
  const { beat, since, speaker, talking, waiting } = state;
  room(ctx);
  const small = beat !== 'open';
  if (!small) cabinets(ctx, time);
  const arrive = beat === 'open' ? Math.max(0, 1 - since / 900) : 0;
  person(ctx, 'penn', 226 + Math.round(arrive ** 2 * 100), 56, time, speaker === 'penn' && talking);
  counter(ctx);
  if (!small) return;
  const fit = beat === 'install' ? (waiting ? 0 : Math.min(1, since / 1400)) : 1;
  // Until it is put on the counter it waits on the bench at the side.
  const x = Math.round(20 + 100 * fit);
  computer(ctx, x, speaker === 'relay' && talking, time, beat === 'served' || (beat === 'install' && fit >= 1));
}

const portrait =
  (draw: (ctx: Ctx, time: number, talking: boolean) => void): Actor['portrait'] =>
  (ctx, time, talking) => {
    rect(ctx, mid, 0, 0, 40, 40);
    dither(ctx, metal, 0, 0, 40, 40, 2, (x, y) => Math.hypot(x - 20, y - 14) < 19);
    draw(ctx, time, talking);
  };

export const CAST: Record<string, Actor> = {
  relay: {
    name: 'Relay',
    portrait: portrait((ctx, time, talking) => {
      box(ctx, dark, metal, 5, 4, 30, 34);
      box(ctx, dark, light, 9, 8, 22, 18);
      for (const side of [-1, 1]) rect(ctx, dark, 20 + side * 4 - 1, 13, 2, 4);
      rect(ctx, dark, 17, 20, 6, talking && Math.floor(time / 130) % 2 === 0 ? 3 : 1);
      rect(ctx, mid, 22, 31, 9, 2);
    }),
  },
  penn: {
    name: 'Mr. Penn',
    portrait: portrait((ctx, t, talking) => {
      body(ctx, 'penn', 20, 33);
      face(ctx, 'penn', 7, 7, t, talking);
    }),
  },
  ida: CAST_1948.ida!,
};
