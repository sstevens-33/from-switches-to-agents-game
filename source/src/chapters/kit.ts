// What chapters 8 and 9 share: flat tiles in an era's colours, and a step built from choices.
import type { Theme } from '../board/parts';
import { box, line, rect, text, textWidth, type Ctx } from '../engine/pixel';
import type { Activity, ActivityContext, BenchItem, Outcome } from '../engine/types';
import { desk, type Hot, type Region } from './ch3/desk';
import { benchItem, pause, saved } from './ch4/common';
import { keysFor, note, panelOf, small, sound, spot } from './ch6/common';

export { fail, oneOf, pause, saved, win } from './ch4/common';
export { small, sound, spot } from './ch6/common';

type Side = 'left' | 'center' | 'right';

export function kit(theme: Theme, { good, bad, accent }: { good: string; bad: string; accent: string }) {
  const { dark, mid, metal, light } = theme;

  /** Small letters. */
  const label = (ctx: Ctx, words: string, x: number, y: number, align: Side = 'left', ink = metal) => text(ctx, ink, words, x, y, { small: true, align });

  return {
    label,
    item: (name: string, about: string, draw: (ctx: Ctx) => void) => benchItem(theme, name, about, draw),
    /** A flat pressable tile. Chosen ones turn to paper with a bright edge, so shape and shade both change. */
    tile(ctx: Ctx, x: number, y: number, w: number, h: number, words: string, on = false, under = ''): void {
      rect(ctx, on ? light : mid, x, y, w, h);
      rect(ctx, on ? accent : metal, x, y + h - (on ? 2 : 1), w, on ? 2 : 1);
      const ink = on ? dark : light;
      const top = y + Math.floor((h - (under ? 12 : 5)) / 2);
      label(ctx, words, x + w / 2, top, 'center', ink);
      if (under) label(ctx, under, x + w / 2, top + 7, 'center', ink);
    },
    /** A tick or a cross, so right and wrong never rest on colour alone. */
    mark(ctx: Ctx, x: number, y: number, right: boolean): void {
      rect(ctx, right ? good : bad, x, y, 9, 9);
      if (right) {
        line(ctx, light, x + 2, y + 4, x + 3, y + 6);
        line(ctx, light, x + 4, y + 5, x + 7, y + 2);
      } else {
        line(ctx, light, x + 2, y + 2, x + 6, y + 6);
        line(ctx, light, x + 6, y + 2, x + 2, y + 6);
      }
    },
    /** A bar with a limit marked on it, and its number at the end. */
    meter(ctx: Ctx, x: number, y: number, w: number, value: number, limit: number, most: number, over: boolean): void {
      rect(ctx, mid, x, y, w, 7);
      rect(ctx, over ? bad : good, x, y, Math.min(w, Math.round((value / most) * w)), 7);
      rect(ctx, light, x + Math.round((limit / most) * w), y - 2, 1, 11);
    },
    /** A line of small type with a filled box behind it. */
    strip(ctx: Ctx, fill: string, ink: string, words: string, x: number, y: number, w = textWidth(words, { small: true }) + 6): void {
      rect(ctx, fill, x, y, w, 9);
      label(ctx, words, x + 3, y + 2, 'left', ink);
    },
    /** Paper with a dark edge. */
    sheet: (ctx: Ctx, x: number, y: number, w: number, h: number) => box(ctx, metal, dark, x, y, w, h),
  };
}

/** What a test run is showing right now. Gone as soon as the player changes something. */
export interface Showing<R> {
  result: R | null;
  /** How much of it to show. */
  upTo: number;
}

export interface Choices<S extends object, R> {
  theme: Theme;
  regions?: Record<string, Region>;
  /** Makes a clean state. */
  start(): S;
  /** Takes what is usable from an old save. Trust nothing in it. */
  restore(stored: Record<string, unknown>, fresh: S): S;
  paint(ctx: Ctx, time: number, state: S, shown: Showing<R>): void;
  spots(state: S, set: (next: Partial<S>) => void, refuse: (why: string) => void): Hot[];
  /** Read aloud and shown in the panel. */
  status(state: S): string;
  /** From 0 to 1. */
  score(state: S): number;
  test(state: S, show: (result: R, upTo?: number) => void): Promise<Outcome>;
  /** The states Relay goes through when finishing it, ending with an answer. */
  answer: readonly Partial<S>[];
  about: string;
  bench: readonly BenchItem[];
  /** What the T key does, such as 'run the job'. */
  does: string;
  keep?(state: S): unknown;
}

/** A step where the player sets a few things on the picture and then runs it. */
export function choices<S extends object, R = true>(context: ActivityContext, c: Choices<S, R>): Activity {
  let state = c.restore(saved(context.saved), c.start());
  let shown: Showing<R> = { result: null, upTo: 0 };
  let ready = false;
  queueMicrotask(() => (ready = true));
  const status = note();
  const view = desk(c.theme, c.regions ?? {}, (ctx, time) => c.paint(ctx, time, state, shown));

  const redraw = () => {
    shown = { result: null, upTo: 0 };
    status.textContent = c.status(state);
    view.hot(c.spots(state, set, (why) => (status.textContent = why)));
    // Not while the step is still being built.
    if (ready) context.changed();
  };
  const set = (next: Partial<S>) => {
    state = { ...state, ...next };
    sound.pick();
    redraw();
  };
  redraw();

  return {
    el: view.el,
    panel: panelOf(small(c.about), status),
    score: () => c.score(state),
    test: () => c.test(state, (result, upTo = Infinity) => (shown = { result, upTo })),
    async solve() {
      state = c.start();
      redraw();
      for (const next of c.answer) {
        await pause(420);
        set(next);
      }
      await pause(420);
    },
    clear() {
      state = c.start();
      redraw();
    },
    spotlight: view.spotlight,
    bench: c.bench,
    keys: keysFor(c.does),
    save: () => (c.keep ? c.keep(state) : state),
  };
}

/** The entries of a saved list that are allowed. */
export const listOf = (allowed: readonly string[], value: unknown): string[] => (Array.isArray(value) ? allowed.filter((a) => value.includes(a)) : []);
export const toggled = (list: readonly string[], id: string): string[] => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
export const whole = (value: unknown, least: number, most: number, otherwise: number): number =>
  typeof value === 'number' && Number.isInteger(value) && value >= least && value <= most ? value : otherwise;
/** Minus and plus buttons for a number. */
export const stepper = (id: string, name: string, x: number, y: number, gap: number, down: () => void, up: () => void): Hot[] => [
  spot(`${id}-less`, `Less: ${name}`, x, y, 16, 18, down),
  spot(`${id}-more`, `More: ${name}`, x + gap, y, 16, 18, up),
];

/** Turns painted capitals into ordinary writing: names keep their capital, and so does the first letter. */
export const plain = (words: string): string =>
  words
    .toLowerCase()
    .replace(/\b(mrs|mr|finch|finches|penn|may|noor|relay|tom|lark|wren|harbour|monday|tuesday|wednesday|thursday|friday|saturday|sunday|june)\b/g, (w) => w[0]!.toUpperCase() + w.slice(1))
    .replace(/^./, (c) => c.toUpperCase());
