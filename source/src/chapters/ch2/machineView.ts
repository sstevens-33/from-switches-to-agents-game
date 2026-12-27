// The finished machine seen from the front: registers, adder and tube, with the open path lit.
import { Board } from '../../board/board';
import { openInside, opens } from '../../board/inside';
import { TUBE, crankWheel, drawByte } from '../../board/memoryParts';
import type { PlacedPart, Theme } from '../../board/parts';
import { reducedMotion } from '../../engine/dom';
import { box, line, rect, text, type Ctx } from '../../engine/pixel';
import type { ActivityContext } from '../../engine/types';
import type { Circuit } from '../../sim/circuit';
import { Cpu, decode, needsBox, type Beat, type Control, type Op, type Signals } from '../../sim/cpu';
import { THEME, WORKSHOP } from './circuits';

type Path = readonly (readonly [number, number])[];

const part = (id: string, x: number, y: number, name: string): PlacedPart => ({ id, kind: id, x, y, name });
export const TUBE_AT = { x: 164, y: 12 };
export const tubePart = part('tube', TUBE_AT.x, TUBE_AT.y, 'Memory tube');
const MACHINE: Circuit<PlacedPart> = {
  level: 'picture',
  parts: [
    part('lineCounter', 12, 12, 'Line counter'),
    part('instruction', 12, 48, 'Instruction register'),
    part('accumulator', 12, 100, 'Register A'),
    part('adderBox', 96, 100, 'Adder'),
    part('tape', 12, 144, 'Paper tape'),
    part('bigCrank', 112, 140, 'Crank'),
    tubePart,
  ],
  fixed: [],
};

/** Where numbers can travel. Each ends where it arrives. */
const PATHS = {
  pickNext: [[72, 20], [203, 20]],
  bring: [[170, 57], [144, 57]],
  pickBox: [[144, 72], [165, 72]],
  jump: [[52, 48], [52, 40]],
  fromBox: [[172, 118], [144, 118]],
  toA: [[172, 118], [156, 118], [156, 134], [40, 134], [40, 128]],
  aToAdder: [[68, 108], [96, 108]],
  adderToA: [[96, 120], [68, 120]],
  toBox: [[40, 100], [40, 90], [164, 90]],
  print: [[24, 128], [24, 148]],
} satisfies Record<string, Path>;

const openPaths = (s: Signals, op: Op): (keyof typeof PATHS)[] => {
  if (s.fetch) return ['pickNext', 'bring'];
  if (s.boxTakes) return ['pickBox', 'toBox'];
  if (s.aTakes) return s.fromAdder ? ['pickBox', 'fromBox', 'aToAdder', 'adderToA'] : ['pickBox', 'toA'];
  if (s.jump) return ['jump'];
  if (s.print) return ['print'];
  return needsBox(op) && !op.startsWith('JUMP') ? ['pickBox'] : [];
};

/** A path is three pixels wide: quiet when closed, bright with moving dots when open. */
export function drawPath(ctx: Ctx, path: Path, open: boolean, time: number, theme: Theme = THEME): void {
  const { dark, mid, light } = theme;
  for (let i = 0; i + 1 < path.length; i++) {
    const [[ax, ay], [bx, by]] = [path[i]!, path[i + 1]!];
    const place = (color: string, o: number) =>
      rect(ctx, color, Math.min(ax, bx) - o, Math.min(ay, by) - o, Math.abs(bx - ax) + o * 2 + 1, Math.abs(by - ay) + o * 2 + 1);
    place(open ? light : mid, 1);
    if (!open) continue;
    const length = Math.abs(bx - ax) + Math.abs(by - ay);
    const [ux, uy] = [Math.sign(bx - ax), Math.sign(by - ay)];
    for (let d = reducedMotion() ? 3 : Math.floor(time / 45) % 7; d <= length; d += 7) rect(ctx, dark, ax + ux * d, ay + uy * d, 2, 1);
  }
  const [end, before] = [path.at(-1)!, path.at(-2)!];
  const [ux, uy] = [Math.sign(end[0] - before[0]), Math.sign(end[1] - before[1])];
  for (let i = 0; i < 4; i++) {
    const [x, y] = [end[0] - ux * i, end[1] - uy * i];
    rect(ctx, open ? light : mid, x - (uy ? i : 0), y - (ux ? i : 0), uy ? i * 2 + 1 : 1, ux ? i * 2 + 1 : 1);
  }
}

/** Two columns of sixteen boxes. The picked one is framed; marked ones have their number in reverse. */
export function drawBoxes(
  ctx: Ctx,
  boxes: readonly number[],
  picked: number | null,
  marked: ReadonlySet<number> = new Set(),
  theme: Theme = THEME,
): void {
  const { dark, metal, light } = theme;
  boxes.forEach((value, i) => {
    const x = TUBE_AT.x + TUBE.left + (i >= 16 ? TUBE.column : 0);
    const y = TUBE_AT.y + TUBE.top + (i % 16) * TUBE.row;
    const chosen = i === picked;
    if (chosen) rect(ctx, light, x - 2, y - 1, 46, 7);
    else if (marked.has(i)) rect(ctx, metal, x - 2, y - 1, 11, 7);
    text(ctx, chosen || marked.has(i) ? dark : metal, String(i).padStart(2, '0'), x, y, { small: true });
    drawByte(ctx, chosen ? dark : light, chosen ? dark : metal, value, x + 11, y + 1);
  });
}

/** An instruction in words: 'LOAD 28', 'JUMP IF 0 to 8'. */
export const inWords = (byte: number): string => {
  const { op, box } = decode(byte);
  if (!needsBox(op)) return op;
  return op === 'JUMP' ? `JUMP to ${box}` : op === 'JUMP0' ? `JUMP IF 0 to ${box}` : `${op} ${box}`;
};

export const bitsOf = (value: number, count: number) => value.toString(2).padStart(count, '0');

export interface MachineOptions {
  /** Show the instruction only as digits, so the player reads the code. */
  coded?: boolean;
  /** The painted crank was turned. Without this it can't be pressed. */
  onCrank?(): void;
}

export class MachineView {
  readonly board: Board;
  cpu = new Cpu([]);
  private last: { beat: Beat; op: Op; at: number } | null = null;
  private turned = 0;
  private readonly theme: Theme;

  constructor(context: ActivityContext, options: MachineOptions = {}) {
    this.theme = context.theme;
    const board: Board = new Board({
      theme: context.theme,
      circuit: MACHINE,
      readonly: true,
      still: !options.onCrank,
      paint: (ctx, _board, time) => this.paint(ctx, time, options.coded === true),
      tips: () => context.store.data.settings.partTips,
      onChange: () => board.inputs.bigCrank === true && options.onCrank?.(),
      canInspect: (p) => opens(WORKSHOP, p),
      onInspect: (p) => openInside(WORKSHOP, p, board, context, this.live(p.id)),
    });
    this.board = board;
  }

  private live(id: string): { ins: number[]; outs: number[] } {
    const { cpu } = this;
    const held = { accumulator: cpu.a, lineCounter: cpu.line, instruction: cpu.instruction }[id] ?? 0;
    return { ins: id === 'adderBox' ? [cpu.a, cpu.read] : [cpu.picked], outs: [held] };
  }

  load(boxes: readonly number[], control?: Control): void {
    this.cpu = new Cpu(boxes, control);
    this.last = null;
    this.turned = 0;
  }

  /** One turn of the crank. */
  beat(byHand?: Signals): Beat | null {
    const before = decode(this.cpu.instruction).op;
    const beat = this.cpu.beat(byHand);
    if (!beat) return null;
    this.last = { beat, op: beat.signals.fetch ? 'HALT' : before, at: performance.now() };
    this.turned++;
    return beat;
  }

  /** Takes the last turn back. */
  back(state: ReturnType<Cpu['keep']>): void {
    this.cpu.restore(state);
    this.last = null;
  }

  private paint(ctx: Ctx, time: number, coded: boolean): void {
    const { cpu, last, theme } = this;
    const { dark, mid, metal, light } = theme;
    const open = new Set(last ? openPaths(last.beat.signals, last.op) : []);
    for (const [name, path] of Object.entries(PATHS)) if (!open.has(name as keyof typeof PATHS)) drawPath(ctx, path, false, time, theme);
    for (const name of open) drawPath(ctx, PATHS[name], true, time, theme);

    text(ctx, light, String(cpu.line).padStart(2, '0'), 42, 26);
    // Which half of the instruction the last beat was.
    const half = !last ? null : last.beat.signals.fetch ? 'FETCH' : 'DO';
    [['FETCH', 82], ['DO', 122]].forEach(([word, x]) => {
      const now = word === half;
      box(ctx, now ? light : mid, now ? light : dark, (x as number) - 3, 29, (word as string).length * 6 + 5, 11);
      text(ctx, now ? dark : metal, word as string, x as number, 31);
    });

    const { box: where } = decode(cpu.instruction);
    const digits = bitsOf(cpu.instruction, 8);
    if (coded) {
      text(ctx, light, digits.slice(0, 3), 30, 60, { scale: 1 });
      text(ctx, light, digits.slice(3), 72, 60);
      text(ctx, metal, 'WHAT', 38, 71, { small: true, align: 'center' });
      text(ctx, metal, `BOX ${where}`, 87, 71, { small: true, align: 'center' });
    } else {
      text(ctx, light, this.blank ? '' : inWords(cpu.instruction), 18, 60);
      text(ctx, metal, `${digits.slice(0, 3)} ${digits.slice(3)}`, 18, 71, { small: true });
    }
    text(ctx, light, String(cpu.a), 40, 113, { align: 'center' });
    text(ctx, light, last?.beat.signals.minus ? '-' : '+', 118, 113);

    let shown = '';
    for (const n of [...cpu.tape].reverse()) {
      const longer = shown ? `${n} ${shown}` : String(n);
      if (longer.length > 11) break;
      shown = longer;
    }
    text(ctx, dark, shown, 30, 154);

    crank: {
      const since = last ? performance.now() - last.at : 1e4;
      if (reducedMotion() || since > 240) break crank;
      rect(ctx, mid, 113, 141, 42, 30);
      crankWheel(ctx, theme, 134, 156, 12, since / 240);
    }
    if (cpu.stopped) {
      box(ctx, light, dark, 114, 142, 40, 13);
      text(ctx, light, 'STOP', 134, 145, { align: 'center' });
    }
    drawBoxes(ctx, cpu.boxes, last ? last.beat.box : null, undefined, theme);
    // A little sweep of light, as on a real tube.
    if (!reducedMotion()) {
      const y = TUBE_AT.y + 20 + ((time / 18) % 108);
      line(ctx, mid, TUBE_AT.x + 40, y, TUBE_AT.x + 108, y);
      drawBoxes(ctx, cpu.boxes, last ? last.beat.box : null, undefined, theme);
    }
  }
  /** Nothing has been fetched yet. */
  private get blank(): boolean {
    return this.cpu.beats === 0;
  }
}
