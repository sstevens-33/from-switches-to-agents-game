import { isSource, type Inputs, type Part, type Pin, type Reading, type Wire } from './circuit';

/** A part whose wires carry whole numbers. Widths are in bits: 8 is a bundle of eight wires, 1 is a single wire. */
export interface WordDef {
  ins: Readonly<Record<string, number>>;
  outs: Readonly<Record<string, number>>;
  /** How many extra numbers it keeps out of sight. */
  hidden?: number;
  /** Gets its inputs, then what its outputs and hidden numbers say now. Returns the new ones in the same order. */
  run(ins: readonly number[], was: readonly number[]): number[];
}

/** Holds a number. It moves only on the beat, and only if 'take' is on. */
const register = (width: number, take: boolean): WordDef => ({
  ins: { d: width, ...(take ? { take: 1 } : {}), beat: 1 },
  outs: { q: width },
  // Like the two bits inside each cell: 'next' follows the input between beats, and is copied out during one.
  hidden: 1,
  run: (ins, [q, next]) => {
    const beat = ins.at(-1);
    if (beat) return [next!, next!];
    return [q!, !take || ins[1] ? ins[0]! : q!];
  },
});
const choose = (width: number): WordDef => ({
  ins: { a: width, b: width, pick: 1 },
  outs: { out: width },
  run: ([a, b, pick]) => [pick ? b! : a!],
});

export const BOXES = 32;

export const WORDS: Record<string, WordDef> = {
  adder8: { ins: { a: 8, b: 8 }, outs: { sum: 8 }, run: ([a, b]) => [(a! + b!) & 255] },
  /** The adder with chapter 1's subtracting trick built in. */
  addsub8: { ins: { a: 8, b: 8, minus: 1 }, outs: { sum: 8 }, run: ([a, b, m]) => [(m ? a! + (b! ^ 255) + 1 : a! + b!) & 255] },
  reg8: register(8, false),
  take8: register(8, true),
  take5: register(5, true),
  reg1: register(1, false),
  choose8: choose(8),
  choose5: choose(5),
  /** Adds one to a line number. */
  next5: { ins: { a: 5 }, outs: { sum: 5 }, run: ([a]) => [(a! + 1) & 31] },
  /** An instruction is one number: three bits say what, five say where. */
  split: { ins: { all: 8 }, outs: { op: 3, box: 5 }, run: ([all]) => [all! >> 5, all! & 31] },
  isZero: { ins: { a: 8 }, outs: { out: 1 }, run: ([a]) => [a ? 0 : 1] },
  /** Numbered boxes. The hidden numbers are the boxes, then what the next beat will write, and where. */
  memory: {
    ins: { box: 5, d: 8, take: 1, beat: 1 },
    outs: { q: 8 },
    hidden: BOXES + 2,
    run: ([box, d, take, beat], was) => {
      const now = [...was];
      if (beat) {
        const to = was[BOXES + 2]!;
        if (to) now[to] = was[BOXES + 1]!;
      } else {
        now[BOXES + 1] = d!;
        now[BOXES + 2] = take ? box! + 1 : 0;
      }
      now[0] = now[box! + 1]!;
      return now;
    },
  },
};

export type WordDefs = (kind: string) => WordDef | undefined;
const standard: WordDefs = (kind) => WORDS[kind];

/** How many wires are in the bundle at this pin. */
export const pinWidth = (part: Part, pin: string): number => {
  if (part.kind === 'cards' || part.kind === 'screen') return 8;
  const def = WORDS[part.kind];
  return def?.ins[pin] ?? def?.outs[pin] ?? 1;
};

export const wordRole = (part: Part, pin: string): 'in' | 'out' =>
  isSource(part.kind) || pin in (WORDS[part.kind]?.outs ?? {}) ? 'out' : 'in';

interface Box {
  def: WordDef;
  from: number[];
  at: number;
  size: number;
}

/** Prepares a circuit once, so that a program can run through thousands of beats. */
export class WordMachine {
  readonly values: Float64Array;
  steady = true;
  private readonly index = new Map<Pin, number>();
  private readonly boxes: Box[] = [];
  private readonly heard = new Map<Pin, Pin>();

  constructor(
    private readonly parts: readonly Part[],
    private readonly wires: readonly Wire[],
    defs: WordDefs = standard,
  ) {
    const kinds = new Map(parts.map((p) => [p.id, p]));
    // Slot 0 is always 0: what an input hears when it has no wire.
    let size = 1;
    const claim = (pin: Pin) => this.index.set(pin, size++);
    const found = parts.flatMap((part) => {
      if (isSource(part.kind)) claim(`${part.id}.out`);
      const def = defs(part.kind);
      if (!def) {
        if (!isSource(part.kind) && part.kind !== 'screen') throw new Error(`Unknown word part: ${part.kind}`);
        return [];
      }
      const at = size;
      for (const name of Object.keys(def.outs)) claim(`${part.id}.${name}`);
      for (let i = 0; i < (def.hidden ?? 0); i++) claim(`${part.id}.#${i}`);
      return [{ part, def, at, size: size - at }];
    });
    this.values = new Float64Array(size);
    for (const [a, b] of wires) {
      const [id, name] = a.split('.') as [string, string];
      const part = kinds.get(id)!;
      const speaks = isSource(part.kind) || name in (defs(part.kind)?.outs ?? {});
      if (speaks) this.heard.set(b, a);
      else this.heard.set(a, b);
    }
    for (const { part, def, at, size: n } of found) {
      const from = Object.keys(def.ins).map((name) => this.index.get(this.heard.get(`${part.id}.${name}`) ?? '') ?? 0);
      this.boxes.push({ def, from, at, size: n });
    }
  }

  get(pin: Pin): number {
    return this.values[this.index.get(pin) ?? 0]!;
  }
  set(pin: Pin, value: number): void {
    const at = this.index.get(pin);
    if (at !== undefined) this.values[at] = value;
  }
  /** What a listening pin hears. */
  hear(pin: Pin): number {
    return this.get(this.heard.get(pin) ?? '');
  }

  settle(): void {
    const { values } = this;
    this.steady = false;
    for (let sweep = 0; !this.steady && sweep < this.boxes.length * 2 + 4; sweep++) {
      this.steady = true;
      for (const { def, from, at, size } of this.boxes) {
        const out = def.run(from.map((i) => values[i]!), Array.from(values.subarray(at, at + size)));
        for (let i = 0; i < size; i++) {
          if (values[at + i] === out[i]) continue;
          values[at + i] = out[i]!;
          this.steady = false;
        }
      }
    }
  }

  read(): Reading {
    const values = Object.fromEntries([...this.index].map(([pin, i]) => [pin, this.values[i]!]));
    const on: Record<string, boolean> = {};
    for (const p of this.parts) {
      if (p.kind === 'screen') values[p.id] = this.hear(`${p.id}.in`);
      on[p.id] = (p.kind === 'screen' ? values[p.id]! : this.get(`${p.id}.out`)) !== 0;
    }
    const flow = this.wires.map(([a, b]) => (this.index.has(a) ? Math.sign(this.get(a)) : -Math.sign(this.get(b))));
    return { flow, on, pins: {}, values, fault: this.steady ? null : { kind: 'unstable' } };
  }
}

export function settleWords(parts: readonly Part[], wires: readonly Wire[], inputs: Inputs, before?: Reading): Reading {
  const machine = new WordMachine(parts, wires);
  for (const [pin, value] of Object.entries(before?.values ?? {})) if (pin.includes('.')) machine.set(pin, value);
  for (const p of parts) if (isSource(p.kind)) machine.set(`${p.id}.out`, Number(inputs[p.id] ?? 0));
  machine.settle();
  return machine.read();
}
