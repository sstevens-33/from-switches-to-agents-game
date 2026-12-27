import { settleElectric } from './electric';
import { settleLogic } from './logic';
import { settleWords } from './words';

/** A connection point, written 'part.pin', such as 'relayA.arm'. */
export type Pin = string;
export type Wire = readonly [Pin, Pin];
/** How the switches and buttons stand. A stack of number cards has a number. */
export type Inputs = Readonly<Record<string, boolean | number>>;

export interface Part {
  id: string;
  kind: string;
}

/**
 * Levels of the same machine. 'electric' solves real voltages and currents, so loops, short
 * circuits and overloads behave as they should. 'logic' works in on and off only, one level up.
 * 'word' is one level above that: a wire can be a bundle of eight, carrying a whole number.
 * 'picture' has no wires. Something else works the machine, and the board only shows its parts.
 */
export interface Circuit<P extends Part = Part> {
  level: 'electric' | 'logic' | 'word' | 'picture';
  parts: readonly P[];
  /** Wires that come with the board and can't be cut. */
  fixed: readonly Wire[];
}

export type Fault =
  /** Plus and minus joined with nothing in between. */
  | { kind: 'short' }
  /** A switch is carrying more current than it can take. */
  | { kind: 'overload'; part: string }
  /** The circuit keeps changing its own mind, like a buzzer. */
  | { kind: 'unstable' };

export interface Reading {
  /** For each wire: above 0 when current runs from its first pin to its second, below 0 for the reverse. */
  flow: number[];
  /** Lamps that are lit, relays that are pulled in, and input switches that are on. */
  on: Record<string, boolean>;
  /** Logic level only: the value on every output pin. Also what a feedback loop remembers. */
  pins: Record<Pin, boolean>;
  /** Word level only: the number on every output pin, and what each part remembers. */
  values?: Record<Pin, number>;
  fault: Fault | null;
}

/** Parts the player works by hand. They send a value and listen to nothing. */
export const isSource = (kind: string): boolean =>
  ['input', 'inputV', 'push', 'pushRest1', 'crank', 'bigCrank', 'cards'].includes(kind);

/** Works out what the circuit does. Pass the previous reading so that feedback loops keep their state. */
export function settle(circuit: Circuit, wires: readonly Wire[], inputs: Inputs, before?: Reading): Reading {
  const all = [...circuit.fixed, ...wires];
  switch (circuit.level) {
    case 'electric':
      return settleElectric(circuit.parts, all, inputs, before);
    case 'logic':
      return settleLogic(circuit.parts, all, inputs, before);
    case 'word':
      return settleWords(circuit.parts, all, inputs, before);
    case 'picture':
      return { flow: [], on: Object.fromEntries(circuit.parts.map((p) => [p.id, inputs[p.id] === true])), pins: {}, fault: null };
  }
}

export type Values = Readonly<Record<string, boolean | number>>;

export interface Row {
  set: Inputs;
  want: Values;
  /** A crank that gets one full turn after the switches are set. */
  turn?: string;
  /** What the player would do: 'Press SET'. Used where rows follow each other. */
  does?: string;
}

export interface RowResult {
  ok: boolean;
  got: Record<string, boolean | number>;
  reading: Reading;
}

/** One full turn of a crank: the beat comes, and goes. */
export function turn(circuit: Circuit, wires: readonly Wire[], inputs: Inputs, crank: string, before?: Reading): Reading {
  const up = settle(circuit, wires, { ...inputs, [crank]: true }, before);
  const down = settle(circuit, wires, { ...inputs, [crank]: false }, up);
  return up.fault ? { ...down, fault: up.fault } : down;
}

/**
 * Tries the rows and compares the lamps. This is the only way puzzles are judged. Each row starts
 * from rest, unless they follow each other: then the machine keeps what it remembers.
 */
export function tryRows(circuit: Circuit, wires: readonly Wire[], rows: readonly Row[], inOrder = false): RowResult[] {
  let before: Reading | undefined;
  let inputs: Inputs = {};
  return rows.map((row) => {
    inputs = inOrder ? { ...inputs, ...row.set } : row.set;
    let reading = settle(circuit, wires, inputs, before);
    if (row.turn && !reading.fault) reading = turn(circuit, wires, inputs, row.turn, reading);
    if (inOrder) before = reading;
    const got = Object.fromEntries(
      Object.entries(row.want).map(([id, want]) =>
        typeof want === 'number' ? [id, reading.values?.[id] ?? 0] : [id, reading.on[id] === true],
      ),
    );
    const ok = !reading.fault && Object.entries(row.want).every(([id, want]) => got[id] === want);
    return { ok, got, reading };
  });
}

/** Reads a list of lamps or switches as a binary number, smallest place first. */
export const toNumber = (bits: readonly string[], on: Values): number =>
  bits.reduce((sum, id, place) => sum + (on[id] ? 2 ** place : 0), 0);

/** The reverse: which switches spell a number. */
export const toBits = (bits: readonly string[], value: number): Record<string, boolean> =>
  Object.fromEntries(bits.map((id, place) => [id, Math.floor(value / 2 ** place) % 2 === 1]));
