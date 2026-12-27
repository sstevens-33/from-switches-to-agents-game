// The Switchyard in 2020: clean modern pixels and a wider palette. The door stays shut this spring,
// so the post comes through the slot and the Penns talk through the glass.
import { HEIGHT, WIDTH, box, disc, line, rect, sprite, text, type Ctx } from '../../engine/pixel';
import type { Actor, SceneState } from '../../engine/types';
import { CAST as CAST_1993, MAY } from '../ch5/shop';
import { people } from '../people';

/** Ink plum, slate violet, pale lilac and warm paper. */
export const THEME = { dark: '#1f1a33', mid: '#4b4580', metal: '#cbc4ea', light: '#fffaf0' };
const { dark, mid, metal, light } = THEME;
export const TEAL = '#17756c';
export const ROSE = '#c03a56';
export const HONEY = '#ffc45c';
export const SKY = '#2f6fc4';
const WOOD = '#c98a5a';
const WALL = '#f3e4d7';
export const LEAFY = '#3f9464';
const SKIN = '#f0c39c';

const { person, face, body } = people(THEME);
export const DESK = 130;

function room(ctx: Ctx, time: number): void {
  rect(ctx, WALL, 0, 0, WIDTH, HEIGHT);
  for (let y = 0; y < 104; y += 13) rect(ctx, '#ecd8c8', 0, y, WIDTH, 1);
  rect(ctx, '#b9836a', 0, 104, WIDTH, 3);
  rect(ctx, '#d8a98a', 0, 107, WIDTH, HEIGHT);
  for (let x = 12; x < WIDTH; x += 36) rect(ctx, '#c79776', x, 107, 1, 73);
  // The door, shut, with its letter slot and mat.
  rect(ctx, TEAL, 8, 20, 46, 87);
  rect(ctx, '#0f5a53', 12, 25, 38, 34);
  rect(ctx, '#9fd3e0', 14, 27, 34, 30);
  rect(ctx, light, 19, 36, 24, 12);
  text(ctx, ROSE, 'SHUT', 31, 40, { small: true, align: 'center' });
  rect(ctx, HONEY, 20, 68, 22, 5);
  rect(ctx, dark, 22, 70, 18, 1);
  disc(ctx, HONEY, 47, 78, 2);
  // The window, with a spring street behind the visitors.
  rect(ctx, light, 206, 10, 108, 88);
  rect(ctx, '#a9dcea', 210, 14, 100, 80);
  rect(ctx, '#d6eef0', 210, 58, 100, 36);
  for (const [x, h, c] of [[212, 30, '#d98f79'], [234, 40, '#e7b866'], [262, 26, '#8fb7a4'], [286, 36, '#c98aa0']] as const) {
    rect(ctx, c, x, 82 - h, 22, h);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) rect(ctx, light, x + 4 + i * 9, 87 - h + j * 10, 5, 5);
  }
  rect(ctx, LEAFY, 210, 82, 100, 12);
  // Blossom drifts past.
  for (let i = 0; i < 9; i++) {
    const t = (time / 90 + i * 37) % 110;
    rect(ctx, '#f6b7c6', 210 + ((i * 29 + Math.floor(t / 3)) % 98), 14 + Math.min(78, t * 0.75), 2, 1);
  }
}

function frame(ctx: Ctx): void {
  rect(ctx, light, 258, 14, 3, 80);
  rect(ctx, light, 202, 96, 116, 5);
  // A pot plant on the sill.
  rect(ctx, ROSE, 206, 88, 10, 8);
  for (const [x, y] of [[205, 82], [210, 78], [215, 83], [208, 84], [213, 80]] as const) disc(ctx, LEAFY, x, y, 3);
}

/** Relay in 2020: a thin wide screen, rounder eyes, and at the end a little colour in its cheeks. */
export function screen(ctx: Ctx, x: number, y: number, talking: boolean, time: number, alive = false): void {
  rect(ctx, dark, x + 1, y, 74, 46);
  rect(ctx, dark, x, y + 1, 76, 44);
  rect(ctx, alive ? '#fff1dc' : '#e9e6fb', x + 3, y + 3, 70, 39);
  rect(ctx, dark, x + 33, y + 46, 10, 6);
  rect(ctx, mid, x + 22, y + 51, 32, 3);
  const blink = time % 4200 > 4080;
  for (const side of [-1, 1]) {
    const cx = x + 38 + side * 12;
    if (blink) rect(ctx, dark, cx - 3, y + 20, 7, 2);
    else {
      disc(ctx, dark, cx, y + 18, 3, 4);
      rect(ctx, light, cx, y + 15, 2, 2);
    }
    if (alive) rect(ctx, '#f7a7a0', cx + side * 4 - 2, y + 26, 5, 2);
  }
  const open = talking && Math.floor(time / 130) % 2 === 0;
  if (open) disc(ctx, dark, x + 38, y + 31, 4, 2.5);
  else {
    rect(ctx, dark, x + 33, y + 30, 11, 1);
    rect(ctx, dark, x + 32, y + 29, 1, 1);
    rect(ctx, dark, x + 44, y + 29, 1, 1);
  }
}

const TONES = { '0': dark, '1': '#7a4a35', '3': SKIN };
export function mayFace(ctx: Ctx, x: number, y: number, time: number, talking: boolean): void {
  sprite(ctx, MAY, TONES, x, y);
  if (time % 4600 > 4470) for (const ex of [6, 15]) rect(ctx, SKIN, x + ex, y + 9, 4, 2);
  if (talking && Math.floor(time / 120) % 2 === 0) rect(ctx, dark, x + 9, y + 16, 6, 2);
}

/** A folded slip of paper with a scribble on it. */
function slip(ctx: Ctx, x: number, y: number, kind: number): void {
  rect(ctx, metal, x, y + 1, 11, 7);
  rect(ctx, light, x, y, 11, 7);
  rect(ctx, [mid, ROSE, SKY][kind % 3]!, x + 2, y + 2, 6 - (kind % 2) * 2, 1);
  rect(ctx, mid, x + 2, y + 4, 4 + (kind % 3), 1);
}

const STAGE: Record<string, number> = { open: 0, seen: 1, cut: 2, counted: 3, trained: 4, shared: 5, answered: 6, install: 6 };
const TAGS = ['EXAMPLES', 'PIECES', 'ODDS', 'A MODEL', 'WORKERS', 'WINDOW'] as const;

export function drawShop(ctx: Ctx, time: number, state: SceneState): void {
  const { beat, since, speaker, talking, waiting } = state;
  room(ctx, time);
  const stage = STAGE[beat] ?? 0;
  const alive = beat === 'install' && !waiting;
  const filling = alive ? Math.min(1, since / 2200) : 0;
  person(ctx, 'penn', 236, 24, time, speaker === 'penn' && talking);
  // May, beside him, in a green coat.
  const bob = Math.sin(time / 1000) > 0.3 ? 1 : 0;
  rect(ctx, dark, 270, 58 + bob, 34, 38);
  rect(ctx, LEAFY, 271, 59 + bob, 32, 38);
  rect(ctx, light, 282, 59 + bob, 10, 3);
  mayFace(ctx, 275, 36 + bob, time, speaker === 'may' && talking);
  frame(ctx);
  text(ctx, dark, '2020', 130, 6, { align: 'center' });
  // What has been learned, pinned up in two rows.
  TAGS.slice(0, stage).forEach((name, i) => {
    const x = 64 + (i % 3) * 46;
    const y = 18 + Math.floor(i / 3) * 14;
    rect(ctx, [ROSE, SKY, TEAL][i % 3]!, x, y, 43, 11);
    rect(ctx, HONEY, x + 20, y - 1, 3, 2);
    text(ctx, light, name, x + 22, y + 3, { small: true, align: 'center' });
  });
  // The post on the mat: a heap at first, read by the end.
  rect(ctx, mid, 4, 107, 58, 5);
  const heap = Math.round((beat === 'open' ? 10 + Math.min(14, since / 160) : Math.max(4, 22 - stage * 3)) * (1 - filling));
  for (let i = 0; i < heap; i++) slip(ctx, 6 + ((i * 17) % 44), 101 - Math.floor(i / 5) * 4 + (i % 2), i);
  if (beat === 'open') {
    const t = (since % 900) / 900;
    if (since > 200) slip(ctx, 25 + t * 6, 70 + t * 28, 1);
  }
  // Desk.
  rect(ctx, dark, 66, DESK, 188, 2);
  rect(ctx, WOOD, 66, DESK + 2, 188, 8);
  rect(ctx, '#a86d42', 66, DESK + 10, 188, 2);
  for (const x of [76, 236]) rect(ctx, '#a86d42', x, DESK + 12, 7, HEIGHT);
  screen(ctx, 112, DESK - 54, speaker === 'relay' && talking, time, alive && filling >= 1);
  // A mug, a lamp and one slip being read.
  rect(ctx, ROSE, 84, DESK - 9, 9, 9);
  rect(ctx, ROSE, 93, DESK - 7, 3, 4);
  if (Math.floor(time / 500) % 2) rect(ctx, light, 87, DESK - 13, 1, 2);
  slip(ctx, 204, DESK - 7, stage);
  slip(ctx, 216, DESK - 8, stage + 1);
  if (alive && filling < 1) {
    // Letters stream from the post into Relay.
    for (let i = 0; i < 26; i++) {
      const t = (since / 900 + i / 26) % 1;
      text(ctx, [ROSE, SKY, TEAL, dark][i % 4]!, 'THENXTWORDSAIPLOV'[i % 17]!, 40 + t * 106, 98 - Math.sin(t * Math.PI) * (30 + (i % 5) * 7) + t * 6);
    }
  }
  if (alive && filling >= 1) {
    box(ctx, dark, light, 66, 48, 40, 18);
    line(ctx, dark, 106, 60, 112, 66);
    for (let i = 0; i < 3; i++) disc(ctx, mid, 78 + i * 8, 57 - (Math.floor(time / 200) % 3 === i ? 2 : 0), 2);
  }
}

const portrait =
  (back: string, draw: (ctx: Ctx, time: number, talking: boolean) => void): Actor['portrait'] =>
  (ctx, time, talking) => {
    rect(ctx, back, 0, 0, 40, 40);
    draw(ctx, time, talking);
  };

export const CAST: Record<string, Actor> = {
  relay: {
    name: 'Relay',
    portrait: portrait('#d9d3f5', (ctx, time, talking) => {
      rect(ctx, dark, 2, 7, 36, 25);
      rect(ctx, '#fff1dc', 4, 9, 32, 21);
      const blink = time % 4200 > 4080;
      for (const side of [-1, 1]) {
        if (blink) rect(ctx, dark, 20 + side * 7 - 2, 17, 5, 1);
        else {
          disc(ctx, dark, 20 + side * 7, 17, 2, 3);
          rect(ctx, light, 20 + side * 7, 15, 1, 1);
        }
      }
      rect(ctx, dark, 16, 24, 8, talking && Math.floor(time / 130) % 2 === 0 ? 3 : 1);
      rect(ctx, dark, 17, 32, 6, 4);
      rect(ctx, mid, 11, 35, 18, 2);
    }),
  },
  penn: {
    name: 'Mr. Penn',
    portrait: portrait('#a9dcea', (ctx, t, talking) => {
      body(ctx, 'penn', 20, 33);
      face(ctx, 'penn', 7, 7, t, talking);
    }),
  },
  may: {
    name: 'May Penn',
    portrait: portrait('#a9dcea', (ctx, t, talking) => {
      rect(ctx, LEAFY, 5, 29, 30, 11);
      rect(ctx, light, 15, 29, 10, 3);
      mayFace(ctx, 8, 9, t, talking);
    }),
  },
  ida: CAST_1993.ida!,
};
