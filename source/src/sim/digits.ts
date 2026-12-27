// Handwritten digits on a small grid, a rule made of pixels, and one artificial neuron that learns.
import { dice } from './letters';

export const SIDE = 10;
export const CELLS = SIDE * SIDE;
/** How much ink is in each square, 0 to 1. */
export type Ink = readonly number[];

export type Hand = 'neat' | 'leaning' | 'small' | 'shaky';
export const HANDS: readonly Hand[] = ['neat', 'leaning', 'small', 'shaky'];

type Point = readonly [number, number];
const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number): Point[] =>
  Array.from({ length: 13 }, (_, i) => {
    const a = ((from + ((to - from) * i) / 12) * Math.PI) / 180;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as const;
  });

/** Pen strokes in a box one wide and one high. */
const STROKES: Record<number, readonly (readonly Point[])[]> = {
  0: [arc(0.5, 0.5, 0.36, 0.48, 0, 360)],
  2: [[...arc(0.5, 0.27, 0.34, 0.26, 190, 380), [0.15, 0.98], [0.88, 0.98]]],
  3: [[...arc(0.46, 0.26, 0.34, 0.25, 205, 450)], [...arc(0.46, 0.74, 0.38, 0.25, 270, 515)]],
  5: [[[0.82, 0.03], [0.24, 0.03], [0.2, 0.45]], arc(0.46, 0.69, 0.38, 0.29, 225, 505)],
  7: [[[0.14, 0.04], [0.86, 0.04], [0.4, 0.98]]],
  8: [arc(0.5, 0.26, 0.29, 0.24, 0, 360), arc(0.5, 0.74, 0.36, 0.25, 0, 360)],
  9: [arc(0.5, 0.29, 0.32, 0.27, 0, 360), [[0.82, 0.29], [0.76, 0.7], [0.5, 0.98]]],
};
export const OTHERS = [8, 5, 2, 9, 7, 0] as const;

export function drawDigit(digit: number, hand: Hand, roll: () => number): Ink {
  const wobble = () => roll() - 0.5;
  const lean = (hand === 'leaning' ? 0.45 : hand === 'shaky' ? -0.3 : 0) + wobble() * 0.12;
  const size = (hand === 'small' ? 0.62 : 0.94) + wobble() * 0.08;
  const right = hand === 'small' ? (roll() < 0.5 ? -1.5 : 1.5) + wobble() * 0.6 : wobble() * 0.8;
  const down = hand === 'small' ? (roll() < 0.5 ? -1.3 : 1.3) + wobble() * 0.6 : wobble() * 0.6;
  const shake = hand === 'shaky' ? 0.14 : 0.02;
  const pen = 0.62 + roll() * 0.2;
  const ink = new Array<number>(CELLS).fill(0);
  for (const stroke of STROKES[digit]!) {
    const bent = stroke.map(([x, y]) => [x + wobble() * shake, y + wobble() * shake] as const);
    for (let i = 0; i + 1 < bent.length; i++) {
      const [[ax, ay], [bx, by]] = [bent[i]!, bent[i + 1]!];
      for (let k = 0; k <= 12; k++) {
        const ux = ax + ((bx - ax) * k) / 12 - 0.5;
        const uy = ay + ((by - ay) * k) / 12 - 0.5;
        const px = (SIDE - 1) / 2 + (ux * 0.82 - uy * lean) * size * (SIDE - 1) + right;
        const py = (SIDE - 1) / 2 + uy * size * (SIDE - 1) + down;
        for (let y = Math.max(0, Math.floor(py - 1)); y <= Math.min(SIDE - 1, py + 1.5); y++) {
          for (let x = Math.max(0, Math.floor(px - 1)); x <= Math.min(SIDE - 1, px + 1.5); x++) {
            const near = pen + 0.5 - Math.hypot(x - px, y - py);
            if (near > ink[y * SIDE + x]!) ink[y * SIDE + x] = Math.min(1, near);
          }
        }
      }
    }
  }
  // Three depths of ink are enough to see and to learn from.
  return ink.map((v) => (v > 0.7 ? 1 : v > 0.35 ? 0.5 : 0));
}

export interface Slip {
  digit: number;
  hand: Hand;
  ink: Ink;
}
const slips = (seed: number, list: readonly (readonly [number, Hand])[]): Slip[] => {
  const roll = dice(seed);
  return list.map(([digit, hand]) => ({ digit, hand, ink: drawDigit(digit, hand, roll) }));
};

/** The morning post: one careful hand. */
export const MORNING = slips(11, [[3, 'neat'], [8, 'neat'], [3, 'neat'], [5, 'neat'], [3, 'neat'], [2, 'neat'], [3, 'neat'], [9, 'neat']]);
const mixed = (count: number) => Array.from({ length: count }, (_, i) => [i % 2 ? OTHERS[(i >> 1) % OTHERS.length]! : 3, HANDS[(i >> 1) % 4]!] as const);
/** The afternoon post: everybody else's, in every hand. Half are threes. */
export const AFTERNOON = slips(23, mixed(48));

/** A stack of examples somebody has already sorted into threes and others. */
export interface Stack {
  id: string;
  hand: Hand;
  /** What the sorter wrote on each slip: is it a three? */
  slips: readonly { ink: Ink; three: boolean }[];
}
const EACH = 12;
const stack = (id: string, hand: Hand, threes: boolean, seed: number, careless = false): Stack => ({
  id,
  hand,
  slips: slips(seed, Array.from({ length: EACH }, (_, i) => [threes !== (careless && i % 2 === 0) ? 3 : OTHERS[i % 6]!, hand] as const)).map((s) => ({ ink: s.ink, three: threes })),
});
export const STACKS: readonly Stack[] = [
  ...HANDS.map((h, i) => stack(`three-${h}`, h, true, 40 + i)),
  ...HANDS.map((h, i) => stack(`other-${h}`, h, false, 50 + i)),
  stack('three-more', 'neat', true, 61),
  stack('three-again', 'neat', true, 62),
  // Sorted without glasses: every second one is in the wrong stack.
  stack('three-tom', 'shaky', true, 63, true),
  stack('other-tom', 'shaky', false, 64, true),
];

// ---- A rule of pixels ----

/** For each square: 1 must have ink, -1 must be bare, 0 is not looked at. */
export type Rule = readonly number[];
export const obeys = (rule: Rule, ink: Ink): boolean => rule.every((r, i) => r === 0 || (r > 0 ? ink[i]! > 0 : ink[i] === 0));
export const rightByRule = (rule: Rule, pile: readonly Slip[]): boolean[] => pile.map((s) => obeys(rule, s.ink) === (s.digit === 3));

// ---- One neuron ----

export interface Neuron {
  /** How much each square counts, for or against. */
  weights: number[];
  bias: number;
}
export const newNeuron = (): Neuron => ({ weights: new Array<number>(CELLS).fill(0), bias: 0 });
/** Ink times weight, square by square, all added up. Above zero means "a three". */
export const total = (n: Neuron, ink: Ink): number => ink.reduce((sum, v, i) => sum + v * n.weights[i]!, n.bias);
export const sure = (n: Neuron, ink: Ink): number => 1 / (1 + Math.exp(-total(n, ink)));

export interface Example {
  ink: Ink;
  three: boolean;
}
/** Shows it one slip with the answer. Every weight moves by the size of the mistake. */
export function teach(n: Neuron, example: Example, step = 0.12): void {
  const miss = (example.three ? 1 : 0) - sure(n, example.ink);
  example.ink.forEach((v, i) => (n.weights[i]! += step * miss * v));
  n.bias += step * miss;
}
/** The chosen stacks, dealt out in turn so no kind comes all at once. */
export const dealt = (ids: ReadonlySet<string>): Example[] => {
  const chosen = STACKS.filter((s) => ids.has(s.id));
  return Array.from({ length: EACH }, (_, i) => chosen.map((s) => s.slips[i]!)).flat();
};
export const ROUNDS = 30;
export function trained(pile: readonly Example[], rounds = ROUNDS): Neuron {
  const n = newNeuron();
  for (let r = 0; r < rounds; r++) for (const s of pile) teach(n, s);
  return n;
}
export const rightByNeuron = (n: Neuron, pile: readonly Slip[] = AFTERNOON): boolean[] => pile.map((s) => total(n, s.ink) > 0 === (s.digit === 3));

/** How many stacks there is time to show, and how many of the afternoon's slips must come out right. */
export const TIME_FOR = 8;
export const PASS = 44;

export type NeuronProblem = 'nothing' | 'one-sided' | 'labels' | 'hands' | null;
/** Why a choice of stacks teaches badly. */
export function neuronProblem(ids: ReadonlySet<string>): NeuronProblem {
  if (ids.size === 0) return 'nothing';
  const all = [...ids];
  if (!all.some((id) => id.startsWith('three')) || !all.some((id) => id.startsWith('other'))) return 'one-sided';
  if (rightByNeuron(trained(dealt(ids))).filter(Boolean).length >= PASS) return null;
  return all.some((id) => id.endsWith('tom')) ? 'labels' : 'hands';
}

/** A sensible rule that passes the morning: bare on the left where a 3 is open, inked where it bends. */
export function exampleRule(): number[] {
  const rule = new Array<number>(CELLS).fill(0);
  rule[32] = -1;
  rule[46] = 1;
  return rule;
}
