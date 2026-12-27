// The Switchyard in 2024: the same room, open again, with Noor in charge and a workbench for Relay.
// Chapter 9 uses the same room at night.
import { HEIGHT, WIDTH, disc, line, rect, text, type Ctx } from '../../engine/pixel';
import type { Actor, SceneState } from '../../engine/types';
import { CAST as CAST_1993 } from '../ch5/shop';
import { CAST as CAST_2020, screen } from '../ch7/shop';
import { kit } from '../kit';

/** Deep sea blue, slate, pale ice and paper. */
export const THEME = { dark: '#10263a', mid: '#2c5a74', metal: '#bfdbe4', light: '#fbfdf8' };
const { dark, mid, metal, light } = THEME;
export const GREEN = '#1d7a55';
export const RED = '#c23b4b';
export const AMBER = '#ffa552';
export const BLUE = '#2f6fb5';
export const tools = kit(THEME, { good: GREEN, bad: RED, accent: AMBER });
export const DESK = 130;
const WOOD = '#c98a5a';
const SKIN = '#c98d64';
const HAIR = '#2a1b2b';

/** Noor: curls, round glasses, a mustard jacket. */
export function noorFace(ctx: Ctx, x: number, y: number, time: number, talking: boolean): void {
  for (const [dx, dy, r] of [[4, 8, 5], [6, 3, 5], [13, 1, 6], [20, 3, 5], [22, 8, 5], [3, 14, 4], [23, 14, 4]] as const) disc(ctx, HAIR, x + dx, y + dy, r);
  disc(ctx, SKIN, x + 13, y + 11, 8, 10);
  rect(ctx, HAIR, x + 7, y + 2, 13, 3);
  for (const ex of [6, 15]) {
    rect(ctx, HAIR, x + ex - 1, y + 7, 7, 7);
    rect(ctx, '#f4e9dc', x + ex, y + 8, 5, 5);
    rect(ctx, HAIR, x + ex + 2, time % 4400 > 4280 ? y + 11 : y + 9, 2, time % 4400 > 4280 ? 1 : 3);
  }
  rect(ctx, HAIR, x + 12, y + 9, 3, 1);
  rect(ctx, '#a86d4a', x + 13, y + 13, 1, 2);
  if (talking && Math.floor(time / 120) % 2 === 0) rect(ctx, '#7a2f3a', x + 10, y + 16, 7, 3);
  else rect(ctx, '#7a2f3a', x + 10, y + 17, 7, 1);
}
export function noor(ctx: Ctx, x: number, y: number, time: number, talking: boolean): void {
  const bob = Math.sin(time / 1000) > 0.3 ? 1 : 0;
  rect(ctx, '#b97f1f', x - 8, y + 24 + bob, 42, 60);
  rect(ctx, '#d99a2f', x - 6, y + 24 + bob, 38, 60);
  rect(ctx, light, x + 8, y + 22 + bob, 10, 14);
  rect(ctx, SKIN, x + 10, y + 19 + bob, 6, 6);
  for (let i = 0; i < 12; i++) (rect(ctx, '#b97f1f', x + 7 - Math.floor(i / 3), y + 24 + i + bob, 2, 1), rect(ctx, '#b97f1f', x + 17 + Math.floor(i / 3), y + 24 + i + bob, 2, 1));
  noorFace(ctx, x, y + bob, time, talking);
}

/** The first switch, from 1937, on its wooden board. */
export function oldSwitch(ctx: Ctx, x: number, y: number, closed: boolean): void {
  rect(ctx, '#4a2f22', x, y + 12, 34, 7);
  rect(ctx, '#6d4632', x, y + 12, 34, 1);
  rect(ctx, '#d8a84a', x + 4, y + 8, 4, 4);
  rect(ctx, '#d8a84a', x + 26, y + 8, 4, 4);
  if (closed) rect(ctx, '#e9c46a', x + 5, y + 6, 24, 3);
  else for (let i = 0; i < 18; i++) rect(ctx, '#e9c46a', x + 5 + i, y + 7 - Math.floor(i * 0.7), 2, 3);
  rect(ctx, '#2c1b16', closed ? x + 28 : x + 21, closed ? y + 4 : y - 8, 5, 5);
}

/** One of Relay's arms: shoulder, elbow, hand. */
export function arm(ctx: Ctx, x: number, y: number, side: -1 | 1, reach: number, time: number, busy: boolean): void {
  const sway = busy ? Math.sin(time / 260 + side) * 4 : Math.sin(time / 1100 + side) * 1.5;
  const ex = x + side * 14 * reach;
  const ey = y - 12 * reach + sway * 0.4;
  const hx = x + side * 26 * reach;
  const hy = y + 2 + sway;
  line(ctx, dark, x, y, ex, ey, 4);
  line(ctx, dark, ex, ey, hx, hy, 4);
  line(ctx, metal, x + 1, y + 1, ex + 1, ey + 1, 2);
  line(ctx, metal, ex + 1, ey + 1, hx + 1, hy + 1, 2);
  for (const [cx, cy] of [[x, y], [ex, ey]] as const) disc(ctx, AMBER, cx + 1, cy + 1, 3);
  const open = busy && Math.floor(time / 300) % 2 === 0 ? 3 : 1;
  rect(ctx, dark, hx - 3 - open, hy + 2, 3, 8);
  rect(ctx, dark, hx + 3 + open, hy + 2, 3, 8);
  rect(ctx, dark, hx - 3, hy, 8, 4);
}

export function room(ctx: Ctx, time: number, night: boolean): void {
  const wall = night ? '#2a2c55' : '#e6efe9';
  rect(ctx, wall, 0, 0, WIDTH, HEIGHT);
  for (let y = 0; y < 104; y += 13) rect(ctx, night ? '#242650' : '#d6e4dd', 0, y, WIDTH, 1);
  rect(ctx, night ? '#171938' : '#86a59b', 0, 104, WIDTH, 3);
  rect(ctx, night ? '#1f2145' : '#c5a283', 0, 107, WIDTH, HEIGHT);
  for (let x = 12; x < WIDTH; x += 36) rect(ctx, night ? '#181a3a' : '#b18d6e', x, 107, 1, 73);
  // Door.
  rect(ctx, night ? '#123d49' : '#17756c', 8, 20, 46, 87);
  rect(ctx, night ? '#0a1a33' : '#9fd3e0', 14, 27, 34, 30);
  rect(ctx, light, 17, 36, 28, 11);
  text(ctx, night ? '#a02f48' : GREEN, night ? 'CLOSED' : 'OPEN', 31, 39, { small: true, align: 'center' });
  disc(ctx, '#ffc45c', 47, 78, 2);
  // Window.
  rect(ctx, night ? '#5a5f94' : light, 206, 10, 108, 88);
  rect(ctx, night ? '#0b1030' : '#a9dcea', 210, 14, 100, 80);
  for (const [x, h, c] of [[212, 30, '#d98f79'], [234, 40, '#e7b866'], [262, 26, '#8fb7a4'], [286, 36, '#c98aa0']] as const) {
    rect(ctx, night ? '#1b2150' : c, x, 90 - h, 22, h + 4);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) rect(ctx, night ? (i + j + x) % 5 === 0 ? '#ffd166' : '#10153a' : light, x + 4 + i * 9, 94 - h + j * 10, 5, 5);
  }
  if (night) {
    disc(ctx, '#fff6e0', 292, 28, 7);
    disc(ctx, '#0b1030', 289, 26, 6);
    for (let i = 0; i < 16; i++) rect(ctx, Math.sin(time / 500 + i * 2) > 0 ? '#fff6e0' : '#6a70a8', 214 + ((i * 37) % 92), 17 + ((i * 13) % 28), 1, 1);
  }
  rect(ctx, night ? '#5a5f94' : light, 258, 14, 3, 80);
  rect(ctx, night ? '#5a5f94' : light, 202, 96, 116, 5);
}

/** Relay's bench. */
export function bench(ctx: Ctx, night = false): void {
  rect(ctx, dark, 66, DESK, 188, 2);
  rect(ctx, night ? '#6b4a44' : WOOD, 66, DESK + 2, 188, 8);
  rect(ctx, night ? '#523733' : '#a86d42', 66, DESK + 10, 188, 2);
  for (const x of [76, 236]) rect(ctx, night ? '#523733' : '#a86d42', x, DESK + 12, 7, HEIGHT);
}

const STAGE: Record<string, number> = { open: 0, looped: 1, plugged: 2, read: 3, tested: 4, install: 4 };
const TAGS = ['A LOOP', 'TOOLS', 'PAGES', 'TESTS'] as const;

export function drawShop(ctx: Ctx, time: number, state: SceneState): void {
  const { beat, since, speaker, talking, waiting } = state;
  room(ctx, time, false);
  const stage = STAGE[beat] ?? 0;
  const fitted = beat === 'install' && !waiting;
  const reach = fitted ? Math.min(1, since / 1800) : 0;
  noor(ctx, 266, 40, time, speaker === 'noor' && talking);
  text(ctx, dark, '2024', 130, 6, { align: 'center' });
  TAGS.slice(0, stage).forEach((name, i) => {
    rect(ctx, [BLUE, GREEN, RED, mid][i]!, 64 + (i % 3) * 46, 18 + Math.floor(i / 3) * 14, 43, 11);
    text(ctx, light, name, 86 + (i % 3) * 46, 21 + Math.floor(i / 3) * 14, { small: true, align: 'center' });
  });
  bench(ctx);
  if (reach > 0) for (const side of [-1, 1] as const) arm(ctx, 150 + side * 38, DESK - 16, side, reach, time, reach >= 1);
  screen(ctx, 112, DESK - 54, speaker === 'relay' && talking, time, true);
  if (fitted) {
    // The tool belt, under the screen.
    rect(ctx, '#7a4a35', 122, DESK - 7, 56, 7);
    for (let i = 0; i < 4; i++) rect(ctx, [AMBER, metal, RED, light][i]!, 127 + i * 13, DESK - 11, 4, 9);
  }
  // Radios and lamps waiting to be mended. They shrink away once Relay has hands.
  const waitingJobs = fitted && since > 2600 ? 1 : 4 - Math.min(2, stage);
  for (let i = 0; i < waitingJobs; i++) {
    const x = 8 + i * 15;
    rect(ctx, [RED, BLUE, GREEN, AMBER][i]!, x, 96 - (i % 2) * 2, 13, 11);
    disc(ctx, light, x + 4, 101 - (i % 2) * 2, 2);
    rect(ctx, light, x + 8, 99 - (i % 2) * 2, 3, 1);
  }
  rect(ctx, RED, 226, DESK - 10, 16, 10);
  disc(ctx, light, 231, DESK - 5, 3);
  if (fitted && since > 2600) text(ctx, GREEN, 'MENDED', 234, DESK - 18, { small: true, align: 'center' });
}

export const NOOR: Actor = {
  name: 'Noor',
  portrait(ctx, t, talking) {
    rect(ctx, '#bfe0dc', 0, 0, 40, 40);
    rect(ctx, '#d99a2f', 4, 32, 32, 8);
    rect(ctx, light, 15, 30, 10, 10);
    noorFace(ctx, 7, 9, t, talking);
  },
};
export const CAST: Record<string, Actor> = { relay: CAST_2020.relay!, noor: NOOR, may: CAST_2020.may!, ida: CAST_1993.ida! };
