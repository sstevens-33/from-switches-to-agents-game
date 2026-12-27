// Unpacks a machine all the way down to single NANDs and runs those. Used to prove that nothing in
// the game's CPU is magic, and to count what it is made of.
import type { Wire, Part } from './circuit';
import { isSource } from './circuit';
import { behaviour } from './logic';

/** The board inside a box: its wires, and which switches stand for its inputs. */
export interface Blueprint {
  circuit: { parts: readonly Part[]; fixed: readonly Wire[] };
  solution: readonly Wire[];
  ins: readonly string[];
}

export class NandNet {
  /** Input nets of each NAND, and the net it drives. */
  private readonly a: number[] = [];
  private readonly b: number[] = [];
  private readonly out: number[] = [];
  /** Net 0 is always 0. */
  readonly value: number[] = [0];
  private readonly listeners: number[][] = [[]];
  private queue: number[] = [];

  constructor(private readonly blueprints: Readonly<Record<string, Blueprint>>) {}

  get size(): number {
    return this.a.length;
  }

  net(): number {
    this.listeners.push([]);
    return this.value.push(0) - 1;
  }

  nand(a: number, b: number, out = this.net()): number {
    const i = this.a.push(a) - 1;
    this.b.push(b);
    this.out.push(out);
    this.listeners[a]!.push(i);
    this.listeners[b]!.push(i);
    this.queue.push(i);
    return out;
  }

  /** Adds a boxed part by unpacking the board inside it, box within box. Returns its outputs. */
  part(kind: string, ins: readonly number[]): number[] {
    if (kind === 'nand') return [this.nand(ins[0]!, ins[1]!)];
    const { circuit, solution, ins: switches } = this.blueprints[kind]!;
    const wires = [...circuit.fixed, ...solution];
    const nets = new Map<string, number>();
    switches.forEach((id, i) => nets.set(`${id}.out`, ins[i]!));
    // Outputs exist before their parts do, because loops need them.
    const boxes = circuit.parts.filter((p) => !isSource(p.kind) && !p.kind.startsWith('output'));
    const outs = (p: Part) => behaviour(p.kind)!.outs.map((n) => `${p.id}.${n}`);
    for (const p of boxes) for (const pin of outs(p)) nets.set(pin, this.net());
    const hear = (pin: string) => nets.get(wires.find((w) => w.includes(pin))?.find((end) => end !== pin) ?? '') ?? 0;
    for (const p of boxes) {
      const heard = behaviour(p.kind)!.ins.map((n) => hear(`${p.id}.${n}`));
      if (p.kind === 'nand') this.nand(heard[0]!, heard[1]!, nets.get(`${p.id}.out`));
      else this.part(p.kind.replace(/V$/, ''), heard).forEach((net, i) => this.join(net, nets.get(outs(p)[i]!)!));
    }
    return circuit.parts.filter((p) => p.kind.startsWith('output')).map((p) => hear(`${p.id}.in`));
  }

  /** Makes everything that listened to 'to' listen to 'from' as well: one wire, two names. */
  private readonly same = new Map<number, number>();
  join(from: number, to: number): void {
    this.same.set(to, from);
  }

  /** Call once, when everything is built. */
  finish(): void {
    const real = (net: number): number => (this.same.has(net) ? real(this.same.get(net)!) : net);
    this.listeners.forEach((l) => (l.length = 0));
    for (let i = 0; i < this.size; i++) {
      this.a[i] = real(this.a[i]!);
      this.b[i] = real(this.b[i]!);
      this.listeners[this.a[i]!]!.push(i);
      this.listeners[this.b[i]!]!.push(i);
    }
    this.real = real;
  }
  private real: (net: number) => number = (n) => n;

  set(net: number, value: number): void {
    if (this.value[net] === value) return;
    this.value[net] = value;
    for (const i of this.listeners[net]!) this.queue.push(i);
  }
  get(net: number): number {
    return this.value[this.real(net)]!;
  }

  /** Lets NANDs react, one after another, until nothing changes. Returns false if they never agree. */
  settle(limit = 2_000_000): boolean {
    for (let at = 0; at < this.queue.length; at++) {
      if (at > limit) return false;
      const i = this.queue[at]!;
      this.set(this.out[i]!, this.value[this.a[i]!]! && this.value[this.b[i]!]! ? 0 : 1);
    }
    this.queue = [];
    return true;
  }
}
