// The pictures of the ending. The eras are the floors of one tall building, with a wire through all of them.
import { THEME as BRASS } from '../chapters/ch1/circuits';
import { LEAFY, mayFace, screen } from '../chapters/ch7/shop';
import { DESK, arm, bench, noor, oldSwitch, room } from '../chapters/ch8/shop';
import { THEME as NOW } from '../chapters/ch9/shop';
import { people } from '../chapters/people';
import { HEIGHT, WIDTH, box, disc, dither, line, noise, rect, text, type Ctx } from '../engine/pixel';
import type { Stop } from './story';

const GOLD = '#ffd166';
const COLD = '#5b4a2c';
/** Where the wire runs, on every floor. */
const WIRE = 8;
/** The signal stays at this height while the building moves past it. */
const SIGNAL = 84;
export const SLAB = 6;

const { person } = people(NOW);

/** The first switch, close up. Its wire leaves through the floor. */
export function switchFloor(ctx: Ctx, closed: boolean): void {
  const { dark, mid, metal, light } = BRASS;
  rect(ctx, dark, 0, 0, WIDTH, HEIGHT);
  dither(ctx, mid, 40, 0, 240, HEIGHT, 1, (x, y) => Math.hypot((x - 160) * 0.8, y - 84) < 84);
  rect(ctx, COLD, WIRE, 112, 72, 3);
  box(ctx, dark, mid, 76, 104, 168, 24);
  rect(ctx, metal, 77, 105, 166, 2);
  for (const x of [92, 212]) box(ctx, dark, metal, x, 88, 16, 18);
  const [ex, ey] = closed ? [220, 84] : [200, 34];
  line(ctx, metal, 98, 88, ex, ey, 6);
  line(ctx, light, 98, 88, ex, ey, 2);
  disc(ctx, light, 101, 92, 4);
  box(ctx, dark, light, ex - 4, ey - 12, 14, 16);
}

/** The first lamp, close up. 'glow' runs from 0 to 1. */
export function lampFloor(ctx: Ctx, glow: number, time: number): void {
  const { dark, mid, metal, light } = BRASS;
  rect(ctx, dark, 0, 0, WIDTH, HEIGHT);
  const reach = glow * 118 + (glow >= 1 ? Math.sin(time / 700) * 2 : 0);
  if (glow > 0) {
    dither(ctx, mid, 0, 0, WIDTH, HEIGHT, 2, (x, y) => Math.hypot(x - 160, y - 74) < reach);
    dither(ctx, metal, 0, 0, WIDTH, HEIGHT, 1, (x, y) => Math.hypot(x - 160, y - 74) < reach * 0.62);
  }
  rect(ctx, glow > 0 ? GOLD : COLD, WIRE, 140, 150, 3);
  box(ctx, dark, mid, 110, 138, 100, 14);
  rect(ctx, metal, 111, 139, 98, 2);
  box(ctx, dark, metal, 148, 108, 25, 30);
  for (let i = 0; i < 4; i++) rect(ctx, mid, 149, 113 + i * 6, 23, 2);
  disc(ctx, metal, 160, 76, 35);
  disc(ctx, glow > 0 ? light : dark, 160, 76, 33);
  if (glow > 0) disc(ctx, '#ffffff', 160, 76, 14 * glow);
  const ink = glow > 0 ? metal : mid;
  line(ctx, ink, 152, 108, 150, 80, 2);
  line(ctx, ink, 167, 108, 169, 80, 2);
  for (let i = 0; i < 4; i++) line(ctx, ink, 150 + i * 5, i % 2 ? 70 : 80, 155 + i * 5, i % 2 ? 80 : 70, 2);
  rect(ctx, light, 140, 56, 3, 9);
}

/** An era's own room, with a plate that names the layer. Unlit until the signal arrives. */
export function eraFloor(ctx: Ctx, time: number, stop: Stop, made: string, talking: boolean, lit: number): void {
  const { chapter, layer } = stop;
  const { dark, metal, light } = chapter.theme;
  chapter.scene(ctx, time, { beat: 'install', since: 10_000 + time, waiting: false, line: 1, speaker: 'relay', talking });
  if (lit < 1) {
    ctx.globalAlpha = 0.72 * (1 - Math.floor(lit * 4) / 4);
    rect(ctx, '#05060f', 0, 0, WIDTH, HEIGHT);
    ctx.globalAlpha = 1;
  }
  box(ctx, metal, dark, 18, 150, 294, 27);
  text(ctx, light, chapter.year.toUpperCase(), 26, 157, { scale: 2 });
  text(ctx, light, layer, 84, made ? 154 : 160);
  if (made) text(ctx, metal, made, 84, 166);
}

/** The wire beside a floor: hot above the signal, cold below it. */
export function wire(ctx: Ctx, from: number, to: number, hot: number): void {
  rect(ctx, '#120d1c', WIRE - 2, from, 7, to - from);
  rect(ctx, COLD, WIRE, from, 3, to - from);
  if (hot > from) rect(ctx, GOLD, WIRE, from, 3, Math.min(hot, to) - from);
}

export function signal(ctx: Ctx, time: number, x = WIRE + 1, y = SIGNAL): void {
  const r = 5 + (Math.floor(time / 110) % 3);
  dither(ctx, GOLD, x - r * 2, y - r * 2, r * 4 + 1, r * 4 + 1, 2, (px, py) => Math.hypot(px - x, py - y) < r * 2);
  disc(ctx, GOLD, x, y, 4);
  disc(ctx, '#ffffff', x, y, 2);
}

/** Where the signal is on its last few steps to the lamp, from 0 to 1. */
export function alongLamp(t: number): [number, number] {
  const down = 140 - SIGNAL;
  const all = down + 150;
  const gone = t * all;
  return gone < down ? [WIRE + 1, SIGNAL + gone] : [WIRE + 1 + gone - down, 141];
}

/** Everybody, in the shop, after dark. */
export function evening(ctx: Ctx, time: number, lamp: number, speaker: string | null, talking: boolean): void {
  const says = (who: string) => speaker === who && talking;
  room(ctx, time, true);
  if (lamp > 0) {
    // Lamplight on the walls and floor. The window stays dark, and the sign on the door stays clear.
    const r = lamp * 150;
    const wall = (x: number, y: number) => !(x >= 206 && y >= 10 && y < 98) && !(x >= 14 && x < 48 && y >= 27 && y < 57);
    dither(ctx, '#8a6238', 0, 0, WIDTH, HEIGHT, 1, (x, y) => wall(x, y) && Math.hypot((x - 150) * 0.8, y - 44) < r);
    dither(ctx, '#c98f45', 60, 10, 180, 130, 1, (x, y) => wall(x, y) && (x + y) % 4 === 0 && Math.hypot((x - 150) * 0.8, y - 44) < r * 0.5);
  }
  text(ctx, NOW.light, '21:00', 96, 6, { align: 'center' });
  rect(ctx, '#523733', 70, 52, 46, 3);
  oldSwitch(ctx, 76, 33, true);
  line(ctx, GOLD, 104, 48, 120, 48);
  line(ctx, GOLD, 120, 48, 120, 76);
  // May, by the door.
  const bob = Math.sin(time / 1000) > 0.3 ? 1 : 0;
  for (const x of [22, 38]) rect(ctx, NOW.dark, x, 134, 9, 20);
  rect(ctx, NOW.dark, 16, 72 + bob, 38, 66);
  rect(ctx, LEAFY, 17, 73 + bob, 36, 64);
  rect(ctx, NOW.light, 29, 73 + bob, 12, 3);
  mayFace(ctx, 23, 50 + bob, time, says('may'));
  person(ctx, 'penn', 230, 56, time, says('penn'));
  noor(ctx, 274, 44, time + 900, says('noor'));
  bench(ctx, true);
  for (const side of [-1, 1] as const) arm(ctx, 150 + side * 38, DESK - 16, side, 0.8, time, false);
  screen(ctx, 112, DESK - 54, says('relay'), time, true);
  // Ida's notebook, open on the bench.
  box(ctx, NOW.dark, NOW.light, 78, DESK - 5, 24, 6);
  rect(ctx, NOW.dark, 90, DESK - 5, 1, 6);
  // The lamp over the bench.
  line(ctx, '#120d1c', 150, 0, 150, 18);
  for (let i = 0; i < 8; i++) rect(ctx, '#7a5a2a', 147 - i * 1.6, 16 + i, 7 + i * 3.2, 1);
  disc(ctx, lamp > 0 ? '#fff3c4' : '#3a3350', 150, 25, 4);
}

/** The street outside, with one lamp left on. */
export function street(ctx: Ctx, time: number, since: number): void {
  ['#0d1026', '#151737', '#22204a', '#3a2a5a', '#5c3a63', '#8a5061'].forEach((c, i) => rect(ctx, c, 0, i * 22, WIDTH, 23));
  for (let i = 0; i < 60; i++) rect(ctx, Math.sin(time / 600 + i) > 0.6 ? '#fff6d5' : '#8d84b8', noise(i) * WIDTH, noise(i + 99) * 80, 1, 1);
  // The neighbours have gone to bed.
  for (const [x, w, h] of [[0, 44, 66], [40, 48, 48], [232, 46, 54], [274, 46, 74]] as const) {
    rect(ctx, '#171632', x, 148 - h, w, h);
    for (let i = 0; i < 6; i++) rect(ctx, '#22204a', x + 8 + (i % 2) * 18, 156 - h + Math.floor(i / 2) * 16, 9, 9);
  }
  rect(ctx, '#2b2438', 0, 146, WIDTH, 34);
  rect(ctx, '#3b3148', 0, 146, WIDTH, 2);
  // The shop.
  rect(ctx, '#4a2f3a', 90, 70, 140, 78);
  rect(ctx, '#5f3d45', 86, 66, 148, 6);
  box(ctx, '#d8a84a', '#1b1230', 100, 76, 120, 13);
  text(ctx, GOLD, 'SWITCHYARD', 160, 79, { align: 'center' });
  rect(ctx, '#2c1b16', 100, 94, 80, 46);
  rect(ctx, '#e9a94f', 103, 97, 74, 40);
  dither(ctx, '#ffd98a', 103, 97, 74, 40, 2, (x, y) => Math.hypot(x - 140, y - 106) < 26);
  // Relay, resting, with a lamp over it.
  line(ctx, '#2c1b16', 140, 97, 140, 102);
  disc(ctx, '#fff3c4', 140, 105, 3);
  rect(ctx, '#1f1a33', 124, 114, 33, 19);
  rect(ctx, '#fff1dc', 126, 116, 29, 15);
  const awake = time % 5200 < 700 || since < 2500;
  for (const x of [133, 145]) rect(ctx, '#1f1a33', x, awake ? 120 : 123, 3, awake ? 5 : 1);
  rect(ctx, '#1f1a33', 137, 127, 7, 1);
  rect(ctx, '#7a4a35', 106, 133, 68, 4);
  rect(ctx, '#2c1b16', 139, 97, 1, 1);
  rect(ctx, '#123d49', 187, 94, 34, 52);
  rect(ctx, '#0a1a33', 190, 99, 28, 18);
  text(ctx, '#e27a86', 'CLOSED', 204, 105, { small: true, align: 'center' });
  disc(ctx, GOLD, 216, 124, 1);
  // Light on the pavement.
  for (let i = 0; i < 20; i++) dither(ctx, '#e9a94f', 98 - i * 1.6, 148 + i, 84 + i * 3.2, 1, i < 9 ? 2 : 1);
  const drop = Math.max(0, 1 - since / 1400);
  text(ctx, '#fff6d5', 'THE END', 160, 20 - Math.round(drop * drop * 60), { scale: 5, align: 'center', shadow: '#1b1230' });
}
