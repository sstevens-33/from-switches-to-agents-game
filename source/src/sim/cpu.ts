import type { Part, Wire } from './circuit';
import { BOXES, WORDS, WordMachine, type WordDef } from './words';

/** Three bits make eight instructions. An empty box is 0, which stops the machine. */
export const OPS = ['HALT', 'LOAD', 'STORE', 'ADD', 'SUB', 'JUMP', 'JUMP0', 'OUT'] as const;
export type Op = (typeof OPS)[number];
export const needsBox = (op: Op): boolean => op !== 'HALT' && op !== 'OUT';

export const encode = (op: Op, box = 0): number => (OPS.indexOf(op) << 5) | (box & (BOXES - 1));
export const decode = (byte: number): { op: Op; box: number } => ({ op: OPS[(byte >> 5) & 7]!, box: byte & (BOXES - 1) });
export const spell = (byte: number): string => {
  const { op, box } = decode(byte);
  return needsBox(op) ? `${op} ${box}` : op;
};

/** The wires that open and close paths. One beat, one setting. */
export interface Signals {
  /** Bring the box at the line counter into the instruction register, and move the counter on. */
  fetch?: boolean;
  /** A takes what is waiting at its door. */
  aTakes?: boolean;
  /** What waits at A's door is the adder's answer. Otherwise it is the box. */
  fromAdder?: boolean;
  minus?: boolean;
  /** The box takes what A holds. */
  boxTakes?: boolean;
  jump?: boolean;
  print?: boolean;
  stop?: boolean;
}
const NAMES = ['fetch', 'aTakes', 'fromAdder', 'minus', 'boxTakes', 'jump', 'print', 'stop'] as const;

/** The four lines the player wires in chapter 2: which paths open for each instruction. */
export type Control = (op: Op) => Pick<Signals, 'aTakes' | 'fromAdder' | 'minus' | 'boxTakes'>;
export const usualControl: Control = (op) => ({
  aTakes: op === 'LOAD' || op === 'ADD' || op === 'SUB',
  fromAdder: op === 'ADD' || op === 'SUB',
  minus: op === 'SUB',
  boxTakes: op === 'STORE',
});

/** The control unit: reads the instruction and the beat, and says which paths open. */
const controlUnit = (control: Control, byHand: () => Signals | null): WordDef => ({
  ins: { op: 3, doing: 1, zero: 1 },
  outs: Object.fromEntries([...NAMES, 'takeLine'].map((n) => [n, 1])),
  run: ([code, doing, zero]) => {
    const op = OPS[code!]!;
    const s: Signals = byHand() ?? (doing
      ? { ...control(op), jump: op === 'JUMP' || (op === 'JUMP0' && zero === 1), print: op === 'OUT', stop: op === 'HALT' }
      : { fetch: true });
    return [...NAMES.map((n) => (s[n] ? 1 : 0)), s.fetch || s.jump ? 1 : 0];
  },
});

const part = (id: string, kind: string): Part => ({ id, kind });

/** The whole CPU as a circuit: parts and wires, run by the same simulator as the boards. */
export const CPU_PARTS: readonly Part[] = [
  part('beat', 'crank'),
  part('line', 'take5'),
  part('next', 'next5'),
  part('lineDoor', 'choose5'),
  part('instruction', 'take8'),
  part('split', 'split'),
  part('boxDoor', 'choose5'),
  part('memory', 'memory'),
  part('a', 'take8'),
  part('adder', 'addsub8'),
  part('aDoor', 'choose8'),
  part('zero', 'isZero'),
  /** 0 on the beat that fetches, 1 on the beat that does. */
  part('doing', 'reg1'),
  part('flip', 'not1'),
  part('control', 'control'),
];

export const CPU_WIRES: readonly Wire[] = [
  ['line.q', 'next.a'],
  ['next.sum', 'lineDoor.a'],
  ['split.box', 'lineDoor.b'],
  ['control.jump', 'lineDoor.pick'],
  ['lineDoor.out', 'line.d'],
  ['control.takeLine', 'line.take'],
  ['memory.q', 'instruction.d'],
  ['control.fetch', 'instruction.take'],
  ['instruction.q', 'split.all'],
  ['split.op', 'control.op'],
  ['doing.q', 'control.doing'],
  ['doing.q', 'flip.a'],
  ['flip.out', 'doing.d'],
  // While fetching, the line counter picks the box. While doing, the instruction does.
  ['split.box', 'boxDoor.a'],
  ['line.q', 'boxDoor.b'],
  ['control.fetch', 'boxDoor.pick'],
  ['boxDoor.out', 'memory.box'],
  ['a.q', 'memory.d'],
  ['control.boxTakes', 'memory.take'],
  ['a.q', 'adder.a'],
  ['memory.q', 'adder.b'],
  ['control.minus', 'adder.minus'],
  ['memory.q', 'aDoor.a'],
  ['adder.sum', 'aDoor.b'],
  ['control.fromAdder', 'aDoor.pick'],
  ['aDoor.out', 'a.d'],
  ['control.aTakes', 'a.take'],
  ['a.q', 'zero.a'],
  ['zero.out', 'control.zero'],
  ...['line', 'instruction', 'memory', 'a', 'doing'].map((id) => ['beat.out', `${id}.beat`] as const),
];

const NOT1: WordDef = { ins: { a: 1 }, outs: { out: 1 }, run: ([a]) => [a ? 0 : 1] };

/** What one beat did, for the picture and for messages. */
export interface Beat {
  signals: Signals;
  /** The box that was read or written. */
  box: number;
  /** The value that moved. */
  value: number;
}

export interface CpuState {
  values: Float64Array;
  tape: number[];
  stopped: boolean;
  beats: number;
}

/** Runs the CPU circuit, one beat at a time. */
export class Cpu {
  /** Every number printed by OUT. */
  tape: number[] = [];
  stopped = false;
  beats = 0;
  private readonly machine: WordMachine;
  private byHand: Signals | null = null;

  constructor(boxes: readonly number[], control: Control = usualControl) {
    const unit = controlUnit(control, () => this.byHand);
    this.machine = new WordMachine(CPU_PARTS, CPU_WIRES, (kind) =>
      kind === 'control' ? unit : kind === 'not1' ? NOT1 : WORDS[kind],
    );
    for (let i = 0; i < BOXES; i++) this.machine.set(`memory.#${i}`, (boxes[i] ?? 0) & 255);
    this.machine.settle();
  }

  get line(): number {
    return this.machine.get('line.q');
  }
  get instruction(): number {
    return this.machine.get('instruction.q');
  }
  get a(): number {
    return this.machine.get('a.q');
  }
  /** False on the beat that fetches, true on the beat that does. */
  get doing(): boolean {
    return this.machine.get('doing.q') === 1;
  }
  get answer(): number {
    return this.machine.get('adder.sum');
  }
  /** The box that is picked now, and what is in it. */
  get picked(): number {
    return this.machine.hear('memory.box');
  }
  get read(): number {
    return this.machine.get('memory.q');
  }
  get boxes(): number[] {
    return Array.from({ length: BOXES }, (_, i) => this.machine.get(`memory.#${i}`));
  }
  /** What the control unit is asking for now. */
  get signals(): Signals {
    return Object.fromEntries(NAMES.map((n) => [n, this.machine.get(`control.${n}`) === 1]));
  }

  /** One turn of the crank. The player can open the paths by hand instead of the control unit. */
  beat(byHand: Signals | null = null): Beat | null {
    if (this.stopped) return null;
    if (byHand) this.open(byHand);
    const { signals, picked: box } = this;
    const value = signals.boxTakes || signals.print ? this.a : signals.fromAdder ? this.answer : this.read;
    if (signals.print) this.tape.push(this.a);
    if (signals.stop) this.stopped = true;
    this.beats++;
    for (const up of [1, 0]) {
      this.machine.set('beat.out', up);
      this.machine.settle();
    }
    if (byHand) this.open(null);
    return { signals, box, value };
  }

  private open(paths: Signals | null): void {
    this.byHand = paths;
    this.machine.settle();
  }

  /** Runs to the end, or until it has clearly gone on too long. Returns false if it never stopped. */
  run(limit = 6000): boolean {
    while (!this.stopped && this.beats < limit) this.beat();
    return this.stopped;
  }

  keep(): CpuState {
    return { values: this.machine.values.slice(), tape: [...this.tape], stopped: this.stopped, beats: this.beats };
  }
  restore(state: CpuState): void {
    this.machine.values.set(state.values);
    this.tape = [...state.tape];
    this.stopped = state.stopped;
    this.beats = state.beats;
  }
}
