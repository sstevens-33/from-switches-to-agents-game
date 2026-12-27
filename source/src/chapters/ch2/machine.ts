// Chapter 2's own kinds of puzzle: filling boxes, working the CPU by hand, writing programs, near and far.
import { benchItems } from '../../board/activity';
import { Board } from '../../board/board';
import { openInside, opens } from '../../board/inside';
import type { PlacedPart, Theme } from '../../board/parts';
import { audio } from '../../engine/audio';
import { button, el, reducedMotion, wait } from '../../engine/dom';
import { box, disc, rect, text } from '../../engine/pixel';
import type { ActivityContext, BenchItem, Outcome, StepDef } from '../../engine/types';
import { toBits, toNumber, type Circuit } from '../../sim/circuit';
import { OPS, decode, encode, needsBox, spell, type Control, type Op, type Signals } from '../../sim/cpu';
import { BOXES, WordMachine } from '../../sim/words';
import { savedWires } from '../../board/activity';
import * as c from './circuits';
import { MachineView, bitsOf, inWords, drawBoxes, drawPath, tubePart } from './machineView';
import * as p from './programs';

const pause = (ms: number) => wait(reducedMotion() ? 0 : ms);

/** The player's own control wiring, if they made it. */
export function ownControl(context: ActivityContext): Control | undefined {
  const { puzzles, creations } = context.store.data;
  const wires = savedWires(c.control.circuit, creations['2.control']);
  return puzzles['2.control']?.solved && wires.length ? c.controlFrom(wires) : undefined;
}

/** A list of things to do, one after another. */
function taskList(labels: readonly string[], reached: number): HTMLElement {
  return el(
    'ol',
    { className: 'targets' },
    ...labels.map((label, i) =>
      el('li', { className: i < reached ? 'right' : i === reached ? 'here' : '' }, `${label}${i < reached ? ' ✓' : ''}`),
    ),
  );
}

// ---- Numbered boxes ----

const WHERE = Array.from({ length: 5 }, (_, i) => `B${i}`);
const WHAT = Array.from({ length: 8 }, (_, i) => `N${i}`);
const levers = (ids: readonly string[], y: number, name: string): PlacedPart[] =>
  ids.map((id, i) => ({
    id,
    kind: 'inputV',
    x: 8 + (ids.length - 1 - i) * 20,
    y,
    name: `${name}, worth ${2 ** i}`,
    label: String(2 ** i),
  }));
const BOX_BOARD: Circuit<PlacedPart> = {
  level: 'picture',
  parts: [
    ...levers(WHERE, 44, 'Which box'),
    { id: 'WRITE', kind: 'inputV', x: 136, y: 44, name: 'WRITE switch', label: 'WRITE' },
    { id: 'bigCrank', kind: 'bigCrank', x: 8, y: 72, name: 'Crank' },
    ...levers(WHAT, 136, 'Number'),
    tubePart,
  ],
  fixed: [],
};

export const boxes: StepDef['create'] = (context) => {
  const goals = [
    { label: 'Put 42 in box 5', where: 5, what: 42 },
    { label: 'Put 5 in box 12', where: 12, what: 5 },
    { label: 'Bring box 5 back', where: 5, what: 42 },
  ];
  const saved = (context.saved as { reached?: unknown } | undefined)?.reached;
  let reached = Number.isInteger(saved) ? Math.max(0, Math.min(2, saved as number)) : 0;

  // The same memory the CPU uses, with switches where the CPU has registers.
  const memory = new WordMachine(
    [
      { id: 'where', kind: 'cards' },
      { id: 'what', kind: 'cards' },
      { id: 'write', kind: 'input' },
      { id: 'beat', kind: 'crank' },
      { id: 'm', kind: 'memory' },
    ],
    [['where.out', 'm.box'], ['what.out', 'm.d'], ['write.out', 'm.take'], ['beat.out', 'm.beat']],
  );
  const held = (i: number) => memory.get(`m.#${i}`);
  const all = () => Array.from({ length: BOXES }, (_, i) => held(i));
  for (const g of goals.slice(0, reached)) memory.set(`m.#${g.where}`, g.what);

  const panel = el('div');
  const now = el('p', { className: 'now', attrs: { role: 'status' } });
  const show = () => {
    panel.replaceChildren(taskList(goals.map((g) => g.label), reached), now);
    now.textContent = `Box ${where()} holds ${memory.get('m.q')}`;
  };
  const where = () => toNumber(WHERE, board.inputs);
  const update = () => {
    memory.set('where.out', where());
    memory.set('what.out', toNumber(WHAT, board.inputs));
    memory.set('write.out', board.inputs.WRITE ? 1 : 0);
    memory.set('beat.out', board.inputs.bigCrank ? 1 : 0);
    memory.settle();
    show();
  };
  const board: Board = new Board({
    theme: context.theme,
    circuit: BOX_BOARD,
    readonly: true,
    tips: () => context.store.data.settings.partTips,
    canInspect: (part) => opens(c.WORKSHOP, part),
    onInspect: (part) => openInside(c.WORKSHOP, part, board, context, { ins: [where()], outs: [] }),
    onChange: () => {
      update();
      context.changed();
    },
    paint: (ctx) => {
      const { metal, light } = c.THEME;
      text(ctx, metal, 'BOX', 10, 15);
      text(ctx, light, String(where()), 34, 15);
      text(ctx, metal, 'HOLDS', 64, 77);
      text(ctx, light, String(memory.get('m.q')), 64, 90, { scale: 2 });
      text(ctx, metal, 'NUMBER', 10, 111);
      text(ctx, light, String(toNumber(WHAT, board.inputs)), 52, 111);
      drawBoxes(ctx, all(), where());
    },
  });
  update();

  return {
    el: board.el,
    panel,
    score: () => reached / goals.length,
    async test(): Promise<Outcome> {
      const goal = goals[reached] ?? goals.at(-1)!;
      const fail = (message: string): Outcome => (audio.play('fail'), { solved: false, message });
      const lost = goals.slice(0, reached).find((g) => held(g.where) !== g.what);
      if (lost) return fail(`Box ${lost.where} holds ${held(lost.where)} now. It should still hold ${lost.what}. Put it back first.`);
      if (reached < 2 && held(goal.where) !== goal.what) return fail(`Box ${goal.where} holds ${held(goal.where)}. I was asked for ${goal.what}.`);
      if (reached === 2) {
        if (where() !== goal.where) return fail(`You are looking at box ${where()}, not box ${goal.where}.`);
        if (board.inputs.WRITE) return fail('That is the box, but WRITE is still on. One more turn and it is gone.');
      }
      reached++;
      show();
      if (reached === goals.length) return { solved: true, message: '' };
      audio.play('win');
      return { solved: false, message: `Yes. Next: ${goals[reached]!.label.toLowerCase()}.` };
    },
    async solve() {
      board.busy = true;
      const move = async (inputs: Record<string, boolean>) => {
        for (const [id, on] of Object.entries(inputs)) {
          if ((board.inputs[id] === true) === on) continue;
          board.setInputs({ [id]: on });
          audio.play('switch');
          update();
          await pause(170);
        }
      };
      for (; reached < goals.length; reached++) {
        const goal = goals[reached]!;
        const wanted = reached < 2 || held(goal.where) !== goal.what;
        await move({ WRITE: false, ...toBits(WHERE, goal.where) });
        if (wanted) {
          await move({ ...toBits(WHAT, goal.what), WRITE: true });
          await move({ bigCrank: true });
          await move({ bigCrank: false, WRITE: false });
        }
        await pause(500);
      }
      reached = goals.length - 1;
      show();
      board.busy = false;
    },
    clear: () => {
      board.setInputs(Object.fromEntries([...WHERE, ...WHAT, 'WRITE'].map((id) => [id, false])));
      update();
    },
    spotlight: (ids) => board.spotlight(ids),
    bench: benchItems(BOX_BOARD, context.theme),
    save: () => ({ reached }),
  };
};

// ---- Working the CPU by hand ----

interface Choice {
  id: string;
  label: string;
  open: Signals;
  /** What happens when it is opened at the wrong time. */
  wrong: string;
}
const CHOICES: readonly Choice[] = [
  { id: 'fetch', label: 'Next box → INSTRUCTION', open: { fetch: true }, wrong: 'That fetched the next instruction before this one was done.' },
  { id: 'load', label: 'Picked box → A', open: { aTakes: true }, wrong: 'That copied the box into A.' },
  { id: 'store', label: 'A → picked box', open: { boxTakes: true }, wrong: 'That copied A into the box.' },
  { id: 'add', label: 'A + picked box → A', open: { aTakes: true, fromAdder: true }, wrong: 'That added the box to A.' },
  { id: 'sub', label: 'A - picked box → A', open: { aTakes: true, fromAdder: true, minus: true }, wrong: 'That took the box away from A.' },
  { id: 'stop', label: 'Open nothing and stop', open: { stop: true }, wrong: 'That stopped the machine too soon.' },
];
const CODE_CARD: readonly (readonly [Op, string])[] = [
  ['HALT', 'stop'],
  ['LOAD', 'copy the box to A'],
  ['STORE', 'copy A to the box'],
  ['ADD', 'A + box, into A'],
  ['SUB', 'A - box, into A'],
];
const CARD_MORE: readonly (readonly [Op, string])[] = [
  ['JUMP', 'go to that line'],
  ['JUMP0', 'go, if A is 0'],
  ['OUT', 'print A'],
];
const opName = (op: Op) => (op === 'JUMP0' ? 'JUMP IF 0' : op);
const codeCard = (rows: readonly (readonly [Op, string])[]) =>
  el('table', { className: 'codes' }, el('caption', { textContent: 'What the first three digits say' }),
    el('tbody', {}, ...rows.map(([op, does]) => el('tr', {}, el('td', { textContent: bitsOf(OPS.indexOf(op), 3) }), el('th', { textContent: opName(op), scope: 'row' }), el('td', { textContent: does })))));

export const BY_HAND = { program: ['LOAD 28', 'ADD 29', 'STORE 31', 'HALT'], data: { 28: 57, 29: 75, 31: 0 } };

export const byHand: StepDef['create'] = (context) => {
  const view = new MachineView(context, { coded: true });
  const start = () => view.load(p.fill(p.program(BY_HAND.program), BY_HAND.data));
  start();
  // Every right turn there is: fetch and do, four times.
  const total = BY_HAND.program.length * 2;
  const right = (): string => (view.cpu.doing ? { LOAD: 'load', ADD: 'add', STORE: 'store', HALT: 'stop' }[decode(view.cpu.instruction).op as string]! : 'fetch');

  const radios = CHOICES.map((choice) => el('input', { type: 'radio', name: 'path', value: choice.id }));
  const picker = el(
    'fieldset',
    { className: 'choices' },
    el('legend', { textContent: 'Open this path' }),
    ...CHOICES.map((choice, i) => el('label', {}, radios[i]!, choice.label)),
  );
  const chosen = () => CHOICES[radios.findIndex((r) => r.checked)];
  const go = (choice: Choice) => {
    audio.play('crank');
    return view.beat(choice.open);
  };
  const said = (choice: Choice): string => {
    const { cpu } = view;
    const { op, box: where } = decode(cpu.instruction);
    switch (choice.id) {
      case 'fetch':
        return cpu.line === 1
          ? 'Fetched. The first three digits say what to do. Find them on the card, then open that path.'
          : `Fetched from box ${cpu.line - 1}. The line counter moved on to ${cpu.line}.`;
      case 'load':
        return `Done. A holds ${cpu.a}, a copy of box ${where}. Now fetch the next one.`;
      case 'add':
        return `Done. A holds ${cpu.a}. That was your adder.`;
      default:
        return op === 'STORE' ? `Done. Box ${where} holds ${cpu.boxes[where]} now, and so does A.` : '';
    }
  };

  return {
    el: view.board.el,
    panel: el('div', { className: 'stacked' }, picker, codeCard(CODE_CARD)),
    score: () => view.cpu.beats / total,
    async test(): Promise<Outcome> {
      const choice = chosen();
      const fail = (message: string): Outcome => (audio.play('fail'), { solved: false, message });
      if (!choice) return fail('No path is open, so the beat would move nothing. Pick a path first.');
      const need = right();
      const before = view.cpu.keep();
      go(choice);
      if (choice.id !== need) {
        await wait(reducedMotion() ? 300 : 1300);
        const why = view.cpu.doing || need !== 'fetch' ? choice.wrong : `${choice.wrong} But there is nothing left to do here.`;
        view.back(before);
        const { op } = decode(view.cpu.instruction);
        return fail(
          need === 'fetch'
            ? `${why} This instruction is finished, so it is time for the next one. I put it back.`
            : `${why} The digits say ${bitsOf(OPS.indexOf(op), 3)}. Look on the card. I put it back.`,
        );
      }
      for (const r of radios) r.checked = false;
      if (need === 'stop') return { solved: true, message: '' };
      audio.play('row');
      context.changed();
      return { solved: false, message: said(choice) };
    },
    async solve() {
      while (!view.cpu.stopped) {
        const choice = CHOICES.find((x) => x.id === right())!;
        for (const r of radios) r.checked = r.value === choice.id;
        await pause(420);
        if (choice.id === 'stop') return;
        go(choice);
        await pause(620);
      }
    },
    clear: () => {
      start();
      for (const r of radios) r.checked = false;
    },
    spotlight: (ids) => view.board.spotlight(ids),
    bench: machineBench(view, context.theme),
    keys: 'Keys: Tab to the paths, arrows to choose, T to turn the crank, H hint, W what is this.',
  };
};

export const machineBench = (view: MachineView, theme: Theme): BenchItem[] =>
  benchItems(view.board.circuit, theme).filter((item) => item.name !== '');

// ---- Programs ----

const DATA_OPS: readonly Op[] = ['LOAD', 'STORE', 'ADD', 'SUB'];

export const programming =
  (puzzle: p.ProgramPuzzle, options: { teach?: boolean } = {}): StepDef['create'] =>
  (context) => {
    const { names, jobs, lines: count } = puzzle;
    const named = Object.entries(names).map(([box, name]) => [Number(box), name] as const);
    const start = p.program(puzzle.start, count);
    let lines: (number | null)[] = [...(p.savedProgram(context.saved, count) ?? start)];
    const history: (number | null)[][] = [];
    const control = ownControl(context);
    let job = 0;
    let running = 0;
    let busy = false;

    const view = new MachineView(context, { onCrank: () => !busy && turnOnce() });
    const results: ('right' | 'wrong' | '')[] = jobs.map(() => '');

    // ---- The machine ----
    const reset = (which = job) => {
      job = which;
      running = 0;
      view.load(p.fill(lines, jobs[job]!.data), control);
      follow();
    };
    const turnOnce = () => {
      running = 0;
      if (view.cpu.stopped) reset();
      const beat = view.beat();
      if (beat?.signals.print) audio.play('print');
      follow();
    };
    /** Runs until it stops, spreading the beats over about this many milliseconds. */
    const run = async (beats: number, ms: number): Promise<boolean> => {
      const mine = (running = performance.now());
      const began = performance.now();
      const quick = reducedMotion() ? 120 : ms;
      let done = 0;
      while (!view.cpu.stopped && done < beats) {
        const due = Math.min(beats, Math.ceil(((performance.now() - began) / quick) * beats) || 1);
        for (; done < due && !view.cpu.stopped; done++) {
          const printed = view.beat()?.signals.print;
          if (printed) audio.play('print');
          else if (beats < 60) audio.play('tick');
        }
        follow();
        await new Promise(requestAnimationFrame);
        // Something else took over, or the player left.
        if (running !== mine || !view.board.el.isConnected) return false;
      }
      running = 0;
      follow();
      return true;
    };
    const runOrPause = () => {
      if (running) return void ((running = 0), follow());
      if (view.cpu.stopped) reset();
      // Slow enough to follow at first; long programs speed up.
      const beats = Math.min(6000, p.runJob(lines, jobs[job]!, control).beats);
      void run(beats, Math.max(beats * 160 > 6000 ? 6000 : beats * 160, 800));
    };

    // ---- The editor ----
    const list = el('ol', { className: 'program', attrs: { 'aria-label': 'Program' } });
    const values = el('p', { className: 'values' });
    const work = el('ul', { className: 'jobs', attrs: { 'aria-label': 'Jobs' } });
    const length = el('p', { className: 'small' });
    const rows: HTMLLIElement[] = [];

    const change = (i: number, value: number | null) => {
      history.push([...lines]);
      lines[i] = value;
      edited();
    };
    const edited = () => {
      results.fill('');
      audio.play('pick');
      reset();
      context.changed();
    };
    const option = (value: string, label: string, chosen: boolean) => el('option', { value, textContent: label, selected: chosen });

    const drawRow = (i: number) => {
      const li = rows[i]!;
      const byte = lines[i]!;
      const { op } = decode(byte ?? 0);
      const what = el(
        'select',
        { attrs: { 'aria-label': `Line ${i}, instruction` } },
        option('', '', byte === null),
        ...(['LOAD', 'STORE', 'ADD', 'SUB', 'JUMP', 'JUMP0', 'OUT', 'HALT'] as const).map((o) => option(o, opName(o), byte !== null && o === op)),
      );
      what.onchange = () => {
        if (!what.value) change(i, null);
        else {
          const next = what.value as Op;
          const { op, box: where } = decode(lines[i] ?? 0);
          const data = DATA_OPS.includes(next);
          const fits = lines[i] !== null && needsBox(op) && data === DATA_OPS.includes(op);
          change(i, encode(next, needsBox(next) ? (fits ? where : data ? named[0]![0] : 0) : 0));
        }
        // The list itself stays put, so typing a whole word such as LOAD keeps working.
        drawPlace(i);
      };
      li.replaceChildren(el('span', { className: 'number', textContent: String(i) }), what);
      drawPlace(i);
    };
    /** The second list of a line: which box, or which line to go to. */
    const drawPlace = (i: number) => {
      const li = rows[i]!;
      li.querySelector('select + select')?.remove();
      const byte = lines[i]!;
      const { op, box: where } = decode(byte ?? 0);
      if (byte === null || !needsBox(op)) return;
      const places = DATA_OPS.includes(op) ? named.map(([box, name]) => [box, `${box} ${name}`] as const) : lines.map((_, k) => [k, `line ${k}`] as const);
      const known = places.some(([box]) => box === where);
      const to = el(
        'select',
        { attrs: { 'aria-label': `Line ${i}, ${DATA_OPS.includes(op) ? 'box' : 'go to'}` } },
        ...places.map(([box, name]) => option(String(box), name, box === where)),
        ...(known ? [] : [option(String(where), `box ${where}`, true)]),
      );
      to.onchange = () => change(i, encode(op, Number(to.value)));
      li.append(to);
    };
    const drawAll = () => {
      rows.length = 0;
      lines.forEach((_, i) => {
        rows.push(el('li'));
        drawRow(i);
      });
      list.replaceChildren(...rows);
    };

    const beatButton = button('One turn', () => !busy && turnOnce());
    const runButton = button('Run', () => !busy && runOrPause());
    const again = button('Reset', () => !busy && reset());

    /** Keeps the panel in step with the machine. */
    const follow = () => {
      const { cpu } = view;
      const at = cpu.beats === 0 ? -1 : cpu.doing || cpu.stopped ? cpu.line - 1 : cpu.line;
      rows.forEach((li, i) => {
        if (i === at) li.setAttribute('aria-current', 'step');
        else li.removeAttribute('aria-current');
      });
      const held = cpu.boxes;
      values.replaceChildren(...named.map(([box, name]) => el('span', {}, `${name} `, el('strong', { textContent: String(held[box]) }))));
      runButton.textContent = running ? 'Pause' : 'Run';
      for (const b of [beatButton, runButton, again]) b.disabled = busy;
      for (const s of list.querySelectorAll('select')) s.disabled = busy;
      work.replaceChildren(
        ...jobs.map((j, i) => {
          const b = button(`${j.label}${results[i] === 'right' ? ' ✓' : results[i] === 'wrong' ? ' ✗' : ''}`, () => !busy && reset(i));
          b.setAttribute('aria-pressed', String(i === job));
          return el('li', { className: results[i] }, b);
        }),
      );
      const n = p.used(lines);
      length.textContent = puzzle.most ? `${n} lines. ${puzzle.most} or fewer will do.` : '';
      length.hidden = !puzzle.most;
    };
    drawAll();
    reset();

    const teach = el('details', { open: options.teach === true }, el('summary', { textContent: 'What each instruction does' }), codeCard([...CODE_CARD.slice(1), ...CARD_MORE, CODE_CARD[0]!]));
    const solved = p.program(puzzle.solution, count);

    return {
      el: view.board.el,
      panel: el('div', { className: 'stacked' }, work, list, length, values, el('div', { className: 'tools' }, beatButton, runButton, again), teach),
      score: () => {
        const done = jobs.filter((j) => p.runJob(lines, j, control).ok).length / jobs.length;
        const close = solved.filter((l, i) => l !== null && l === lines[i]).length / p.used(solved);
        return (done + close) / 2;
      },
      async test(): Promise<Outcome> {
        const fail = (message: string): Outcome => (audio.play('fail'), { solved: false, message });
        results.fill('');
        if (puzzle.most && p.used(lines) > puzzle.most) return fail(`It works, perhaps, but it takes ${p.used(lines)} lines. Can you say it in ${puzzle.most}?`);
        busy = true;
        for (const [i, j] of jobs.entries()) {
          const want = p.runJob(lines, j, control);
          reset(i);
          const finished = await run(want.stopped ? want.beats : 900, i === 0 ? Math.min(4200, 500 + want.beats * 90) : 1400);
          if (!finished) return ((busy = false), { solved: false, message: '' });
          results[i] = want.ok ? 'right' : 'wrong';
          if (!want.ok) {
            busy = false;
            follow();
            if (!want.stopped) return fail('I am still going round and round. Nothing in this program ever makes me stop.');
            const should = j.print.join(' ');
            if (!want.print.length) return fail(`${j.label}: I stopped without printing anything. I should print ${should}.`);
            const got = want.print.length > 8 ? `${want.print.slice(0, 8).join(' ')} and more` : want.print.join(' ');
            return fail(`${j.label}: I should print ${should}. I printed ${got}.`);
          }
          audio.play('row');
          follow();
          await pause(500);
        }
        busy = false;
        follow();
        return { solved: true, message: '' };
      },
      async solve() {
        busy = true;
        lines = [...start];
        drawAll();
        for (const [i, l] of solved.entries()) {
          if (lines[i] === l) continue;
          lines[i] = l;
          drawRow(i);
          reset();
          rows[i]!.setAttribute('aria-current', 'step');
          audio.play('pick');
          await pause(420);
        }
        busy = false;
        follow();
      },
      clear: () => {
        if (busy) return;
        history.push([...lines]);
        lines = [...start];
        drawAll();
        edited();
      },
      undo: () => {
        const before = history.pop();
        if (!before || busy) return;
        lines = before;
        drawAll();
        edited();
      },
      spotlight: (ids) => view.board.spotlight(ids),
      bench: machineBench(view, context.theme),
      keys: 'Keys: Tab and arrows to fill in lines, T test, Z undo, H hint, W what is this.',
      save: () => ({ program: lines }),
    };
  };

// ---- An instruction as a number ----

export const readCode = (on: Parameters<typeof toNumber>[1]): string => `${spell(toNumber(c.CODE, on)).replace('JUMP0', 'JUMP IF 0')}`;

/** Paints what the eight switches spell. */
export const paintCode = (ctx: CanvasRenderingContext2D, board: Board): void => {
  const { dark, mid, metal, light } = c.THEME;
  const value = toNumber(c.CODE, board.reading.on);
  const { op, box: where } = decode(value);
  for (const [x, w, word, says] of [[24, 88, 'WHAT', opName(op)], [136, 144, 'WHICH BOX', String(where)]] as const) {
    rect(ctx, metal, x, 74, w, 1);
    text(ctx, metal, word, x + w / 2, 14, { align: 'center' });
    box(ctx, metal, dark, x, 82, w, 22);
    text(ctx, light, says, x + w / 2, 89, { align: 'center' });
  }
  text(ctx, metal, 'AS ONE NUMBER', 160, 124, { align: 'center' });
  box(ctx, light, mid, 124, 136, 72, 26);
  text(ctx, light, String(value), 160, 142, { scale: 2, align: 'center' });
};
export const codePanel = () => codeCard(CODE_CARD);

// ---- Near and far ----

const NEAR_BOARD: Circuit<PlacedPart> = {
  level: 'picture',
  parts: [
    { id: 'accumulator', kind: 'accumulator', x: 12, y: 16, name: 'Register A' },
    { id: 'near', kind: 'nearShelf', x: 12, y: 72, name: 'Near boxes' },
    tubePart,
  ],
  fixed: [],
};

export const nearAndFar: StepDef['create'] = (context) => {
  const { puzzles, creations } = context.store.data;
  const own = puzzles['2.wages']?.solved ? p.savedProgram(creations['2.wages'], p.wages.lines) : undefined;
  const lines = own ?? p.program(p.wages.solution, p.wages.lines);
  const job = p.wages.jobs[0]!;
  const { order, count } = p.visits(lines, job);
  const boxesNow = p.fill(lines, job.data);
  const best = p.bestCost(count);

  const saved = (context.saved as { near?: unknown } | undefined)?.near;
  const choices = [...lines.flatMap((l, i) => (l === null ? [] : [i])), ...Object.keys(p.wages.names).map(Number)];
  const near = new Set<number>(Array.isArray(saved) ? saved.filter((n): n is number => choices.includes(n as number)).slice(0, p.NEAR_SPOTS) : []);
  const tally = Array<number>(BOXES).fill(0);
  let at = -1;
  let time = 0;
  let busy = false;
  let watched = false;

  const total = el('p', { className: 'now', attrs: { role: 'status' } });
  const checks = new Map<number, HTMLInputElement>();
  const marks = new Map<number, HTMLElement>();
  const rows = choices.map((n) => {
    const check = el('input', { type: 'checkbox', checked: near.has(n) });
    const mark = el('span', { className: 'note' });
    checks.set(n, check);
    marks.set(n, mark);
    check.onchange = () => {
      if (check.checked && near.size >= p.NEAR_SPOTS) {
        check.checked = false;
        audio.play('fail');
        return context.say(`There is room for ${p.NEAR_SPOTS} boxes. Take one out first.`);
      }
      if (check.checked) near.add(n);
      else near.delete(n);
      audio.play('pick');
      show();
      context.changed();
    };
    const name = p.wages.names[n] ?? inWords(lines[n]!).replace(/ to \d+$/, '');
    return el('li', {}, el('label', {}, check, el('span', { className: 'number', textContent: String(n) }), el('span', { textContent: name }), mark));
  });
  const show = () => {
    total.textContent = `Near: ${near.size} of ${p.NEAR_SPOTS}. ${time ? `Waited ${time.toLocaleString('en')} beats` : 'Not run yet'}`;
    for (const [n, mark] of marks) mark.textContent = watched ? `${tally[n]} trips` : '';
    for (const check of checks.values()) check.disabled = busy;
  };

  const board: Board = new Board({
    theme: context.theme,
    circuit: NEAR_BOARD,
    readonly: true,
    tips: () => context.store.data.settings.partTips,
    canInspect: (part) => opens(c.WORKSHOP, part),
    onInspect: (part) => openInside(c.WORKSHOP, part, board, context, { ins: [Math.max(0, at)], outs: [0] }),
    paint: (ctx, _b, t) => {
      const { dark, metal, light } = c.THEME;
      const close = at >= 0 && near.has(at);
      const far = at >= 0 && !close;
      drawPath(ctx, [[40, 72], [40, 44]], close, t);
      drawPath(ctx, [[176, 48], [120, 48], [120, 28], [68, 28]], far, t);
      text(ctx, metal, '1 BEAT', 48, 55);
      text(ctx, metal, `${p.FAR_COST} BEATS`, 82, 14);
      [...near].forEach((n, i) => {
        const y = 90 + i * 10;
        if (n === at) rect(ctx, light, 16, y - 2, 92, 10);
        text(ctx, n === at ? dark : light, `${n} ${p.wages.names[n] ?? inWords(lines[n]!).replace(/ to \d+$/, '')}`, 18, y - 1);
      });
      for (let i = near.size; i < p.NEAR_SPOTS; i++) disc(ctx, metal, 22, 93 + i * 10, 1);
      text(ctx, metal, 'WAITED', 14, 142);
      text(ctx, light, String(time), 14, 154, { scale: 2 });
      drawBoxes(ctx, boxesNow, far ? at : null, near);
    },
  });
  show();

  return {
    el: board.el,
    panel: el('div', { className: 'stacked' }, el('ul', { className: 'program near', attrs: { 'aria-label': 'Boxes to keep near' } }, ...rows), total),
    // Any choice of the right boxes scores full; the wrong ones score nothing.
    score: () => {
      const none = p.cost(count, new Set());
      return (none - p.cost(count, near)) / (none - best);
    },
    async test(): Promise<Outcome> {
      busy = true;
      watched = true;
      tally.fill(0);
      time = 0;
      const began = performance.now();
      const ms = reducedMotion() ? 200 : 4500;
      let done = 0;
      while (done < order.length) {
        // Near trips take less of the show, so a good choice visibly finishes sooner.
        const budget = ((performance.now() - began) / ms) * order.length * p.FAR_COST;
        while (done < order.length && time <= budget) {
          at = order[done++]!;
          tally[at]!++;
          time += near.has(at) ? 1 : p.FAR_COST;
        }
        show();
        await new Promise(requestAnimationFrame);
        if (!board.el.isConnected) return { solved: false, message: '' };
      }
      at = -1;
      busy = false;
      show();
      const spent = p.cost(count, near);
      if (spent <= best * 1.02) return { solved: true, message: '' };
      audio.play('fail');
      if (near.size < p.NEAR_SPOTS) return { solved: false, message: `I waited ${spent.toLocaleString('en')} beats. There is still room for ${p.NEAR_SPOTS - near.size} more near boxes.` };
      const lazy = [...near].sort((a, b) => count[a]! - count[b]!)[0]!;
      const busier = choices.filter((n) => !near.has(n)).sort((a, b) => count[b]! - count[a]!)[0]!;
      return { solved: false, message: `I went to box ${lazy} ${count[lazy]} times, and it is near. I went to box ${busier} ${count[busier]} times, and it is far.` };
    },
    async solve() {
      const top = [...choices].sort((a, b) => count[b]! - count[a]!).slice(0, p.NEAR_SPOTS);
      near.clear();
      for (const [n, check] of checks) check.checked = top.includes(n);
      for (const n of top) {
        near.add(n);
        audio.play('pick');
        show();
        await pause(350);
      }
    },
    clear: () => {
      near.clear();
      for (const check of checks.values()) check.checked = false;
      show();
      context.changed();
    },
    spotlight: (ids) => board.spotlight(ids),
    bench: benchItems(NEAR_BOARD, context.theme),
    keys: 'Keys: Tab to a box, Space to move it near, T to run, H hint, W what is this.',
    save: () => ({ near: [...near] }),
  };
};
