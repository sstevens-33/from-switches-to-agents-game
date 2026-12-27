// The Switchyard in 1937, in four tones: ink, wood, brass and lamplight.
import { HEIGHT, WIDTH, box, disc, dither, line, noise, rect, text, type Ctx } from '../../engine/pixel';
import type { Actor, SceneState } from '../../engine/types';
import { people } from '../people';
import { THEME } from './circuits';

const { dark, mid, metal, light } = THEME;
const { person, face, body, loaf: drawLoaf } = people(THEME);
export { drawLoaf };
/** Relay's lamp is its face: two dark eyes when lit, two bright ones when resting. */
function relayLamp(ctx: Ctx, cx: number, cy: number, r: number, lit: boolean, time: number): void {
  if (lit) {
    dither(ctx, metal, cx - r * 2.4, cy - r * 2.4, r * 4.8, r * 4.8, 1, (x, y) => Math.hypot(x - cx, y - cy) < r * 2.3);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const long = r + 3 + (Math.floor(time / 200 + i) % 2);
      line(ctx, light, cx + Math.cos(a) * (r + 2), cy + Math.sin(a) * (r + 2), cx + Math.cos(a) * long, cy + Math.sin(a) * long);
    }
  }
  disc(ctx, metal, cx, cy, r);
  disc(ctx, lit ? light : dark, cx, cy, r - 1);
  const ink = lit ? dark : metal;
  const gap = Math.max(2, Math.round(r / 2.6));
  const tall = Math.max(2, Math.round(r / 3));
  const blink = time % 3700 > 3580;
  for (const side of [-1, 1]) {
    rect(ctx, ink, cx + side * gap - (side < 0 ? 1 : 0), cy - tall / 2 + (blink ? tall / 2 : 0), 2, blink ? 1 : tall);
  }
  if (lit) rect(ctx, ink, cx - 1, cy + tall, 3, 1);
  rect(ctx, light, cx - r + 3, cy - r + 3, 1, 2);
}

/** 1: a bare relay with a lamp. 2: gains three gates. 3: a proper case with the adder in it. */
export function drawRelay(ctx: Ctx, cx: number, floor: number, stage: number, lit: boolean, time: number, value = 132, fit = 1): void {
  if (stage <= 0) return;
  if (stage < 3) {
    const wide = stage === 1 ? 34 : 50;
    box(ctx, dark, mid, cx - wide / 2 - 1, floor - 9, wide + 2, 10);
    rect(ctx, metal, cx - wide / 2, floor - 9, wide, 1);
    // Coil, arm and contact, just like the board.
    rect(ctx, dark, cx - 9, floor - 20, 18, 11);
    for (let i = 0; i < 8; i++) rect(ctx, i % 2 ? mid : metal, cx - 8 + i * 2, floor - 18, 2, 8);
    line(ctx, light, cx - 13, floor - 22, cx + 12, lit ? floor - 20 : floor - 24, 2);
    rect(ctx, metal, cx - 14, floor - 23, 3, 14);
    rect(ctx, metal, cx + 12, floor - 18, 2, 9);
    rect(ctx, metal, cx - 2, floor - 31, 5, 8);
    relayLamp(ctx, cx, floor - 37, 9, lit, time);
    if (stage === 2) {
      ['&', '1', '-'].forEach((_, i) => {
        const x = cx - 17 + i * 17;
        const on = lit && Math.floor(time / 260) % 3 === i;
        box(ctx, metal, on ? light : dark, x - 3, floor - 7, 7, 6);
      });
    }
    return;
  }
  // The case. 'fit' runs from 0, open and empty, to 1, closed and running.
  const [w, h] = [64, 40];
  const [x, y] = [cx - w / 2, floor - h];
  const open = Math.max(0, 1 - fit * 1.6);
  rect(ctx, metal, cx - 3, y - 8, 7, 8);
  relayLamp(ctx, cx, y - 16, 11, lit, time);
  box(ctx, dark, mid, x - 1, y - 1, w + 2, h + 2);
  rect(ctx, metal, x, y, w, 2);
  rect(ctx, metal, x, y + h - 3, w, 2);
  for (const [sx, sy] of [[2, 4], [w - 4, 4], [2, h - 7], [w - 4, h - 7]] as const) rect(ctx, metal, x + sx, y + sy, 2, 2);
  rect(ctx, dark, x + 6, y + 6, w - 12, h - 14);
  if (open > 0) {
    // The adder slides down into place.
    const drop = Math.round(open * 46);
    box(ctx, light, metal, x + 9, y + 8 - drop, w - 18, 20);
    for (let i = 0; i < 8; i++) rect(ctx, dark, x + 12 + i * 5, y + 12 - drop, 3, 8);
    return;
  }
  const running = lit || fit >= 1;
  text(ctx, running ? light : mid, String(value).padStart(3, '0'), cx, y + 9, { align: 'center' });
  for (let i = 0; i < 8; i++) {
    const on = (value >> (7 - i)) & 1;
    box(ctx, metal, on && running ? light : dark, x + 9 + i * 6, y + 20, 5, 5);
  }
  // The first switch, wired outside, where a hand can reach it.
  line(ctx, metal, x + w, floor - 6, x + w + 9, floor - 1);
  box(ctx, dark, mid, x + w + 8, floor - 4, 21, 5);
  rect(ctx, metal, x + w + 10, floor - 7, 2, 4);
  rect(ctx, metal, x + w + 24, floor - 7, 2, 4);
  line(ctx, light, x + w + 11, floor - 6, x + w + 25, floor - 7);
  rect(ctx, light, x + w + 24, floor - 10, 3, 3);
}

const BENCH = 132;

/** Everything in the room that never moves, drawn once. */
let still: HTMLCanvasElement | null = null;

function room(ctx: Ctx, time: number): void {
  if (!still) {
    still = document.createElement('canvas');
    still.width = WIDTH;
    still.height = HEIGHT;
    furniture(still.getContext('2d')!);
  }
  ctx.drawImage(still, 0, 0);

  // Rain, behind the window bars.
  for (let i = 0; i < 26; i++) {
    const y = (noise(i) * 70 + time * (0.05 + noise(i + 3) * 0.03)) % 62;
    const x = 15 + ((noise(i + 60) * 66 + y * 0.2) % 64);
    rect(ctx, i % 3 ? mid : metal, x, 27 + y, 1, Math.min(4, 64 - y));
  }
  rect(ctx, metal, 47, 27, 2, 64);
  rect(ctx, metal, 13, 57, 70, 2);

  // Hanging lamp.
  const sway = Math.round(Math.sin(time / 1900) * 1.2);
  line(ctx, metal, 160, 0, 160 + sway, 18);
  for (let i = 0; i < 9; i++) rect(ctx, i ? metal : light, 160 + sway - 3 - i * 1.6, 18 + i, 7 + i * 3.2, 1);
  disc(ctx, light, 160 + sway, 28, 4);
}

function furniture(ctx: Ctx): void {
  rect(ctx, dark, 0, 0, WIDTH, HEIGHT);
  // Boarded wall, brighter near the lamp.
  for (let x = 0; x < WIDTH; x += 20) rect(ctx, mid, x, 0, 1, BENCH);
  dither(ctx, mid, 0, 0, WIDTH, BENCH, 1, (x, y) => Math.hypot((x - 160) * 0.75, y - 40) < 132);
  dither(ctx, mid, 0, 0, WIDTH, BENCH, 2, (x, y) => Math.hypot((x - 160) * 0.8, y - 36) < 78);

  // Window onto a wet street, with Penn's bakery across the yard.
  box(ctx, metal, dark, 12, 26, 72, 66);
  rect(ctx, mid, 15, 62, 66, 27);
  rect(ctx, dark, 15, 60, 66, 1);
  rect(ctx, mid, 22, 44, 42, 20);
  for (let i = 0; i < 5; i++) rect(ctx, i % 2 ? light : metal, 26 + i * 7, 64, 7, 4);
  rect(ctx, metal, 27, 70, 20, 14);
  rect(ctx, light, 28, 71, 18, 12);
  drawLoaf(ctx, 31, 71);
  rect(ctx, dark, 52, 70, 10, 19);
  rect(ctx, metal, 59, 79, 1, 2);
  text(ctx, light, 'PENN', 35, 49, { align: 'center', small: true });
  box(ctx, metal, mid, 8, 91, 80, 5);

  // Shop sign.
  box(ctx, metal, dark, 14, 7, 68, 13);
  text(ctx, light, 'SWITCHYARD', 48, 10, { align: 'center' });

  // Shelves: jars of screws, coils of wire, manuals.
  for (const y of [44, 76]) {
    rect(ctx, metal, 232, y, 78, 2);
    rect(ctx, dark, 232, y + 2, 78, 2);
    rect(ctx, metal, 238, y + 2, 2, 5);
    rect(ctx, metal, 302, y + 2, 2, 5);
  }
  for (let i = 0; i < 3; i++) {
    const x = 236 + i * 14;
    box(ctx, metal, dark, x, 31, 11, 13);
    rect(ctx, metal, x + 1, 29, 9, 3);
    for (let k = 0; k < 9; k++) rect(ctx, light, x + 2 + (k % 4) * 2, 42 - Math.floor(k / 4) * 2 - (i % 2), 1, 1);
  }
  [[281, 14, 6], [287, 17, 5], [292, 12, 6], [298, 16, 5]].forEach(([x, h, w], i) => {
    box(ctx, dark, i % 2 ? metal : light, x!, 44 - h!, w!, h!);
    rect(ctx, dark, x! + 1, 47 - h!, w! - 2, 1);
  });
  for (const x of [244, 264]) {
    disc(ctx, metal, x, 68, 8);
    disc(ctx, mid, x, 68, 6);
    disc(ctx, metal, x, 68, 4);
    disc(ctx, dark, x, 68, 2);
  }
  box(ctx, dark, metal, 280, 61, 24, 15);
  text(ctx, dark, 'FUSE', 292, 66, { small: true, align: 'center' });
}

function bench(ctx: Ctx): void {
  rect(ctx, light, 0, BENCH, WIDTH, 1);
  rect(ctx, metal, 0, BENCH + 1, WIDTH, 5);
  dither(ctx, mid, 0, BENCH + 2, WIDTH, 4, 1);
  rect(ctx, dark, 0, BENCH + 6, WIDTH, 2);
  rect(ctx, mid, 0, BENCH + 8, WIDTH, HEIGHT);
  for (let x = 0; x < WIDTH; x += 64) {
    rect(ctx, dark, x, BENCH + 8, 1, 40);
    box(ctx, dark, mid, x + 8, BENCH + 14, 48, 22);
    dither(ctx, dark, x + 9, BENCH + 29, 46, 6, 1);
    rect(ctx, metal, x + 28, BENCH + 23, 8, 3);
  }
}

function clutter(ctx: Ctx): void {
  // Battery, screwdriver and a curl of wire.
  box(ctx, dark, metal, 20, BENCH - 17, 13, 18);
  rect(ctx, light, 22, BENCH - 16, 2, 15);
  rect(ctx, light, 25, BENCH - 20, 4, 3);
  rect(ctx, light, 40, BENCH - 2, 14, 1);
  box(ctx, dark, metal, 52, BENCH - 4, 11, 4);
  for (let i = 0; i < 3; i++) (disc(ctx, metal, 292, BENCH - 3 - i * 3, 9, 2.5), disc(ctx, dark, 292, BENCH - 4 - i * 3, 6, 1));
}

/** How much of Relay exists at each point of the story. */
const STAGE: Record<string, number> = { open: 0, awake: 1, decide: 2, numbers: 2, 'carry-why': 2, use: 2, install: 3 };

export function drawShop(ctx: Ctx, time: number, state: SceneState): void {
  const { beat, since, line: at, speaker, talking, waiting } = state;
  room(ctx, time);
  const says = (who: string) => speaker === who && talking;

  // Penn hurries in at the start.
  const arrive = beat === 'open' ? Math.max(0, 1 - since / 900) : 0;
  person(ctx, 'ida', 86, 64, time, says('ida'));
  person(ctx, 'penn', 236 + Math.round(arrive ** 2 * 120), 60, time, says('penn'));
  bench(ctx);
  clutter(ctx);

  const lit = beat === 'awake' ? speaker !== 'relay' && at < 2 : speaker === 'relay' || beat === 'use';
  if (beat === 'install') {
    if (waiting) {
      drawRelay(ctx, 160, BENCH, 2, false, time);
      return;
    }
    const fit = Math.min(1, since / 1500);
    const count = Math.min(132, Math.floor(Math.max(0, since - 1500) / 12));
    drawRelay(ctx, 160, BENCH, 3, fit >= 1, time, count, fit);
    if (since > 1450 && since < 1900) {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const r = (since - 1450) / 7;
        rect(ctx, light, 160 + Math.cos(a) * r * 1.3, 108 + Math.sin(a) * r * 0.7, 2, 2);
      }
    }
    return;
  }
  drawRelay(ctx, beat === 'use' ? 140 : 160, BENCH, STAGE[beat] ?? 0, lit, time);
  if (beat === 'use') {
    // The finished adder on the bench, still a bare board, showing the answer.
    box(ctx, metal, dark, 170, BENCH - 22, 38, 22);
    text(ctx, light, '132', 189, BENCH - 18, { align: 'center' });
    for (let i = 0; i < 8; i++) rect(ctx, (132 >> (7 - i)) & 1 ? light : mid, 173 + i * 4, BENCH - 7, 3, 3);
  }
  // The order that went wrong.
  if (beat === 'open') box(ctx, dark, light, 176, BENCH - 3, 26, 4);
}

const portrait =
  (draw: (ctx: Ctx, time: number, talking: boolean) => void): Actor['portrait'] =>
  (ctx, time, talking) => {
    rect(ctx, mid, 0, 0, 40, 40);
    dither(ctx, metal, 0, 0, 40, 40, 1, (x, y) => Math.hypot(x - 20, y - 14) < 19);
    draw(ctx, time, talking);
  };

export const CAST: Record<string, Actor> = {
  ida: {
    name: 'Ida Marlow',
    portrait: portrait((ctx, t, talking) => {
      body(ctx, 'ida', 20, 34);
      face(ctx, 'ida', 7, 8, t, talking);
    }),
  },
  penn: {
    name: 'Mr. Penn',
    portrait: portrait((ctx, t, talking) => {
      body(ctx, 'penn', 20, 33);
      face(ctx, 'penn', 7, 7, t, talking);
    }),
  },
  relay: {
    name: 'Relay',
    portrait: portrait((ctx, t, talking) => {
      rect(ctx, dark, 14, 31, 13, 9);
      rect(ctx, metal, 15, 31, 11, 9);
      for (let i = 0; i < 3; i++) rect(ctx, dark, 15, 33 + i * 3, 11, 1);
      relayLamp(ctx, 20, 18, 12, talking || t % 2600 < 1900, t);
    }),
  },
};
