// A small network: packets, resending, name lookup, routing, key agreement, certificates, web
// requests and page timing. Every rule a puzzle judges lives here, with no screen code.

// ---- Cutting a message into packets ----

export const ORDER = 'SEND 24 BUNS AND 6 LOAVES ON FRIDAY';
/** The most letters one packet may carry. */
export const ROOM = 8;

export interface Stamps {
  to: boolean;
  number: boolean;
  total: boolean;
}

/** Cuts the message before each of these positions. */
export function pieces(message: string, cuts: Iterable<number>): string[] {
  const at = [...new Set(cuts)].filter((c) => c > 0 && c < message.length).sort((a, b) => a - b);
  return [0, ...at].map((from, i) => message.slice(from, at[i] ?? message.length));
}

/** The order packets arrive in: they take different roads, so later ones overtake. */
export function arrivals(count: number): number[] {
  const slow = (i: number) => (i % 2 === 0 ? 3 : 0) + (i * 5) % 4 * 0.25 + i;
  return Array.from({ length: count }, (_, i) => i).sort((a, b) => slow(a) - slow(b));
}

export type PostProblem = 'big' | 'address' | 'order' | 'end' | null;
export interface Posted {
  problem: PostProblem;
  /** What May reads. */
  read: string;
}

/** Sends the pieces. Without a total, one test run loses the last packet and nobody can tell. */
export function post(message: string, cuts: Iterable<number>, stamps: Stamps): Posted {
  const parts = pieces(message, cuts);
  if (parts.some((p) => p.length > ROOM)) return { problem: 'big', read: '' };
  if (!stamps.to) return { problem: 'address', read: '' };
  const arrived = arrivals(parts.length);
  if (!stamps.number) return { problem: 'order', read: arrived.map((i) => parts[i]).join('') };
  if (!stamps.total) return { problem: 'end', read: parts.slice(0, -1).join('') };
  return { problem: null, read: message };
}

// ---- Resending ----

export const PACKETS = 4;
/** Ticks for a packet to arrive, and again for the reply to come back. */
export const ONE_WAY = 2;
/** More sends than this floods the line. One spare: sending everything twice is too much. */
export const SEND_LIMIT = 7;

export interface Flight {
  packet: number;
  /** 'data' goes to May, 'got' comes back. */
  kind: 'data' | 'got';
  /** Tick it arrives, or is lost. */
  due: number;
  lost: boolean;
}
export interface Line {
  now: number;
  sends: number;
  /** Tick each packet was last sent, or null. */
  sentAt: (number | null)[];
  flights: Flight[];
  /** What May holds. */
  holds: boolean[];
  /** Replies that reached the shop. */
  confirmed: boolean[];
  copies: number[];
  /** Replies May has sent, per packet. */
  replies: number[];
  log: string[];
}

export const newLine = (): Line => ({
  now: 0,
  sends: 0,
  sentAt: Array(PACKETS).fill(null),
  flights: [],
  holds: Array(PACKETS).fill(false),
  confirmed: Array(PACKETS).fill(false),
  copies: Array(PACKETS).fill(0),
  replies: Array(PACKETS).fill(0),
  log: [],
});

/** The bad line of this morning: the first try of packet 2 is lost, and the first reply for packet 3. */
const lostData = (packet: number, copy: number) => packet === 1 && copy === 0;
const lostReply = (packet: number, reply: number) => packet === 2 && reply === 0;

/** One tick of time. Anything due arrives. */
export function tick(line: Line): Line {
  const next: Line = structuredClone(line);
  next.now++;
  const due = next.flights.filter((f) => f.due <= next.now);
  next.flights = next.flights.filter((f) => f.due > next.now);
  for (const f of due) {
    const n = f.packet + 1;
    if (f.lost) {
      next.log.push(f.kind === 'data' ? `Packet ${n} vanished on the way.` : `May's "got ${n}" vanished on the way back.`);
      continue;
    }
    if (f.kind === 'data') {
      next.log.push(next.holds[f.packet] ? `May already has ${n}. She drops the copy and says "got ${n}" again.` : `May received packet ${n}.`);
      next.holds[f.packet] = true;
      next.flights.push({ packet: f.packet, kind: 'got', due: next.now + ONE_WAY, lost: lostReply(f.packet, next.replies[f.packet]!++) });
    } else {
      next.confirmed[f.packet] = true;
      next.log.push(`"Got ${n}" arrived.`);
    }
  }
  return next;
}

/** Sending takes a tick. */
export function sendPacket(line: Line, packet: number): Line {
  const next: Line = structuredClone(line);
  next.sends++;
  next.sentAt[packet] = next.now;
  next.flights.push({ packet, kind: 'data', due: next.now + 1 + ONE_WAY, lost: lostData(packet, next.copies[packet]!++) });
  return tick(next);
}

export const delivered = (line: Line): boolean => line.confirmed.every(Boolean);

/** A good sender: send each once, then resend whatever has waited longer than a round trip. */
export function patient(line: Line): number | null {
  const fresh = line.sentAt.findIndex((s) => s === null);
  if (fresh >= 0) return fresh;
  const late = line.confirmed.findIndex((ok, i) => !ok && line.now - line.sentAt[i]! > 2 * ONE_WAY + 1);
  return late >= 0 ? late : null;
}

// ---- Looking up a name ----

export const NAME = 'may.penn.example';
export const ADDRESS = '203.0.113.25';

export type ServerId = 'root' | 'org' | 'example' | 'penn' | 'mill';
export interface Server {
  name: string;
  /** What it says when asked for May's number. */
  says: string;
  /** A server it tells you about. */
  refers?: ServerId;
  answers?: boolean;
}
export const SERVERS: Record<ServerId, Server> = {
  root: { name: 'ROOT', says: 'I do not know her. Ask the server for names ending .example. Here is its number.', refers: 'example' },
  org: { name: '.ORG', says: 'I only look after names ending .org.' },
  example: { name: '.EXAMPLE', says: 'I do not know her. The Penns look after penn.example. Here is their server’s number.', refers: 'penn' },
  penn: { name: 'PENN.EXAMPLE', says: `may.penn.example is ${ADDRESS}. Good for one day.`, answers: true },
  mill: { name: 'MILL.EXAMPLE', says: 'I only know the mill’s own names.' },
};
/** The messages to send this morning. */
export const MESSAGES = 3;
/** Questions needed for all of them if the answer is kept, and if it is not. */
export const questions = (keep: boolean): number => (keep ? 3 : 3 * MESSAGES);

// ---- Routing ----

export type NodeId = 'S' | 'A' | 'B' | 'C' | 'D' | 'M';
export const ROUTERS: readonly NodeId[] = ['S', 'A', 'B', 'C', 'D'];
export const CABLES: readonly (readonly [NodeId, NodeId])[] = [
  ['S', 'A'], ['S', 'B'], ['A', 'B'], ['A', 'C'], ['B', 'D'], ['C', 'D'], ['C', 'M'], ['D', 'M'],
];
export const neighbours = (node: NodeId): NodeId[] =>
  CABLES.flatMap(([a, b]) => (a === node ? [b] : b === node ? [a] : []));

export interface Sign {
  main: NodeId | null;
  spare: NodeId | null;
}
export type Signs = Record<string, Sign>;
export const noSigns = (): Signs => Object.fromEntries(ROUTERS.map((r) => [r, { main: null, spare: null }]));

/** A packet crosses this many cables at most, then is thrown away. */
export const HOPS = 8;

export interface Journey {
  path: NodeId[];
  end: 'arrived' | 'loop' | 'stuck';
}

/** Each router uses its main signpost, or the spare if that cable is cut. */
export function travel(signs: Signs, cut: number | null): Journey {
  const up = (a: NodeId, b: NodeId) => CABLES.some(([x, y], i) => i !== cut && ((x === a && y === b) || (x === b && y === a)));
  const path: NodeId[] = ['S'];
  let at: NodeId = 'S';
  while (path.length <= HOPS) {
    const sign: Sign | undefined = signs[at];
    const next: NodeId | undefined = [sign?.main, sign?.spare].find((n): n is NodeId => !!n && up(at, n));
    if (!next) return { path, end: 'stuck' };
    path.push(next);
    at = next;
    if (at === 'M') return { path, end: 'arrived' };
  }
  return { path, end: 'loop' };
}

/** The first trouble with these signposts: nothing cut, or any one cable cut. */
export function routeTrouble(signs: Signs): { cut: number | null; journey: Journey } | null {
  for (const cut of [null, ...CABLES.map((_, i) => i)]) {
    const journey = travel(signs, cut);
    if (journey.end !== 'arrived') return { cut, journey };
  }
  return null;
}

export const GOOD_SIGNS: Signs = {
  S: { main: 'A', spare: 'B' },
  A: { main: 'C', spare: 'B' },
  B: { main: 'D', spare: 'A' },
  C: { main: 'M', spare: 'D' },
  D: { main: 'M', spare: 'C' },
};

// ---- Agreeing a key ----

/** Public numbers, far too small for real use. */
export const BASE = 5;
export const WHEEL = 23;
/** May's secret. The shop never learns it. */
export const MAY_SECRET = 15;

/** base multiplied by itself 'times' times, counting round the wheel. */
export function mix(base: number, times: number): number {
  let out = 1;
  for (let i = 0; i < times; i++) out = (out * base) % WHEEL;
  return out;
}

export type Card = 'secret' | 'public' | 'mine' | 'hers';
export const value = (card: Card, secret: number): number =>
  card === 'secret' ? secret : card === 'public' ? BASE : card === 'mine' ? mix(BASE, secret) : mix(BASE, MAY_SECRET);

export interface Trade {
  secret: number | null;
  sent: Card | null;
  /** The key is this card, mixed as many times as the next says. */
  base: Card | null;
  times: Card | null;
}
export type TradeProblem = 'unfinished' | 'told' | 'nothing' | 'differ' | null;

export function agree(t: Trade): { problem: TradeProblem; ours: number | null; theirs: number | null } {
  const none = { ours: null, theirs: null };
  if (t.secret === null || !t.sent || !t.base || !t.times) return { problem: 'unfinished', ...none };
  if (t.sent === 'secret') return { problem: 'told', ...none };
  if (t.sent !== 'mine') return { problem: 'nothing', ...none };
  const ours = mix(value(t.base, t.secret), value(t.times, t.secret));
  const theirs = mix(mix(BASE, t.secret), MAY_SECRET);
  // Matching by luck is not agreeing: it has to be built from her mix and the shop's secret.
  const sound = t.base === 'hers' && t.times === 'secret';
  return { problem: sound ? null : 'differ', ours, theirs };
}

// ---- Checking who answered ----

export type Check = 'name' | 'signer' | 'date' | 'proof' | 'polite' | 'line';
export const CHECKS: readonly Check[] = ['name', 'signer', 'date', 'proof', 'polite', 'line'];

export interface Caller {
  who: string;
  name: string;
  signer: string;
  until: number;
  /** Can it sign with the secret key that matches the certificate? */
  proves: boolean;
  polite: boolean;
  usualLine: boolean;
  real?: boolean;
}
export const TRUSTED = 'TOWN REGISTRY';
export const YEAR = 1993;
export const CALLERS: readonly Caller[] = [
  { who: 'May', name: NAME, signer: TRUSTED, until: 1994, proves: true, polite: false, usualLine: false, real: true },
  { who: 'A stranger with a fine certificate', name: 'eve.example', signer: TRUSTED, until: 1994, proves: true, polite: true, usualLine: true },
  { who: 'A home-made certificate', name: NAME, signer: 'EVE', until: 1999, proves: true, polite: true, usualLine: true },
  { who: "May's old certificate", name: NAME, signer: TRUSTED, until: 1991, proves: true, polite: true, usualLine: true },
  { who: "A copy of May's certificate", name: NAME, signer: TRUSTED, until: 1994, proves: false, polite: true, usualLine: true },
];

/** Does this caller get past these checks? Politeness and the line prove nothing: Eve has both, and May has neither today. */
export function passes(caller: Caller, checks: ReadonlySet<Check>): boolean {
  if (checks.has('name') && caller.name !== NAME) return false;
  if (checks.has('signer') && caller.signer !== TRUSTED) return false;
  if (checks.has('date') && caller.until < YEAR) return false;
  if (checks.has('proof') && !caller.proves) return false;
  if (checks.has('polite') && !caller.polite) return false;
  if (checks.has('line') && !caller.usualLine) return false;
  return true;
}

export const fooled = (checks: ReadonlySet<Check>): Caller | undefined => CALLERS.find((c) => !c.real && passes(c, checks));

// ---- Certificates to inspect ----

export interface Paper {
  name: string;
  signer: string;
  until: number;
  good: boolean;
  why: string;
}
export const PAPERS: readonly Paper[] = [
  { name: 'may.pern.example', signer: TRUSTED, until: 1994, good: false, why: 'pern, not penn. Real registry, wrong name.' },
  { name: '*.penn.example', signer: TRUSTED, until: 1994, good: true, why: 'The star stands for one label, so it covers may.penn.example.' },
  { name: 'may.penn.example.eve.example', signer: TRUSTED, until: 1994, good: false, why: 'The end of a name says who owns it: this belongs to eve.example.' },
  { name: NAME, signer: 'TOWN REGlSTRY', until: 1994, good: false, why: 'A small L in place of an I. Not a signer you trust.' },
  { name: 'penn.example', signer: TRUSTED, until: 1994, good: false, why: 'The family name alone does not cover may.penn.example.' },
  { name: NAME, signer: TRUSTED, until: 1994, good: true, why: 'Right name, trusted signer, in date.' },
];

// ---- Asking a web server ----

export type Method = 'GET' | 'POST' | 'DELETE';
export type Path = '/menu' | '/orders' | '/recipes';
export type Body = 'none' | 'order';
export interface Request {
  method: Method | null;
  path: Path | null;
  body: Body | null;
}
export interface Reply {
  status: number;
  says: string;
}

export function serve({ method, path, body }: Request): Reply {
  if (!method || !path || !body) return { status: 400, says: 'Bad request: it is not finished.' };
  if (path === '/recipes') return { status: 404, says: 'Not found: there is no such page here.' };
  if (path === '/menu') {
    if (method !== 'GET') return { status: 405, says: 'Method not allowed: the menu can only be read.' };
    return body === 'none'
      ? { status: 200, says: 'OK. ROLL 2, BUN 3, LOAF 9.' }
      : { status: 400, says: 'Bad request: GET only asks. It carries no order.' };
  }
  if (method === 'GET') return { status: 405, says: 'Method not allowed: GET only reads, and must change nothing.' };
  if (method === 'DELETE') return { status: 405, says: 'Method not allowed: nobody cancels the whole book.' };
  return body === 'order' ? { status: 201, says: 'Created: order 57 is in the book.' } : { status: 400, says: 'Bad request: the order is empty.' };
}

// ---- Browser or shop ----

export type Side = 'browser' | 'server';
export const JOBS = [
  { id: 'layout', words: 'Draw the menu nicely', side: 'browser' },
  { id: 'total', words: 'Add up as she types', side: 'browser' },
  { id: 'empty', words: 'Point out an empty box', side: 'browser' },
  { id: 'price', words: 'Set the price charged', side: 'server' },
  { id: 'stock', words: 'Check there is flour', side: 'server' },
  { id: 'book', words: 'Keep the order book', side: 'server' },
] as const;
export type Placing = Record<string, Side | undefined>;

/** A visitor who rewrites their own browser, then the wait for honest ones. */
export function splitTrouble(placing: Placing): string | null {
  const unplaced = JOBS.find((j) => !placing[j.id]);
  if (unplaced) return `"${unplaced.words}" has nowhere to happen.`;
  const trusted = JOBS.find((j) => j.side === 'server' && placing[j.id] === 'browser');
  if (trusted) {
    return trusted.id === 'price'
      ? 'A visitor rewrote their own page and bought a loaf for a penny.'
      : trusted.id === 'stock'
        ? 'A visitor switched off the flour check in their browser and ordered 900 loaves.'
        : 'The order book sits in one visitor’s browser. The shop never sees the orders.';
  }
  const slow = JOBS.find((j) => j.side === 'browser' && placing[j.id] === 'server');
  if (slow) return `"${slow.words}" now waits for the shop and back, for every change May makes.`;
  return null;
}

// ---- A slow page ----

export type Fix = 'name' | 'keep' | 'pictures' | 'shop' | 'hers';
export const FIXES: Record<Fix, string> = {
  name: 'Remember the address',
  keep: 'Keep one connection open',
  pictures: 'Make the pictures smaller',
  shop: 'A faster computer at the shop',
  hers: 'A faster computer for May',
};
export interface Bar {
  words: string;
  from: number;
  ms: number;
}
/** How long May must not wait, and how many changes there is money for. */
export const PATIENCE = 1000;
export const BUDGET = 2;

/** One visit, one thing after another. Times are made up, to show where they go. */
export function visit(fixes: ReadonlySet<Fix>): { bars: Bar[]; total: number } {
  const bars: Bar[] = [];
  let at = 0;
  const step = (words: string, ms: number) => {
    if (ms <= 0) return;
    bars.push({ words, from: at, ms });
    at += ms;
  };
  step('Look up name', fixes.has('name') ? 0 : 200);
  step('Connect', 100);
  step('Secure', 100);
  step('Page', (fixes.has('shop') ? 180 : 200) - (fixes.has('hers') ? 10 : 0));
  for (let i = 1; i <= 3; i++) {
    if (!fixes.has('keep')) {
      step('Connect', 100);
      step('Secure', 100);
    }
    step(`Picture ${i}`, fixes.has('pictures') ? 100 : 500);
  }
  return { bars, total: at };
}
