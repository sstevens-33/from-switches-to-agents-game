// The order book and the search box: linked tables, an index, a command made of typed words, and
// the fix that keeps the two apart.
import { el } from '../../engine/dom';
import { audio } from '../../engine/audio';
import { box, line, rect, text, type Ctx } from '../../engine/pixel';
import type { StepDef } from '../../engine/types';
import * as c from '../../sim/cloud';
import { desk } from '../ch3/desk';
import { fail, oneOf, pause, saved, win } from '../ch4/common';
import { COMMAND_ITEM, DATABASE_ITEM, TABLE_ITEM, dark, keysFor, light, mark, metal, mid, note, panelOf, small, sound, spot, theme, tile, walker } from './common';
import { CORAL, GRAPE, LEAF, SUN } from './shop';

// ---- Tables, not piles ----

const NAME: Record<c.Column, string> = { address: 'ADDRESS', price: 'PRICE', day: 'DAY', count: 'HOW MANY' };
const HOME: Record<c.Table, string> = { orders: 'ON EACH ORDER', customers: 'ON CUSTOMER', cakes: 'ON CAKE' };
const WIDE: Record<c.Column | 'customer' | 'cake', number> = { customer: 40, cake: 32, address: 52, price: 30, day: 34, count: 36 };

export const tables: StepDef['create'] = (context) => {
  /** Nothing is saved while the step is still being built. */
  let ready = false;
  const notify = () => void (ready && context.changed());
  const homes = c.allInOrders();
  const stored = saved(saved(context.saved).homes);
  for (const column of c.MOVABLE) homes[column] = oneOf(c.TABLES, stored[column], 'orders');
  let moved: number[] = [];
  const status = note();

  function grid(ctx: Ctx, title: string, columns: (c.Column | 'customer' | 'cake')[], rows: { cells: string[]; flags: string[] }[], x: number, y: number): void {
    text(ctx, metal, title, x, y, { small: true });
    let left = x;
    columns.forEach((column, i) => {
      const w = WIDE[column];
      rect(ctx, mid, left, y + 7, w - 1, 8);
      text(ctx, light, column === 'count' ? 'NUMBER' : column, left + 2, y + 9, { small: true });
      rows.forEach((r, n) => {
        const top = y + 16 + n * 7;
        const flag = r.flags[i];
        if (flag) rect(ctx, flag, left, top - 1, w - 1, 7);
        text(ctx, flag === SUN ? dark : light, r.cells[i] ?? '', left + 2, top, { small: true });
      });
      left += w;
    });
  }

  const view = desk(theme, {}, (ctx) => {
    text(ctx, metal, 'WHERE SHOULD EACH FACT BE WRITTEN? PRESS TO MOVE IT.', 8, 6, { small: true });
    c.MOVABLE.forEach((column, i) => tile(ctx, 8 + i * 77, 13, 73, 19, NAME[column], homes[column] !== 'orders', HOME[homes[column]]));
    const own = c.MOVABLE.filter((m) => homes[m] === 'orders');
    grid(
      ctx,
      'ORDERS',
      ['customer', 'cake', ...own],
      c.PILE.map((r, n) => ({
        cells: [r.customer, r.cake, ...own.map((m) => r[m])],
        // A fact that the same customer or cake already brought with it is written again.
        flags: ['', '', ...own.map((m) => (c.TIDY[m] !== 'orders' && c.PILE.findIndex((o) => o[m] === r[m]) < n ? SUN : ''))],
      })),
      8,
      36,
    );
    for (const [table, key, title, y] of [['customers', 'customer', 'CUSTOMERS', 101], ['cakes', 'cake', 'CAKES', 143]] as const) {
      const extra = c.MOVABLE.filter((m) => homes[m] === table);
      grid(
        ctx,
        title,
        [key, ...extra],
        c.keys(table).map((k) => {
          const values = extra.map((m) => c.valuesFor(table, k, m));
          return { cells: [k, ...values.map((v) => (v.length > 1 ? `${v.length}!` : v[0]!))], flags: ['', ...values.map((v) => (v.length > 1 ? CORAL : ''))] };
        }),
        8,
        y,
      );
    }
    text(ctx, metal, 'YELLOW: WRITTEN AGAIN', 312, 36, { small: true, align: 'right' });
    text(ctx, metal, 'RED 2!: TWO ANSWERS, ONE SPACE', 312, 101, { small: true, align: 'right' });
    for (const n of moved) box(ctx, light, LEAF, 250, 112 + n * 7, 62, 8), text(ctx, light, 'NEW ADDRESS', 253, 113 + n * 7, { small: true });
  });

  const spots = () =>
    view.hot(
      c.MOVABLE.map((column, i) =>
        spot(column, `${NAME[column]}: written ${HOME[homes[column]].toLowerCase()}. Press to move.`, 8 + i * 77, 13, 73, 19, () => {
          homes[column] = c.TABLES[(c.TABLES.indexOf(homes[column]) + 1) % c.TABLES.length]!;
          sound.pick();
          changed();
        }),
      ),
    );
  const changed = () => {
    moved = [];
    const n = c.placesToChange(homes);
    status.textContent = `If Mrs. Finch moves house, ${n} place(s) must be rewritten.`;
    spots();
    notify();
  };
  const set = (next: c.Homes) => {
    Object.assign(homes, next);
    changed();
  };
  set(homes);

  ready = true;
  return {
    el: view.el,
    panel: panelOf(small('Today it is all one pile. Penn also keeps a list of customers and a list of cakes, linked by name.'), status),
    testLabel: 'Move a customer',
    score: () => c.MOVABLE.filter((m) => homes[m] === c.TIDY[m]).length / c.MOVABLE.length,
    async test() {
      const result = c.tidiness(homes);
      if (!result.ok) {
        if (result.problem === 'clash') {
          return fail(`The ${result.table} list has one line for ${result.key}, with room for one ${NAME[result.column].toLowerCase()}. But there are ${result.values.length}: ${result.values.join(', ')}.`);
        }
        return fail(`The ${NAME[result.column].toLowerCase()} for ${result.about} is written ${result.times} times. Change one, miss another, and the book disagrees with itself.`);
      }
      moved = [0];
      sound.print();
      await pause(700);
      return win;
    },
    async solve() {
      for (const column of c.MOVABLE) {
        set({ ...homes, [column]: c.TIDY[column] });
        await pause(350);
      }
    },
    clear: () => set(c.allInOrders()),
    bench: [TABLE_ITEM],
    keys: keysFor('move a customer'),
    save: () => ({ homes: { ...homes } }),
  };
};

// ---- Finding it without reading it all ----

const COLUMN: Record<c.Searchable, string> = { customer: 'CUSTOMER', cake: 'CAKE', day: 'DAY', count: 'HOW MANY' };

export const indexing: StepDef['create'] = (context) => {
  /** Nothing is saved while the step is still being built. */
  let ready = false;
  const notify = () => void (ready && context.changed());
  const stored = saved(context.saved).indexed;
  const indexed = new Set<c.Searchable>(Array.isArray(stored) ? c.SEARCHABLE.filter((s) => stored.includes(s)) : []);
  let running = 0;
  const status = note();
  const own = context.store.data.parts.wordlist === 'own';

  /** The sorted list an index keeps: each value, then the rows that hold it. */
  const entries = (column: c.Searchable): string[] => {
    const values = c.distinct(c.PILE.map((r) => r[column])).sort();
    return values.map((v) => `${v}: ${c.PILE.flatMap((r, n) => (r[column] === v ? [n + 1] : [])).join(' ')}`);
  };

  const view = desk(theme, {}, (ctx) => {
    text(ctx, metal, '40,000 ORDERS. PRESS A COLUMN TO KEEP A SORTED LIST FOR IT.', 8, 6, { small: true });
    c.SEARCHABLE.forEach((column, i) => {
      const x = 8 + i * 77;
      const on = indexed.has(column);
      tile(ctx, x, 14, 73, 19, COLUMN[column], on, on ? 'INDEXED' : 'NO INDEX');
      box(ctx, mid, dark, x, 37, 73, 48);
      if (on) entries(column).slice(0, 5).forEach((e, n) => text(ctx, light, e, x + 4, 41 + n * 8, { small: true }));
      else text(ctx, mid, 'IN ARRIVAL ORDER', x + 36, 58, { small: true, align: 'center' });
    });
    text(ctx, metal, own ? 'EACH LIST WORKS LIKE YOUR 2004 WORD LIST' : 'EACH LIST WORKS LIKE A READY-MADE WORD LIST', 8, 89, { small: true });
    text(ctx, metal, 'EVERY MINUTE AT LUNCH:', 8, 101, { small: true });
    c.SEARCHES.forEach((s, i) => {
      const y = 111 + i * 16;
      text(ctx, light, `${s.perMinute} × ${s.says}`, 8, y, { small: true });
      const read = c.rowsRead(indexed, s.by);
      text(ctx, read === c.ORDER_ROWS ? SUN : light, `EACH READS ${read} ROWS`, 312, y, { small: true, align: 'right' });
      rect(ctx, read === c.ORDER_ROWS ? CORAL : LEAF, 8, y + 7, Math.max(3, (304 * read) / c.ORDER_ROWS), 3);
    });
    text(ctx, light, `${c.NEW_PER_MINUTE} × A NEW ORDER`, 8, 143, { small: true });
    const writes = c.writesPerOrder(indexed);
    text(ctx, light, `EACH WRITES ${writes} TIME(S)`, 312, 143, { small: true, align: 'right' });
    for (let i = 0; i < writes; i++) rect(ctx, GRAPE, 8 + i * 12, 150, 10, 5);
    // People waiting while the reading is slow.
    const waiting = c.missingIndex(indexed) ? Math.min(30, 4 + Math.floor(running / 3)) : Math.max(0, 6 - running);
    text(ctx, metal, 'QUEUE', 8, 166, { small: true });
    for (let i = 0; i < (running ? waiting : 0); i++) walker(ctx, 32 + i * 9, 162);
  });

  const spots = () =>
    view.hot(
      c.SEARCHABLE.map((column, i) =>
        spot(column, `Index ${COLUMN[column]}`, 8 + i * 77, 14, 73, 19, () => {
          if (!indexed.delete(column)) indexed.add(column);
          sound.pick();
          changed();
        }, indexed.has(column)),
      ),
    );
  const changed = () => {
    running = 0;
    status.textContent = `${indexed.size} index(es). A new order is written ${c.writesPerOrder(indexed)} time(s).`;
    spots();
    notify();
  };
  const set = (next: readonly c.Searchable[]) => {
    indexed.clear();
    next.forEach((n) => indexed.add(n));
    changed();
  };
  changed();

  ready = true;
  return {
    el: view.el,
    panel: panelOf(small('Lunch brings two kinds of question, and new orders all the while. Make the questions quick without slowing the orders for nothing.'), status),
    testLabel: 'Open for lunch',
    score: () => c.SEARCHES.filter((s) => indexed.has(s.by)).length * 0.45 + (c.idleIndex(indexed) ? 0 : 0.1),
    async test() {
      for (let i = 1; i <= 30; i++) {
        running = i;
        if (i % 6 === 0) sound.tick();
        await pause(50);
      }
      const missing = c.missingIndex(indexed);
      if (missing) {
        const s = c.SEARCHES.find((q) => q.by === missing)!;
        return fail(`"${s.says}" still reads all 40,000 orders, ${s.perMinute} times a minute. The queue grows.`);
      }
      const idle = c.idleIndex(indexed);
      if (idle) return fail(`Nobody searches by ${COLUMN[idle].toLowerCase()}, yet every new order now updates that list too.`);
      return win;
    },
    async solve() {
      set([]);
      for (const s of c.SEARCHES) {
        set([...indexed, s.by]);
        await pause(450);
      }
    },
    clear: () => set([]),
    bench: [TABLE_ITEM, DATABASE_ITEM],
    keys: keysFor('open'),
    save: () => ({ indexed: [...indexed] }),
  };
};

// ---- A command made of typed words ----

const treeWords = (t: c.Condition): string => (t.kind === 'is' ? [t.left, t.right].map((v) => (v.column ? v.value : `'${v.value}'`)).join(' = ') : t.kind.toUpperCase());

/** A small tree of conditions, laid out from the top. */
function drawCondition(ctx: Ctx, tree: c.Condition, left: number, right: number, y: number): void {
  const x = Math.round((left + right) / 2);
  const words = treeWords(tree);
  if (tree.kind !== 'is') {
    for (const [child, from, to] of [[tree.left, left, x], [tree.right, x, right]] as const) {
      line(ctx, metal, x, y + 9, Math.round((from + to) / 2), y + 18);
      drawCondition(ctx, child, from, to, y + 18);
    }
  }
  const w = words.length * 4 + 7;
  rect(ctx, tree.kind === 'is' ? mid : GRAPE, x - w / 2, y, w, 11);
  text(ctx, light, words, x, y + 3, { small: true, align: 'center' });
}

const ADD: readonly [id: string, label: string, adds: string][] = [
  ['t-finch', 'FINCH', 'FINCH'],
  ['t-quote', "'", "'"],
  ['t-or', 'OR', ' OR '],
  ['t-a', 'A', 'A'],
  ['t-equals', '=', ' = '],
];
const MINE = 'FINCH';

export const injecting: StepDef['create'] = (context) => {
  /** Nothing is saved while the step is still being built. */
  let ready = false;
  const notify = () => void (ready && context.changed());
  const stored = saved(context.saved).typed;
  let typed = typeof stored === 'string' ? stored.slice(0, 28) : MINE;
  let shown: c.Found | null = null;
  const status = note();
  const input = el('input', { type: 'text', value: typed, maxLength: 28, attrs: { 'aria-label': 'Your name, as typed into the box', autocomplete: 'off', spellcheck: 'false' } });
  input.className = 'typed';

  const view = desk(theme, {}, (ctx) => {
    text(ctx, metal, 'FIND YOUR ORDER. TYPE YOUR NAME:', 8, 6, { small: true });
    box(ctx, light, dark, 8, 13, 200, 14);
    text(ctx, light, typed, 13, 17);
    ADD.forEach(([, label], i) => tile(ctx, 8 + i * 38, 31, 34, 13, label));
    tile(ctx, 198, 31, 40, 13, 'ERASE');
    text(ctx, metal, 'THE SHOP PASTES IT INTO ITS COMMAND:', 8, 50, { small: true });
    const made = c.glued('name', typed);
    const [before] = c.template('name');
    box(ctx, mid, dark, 8, 57, 304, 14);
    text(ctx, light, made.command, 13, 62, { small: true });
    // The typed part is underlined, so it can be followed into the tree.
    rect(ctx, SUN, 13 + before.length * 4, 68, Math.max(0, typed.length * 4 - 1), 1);
    text(ctx, metal, 'THE DATABASE READS IT INTO A TREE:', 8, 76, { small: true });
    if (made.tree) drawCondition(ctx, made.tree, 8, 312, 84);
    else text(ctx, SUN, 'CANNOT BE READ', 160, 96, { small: true, align: 'center' });
    text(ctx, metal, 'WHAT COMES BACK', 8, 128, { small: true });
    if (shown === null) text(ctx, mid, 'PRESS SEARCH', 160, 150, { align: 'center' });
    else if (shown === 'unreadable') text(ctx, SUN, 'ERROR IN COMMAND', 160, 150, { align: 'center' });
    else if (!shown.length) text(ctx, light, 'NO ORDERS FOUND', 160, 150, { align: 'center' });
    else
      shown.forEach((o, i) => {
        const y = 136 + i * 10;
        rect(ctx, o.name === MINE ? mid : CORAL, 8, y, 196, 9);
        text(ctx, light, `${o.number}  ${o.name}  ${o.cake} CAKE`, 12, y + 2, { small: true });
        text(ctx, metal, o.name === MINE ? 'YOURS' : 'NOT YOURS', 214, y + 2, { small: true });
      });
  });

  const set = (value: string) => {
    typed = value.toUpperCase().replace(/[^A-Z0-9 '=]/g, '').slice(0, 28);
    if (input.value.toUpperCase() !== typed) input.value = typed;
    shown = null;
    status.textContent = '';
    notify();
  };
  input.oninput = () => set(input.value);
  view.hot([
    ...ADD.map(([id, label, adds], i) =>
      spot(id, `Type ${label === "'" ? 'a quote mark' : label}`, 8 + i * 38, 31, 34, 13, () => {
        sound.tick();
        set(typed + adds);
      }),
    ),
    spot('erase', 'Erase the box', 198, 31, 40, 13, () => {
      sound.cut();
      set('');
    }),
  ]);

  ready = true;
  return {
    el: view.el,
    panel: panelOf(small("You are a trickster, using Mrs. Finch's page. See an order that is not hers. Type here, or press the tiles."), input, status),
    testLabel: 'Search',
    score: () => (typed.includes("'") ? 0.4 : 0) + (typed.includes(' OR ') ? 0.3 : 0) + (c.glued('name', typed).tree ? 0.1 : 0),
    async test() {
      shown = c.glued('name', typed).found;
      sound.print();
      status.textContent = shown === 'unreadable' ? 'The database could not read the command.' : `${shown.length} order(s) came back.`;
      if (c.seesOthers(shown, MINE)) {
        await pause(800);
        return win;
      }
      if (shown === 'unreadable') return fail('A quote is left open, so the database cannot read the command. An error like this tells a trickster a lot.');
      if (!shown.length) return fail('No orders found. All your words stayed inside the quotes, as a very strange name.');
      return fail('Only your own order. Can your words close the quotes early, and add something?');
    },
    async solve() {
      for (const part of ['', 'FINCH', "FINCH'", "FINCH' OR ", "FINCH' OR 'A'", "FINCH' OR 'A' = 'A"]) {
        set(part);
        sound.tick();
        await pause(300);
      }
    },
    clear: () => set(MINE),
    bench: [COMMAND_ITEM, DATABASE_ITEM],
    keys: 'Keys: type in the box, or Tab to a tile and press Space. T search, H hint, W what is this.',
    save: () => ({ typed }),
  };
};

// ---- Keep them apart ----

const STAGES: Record<c.Stage, [string, string]> = { read: ['READ THE COMMAND', 'INTO A TREE'], put: ["PUT IN THE", "VISITOR'S WORDS"], strip: ['CROSS OUT', 'QUOTE MARKS'] };
const OFFERED: readonly c.Stage[] = ['put', 'strip', 'read'];

export const binding: StepDef['create'] = (context) => {
  /** Nothing is saved while the step is still being built. */
  let ready = false;
  const notify = () => void (ready && context.changed());
  const stored = saved(context.saved).laid;
  let laid: c.Stage[] = Array.isArray(stored) ? c.distinct(stored.filter((s): s is c.Stage => OFFERED.includes(s as c.Stage))) : ['put', 'read'];
  let results: c.Served[] = [];
  const status = note();

  const view = desk(theme, {}, (ctx) => {
    text(ctx, metal, 'THE ORDER OF WORK FOR EVERY SEARCH:', 8, 6, { small: true });
    for (let i = 0; i < 3; i++) {
      const x = 8 + i * 84;
      const s = laid[i];
      if (s) tile(ctx, x, 14, 76, 24, STAGES[s][0], true, STAGES[s][1]);
      else box(ctx, mid, dark, x, 14, 76, 24), text(ctx, mid, String(i + 1), x + 38, 23, { small: true, align: 'center' });
      text(ctx, metal, '>', x + 79, 24, { small: true });
    }
    tile(ctx, 262, 14, 50, 24, 'RUN IT');
    text(ctx, metal, 'CARDS. PRESS ONE TO LAY IT, OR A LAID ONE TO LIFT IT.', 8, 44, { small: true });
    OFFERED.forEach((s, i) => {
      if (!laid.includes(s)) tile(ctx, 8 + i * 104, 52, 96, 20, STAGES[s][0], false, STAGES[s][1]);
    });
    // The shape of what runs, for the two honest and crafty visitors.
    const putFirst = laid.indexOf('put') >= 0 && laid.indexOf('put') < laid.indexOf('read');
    text(ctx, metal, "WHEN A TRICKSTER TYPES X' OR 'A' = 'A", 8, 78, { small: true });
    if (laid.includes('read') && laid.includes('put')) {
      if (putFirst && !laid.includes('strip')) drawCondition(ctx, c.glued('name', c.VISITORS[2]!.types).tree!, 8, 312, 85);
      else if (putFirst) text(ctx, SUN, 'THE WORDS ARE PASTED IN, THEN READ', 160, 90, { small: true, align: 'center' });
      else {
        rect(ctx, mid, 112, 85, 96, 11);
        text(ctx, light, 'NAME = (ONE GAP)', 160, 88, { small: true, align: 'center' });
        line(ctx, SUN, 160, 96, 160, 101);
        text(ctx, SUN, "ALL OF IT, AS A NAME: X' OR 'A' = 'A", 160, 103, { small: true, align: 'center' });
      }
    }
    c.VISITORS.forEach((v, i) => {
      const y = 118 + i * 15;
      rect(ctx, mid, 8, y, 304, 13);
      text(ctx, light, v.who, 12, y + 4, { small: true });
      text(ctx, metal, v.types, 120, y + 4, { small: true });
      const r = results[i];
      if (!r) return;
      text(ctx, light, { right: v.own.length ? 'GOT THEIR OWN' : 'GOT NOTHING', others: "SAW OTHERS'", nothing: 'FOUND NOTHING', broken: 'ERROR' }[r], 296, y + 4, { small: true, align: 'right' });
      mark(ctx, 300, y + 2, r === 'right');
    });
  });

  const spots = () =>
    view.hot([
      ...laid.map((s, i) => spot(`laid-${s}`, `Step ${i + 1}: ${STAGES[s].join(' ').toLowerCase()}. Press to lift.`, 8 + i * 84, 14, 76, 24, () => set(laid.filter((x) => x !== s)))),
      ...OFFERED.flatMap((s, i) => (laid.includes(s) ? [] : [spot(`card-${s}`, `Lay card: ${STAGES[s].join(' ').toLowerCase()}`, 8 + i * 104, 52, 96, 20, () => set([...laid, s]))])),
    ]);
  const set = (next: c.Stage[]) => {
    laid = next;
    results = [];
    sound.pick();
    status.textContent = laid.length ? `In order: ${laid.map((s) => STAGES[s].join(' ').toLowerCase()).join(', then ')}.` : 'No cards laid.';
    spots();
    notify();
  };
  set(laid);

  ready = true;
  return {
    el: view.el,
    panel: panelOf(small('Four visitors will search. Each must get their own orders and nobody else’s.'), status),
    testLabel: 'Let them search',
    score: () => c.VISITORS.filter((v) => c.serve(laid, v) === 'right').length / c.VISITORS.length,
    async test() {
      results = [];
      if (!laid.includes('read') || !laid.includes('put')) return fail('The shop must both read its command and put in the visitor’s words.');
      for (const v of c.VISITORS) {
        results.push(c.serve(laid, v));
        audio.play(results.at(-1) === 'right' ? 'tick' : 'fail');
        await pause(450);
      }
      const others = results.indexOf('others');
      if (others >= 0) return fail(`${c.VISITORS[others]!.who} saw other people's orders. Their words were read as part of the command.`);
      const bad = results.findIndex((r) => r !== 'right');
      if (bad >= 0) {
        if (laid[1] === 'strip' && laid[0] === 'put') return fail("The shop's own quote marks were crossed out too. No command makes sense now.");
        return fail(`${c.VISITORS[bad]!.who} cannot find their own order: the quote mark in their name ${laid.includes('strip') ? 'was crossed out' : 'ended the text early'}.`);
      }
      return win;
    },
    async solve() {
      set([]);
      for (const s of ['read', 'put'] as const) {
        await pause(400);
        set([...laid, s]);
      }
    },
    clear: () => set([]),
    bench: [COMMAND_ITEM],
    keys: keysFor('search'),
    save: () => ({ laid: [...laid] }),
  };
};
