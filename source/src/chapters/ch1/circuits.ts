// Chapter 1's boards, tests and answers. Data only, so unit tests can check every puzzle.
import type { CircuitPuzzle } from '../../board/activity';
import type { Board } from '../../board/board';
import type { Workshop } from '../../board/inside';
import type { PlacedPart, Theme } from '../../board/parts';
import { text, type Ctx } from '../../engine/pixel';
import { toBits, toNumber, type Circuit, type Row, type Wire } from '../../sim/circuit';

/** Brass, wood and lamplight. */
export const THEME: Theme = { dark: '#1d110c', mid: '#65391f', metal: '#d1963f', light: '#ffeab3' };

const part = (id: string, kind: string, x: number, y: number, name: string, extra: Partial<PlacedPart> = {}): PlacedPart => ({
  id,
  kind,
  x,
  y,
  name,
  ...extra,
});

/** Every on and off pattern of the inputs, with what the outputs should do. */
const table = (inputs: readonly string[], want: (...on: boolean[]) => Record<string, boolean>): Row[] =>
  Array.from({ length: 2 ** inputs.length }, (_, n) => {
    const on = inputs.map((_, i) => ((n >> (inputs.length - 1 - i)) & 1) === 1);
    return { set: Object.fromEntries(inputs.map((id, i) => [id, on[i]!])), want: want(...on) };
  });

// ---- One switch, one lamp ----

export const loop: CircuitPuzzle = {
  circuit: {
    level: 'electric',
    parts: [
      part('battery', 'battery', 28, 60, 'Battery'),
      part('S', 'smallSwitch', 136, 28, 'Switch', { label: 'SWITCH' }),
      part('lamp', 'lamp', 248, 76, 'Lamp'),
    ],
    fixed: [],
  },
  words: true,
  inputs: [{ id: 'S', label: 'Switch' }],
  outputs: [{ id: 'lamp', label: 'lamp' }],
  rows: table(['S'], (s) => ({ lamp: s! })),
  startHere: ['battery.plus', 'S.a'],
  solution: [
    ['battery.plus', 'S.a'],
    ['S.b', 'lamp.a'],
    ['lamp.b', 'battery.minus'],
  ],
};

export const relay: CircuitPuzzle = {
  circuit: {
    level: 'electric',
    parts: [
      part('battery', 'battery', 16, 44, 'Battery'),
      part('S', 'smallSwitch', 72, 108, 'Small switch', { label: 'SWITCH' }),
      part('R', 'relaySimple', 136, 44, 'Magnet switch'),
      part('sign', 'sign', 236, 28, 'Bakery sign'),
    ],
    fixed: [
      ['R.coilB', 'battery.minus'],
      ['sign.b', 'battery.minus'],
    ],
  },
  words: true,
  inputs: [{ id: 'S', label: 'Switch' }],
  outputs: [{ id: 'sign', label: 'sign' }],
  rows: table(['S'], (s) => ({ sign: s! })),
  demo: [['battery.plus', 'R.coilA']],
  solution: [
    ['battery.plus', 'S.a'],
    ['S.b', 'R.coilA'],
    ['battery.plus', 'R.arm'],
    ['R.on', 'sign.a'],
  ],
};

// ---- Both, either, not, and the relay NAND ----

/** A relay with its coil already wired to a switch, ready for the player to use its contacts. */
function unit(id: string, kind: string, x: number, y: number): { parts: PlacedPart[]; fixed: Wire[] } {
  return {
    parts: [
      part(`relay${id}`, kind, x, y, `Relay ${id}`, { label: id }),
      part(`plus${id}`, 'plus', x - 44, y + 56, `Coil ${id} plus post`),
      part(id, 'switch', x - 20, y + 52, `Switch ${id}`, { label: id }),
      part(`minus${id}`, 'minus', x + 52, y + 56, `Coil ${id} minus post`),
    ],
    fixed: [
      [`plus${id}.p`, `${id}.a`],
      [`${id}.b`, `relay${id}.coilA`],
      [`relay${id}.coilB`, `minus${id}.p`],
    ],
  };
}

function contactBoard(units: ReturnType<typeof unit>[], plus: PlacedPart, lamp: PlacedPart, minus: PlacedPart): Circuit<PlacedPart> {
  return {
    level: 'electric',
    parts: [...units.flatMap((u) => u.parts), plus, lamp, minus],
    fixed: [...units.flatMap((u) => u.fixed), ['lamp.b', 'minus.p']],
  };
}

const AB = [
  { id: 'A', label: 'A' },
  { id: 'B', label: 'B' },
];
const LAMP = [{ id: 'lamp', label: 'lamp' }];

const stacked = (kind: string) =>
  contactBoard(
    [unit('A', kind, 128, 12), unit('B', kind, 128, 100)],
    part('plus', 'plus', 12, 76, 'Plus post'),
    part('lamp', 'lamp', 244, 56, 'Lamp'),
    part('minus', 'minus', 284, 76, 'Minus post'),
  );

export const and: CircuitPuzzle = {
  circuit: contactBoard(
    [unit('A', 'relaySimple', 72, 52), unit('B', 'relaySimple', 192, 52)],
    part('plus', 'plus', 12, 60, 'Plus post'),
    part('lamp', 'lamp', 272, 44, 'Lamp'),
    part('minus', 'minus', 288, 96, 'Minus post', { face: 'up' }),
  ),
  words: true,
  inputs: AB,
  outputs: LAMP,
  rows: table(['A', 'B'], (a, b) => ({ lamp: a! && b! })),
  solution: [
    ['plus.p', 'relayA.arm'],
    ['relayA.on', 'relayB.arm'],
    ['relayB.on', 'lamp.a'],
  ],
};

export const or: CircuitPuzzle = {
  circuit: stacked('relaySimple'),
  words: true,
  inputs: AB,
  outputs: LAMP,
  rows: table(['A', 'B'], (a, b) => ({ lamp: a! || b! })),
  solution: [
    ['plus.p', 'relayA.arm'],
    ['plus.p', 'relayB.arm'],
    ['relayA.on', 'lamp.a'],
    ['relayB.on', 'lamp.a'],
  ],
};

export const not: CircuitPuzzle = {
  circuit: contactBoard(
    [unit('A', 'relay', 116, 48)],
    part('plus', 'plus', 20, 56, 'Plus post'),
    part('lamp', 'lamp', 232, 36, 'Lamp'),
    part('minus', 'minus', 276, 56, 'Minus post'),
  ),
  words: true,
  inputs: [AB[0]!],
  outputs: LAMP,
  rows: table(['A'], (a) => ({ lamp: !a })),
  solution: [
    ['plus.p', 'relayA.arm'],
    ['relayA.off', 'lamp.a'],
  ],
};

export const nand: CircuitPuzzle = {
  ...or,
  circuit: stacked('relay'),
  rows: table(['A', 'B'], (a, b) => ({ lamp: !(a && b) })),
  solution: [
    ['plus.p', 'relayA.arm'],
    ['plus.p', 'relayB.arm'],
    ['relayA.off', 'lamp.a'],
    ['relayB.off', 'lamp.a'],
  ],
};

// ---- From NAND to everything ----

const input = (id: string, x: number, y: number, name = `Switch ${id}`) => part(id, 'input', x, y, name, { label: id });
const nandAt = (n: number, x: number, y: number) => part(`n${n}`, 'nand', x, y, `NAND ${n}`);
const logic = (...parts: PlacedPart[]): Circuit<PlacedPart> => ({ level: 'logic', parts, fixed: [] });
const lampAt = (x: number, y: number) => part('lamp', 'output', x, y, 'Lamp');

export const nandNot: CircuitPuzzle = {
  circuit: logic(input('A', 32, 76), nandAt(1, 136, 44), nandAt(2, 136, 104), lampAt(264, 72)),
  inputs: [AB[0]!],
  outputs: LAMP,
  rows: table(['A'], (a) => ({ lamp: !a })),
  solution: [
    ['A.out', 'n1.a'],
    ['A.out', 'n1.b'],
    ['n1.out', 'lamp.in'],
  ],
};

export const nandAnd: CircuitPuzzle = {
  circuit: logic(
    input('A', 32, 52),
    input('B', 32, 108),
    nandAt(1, 92, 76),
    nandAt(2, 176, 40),
    nandAt(3, 176, 112),
    lampAt(272, 72),
  ),
  inputs: AB,
  outputs: LAMP,
  rows: and.rows,
  solution: [
    ['A.out', 'n1.a'],
    ['B.out', 'n1.b'],
    ['n1.out', 'n2.a'],
    ['n1.out', 'n2.b'],
    ['n2.out', 'lamp.in'],
  ],
};

export const nandOr: CircuitPuzzle = {
  circuit: logic(
    input('A', 32, 44),
    input('B', 32, 116),
    nandAt(1, 100, 40),
    nandAt(2, 100, 112),
    nandAt(3, 188, 76),
    lampAt(272, 76),
  ),
  inputs: AB,
  outputs: LAMP,
  rows: or.rows,
  solution: [
    ['A.out', 'n1.a'],
    ['A.out', 'n1.b'],
    ['B.out', 'n2.a'],
    ['B.out', 'n2.b'],
    ['n1.out', 'n3.a'],
    ['n2.out', 'n3.b'],
    ['n3.out', 'lamp.in'],
  ],
};

// ---- Counting ----

const COUNT_X = [116, 84, 52, 20];
export const COUNT_BITS = ['P0', 'P1', 'P2', 'P3'] as const;

export const countBoard: Circuit<PlacedPart> = {
  level: 'logic',
  parts: COUNT_BITS.flatMap((id, i) => [
    part(id, 'inputV', COUNT_X[i]!, 44, `Switch ${4 - i} from the left`),
    part(`L${i}`, 'outputV', COUNT_X[i]!, 100, `Lamp ${4 - i} from the left`),
  ]),
  fixed: COUNT_BITS.map((id, i) => [`${id}.out`, `L${i}.in`] as const),
};

const TWO_LAMPS = [
  { id: 'twos', label: '2s' },
  { id: 'ones', label: '1s' },
];

export const half: CircuitPuzzle = {
  circuit: logic(
    input('A', 24, 40),
    input('B', 24, 100),
    part('or', 'or', 96, 20, 'OR'),
    part('nand', 'nand', 96, 64, 'NAND'),
    part('and1', 'and', 184, 40, 'AND 1'),
    part('and2', 'and', 184, 124, 'AND 2'),
    part('ones', 'output', 276, 40, '1s lamp', { label: '1S' }),
    part('twos', 'output', 276, 124, '2s lamp', { label: '2S' }),
  ),
  inputs: AB,
  outputs: TWO_LAMPS,
  rows: table(['A', 'B'], (a, b) => ({ ones: a !== b, twos: a! && b! })),
  solution: [
    ['A.out', 'and2.a'],
    ['B.out', 'and2.b'],
    ['and2.out', 'twos.in'],
    ['A.out', 'or.a'],
    ['B.out', 'or.b'],
    ['A.out', 'nand.a'],
    ['B.out', 'nand.b'],
    ['or.out', 'and1.a'],
    ['nand.out', 'and1.b'],
    ['and1.out', 'ones.in'],
  ],
};

export const full: CircuitPuzzle = {
  circuit: logic(
    input('A', 24, 32),
    input('B', 24, 72),
    input('C', 24, 128, 'Carry in'),
    part('half1', 'half', 84, 32, 'Half adder 1'),
    part('half2', 'half', 168, 48, 'Half adder 2'),
    part('or', 'or', 232, 120, 'OR'),
    part('ones', 'output', 284, 48, '1s lamp', { label: '1S' }),
    part('twos', 'output', 284, 120, '2s lamp', { label: '2S' }),
  ),
  inputs: [...AB, { id: 'C', label: 'C' }],
  outputs: TWO_LAMPS,
  rows: table(['A', 'B', 'C'], (...on) => {
    const count = on.filter(Boolean).length;
    return { ones: count % 2 === 1, twos: count >= 2 };
  }),
  solution: [
    ['A.out', 'half1.a'],
    ['B.out', 'half1.b'],
    ['half1.sum', 'half2.a'],
    ['C.out', 'half2.b'],
    ['half2.sum', 'ones.in'],
    ['half1.carry', 'or.a'],
    ['half2.carry', 'or.b'],
    ['or.out', 'twos.in'],
  ],
};

// ---- The adder ----

const places = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => `${prefix}${i}`);
export const A8 = places('A', 8);
export const B8 = places('B', 8);
export const S8 = places('S', 8);

const adder8: Circuit<PlacedPart> = {
  level: 'logic',
  parts: A8.flatMap((_, i) => {
    const x = 28 + (7 - i) * 36;
    const worth = String(2 ** i);
    return [
      part(`A${i}`, 'inputV', x, 28, `A, worth ${worth}`, { label: worth }),
      part(`B${i}`, 'inputV', x + 16, 56, `B, worth ${worth}`),
      part(`add${i}`, 'fullV', x + 4, 96, `Adder ${worth}`),
      part(`S${i}`, 'outputV', x + 8, 136, `Sum lamp ${worth}`),
    ];
  }),
  fixed: A8.flatMap((_, i): Wire[] => [
    [`A${i}.out`, `add${i}.a`],
    [`B${i}.out`, `add${i}.b`],
    [`add${i}.sum`, `S${i}.in`],
  ]),
};

const carries = (count: number): Wire[] =>
  Array.from({ length: count - 1 }, (_, i) => [`add${i}.cout`, `add${i + 1}.cin`] as const);

const sum = (a: number, b: number): Row => ({ set: { ...toBits(A8, a), ...toBits(B8, b) }, want: toBits(S8, a + b) });

/** Writes the switches and lamps as ordinary numbers in the left margin. */
const margin = (a: readonly string[], b: readonly string[], s: readonly string[], ys: readonly number[]) =>
  (ctx: Ctx, board: Board): void => {
    const { on } = board.reading;
    [['A', a], ['B', b], ['=', s]].forEach(([name, bits], i) => {
      text(ctx, THEME.metal, name as string, 14, ys[i]!, { align: 'center' });
      text(ctx, THEME.light, String(toNumber(bits as string[], on)), 14, ys[i]! + 10, { align: 'center' });
    });
  };
export const margin8 = margin(A8, B8, S8, [28, 58, 138]);

export const PENN_ORDER = { rolls: 57, loaves: 75 };

export const chain: CircuitPuzzle = {
  circuit: adder8,
  inputs: [],
  outputs: [],
  rows: [sum(1, 1), sum(3, 1), sum(PENN_ORDER.rolls, PENN_ORDER.loaves), sum(127, 1), sum(200, 55)],
  numbers: { label: (row) => `${toNumber(A8, row.set)} + ${toNumber(B8, row.set)}`, read: S8 },
  start: { ...toBits(A8, PENN_ORDER.rolls), ...toBits(B8, PENN_ORDER.loaves) },
  solution: carries(8),
  helper: { after: 3, says: "You have the pattern. I'll solder the rest." },
  paint: margin8,
};

// ---- Challenges ----

export const xor: CircuitPuzzle = {
  circuit: logic(
    input('A', 32, 44),
    input('B', 32, 116),
    nandAt(1, 88, 80),
    nandAt(2, 152, 36),
    nandAt(3, 152, 120),
    nandAt(4, 212, 80),
    lampAt(276, 80),
  ),
  inputs: AB,
  outputs: LAMP,
  rows: table(['A', 'B'], (a, b) => ({ lamp: a !== b })),
  solution: [
    ['A.out', 'n1.a'],
    ['B.out', 'n1.b'],
    ['A.out', 'n2.a'],
    ['n1.out', 'n2.b'],
    ['n1.out', 'n3.a'],
    ['B.out', 'n3.b'],
    ['n2.out', 'n4.a'],
    ['n3.out', 'n4.b'],
    ['n4.out', 'lamp.in'],
  ],
};

const A4 = places('A', 4);
const B4 = places('B', 4);
const S4 = places('S', 4);
const signed = (a: number, b: number, sub: boolean): Row => ({
  set: { ...toBits(A4, a), ...toBits(B4, b), SUB: sub },
  want: toBits(S4, sub ? a - b : a + b),
});

export const subtract: CircuitPuzzle = {
  circuit: {
    level: 'logic',
    parts: [
      ...A4.flatMap((_, i) => {
        const x = 32 + (3 - i) * 64;
        const worth = String(2 ** i);
        return [
          part(`A${i}`, 'inputV', x, 24, `A, worth ${worth}`, { label: 'A' }),
          part(`B${i}`, 'inputV', x + 24, 24, `B, worth ${worth}`, { label: 'B' }),
          part(`x${i}`, 'xorV', x + 28, 68, `XOR ${worth}`),
          part(`add${i}`, 'fullV', x + 20, 112, `Adder ${worth}`),
          part(`S${i}`, 'outputV', x + 24, 148, `Answer lamp ${worth}`),
        ];
      }),
      part('SUB', 'inputV', 296, 24, 'SUB switch', { label: 'SUB' }),
    ],
    fixed: [
      ...A4.flatMap((_, i): Wire[] => [
        [`A${i}.out`, `add${i}.a`],
        [`B${i}.out`, `x${i}.a`],
        [`add${i}.sum`, `S${i}.in`],
      ]),
      ...carries(4),
    ],
  },
  inputs: [],
  outputs: [],
  rows: [signed(5, 6, false), signed(9, 4, true), signed(7, 7, true), signed(12, 5, true)],
  numbers: {
    label: (row) => `${toNumber(A4, row.set)} ${row.set.SUB ? '-' : '+'} ${toNumber(B4, row.set)}`,
    read: S4,
  },
  start: { ...toBits(A4, 9), ...toBits(B4, 4), SUB: true },
  solution: [
    ...A4.map((_, i) => [`x${i}.out`, `add${i}.b`] as const),
    ...A4.map((_, i) => ['SUB.out', `x${i}.b`] as const),
    ['SUB.out', 'add0.cin'],
  ],
  paint: margin(A4, B4, S4, [28, 60, 148]),
};

// ---- What is inside each box ----

const inside = (title: string, step: string, { circuit, solution }: CircuitPuzzle, ins: string[]) => ({
  title,
  step,
  circuit,
  solution,
  ins,
});

export const WORKSHOP: Workshop = {
  nand: inside('NAND', '1.nand', nand, ['A', 'B']),
  not: inside('NOT', '1.nand-not', nandNot, ['A']),
  and: inside('AND', '1.nand-and', nandAnd, ['A', 'B']),
  or: inside('OR', '1.nand-or', nandOr, ['A', 'B']),
  xor: inside('XOR', '1.xor', xor, ['A', 'B']),
  half: inside('Half adder', '1.half', half, ['A', 'B']),
  full: inside('Adder', '1.full', full, ['A', 'B', 'C']),
};
for (const puzzle of [nandNot, nandAnd, nandOr, half, full, chain, xor, subtract]) puzzle.workshop = WORKSHOP;
