import { describe, expect, it } from 'vitest';
import { GRID, routeWires, type Facing, type Point, type RouteSpace } from './router';

const pin = (x: number, y: number, facing: Facing) => ({ x, y, facing });
const space = (pins: Record<string, ReturnType<typeof pin>>, blocks: RouteSpace['blocks'] = []): RouteSpace => ({
  width: 320,
  height: 180,
  blocks,
  pins: new Map(Object.entries(pins)),
});

const cells = (path: Point[]): string[] =>
  path.flatMap((p, i) => {
    const q = path[i + 1];
    if (!q) return [p.join()];
    const steps = (Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1])) / GRID;
    return Array.from({ length: steps }, (_, k) =>
      [p[0] + ((q[0] - p[0]) / steps) * k, p[1] + ((q[1] - p[1]) / steps) * k].join(),
    );
  });

describe('routeWires', () => {
  it('joins facing pins with a straight line', () => {
    const s = space({ 'a.x': pin(20, 40, 'right'), 'b.x': pin(100, 40, 'left') });
    expect(routeWires(s, [['a.x', 'b.x']])).toEqual([[[20, 40], [100, 40]]]);
  });

  it('goes around parts', () => {
    const s = space({ 'a.x': pin(20, 40, 'right'), 'b.x': pin(100, 40, 'left') }, [[40, 20, 40, 40]]);
    const [path] = routeWires(s, [['a.x', 'b.x']]);
    for (const c of cells(path!)) {
      const [x, y] = c.split(',').map(Number) as [number, number];
      expect(x >= 40 && x <= 80 && y >= 20 && y <= 60).toBe(false);
    }
  });

  it('only crosses other wires, and never runs along them', () => {
    const s = space({
      'a.x': pin(20, 40, 'right'),
      'b.x': pin(100, 40, 'left'),
      'c.x': pin(60, 20, 'down'),
      'd.x': pin(60, 80, 'up'),
      'e.x': pin(20, 48, 'right'),
      'f.x': pin(100, 32, 'left'),
    });
    const paths = routeWires(s, [['a.x', 'b.x'], ['c.x', 'd.x'], ['e.x', 'f.x']]).map(cells);
    const shared = (a: string[], b: string[]) => a.filter((c) => b.includes(c)).length;
    expect(shared(paths[0]!, paths[1]!)).toBe(1);
    expect(shared(paths[0]!, paths[2]!)).toBeLessThanOrEqual(1);
  });
});
