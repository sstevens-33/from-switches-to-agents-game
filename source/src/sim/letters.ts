// The next letter, guessed two ways: by counting what came before, and by a small neural network that
// really trains. Everything the chapter shows about guessing is computed here.

/** What the machine can read and write. The dot also marks the start of a message. */
export const LETTERS = '. ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const V = LETTERS.length;
const END = 0;

/** Repeatable random numbers, so tests can rely on them. The game passes a fresh seed for each player. */
export function dice(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Capitals and single spaces only. */
export const tidy = (words: string, most = 60): string =>
  words.toUpperCase().replace(/[^A-Z]+/g, ' ').trim().slice(0, most).trim();

// ---- The shop's tickets ----

export const CUSTOMERS = ['MRS FINCH', 'MR OBRIEN', 'MAY', 'THE SCHOOL', 'DR HARRIS', 'JO', 'THE CAFE', 'MISS LUND', 'MR PENN', 'THE LIBRARY', 'NURSE ADA', 'OLD TOM'] as const;
export const GOODS = ['SEED LOAVES', 'PLUM TARTS', 'RYE LOAVES', 'BUNS', 'NUT CAKES', 'ROLLS', 'LEMON PIES', 'SCONES', 'OAT CAKES', 'CHEESE BUNS', 'CREAM TARTS', 'SWEET ROLLS'] as const;
export const DAYS = ['MONDAY', 'TUESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'] as const;
export const NUMBERS = ['TWO', 'THREE', 'FOUR', 'SIX', 'TEN'] as const;

/** The ways customers put it. W is who, G is what, D is the day and N is how many. */
const FORMS = ['N G FOR W ON D', 'W WANTS N G ON D', 'PLEASE SAVE N G FOR W', 'G FOR W PLEASE', 'W WILL COME ON D', 'NO NUTS FOR W PLEASE', 'CAN W HAVE N G'] as const;
const FILL = { N: NUMBERS, G: GOODS, W: CUSTOMERS, D: DAYS } as const;

export interface Ticket {
  /** As the shop's order book has it. */
  meant: string;
  /** As it arrived, slips of the pen and all. */
  written: string;
}

export function ticket(roll: () => number, slips = 0.05): Ticket {
  const pick = <T>(list: readonly T[]) => list[Math.floor(roll() * list.length)]!;
  const meant = pick(FORMS).split(' ').map((w) => (w in FILL ? pick<string>(FILL[w as keyof typeof FILL]) : w)).join(' ');
  const written = [...meant].map((c) => (c !== ' ' && roll() < slips ? LETTERS[2 + Math.floor(roll() * 26)]! : c)).join('');
  return { meant, written };
}

export function tickets(count: number, seed: number, slips?: number): Ticket[] {
  const roll = dice(seed);
  return Array.from({ length: count }, () => ticket(roll, slips));
}

export const PILE = 300;
/** The shop's old post, which machines learn from, and tomorrow's, which they have never seen. */
export const OLD: readonly Ticket[] = tickets(PILE, 1);
export const NEW: readonly Ticket[] = tickets(80, 2);
export const written = (pile: readonly Ticket[]) => pile.map((t) => t.written);

const READERS = FORMS.map((f) => new RegExp(`^${f.split(' ').map((w) => (w in FILL ? `(?<${w}>${FILL[w as keyof typeof FILL].join('|')})` : w)).join(' ')}$`));

/** Who a message is about and which way it is put, or null if it is not a proper message. */
export function understand(message: string): { who: string; form: number } | null {
  for (const [form, r] of READERS.entries()) {
    const found = r.exec(message);
    if (found) return { who: found.groups!.W!, form };
  }
  return null;
}

/** What the order book really holds from the same customer, put the same way. */
export function lookUp(message: string, book: readonly Ticket[] = OLD): string[] {
  const about = understand(message);
  if (!about) return [];
  const same = book.map((t) => t.meant).filter((m) => {
    const u = understand(m)!;
    return u.who === about.who && u.form === about.form;
  });
  return [...new Set(same)];
}
export const isReal = (message: string, book: readonly Ticket[] = OLD): boolean => book.some((t) => t.meant === message);

const WORDS = new Set([...FORMS.join(' ').split(' ').filter((w) => w.length > 1), ...[...CUSTOMERS, ...GOODS, ...DAYS, ...NUMBERS].join(' ').split(' ')]);
/** Made only of words the shop knows. */
export const readable = (message: string): boolean => message.length > 0 && message.split(' ').every((w) => WORDS.has(w));

/** The message with another day, number or thing in it, so that nobody ever asked for it. */
function twisted(message: string, roll: () => number): string | null {
  const from = Math.floor(roll() * 100);
  for (const list of [DAYS, NUMBERS, GOODS] as const) {
    const old = [...list].sort((a, b) => b.length - a.length).find((w) => ` ${message} `.includes(` ${w} `));
    if (!old) continue;
    for (let i = 0; i < list.length; i++) {
      const made = message.replace(old, list[(from + i) % list.length]!);
      if (understand(made) && !isReal(made)) return made;
    }
  }
  return null;
}

/** However well a model copies, at least this many of its messages are made up. */
export const MADE_UP = 2;
/**
 * A few clear messages from a model: some the book holds, some it does not. A model that hardly ever
 * invents is pushed to write more daringly, and in the last resort a word is changed for it.
 */
export function claims(model: Guesser, roll: () => number, count = 5, realOnes = 2): string[] {
  const real: string[] = [];
  const invented: string[] = [];
  const short = () => real.length < realOnes || invented.length < count - realOnes;
  for (let i = 0; i < 3000 && (i < 600 ? short() : real.length + invented.length < count); i++) {
    const m = write(model, '', roll, 0.8);
    if (!understand(m) || lookUp(m).length === 0) continue;
    const list = isReal(m) ? real : invented;
    if (!list.includes(m)) list.push(m);
  }
  for (let i = 0; i < 400 && invented.length < MADE_UP; i++) {
    const m = write(model, '', roll, 1.2);
    if (understand(m) && lookUp(m).length && !isReal(m) && !invented.includes(m)) invented.push(m);
  }
  // Some messages, such as "no nuts for May please", hold nothing to change. Then a line from the book serves.
  for (let i = 0; i < 200 && invented.length < MADE_UP; i++) {
    const m = twisted(real[real.length - 1 - i] ?? OLD[Math.floor(roll() * OLD.length)]!.meant, roll);
    if (m && !invented.includes(m)) invented.push(m);
  }
  // If one kind is rare, the other fills the gap.
  const chosen = [...real.slice(0, realOnes), ...invented.slice(0, count - realOnes), ...invented.slice(count - realOnes), ...real.slice(realOnes)].slice(0, count);
  return chosen.map((m) => [roll(), m] as const).sort((a, b) => a[0] - b[0]).map(([, m]) => m);
}

const codes = (words: string) => [...words].map((c) => Math.max(0, LETTERS.indexOf(c)));

// ---- Counting ----

export class Counts {
  private readonly table = new Map<string, Map<string, number>>();
  readonly back: number;
  constructor(texts: readonly string[], back: number) {
    this.back = back;
    for (const t of texts) {
      const whole = '.'.repeat(back) + t + '.';
      for (let i = back; i < whole.length; i++) {
        const key = whole.slice(i - back, i);
        const row = this.table.get(key) ?? new Map<string, number>();
        row.set(whole[i]!, (row.get(whole[i]!) ?? 0) + 1);
        this.table.set(key, row);
      }
    }
  }
  /** How many different beginnings it has had to write down. */
  get rows(): number {
    return this.table.size;
  }
  private key(before: string): string {
    return this.back ? ('.'.repeat(this.back) + before).slice(-this.back) : '';
  }
  seen(before: string): boolean {
    return this.table.has(this.key(before));
  }
  /** The chance of each letter. A little is kept back for letters never seen here. */
  chances(before: string): number[] {
    const row = this.table.get(this.key(before));
    const total = row ? [...row.values()].reduce((a, b) => a + b, 0) : 0;
    const spare = 0.5;
    return [...LETTERS].map((c) => ((row?.get(c) ?? 0) + spare / V) / (total + spare));
  }
}

/** Anything that turns the letters so far into a chance for each next letter. */
export interface Guesser {
  chances(before: string): ArrayLike<number>;
}

/** As if choosing blindly between this many letters. 1 is certain and right; 28 is no idea. */
export function doubt(model: Guesser, texts: readonly string[]): number {
  let sum = 0;
  let n = 0;
  for (const t of texts) {
    const whole = t + '.';
    for (let i = 0; i < whole.length; i++) {
      sum -= Math.log(Math.max(1e-9, model.chances(whole.slice(0, i))[LETTERS.indexOf(whole[i]!)]!));
      n++;
    }
  }
  return Math.exp(sum / Math.max(1, n));
}

/** Picks a letter by its chance. Heat below 1 favours the likeliest; above 1 evens them out. */
export function draw(chances: ArrayLike<number>, roll: () => number, heat = 1): number {
  const from = Array.from(chances);
  if (heat <= 0.01) return from.indexOf(Math.max(...from));
  const weights = from.map((p) => Math.pow(p, 1 / heat));
  let at = roll() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < weights.length; i++) if ((at -= weights[i]!) <= 0) return i;
  return weights.length - 1;
}

/** Writes on from a beginning, one letter at a time, until it decides the message is over. */
export function write(model: Guesser, start: string, roll: () => number, heat = 1, most = 60): string {
  let words = start;
  while (words.length < most) {
    const next = draw(model.chances(words), roll, heat);
    if (next === END) break;
    words += LETTERS[next];
  }
  return words;
}

// ---- The network ----

export const BACK = 10;
export const FEATURES = 8;
export const HIDDEN = 64;
const IN = BACK * FEATURES;
/** Where each group of settings starts. */
const AT = { embed: 0, w1: V * FEATURES, b1: V * FEATURES + IN * HIDDEN, w2: V * FEATURES + IN * HIDDEN + HIDDEN, b2: V * FEATURES + IN * HIDDEN + HIDDEN + HIDDEN * V };
export const SETTINGS = AT.b2 + V;

/** Letters in, hidden neurons in the middle, a chance for every next letter out (after Bengio and others, 2003). */
export class Net implements Guesser {
  readonly p = new Float32Array(SETTINGS);
  private readonly g = new Float32Array(SETTINGS);
  private readonly x = new Float32Array(IN);
  private readonly dx = new Float32Array(IN);
  private readonly h = new Float32Array(HIDDEN);
  private readonly out = new Float32Array(V);

  constructor(roll: () => number) {
    const normal = () => Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(2 * Math.PI * roll());
    for (let i = 0; i < AT.w1; i++) this.p[i] = normal() * 0.5;
    for (let i = AT.w1; i < AT.b1; i++) this.p[i] = (normal() * 1.2) / Math.sqrt(IN);
    for (let i = AT.w2; i < AT.b2; i++) this.p[i] = normal() * 0.01;
  }

  private forward(ctx: ArrayLike<number>, from: number): void {
    const { p, x, h, out } = this;
    for (let c = 0; c < BACK; c++) {
      const e = ctx[from + c]! * FEATURES;
      for (let f = 0; f < FEATURES; f++) x[c * FEATURES + f] = p[e + f]!;
    }
    for (let j = 0; j < HIDDEN; j++) {
      let s = p[AT.b1 + j]!;
      const row = AT.w1 + j * IN;
      for (let i = 0; i < IN; i++) s += p[row + i]! * x[i]!;
      h[j] = Math.tanh(s);
    }
    let top = -Infinity;
    for (let k = 0; k < V; k++) {
      let s = p[AT.b2 + k]!;
      const row = AT.w2 + k * HIDDEN;
      for (let j = 0; j < HIDDEN; j++) s += p[row + j]! * h[j]!;
      out[k] = s;
      if (s > top) top = s;
    }
    let sum = 0;
    for (let k = 0; k < V; k++) sum += out[k] = Math.exp(out[k]! - top);
    for (let k = 0; k < V; k++) out[k] = out[k]! / sum;
  }

  chances(before: string): ArrayLike<number> {
    this.forward(codes(('.'.repeat(BACK) + before).slice(-BACK)), 0);
    return this.out;
  }

  /** One lesson: guess a handful of letters, then move every setting a little towards a better guess. */
  lesson(data: Lessons, roll: () => number, step: number, batch = 32): number {
    const { p, g, x, dx, h, out } = this;
    g.fill(0);
    let loss = 0;
    const dh = new Float32Array(HIDDEN);
    for (let b = 0; b < batch; b++) {
      const at = Math.floor(roll() * data.next.length);
      const from = at * BACK;
      this.forward(data.before, from);
      const right = data.next[at]!;
      loss -= Math.log(Math.max(1e-9, out[right]!));
      dh.fill(0);
      for (let k = 0; k < V; k++) {
        const d = (out[k]! - (k === right ? 1 : 0)) / batch;
        g[AT.b2 + k]! += d;
        const row = AT.w2 + k * HIDDEN;
        for (let j = 0; j < HIDDEN; j++) {
          g[row + j]! += d * h[j]!;
          dh[j]! += d * p[row + j]!;
        }
      }
      dx.fill(0);
      for (let j = 0; j < HIDDEN; j++) {
        const d = dh[j]! * (1 - h[j]! * h[j]!);
        g[AT.b1 + j]! += d;
        const row = AT.w1 + j * IN;
        for (let i = 0; i < IN; i++) {
          g[row + i]! += d * x[i]!;
          dx[i]! += d * p[row + i]!;
        }
      }
      for (let c = 0; c < BACK; c++) {
        const e = data.before[from + c]! * FEATURES;
        for (let f = 0; f < FEATURES; f++) g[e + f]! += dx[c * FEATURES + f]!;
      }
    }
    for (let i = 0; i < SETTINGS; i++) p[i]! -= step * g[i]!;
    return loss / batch;
  }
}

/** Tickets cut into lessons: ten letters, and the one that came next. */
export interface Lessons {
  before: Uint8Array;
  next: Uint8Array;
}
export function lessons(texts: readonly string[]): Lessons {
  const all = texts.map((t) => codes('.'.repeat(BACK) + t + '.'));
  const n = all.reduce((s, t) => s + t.length - BACK, 0);
  const before = new Uint8Array(n * BACK);
  const next = new Uint8Array(n);
  let at = 0;
  for (const t of all) {
    for (let i = BACK; i < t.length; i++, at++) {
      for (let c = 0; c < BACK; c++) before[at * BACK + c] = t[i - BACK + c]!;
      next[at] = t[i]!;
    }
  }
  return { before, next };
}

// ---- Keeping a trained network ----

const GROUPS = [AT.embed, AT.w1, AT.b1, AT.w2, AT.b2, SETTINGS] as const;

/** Every setting rounded to one of 255 steps, as text for the save. */
export function pack(net: Net): string {
  const bytes = new Uint8Array(SETTINGS);
  const scales: number[] = [];
  for (let g = 0; g + 1 < GROUPS.length; g++) {
    const part = net.p.subarray(GROUPS[g]!, GROUPS[g + 1]!);
    const top = part.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6);
    scales.push(Number(top.toPrecision(5)));
    part.forEach((v, i) => (bytes[GROUPS[g]! + i] = Math.round((v / top) * 127) + 128));
  }
  return `${scales.join(',')};${btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''))}`;
}

/** The network back again, or null if the text is not one of ours. */
export function unpack(text: unknown): Net | null {
  if (typeof text !== 'string') return null;
  const [head, body] = text.split(';');
  const scales = head!.split(',').map(Number);
  if (!body || scales.length !== GROUPS.length - 1 || !scales.every((s) => Number.isFinite(s) && s > 0)) return null;
  let raw: string;
  try {
    raw = atob(body);
  } catch {
    return null;
  }
  if (raw.length !== SETTINGS) return null;
  const net = new Net(() => 0.5);
  for (let g = 0; g < scales.length; g++) {
    for (let i = GROUPS[g]!; i < GROUPS[g + 1]!; i++) net.p[i] = ((raw.charCodeAt(i) - 128) / 127) * scales[g]!;
  }
  return net;
}

// ---- Learned, or memorized? ----

/** Three machines trained on the spot: how many tickets each saw, and how many lessons it had. */
export const LEARNERS = [
  { name: 'A', tickets: PILE, lessons: 1800, step: 0.3 },
  { name: 'B', tickets: 25, lessons: 1800, step: 0.3 },
  { name: 'C', tickets: PILE, lessons: 150, step: 0.3 },
] as const;

// ---- How much chance to allow ----

export const HEATS = [0, 0.3, 0.6, 0.9, 1.2, 1.5, 2] as const;
export const DRAWS = 40;
export const CODE = { start: 'MRS FINCH WANTS TWO LEMON P', right: 'MRS FINCH WANTS TWO LEMON PIES' } as const;
/** Finishes the same product name many times. It should come out the same, and right, every time. */
export const finishCode = (model: Guesser, heat: number, roll: () => number): string[] =>
  Array.from({ length: DRAWS }, () => write(model, CODE.start, roll, heat, CODE.right.length));
/** Makes up messages for the shop window. They should differ, and still be readable. */
export const invent = (model: Guesser, heat: number, roll: () => number): string[] => Array.from({ length: DRAWS }, () => write(model, '', roll, heat, 56));
export const WANT_DIFFERENT = 32;
export const WANT_READABLE = 24;

// ---- Goals ----

export const BEST_BACK = 4;
/** Only the best look back gets this low. */
export const COUNT_PASS = 2.75;
/** How many lessons one training run gives. */
export const TRAINING = 2500;
export const STEPS = [0.01, 0.03, 0.1, 0.3, 1, 3] as const;
