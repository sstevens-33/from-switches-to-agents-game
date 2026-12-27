// The 2004 interlude: a word list, ranking by links, and work dealt across machines that die.

export interface Page {
  id: string;
  name: string;
  words: readonly string[];
}

export const PAGES: readonly Page[] = [
  { id: 'bakery', name: "PENN'S BAKERY", words: ['rye', 'bread', 'buns'] },
  { id: 'diary', name: 'A FOOD DIARY', words: ['rye', 'bread', 'soup'] },
  { id: 'mill', name: 'THE MILL', words: ['rye', 'flour'] },
  { id: 'guide', name: 'TOWN GUIDE', words: ['buns', 'trains'] },
  { id: 'club', name: 'CHESS CLUB', words: ['bread', 'chess'] },
  { id: 'watches', name: 'CHEAP WATCHES', words: ['rye', 'bread', 'rye', 'bread', 'rye', 'bread', 'watches'] },
];
export const QUERY: readonly string[] = ['rye', 'bread'];

/** From each word to the pages that hold it, in page order. */
export function index(pages: readonly Page[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const page of pages) {
    for (const word of new Set(page.words)) out.set(word, [...(out.get(word) ?? []), page.id]);
  }
  return out;
}

/** The pages in every word's list. */
export function search(list: Map<string, string[]>, words: readonly string[]): string[] {
  const [first = [], ...rest] = words.map((w) => list.get(w) ?? []);
  return first.filter((id) => rest.every((l) => l.includes(id)));
}

// ---- Which comes first ----

/** The pages that answer 'rye bread', plus others that link to them. */
export const RANKED = ['bakery', 'diary', 'watches'] as const;
export type Link = readonly [from: string, to: string];
export const LINKS: readonly Link[] = [
  ['guide', 'bakery'],
  ['mill', 'bakery'],
  ['guide', 'diary'],
  ['club', 'guide'],
  ['mill', 'guide'],
  ['diary', 'guide'],
  ['diary', 'bakery'],
];
/** Empty pages the watch seller makes, each linking to the watches. */
export const FARM: readonly Link[] = [
  ['x1', 'watches'],
  ['x2', 'watches'],
  ['x3', 'watches'],
  ['x4', 'watches'],
];

export const mentions = (id: string): number => PAGES.find((p) => p.id === id)!.words.filter((w) => QUERY.includes(w)).length;

/** One round of counting. A weighted link is worth as many votes as its own page has links to it. */
export function score(links: readonly Link[], id: string, weighted: boolean): number {
  const into = (to: string) => links.filter((l) => l[1] === to).length;
  return links.filter((l) => l[1] === id).reduce((sum, [from]) => sum + (weighted ? into(from) : 1), 0);
}

export type Ranking = 'words' | 'links' | 'weighted';
export function rank(by: Ranking, links: readonly Link[]): string[] {
  const worth = (id: string) => (by === 'words' ? mentions(id) : score(links, id, by === 'weighted'));
  return [...RANKED].sort((a, b) => worth(b) - worth(a));
}

// ---- Dealing out the reading ----

export const MACHINES = 8;
/** Bundles of pages, in the order they come off the pile: how long each takes to read. */
export const PILE: readonly number[] = [2, 1, 3, 6, 2, 4, 1, 3, 5, 2, 4, 3];
/** Ticks before the morning's search is due. */
export const DEADLINE = 6;

/** Each entry says which machine got that bundle of the pile. */
export function loads(dealt: readonly number[]): number[] {
  const out = Array<number>(MACHINES).fill(0);
  dealt.forEach((machine, i) => (out[machine]! += PILE[i]!));
  return out;
}
export const finishTime = (dealt: readonly number[]): number => Math.max(...loads(dealt));
/** Longest first, each to the machine with least to do. */
export function goodDeal(): number[] {
  const out: number[] = [];
  const load = Array<number>(MACHINES).fill(0);
  for (const i of PILE.map((_, i) => i).sort((a, b) => PILE[b]! - PILE[a]!)) {
    const least = load.indexOf(Math.min(...load));
    out[i] = least;
    load[least]! += PILE[i]!;
  }
  return out;
}

// ---- Machines that die ----

export const BUNDLES = 'ABCDEFGH';
/** These stop during the morning, in this order. */
export const DEATHS: readonly number[] = [2, 3];

/** Each disk has room for this many bundles. */
export const ROOM = 3;
export const fits = (copies: number): boolean => copies <= ROOM;

/** The machines holding bundle b when each is kept this many times. */
export const holders = (b: number, copies: number): number[] => Array.from({ length: copies }, (_, k) => (b + k) % MACHINES);

export interface Shelf {
  copies: number;
  /** How many machines have died so far. */
  dead: number;
  /** Who is reading each bundle now, or null if it has to be handed on. */
  worker: (number | null)[];
}

export const newShelf = (copies: number): Shelf => ({ copies, dead: 0, worker: BUNDLES.split('').map((_, b) => b) });
export const alive = (shelf: Shelf, machine: number): boolean => !DEATHS.slice(0, shelf.dead).includes(machine);

/** The next machine dies. Whatever it was reading, finished or not, goes back on the pile. */
export function die(shelf: Shelf): Shelf {
  if (shelf.dead >= DEATHS.length) return shelf;
  const gone = DEATHS[shelf.dead]!;
  return { ...shelf, dead: shelf.dead + 1, worker: shelf.worker.map((w) => (w === gone ? null : w)) };
}

/** The first bundle waiting for a new machine. */
export const waiting = (shelf: Shelf): number | null => {
  const b = shelf.worker.indexOf(null);
  return b < 0 ? null : b;
};
export const survivors = (shelf: Shelf, b: number): number[] => holders(b, shelf.copies).filter((m) => alive(shelf, m));
/** A bundle whose every copy was on a dead machine. */
export const lost = (shelf: Shelf): number[] => BUNDLES.split('').map((_, b) => b).filter((b) => survivors(shelf, b).length === 0);

export function hand(shelf: Shelf, machine: number): Shelf {
  const b = waiting(shelf);
  if (b === null || !survivors(shelf, b).includes(machine)) return shelf;
  return { ...shelf, worker: shelf.worker.map((w, i) => (i === b ? machine : w)) };
}

export const allRead = (shelf: Shelf): boolean => shelf.dead === DEATHS.length && shelf.worker.every((w) => w !== null);
