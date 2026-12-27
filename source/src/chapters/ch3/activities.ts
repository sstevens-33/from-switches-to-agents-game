// Chapter 3's own puzzles. In all of them the player changes something and watches what the translator makes of it.
import { audio } from '../../engine/audio';
import { button, el, reducedMotion, wait } from '../../engine/dom';
import { box, disc, line, rect, text, textWidth } from '../../engine/pixel';
import type { BenchItem, Outcome, StepDef } from '../../engine/types';
import { compile, evaluate, isFault, parse, readable, type Code, type Move, type Shortcuts, type Tree } from '../../sim/compiler';
import { decode } from '../../sim/cpu';
import { machineBench } from '../ch2/machine';
import { MachineView, bitsOf } from '../ch2/machineView';
import * as p from '../ch2/programs';
import * as k from './cards';
import { benchPicture, card, desk, drawTree, layout, tape, type Region } from './desk';

const pause = (ms: number) => wait(reducedMotion() ? 0 : ms);
const fail = (message: string): Outcome => (audio.play('fail'), { solved: false, message });
const win: Outcome = { solved: true, message: '' };

/** Reads an array of allowed values out of a save. */
const list = <T>(saved: unknown, key: string, ok: (x: unknown) => x is T): T[] => {
  const found = (saved as Record<string, unknown> | undefined)?.[key];
  return Array.isArray(found) ? found.filter(ok) : [];
};
const below = (n: number) => (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < n;

const theme = k.THEME;
const { dark, mid, metal, light } = theme;

// ---- What is on the desk ----

/** The picture is painted only when the list is opened. */
const item = (name: string, about: string, draw: Parameters<typeof benchPicture>[1]): BenchItem => ({
  name,
  about,
  get picture() {
    return benchPicture(theme, draw);
  },
});
const CARD_ITEM = item('Punched card', 'One line of writing, as holes. A machine can read the holes and see the letters.', (ctx) => card(ctx, theme, { x: 6, y: 8, w: 48, h: 18 }));
const READS_ITEM = item('What Relay reads', 'The pieces Relay takes for words, one box each. It changes as you cut.', (ctx) => {
  for (const [x, w] of [[6, 20], [30, 8], [42, 12]] as const) box(ctx, light, mid, x, 11, w, 14);
});
const TREE_ITEM = item('Tree', 'The same words, arranged to show which belong together. The lowest branches are worked out first.', (ctx) => {
  line(ctx, metal, 30, 12, 16, 26);
  line(ctx, metal, 30, 12, 44, 26);
  for (const [x, y] of [[30, 9], [16, 27], [44, 27]] as const) box(ctx, light, mid, x - 6, y - 5, 12, 10);
});
const TAPE_ITEM = item('Orders', 'Machine code: what the machine of 1948 can do, one order to a line. It runs from line 0 down.', (ctx) => {
  [0, 1, 2, 3].forEach((i) => (rect(ctx, metal, 10, 6 + i * 7, 5, 3), rect(ctx, light, 19, 6 + i * 7, [28, 20, 32, 14][i]!, 3)));
});
const BOXES_ITEM = item('A and SPARE', 'A is where sums happen, one number at a time. SPARE is a box of memory where a number can wait.', (ctx) => {
  for (const x of [8, 34]) box(ctx, light, mid, x, 9, 18, 18);
  text(ctx, light, 'A', 17, 14, { align: 'center' });
});
const SLIPS_ITEM = item('Pay slips', 'What the machine has printed. A slip cannot be taken back once it is in a baker’s hand.', (ctx) => {
  for (const x of [6, 23, 40]) box(ctx, mid, light, x, 8, 14, 20);
});

// ---- Cut the line apart ----

export const cuts: StepDef['create'] = (context) => {
  const at = (i: number) => 10 + i * 13;
  const cut = new Set(list(context.saved, 'cuts', below(k.CUT_LINE.length - 1)));
  const history: number[][] = [];
  const right = k.rightCuts(k.CUT_LINE);
  const note = el('p', { className: 'now', attrs: { role: 'status' } });

  const regions: Record<string, Region> = { card: { x: 6, y: 30, w: 308, h: 34, name: 'PUNCHED CARD' }, words: { x: 6, y: 84, w: 308, h: 80, name: 'WHAT RELAY READS', inside: true } };
  const view = desk(theme, regions, (ctx) => {
    text(ctx, metal, 'PRESS BETWEEN TWO LETTERS TO CUT', 160, 171, { align: 'center', small: true });
    card(ctx, theme, regions.card!);
    for (let i = 0; i < k.CUT_LINE.length; i++) {
      text(ctx, dark, k.CUT_LINE[i]!, at(i) + 6, 40, { align: 'center' });
      if (i === k.CUT_LINE.length - 1) continue;
      const x = at(i) + 12;
      if (cut.has(i)) for (let y = 30; y < 66; y += 4) rect(ctx, dark, x, y, 2, 3);
      else rect(ctx, mid, x, 54, 2, 2);
    }
    text(ctx, metal, 'WHAT RELAY READS', 10, 74);
    let [x, y] = [10, 90];
    for (const piece of k.pieces(k.CUT_LINE, cut)) {
      const wide = textWidth(piece) + 8;
      if (x + wide > 312) [x, y] = [10, y + 20];
      box(ctx, light, mid, x, y, wide, 15);
      text(ctx, light, piece, x + 4, y + 4);
      x += wide + 5;
    }
  });
  const show = () => {
    note.textContent = `${cut.size + 1} ${cut.size ? 'words' : 'word'} so far`;
    view.hot(
      Array.from({ length: k.CUT_LINE.length - 1 }, (_, i) => ({
        id: `gap${i}`,
        label: `Cut between ${k.CUT_LINE[i]} and ${k.CUT_LINE[i + 1]}, letters ${i + 1} and ${i + 2}`,
        pressed: cut.has(i),
        x: at(i) + 8,
        y: 30,
        w: 10,
        h: 32,
        run: () => press(i),
      })),
    );
  };
  const press = (i: number) => {
    history.push([...cut]);
    if (!cut.delete(i)) cut.add(i);
    audio.play('cut');
    show();
    context.changed();
  };
  const set = (values: readonly number[]) => {
    cut.clear();
    values.forEach((v) => cut.add(v));
    show();
    context.changed();
  };
  show();

  return {
    el: view.el,
    panel: note,
    score: () => Math.max(0, right.filter((c) => cut.has(c)).length - [...cut].filter((c) => !right.includes(c)).length) / right.length,
    async test() {
      const why = k.cutFault(k.CUT_LINE, cut);
      return why ? fail(why) : win;
    },
    async solve() {
      cut.clear();
      for (const i of right) {
        cut.add(i);
        audio.play('cut');
        show();
        await pause(260);
      }
    },
    clear: () => (history.push([...cut]), set([])),
    undo: () => {
      const before = history.pop();
      if (before) set(before);
    },
    spotlight: view.spotlight,
    bench: [CARD_ITEM, READS_ITEM],
    keys: 'Keys: Tab or arrows to a gap, Space to cut or join, T test, Z undo, H hint, W what is this.',
    save: () => ({ cuts: [...cut] }),
  };
};

// ---- Choose what joins first ----

export const joining: StepDef['create'] = (context) => {
  const signs = [1, 3];
  let order = list(context.saved, 'order', (x): x is number => x === 1 || x === 3).filter((x, i, a) => a.indexOf(x) === i);
  const tom = k.BAKERS[0]!;

  const forest = () => {
    let now: (Tree | string)[] = [...k.FLAT];
    const slots = [0, 1, 2, 3, 4];
    for (const sign of order) {
      const i = slots.indexOf(sign);
      now = k.join(now, i) ?? now;
      slots.splice(i - 1, 3, sign);
    }
    return now;
  };
  const nodes = () => layout(forest(), 14, 306, 130, 40);
  const note = el('p', { className: 'small', textContent: `${tom.name}: HOURS ${tom.values.HOURS}, SUNDAY ${tom.values.SUNDAY}, RATE ${tom.values.RATE}. Numbers by the boxes are what each branch comes to for him.` });
  const regions: Record<string, Region> = { words: { x: 10, y: 126, w: 300, h: 22, name: 'THE WORDS' } };
  const view = desk(theme, regions, (ctx) => {
    card(ctx, theme, { x: 90, y: 6, w: 140, h: 20 });
    text(ctx, dark, k.FLAT.join(' '), 160, 11, { align: 'center' });
    drawTree(ctx, theme, nodes(), tom.values);
    text(ctx, metal, 'PRESS A SIGN TO JOIN WHAT IS BESIDE IT', 160, 168, { align: 'center', small: true });
  });
  const show = () =>
    view.hot(
      nodes()
        .filter((n) => typeof n.tree === 'string' && signs.includes(n.slot))
        .map((n) => ({ id: `sign${n.slot}`, label: `Join with ${n.tree}`, x: n.x - 13, y: n.y - 4, w: 26, h: 21, run: () => press(n.slot) })),
    );
  const press = (sign: number) => {
    order.push(sign);
    audio.play('pick');
    show();
    context.changed();
  };
  const set = (next: number[]) => {
    order = next;
    show();
    context.changed();
  };
  show();

  return {
    el: view.el,
    panel: note,
    score: () => (order[0] === 1 ? order.length : 0) / 2,
    async test() {
      const now = forest();
      if (now.length > 1) return fail('There are still loose pieces. Every sign must join what is beside it.');
      const why = k.payFault(now[0] as Tree);
      return why ? fail(why) : win;
    },
    async solve() {
      order = [];
      for (const sign of signs) {
        order.push(sign);
        audio.play('pick');
        show();
        await pause(600);
      }
    },
    clear: () => set([]),
    undo: () => set(order.slice(0, -1)),
    spotlight: view.spotlight,
    bench: [CARD_ITEM, TREE_ITEM],
    keys: 'Keys: Tab to a sign, Space to join, T test, Z undo, H hint, W what is this.',
    save: () => ({ order }),
  };
};

// ---- Make the card say so ----

export const brackets: StepDef['create'] = (context) => {
  const on = new Set(list(context.saved, 'on', below(k.BRACKETS.length)));
  const history: number[][] = [];
  const tom = k.BAKERS[0]!;
  const read = () => parse(k.bracketed(on));
  const note = el('p', { className: 'now', attrs: { role: 'status' } });

  /** Columns on the card: a place for each word, and one on each side of every name. */
  const WORDS = ['PAY', '=', 0, 'HOURS', 1, '+', 2, 'SUNDAY', 3, '×', 4, 'RATE', 5] as const;
  const columns = WORDS.map((w) => (typeof w === 'number' ? 14 : textWidth(w) + 8));
  const startX = (320 - columns.reduce((a, b) => a + b, 0)) / 2;
  const xOf = (i: number) => startX + columns.slice(0, i).reduce((a, b) => a + b, 0);

  const regions: Record<string, Region> = { card: { x: 6, y: 16, w: 308, h: 30, name: 'THE CARD' }, tree: { x: 40, y: 52, w: 240, h: 112, name: 'HOW RELAY READS IT', inside: true } };
  const view = desk(theme, regions, (ctx) => {
    text(ctx, metal, 'PRESS A GAP TO PUNCH A BRACKET', 160, 171, { align: 'center', small: true });
    card(ctx, theme, regions.card!, 2);
    WORDS.forEach((word, i) => {
      const x = xOf(i);
      if (typeof word !== 'number') return text(ctx, dark, word, x + 4, 26);
      const mark = k.BRACKETS[word]!.mark;
      if (on.has(word)) text(ctx, dark, mark, x + 4, 26);
      else (rect(ctx, mid, x + 3, 36, 8, 1), rect(ctx, mid, x + 3, 33, 1, 3), rect(ctx, mid, x + 10, 33, 1, 3));
    });
    const s = read();
    if (isFault(s)) {
      box(ctx, light, mid, 30, 84, 260, 26);
      text(ctx, light, 'RELAY CANNOT READ THIS', 160, 90, { align: 'center' });
      text(ctx, light, 'A BRACKET HAS NO PARTNER', 160, 100, { align: 'center', small: true });
    } else drawTree(ctx, theme, layout([s.value], 30, 290, 136, 36), tom.values);
  });
  const show = () => {
    const s = read();
    note.textContent = isFault(s) ? s.message : `For ${tom.name} this pays ${evaluate(s.value, tom.values)}.`;
    view.hot(
      WORDS.flatMap((word, i) => {
        if (typeof word !== 'number') return [];
        const b = k.BRACKETS[word]!;
        const where = 'before' in b ? `before ${b.before}` : `after ${b.after}`;
        return [{ id: `b${word}`, label: `Bracket ${b.mark} ${where}`, pressed: on.has(word), x: xOf(i), y: 19, w: 14, h: 22, run: () => press(word) }];
      }),
    );
  };
  const press = (i: number) => {
    history.push([...on]);
    if (!on.delete(i)) on.add(i);
    audio.play('pick');
    show();
    context.changed();
  };
  const set = (values: readonly number[]) => {
    on.clear();
    values.forEach((v) => on.add(v));
    show();
    context.changed();
  };
  show();

  return {
    el: view.el,
    panel: el('div', { className: 'stacked' }, el('p', { className: 'small', textContent: `${tom.name}: HOURS ${tom.values.HOURS}, SUNDAY ${tom.values.SUNDAY}, RATE ${tom.values.RATE}` }), note),
    score: () => {
      const s = read();
      return isFault(s) ? 0.2 : k.payFault(s.value) ? (on.size ? 0.3 : 0) : 1;
    },
    async test() {
      const s = read();
      if (isFault(s)) return fail(s.message);
      const why = k.payFault(s.value);
      return why ? fail(why) : win;
    },
    async solve() {
      set([]);
      for (const i of [0, 3]) {
        on.add(i);
        audio.play('pick');
        show();
        await pause(600);
      }
    },
    clear: () => (history.push([...on]), set([])),
    undo: () => {
      const before = history.pop();
      if (before) set(before);
    },
    spotlight: view.spotlight,
    bench: [CARD_ITEM, TREE_ITEM],
    keys: 'Keys: Tab or arrows to a gap, Space to punch, T test, Z undo, H hint, W what is this.',
    save: () => ({ on: [...on] }),
  };
};

// ---- Work out two sides ----

export const sides: StepDef['create'] = (context) => {
  const isAct = (x: unknown): x is k.Act => x === 'first' || x === 'second' || x === 'aside' || x === 'join';
  let acts = list(context.saved, 'acts', isAct).slice(0, 40);
  const tree = (() => {
    const s = parse(k.SIDES_LINE);
    if (isFault(s)) throw new Error(s.message);
    return s.value;
  })();
  const nodes = layout([tree], 6, 236, 96, 34);
  const top = nodes.find((n) => n.tree === tree)!;
  const [first, second] = top.children;
  const hand = () => k.byHand(acts);
  const note = el('p', { className: 'now', attrs: { role: 'status' } });

  const regions: Record<string, Region> = {
    tree: { x: 6, y: 24, w: 232, h: 90, name: "PENN'S TREE", inside: true },
    held: { x: 30, y: 128, w: 180, h: 36, name: 'A AND SPARE' },
    orders: { x: 248, y: 14, w: 68, h: 160, name: 'ORDERS', titled: true },
  };
  const view = desk(theme, regions, (ctx) => {
    const now = hand();
    card(ctx, theme, { x: 6, y: 5, w: 232, h: 16 });
    text(ctx, dark, k.SIDES_LINE, 122, 9, { align: 'center', small: true });
    drawTree(ctx, theme, nodes);
    for (const [name, x, held] of [['A', 40, now.a], ['SPARE', 140, now.spare]] as const) {
      box(ctx, light, mid, x, 140, 66, 20);
      text(ctx, metal, name, x + 33, 130, { align: 'center' });
      const word = !held ? '-' : held === 'first' ? 'BAKED' : held === 'second' ? 'LOST' : 'ANSWER';
      text(ctx, light, word, x + 33, 147, { align: 'center' });
    }
    box(ctx, metal, dark, 248, 14, 68, 160);
    text(ctx, metal, 'ORDERS', 282, 18, { align: 'center', small: true });
    tape(ctx, theme, now.orders.map((o) => o.text), 251, 27, 68);
  });
  const show = () => {
    const now = hand();
    note.textContent = now.note || (now.done ? 'Joined. Run it.' : `A holds ${now.a ? k.SIDE_NAME[now.a] : 'nothing'}.`);
    aside.disabled = now.done;
    view.hot(
      [
        { id: 'first', n: first!, label: 'Work out the left side, loaves and rolls', act: 'first' as const },
        { id: 'top', n: top, label: 'Join the two sides with minus', act: 'join' as const },
        { id: 'second', n: second!, label: 'Work out the right side, stale and burnt', act: 'second' as const },
      ].map(({ id, n, label, act }) => ({ id, label, x: n.x - 13, y: n.y - 4, w: 26, h: 21, run: () => press(act) })),
    );
  };
  const press = (act: k.Act) => {
    if (hand().done) return;
    acts.push(act);
    audio.play('print');
    show();
    context.changed();
  };
  const aside = button('Put A aside', () => press('aside'));
  const set = (next: k.Act[]) => {
    acts = next;
    show();
    context.changed();
  };
  show();

  return {
    el: view.el,
    panel: el('div', { className: 'stacked' }, el('p', { className: 'small', textContent: 'Press a + or − sign in the tree to work out that branch.' }), aside, note),
    score: () => {
      const good = k.SIDES_ANSWER.findIndex((a, i) => acts[i] !== a);
      return hand().done ? 1 : (good < 0 ? acts.length : good) / k.SIDES_ANSWER.length;
    },
    async test() {
      const now = hand();
      if (!now.orders.some((o) => o.op === 'OUT')) return fail(now.note || 'There is no answer yet. Work out both sides, then join them.');
      for (const job of k.SIDES_JOBS) {
        const got = k.printed(k.assemble(now.orders, job.values));
        if (got?.join() !== String(job.print)) return fail(`${job.name}: I printed ${got?.join(' ')}. It should be ${job.print}. ${now.note}`);
      }
      return win;
    },
    async solve() {
      acts = [];
      for (const act of k.SIDES_ANSWER) {
        acts.push(act);
        audio.play('print');
        show();
        await pause(700);
      }
    },
    clear: () => set([]),
    undo: () => set(acts.slice(0, -1)),
    spotlight: view.spotlight,
    bench: [CARD_ITEM, TREE_ITEM, BOXES_ITEM, TAPE_ITEM],
    keys: 'Keys: Tab to a sign or to Put A aside, Space to use it, T test, Z undo, H hint, W what is this.',
    save: () => ({ acts }),
  };
};

// ---- Give Relay the rules ----

const MOVES: readonly (readonly [Move, string])[] = [
  ['left', 'work out the left side'],
  ['right', 'work out the right side'],
  ['aside', 'put A aside'],
  ['join', 'use what was put aside'],
];
const VERBS = ['LOAD', 'STORE', 'ADD'] as const;

/** A labelled list to choose from, with a blank at the top. */
const chooser = (label: string, options: readonly (readonly [string, string])[], value: string | null, chosen: (value: string | null) => void) => {
  const select = el(
    'select',
    { attrs: { 'aria-label': label } },
    el('option', { value: '', textContent: '…' }),
    ...options.map(([v, words]) => el('option', { value: v, textContent: words })),
  );
  select.value = value ?? '';
  select.onchange = () => chosen(select.value || null);
  return select;
};

export const rulebook: StepDef['create'] = (context) => {
  const saved = context.saved as { rules?: Partial<k.Blank> } | undefined;
  const verb = (x: unknown) => (VERBS.includes(x as never) ? (x as (typeof VERBS)[number]) : null);
  const move = (x: unknown) => (MOVES.some(([m]) => m === x) ? (x as Move) : null);
  const rules: { name: k.Blank['name']; branches: (Move | null)[]; set: k.Blank['set'] } = {
    name: verb(saved?.rules?.name),
    branches: [0, 1, 2, 3].map((i) => move(saved?.rules?.branches?.[i])),
    set: verb(saved?.rules?.set),
  };
  let shown = 0;
  let result: k.CardResult | null = null;

  const code = (): Code | null => {
    if (!k.complete(rules)) return null;
    const test = k.RULE_CARDS[shown]!;
    const made = compile(test.card, test.values, rules);
    return isFault(made) ? null : made;
  };
  const regions: Record<string, Region> = {
    card: { x: 6, y: 7, w: 226, h: 51, name: 'A CARD TO TRY', tag: { x: 141, y: 8 } },
    orders: { x: 236, y: 6, w: 80, h: 168, name: 'ORDERS', titled: true },
  };
  const view = desk(theme, regions, (ctx) => {
    const test = k.RULE_CARDS[shown]!;
    card(ctx, theme, { x: 6, y: 24, w: 226, h: 34 }, shown + 1);
    test.card.forEach((t, i) => text(ctx, dark, t, 119, 30 + i * 9 + (test.card.length === 1 ? 5 : 0), { align: 'center', small: true }));
    for (let i = 0; i < k.RULE_CARDS.length; i++) {
      box(ctx, light, i === shown ? light : mid, 8 + i * 44, 7, 40, 13);
      text(ctx, i === shown ? dark : light, `CARD ${i + 1}`, 28 + i * 44, 10, { align: 'center', small: true });
    }
    const s = parse(test.card[0]!);
    if (!isFault(s)) drawTree(ctx, theme, layout([s.value], 8, 230, 122, 26));
    Object.entries(test.values).forEach(([name, value], i) => text(ctx, metal, `${name} ${value}`, 10 + (i % 3) * 74, 143 + Math.floor(i / 3) * 8, { small: true }));
    if (result) {
      const said = result.got === null ? 'NO ANSWER' : `PRINTS ${result.got.join(' ')}`;
      text(ctx, light, `${said}  SHOULD BE ${result.want.join(' ')}`, 10, 164);
    }
    box(ctx, metal, dark, 236, 6, 80, 168);
    text(ctx, metal, 'ORDERS', 276, 10, { align: 'center', small: true });
    const made = code();
    if (made) tape(ctx, theme, made.lines.map((_, i) => readable(made, i).replace('SPARE ', 'SPARE')), 239, 19, 80);
    else ['FILL IN', 'EVERY', 'RULE TO', 'SEE THE', 'ORDERS'].forEach((w, i) => text(ctx, metal, w, 276, 60 + i * 9, { align: 'center', small: true }));
  });
  const show = () => {
    view.hot(
      k.RULE_CARDS.map((_, i) => ({ id: `card${i}`, label: `Try card ${i + 1}`, pressed: i === shown, x: 8 + i * 44, y: 7, w: 40, h: 13, run: () => look(i) })),
    );
  };
  const look = (i: number) => {
    shown = i;
    result = null;
    audio.play('page');
    show();
  };
  const changed = () => {
    result = null;
    audio.play('pick');
    context.changed();
  };
  const sheet = el('div', { className: 'stacked sheet' });
  const drawSheet = () =>
    sheet.replaceChildren(
      el('p', { textContent: 'A name or a number:' }),
      chooser('Rule for a name or number', VERBS.map((v) => [v, `${v} it`] as const), rules.name, (v) => ((rules.name = verb(v)), changed())),
      el('p', { textContent: 'Two sides joined by − or +. In this order:' }),
      el(
        'ol',
        {},
        ...rules.branches.map((m, i) => el('li', {}, chooser(`Step ${i + 1} for two sides`, MOVES, m, (v) => ((rules.branches[i] = move(v)), changed())))),
      ),
      el('p', { textContent: 'A line NAME = …: work out the right of =, then' }),
      chooser('Rule for NAME =', VERBS.map((v) => [v, `${v} NAME`] as const), rules.set, (v) => ((rules.set = verb(v)), changed())),
    );
  drawSheet();
  show();

  const right = () =>
    (rules.name === 'LOAD' ? 1 : 0) + (rules.set === 'STORE' ? 1 : 0) + rules.branches.filter((m, i) => m === ['right', 'aside', 'left', 'join'][i]).length;

  return {
    el: view.el,
    panel: sheet,
    score: () => right() / 6,
    async test(): Promise<Outcome> {
      if (!k.complete(rules)) return fail('There is still a blank on the sheet. I will not guess.');
      for (const [i, test] of k.RULE_CARDS.entries()) {
        const r = k.tryRules(rules, test);
        look(i);
        result = r;
        if (!r.ok) {
          return fail(r.got === null ? `Card ${i + 1}: these rules do not make a program I can finish.` : `Card ${i + 1}: I printed ${r.got.join(' ') || 'nothing'}. Worked out by hand it gives ${r.want.join(' ')}.`);
        }
        audio.play('row');
        await pause(700);
      }
      return win;
    },
    async solve() {
      const answer = [
        () => (rules.name = 'LOAD'),
        ...(['right', 'aside', 'left', 'join'] as const).map((m, i) => () => (rules.branches[i] = m)),
        () => (rules.set = 'STORE'),
      ];
      for (const fill of answer) {
        fill();
        result = null;
        drawSheet();
        audio.play('pick');
        await pause(350);
      }
    },
    clear: () => {
      rules.name = rules.set = null;
      rules.branches.fill(null);
      drawSheet();
      changed();
    },
    spotlight: view.spotlight,
    bench: [CARD_ITEM, TREE_ITEM, TAPE_ITEM, BOXES_ITEM],
    keys: 'Keys: Tab and arrows to fill the sheet, T test, H hint, W what is this.',
    save: () => ({ rules }),
  };
};

// ---- Write Penn's new rule ----

export const writing: StepDef['create'] = (context) => {
  const own = context.store.data.puzzles['2.wages']?.solved ? p.savedProgram(context.store.data.creations['2.wages'], p.wages.lines) : undefined;
  const old = own ?? p.program(p.wages.solution, p.wages.lines);
  const tom = k.BAKERS[0]!;
  const before = p.runJob(old, p.wages.jobs[0]!).print.join(' ');

  const saved = (context.saved as { card?: unknown } | undefined)?.card;
  const history: string[] = [];
  let who = 0;
  let running = 0;
  let busy = false;
  const view = new MachineView(context);

  const input = el('textarea', {
    value: typeof saved === 'string' ? saved.slice(0, 200) : k.OLD_CARD,
    rows: 3,
    spellcheck: false,
    attrs: { 'aria-label': 'The card', autocapitalize: 'characters' },
  });
  const status = el('p', { className: 'now', attrs: { role: 'status' } });
  const listing = el('ol', { className: 'compiled', attrs: { 'aria-label': 'Orders made from the card' } });
  const people = el('ul', { className: 'jobs', attrs: { 'aria-label': 'Bakers' } });
  let shown: ('right' | 'wrong' | '')[] = k.BAKERS.map(() => '');

  const build = (i = who) => compile(k.lines(input.value), k.BAKERS[i]!.values);
  /** Loads what the card says now into the machine, and lists it. */
  const load = (i = who) => {
    who = i;
    running = 0;
    const code = build();
    view.load(isFault(code) ? [] : p.fill(code.lines, code.data));
    if (isFault(code)) {
      status.textContent = `Line ${code.line}: ${code.message}`;
      listing.replaceChildren();
    } else {
      status.textContent = `${code.lines.length} orders, made from your card.`;
      listing.replaceChildren(
        ...code.lines.map((byte, n) =>
          el('li', {}, el('span', { className: 'number', textContent: String(n) }), el('span', { textContent: readable(code, n) }), el('span', { className: 'bits', textContent: `${bitsOf(byte >> 5, 3)} ${bitsOf(byte & 31, 5)}` })),
        ),
      );
    }
    people.replaceChildren(
      ...k.BAKERS.map((b, n) => {
        const t = button(`${b.name}: ${b.values.HOURS} hours, ${b.values.SUNDAY} on Sunday, rate ${b.values.RATE}${shown[n] === 'right' ? ' ✓' : shown[n] === 'wrong' ? ' ✗' : ''}`, () => !busy && load(n));
        t.setAttribute('aria-pressed', String(n === who));
        return el('li', { className: shown[n]! }, t);
      }),
    );
  };
  const edited = () => {
    shown = k.BAKERS.map(() => '');
    load();
    context.changed();
  };
  let last = input.value;
  input.oninput = () => {
    history.push(last);
    last = input.value;
    edited();
  };
  const set = (value: string) => {
    input.value = last = value;
    edited();
  };
  load(0);

  const run = async (ms: number): Promise<boolean> => {
    const mine = (running = performance.now());
    const beats = 6000;
    const quick = reducedMotion() ? 80 : ms;
    const start = performance.now();
    let done = 0;
    const whole = (() => {
      const code = build();
      if (isFault(code)) return 1;
      const probe = new MachineView(context);
      probe.load(p.fill(code.lines, code.data));
      probe.cpu.run();
      return Math.max(1, probe.cpu.beats);
    })();
    while (!view.cpu.stopped && done < beats) {
      const due = Math.ceil(((performance.now() - start) / quick) * whole) || 1;
      for (; done < due && !view.cpu.stopped; done++) {
        if (view.beat()?.signals.print) audio.play('print');
        else if (whole < 60) audio.play('tick');
      }
      await new Promise(requestAnimationFrame);
      if (running !== mine || !view.board.el.isConnected) return false;
    }
    running = 0;
    return true;
  };

  const numbers = el(
    'details',
    {},
    el('summary', { textContent: `The numbers ${own ? 'you wrote' : 'written'} in 1948` }),
    el('p', { className: 'small', textContent: `${old.map((n) => (n === null ? '·' : n)).join('  ')}` }),
    el('p', { className: 'small', textContent: `Run for ${tom.name}, they still pay ${before}. They know nothing of Sundays.` }),
  );

  return {
    el: view.board.el,
    panel: el('div', { className: 'stacked writing' }, people, input, status, listing, numbers),
    score: () => {
      const r = k.tryCard(input.value);
      return r.ok ? 1 : r.fault ? 0.1 : r.got.filter((g, i) => g?.join() === String(k.newPay(k.BAKERS[i]!))).length / 4;
    },
    async test(): Promise<Outcome> {
      const r = k.tryCard(input.value);
      shown = k.BAKERS.map(() => '');
      if (r.fault) return (load(), fail(`Line ${r.fault.line}: ${r.fault.message} Nothing has run.`));
      busy = true;
      input.disabled = true;
      let outcome: Outcome = win;
      for (const [i, b] of k.BAKERS.entries()) {
        load(i);
        if (!(await run(i === 0 ? 3200 : 1100))) {
          outcome = { solved: false, message: '' };
          break;
        }
        const got = r.got[i];
        const ok = got?.length === 1 && got[0] === k.newPay(b);
        shown[i] = ok ? 'right' : 'wrong';
        if (!ok) {
          outcome = fail(
            !got?.length ? `${b.name}: the card printed nothing. Somebody needs to say PRINT.` : `${b.name}: the card paid ${got.join(' ')}. With Sundays counted three times it should be ${k.newPay(b)}.`,
          );
          break;
        }
        audio.play('row');
        await pause(500);
      }
      busy = false;
      input.disabled = false;
      const code = build();
      if (!isFault(code)) status.textContent = `${code.lines.length} orders, made from your card.`;
      people.querySelectorAll('li').forEach((li, i) => {
        li.className = shown[i]!;
        const t = li.firstElementChild!;
        if (shown[i] && !/[✓✗]$/.test(t.textContent!)) t.textContent += shown[i] === 'right' ? ' ✓' : ' ✗';
      });
      return outcome;
    },
    async solve() {
      history.push(input.value);
      for (let i = 1; i <= k.NEW_CARD.length; i += reducedMotion() ? k.NEW_CARD.length : 2) {
        set(k.NEW_CARD.slice(0, i));
        await pause(40);
      }
      set(k.NEW_CARD);
    },
    clear: () => (history.push(input.value), set(k.OLD_CARD)),
    undo: () => {
      const back = history.pop();
      if (back !== undefined) set(back);
    },
    spotlight: (ids) => view.board.spotlight(ids),
    bench: [CARD_ITEM, ...machineBench(view, context.theme)],
    keys: 'Keys: Tab to the card and type. x or * will do for ×. From a button: T test, Z undo, H hint, W what is this.',
    save: () => ({ card: input.value }),
  };
};

// ---- Now or later ----

const METHODS: readonly (readonly [k.Method, string])[] = [
  ['first', 'Translate the whole card first'],
  ['along', 'Translate a line, run it, then the next'],
];
const radios = (group: string, legend: string, value: string | null, chosen: (m: k.Method) => void) => {
  const inputs = METHODS.map(([m]) => el('input', { type: 'radio', name: group, value: m, checked: m === value }));
  inputs.forEach((r, i) => (r.onchange = () => chosen(METHODS[i]![0])));
  return {
    el: el('fieldset', { className: 'choices' }, el('legend', { textContent: legend }), ...METHODS.map(([, words], i) => el('label', {}, inputs[i]!, words))),
    set: (m: string | null) => inputs.forEach((r) => (r.checked = r.value === m)),
    inputs,
  };
};

export const race: StepDef['create'] = (context) => {
  const saved = context.saved as { picks?: Record<string, unknown> } | undefined;
  const picks: Record<string, k.Method | null> = Object.fromEntries(
    k.CASES.map((c) => [c.id, METHODS.some(([m]) => m === saved?.picks?.[c.id]) ? (saved!.picks![c.id] as k.Method) : null]),
  );
  /** How far along each case's clock has run, from 0 to 1. */
  const run: number[] = k.CASES.map(() => 0);
  let ran = false;

  const regions: Record<string, Region> = {
    lane0: { x: 6, y: 12, w: 308, h: 74, name: 'TEN PAYDAYS', titled: true },
    lane1: { x: 6, y: 96, w: 308, h: 66, name: 'ONE TRY', titled: true },
  };
  const view = desk(theme, regions, (ctx) => {
    k.CASES.forEach((c, i) => {
      const y = 14 + i * 84;
      text(ctx, metal, c.label, 10, y);
      text(ctx, metal, c.ask, 10, y + 10, { small: true });
      const both = METHODS.map(([m]) => k.timeline(m, k.HOURS_CARD, c.runs));
      const most = Math.max(...both.map(k.total));
      METHODS.forEach(([m], j) => {
        const top = y + 24 + j * 22;
        const blocks = both[j]!;
        const mine = picks[c.id] === m;
        text(ctx, mine ? light : metal, `${m === 'first' ? 'ALL FIRST' : 'AS YOU GO'}${mine ? ' ◀' : ''}`, 10, top + 3, { small: true });
        rect(ctx, mid, 60, top + 9, 220, 1);
        const shown = ran ? run[i]! * most : 0;
        let spent = 0;
        let slip = false;
        for (const b of blocks) {
          if (spent >= shown) break;
          const x = 60 + (spent / most) * 220;
          const wide = Math.max(1, (Math.min(b.beats, shown - spent) / most) * 220);
          if (b.kind === 'translate') {
            rect(ctx, metal, x, top, wide, 9);
            if (wide > 3) for (let s = 1; s < wide; s += 3) rect(ctx, dark, x + s, top + 1, 1, 7);
          } else rect(ctx, light, x, top, Math.max(2, wide), 9);
          spent += b.beats;
          if (!slip && b.kind === 'run' && spent <= shown) {
            slip = true;
            const fx = 60 + (spent / most) * 220;
            rect(ctx, light, fx, top - 5, 1, 7);
            rect(ctx, light, fx + 1, top - 5, 5, 3);
          }
        }
        // The number that answers what this job asks: the last slip, or the first.
        if (ran) text(ctx, light, String(Math.round(Math.min(shown, c.score(blocks)))), 284, top + 2, { small: true });
      });
    });
    rect(ctx, metal, 66, 168, 6, 5);
    for (let s = 1; s < 6; s += 3) rect(ctx, dark, 66 + s, 169, 1, 3);
    text(ctx, metal, 'TRANSLATING', 76, 168, { small: true });
    rect(ctx, light, 130, 168, 6, 5);
    text(ctx, metal, 'RUNNING', 140, 168, { small: true });
    rect(ctx, light, 182, 167, 1, 7);
    rect(ctx, light, 183, 167, 5, 3);
    text(ctx, metal, 'FIRST SLIP', 192, 168, { small: true });
  });
  view.hot([]);

  const sets = k.CASES.map((c) =>
    radios(`race-${c.id}`, c.label, picks[c.id] ?? null, (m) => {
      picks[c.id] = m;
      ran = false;
      audio.play('pick');
      context.changed();
    }),
  );
  const cardText = el('pre', { className: 'card', textContent: k.HOURS_CARD.join('\n') });
  const score = () => k.CASES.filter((c) => picks[c.id] === k.bestMethod(c)).length / k.CASES.length;

  return {
    el: view.el,
    panel: el('div', { className: 'stacked' }, cardText, ...sets.map((s) => s.el)),
    score,
    async test(): Promise<Outcome> {
      if (k.CASES.some((c) => !picks[c.id])) return fail('Choose a way for both jobs first.');
      ran = true;
      run.fill(0);
      const ms = reducedMotion() ? 100 : 2200;
      for (let i = 0; i < k.CASES.length; i++) {
        const start = performance.now();
        while (run[i]! < 1) {
          run[i] = Math.min(1, (performance.now() - start) / ms);
          await new Promise(requestAnimationFrame);
          if (!view.el.isConnected) return { solved: false, message: '' };
        }
        audio.play('row');
      }
      for (const c of k.CASES) {
        if (picks[c.id] === k.bestMethod(c)) continue;
        const spent = c.score(k.timeline(picks[c.id]!, k.HOURS_CARD, c.runs));
        const better = c.score(k.timeline(k.bestMethod(c), k.HOURS_CARD, c.runs));
        return fail(`${c.label}: ${c.ask.toLowerCase()} took ${spent.toLocaleString('en')} beats your way. The other way takes ${better.toLocaleString('en')}.`);
      }
      return win;
    },
    async solve() {
      for (const [i, c] of k.CASES.entries()) {
        picks[c.id] = k.bestMethod(c);
        sets[i]!.set(picks[c.id]!);
        audio.play('pick');
        await pause(400);
      }
    },
    clear: () => {
      for (const [i, c] of k.CASES.entries()) (picks[c.id] = null), sets[i]!.set(null);
      ran = false;
      context.changed();
    },
    spotlight: view.spotlight,
    bench: [CARD_ITEM, SLIPS_ITEM],
    keys: 'Keys: Tab and arrows to choose, T to run, H hint, W what is this.',
    save: () => ({ picks }),
  };
};

// ---- Pay everyone or nobody ----

export const paydayStep: StepDef['create'] = (context) => {
  const saved = context.saved as { week?: unknown; fixed?: unknown; method?: unknown } | undefined;
  let week = below(k.TYPOS.length)(saved?.week) ? (saved!.week as number) : 0;
  let fixed = saved?.fixed === true;
  let method: k.Method | null = METHODS.some(([m]) => m === saved?.method) ? (saved!.method as k.Method) : null;
  /** The line the translator has named, so the card can be mended. */
  let named: number | null = fixed ? k.TYPOS[week]!.line : null;
  let slips: number[] = [];
  /** Half a payday has happened. The next week's card arrives when the player does something. */
  let ruined = false;
  const nextWeek = () => {
    if (!ruined) return;
    ruined = false;
    week = (week + 1) % k.TYPOS.length;
    slips = [];
  };
  const people = ['TOM', 'ROSE', 'ALBERT'];

  const regions: Record<string, Region> = {
    card: { x: 40, y: 14, w: 240, h: 66, name: "THIS WEEK'S CARD" },
    slips: { x: 40, y: 104, w: 240, h: 54, name: 'PAY SLIPS' },
  };
  const view = desk(theme, regions, (ctx) => {
    card(ctx, theme, regions.card!, week + 1);
    k.typoCard(week, fixed).forEach((t, i) => {
      text(ctx, dark, `${i + 1}  ${t}`, 54, 24 + i * 15);
      if (named === i && !fixed) for (let x = 52; x < 268; x += 4) rect(ctx, mid, x, 33 + i * 15, 2, 2);
    });
    text(ctx, metal, `WEEK ${week + 1}`, 160, 88, { align: 'center' });
    people.forEach((name, i) => {
      const x = 44 + i * 82;
      const paid = slips[i];
      box(ctx, paid === undefined ? mid : light, paid === undefined ? dark : light, x, 108, 70, 46);
      text(ctx, paid === undefined ? metal : dark, name, x + 35, 114, { align: 'center' });
      if (paid === undefined) text(ctx, metal, 'NOT PAID', x + 35, 134, { align: 'center', small: true });
      else {
        text(ctx, dark, String(paid), x + 35, 130, { scale: 2, align: 'center' });
        disc(ctx, mid, x + 60, 144, 4);
      }
    });
  });
  view.hot([]);

  const way = radios('payday-method', 'How to run it', method, (m) => {
    nextWeek();
    method = m;
    audio.play('pick');
    context.changed();
  });
  const mend = el('div', { className: 'stacked' });
  const drawMend = () => {
    if (named === null || fixed) return mend.replaceChildren();
    const { wrong } = k.TYPOS[week]!;
    const names = Object.keys(k.HOURS_VALUES);
    mend.replaceChildren(
      el('p', { textContent: `Line ${named + 1}: ${wrong} should be` }),
      chooser(`Replace ${wrong} with`, names.map((n) => [n, n] as const), null, (v) => {
        if (v === k.TYPOS[week]!.right) {
          fixed = true;
          audio.play('row');
          context.say('The card is mended. Nobody has been paid yet, so run it.');
          drawMend();
          context.changed();
        } else if (v) {
          audio.play('fail');
          context.say(`${v} is a real name, but not the one that line needs.`);
        }
      }),
    );
  };
  drawMend();

  const names = (n: number) => people.slice(0, n).map((x) => x[0] + x.slice(1).toLowerCase()).join(' and ');

  return {
    el: view.el,
    panel: el('div', { className: 'stacked' }, way.el, mend),
    testLabel: 'Run the card',
    score: () => (fixed ? 0.8 : named !== null ? 0.5 : 0),
    async test(): Promise<Outcome> {
      if (!method) return fail('Choose how to run it first.');
      nextWeek();
      const result = k.payday(method, k.typoCard(week, fixed));
      slips = [];
      for (const n of result.slips) {
        slips.push(n);
        audio.play('print');
        await pause(600);
        if (!view.el.isConnected) return { solved: false, message: '' };
      }
      if (!result.fault) return win;
      if (!result.slips.length && method === 'first') {
        named = result.fault.line - 1;
        drawMend();
        audio.play('row');
        return { solved: false, message: `Nothing printed. Line ${result.fault.line}: ${result.fault.message} Mend the card.` };
      }
      const why = `Line ${result.fault.line}: ${result.fault.message}`;
      const half = result.slips.length;
      ruined = true;
      return fail(
        half
          ? `${names(half)} got paid and the others did not. ${why} A new week brings a new card, with a new slip of the finger.`
          : `${why} Here is next week’s card.`,
      );
    },
    async solve() {
      nextWeek();
      method = 'first';
      way.set(method);
      if (!fixed) {
        named = k.TYPOS[week]!.line;
        audio.play('row');
        await pause(900);
        fixed = true;
        drawMend();
        await pause(600);
      }
    },
    clear: () => {
      nextWeek();
      slips = [];
      method = null;
      way.set(null);
      context.changed();
    },
    spotlight: view.spotlight,
    bench: [CARD_ITEM, SLIPS_ITEM],
    keys: 'Keys: Tab and arrows to choose, T to run the card, H hint, W what is this.',
    save: () => ({ week: ruined ? (week + 1) % k.TYPOS.length : week, fixed, method }),
  };
};

// ---- Challenge: skip useless work ----

export const skip: StepDef['create'] = (context) => {
  const saved = context.saved;
  const on = new Set(list(saved, 'on', (x): x is keyof Shortcuts => k.SHORTCUTS.some((s) => s.id === x)));
  const shortcuts = (): Shortcuts => Object.fromEntries([...on].map((id) => [id, true]));
  const made = () => k.mustCompile(k.SKIP_CARD, k.SKIP_TESTS[0]!.values, undefined, shortcuts());
  const regions: Record<string, Region> = { card: { x: 8, y: 24, w: 180, h: 34, name: 'THE CARD' }, orders: { x: 204, y: 8, w: 106, h: 164, name: 'ORDERS' } };
  const view = desk(theme, regions, (ctx) => {
    card(ctx, theme, regions.card!, 3);
    k.SKIP_CARD.forEach((t, i) => text(ctx, dark, t, 98, 31 + i * 11, { align: 'center', small: true }));
    const code = made();
    text(ctx, metal, 'ORDERS NOW', 98, 78, { align: 'center' });
    text(ctx, light, String(code.lines.length), 98, 92, { scale: 4, align: 'center' });
    text(ctx, metal, `${k.SKIP_MOST} OR FEWER WILL DO`, 98, 126, { align: 'center', small: true });
    box(ctx, metal, dark, 204, 8, 106, 164);
    tape(ctx, theme, code.lines.map((_, i) => readable(code, i).replace('SPARE ', 'SPARE')), 208, 14, 100);
  });
  view.hot([]);
  const checks = k.SHORTCUTS.map((s) => {
    const input = el('input', { type: 'checkbox', checked: on.has(s.id) });
    input.onchange = () => {
      if (input.checked) on.add(s.id);
      else on.delete(s.id);
      audio.play('pick');
      context.changed();
    };
    return { s, input };
  });
  const set = (ids: readonly (keyof Shortcuts)[]) => {
    on.clear();
    for (const { s, input } of checks) {
      input.checked = ids.includes(s.id);
      if (input.checked) on.add(s.id);
    }
  };

  return {
    el: view.el,
    panel: el('fieldset', { className: 'choices' }, el('legend', { textContent: 'Shortcuts for the translator' }), ...checks.map(({ s, input }) => el('label', {}, input, s.label))),
    score: () => {
      const r = k.trySkip(shortcuts());
      return r.broken ? 0 : (8 - r.lines) / 3;
    },
    async test(): Promise<Outcome> {
      const r = k.trySkip(shortcuts());
      if (r.broken) {
        const got = k.tryRules({ name: 'LOAD', branches: ['right', 'aside', 'left', 'join'], set: 'STORE' }, r.broken, shortcuts());
        return fail(`Shorter, but wrong. The card “${r.broken.card.join(' / ')}” printed ${got.got?.join(' ') || 'nothing'} and should print ${got.want.join(' ')}.`);
      }
      if (r.lines > k.SKIP_MOST) return fail(`Every card still prints the right thing, but this one takes ${r.lines} orders.`);
      return win;
    },
    async solve() {
      for (const ids of [['direct'], ['direct', 'reload']] as const) {
        set(ids);
        audio.play('pick');
        await pause(700);
      }
    },
    clear: () => (set([]), context.changed()),
    spotlight: view.spotlight,
    bench: [CARD_ITEM, TAPE_ITEM],
    keys: 'Keys: Tab to a shortcut, Space to use it, T test, H hint, W what is this.',
    save: () => ({ on: [...on] }),
  };
};

// ---- Challenge: a second machine ----

export const port: StepDef['create'] = (context) => {
  const saved = (context.saved as { back?: Record<string, unknown> } | undefined)?.back;
  const back: k.Back = {};
  for (const op of k.PORT_OPS) {
    const n = saved?.[op];
    if (below(8)(n)) back[op] = n;
  }
  const tom = k.BAKERS[0]!;
  const code = k.mustCompile(k.PORT_CARD, tom.values);
  const regions: Record<string, Region> = { ours: { x: 8, y: 30, w: 150, h: 142, name: 'ORDERS FOR RELAY' }, theirs: { x: 168, y: 30, w: 144, h: 142, name: 'FOR THE OTHER MACHINE' } };
  const view = desk(theme, regions, (ctx) => {
    card(ctx, theme, { x: 40, y: 5, w: 240, h: 17 });
    text(ctx, dark, k.PORT_CARD.join('   '), 160, 10, { align: 'center', small: true });
    const theirs = k.portLines(code, back);
    for (const [r, title, bytes] of [[regions.ours!, 'RELAY', code.lines], [regions.theirs!, 'THE OTHER MACHINE', theirs]] as const) {
      box(ctx, metal, dark, r.x, r.y, r.w, r.h);
      text(ctx, metal, title, r.x + r.w / 2, r.y + 4, { align: 'center', small: true });
      const rows = bytes.map((byte, i) => {
        const { op } = decode(code.lines[i]!);
        const bits = r === regions.ours || op in back ? bitsOf(byte >> 5, 3) : '???';
        return `${bits} ${bitsOf(byte & 31, 5)}`;
      });
      rows.forEach((row, i) => {
        const x = r.x + 6 + Math.floor(i / 16) * (r.w / 2);
        text(ctx, light, row, x, r.y + 14 + (i % 16) * 8, { small: true });
      });
    }
  });
  view.hot([]);

  const manual = el(
    'table',
    { className: 'codes manual' },
    el('caption', { textContent: 'The other machine’s manual' }),
    el('tbody', {}, ...[...k.MANUAL].sort((a, b) => a.code - b.code).map((m) => el('tr', {}, el('td', { textContent: bitsOf(m.code, 3) }), el('th', { textContent: m.says, scope: 'row' })))),
  );
  const numbers = k.MANUAL.map((m) => m.code).sort((a, b) => a - b);
  const table = el('div', { className: 'back' });
  const draw = () =>
    table.replaceChildren(
      ...k.PORT_OPS.map((op) =>
        el(
          'label',
          {},
          el('span', { textContent: op === 'JUMP0' ? 'JUMP IF 0' : op }),
          chooser(`Number for ${op === 'JUMP0' ? 'JUMP IF 0' : op}`, numbers.map((n) => [String(n), bitsOf(n, 3)] as const), back[op] === undefined ? null : String(back[op]), (v) => {
            if (v === null) delete back[op];
            else back[op] = Number(v);
            audio.play('pick');
            context.changed();
          }),
        ),
      ),
    );
  draw();

  const right = () => k.PORT_OPS.filter((op) => back[op] === k.MANUAL.find((m) => m.op === op)!.code).length;
  return {
    el: view.el,
    panel: el('div', { className: 'stacked' }, manual, el('p', { className: 'small', textContent: 'The translator’s table: which number to write for each order.' }), table),
    score: () => right() / k.PORT_OPS.length,
    async test(): Promise<Outcome> {
      if (k.PORT_OPS.some((op) => back[op] === undefined)) return fail('The table still has a blank.');
      for (const b of k.BAKERS) {
        const mine = k.mustCompile(k.PORT_CARD, b.values);
        const got = k.runSecond(mine, back);
        const want = k.printed(mine)!;
        if (got === null) return fail(`${b.name}: the other machine went round and round and never stopped.`);
        if (got.join() !== want.join()) return fail(`${b.name}: the other machine printed ${got.slice(0, 6).join(' ') || 'nothing'}. Relay prints ${want.join(' ')}.`);
        audio.play('row');
        await pause(300);
      }
      return win;
    },
    async solve() {
      for (const op of k.PORT_OPS) {
        back[op] = k.MANUAL.find((m) => m.op === op)!.code;
        draw();
        audio.play('pick');
        await pause(250);
      }
    },
    clear: () => {
      for (const op of k.PORT_OPS) delete back[op];
      draw();
      context.changed();
    },
    spotlight: view.spotlight,
    bench: [CARD_ITEM, TAPE_ITEM],
    keys: 'Keys: Tab and arrows to fill the table, T test, H hint, W what is this.',
    save: () => ({ back }),
  };
};
