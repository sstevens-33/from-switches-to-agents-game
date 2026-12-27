import type { Fault, Inputs, Part, Pin, Reading, Wire } from './circuit';

const VOLTS = 12;
/** Conductance (1 / resistance) of a wire or a closed contact, in siemens. */
const WIRE = 50;
const BATTERY = 5;
/** Links loose ends to ground so weakly that nothing notices. Keeps the equations solvable. */
const LEAK = 1e-9;
/** A lamp glows, and a coil pulls, above this voltage. */
const WORKS_ABOVE = 5;
const SHORT_AMPS = 8;
/** Amps the shop's small switch can carry. The big sign draws about 1. */
const SMALL_SWITCH_AMPS = 0.5;

const LOADS: Record<string, number> = { lamp: 1 / 100, sign: 1 / 12 };
const COIL = 1 / 100;

interface Link {
  a: Pin;
  b: Pin;
  g: number;
}

const contacts = (part: Part, inputs: Inputs, pulled: ReadonlySet<string>): Link[] => {
  const pin = (name: string) => `${part.id}.${name}`;
  switch (part.kind) {
    case 'battery':
      return [
        { a: '+', b: pin('plus'), g: WIRE },
        { a: pin('minus'), b: '-', g: WIRE },
      ];
    case 'plus':
      return [{ a: '+', b: pin('p'), g: WIRE }];
    case 'minus':
      return [{ a: pin('p'), b: '-', g: WIRE }];
    case 'switch':
    case 'smallSwitch':
      return inputs[part.id] ? [{ a: pin('a'), b: pin('b'), g: WIRE }] : [];
    case 'relay':
    case 'relaySimple':
      return [
        { a: pin('coilA'), b: pin('coilB'), g: COIL },
        { a: pin('arm'), b: pin(pulled.has(part.id) ? 'on' : 'off'), g: WIRE },
      ];
    default: {
      const g = LOADS[part.kind];
      if (g === undefined) throw new Error(`Unknown electric part: ${part.kind}`);
      return [{ a: pin('a'), b: pin('b'), g }];
    }
  }
};

/** Finds the voltage at every pin by balancing the current through each one (nodal analysis). */
function solve(links: readonly Link[]): (pin: Pin) => number {
  const index = new Map<Pin, number>();
  const at = (pin: Pin): number => {
    if (pin === '-') return -1;
    let i = index.get(pin);
    if (i === undefined) index.set(pin, (i = index.size));
    return i;
  };
  at('+');
  const ends = links.map((l) => [at(l.a), at(l.b)] as const);
  const n = index.size;
  const m = Array.from({ length: n }, (_, i) => {
    const row = new Float64Array(n + 1);
    row[i] = LEAK;
    return row;
  });
  m[0]![0]! += BATTERY;
  m[0]![n] = BATTERY * VOLTS;
  links.forEach(({ g }, k) => {
    const [a, b] = ends[k]!;
    if (a >= 0) m[a]![a]! += g;
    if (b >= 0) m[b]![b]! += g;
    if (a >= 0 && b >= 0) {
      m[a]![b]! -= g;
      m[b]![a]! -= g;
    }
  });
  // Gaussian elimination. The matrix is diagonally dominant, so no pivoting is needed.
  for (let i = 0; i < n; i++) {
    for (let r = i + 1; r < n; r++) {
      const f = m[r]![i]! / m[i]![i]!;
      if (f === 0) continue;
      for (let c = i; c <= n; c++) m[r]![c]! -= f * m[i]![c]!;
    }
  }
  const volts = new Float64Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let sum = m[i]![n]!;
    for (let c = i + 1; c < n; c++) sum -= m[i]![c]! * volts[c]!;
    volts[i] = sum / m[i]![i]!;
  }
  return (pin) => volts[index.get(pin) ?? -1] ?? 0;
}

export function settleElectric(
  parts: readonly Part[],
  wires: readonly Wire[],
  inputs: Inputs,
  before?: Reading,
): Reading {
  const relays = parts.filter((p) => p.kind.startsWith('relay'));
  let pulled = new Set(relays.filter((r) => before?.on[r.id]).map((r) => r.id));
  let volt!: (pin: Pin) => number;
  let steady = false;

  // Relays move, which changes the circuit, which may move relays again.
  for (let tries = 0; !steady && tries < relays.length * 2 + 4; tries++) {
    volt = solve([
      ...wires.map(([a, b]) => ({ a, b, g: WIRE })),
      ...parts.flatMap((p) => contacts(p, inputs, pulled)),
    ]);
    const next = new Set(
      relays
        .filter((r) => Math.abs(volt(`${r.id}.coilA`) - volt(`${r.id}.coilB`)) > WORKS_ABOVE)
        .map((r) => r.id),
    );
    steady = next.size === pulled.size && [...next].every((id) => pulled.has(id));
    if (!steady) pulled = next;
  }

  const across = (id: string) => Math.abs(volt(`${id}.a`) - volt(`${id}.b`));
  const on: Record<string, boolean> = {};
  let fault: Fault | null = steady ? null : { kind: 'unstable' };
  for (const { id, kind } of parts) {
    if (kind in LOADS) on[id] = across(id) > WORKS_ABOVE;
    else if (kind.startsWith('relay')) on[id] = pulled.has(id);
    else if (kind === 'switch' || kind === 'smallSwitch') on[id] = inputs[id] === true;
    if (kind === 'smallSwitch' && inputs[id] && across(id) * WIRE > SMALL_SWITCH_AMPS) {
      fault = { kind: 'overload', part: id };
    }
  }
  if ((VOLTS - volt('+')) * BATTERY > SHORT_AMPS) fault = { kind: 'short' };

  const flow = wires.map(([a, b]) => {
    const amps = (volt(a) - volt(b)) * WIRE;
    return Math.abs(amps) > 1e-3 ? amps : 0;
  });
  return { flow, on, pins: {}, fault };
}
