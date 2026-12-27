import type { Pin, Wire } from '../sim/circuit';

export const GRID = 4;
export type Point = readonly [number, number];
export type Facing = 'left' | 'right' | 'up' | 'down';

export interface RouteSpace {
  width: number;
  height: number;
  /** Bodies that wires go around, in pixels: x, y, width, height. */
  blocks: readonly (readonly [number, number, number, number])[];
  pins: ReadonlyMap<Pin, { x: number; y: number; facing: Facing }>;
  /** Small lettering that wires should not strike through. */
  labels?: readonly (readonly [number, number, number, number])[];
}

const STEPS: readonly (readonly [Facing, number, number])[] = [
  ['right', 1, 0],
  ['left', -1, 0],
  ['down', 0, 1],
  ['up', 0, -1],
];
const BEND = 3;
const CROSS = 4;
/** Side by side is legal, but wires are easier to follow with a gap. */
const CLOSE = 2;
const SHARE_CORNER = 40;
const OVERLAP = 80;
const THROUGH_PIN = 60;
/** Brushing past a screw looks like joining it. */
const NEAR_PIN = 14;
const THROUGH_LABEL = 16;
const THROUGH_BLOCK = 500;
const WRONG_WAY_OUT = 12;

/**
 * Finds a tidy right-angled path for every wire. Wires that touch electrically may share a path;
 * others cross at right angles and never run on top of each other unless there is no other way.
 */
export function routeWires(space: RouteSpace, wires: readonly Wire[]): Point[][] {
  const cols = Math.floor(space.width / GRID) + 1;
  const rows = Math.floor(space.height / GRID) + 1;
  const size = cols * rows;
  const cell = (x: number, y: number) => Math.round(y / GRID) * cols + Math.round(x / GRID);

  const cover = (boxes: RouteSpace['blocks']): Uint8Array => {
    const covered = new Uint8Array(size);
    for (const [x, y, w, h] of boxes) {
      for (let gy = Math.ceil(y / GRID); gy * GRID <= y + h; gy++) {
        for (let gx = Math.ceil(x / GRID); gx * GRID <= x + w; gx++) {
          if (gx >= 0 && gy >= 0 && gx < cols && gy < rows) covered[gy * cols + gx] = 1;
        }
      }
    }
    return covered;
  };
  const blocked = cover(space.blocks);
  const lettered = cover(space.labels ?? []);
  const pinAt = new Map<number, Pin>();
  for (const [name, p] of space.pins) pinAt.set(cell(p.x, p.y), name);

  // Which wires are joined through shared pins?
  const parent = new Map<Pin, Pin>();
  const root = (pin: Pin): Pin => {
    const up = parent.get(pin);
    return up === undefined || up === pin ? pin : root(up);
  };
  for (const [a, b] of wires) parent.set(root(a), root(b));

  /** For each cell, which nets pass horizontally, vertically, or turn there. */
  const used: { h: Set<Pin>; v: Set<Pin>; corner: Set<Pin> }[] = Array.from({ length: size }, () => ({
    h: new Set(),
    v: new Set(),
    corner: new Set(),
  }));
  const others = (set: Set<Pin>, net: Pin) => set.size > (set.has(net) ? 1 : 0);

  const search = (from: Pin, to: Pin): Point[] => {
    const a = space.pins.get(from);
    const b = space.pins.get(to);
    if (!a || !b) throw new Error(`No such pin: ${a ? to : from}`);
    const net = root(from);
    const start = cell(a.x, a.y);
    const goal = cell(b.x, b.y);
    const outward: Record<Facing, Facing> = { left: 'right', right: 'left', up: 'down', down: 'up' };

    // State is a cell plus the direction of arrival.
    const best = new Float64Array(size * 4).fill(Infinity);
    const came = new Int32Array(size * 4).fill(-1);
    const queue: [number, number][] = [];
    const push = (cost: number, state: number) => {
      let i = queue.push([cost, state]) - 1;
      while (i > 0) {
        const up = (i - 1) >> 1;
        if (queue[up]![0] <= queue[i]![0]) break;
        [queue[up], queue[i]] = [queue[i]!, queue[up]!];
        i = up;
      }
    };
    const pop = () => {
      const top = queue[0]!;
      const last = queue.pop()!;
      if (queue.length) {
        queue[0] = last;
        for (let i = 0; ; ) {
          const l = i * 2 + 1;
          const r = l + 1;
          let m = i;
          if (l < queue.length && queue[l]![0] < queue[m]![0]) m = l;
          if (r < queue.length && queue[r]![0] < queue[m]![0]) m = r;
          if (m === i) break;
          [queue[m], queue[i]] = [queue[i]!, queue[m]!];
          i = m;
        }
      }
      return top;
    };

    STEPS.forEach(([facing], d) => {
      const cost = facing === a.facing ? 0 : WRONG_WAY_OUT;
      best[start * 4 + d] = cost;
      push(cost, start * 4 + d);
    });
    let end = -1;
    while (queue.length) {
      const [cost, state] = pop();
      if (cost > best[state]!) continue;
      const here = state >> 2;
      const dir = state & 3;
      if (here === goal) {
        end = state;
        break;
      }
      const x = here % cols;
      const y = Math.floor(here / cols);
      STEPS.forEach(([facing, dx, dy], d) => {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) return;
        if (facing === outward[STEPS[dir]![0]] && here !== start) return;
        const next = ny * cols + nx;
        let step = 1;
        if (d !== dir) step += here === start ? 0 : BEND;
        const flat = dx !== 0;
        const lane = used[next]!;
        if (others(flat ? lane.h : lane.v, net) && next !== goal) step += OVERLAP;
        if (others(flat ? lane.v : lane.h, net)) step += CROSS;
        for (const side of flat ? [-cols, cols] : [-1, 1]) {
          const beside = used[next + side];
          if (beside && others(flat ? beside.h : beside.v, net)) step += CLOSE;
        }
        if (others(lane.corner, net)) step += SHARE_CORNER;
        if (d !== dir && here !== start) {
          const turn = used[here]!;
          if (others(turn.h, net) || others(turn.v, net)) step += SHARE_CORNER;
        }
        if (next !== goal) {
          const pin = pinAt.get(next);
          if (pin !== undefined && root(pin) !== net) step += THROUGH_PIN;
          if (blocked[next]) step += THROUGH_BLOCK;
          if (lettered[next]) step += THROUGH_LABEL;
          for (const side of [-cols, cols, -1, 1]) {
            const near = pinAt.get(next + side);
            if (near !== undefined && root(near) !== net) step += NEAR_PIN;
          }
        } else if (facing !== outward[b.facing]) step += WRONG_WAY_OUT;
        const total = cost + step;
        const nextState = next * 4 + d;
        if (total < best[nextState]!) {
          best[nextState] = total;
          came[nextState] = state;
          push(total, nextState);
        }
      });
    }

    const path: number[] = [];
    for (let s = end; s !== -1; s = came[s]!) path.push(s >> 2);
    path.reverse();
    path.forEach((c, i) => {
      const lane = used[c]!;
      const before = path[i - 1];
      const after = path[i + 1];
      const flat = (other: number | undefined) => other !== undefined && Math.abs(other - c) === 1;
      const upright = (other: number | undefined) => other !== undefined && Math.abs(other - c) === cols;
      const h = flat(before) || flat(after);
      const v = upright(before) || upright(after);
      if (h) lane.h.add(net);
      if (v) lane.v.add(net);
      if (h && v) lane.corner.add(net);
    });

    const points = path.map((c): Point => [(c % cols) * GRID, Math.floor(c / cols) * GRID]);
    // Keep only the ends and the corners.
    return points.filter((p, i) => {
      const before = points[i - 1];
      const after = points[i + 1];
      if (!before || !after) return true;
      return !((before[0] === p[0] && p[0] === after[0]) || (before[1] === p[1] && p[1] === after[1]));
    });
  };

  return wires.map(([a, b]) => search(a, b));
}

/** Places where wires of the same circuit branch, to be marked with a dot. A plain crossing has none. */
export function findJoints(paths: readonly Point[][], wires: readonly Wire[]): { x: number; y: number; wires: number[] }[] {
  const parent = new Map<Pin, Pin>();
  const root = (pin: Pin): Pin => (parent.get(pin) ?? pin) === pin ? pin : root(parent.get(pin)!);
  for (const [a, b] of wires) parent.set(root(a), root(b));
  const spots = new Map<string, { x: number; y: number; ways: Set<string>; wires: number[] }>();
  paths.forEach((path, i) => {
    const net = root(wires[i]![0]);
    const touch = (x: number, y: number, way: string) => {
      const key = `${net} ${x},${y}`;
      const spot = spots.get(key) ?? { x, y, ways: new Set<string>(), wires: [] };
      spot.ways.add(way);
      if (!spot.wires.includes(i)) spot.wires.push(i);
      spots.set(key, spot);
    };
    for (let k = 0; k + 1 < path.length; k++) {
      const [[ax, ay], [bx, by]] = [path[k]!, path[k + 1]!];
      const [ux, uy] = [Math.sign(bx - ax), Math.sign(by - ay)];
      const steps = (Math.abs(bx - ax) + Math.abs(by - ay)) / GRID;
      for (let s = 0; s < steps; s++) {
        touch(ax + ux * GRID * s, ay + uy * GRID * s, `${ux},${uy}`);
        touch(ax + ux * GRID * (s + 1), ay + uy * GRID * (s + 1), `${-ux},${-uy}`);
      }
    }
  });
  return [...spots.values()].filter((s) => s.ways.size > 2);
}
