import { isSource, settle, type Circuit, type Inputs, type Part, type Pin, type Reading, type Wire } from './circuit';

/** How a boxed part behaves, seen from outside. */
export interface LogicDef {
  ins: readonly string[];
  outs: readonly string[];
  /** 'was' is what the outputs say now. Parts that remember need it. */
  run(ins: readonly boolean[], was: readonly boolean[]): boolean[];
}

const gate = (run: (a: boolean, b: boolean) => boolean): LogicDef => ({
  ins: ['a', 'b'],
  outs: ['out'],
  run: ([a, b]) => [run(a!, b!)],
});

export const LOGIC: Record<string, LogicDef> = {
  not: { ins: ['a'], outs: ['out'], run: ([a]) => [!a] },
  nand: gate((a, b) => !(a && b)),
  and: gate((a, b) => a && b),
  or: gate((a, b) => a || b),
  xor: gate((a, b) => a !== b),
  half: { ins: ['a', 'b'], outs: ['sum', 'carry'], run: ([a, b]) => [a !== b, a! && b!] },
  full: {
    ins: ['a', 'b', 'cin'],
    outs: ['sum', 'cout'],
    run: (ins) => {
      const count = ins.filter(Boolean).length;
      return [count % 2 === 1, count >= 2];
    },
  },
  /** Two crossed NANDs. A 0 on 'set' makes it 1, a 0 on 'clear' makes it 0, and otherwise it holds. */
  latch: {
    ins: ['set', 'clear'],
    outs: ['q', 'tie'],
    // Told both things at once, real NANDs race when it ends, and nobody knows who wins. Ours always loses.
    run: ([set, clear], [q, tie]) => (!set ? [true, !clear] : [clear! && q! && !tie, false]),
  },
  /** Copies its data while 'copy' is on, and holds it while 'copy' is off. */
  bit: { ins: ['d', 'copy'], outs: ['q'], run: ([d, copy], [q]) => [copy ? d! : q!] },
  /**
   * Two bits in a row, so a value moves only when the beat arrives. The first ('m', with no screw of its
   * own) follows the data between beats; the second copies the first during the beat.
   */
  cell: { ins: ['d', 'beat'], outs: ['q', 'm'], run: ([d, beat], [q, m]) => (beat ? [m!, m!] : [q!, d!]) },
  /** Turns a three-digit code into one lit line out of eight. */
  codes: {
    ins: ['c2', 'c1', 'c0'],
    outs: ['o0', 'o1', 'o2', 'o3', 'o4', 'o5', 'o6', 'o7'],
    run: ([a, b, c]) => Array.from({ length: 8 }, (_, i) => i === (a ? 4 : 0) + (b ? 2 : 0) + (c ? 1 : 0)),
  },
};

/** Kinds that have a behaviour under another name: 'nand' drawn upright is still a NAND. */
export const behaviour = (kind: string): LogicDef | undefined => LOGIC[kind.replace(/V$/, '')];

/** Turns a finished circuit into a part, so the player's own work can sit inside bigger machines. */
export function boxed(
  circuit: Circuit,
  wires: readonly Wire[],
  ins: Record<string, string>,
  outs: Record<string, string>,
): LogicDef {
  const inIds = Object.values(ins);
  const outIds = Object.values(outs);
  return {
    ins: Object.keys(ins),
    outs: Object.keys(outs),
    run: (values) => {
      const inputs = Object.fromEntries(inIds.map((id, i) => [id, values[i] === true]));
      const { on } = settle(circuit, wires, inputs);
      return outIds.map((id) => on[id] === true);
    },
  };
}

/** 'out' pins speak, 'in' pins listen. A listening pin can hear only one speaker. */
export function pinRole(part: Part, pin: string): 'in' | 'out' {
  if (isSource(part.kind)) return 'out';
  if (part.kind === 'output' || part.kind === 'outputV') return 'in';
  return behaviour(part.kind)!.outs.includes(pin) ? 'out' : 'in';
}

export function settleLogic(
  parts: readonly Part[],
  wires: readonly Wire[],
  inputs: Inputs,
  before?: Reading,
  defs: (kind: string) => LogicDef | undefined = behaviour,
): Reading {
  const pins: Record<Pin, boolean> = { ...before?.pins };
  const isInput = (p: Part) => isSource(p.kind);
  const isOutput = (p: Part) => p.kind === 'output' || p.kind === 'outputV';
  // One kind of button rests at 1 and sends 0 while it is pressed.
  for (const p of parts) if (isInput(p)) pins[`${p.id}.out`] = p.kind === 'pushRest1' ? inputs[p.id] !== false : inputs[p.id] === true;

  // Wires may be stored either way round. Work out which end speaks.
  const kinds = new Map(parts.map((p) => [p.id, p]));
  const speaks = (pin: Pin) => {
    const [id, name] = pin.split('.') as [string, string];
    const part = kinds.get(id);
    return part !== undefined && pinRole(part, name) === 'out';
  };
  const source = new Map<Pin, Pin>();
  for (const [a, b] of wires) speaks(a) ? source.set(b, a) : source.set(a, b);
  /** An input with no wire gets no current, so it counts as off. */
  const hear = (pin: Pin) => pins[source.get(pin) ?? ''] === true;

  const boxes = parts.filter((p) => !isInput(p) && !isOutput(p));
  let steady = false;
  for (let sweep = 0; !steady && sweep < boxes.length * 2 + 4; sweep++) {
    steady = true;
    for (const box of boxes) {
      const def = defs(box.kind);
      if (!def) throw new Error(`Unknown logic part: ${box.kind}`);
      const out = def.run(
        def.ins.map((name) => hear(`${box.id}.${name}`)),
        def.outs.map((name) => pins[`${box.id}.${name}`] === true),
      );
      def.outs.forEach((name, i) => {
        const pin = `${box.id}.${name}`;
        if (pins[pin] !== out[i]) {
          pins[pin] = out[i]!;
          steady = false;
        }
      });
    }
  }

  const on: Record<string, boolean> = {};
  for (const p of parts) {
    if (isInput(p)) on[p.id] = pins[`${p.id}.out`]!;
    if (isOutput(p)) on[p.id] = hear(`${p.id}.in`);
  }
  const flow = wires.map(([a, b]) => (speaks(a) ? (pins[a] ? 1 : 0) : pins[b] ? -1 : 0));
  return { flow, on, pins, fault: steady ? null : { kind: 'unstable' } };
}
