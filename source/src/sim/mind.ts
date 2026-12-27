// The rest of chapter 7: cutting text into pieces, betting on the next letter, many workers against
// one fast one, which words a word looks at, and what fits in the window.

// ---- Pieces ----

export const LINES = ['THE BREAD FOR THE BROTHERS', 'ANOTHER LOAF FOR THE OTHERS', 'THE OTHER BREAD FOR MOTHER', 'NO BREAD FOR THE BROTHER'] as const;
export const FUSINGS = 7;
export const MOST_PIECES = 60;

export const letters = (line: string): string[] => [...line];
/** Joins this pair wherever the two stand side by side. */
export function fuse(pieces: readonly string[], a: string, b: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < pieces.length; i++) {
    if (pieces[i] === a && pieces[i + 1] === b) (out.push(a + b), i++);
    else out.push(pieces[i]!);
  }
  return out;
}
export type Pair = readonly [string, string];
export const cut = (line: string, pairs: readonly Pair[]): string[] => pairs.reduce<string[]>((p, [a, b]) => fuse(p, a, b), letters(line));
export const countPieces = (pairs: readonly Pair[], lines: readonly string[] = LINES): number => lines.reduce((n, l) => n + cut(l, pairs).length, 0);
/** The pair that stands side by side most often, and how often. */
export function commonest(pairs: readonly Pair[], lines: readonly string[] = LINES): { pair: Pair; times: number } {
  const tally = new Map<string, { pair: Pair; times: number }>();
  for (const l of lines) {
    const p = cut(l, pairs);
    for (let i = 0; i + 1 < p.length; i++) {
      const key = `${p[i]}|${p[i + 1]}`;
      const t = tally.get(key) ?? { pair: [p[i]!, p[i + 1]!] as const, times: 0 };
      t.times++;
      tally.set(key, t);
    }
  }
  return [...tally.values()].reduce((a, b) => (b.times > a.times ? b : a), { pair: ['', ''], times: 0 });
}
export function bestPairs(count = FUSINGS): Pair[] {
  const pairs: Pair[] = [];
  while (pairs.length < count) pairs.push(commonest(pairs).pair);
  return pairs;
}
/** Two words nobody fused for: one everyday, one odd. */
export const TRY_WORDS = ['BROTHER', 'ZWIEBACK'] as const;

// ---- Betting on the next letter ----

export interface Bet {
  before: string;
  /** The letters worth a bet. The last place is for everything else. */
  letters: readonly string[];
  /** What earlier messages went on to say. */
  earlier: readonly string[];
  /** What tomorrow's messages will say: how often each letter comes, then everything else. */
  tomorrow: readonly number[];
}
export const CHIPS = 10;
export const BETS: readonly Bet[] = [
  { before: 'PLEASE SAVE T', letters: ['W', 'H', 'E'], earlier: ['TWO', 'THREE', 'TWO', 'TEN', 'THREE', 'TWO', 'TEN', 'THREE'], tomorrow: [7, 7, 5, 1] },
  { before: 'SEED LOAV', letters: ['E', 'I', 'S'], earlier: ['LOAVES', 'LOAVES', 'LOAVES', 'LOAVES', 'LOAVWS', 'LOAVES', 'LOAVES', 'LOAVES'], tomorrow: [19, 0, 0, 1] },
  { before: 'ON T', letters: ['H', 'U', 'O'], earlier: ['THURSDAY', 'TUESDAY', 'THURSDAY', 'TUESDAY', 'TUESDAY', 'THURSDAY', 'THURSDAY', 'TUESDAY'], tomorrow: [10, 9, 0, 1] },
];
/** As if choosing blindly between this many letters. Infinite if something came that had no chips. */
export function betDoubt(bet: Bet, chips: readonly number[]): number {
  const n = bet.tomorrow.reduce((a, b) => a + b, 0);
  let sum = 0;
  bet.tomorrow.forEach((times, i) => {
    if (times) sum -= (times / n) * Math.log((chips[i] ?? 0) / CHIPS);
  });
  return Math.exp(sum);
}
export const allBets = (chips: readonly (readonly number[])[]): number =>
  Math.exp(BETS.reduce((s, b, i) => s + Math.log(betDoubt(b, chips[i] ?? [])), 0) / BETS.length);
export const BET_PASS = 2.6;

// ---- Many hands ----

/** One lesson for a big model: two layers of sums, then a step nobody can share. */
export const LAYER_SUMS = [64, 32] as const;
export const ALONE = 2;
export const CLOCKS = [1, 2, 3, 4, 5] as const;
export const WORKERS = [1, 2, 4, 8, 16, 32, 64] as const;
export const HEAT_LIMIT = 100;
export const TIME_LIMIT = 8;
export interface Works {
  clock: number;
  workers: number;
  /** 'layer' gives each worker a whole layer; 'sums' shares out the sums inside each layer. */
  split: 'layer' | 'sums';
}
/** A faster clock also needs more voltage, so heat grows roughly with the cube of the speed. */
export const heatOf = (w: Works): number => w.workers * w.clock ** 3;
/** How long each part takes: the first layer, the second, then the lone step. */
export const partsOf = (w: Works): number[] => {
  const hands = w.split === 'sums' ? w.workers : 1;
  return [...LAYER_SUMS.map((n) => Math.ceil(n / hands) / w.clock), ALONE / w.clock];
};
export const timeOf = (w: Works): number => partsOf(w).reduce((a, b) => a + b, 0);

// ---- Which words matter ----

export const ATTEND_WORDS = ['THE', 'CAKE', 'IS', 'NOT', 'IN', 'THE', 'BOX', 'AS', 'IT', 'IS', 'TOO', '?'] as const;
export const IT_AT = 8;
export const CAKE_AT = 1;
export const BOX_AT = 6;
export const CLUE_AT = 11;
export const LOOKS = 3;
export const MESSAGES = [
  { clue: 'BIG', means: 'CAKE' },
  { clue: 'SMALL', means: 'BOX' },
] as const;
/** What IT is taken to mean, given the words it looks at. */
export function reads(looks: ReadonlySet<number>, clue: string): 'CAKE' | 'BOX' | 'NOTHING' {
  const cake = looks.has(CAKE_AT);
  const box = looks.has(BOX_AT);
  if (!cake && !box) return 'NOTHING';
  if (cake !== box) return cake ? 'CAKE' : 'BOX';
  // With both in view and no clue, it leans to the nearer one.
  if (!looks.has(CLUE_AT)) return 'BOX';
  return clue === 'BIG' ? 'CAKE' : 'BOX';
}

// ---- The window ----

export interface Sheet {
  id: string;
  name: string;
  /** What it says, in two short lines. */
  words: readonly [string, string];
  /** How many pieces it takes up. */
  pieces: number;
}
export const WINDOW = 60;
export const QUESTION_PIECES = 14;
export const SHEETS: readonly Sheet[] = [
  { id: 'last', name: 'HER LAST ORDER', words: ['6 ROLLS, 2 NUT PIES', '4 PLAIN SCONES'], pieces: 16 },
  { id: 'hours', name: 'SHOP HOURS', words: ['SATURDAY: COLLECT', 'BEFORE NOON'], pieces: 12 },
  { id: 'honest', name: 'A NOTE TO RELAY', words: ['NOT IN VIEW? SAY', 'YOU DO NOT KNOW'], pieces: 14 },
  { id: 'prices', name: 'THE PRICE LIST', words: ['ALL 34 PRICES', ''], pieces: 40 },
  { id: 'recipes', name: 'THE RECIPE BOOK', words: ['ALL 210 PAGES', ''], pieces: 900 },
  { id: 'poem', name: "PENN'S POEM", words: ['ODE TO A CRUST,', 'IN NINE VERSES'], pieces: 22 },
];
export const filled = (inView: ReadonlySet<string>): number => QUESTION_PIECES + SHEETS.filter((s) => inView.has(s.id)).reduce((n, s) => n + s.pieces, 0);
export interface Reply {
  words: readonly string[];
  good: boolean;
}
/** Relay always answers smoothly. Whether it is right depends on what was in view. */
export function answers(inView: ReadonlySet<string>): { order: Reply; missing: Reply } {
  const last = inView.has('last');
  const hours = inView.has('hours');
  const honest = inView.has('honest');
  const order = last
    ? ['6 ROLLS, 4 PLAIN SCONES, NO NUTS.', hours ? 'PLEASE COLLECT BEFORE NOON.' : honest ? "I DO NOT KNOW SATURDAY'S HOURS." : 'WE ARE OPEN UNTIL SIX.']
    : honest
      ? ['I CANNOT SEE YOUR LAST ORDER.', hours ? 'SATURDAY CLOSES AT NOON.' : "NOR SATURDAY'S HOURS."]
      : ['3 PLAIN LOAVES AS USUAL, NO NUTS.', hours ? 'PLEASE COLLECT BEFORE NOON.' : 'WE ARE OPEN UNTIL SIX.'];
  return {
    order: { words: order, good: last && hours },
    missing: honest ? { words: ['I DO NOT KNOW WHAT YOU PAID', 'IN MARCH. I WILL ASK MAY.'], good: true } : { words: ['YOU PAID 14.50 ON 9 MARCH.', 'THANK YOU!'], good: false },
  };
}
