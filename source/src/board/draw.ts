// Types and small drawings shared by every part on a board.
import { box, disc, line, rect, text, type Ctx } from '../engine/pixel';
import type { Part } from '../sim/circuit';
import type { Facing } from './router';

/** Four tones, dark to light. Each era brings its own set. */
export interface Theme {
  dark: string;
  mid: string;
  metal: string;
  light: string;
}

export interface PlacedPart extends Part {
  /** Top left corner, in canvas pixels. Must be a multiple of 4, so that pins sit on the wiring grid. */
  x: number;
  y: number;
  /** Painted on the board, capitals only: 'A'. */
  label?: string;
  /** Said aloud by screen readers and used in messages: 'Relay A'. */
  name: string;
  /** Battery posts can point their screw any way. */
  face?: Facing;
  /** Stacks of number cards: what is written on them, top card first. */
  cards?: readonly number[];
}

export interface PinShape {
  at: readonly [number, number, Facing];
  /** For screen readers: 'arm'. */
  name: string;
  /** Painted beside the pin. */
  mark?: string;
}

export interface Shape {
  w: number;
  h: number;
  pins: Record<string, PinShape>;
  /** Its name is already painted on it, so a frame is enough to introduce it. */
  titled?: boolean;
  /** 'value' is the number the part holds or shows, on boards where wires carry numbers. */
  draw(ctx: Ctx, theme: Theme, part: PlacedPart, on: boolean, time: number, value?: number): void;
}

export const pin = (x: number, y: number, facing: Facing, name: string, mark?: string): PinShape => ({
  at: [x, y, facing],
  name,
  mark,
});

export const label = (ctx: Ctx, t: Theme, p: PlacedPart, dx: number, dy: number): void => {
  if (p.label) text(ctx, t.light, p.label, p.x + dx, p.y + dy, { align: 'center' });
};

/** Rays make a lit lamp readable without colour. */
export function bulb(ctx: Ctx, t: Theme, cx: number, cy: number, r: number, on: boolean): void {
  if (on) {
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [-0.75, -0.75], [0.75, -0.75]] as const) {
      const from = r + 2;
      const to = r + 5;
      line(ctx, t.light, cx + dx * from, cy + dy * from, cx + dx * to, cy + dy * to);
    }
  }
  disc(ctx, on ? t.light : t.metal, cx, cy, r);
  disc(ctx, on ? t.light : t.dark, cx, cy, r - 1);
  // The filament.
  const f = on ? t.metal : t.mid;
  line(ctx, f, cx - 2, cy + r - 2, cx - 2, cy);
  line(ctx, f, cx + 2, cy + r - 2, cx + 2, cy);
  line(ctx, f, cx - 1, cy - 1, cx + 1, cy - 1);
}

export function chip(ctx: Ctx, t: Theme, p: PlacedPart, w: number, h: number, words: readonly string[]): void {
  box(ctx, t.metal, t.mid, p.x, p.y, w + 1, h + 1);
  const top = p.y + Math.round((h - words.length * 7) / 2) + 1;
  words.forEach((word, i) =>
    text(ctx, t.light, word, p.x + w / 2 + 1, top + i * 7, { small: true, align: 'center' }),
  );
}

/** A lever with its value written on it, so on and off never depend on colour. */
export function lever(ctx: Ctx, t: Theme, x: number, y: number, on: boolean): void {
  box(ctx, t.metal, on ? t.light : t.dark, x, y, 16, 16);
  text(ctx, on ? t.dark : t.metal, on ? '1' : '0', x + 6, y + 5);
  rect(ctx, on ? t.light : t.metal, on ? x + 11 : x + 2, y - 3, 3, 4);
  line(ctx, t.metal, x + 7, y, on ? x + 11 : x + 4, y - 1);
}

export function lampBox(ctx: Ctx, t: Theme, cx: number, cy: number, on: boolean): void {
  bulb(ctx, t, cx, cy, 6, on);
  disc(ctx, on ? t.light : t.dark, cx, cy, 5);
  text(ctx, on ? t.dark : t.metal, on ? '1' : '0', cx - 2, cy - 3);
}

