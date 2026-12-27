// What chapter 6's puzzles share: flat tiles, the buttons laid over them, and the things on the bench.
import { audio } from '../../engine/audio';
import { el } from '../../engine/dom';
import { box, disc, line, rect, text, type Ctx } from '../../engine/pixel';
import type { Hot } from '../ch3/desk';
import { benchItem } from '../ch4/common';
import { CORAL, LEAF, SUN, THEME } from './shop';

export const theme = THEME;
export const { dark, mid, metal, light } = theme;

export const item = (name: string, about: string, draw: (ctx: Ctx) => void) => benchItem(theme, name, about, draw);

/** A flat pressable tile, lit when chosen. A second line sits under the first. */
export function tile(ctx: Ctx, x: number, y: number, w: number, h: number, words: string, on = false, under = ''): void {
  rect(ctx, on ? light : mid, x, y, w, h);
  if (!on) rect(ctx, metal, x, y + h - 1, w, 1);
  const ink = on ? dark : light;
  const top = y + Math.floor((h - (under ? 12 : 5)) / 2);
  text(ctx, ink, words, x + w / 2, top, { small: true, align: 'center' });
  if (under) text(ctx, ink, under, x + w / 2, top + 7, { small: true, align: 'center' });
}

export const spot = (id: string, label: string, x: number, y: number, w: number, h: number, run: () => void, pressed?: boolean): Hot => ({
  id,
  label,
  x,
  y,
  w,
  h,
  run,
  ...(pressed === undefined ? {} : { pressed }),
});

export const note = () => el('p', { className: 'now', attrs: { role: 'status' } });
export const small = (words: string) => el('p', { className: 'small', textContent: words });
export const panelOf = (...children: (Node | null)[]) => el('div', { className: 'stacked' }, ...children.filter((c): c is Node => c !== null));
export const keysFor = (test: string) => `Keys: Tab or arrows to a button on the picture, Space to press, T ${test}, H hint, W what is this.`;

export const sound = {
  pick: () => audio.play('pick'),
  tick: () => audio.play('tick'),
  cut: () => audio.play('cut'),
  print: () => audio.play('print'),
};

/** A tick or a cross, so right and wrong never rest on colour alone. */
export function mark(ctx: Ctx, x: number, y: number, good: boolean): void {
  rect(ctx, good ? LEAF : CORAL, x, y, 9, 9);
  if (good) {
    line(ctx, light, x + 2, y + 4, x + 3, y + 6);
    line(ctx, light, x + 4, y + 5, x + 7, y + 2);
  } else {
    line(ctx, light, x + 2, y + 2, x + 6, y + 6);
    line(ctx, light, x + 6, y + 2, x + 2, y + 6);
  }
}

/** A person seen from the front, very small. */
export function walker(ctx: Ctx, x: number, y: number, shirt = SUN): void {
  disc(ctx, light, x + 2, y + 1, 2);
  rect(ctx, shirt, x, y + 4, 5, 5);
}

/** A database, drawn as a drum. */
export function drum(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  rect(ctx, mid, x, y + 3, w, h - 6);
  disc(ctx, metal, x + w / 2, y + 3, w / 2 - 0.5, 3);
  disc(ctx, mid, x + w / 2, y + h - 4, w / 2 - 0.5, 3);
}

export const TABLE_ITEM = item('Table', 'Rows of facts under named columns. One row can point to a row in another table by its number.', (ctx) => {
  box(ctx, light, dark, 8, 6, 44, 24);
  rect(ctx, light, 8, 12, 44, 1);
  rect(ctx, light, 24, 6, 1, 24);
  rect(ctx, light, 38, 6, 1, 24);
});
export const DATABASE_ITEM = item('Database', 'A program that keeps tables safe and answers commands about them.', (ctx) => drum(ctx, 16, 4, 28, 28));
export const COMMAND_ITEM = item('Command', 'A line in the database’s own language. It is read into a tree, as your translator did.', (ctx) => {
  box(ctx, light, mid, 4, 10, 52, 16);
  text(ctx, light, 'FIND ...', 30, 16, { small: true, align: 'center' });
});
export const BOX_ITEM = item('Box', 'A packed copy of the app, ready to start on any machine.', (ctx) => {
  box(ctx, light, mid, 16, 8, 28, 22);
  rect(ctx, light, 16, 14, 28, 1);
  rect(ctx, light, 29, 8, 2, 6);
});
export const MACHINE_ITEM = item('Rented machine', 'A computer in somebody else’s building, paid for by the hour.', (ctx) => {
  box(ctx, light, mid, 18, 3, 24, 30);
  for (let i = 0; i < 4; i++) rect(ctx, light, 22, 8 + i * 6, 16, 2);
});
export const DOOR_ITEM = item('Front door', 'Takes each arriving order and passes it to one of the boxes.', (ctx) => {
  box(ctx, light, mid, 8, 8, 14, 22);
  line(ctx, light, 22, 19, 50, 8);
  line(ctx, light, 22, 19, 50, 19);
  line(ctx, light, 22, 19, 50, 30);
});
export const PHONE_ITEM = item('Phone app', 'A program on a customer’s telephone. Its signal comes and goes.', (ctx) => {
  box(ctx, light, dark, 21, 2, 18, 32);
  rect(ctx, mid, 23, 7, 14, 21);
});
export const KEY_ITEM = item('Key', 'A long secret that a program shows to prove it was let in.', (ctx) => {
  disc(ctx, light, 16, 18, 8);
  disc(ctx, dark, 16, 18, 3);
  rect(ctx, light, 22, 16, 30, 4);
  rect(ctx, light, 42, 20, 3, 6);
  rect(ctx, light, 49, 20, 3, 8);
});
