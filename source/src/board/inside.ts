import { button, el, openDialog } from '../engine/dom';
import type { ActivityContext } from '../engine/types';
import type { Circuit, Inputs, Wire } from '../sim/circuit';
import { behaviour } from '../sim/logic';
import { WORDS } from '../sim/words';
import { savedWires } from './activity';
import { Board, type BoardOptions } from './board';
import type { PlacedPart } from './parts';

/** What is inside each boxed part: the board where the player built it. */
export interface Inside {
  title: string;
  /** The step whose saved wires fill the box. Missing for boxes that always come ready-made. */
  step?: string;
  circuit: Circuit<PlacedPart>;
  /** Used when the player has not built it. */
  solution: readonly Wire[];
  /** Which switch on that board stands for each input, in order. */
  ins: readonly string[];
  /** Instead of 'ins': sets the switches from the numbers coming in. */
  set?(ins: readonly number[]): Inputs;
  /** For parts that remember: what to do, in order, so that this board holds what the box holds. */
  recall?(outs: readonly number[]): Inputs[];
  /** Shown under the board. */
  note?: string;
  paint?: BoardOptions['paint'];
}
export type Workshop = Record<string, Inside>;

const plain = (kind: string) => kind.replace(/V$/, '');
export const opens = (workshop: Workshop | undefined, part: PlacedPart): boolean =>
  workshop?.[plain(part.kind)] !== undefined;
/** The names of a part's pins, one level up. */
const names = (kind: string) => {
  const word = WORDS[kind];
  return word
    ? { ins: Object.keys(word.ins), outs: Object.keys(word.outs) }
    : { ins: behaviour(kind)?.ins ?? [], outs: behaviour(kind)?.outs ?? [] };
};

/** Opens a boxed part, live, with the signals it is receiving. Boxes inside it open too. */
export function openInside(
  workshop: Workshop,
  part: PlacedPart,
  outer: Board,
  context: Pick<ActivityContext, 'store' | 'theme'>,
  /** For boards without wires: what the part is hearing and holding. */
  live?: { ins: number[]; outs: number[] },
): void {
  const holder = el('div', { className: 'inside' });
  const path = el('nav', { className: 'path', attrs: { 'aria-label': 'Levels' } });
  const caption = el('p');
  const trail: { kind: string; ins: number[]; outs: number[] }[] = [];

  const enter = (from: Board, p: PlacedPart) => {
    const { ins, outs } = names(p.kind);
    const read = (pins: readonly string[]) => pins.map((name) => from.numberAt(`${p.id}.${name}`));
    const known = p === part ? live : undefined;
    trail.push({ kind: plain(p.kind), ins: known?.ins ?? read(ins), outs: known?.outs ?? read(outs) });
    render();
  };

  const render = () => {
    const { kind, ins, outs } = trail.at(-1)!;
    const entry = workshop[kind]!;
    const own = entry.step !== undefined && context.store.data.puzzles[entry.step]?.solved === true;
    const mine = own ? savedWires(entry.circuit, context.store.data.creations[entry.step!]) : [];
    const now = entry.set?.(ins) ?? Object.fromEntries(entry.ins.map((id, i) => [id, ins[i] === 1]));
    const [first, ...rest] = [...(entry.recall?.(outs) ?? []), now];
    const board: Board = new Board({
      theme: context.theme,
      circuit: entry.circuit,
      wires: mine.length ? mine : entry.solution,
      inputs: first,
      paint: entry.paint,
      readonly: true,
      tips: () => context.store.data.settings.partTips,
      canInspect: (inner) => opens(workshop, inner),
      onInspect: (inner) => enter(board, inner),
    });
    for (const inputs of rest) board.setInputs(inputs);
    holder.replaceChildren(board.el);
    caption.textContent = mine.length ? 'You wired this one.' : 'This one came ready-made.';
    if (entry.circuit.level === 'electric') caption.textContent += ' Nothing but switches moving switches.';
    if (entry.note) caption.textContent += ` ${entry.note}`;
    path.replaceChildren(
      ...trail.map(({ kind: k }, i) => {
        const b = button(workshop[k]!.title, () => {
          trail.length = i + 1;
          render();
        });
        b.disabled = i === trail.length - 1;
        return b;
      }),
    );
  };

  if (!opens(workshop, part)) return;
  void openDialog('Inside the box', (close) => {
    enter(outer, part);
    return [path, holder, caption, button('Close', close, 'main')];
  }, 'wide');
}
