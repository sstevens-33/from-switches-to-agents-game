// What chapter 7's puzzles share: paper slips, tiles in this era's colours, and the things on the bench.
import { box, disc, line, rect, text, type Ctx } from '../../engine/pixel';
import type { ActivityContext } from '../../engine/types';
import type { Ink } from '../../sim/digits';
import { SIDE } from '../../sim/digits';
import { unpack, type Net } from '../../sim/letters';
import { READY_NET } from '../../sim/readyNet';
import { benchItem, saved } from '../ch4/common';
import { HONEY, ROSE, TEAL, THEME } from './shop';

export { keysFor, note, panelOf, small, sound, spot } from '../ch6/common';

export const theme = THEME;
export const { dark, mid, metal, light } = theme;
export const item = (name: string, about: string, draw: (ctx: Ctx) => void) => benchItem(theme, name, about, draw);

/** Tells the engine about changes, but not while the step is still being built. */
export function notifier(context: ActivityContext): () => void {
  let ready = false;
  queueMicrotask(() => (ready = true));
  return () => void (ready && context.changed());
}

/** A flat pressable tile. Chosen ones turn to paper with a honey edge, so shape and shade both change. */
export function tile(ctx: Ctx, x: number, y: number, w: number, h: number, words: string, on = false, under = ''): void {
  rect(ctx, on ? light : mid, x, y, w, h);
  rect(ctx, on ? HONEY : metal, x, y + h - (on ? 2 : 1), w, on ? 2 : 1);
  const ink = on ? dark : light;
  const top = y + Math.floor((h - (under ? 12 : 5)) / 2);
  text(ctx, ink, words, x + w / 2, top, { small: true, align: 'center' });
  if (under) text(ctx, ink, under, x + w / 2, top + 7, { small: true, align: 'center' });
}

/** A heading in small letters. */
export const label = (ctx: Ctx, words: string, x: number, y: number, align: 'left' | 'center' | 'right' = 'left', ink = metal) =>
  text(ctx, ink, words, x, y, { small: true, align });

/** A tick or a cross, so right and wrong never rest on colour alone. */
export function mark(ctx: Ctx, x: number, y: number, good: boolean): void {
  rect(ctx, good ? TEAL : ROSE, x, y, 9, 9);
  if (good) {
    line(ctx, light, x + 2, y + 4, x + 3, y + 6);
    line(ctx, light, x + 4, y + 5, x + 7, y + 2);
  } else {
    line(ctx, light, x + 2, y + 2, x + 6, y + 6);
    line(ctx, light, x + 6, y + 2, x + 2, y + 6);
  }
}

/** Handwriting on paper. */
export function paper(ctx: Ctx, ink: Ink, x: number, y: number, size: number): void {
  rect(ctx, light, x, y, SIDE * size, SIDE * size);
  ink.forEach((v, i) => {
    if (v) rect(ctx, v === 1 ? dark : '#8d86ad', x + (i % SIDE) * size, y + Math.floor(i / SIDE) * size, size, size);
  });
}

/** Many slips in rows. Wrong ones get a red frame and a corner cut away; right ones a green underline. */
export function slips(ctx: Ctx, inks: readonly Ink[], right: readonly boolean[], x: number, y: number, across: number, step = 13): void {
  inks.forEach((ink, i) => {
    const left = x + (i % across) * step;
    const top = y + Math.floor(i / across) * 14;
    if (right[i] === false) rect(ctx, ROSE, left - 1, top - 1, 12, 12);
    paper(ctx, ink, left, top, 1);
    if (right[i] === false) for (let k = 0; k < 4; k++) rect(ctx, ROSE, left + k, top, 4 - k, 1 + k);
    if (right[i]) rect(ctx, '#3fc0a8', left, top + 10, 10, 1);
  });
}

/** The player's own network, or the shop's. */
export function myNet(context: ActivityContext): { net: Net; own: boolean } {
  const mine = unpack(saved(context.store.data.creations['7.train']).net);
  return mine ? { net: mine, own: true } : { net: unpack(READY_NET)!, own: false };
}

export const SLIP_ITEM = item('Slip', 'A digit somebody wrote by hand, seen by the machine as 100 squares with more or less ink.', (ctx) => {
  rect(ctx, light, 18, 6, 24, 24);
  text(ctx, dark, '3', 27, 11, { scale: 2 });
});
export const NEURON_ITEM = item('Artificial neuron', 'Multiplies the ink in each square by that square’s weight, then adds it all up. Above zero, it says yes.', (ctx) => {
  for (let i = 0; i < 4; i++) line(ctx, i % 2 ? ROSE : HONEY, 10, 6 + i * 8, 34, 18);
  disc(ctx, light, 38, 18, 8);
  text(ctx, dark, '+', 36, 15);
});
export const WEIGHT_ITEM = item('Weight', 'How much one square counts. Solid squares count for a 3, hollow ones against, and bigger means more.', (ctx) => {
  rect(ctx, HONEY, 10, 10, 16, 16);
  box(ctx, ROSE, dark, 34, 10, 16, 16);
});
export const STACK_ITEM = item('Stack', 'Twelve slips that somebody has already sorted into threes, or not threes.', (ctx) => {
  for (let i = 0; i < 4; i++) box(ctx, mid, light, 14 + i * 3, 6 + i * 4, 22, 14);
});
export const PIECE_ITEM = item('Piece', 'A bit of text the machine handles as one unit: a letter, part of a word, or a whole word.', (ctx) => {
  box(ctx, light, mid, 4, 11, 22, 14);
  box(ctx, light, mid, 30, 11, 26, 14);
  text(ctx, light, 'TH', 10, 14);
  text(ctx, light, 'ERE', 35, 14);
});
export const CHIP_ITEM = item('Betting chip', 'One tenth of your certainty. You have ten for every guess.', (ctx) => {
  for (let i = 0; i < 4; i++) disc(ctx, i % 2 ? light : HONEY, 30, 26 - i * 5, 10, 3);
});
export const MODEL_ITEM = item('The network', 'Reads ten letters and gives every next letter a chance. It has 7,228 settings, all found by training.', (ctx) => {
  for (let i = 0; i < 4; i++) {
    disc(ctx, light, 10, 6 + i * 8, 2);
    disc(ctx, HONEY, 30, 6 + i * 8, 2);
    line(ctx, mid, 13, 6 + i * 8, 27, 6 + ((i + 1) % 4) * 8);
    line(ctx, mid, 33, 6 + i * 8, 47, 18);
  }
  disc(ctx, light, 50, 18, 3);
});
export const BOOK_ITEM = item('Order book', 'What customers really asked for. It is a table with an index, as in 2014.', (ctx) => {
  box(ctx, light, mid, 12, 5, 36, 26);
  rect(ctx, light, 29, 5, 2, 26);
});
