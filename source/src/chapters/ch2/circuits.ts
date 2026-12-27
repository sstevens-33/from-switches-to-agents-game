// Chapter 2's boards, tests and answers. Data only, so unit tests can check every puzzle.
import type { CircuitPuzzle } from '../../board/activity';
import type { Board } from '../../board/board';
import type { Workshop } from '../../board/inside';
import type { PlacedPart, Theme } from '../../board/parts';
import { text, type Ctx } from '../../engine/pixel';
import { settle, toBits, toNumber, type Circuit, type Inputs, type Row, type Values, type Wire } from '../../sim/circuit';
import { OPS, type Control } from '../../sim/cpu';
import * as one from '../ch1/circuits';

/** Steel racks and a green glass tube. */
export const THEME: Theme = { dark: '#0c1417', mid: '#2c4550', metal: '#9fb6ae', light: '#cdffb4' };

const part = (id: string, kind: string, x: number, y: number, name: string, extra: Partial<PlacedPart> = {}): PlacedPart => ({
  id,
  kind,
  x,
  y,
  name,
  ...extra,
});
const logic = (parts: PlacedPart[], fixed: Wire[] = []): Circuit<PlacedPart> => ({ level: 'logic', parts, fixed });
const LAMP = [{ id: 'lamp', label: 'lamp' }];
const lampRow = (does: string, set: Row['set'], lamp: boolean): Row => ({ does, set, want: { lamp } });

// ---- A loop that holds ----

export const keep: CircuitPuzzle = {
  circuit: logic([
    part('P', 'push', 40, 76, 'Button', { label: 'BUTTON' }),
    part('or', 'or', 132, 72, 'OR'),
    part('lamp', 'output', 248, 72, 'Lamp'),
  ]),
  inOrder: true,
  inputs: [],
  outputs: LAMP,
  rows: [
    lampRow('Wait', { P: false }, false),
    lampRow('Hold the button', { P: true }, true),
    lampRow('Let go', { P: false }, true),
  ],
  solution: [
    ['P.out', 'or.a'],
    ['or.out', 'or.b'],
    ['or.out', 'lamp.in'],
  ],
};

export const latch: CircuitPuzzle = {
  circuit: logic([
    part('SET', 'pushRest1', 32, 40, 'SET button', { label: 'SET' }),
    part('CLEAR', 'pushRest1', 32, 120, 'CLEAR button', { label: 'CLEAR' }),
    part('n1', 'nand', 132, 40, 'NAND 1'),
    part('n2', 'nand', 132, 116, 'NAND 2'),
    part('lamp', 'output', 256, 40, 'Lamp'),
  ]),
  inOrder: true,
  inputs: [],
  outputs: LAMP,
  rows: [
    lampRow('Hold SET', { SET: false, CLEAR: true }, true),
    lampRow('Let go', { SET: true }, true),
    lampRow('Hold CLEAR', { CLEAR: false }, false),
    lampRow('Let go', { CLEAR: true }, false),
    lampRow('Hold SET', { SET: false }, true),
    lampRow('Let go', { SET: true }, true),
  ],
  solution: [
    ['SET.out', 'n1.a'],
    ['CLEAR.out', 'n2.b'],
    ['n1.out', 'n2.a'],
    ['n2.out', 'n1.b'],
    ['n1.out', 'lamp.in'],
  ],
};

export const bit: CircuitPuzzle = {
  circuit: logic(
    [
      part('D', 'input', 28, 36, 'Data switch D', { label: 'D' }),
      part('COPY', 'push', 24, 124, 'COPY button', { label: 'COPY' }),
      part('not', 'not', 76, 76, 'NOT'),
      part('n1', 'nand', 136, 32, 'NAND 1'),
      part('n2', 'nand', 136, 104, 'NAND 2'),
      part('latch', 'latch', 208, 56, 'Latch'),
      part('lamp', 'output', 284, 64, 'Lamp'),
    ],
    [['latch.q', 'lamp.in']],
  ),
  inOrder: true,
  inputs: [],
  outputs: LAMP,
  rows: [
    lampRow('D to 1, hold COPY', { D: true, COPY: true }, true),
    lampRow('Let go of COPY', { COPY: false }, true),
    lampRow('D to 0', { D: false }, true),
    lampRow('Hold COPY', { COPY: true }, false),
    lampRow('Let go of COPY', { COPY: false }, false),
    lampRow('D to 1', { D: true }, false),
  ],
  solution: [
    ['D.out', 'n1.a'],
    ['COPY.out', 'n1.b'],
    ['D.out', 'not.a'],
    ['not.out', 'n2.a'],
    ['COPY.out', 'n2.b'],
    ['n1.out', 'latch.set'],
    ['n2.out', 'latch.clear'],
  ],
};

/** Inside a cell. Ready-made: the player looks, but never has to build it. */
const cell: Circuit<PlacedPart> = logic(
  [
    part('D', 'input', 24, 36, 'Digit coming in', { label: 'D' }),
    part('BEAT', 'crank', 12, 104, 'Beat'),
    part('not', 'not', 64, 76, 'NOT'),
    part('first', 'bit', 132, 32, 'First bit'),
    part('second', 'bit', 212, 40, 'Second bit'),
    part('lamp', 'output', 284, 48, 'Lamp'),
  ],
  [
    ['D.out', 'first.d'],
    ['BEAT.out', 'not.a'],
    ['not.out', 'first.copy'],
    ['first.q', 'second.d'],
    ['BEAT.out', 'second.copy'],
    ['second.q', 'lamp.in'],
  ],
);

// ---- On the beat ----

const places = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => `${prefix}${i}`);
export const D8 = places('D', 8);
export const Q8 = places('Q', 8);
const number = (does: string, n: number, want: number, turn?: string): Row => ({ does, set: toBits(D8, n), want: toBits(Q8, want), turn });

/** Writes the switches and lamps as ordinary numbers beside them. */
const registerMargin = (ctx: Ctx, board: Board): void => {
  const { on } = board.reading;
  for (const [name, bits, y] of [['IN', D8, 28], ['HELD', Q8, 128]] as const) {
    text(ctx, THEME.metal, name, 28, y, { align: 'center' });
    text(ctx, THEME.light, String(toNumber(bits, on)), 28, y + 11, { align: 'center' });
  }
};

export const register: CircuitPuzzle = {
  circuit: logic(
    [
      part('crank', 'crank', 12, 72, 'Crank'),
      ...D8.flatMap((_, i) => {
        const x = 60 + (7 - i) * 32;
        const worth = String(2 ** i);
        return [
          part(`D${i}`, 'inputV', x + 4, 28, `Switch, worth ${worth}`, { label: worth }),
          part(`c${i}`, 'cell', x, 72, `Cell ${worth}`),
          part(`Q${i}`, 'outputV', x + 4, 124, `Lamp ${worth}`),
        ];
      }),
    ],
    D8.flatMap((_, i): Wire[] => [
      [`D${i}.out`, `c${i}.d`],
      [`c${i}.q`, `Q${i}.in`],
    ]),
  ),
  inOrder: true,
  inputs: [],
  outputs: [{ id: 'Q0', label: 'cells' }],
  rows: [
    number("57, don't turn", 57, 0),
    number('Turn the crank', 57, 57, 'crank'),
    number("198, don't turn", 198, 57),
    number('Turn the crank', 198, 198, 'crank'),
  ],
  numbers: { read: Q8 },
  start: toBits(D8, 57),
  solution: D8.map((_, i) => ['crank.out', `c${i}.beat`] as const),
  helper: { after: 3, says: 'I see the pattern. I will do the other five.' },
  paint: registerMargin,
};

const slip = (n: number, want: number): Row => ({ does: `Slip ${n}, turn`, set: { cards: n }, turn: 'crank', want: { screen: want } });

export const total: CircuitPuzzle = {
  circuit: {
    level: 'word',
    parts: [
      part('cards', 'cards', 16, 80, 'Order slips', { cards: [57, 75, 40] }),
      part('adder', 'adder8', 100, 60, 'Adder'),
      part('reg', 'reg8', 188, 64, 'Register'),
      part('screen', 'screen', 264, 104, 'Screen'),
      part('crank', 'crank', 136, 128, 'Crank'),
    ],
    fixed: [['crank.out', 'reg.beat']],
  },
  inOrder: true,
  inputs: [],
  outputs: [{ id: 'screen', label: 'screen' }],
  rows: [slip(57, 57), slip(75, 132), slip(40, 172)],
  solution: [
    ['cards.out', 'adder.b'],
    ['adder.sum', 'reg.d'],
    ['reg.q', 'adder.a'],
    ['reg.q', 'screen.in'],
  ],
};

// ---- Numbered boxes ----

const PICK = [0, 1, 2, 3].map((n) => ({ twos: n >= 2, ones: n % 2 === 1 }));

export const pick: CircuitPuzzle = {
  circuit: logic(
    [
      part('twos', 'input', 32, 36, 'Switch, worth 2', { label: '2S' }),
      part('ones', 'input', 32, 108, 'Switch, worth 1', { label: '1S' }),
      part('not2', 'not', 76, 56, 'NOT 2s'),
      part('not1', 'not', 76, 128, 'NOT 1s'),
      ...PICK.flatMap((_, n) => [
        part(`and${n}`, 'and', 188, 12 + n * 40, `AND ${n}`),
        part(`b${n}`, 'output', 272, 12 + n * 40, `Box ${n} lamp`, { label: `${n}` }),
      ]),
    ],
    [
      ['twos.out', 'not2.a'],
      ['ones.out', 'not1.a'],
      ...PICK.map((_, n) => [`and${n}.out`, `b${n}.in`] as const),
    ],
  ),
  inputs: [
    { id: 'twos', label: '2s' },
    { id: 'ones', label: '1s' },
  ],
  outputs: PICK.map((_, n) => ({ id: `b${n}`, label: `${n}` })),
  rows: PICK.map((set, n) => ({ set, want: Object.fromEntries(PICK.map((_, k) => [`b${k}`, k === n])) })),
  solution: PICK.flatMap(({ twos, ones }, n): Wire[] => [
    [twos ? 'twos.out' : 'not2.out', `and${n}.a`],
    [ones ? 'ones.out' : 'not1.out', `and${n}.b`],
  ]),
  helper: { after: 6, says: 'One box left. I know how this ends.' },
};

// ---- An instruction as a number ----

export const WHERE = places('W', 5);
export const WHAT = places('O', 3);
export const CODE = [...WHERE, ...WHAT];

export const codeBoard: Circuit<PlacedPart> = logic(
  CODE.map((id, i) =>
    part(id, 'inputV', i >= 5 ? 88 - (i - 5) * 28 : 256 - i * 28, 44, `${i >= 5 ? 'What' : 'Where'}, worth ${2 ** (i >= 5 ? i - 5 : i)}`, {
      label: String(2 ** (i >= 5 ? i - 5 : i)),
    }),
  ),
);

// ---- The control unit ----

const LINES = [
  { id: 'aTakes', label: 'A TAKES', name: 'A takes lamp' },
  { id: 'fromAdder', label: 'ADDER', name: 'Adder lamp' },
  { id: 'minus', label: 'MINUS', name: 'Minus lamp' },
  { id: 'boxTakes', label: 'BOX TAKES', name: 'Box takes lamp' },
] as const;
const CODES = ['C0', 'C1', 'C2'] as const;
const opRow = (op: string, on: readonly string[]): Row => ({
  does: op,
  set: toBits(CODES, OPS.indexOf(op as (typeof OPS)[number])),
  want: Object.fromEntries(LINES.map(({ id }) => [id, on.includes(id)])),
});

export const control: CircuitPuzzle = {
  circuit: logic(
    [
      part('C2', 'input', 28, 48, 'Code digit, worth 4', { label: '4' }),
      part('C1', 'input', 28, 80, 'Code digit, worth 2', { label: '2' }),
      part('C0', 'input', 28, 112, 'Code digit, worth 1', { label: '1' }),
      part('codes', 'codes', 64, 20, 'Code reader'),
      part('or1', 'or', 156, 72, 'OR 1'),
      part('or2', 'or', 212, 24, 'OR 2'),
      ...LINES.map(({ id, label, name }, i) => part(id, 'output', 272, 12 + i * 40, name, { label })),
    ],
    CODES.map((id) => [`${id}.out`, `codes.${id.toLowerCase()}`] as const),
  ),
  inputs: [],
  outputs: LINES.map(({ id, name }) => ({ id, label: name.replace(' lamp', '') })),
  rows: [
    opRow('LOAD', ['aTakes']),
    opRow('STORE', ['boxTakes']),
    opRow('ADD', ['aTakes', 'fromAdder']),
    opRow('SUB', ['aTakes', 'fromAdder', 'minus']),
  ],
  start: toBits(CODES, 1),
  solution: [
    ['codes.o2', 'boxTakes.in'],
    ['codes.o4', 'minus.in'],
    ['codes.o3', 'or1.a'],
    ['codes.o4', 'or1.b'],
    ['or1.out', 'fromAdder.in'],
    ['codes.o1', 'or2.a'],
    ['or1.out', 'or2.b'],
    ['or2.out', 'aTakes.in'],
  ],
};

/** Reads the player's control wiring into something the CPU can use. */
export function controlFrom(wires: readonly Wire[]): Control {
  const settings = new Map(
    OPS.map((op, code) => {
      const { on } = settle(control.circuit, wires, toBits(CODES, code));
      return [op, { aTakes: on.aTakes, fromAdder: on.fromAdder, minus: on.minus, boxTakes: on.boxTakes }];
    }),
  );
  return (op) => settings.get(op)!;
}

// ---- What is inside each box ----

const bits = (ids: readonly string[], value = 0): Values => toBits(ids, value);
/** Writing a number into a register board: set it, turn, and let the crank come to rest. */
const store = (value = 0): Inputs[] => [
  { ...bits(D8, value), crank: false },
  { crank: true },
  { crank: false },
];
const registerInside = {
  title: 'Register',
  step: '2.register',
  circuit: register.circuit,
  solution: register.solution,
  ins: [],
  paint: registerMargin,
};
const adderInside = {
  title: 'Adder',
  step: '1.chain',
  circuit: one.chain.circuit,
  solution: one.chain.solution,
  ins: [],
  paint: one.margin8,
};
const both = ([a = 0, b = 0]: readonly number[]) => ({ ...bits(one.A8, a), ...bits(one.B8, b) });

export const WORKSHOP: Workshop = {
  ...one.WORKSHOP,
  latch: {
    title: 'Latch',
    step: '2.latch',
    circuit: latch.circuit,
    solution: latch.solution,
    ins: ['SET', 'CLEAR'],
    recall: ([q]) => [{ SET: !q, CLEAR: q === 1 }],
  },
  bit: {
    title: 'One bit',
    step: '2.bit',
    circuit: bit.circuit,
    solution: bit.solution,
    ins: ['D', 'COPY'],
    recall: ([q]): Inputs[] => [{ D: q === 1, COPY: true }, { COPY: false }],
  },
  cell: {
    title: 'Cell',
    circuit: cell,
    solution: [],
    ins: ['D', 'BEAT'],
    recall: ([q]): Inputs[] => [{ D: q === 1, BEAT: false }, { BEAT: true }, { BEAT: false }],
    note: 'Two bits take turns, so a number moves one place per beat and never races ahead.',
  },
  reg8: {
    ...registerInside,
    set: ([d = 0, beat = 0]) => ({ ...bits(D8, d), crank: beat === 1 }),
    recall: ([q]) => store(q),
  },
  adder8: { ...adderInside, set: both },
  // The parts of the finished machine. The value they hold comes in as the only number.
  accumulator: { ...registerInside, title: 'A', set: () => ({}), recall: ([q]) => store(q) },
  instruction: { ...registerInside, title: 'Instruction', set: () => ({}), recall: ([q]) => store(q) },
  lineCounter: {
    ...registerInside,
    title: 'Line counter',
    set: () => ({}),
    recall: ([q]) => store(q),
    note: 'It only needs five of the eight cells.',
  },
  adderBox: { ...adderInside, set: both, note: "To subtract, it uses the trick from chapter 1's challenge." },
  tube: {
    title: 'Picking a box',
    step: '2.pick',
    circuit: pick.circuit,
    solution: pick.solution,
    ins: [],
    set: ([box = 0]) => ({ twos: (box & 2) !== 0, ones: (box & 1) !== 0 }),
    note: 'This picks from 4 boxes. The tube picks from 32 the same way. Each lamp here opens one box.',
  },
};
for (const puzzle of [keep, latch, bit, register, total, pick, control]) puzzle.workshop = WORKSHOP;
