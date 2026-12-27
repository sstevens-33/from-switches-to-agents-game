// Small things shared by chapter 4's puzzles and the 1984 interlude.
import type { Theme } from '../../board/parts';
import { audio } from '../../engine/audio';
import { el, reducedMotion, wait } from '../../engine/dom';
import { box, text, textWidth, type Ctx } from '../../engine/pixel';
import type { BenchItem, Outcome } from '../../engine/types';
import { benchPicture } from '../ch3/desk';

export const pause = (ms: number) => wait(reducedMotion() ? 0 : ms);
export const fail = (message: string): Outcome => (audio.play('fail'), { solved: false, message });
export const win: Outcome = { solved: true, message: '' };

/** A labelled list to choose from, with a blank at the top. */
export function chooser(
  label: string,
  options: readonly (readonly [string, string])[],
  value: string | null,
  chosen: (value: string | null) => void,
  blank = true,
): HTMLSelectElement {
  const select = el(
    'select',
    { attrs: { 'aria-label': label } },
    ...(blank ? [el('option', { value: '', textContent: '…' })] : []),
    ...options.map(([v, words]) => el('option', { value: v, textContent: words })),
  );
  select.value = value ?? '';
  select.onchange = () => chosen(select.value || null);
  return select;
}

/** A label above its list. */
/** `wide` puts the words above the control, for options too long to sit beside them. */
export const field = (words: string, control: HTMLElement, wide = false) =>
  el('label', { className: wide ? 'field wide' : 'field' }, el('span', { textContent: words }), control);

/** A thing on the bench, for "What's this?". Its picture is painted only when the list is opened. */
export const benchItem = (theme: Theme, name: string, about: string, draw: (ctx: Ctx) => void): BenchItem => ({
  name,
  about,
  get picture() {
    return benchPicture(theme, draw);
  },
});

/** Reads a choice out of a save, keeping it only if it is one of the allowed ones. */
export const oneOf = <T>(allowed: readonly T[], value: unknown, otherwise: T): T => (allowed.includes(value as T) ? (value as T) : otherwise);

export const saved = (value: unknown): Record<string, unknown> => (value && typeof value === 'object' ? (value as Record<string, unknown>) : {});

/** A small label in a box, centred. */
export function tag(ctx: Ctx, edge: string, fill: string, ink: string, words: string, cx: number, y: number, small = true): void {
  const wide = textWidth(words, { small }) + 6;
  box(ctx, edge, fill, cx - wide / 2, y, wide, small ? 9 : 11);
  text(ctx, ink, words, cx, y + 2, { small, align: 'center' });
}
