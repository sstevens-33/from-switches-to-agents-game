// The Switchyard in 1969: dark walls, spinning tape and green screens.
import { HEIGHT, WIDTH, box, dither, disc, line, rect, text, type Ctx } from '../../engine/pixel';
import type { Actor, SceneState } from '../../engine/types';
import { CAST as CAST_1948 } from '../ch2/shop';
import { people } from '../people';
import { THEME } from './cards';

const { dark, mid, metal, light } = THEME;
const { person, face, body } = people(THEME);
const BENCH = 132;

let still: HTMLCanvasElement | null = null;
/** Walls, window and clock, drawn once. */
function furniture(ctx: Ctx): void {
  rect(ctx, dark, 0, 0, WIDTH, HEIGHT);
  dither(ctx, mid, 0, 0, WIDTH, 96, 1);
  rect(ctx, mid, 0, 96, WIDTH, HEIGHT - 96);
  rect(ctx, metal, 0, 94, WIDTH, 2);
  // Night window over the yard, with the bakery's light on.
  box(ctx, metal, dark, 10, 14, 62, 62);
  rect(ctx, mid, 28, 44, 42, 31);
  box(ctx, dark, light, 36, 56, 12, 10);
  text(ctx, light, 'PENN', 49, 47, { align: 'center', small: true });
  disc(ctx, light, 22, 26, 5);
  disc(ctx, dark, 25, 24, 4);
  rect(ctx, metal, 40, 14, 1, 62);
  rect(ctx, metal, 10, 45, 62, 1);
}

/** A cabinet with two tape reels. */
function tapeCabinet(ctx: Ctx, x: number, time: number, running: boolean): void {
  box(ctx, metal, mid, x, 18, 46, 108);
  for (const [cy, way] of [[38, 1], [66, -1]] as const) {
    disc(ctx, dark, x + 23, cy, 13);
    disc(ctx, metal, x + 23, cy, 11);
    disc(ctx, dark, x + 23, cy, 3);
    const a = running ? (time / 260) * way : 0.4;
    for (let i = 0; i < 3; i++) {
      const b = a + (i * Math.PI * 2) / 3;
      line(ctx, dark, x + 23, cy, x + 23 + Math.cos(b) * 9, cy + Math.sin(b) * 9, 2);
    }
  }
  for (let i = 0; i < 5; i++) rect(ctx, (Math.floor(time / 400) + i * 3) % 4 ? light : dark, x + 8 + i * 7, 92, 4, 4);
  rect(ctx, dark, x + 8, 104, 30, 14);
}

/** Relay's screen, with a face of green light. */
function screen(ctx: Ctx, x: number, y: number, w: number, h: number, talking: boolean, time: number): void {
  box(ctx, metal, dark, x, y, w, h);
  const cx = x + w / 2;
  const cy = y + h / 2 - 2;
  const blink = time % 4100 > 3980;
  for (const side of [-1, 1]) rect(ctx, light, cx + side * (w / 7) - 2, cy - (blink ? 1 : 5), 4, blink ? 2 : 7);
  const open = talking && Math.floor(time / 130) % 2 === 0;
  rect(ctx, light, cx - 5, cy + 7, 10, open ? 4 : 2);
  for (let row = y + 2; row < y + h - 2; row += 3) rect(ctx, 'rgba(6,22,12,0.35)', x + 2, row, w - 4, 1);
}

/** A desk terminal with a keyboard and what is on its screen. */
function terminal(ctx: Ctx, x: number, lines: readonly string[], time: number): void {
  box(ctx, metal, mid, x, BENCH - 34, 42, 28);
  box(ctx, dark, dark, x + 3, BENCH - 31, 36, 21);
  lines.forEach((l, i) => text(ctx, light, l, x + 5, BENCH - 28 + i * 7, { small: true }));
  if (Math.floor(time / 500) % 2) rect(ctx, light, x + 5 + (lines.at(-1)?.length ?? 0) * 4, BENCH - 28 + (lines.length - 1) * 7, 3, 5);
  box(ctx, metal, dark, x + 2, BENCH - 6, 38, 7);
  for (let i = 0; i < 8; i++) rect(ctx, metal, x + 5 + i * 4, BENCH - 4, 2, 2);
}

function bench(ctx: Ctx): void {
  rect(ctx, metal, 0, BENCH, WIDTH, 2);
  rect(ctx, mid, 0, BENCH + 2, WIDTH, 5);
  rect(ctx, dark, 0, BENCH + 7, WIDTH, HEIGHT);
  for (let x = 0; x < WIDTH; x += 80) box(ctx, mid, dark, x + 8, BENCH + 13, 64, 30);
  for (let x = 0; x < WIDTH; x += 80) rect(ctx, metal, x + 34, BENCH + 25, 12, 2);
}

/** A bell on top of the cabinet: the timer. */
function bell(ctx: Ctx, x: number, y: number, ringing: boolean, time: number): void {
  const swing = ringing && Math.floor(time / 90) % 2 ? 1 : 0;
  disc(ctx, light, x + swing, y, 6, 5);
  rect(ctx, mid, x - 7 + swing, y + 2, 15, 6);
  rect(ctx, light, x - 7 + swing, y + 1, 15, 2);
  rect(ctx, metal, x - 1, y + 5, 2, 3);
  if (ringing) for (const side of [-1, 1]) line(ctx, light, x + side * 10, y - 4, x + side * 14, y - 8);
}

const SCREENS: Record<string, readonly (readonly string[])[]> = {
  install: [['ROSE', '200'], ['TOM', '126'], ['OVEN', '220']],
};
const STAGE: Record<string, number> = { open: 0, shared: 1, mapped: 2, counted: 3, payday: 4, install: 4 };

export function drawShop(ctx: Ctx, time: number, state: SceneState): void {
  const { beat, since, speaker, talking, waiting } = state;
  if (!still) {
    still = document.createElement('canvas');
    still.width = WIDTH;
    still.height = HEIGHT;
    furniture(still.getContext('2d')!);
  }
  ctx.drawImage(still, 0, 0);
  const stage = STAGE[beat] ?? 0;
  tapeCabinet(ctx, 82, time, stage > 0);
  screen(ctx, 134, 50, 68, 62, speaker === 'relay' && talking, time);
  box(ctx, metal, mid, 140, 112, 56, 20);
  text(ctx, light, 'RELAY', 168, 119, { align: 'center' });
  const fit = beat === 'install' && !waiting ? Math.min(1, since / 1600) : 0;
  if (stage >= 1 || fit) bell(ctx, 168, 40, stage === 1 && since < 1500, time);
  const arrive = beat === 'open' ? Math.max(0, 1 - since / 900) : 0;
  person(ctx, 'penn', 282 + Math.round(arrive ** 2 * 60), 60, time, speaker === 'penn' && talking);
  bench(ctx);
  if (beat === 'open') {
    // Cards waiting their turn.
    ['OVEN', 'ROLLS', 'PAY'].forEach((name, i) => {
      box(ctx, dark, light, 208 + i * 3, BENCH - 8 - i * 9, 34, 9);
      text(ctx, dark, name, 225 + i * 3, BENCH - 6 - i * 9, { align: 'center', small: true });
    });
  }
  if (beat === 'install') {
    // Three terminals slide in: one for each customer.
    const lines = SCREENS.install!;
    [6, 210, 58].forEach((x, i) => {
      const slide = Math.max(0, Math.min(1, fit * 1.8 - i * 0.3));
      if (slide > 0) terminal(ctx, x + Math.round((1 - slide) * (i === 1 ? 120 : -120)), lines[i]!, time);
    });
  } else if (stage >= 2) terminal(ctx, 22, stage >= 3 ? ['ORDERS', '2'] : ['MAP', 'OK'], time);
  if (fit >= 1 && since < 2200) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = (since - 1600) / 8 + 8;
      rect(ctx, light, 168 + Math.cos(a) * r, 80 + Math.sin(a) * r * 0.7, 2, 2);
    }
  }
}

const portrait =
  (draw: (ctx: Ctx, time: number, talking: boolean) => void): Actor['portrait'] =>
  (ctx, time, talking) => {
    rect(ctx, dark, 0, 0, 40, 40);
    dither(ctx, mid, 0, 0, 40, 40, 2, (x, y) => Math.hypot(x - 20, y - 14) < 19);
    draw(ctx, time, talking);
  };

export const CAST: Record<string, Actor> = {
  relay: { name: 'Relay', portrait: portrait((ctx, t, talking) => screen(ctx, 4, 5, 32, 30, talking, t)) },
  penn: {
    name: 'Mr. Penn',
    portrait: portrait((ctx, t, talking) => {
      body(ctx, 'penn', 20, 33);
      face(ctx, 'penn', 7, 7, t, talking);
    }),
  },
  ida: CAST_1948.ida!,
};
