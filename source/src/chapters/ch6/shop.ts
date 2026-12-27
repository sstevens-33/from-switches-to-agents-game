// The Switchyard in 2014: flat, bright walls, a laptop on a pale desk, and a shelf of many small
// Relays that fills as the shop grows.
import { HEIGHT, WIDTH, box, disc, line, rect, text, type Ctx } from '../../engine/pixel';
import type { Actor, SceneState } from '../../engine/types';
import { CAST as CAST_1993 } from '../ch5/shop';
import { people } from '../people';

/** Deep navy, sea blue, sky and white. */
export const THEME = { dark: '#13263f', mid: '#2e5b85', metal: '#b9d9ee', light: '#ffffff' };
const { dark, mid, metal, light } = THEME;
/** A flat design has a few loud colours. */
export const CORAL = '#c2412d';
export const SUN = '#ffc857';
export const LEAF = '#1f7a50';
export const GRAPE = '#6c4fb8';

const { person, face, body } = people(THEME);
export const DESK = 128;

function walls(ctx: Ctx): void {
  rect(ctx, '#dff0f7', 0, 0, WIDTH, HEIGHT);
  rect(ctx, metal, 0, 100, WIDTH, 50);
  rect(ctx, '#f0b67f', 0, 150, WIDTH, 30);
  for (let x = 0; x < WIDTH; x += 40) rect(ctx, '#e2a46a', x, 150, 1, 30);
  // A big flat window with a cloud and the queue outside.
  rect(ctx, light, 8, 12, 82, 58);
  rect(ctx, '#7fc4ea', 11, 15, 76, 52);
  disc(ctx, light, 30, 30, 12, 6);
  disc(ctx, light, 41, 28, 9, 7);
  disc(ctx, SUN, 72, 28, 6);
  rect(ctx, light, 47, 15, 3, 52);
}

/** Someone waiting outside the window. */
function queuer(ctx: Ctx, x: number, shirt: string, time: number): void {
  const bob = Math.sin(time / 260 + x) > 0 ? 1 : 0;
  disc(ctx, '#e8b48f', x, 52 + bob, 3);
  rect(ctx, shirt, x - 4, 56 + bob, 8, 11 - bob);
}

/** One small Relay: a flat tile with a face. */
export function mini(ctx: Ctx, x: number, y: number, time: number, awake = true, colour = mid): void {
  rect(ctx, colour, x, y, 16, 14);
  rect(ctx, light, x + 2, y + 2, 12, 10);
  const blink = (time + x * 97 + y * 31) % 3900 > 3760;
  if (!awake) rect(ctx, colour, x + 4, y + 7, 8, 1);
  else {
    for (const side of [4, 10]) rect(ctx, dark, x + side, y + (blink ? 6 : 4), 2, blink ? 1 : 3);
    rect(ctx, dark, x + 6, y + 9, 4, 1);
  }
}

export function laptop(ctx: Ctx, x: number, y: number, talking: boolean, time: number, words = ''): void {
  rect(ctx, dark, x, y, 56, 38);
  rect(ctx, light, x + 3, y + 3, 50, 32);
  rect(ctx, GRAPE, x + 3, y + 3, 50, 5);
  if (words) text(ctx, dark, words, x + 28, y + 18, { small: true, align: 'center' });
  else {
    const blink = time % 4200 > 4080;
    for (const side of [-1, 1]) rect(ctx, dark, x + 28 + side * 8 - 2, y + (blink ? 19 : 15), 4, blink ? 2 : 7);
    rect(ctx, dark, x + 23, y + 27, 11, talking && Math.floor(time / 130) % 2 === 0 ? 4 : 2);
  }
  rect(ctx, mid, x - 6, y + 38, 68, 4);
}

const STAGE: Record<string, number> = { open: 0, tidy: 1, shut: 2, served: 3, pocket: 4, roles: 5, lent: 6, install: 6 };

export function drawShop(ctx: Ctx, time: number, state: SceneState): void {
  const { beat, since, speaker, talking, waiting } = state;
  walls(ctx);
  const stage = STAGE[beat] ?? 0;
  const opening = beat === 'install' && !waiting ? Math.min(1, since / 1800) : 0;
  text(ctx, dark, '2014', 160, 8, { align: 'center' });
  // The crowd outside grows, then is let in.
  const crowd = beat === 'open' ? 7 : beat === 'install' ? Math.round(7 * (1 - opening)) : 2;
  for (let i = 0; i < crowd; i++) queuer(ctx, 18 + i * 10, [CORAL, LEAF, GRAPE, mid][i % 4]!, time);
  // The shelf of small Relays.
  rect(ctx, mid, 98, 74, 118, 3);
  const running = opening > 0 ? 6 : Math.min(3, Math.max(0, stage - 2));
  for (let i = 0; i < Math.round(running * (opening > 0 ? opening : 1)); i++) {
    mini(ctx, 101 + i * 19, 60, time, true, [mid, GRAPE, LEAF][i % 3]!);
  }
  if (stage >= 5) {
    // Each has only its own small key.
    for (let i = 0; i < running; i++) {
      rect(ctx, SUN, 107 + i * 19, 80, 3, 3);
      rect(ctx, SUN, 108 + i * 19, 83, 1, 4);
    }
  }
  // What has been built, as flat tags.
  const tags = [['TABLES', 1], ['SAFE', 2], ['COPIES', 3], ['API', 4], ['ROLES', 5], ['KEYS', 6]] as const;
  tags.filter(([, at]) => stage >= at).forEach(([name], i) => {
    rect(ctx, [CORAL, LEAF, GRAPE, mid, dark, CORAL][i]!, 98 + i * 30, 24, 28, 11);
    text(ctx, light, name, 112 + i * 30, 27, { small: true, align: 'center' });
  });
  const arrive = beat === 'open' ? Math.max(0, 1 - since / 900) : 0;
  person(ctx, 'penn', 268 + Math.round(arrive ** 2 * 80), 56, time, speaker === 'penn' && talking);
  rect(ctx, dark, 0, DESK, WIDTH, 2);
  rect(ctx, light, 0, DESK + 2, WIDTH, 8);
  for (const x of [24, 290]) rect(ctx, mid, x, DESK + 10, 6, HEIGHT);
  const words = beat === 'open' && since < 1400 ? 'DOWN' : '';
  laptop(ctx, 128, DESK - 40, speaker === 'relay' && talking, time, words);
  // A telephone on the desk, once the shop is in pockets.
  if (stage >= 3) {
    rect(ctx, dark, 196, DESK - 22, 14, 22);
    rect(ctx, stage >= 4 ? LEAF : mid, 198, DESK - 19, 10, 15);
  }
  // May, on the laptop's chat.
  box(ctx, dark, light, 30, DESK - 46, 52, 46);
  rect(ctx, CORAL, 31, DESK - 45, 50, 8);
  text(ctx, light, 'MAY, OVERBY', 34, DESK - 43, { small: true });
  disc(ctx, '#e8b48f', 56, DESK - 24, 8);
  rect(ctx, dark, 47, DESK - 34, 18, 6);
  rect(ctx, dark, 46, DESK - 30, 4, 14);
  rect(ctx, dark, 62, DESK - 30, 4, 14);
  for (const ex of [53, 59]) rect(ctx, dark, ex, DESK - 25, 2, time % 4600 > 4470 ? 1 : 2);
  rect(ctx, dark, 54, DESK - 20, 5, speaker === 'may' && talking && Math.floor(time / 120) % 2 === 0 ? 3 : 1);
  rect(ctx, LEAF, 44, DESK - 14, 24, 13);
  if (opening > 0) {
    for (let i = 0; i < 6; i++) {
      const t = (since / 700 + i / 6) % 1;
      rect(ctx, [CORAL, SUN, LEAF][i % 3]!, 90 + t * 140, 92 - Math.sin(t * Math.PI) * 30, 4, 4);
    }
    line(ctx, mid, 90, 96, 230, 96);
  }
}

const portrait =
  (draw: (ctx: Ctx, time: number, talking: boolean) => void): Actor['portrait'] =>
  (ctx, time, talking) => {
    rect(ctx, mid, 0, 0, 40, 40);
    disc(ctx, metal, 20, 18, 16);
    draw(ctx, time, talking);
  };

export const CAST: Record<string, Actor> = {
  relay: {
    name: 'Relay',
    portrait: portrait((ctx, time, talking) => {
      rect(ctx, dark, 4, 5, 32, 28);
      rect(ctx, light, 6, 7, 28, 24);
      rect(ctx, GRAPE, 6, 7, 28, 4);
      for (const side of [-1, 1]) rect(ctx, dark, 20 + side * 6 - 1, 16, 3, 6);
      rect(ctx, dark, 16, 25, 8, talking && Math.floor(time / 130) % 2 === 0 ? 3 : 1);
      rect(ctx, dark, 8, 34, 24, 3);
    }),
  },
  penn: {
    name: 'Mr. Penn',
    portrait: portrait((ctx, t, talking) => {
      body(ctx, 'penn', 20, 33);
      face(ctx, 'penn', 7, 7, t, talking);
    }),
  },
  may: CAST_1993.may!,
  ida: CAST_1993.ida!,
};
