import { describe, expect, it } from 'vitest';
import type { CircuitPuzzle } from './activity';
import * as ch1 from '../chapters/ch1/circuits';
import * as ch2 from '../chapters/ch2/circuits';
import { aboutPart, placePins, wireSpace } from './parts';
import { GRID, routeWires } from './router';
import type { Pin, Wire } from '../sim/circuit';

const PUZZLES = Object.entries({ ch1, ch2 }).flatMap(([chapter, boards]) => [
  ...Object.entries(boards).flatMap(([name, value]) =>
    value && typeof value === 'object' && 'solution' in value ? [[`${chapter} ${name}`, value as CircuitPuzzle] as const] : [],
  ),
  // Boards that are only ever looked at, inside a box.
  ...Object.entries(boards.WORKSHOP).map(([name, inside]) => [`${chapter} inside ${name}`, inside] as const),
]);

/** Every wire must be possible to follow by eye, whatever order the player drew them in. */
describe.each(PUZZLES)('wires on the %s board', (_, puzzle) => {
  const pins = placePins(puzzle.circuit.parts);
  const space = wireSpace(puzzle.circuit.parts);
  const at = new Map(pins.map((p) => [`${p.x},${p.y}`, p.pin]));
  const orders: [string, readonly Wire[]][] = [
    ['before any wiring', []],
    ['in order', puzzle.solution],
    ['in reverse', [...puzzle.solution].reverse()],
  ];
  it.each(orders)('never overlap another circuit or run through a screw, %s', (_, drawn) => {
    const wires = [...puzzle.circuit.fixed, ...drawn];
    const parent = new Map<Pin, Pin>();
    const root = (p: Pin): Pin => (parent.get(p) ?? p) === p ? p : root(parent.get(p)!);
    for (const [a, b] of wires) parent.set(root(a), root(b));
    const paths = routeWires(
      space,
      wires,
    );
    const owner = new Map<string, Pin>();
    paths.forEach((path, i) => {
      const net = root(wires[i]![0]);
      for (let k = 0; k + 1 < path.length; k++) {
        const [[ax, ay], [bx, by]] = [path[k]!, path[k + 1]!];
        const steps = (Math.abs(bx - ax) + Math.abs(by - ay)) / GRID;
        const [ux, uy] = [Math.sign(bx - ax) * GRID, Math.sign(by - ay) * GRID];
        for (let s = 0; s <= steps; s++) {
          const [x, y] = [ax + ux * s, ay + uy * s];
          const screw = at.get(`${x},${y}`);
          if (screw) expect(root(screw), `${wires[i]!.join(' to ')} runs through ${screw}`).toBe(net);
          const struck = space.labels!.some(([lx, ly, lw, lh]) => x > lx && x < lx + lw && y > ly && y < ly + lh);
          expect(struck, `${wires[i]!.join(' to ')} strikes through a label at ${x},${y}`).toBe(false);
          if (s === steps) continue;
          const edge = [`${x},${y}`, `${x + ux},${y + uy}`].sort().join(' ');
          expect(owner.get(edge) ?? net, `${wires[i]!.join(' to ')} overlaps another wire at ${edge}`).toBe(net);
          owner.set(edge, net);
        }
      }
    });
  });

  it('says what every part is', () => {
    for (const p of puzzle.circuit.parts) {
      expect(p.name, p.id).toBeTruthy();
      expect(aboutPart(p.kind), p.kind).toBeTruthy();
      expect(aboutPart(p.kind).split(/\s+/).length, p.kind).toBeLessThanOrEqual(25);
    }
  });
});
