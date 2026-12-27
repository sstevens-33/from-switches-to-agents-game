// The Switchyard in 1948: steel racks, warm valves and a round green screen.
import { HEIGHT, WIDTH, box, dither, disc, line, rect, text, type Ctx } from '../../engine/pixel';
import type { Actor, SceneState } from '../../engine/types';
import { drawRelay as drawCase } from '../ch1/shop';
import { people } from '../people';
import { THEME } from './circuits';

const { dark, mid, metal, light } = THEME;
/** Hot valves. The only warm colour in the room, apart from the brass left over from 1937. */
const GLOW = '#ffb35c';
const EMBER = '#8a4a24';
const { person, face, body } = people(THEME);
const BENCH = 132;

function valve(ctx: Ctx, x: number, y: number, hot: boolean): void {
  rect(ctx, metal, x + 1, y, 5, 1);
  rect(ctx, metal, x, y + 1, 7, 10);
  rect(ctx, dark, x + 1, y + 1, 5, 9);
  rect(ctx, hot ? GLOW : EMBER, x + 3, y + 3, 1, 6);
  if (hot) rect(ctx, EMBER, x + 2, y + 5, 3, 3), rect(ctx, GLOW, x + 3, y + 3, 1, 6);
  rect(ctx, mid, x, y + 11, 7, 3);
}

/** Relay's face is a round green screen, with eyes made of the same blocks that hold its numbers. */
function screenFace(ctx: Ctx, cx: number, cy: number, r: number, awake: boolean, talking: boolean, time: number): void {
  disc(ctx, metal, cx, cy, r - 0.3);
  disc(ctx, mid, cx, cy, r - 1.3);
  disc(ctx, dark, cx, cy, r - 0.3 - Math.max(2, Math.round(r / 7)));
  const u = Math.max(2, Math.round(r / 5));
  const blink = time % 3900 > 3780;
  const ink = awake ? light : metal;
  for (const side of [-1, 1]) {
    const x = cx + side * u * 1.6 - u / 2;
    if (blink || !awake) rect(ctx, ink, x, cy - u / 2, u, 1);
    else rect(ctx, ink, x, cy - u * 1.3, u, u * 1.6);
  }
  const open = talking && Math.floor(time / 130) % 2 === 0;
  rect(ctx, ink, cx - u, cy + u * 1.4, u * 2, open ? Math.max(2, u * 0.7) : 1);
}

let still: HTMLCanvasElement | null = null;
/** Racks and window, drawn once. */
function furniture(ctx: Ctx): void {
  rect(ctx, dark, 0, 0, WIDTH, HEIGHT);
  dither(ctx, mid, 0, 0, WIDTH, BENCH, 1, (x, y) => Math.hypot((x - 160) * 0.7, y - 60) < 120);
  dither(ctx, mid, 0, 0, WIDTH, BENCH, 2, (x, y) => Math.hypot((x - 160) * 0.8, y - 62) < 66);
  // Window onto the yard, with the bakery at night.
  box(ctx, metal, dark, 12, 28, 64, 60);
  rect(ctx, mid, 34, 46, 38, 40);
  text(ctx, light, 'PENN', 53, 51, { align: 'center', small: true });
  box(ctx, metal, GLOW, 38, 63, 16, 13);
  rect(ctx, dark, 46, 63, 1, 13);
  rect(ctx, dark, 60, 66, 8, 20);
  for (const [x, y] of [[18, 34], [22, 58], [52, 33], [68, 40], [17, 74]] as const) rect(ctx, metal, x, y, 1, 1);
  rect(ctx, metal, 28, 28, 2, 60);
  box(ctx, metal, mid, 8, 87, 72, 5);
  box(ctx, metal, dark, 10, 8, 68, 13);
  text(ctx, light, 'SWITCHYARD', 44, 11, { align: 'center' });
  // Steel racks on both sides of the bench.
  for (const x of [88, 262]) {
    box(ctx, metal, dark, x, 6, 48, 126);
    for (let y = 26; y < 130; y += 26) {
      rect(ctx, metal, x, y, 48, 2);
      rect(ctx, mid, x + 1, y + 2, 46, 2);
    }
    for (let y = 10; y < 130; y += 8) (rect(ctx, metal, x + 2, y, 1, 2), rect(ctx, metal, x + 45, y, 1, 2));
  }
}

function room(ctx: Ctx, time: number): void {
  if (!still) {
    still = document.createElement('canvas');
    still.width = WIDTH;
    still.height = HEIGHT;
    furniture(still.getContext('2d')!);
  }
  ctx.drawImage(still, 0, 0);
  // Valves on the racks. Each keeps its own slow rhythm.
  for (const [r, x] of [88, 262].entries()) {
    for (let shelf = 0; shelf < 4; shelf++) {
      for (let i = 0; i < 5; i++) valve(ctx, x + 6 + i * 8, 12 + shelf * 26, Math.sin(time / 700 + r * 2 + shelf * 1.7 + i * 2.3) > -0.3);
    }
  }
}

function bench(ctx: Ctx): void {
  rect(ctx, light, 0, BENCH, WIDTH, 1);
  rect(ctx, metal, 0, BENCH + 1, WIDTH, 4);
  rect(ctx, dark, 0, BENCH + 5, WIDTH, 2);
  rect(ctx, mid, 0, BENCH + 7, WIDTH, HEIGHT);
  for (let x = 0; x < WIDTH; x += 80) {
    rect(ctx, dark, x, BENCH + 7, 1, 41);
    box(ctx, dark, mid, x + 10, BENCH + 13, 60, 24);
    rect(ctx, metal, x + 34, BENCH + 23, 12, 2);
  }
}

/** An open notebook, seen from above the bench. */
function notebook(ctx: Ctx, x: number, y: number): void {
  rect(ctx, dark, x - 1, y - 1, 34, 7);
  rect(ctx, light, x, y, 15, 4);
  rect(ctx, light, x + 17, y, 15, 4);
  for (const k of [2, 19]) rect(ctx, mid, x + k, y + 1, 10, 1);
  rect(ctx, metal, x, y + 4, 32, 1);
}

/** What has been added to Relay so far. 1 one bit, 2 a register, 3 the tube of boxes, 4 it runs by itself, 5 wages done. */
function parts(ctx: Ctx, x: number, stage: number, time: number): void {
  if (stage >= 1) {
    const count = stage >= 2 ? 8 : 1;
    const wide = count * 8 + 4;
    // The valves make room when the tube arrives.
    const right = x - (stage >= 3 ? 84 : 44);
    box(ctx, metal, dark, right - wide, BENCH - 20, wide, 20);
    const held = stage >= 2 ? 172 : 1;
    for (let i = 0; i < count; i++) valve(ctx, right + 2 - wide + i * 8, BENCH - 17, ((held >> (count - 1 - i)) & 1) === 1);
    line(ctx, metal, right, BENCH - 6, x - 33, BENCH - 6, 2);
  }
  if (stage >= 3) {
    const cx = x - 60;
    box(ctx, dark, mid, cx - 25, BENCH - 8, 50, 9);
    disc(ctx, metal, cx, BENCH - 30, 23.7);
    disc(ctx, dark, cx, BENCH - 30, 20.7);
    const sweep = Math.floor(time / 260) % 8;
    for (let r = 0; r < 8; r++) {
      for (let i = 0; i < 8; i++) {
        const on = (i * 7 + r * 5 + ((i * r) % 3)) % 3 === 0;
        rect(ctx, on ? light : metal, cx - 14 + i * 4, BENCH - 45 + r * 4, on ? 3 : 1, on ? 3 : 1);
      }
      if (r === sweep && stage >= 4) rect(ctx, light, cx - 18, BENCH - 45 + r * 4, 2, 3);
    }
  }
}

/** The new cabinet: tube on top, valves below it, and the brass case from 1937 at the bottom. */
function cabinet(ctx: Ctx, cx: number, fit: number, talking: boolean, time: number): void {
  const top = 14;
  const x = cx - 42;
  // The first switch, still outside, still within reach.
  line(ctx, metal, x + 84, BENCH - 8, x + 92, BENCH - 2);
  box(ctx, dark, mid, x + 91, BENCH - 4, 24, 5);
  rect(ctx, metal, x + 94, BENCH - 7, 2, 4);
  rect(ctx, metal, x + 109, BENCH - 7, 2, 4);
  line(ctx, light, x + 95, BENCH - 6, x + 110, BENCH - 7);
  rect(ctx, light, x + 109, BENCH - 10, 3, 3);

  box(ctx, light, mid, x, top, 84, BENCH - top + 1);
  rect(ctx, metal, x + 1, top + 1, 82, 2);
  for (const sx of [x + 3, x + 79]) for (const sy of [top + 6, BENCH - 6]) rect(ctx, metal, sx, sy, 2, 2);
  // The tube slides up into its ring.
  const drop = Math.round((1 - Math.min(1, fit * 1.6)) * 50);
  disc(ctx, dark, cx, top + 34, 29.7);
  if (fit > 0.02) screenFace(ctx, cx, top + 34 + drop, 28, fit >= 1, talking, time);
  rect(ctx, mid, x + 1, top + 66, 82, 17);
  for (let i = 0; i < 9; i++) valve(ctx, cx - 36 + i * 8, top + 67, fit > 0.7 && (fit < 1 || Math.sin(time / 500 + i * 1.9) > -0.5));
  // 1937, in its own colours, still doing the adding.
  rect(ctx, '#7a5a2a', x + 8, BENCH - 32, 68, 26);
  rect(ctx, '#ffd27a', x + 8, BENCH - 32, 68, 1);
  rect(ctx, dark, x + 12, BENCH - 28, 60, 17);
  if (fit >= 1) text(ctx, '#ffd27a', '057', cx, BENCH - 23, { align: 'center' });
}

const STAGE: Record<string, number> = { open: 0, kept: 1, gone: 2, who: 3, alone: 4, payday: 5, install: 5 };

export function drawShop(ctx: Ctx, time: number, state: SceneState): void {
  const { beat, since, speaker, talking, waiting } = state;
  room(ctx, time);
  const arrive = beat === 'open' ? Math.max(0, 1 - since / 900) : 0;
  const installed = beat === 'install' && !waiting;
  person(ctx, 'penn', (installed ? 286 : 262) + Math.round(arrive ** 2 * 90), 60, time, speaker === 'penn' && talking);
  bench(ctx);
  notebook(ctx, 284, BENCH - 3);
  if (installed) {
    cabinet(ctx, 168, Math.min(1, since / 1500), speaker === 'relay' && talking, time);
    if (since > 1450 && since < 1900) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const r = (since - 1450) / 6;
        rect(ctx, light, 168 + Math.cos(a) * r * 1.2, 48 + Math.sin(a) * r * 0.8, 2, 2);
      }
    }
    return;
  }
  const stage = STAGE[beat] ?? 0;
  const x = 168;
  parts(ctx, x, stage, time);
  drawCase(ctx, x, BENCH, 3, false, time, [132, 132, 172, 42, 132, 126][stage]);
  disc(ctx, dark, x, BENCH - 56, 15.7);
  screenFace(ctx, x, BENCH - 56, 15, true, speaker === 'relay' && talking, time);
  if (stage === 5) {
    // Penn's pay slips, printed.
    ['126', '150', '0'].forEach((n, i) => {
      box(ctx, dark, light, 232 + i * 2, BENCH - 5 - i * 9, 26, 10);
      text(ctx, dark, n, 245 + i * 2, BENCH - 3 - i * 9, { align: 'center' });
    });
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
      disc(ctx, dark, 20, 19, 17);
      screenFace(ctx, 20, 19, 16, true, talking, t);
    }),
  },
  penn: {
    name: 'Mr. Penn',
    portrait: portrait((ctx, t, talking) => {
      body(ctx, 'penn', 20, 33);
      face(ctx, 'penn', 7, 7, t, talking);
    }),
  },
  ida: {
    name: "Ida's notebook",
    portrait: portrait((ctx, t, talking) => {
      rect(ctx, dark, 2, 7, 36, 28);
      rect(ctx, light, 3, 8, 16, 25);
      rect(ctx, light, 21, 8, 16, 25);
      rect(ctx, metal, 19, 8, 2, 25);
      // Two crossed boxes on one page, handwriting on the other.
      box(ctx, dark, light, 6, 12, 6, 5);
      box(ctx, dark, light, 6, 23, 6, 5);
      line(ctx, dark, 12, 14, 16, 20);
      line(ctx, dark, 12, 25, 16, 19);
      const shown = talking ? Math.floor(t / 120) % 6 : 5;
      [11, 9, 12, 8, 10].forEach((w, i) => i < shown && rect(ctx, dark, 23, 12 + i * 4, w, 1));
      // Her pencil, resting or writing.
      const y = talking ? 12 + shown * 4 : 31;
      line(ctx, GLOW, 34, y, 39, y - 8, 2);
      rect(ctx, dark, 33, y, 2, 2);
    }),
  },
};
