// The translator's desk: a painted stage with real buttons laid over it, plus the card, the tree and the tape.
import type { Theme } from '../../board/parts';
import { el, reducedMotion } from '../../engine/dom';
import { HEIGHT, WIDTH, box, dither, line, rect, text, textWidth, type Ctx } from '../../engine/pixel';
import type { BenchItem } from '../../engine/types';
import { evaluate, type Tree } from '../../sim/compiler';

export interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** Somewhere to press. The id stays the same from one drawing to the next, so focus stays put. */
export interface Hot extends Area {
  id: string;
  label: string;
  pressed?: boolean;
  run(): void;
}
export interface Region extends Area {
  name: string;
  /** Put the name inside the frame, where the space round it is taken. */
  inside?: boolean;
  /** Put the name here instead. */
  tag?: { x: number; y: number };
  /** Its name is already painted on it, so it gets a frame and no second tag. */
  titled?: boolean;
}

export interface Desk {
  el: HTMLElement;
  /** Lays these buttons over the picture, in reading order. */
  hot(spots: readonly Hot[]): void;
  /** Frames these regions and names them, until the next press. */
  spotlight(ids: readonly string[]): void;
}

const percent = (n: number, of: number) => `${(n / of) * 100}%`;

export function desk(theme: Theme, regions: Record<string, Region>, paint: (ctx: Ctx, time: number) => void): Desk {
  const canvas = el('canvas', { width: WIDTH, height: HEIGHT, attrs: { 'aria-hidden': 'true' } });
  const layer = el('div', { className: 'board desk' }, canvas);
  const ctx = canvas.getContext('2d')!;
  const buttons = new Map<string, HTMLButtonElement>();
  let framed: readonly string[] = [];
  let seen = false;

  const frame = (time: number) => {
    if (!layer.isConnected && seen) return;
    seen ||= layer.isConnected;
    const t = reducedMotion() ? 0 : time;
    rect(ctx, theme.dark, 0, 0, WIDTH, HEIGHT);
    dither(ctx, theme.mid, 0, 0, WIDTH, HEIGHT, 1, (x, y) => (x % 16 < 2 && y % 16 < 2) || x < 3 || y < 3 || x > WIDTH - 4 || y > HEIGHT - 4);
    paint(ctx, t);
    for (const id of framed) {
      const r = regions[id];
      if (!r) continue;
      const lit = Math.floor(t / 400) % 2 === 0 ? theme.light : theme.metal;
      for (const [x, y, w, h] of [[r.x - 2, r.y - 2, r.w + 4, 1], [r.x - 2, r.y + r.h + 1, r.w + 4, 1], [r.x - 2, r.y - 2, 1, r.h + 4], [r.x + r.w + 1, r.y - 2, 1, r.h + 4]] as const) {
        rect(ctx, lit, x, y, w, h);
      }
      if (r.titled) continue;
      const wide = textWidth(r.name) + 6;
      const at = r.tag?.x ?? Math.max(2, Math.min(WIDTH - wide - 2, r.x));
      const fits = r.y - 13 >= 0 ? r.y - 12 : r.y + r.h + 14 <= HEIGHT ? r.y + r.h + 3 : r.y + 2;
      const above = r.tag?.y ?? (r.inside ? r.y + 2 : fits);
      box(ctx, theme.dark, theme.light, at, above, wide, 11);
      text(ctx, theme.dark, r.name, at + 3, above + 2);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  layer.addEventListener('keydown', (e) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    const all = [...layer.querySelectorAll('button')];
    const now = all.indexOf(document.activeElement as HTMLButtonElement);
    all[(now + step + all.length) % all.length]?.focus();
    e.preventDefault();
  });

  return {
    el: layer,
    hot(spots) {
      const wanted = new Set(spots.map((s) => s.id));
      for (const [id, b] of buttons) {
        if (!wanted.has(id)) (b.remove(), buttons.delete(id));
      }
      for (const spot of spots) {
        let b = buttons.get(spot.id);
        if (!b) {
          b = el('button', { type: 'button', className: 'hot' });
          b.dataset.id = spot.id;
          buttons.set(spot.id, b);
          layer.append(b);
        }
        b.setAttribute('aria-label', spot.label);
        if (spot.pressed === undefined) b.removeAttribute('aria-pressed');
        else b.setAttribute('aria-pressed', String(spot.pressed));
        Object.assign(b.style, { left: percent(spot.x, WIDTH), top: percent(spot.y, HEIGHT), width: percent(spot.w, WIDTH), height: percent(spot.h, HEIGHT) });
        b.onclick = () => {
          framed = [];
          spot.run();
        };
      }
    },
    spotlight: (ids) => (framed = ids),
  };
}

// ---- A punched card ----

/** A cream card with one corner cut and a row of holes along the bottom. */
export function card(ctx: Ctx, theme: Theme, { x, y, w, h }: Area, punched = 1): void {
  rect(ctx, theme.light, x, y, w, h);
  for (let i = 0; i < 6; i++) rect(ctx, theme.dark, x, y + i, 6 - i, 1);
  rect(ctx, theme.metal, x, y + h, w, 2);
  // Holes only where there is room to spare under the writing.
  if (h < 24) return;
  for (let i = 0; i < Math.floor((w - 12) / 5); i++) {
    if ((i * 7 + punched * 3) % 5 < 3) rect(ctx, theme.mid, x + 8 + i * 5, y + h - 4, 2, 3);
  }
}

// ---- A tree ----

export interface Placed {
  tree: Tree | string;
  x: number;
  y: number;
  /** Its place among the words, from the left. */
  slot: number;
  children: Placed[];
}

/** Lays out trees and loose words side by side. Every word keeps its own column; branches rise above. */
export function layout(forest: readonly (Tree | string)[], left: number, right: number, bottom: number, row: number): Placed[] {
  const count = (t: Tree | string): number => (typeof t !== 'string' && t.kind === 'sign' ? 1 + count(t.left) + count(t.right) : 1);
  const slots = forest.reduce<number>((sum, t) => sum + count(t), 0);
  const column = (right - left) / slots;
  const placed: Placed[] = [];
  let slot = 0;
  const place = (tree: Tree | string): Placed => {
    if (typeof tree === 'string' || tree.kind !== 'sign') {
      const node = { tree, slot, x: Math.round(left + column * (slot++ + 0.5)), y: bottom, children: [] };
      placed.push(node);
      return node;
    }
    const a = place(tree.left);
    const at = slot++;
    const b = place(tree.right);
    const node = { tree, slot: at, x: Math.round(left + column * (at + 0.5)), y: Math.min(a.y, b.y) - row, children: [a, b] };
    placed.push(node);
    return node;
  };
  forest.forEach(place);
  return placed;
}

export const wordOf = (tree: Tree | string): string =>
  typeof tree === 'string' ? tree : tree.kind === 'name' ? tree.name : tree.kind === 'number' ? String(tree.value) : tree.sign;

/** Branches are joined by elbows, so each line can be followed by eye. With values, each box says what it is worth. */
export function drawTree(ctx: Ctx, theme: Theme, nodes: readonly Placed[], values?: Readonly<Record<string, number>>): void {
  for (const node of nodes) {
    for (const child of node.children) {
      const mid = node.y + 15;
      line(ctx, theme.metal, node.x, node.y + 8, node.x, mid);
      line(ctx, theme.metal, Math.min(node.x, child.x), mid, Math.max(node.x, child.x), mid);
      line(ctx, theme.metal, child.x, mid, child.x, child.y);
    }
  }
  for (const node of nodes) {
    const word = wordOf(node.tree);
    const wide = Math.max(19, textWidth(word) + 8);
    const sign = typeof node.tree === 'string' ? !/^[A-Z0-9]/.test(node.tree) : node.tree.kind === 'sign';
    const known = values !== undefined && typeof node.tree !== 'string';
    box(ctx, sign ? theme.light : theme.metal, sign ? theme.mid : theme.dark, node.x - wide / 2, node.y, wide, 13);
    text(ctx, theme.light, word, node.x, node.y + 3, { align: 'center' });
    if (known) {
      const worth = String(evaluate(node.tree as Tree, values));
      const across = textWidth(worth) + 4;
      const [x, y] = sign ? [node.x + wide / 2 + 1, node.y + 1] : [node.x - across / 2, node.y + 14];
      rect(ctx, theme.light, x, y, across, 10);
      text(ctx, theme.dark, worth, x + 2, y + 2);
    }
  }
}

// ---- Machine code, as a tape ----

export const TAPE_ROWS = 22;

/** One order to a line, numbered. A long tape runs on into a second column. */
export function tape(ctx: Ctx, theme: Theme, rows: readonly string[], x: number, y: number, columnWidth: number, lit = -1): void {
  rows.forEach((row, i) => {
    const left = x + Math.floor(i / TAPE_ROWS) * columnWidth;
    const top = y + (i % TAPE_ROWS) * 7;
    if (i === lit) rect(ctx, theme.light, left - 1, top - 1, columnWidth - 3, 7);
    text(ctx, i === lit ? theme.dark : theme.metal, String(i).padStart(2, '0'), left, top, { small: true });
    text(ctx, i === lit ? theme.dark : theme.light, row, left + 11, top, { small: true });
  });
}

/** A small picture for the "What's this?" list. */
export function benchPicture(theme: Theme, draw: (ctx: Ctx) => void): BenchItem['picture'] {
  const canvas = el('canvas', { width: 60, height: 36 });
  const ctx = canvas.getContext('2d')!;
  rect(ctx, theme.dark, 0, 0, 60, 36);
  draw(ctx);
  return canvas;
}
