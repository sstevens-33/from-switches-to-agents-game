// The Switchyard in 1993: a beige office with a wire in the wall, and May's tea room at the other
// end of it. The 2004 interlude uses the same room, with shelves of machines in it.
import { HEIGHT, WIDTH, box, dither, disc, line, rect, sprite, text, type Ctx } from '../../engine/pixel';
import type { Actor, SceneState } from '../../engine/types';
import { CAST as CAST_1948 } from '../ch2/shop';
import { people } from '../people';

/** Beige, brown-black, and the cream of new paper. */
export const THEME = { dark: '#22201b', mid: '#5b5446', metal: '#cfc2a2', light: '#f7f1e1' };
const { dark, mid, metal, light } = THEME;
/** A 16-bit office has a few colours to spare. */
export const TEAL = '#2f7d77';
export const BLUE = '#2c3f87';
export const RED = '#a8442f';
export const GREEN = '#57a05c';

const { person, face, body } = people(THEME);
export const DESK = 126;

let still: HTMLCanvasElement | null = null;
function walls(ctx: Ctx): void {
  rect(ctx, metal, 0, 0, WIDTH, HEIGHT);
  rect(ctx, light, 0, 0, WIDTH, 98);
  dither(ctx, metal, 0, 0, WIDTH, 98, 1);
  rect(ctx, mid, 0, 98, WIDTH, 2);
  // Carpet.
  rect(ctx, TEAL, 0, 150, WIDTH, 30);
  dither(ctx, dark, 0, 150, WIDTH, 30, 1, (x, y) => (x * 3 + y * 5) % 11 < 4);
  // A window on the street.
  box(ctx, dark, '#9fc4d8', 10, 12, 66, 54);
  rect(ctx, TEAL, 11, 50, 64, 15);
  for (const [x, w, h] of [[14, 12, 18], [30, 16, 26], [52, 18, 14]] as const) {
    rect(ctx, mid, x, 65 - h, w, h);
    for (let i = x + 2; i < x + w - 2; i += 5) rect(ctx, light, i, 68 - h, 2, 3);
  }
  rect(ctx, dark, 42, 12, 1, 54);
  rect(ctx, dark, 10, 36, 66, 1);
  // A calendar and a clock.
  box(ctx, dark, light, 270, 14, 36, 34);
  rect(ctx, RED, 271, 15, 34, 8);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) rect(ctx, mid, 274 + c * 5, 27 + r * 6, 3, 3);
}

export function room(ctx: Ctx, year: string): void {
  if (!still) {
    still = document.createElement('canvas');
    still.width = WIDTH;
    still.height = HEIGHT;
    walls(still.getContext('2d')!);
  }
  ctx.drawImage(still, 0, 0);
  text(ctx, light, year, 288, 16, { small: true, align: 'center' });
}

export function officeDesk(ctx: Ctx): void {
  rect(ctx, dark, 0, DESK, WIDTH, 2);
  rect(ctx, metal, 0, DESK + 2, WIDTH, 7);
  rect(ctx, mid, 0, DESK + 9, WIDTH, 2);
  for (const x of [8, 108, 208]) (rect(ctx, mid, x, DESK + 11, 6, HEIGHT), rect(ctx, mid, x + 90, DESK + 11, 6, HEIGHT));
}

/** Relay: a beige computer with a colour screen and a face in a window. */
export function computer(ctx: Ctx, x: number, y: number, talking: boolean, time: number, words = ''): void {
  box(ctx, dark, metal, x, y, 58, 46);
  box(ctx, dark, BLUE, x + 5, y + 4, 48, 34);
  rect(ctx, light, x + 9, y + 8, 40, 26);
  rect(ctx, mid, x + 10, y + 9, 38, 5);
  if (words) {
    text(ctx, dark, words, x + 29, y + 21, { small: true, align: 'center' });
  } else {
    const blink = time % 4200 > 4080;
    for (const side of [-1, 1]) rect(ctx, dark, x + 29 + side * 7 - 2, y + (blink ? 21 : 18), 4, blink ? 2 : 5);
    const open = talking && Math.floor(time / 130) % 2 === 0;
    rect(ctx, dark, x + 25, y + 27, 9, open ? 4 : 2);
  }
  rect(ctx, GREEN, x + 46, y + 41, 3, 2);
  rect(ctx, mid, x + 9, y + 41, 14, 2);
  // Keyboard and mouse.
  box(ctx, dark, metal, x + 2, y + 47, 48, 9);
  for (let i = 0; i < 10; i++) rect(ctx, mid, x + 6 + i * 4, y + 49, 2, 2);
  for (let i = 0; i < 9; i++) rect(ctx, mid, x + 8 + i * 4, y + 53, 2, 1);
  box(ctx, dark, light, x + 54, y + 46, 9, 10);
}

/** The modem and the wire that leaves by the wall. Its lamps blink while something is going. */
export function modem(ctx: Ctx, x: number, y: number, busy: boolean, time: number): void {
  box(ctx, dark, mid, x, y, 36, 11);
  for (let i = 0; i < 5; i++) rect(ctx, busy && Math.floor(time / 110 + i * 1.7) % 3 === 0 ? GREEN : dark, x + 5 + i * 6, y + 4, 3, 3);
}

function wire(ctx: Ctx, from: number, to: number, y: number): void {
  line(ctx, dark, from, y, to, y, 2);
}

/** May, in her own window on the screen or in a frame. */
export const MAY = [
  '.......00000',
  '.....0011111',
  '....01111111',
  '...011111111',
  '..0111111111',
  '..0111133333',
  '.01113333333',
  '.01133333333',
  '.01133000333',
  '.01330330333',
  '.01330303033',
  '.01330333033',
  '.01333333333',
  '.01333333333',
  '.01333333300',
  '.01133333333',
  '..0133333000',
  '..0113333333',
  '...011333333',
  '....00013333',
  '.......00133',
].map((r) => r + [...r].reverse().join(''));
const TONES = { '0': dark, '1': mid, '3': light };

function mayFace(ctx: Ctx, x: number, y: number, time: number, talking: boolean): void {
  sprite(ctx, MAY, TONES, x, y);
  if (time % 4600 > 4470) for (const ex of [6, 15]) rect(ctx, light, x + ex, y + 9, 4, 2);
  if (talking && Math.floor(time / 120) % 2 === 0) rect(ctx, dark, x + 9, y + 16, 6, 2);
}

/** May's end: a window on the screen, far away. */
function mayWindow(ctx: Ctx, x: number, y: number, time: number, talking: boolean): void {
  box(ctx, dark, light, x, y, 52, 52);
  rect(ctx, BLUE, x + 1, y + 1, 50, 8);
  text(ctx, light, 'MAY, OVERBY', x + 4, y + 3, { small: true });
  rect(ctx, metal, x + 4, y + 12, 44, 37);
  mayFace(ctx, x + 14, y + 14, time, talking);
  rect(ctx, TEAL, x + 14, y + 36, 24, 13);
}

const STAGE: Record<string, number> = { open: 0, whole: 1, found: 2, safe: 3, served: 4, install: 4 };

export function drawShop(ctx: Ctx, time: number, state: SceneState): void {
  const { beat, since, speaker, talking, waiting } = state;
  room(ctx, '1993');
  const stage = STAGE[beat] ?? 0;
  const linked = beat === 'install' && !waiting ? Math.min(1, since / 1600) : 0;
  const arrive = beat === 'open' ? Math.max(0, 1 - since / 900) : 0;
  person(ctx, 'penn', 264 + Math.round(arrive ** 2 * 80), 54, time, speaker === 'penn' && talking);
  officeDesk(ctx);
  computer(ctx, 104, DESK - 56, speaker === 'relay' && talking, time, beat === 'safe' ? 'LOCKED' : '');
  modem(ctx, 176, DESK - 11, stage > 0 || linked > 0 || beat === 'open', time);
  wire(ctx, 162, 176, DESK - 6);
  wire(ctx, 212, 222, DESK - 6);
  line(ctx, dark, 222, DESK - 6, 222, 90, 2);
  box(ctx, dark, metal, 217, 82, 12, 10);
  if (beat !== 'open' || since > 600) mayWindow(ctx, 36, 68, time, speaker === 'may' && talking);
  // What has been built, pinned up over the desk.
  const notes = [['PACKETS', stage >= 1], ['NAMES', stage >= 2], ['KEY', stage >= 3], ['WEB', stage >= 4]] as const;
  notes.forEach(([name, done], i) => {
    if (!done) return;
    box(ctx, dark, light, 92 + i * 34, 16, 30, 15);
    text(ctx, dark, name, 107 + i * 34, 21, { small: true, align: 'center' });
  });
  if (linked > 0) {
    // A lit packet runs along the wire to May.
    for (let i = 0; i < 4; i++) {
      const t = (since / 500 + i / 4) % 1;
      const x = t < 0.5 ? 140 + t * 164 : 222 - (t - 0.5) * 360;
      const y = t < 0.5 ? DESK - 7 : 84 - (t - 0.5) * 2;
      rect(ctx, i % 2 ? GREEN : RED, x, y, 4, 4);
    }
    if (linked >= 1) for (let i = 0; i < 10; i++) rect(ctx, BLUE, 133 + Math.cos((i / 10) * 6.28) * 40, 90 + Math.sin((i / 10) * 6.28) * 26, 2, 2);
  }
  if (stage >= 4) {
    // Her page, served.
    box(ctx, dark, light, 92, 36, 38, 26);
    rect(ctx, TEAL, 93, 37, 36, 5);
    for (let i = 0; i < 3; i++) rect(ctx, mid, 97, 46 + i * 5, [28, 20, 24][i]!, 2);
    disc(ctx, GREEN, 126, 40, 2);
  }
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
      box(ctx, dark, metal, 3, 4, 34, 32);
      box(ctx, dark, BLUE, 6, 7, 28, 22);
      rect(ctx, light, 9, 10, 22, 16);
      for (const side of [-1, 1]) rect(ctx, dark, 20 + side * 4 - 1, 14, 2, 4);
      rect(ctx, dark, 17, 21, 6, talking && Math.floor(time / 130) % 2 === 0 ? 3 : 1);
      rect(ctx, GREEN, 29, 32, 3, 2);
    }),
  },
  penn: {
    name: 'Mr. Penn',
    portrait: portrait((ctx, t, talking) => {
      body(ctx, 'penn', 20, 33);
      face(ctx, 'penn', 7, 7, t, talking);
    }),
  },
  may: {
    name: 'May Penn',
    portrait: portrait((ctx, t, talking) => {
      rect(ctx, TEAL, 6, 28, 28, 12);
      rect(ctx, light, 15, 28, 10, 3);
      mayFace(ctx, 8, 8, t, talking);
    }),
  },
  ida: CAST_1948.ida!,
};
