// Knowing and trusting: the right page, what to remember, testing, and what Relay may do alone.
// The two challenges are here too.
import { box, rect, text } from '../../engine/pixel';
import type { StepDef } from '../../engine/types';
import * as a from '../../sim/agent';
import { choices, fail, listOf, oneOf, pause, plain, sound, spot, toggled, whole, win } from '../kit';
import { AMBER, THEME, tools } from './shop';

const { dark, mid, metal, light } = THEME;
const { label, tile, mark, meter, sheet, item } = tools;

// ---- The right page ----

interface Fetching extends a.Lookup {
  look: number;
}
const PIECE_ITEM = item('Piece', 'Part of a book, cut out so that it can be found and handed over by itself.', (ctx) => {
  box(ctx, metal, light, 14, 5, 32, 26);
  for (let i = 0; i < 4; i++) rect(ctx, mid, 18, 10 + i * 5, 24 - (i % 2) * 6, 2);
});
const INDEX_ITEM = item('Finder', 'Ranks pieces by the words they share with the question, rare words first. It is your word list from 2004.', (ctx) => {
  box(ctx, light, mid, 12, 6, 36, 24);
  for (let i = 0; i < 3; i++) (rect(ctx, AMBER, 16, 11 + i * 6, 6, 2), rect(ctx, light, 25, 11 + i * 6, 18, 2));
});
const CUT_NAME: Record<a.Cut, string> = { books: 'BOOKS', pages: 'PAGES', lines: 'LINES' };
const TITLES = ['LARK FUSE', 'LARK HUM', 'WREN: TWO THINGS'] as const;

export const fetching: StepDef['create'] = (context) =>
  choices<Fetching>(context, {
    theme: THEME,
    start: () => ({ cut: 'books', take: 1, current: false, look: 0 }),
    restore: (s, f) => ({ cut: oneOf(a.CUTS, s.cut, f.cut), take: oneOf(a.TAKES as readonly number[], s.take, f.take), current: s.current === true, look: whole(s.look, 0, 2, 0) }),
    paint(ctx, _time, s, { result }) {
      label(ctx, 'CUT THE SHELF INTO', 8, 7);
      a.CUTS.forEach((c, i) => tile(ctx, 8 + i * 35, 14, 33, 15, CUT_NAME[c], s.cut === c));
      label(ctx, 'FETCH THE BEST', 122, 7);
      a.TAKES.forEach((n, i) => tile(ctx, 122 + i * 24, 14, 22, 15, String(n), s.take === n));
      label(ctx, 'OLD EDITIONS', 204, 7);
      tile(ctx, 204, 14, 53, 15, 'KEEP IN', !s.current);
      tile(ctx, 259, 14, 53, 15, 'LEAVE OUT', s.current);
      a.QUESTIONS.forEach((_, i) => {
        tile(ctx, 8, 38 + i * 24, 92, 20, TITLES[i]!, s.look === i);
        if (result) mark(ctx, 89, 43 + i * 24, a.lookUp(s, i).found === 'right');
      });
      const found = a.lookUp(s, s.look);
      label(ctx, 'QUESTION: ' + a.QUESTIONS[s.look]!.ask, 8, 114, 'left', AMBER);
      label(ctx, 'WHAT RELAY GETS TO READ', 110, 38);
      sheet(ctx, 110, 46, 202, 62);
      // As many lines as fit; the rest are counted.
      const rows = found.got.flatMap((p) => p.lines.map((l, i) => ({ l, first: i === 0, old: p.old })));
      const [per, wide] = [8, 100];
      rows.slice(0, per * 2 - 1).forEach((r, i) => {
        const x = 115 + Math.floor(i / per) * wide;
        label(ctx, rows.length > per ? r.l.slice(0, 24) : r.l, x, 49 + (i % per) * 7, 'left', r.first ? light : metal);
      });
      if (rows.length >= per * 2) label(ctx, `AND ${rows.length - per * 2 + 1} MORE LINES`, 115 + wide, 49 + (per - 1) * 7, 'left', AMBER);
      if (!rows.length) label(ctx, 'NOTHING', 211, 74, 'center');
      label(ctx, `ROOM IN THE WINDOW: ${found.words} OF ${a.ROOM} WORDS`, 8, 126, 'left', light);
      meter(ctx, 8, 136, 304, found.words, a.ROOM, 60, found.words > a.ROOM);
      if (!result) return label(ctx, 'PRESS A QUESTION TO SEE WHAT WOULD BE FETCHED FOR IT.', 8, 156);
      const reply = { right: 'RELAY: RIGHT, AND IT NAMES THE PAGE.', full: 'RELAY: TOO MUCH TO READ. PART OF IT FELL OUT OF VIEW.', old: "RELAY: '3 AMP.' THAT IS THE 1986 EDITION. NOW IT IS 2.", nameless: "RELAY: 'A FUSE OF 2 AMP, OR 13.' WHICH MACHINE WAS THAT LINE ABOUT?", missing: 'RELAY: PART OF THE ANSWER IS NOT ON THESE PAGES.' }[found.found];
      label(ctx, reply, 8, 156, 'left', light);
    },
    spots: (s, set) => [
      ...a.CUTS.map((c, i) => spot(`cut-${c}`, `Cut the shelf into ${c}`, 8 + i * 35, 14, 33, 15, () => set({ cut: c }), s.cut === c)),
      ...a.TAKES.map((n, i) => spot(`take-${n}`, `Fetch the best ${n}`, 122 + i * 24, 14, 22, 15, () => set({ take: n }), s.take === n)),
      spot('old-in', 'Keep old editions in', 204, 14, 53, 15, () => set({ current: false }), !s.current),
      spot('old-out', 'Leave old editions out', 259, 14, 53, 15, () => set({ current: true }), s.current),
      ...a.QUESTIONS.map((q, i) => spot(`ask${i}`, plain(q.ask), 8, 38 + i * 24, 92, 20, () => set({ look: i }), s.look === i)),
    ],
    status(s) {
      const f = a.lookUp(s, s.look);
      return `For “${plain(a.QUESTIONS[s.look]!.ask)}”: ${f.got.length} ${s.cut}, ${f.words} words.`;
    },
    score: (s) => a.QUESTIONS.filter((_, i) => a.lookUp(s, i).found === 'right').length / 3,
    async test(s, show) {
      show(true);
      sound.print();
      await pause(800);
      const all = a.QUESTIONS.map((_, i) => a.lookUp(s, i).found);
      const bad = all.findIndex((f) => f !== 'right');
      if (bad < 0) return win;
      const right = all.filter((f) => f === 'right').length;
      return fail(
        `${right} of 3 right. ${plain(TITLES[bad]!)}: ` +
          {
            full: 'it was handed more than it has room for.',
            old: 'it read a page from 1986, and nothing said that page was replaced.',
            nameless: 'a single line does not say which machine it is about.',
            missing: 'part of the answer was on a page it never got.',
          }[all[bad] as 'full'],
      );
    },
    answer: [{ cut: 'pages' }, { take: 2 }, { current: true }, { look: 2 }],
    about: 'Relay never learned the shop’s manuals. Before it answers, a finder fetches pieces and puts them in the window.',
    bench: [PIECE_ITEM, INDEX_ITEM],
    does: 'asks all three questions',
  });

// ---- What to remember ----

interface Memory {
  kept: string[];
}
const NOTE_ITEM = item('Memory note', 'Something Relay writes down today and puts back in its window tomorrow. Without it, every day starts empty.', (ctx) => {
  rect(ctx, AMBER, 18, 6, 24, 24);
  for (let i = 0; i < 3; i++) rect(ctx, dark, 22, 12 + i * 5, 16 - i * 3, 1);
});
const FACT_IDS = a.FACTS.map((f) => f.id);
const factAt = (i: number) => ({ x: 8 + (i % 3) * 102, y: 16 + Math.floor(i / 3) * 40 });

export const remembering: StepDef['create'] = (context) =>
  choices<Memory>(context, {
    theme: THEME,
    start: () => ({ kept: [] }),
    restore: (s) => ({ kept: listOf(FACT_IDS, s.kept).slice(0, a.SLOTS) }),
    paint(ctx, _time, s, { result }) {
      label(ctx, 'WHAT RELAY HEARD TODAY. WHICH THREE SHOULD IT KEEP?', 8, 7);
      a.FACTS.forEach((f, i) => {
        const { x, y } = factAt(i);
        const on = s.kept.includes(f.id);
        rect(ctx, on ? light : mid, x, y, 100, 36);
        rect(ctx, on ? AMBER : metal, x, y + 34, 100, on ? 2 : 1);
        f.words.forEach((w, k) => label(ctx, w, x + 5, y + 5 + k * 8, 'left', on ? dark : light));
        label(ctx, `SAID BY: ${f.from}`, x + 5, y + 25, 'left', on ? mid : metal);
        if (result && on) mark(ctx, x + 89, y + 3, f.keep);
      });
      label(ctx, 'MEMORY', 116, 98);
      for (let i = 0; i < a.SLOTS; i++) {
        const f = a.FACTS.find((q) => q.id === s.kept[i]);
        box(ctx, metal, f ? AMBER : dark, 116 + i * 66, 107, 62, 22);
        if (f) label(ctx, f.short, 147 + i * 66, 116, 'center', dark);
      }
      label(ctx, 'NOTES COME BACK EVERY MORNING, TRUE OR NOT.', 8, 146);
      label(ctx, 'ANYTHING ELSE CAN BE LOOKED UP AGAIN, OR FORGOTTEN.', 8, 155);
    },
    spots: (s, set, refuse) =>
      a.FACTS.map((f, i) =>
        spot(f.id, `${plain(f.words.join(' '))}. Said by: ${plain(f.from)}`, factAt(i).x, factAt(i).y, 100, 36, () => {
          if (!s.kept.includes(f.id) && s.kept.length >= a.SLOTS) return refuse('Memory has three places. Take one back first.');
          set({ kept: toggled(s.kept, f.id) });
        }, s.kept.includes(f.id)),
      ),
    status: (s) => `${s.kept.length} of ${a.SLOTS} places used.`,
    score: (s) => a.FACTS.filter((f) => f.keep && s.kept.includes(f.id)).length / 3,
    async test(s, show) {
      show(true);
      sound.print();
      await pause(700);
      const t = a.tomorrow(new Set(s.kept));
      if (t.wrong.length) return fail(t.wrong.at(-1)!.why);
      if (t.missed.length) return fail({ nuts: 'Mrs. Finch rang for a cake recommendation. Relay suggested the walnut.', seven: 'The bakery’s post came at nine. Relay had forgotten they need it early.', phone: 'Relay accepted a £400 job without a call. I had asked for one.' }[t.missed[0]!.id as 'nuts']);
      return win;
    },
    answer: [{ kept: ['nuts'] }, { kept: ['nuts', 'seven'] }, { kept: ['nuts', 'seven', 'phone'] }],
    about: 'Ask of each: will it still be true, is it safe to keep, and who says so?',
    bench: [NOTE_ITEM],
    does: 'starts tomorrow',
  });

// ---- Is it good enough? ----

interface Setup {
  fixes: string[];
  size: number;
  /** How many test runs so far; each one has its own luck. */
  runs: number;
  /** Earlier scores with this setup, newest last. */
  scores: string[];
}
const TEST_ITEM = item('Test job', 'A job with a known right answer, run against a copy of the shop so that nothing real can break.', (ctx) => {
  box(ctx, light, mid, 16, 6, 28, 24);
  mark(ctx, 25, 13, true);
});
const FIX_IDS = a.FIXES.map((f) => f.id as string);
const fixAt = (i: number) => ({ x: 8 + (i % 2) * 78, y: 15 + Math.floor(i / 2) * 25 });

export const testing: StepDef['create'] = (context) =>
  choices<Setup, { runs: a.Tried[]; month: boolean }>(context, {
    theme: THEME,
    start: () => ({ fixes: [], size: 1, runs: 0, scores: [] }),
    restore: (s, f) => ({ fixes: listOf(FIX_IDS, s.fixes).slice(0, a.FIX_LIMIT), size: oneOf(a.SIZES as readonly number[], s.size, f.size), runs: whole(s.runs, 0, 9999, 0), scores: [] }),
    paint(ctx, _time, s, { result }) {
      label(ctx, `CHANGE ITS SETUP: AT MOST ${a.FIX_LIMIT}`, 8, 7);
      a.FIXES.forEach((f, i) => tile(ctx, fixAt(i).x, fixAt(i).y, 76, 23, f.words, s.fixes.includes(f.id), f.under));
      label(ctx, 'TEST JOBS TO RUN', 8, 69);
      a.SIZES.forEach((n, i) => tile(ctx, 8 + i * 26, 77, 24, 18, String(n), s.size === n));
      tile(ctx, 90, 77, 72, 18, 'RUN THE TESTS');
      label(ctx, 'EARLIER SCORES, SAME SETUP', 8, 101);
      label(ctx, s.scores.length ? s.scores.slice(-6).join('  ') : 'NONE YET', 8, 110, 'left', light);
      // Results by kind of job. The last run stays up until the setup changes.
      const runs = result?.month ? result.runs : s.runs ? a.trial(s.size, new Set(s.fixes), s.runs) : [];
      sheet(ctx, 172, 7, 140, 110);
      label(ctx, result?.month ? `THE MONTH: ${a.MONTH} JOBS` : runs.length ? `LAST TEST: ${runs.length} JOB${runs.length > 1 ? 'S' : ''}` : 'NO TESTS RUN YET', 177, 11, 'left', AMBER);
      a.KINDS.forEach((k, i) => {
        const y = 22 + i * 24;
        label(ctx, k.name, 177, y, 'left', light);
        const mine = runs.filter((r) => r.kind === i);
        if (result?.month) {
          const good = a.share(mine);
          meter(ctx, 177, y + 9, 100, good, a.PASS_MARK, 1, good < a.PASS_MARK);
          label(ctx, `${Math.round(good * 100)}%`, 307, y + 10, 'right', light);
        } else mine.forEach((r, n) => mark(ctx, 177 + n * 12, y + 8, r.good));
        if (runs.length && !mine.length) label(ctx, 'NOT TESTED', 177, y + 10);
      });
      const total = a.share(runs);
      label(ctx, result?.month ? 'RIGHT IN THE MONTH' : 'RIGHT IN THE LAST TEST', 8, 128, 'left', light);
      text(ctx, light, runs.length ? `${Math.round(total * 100)}%` : '-', 312, 126, { align: 'right' });
      meter(ctx, 8, 140, 304, total, a.PASS_MARK, 1, total < a.PASS_MARK);
      label(ctx, `NOOR'S PASS MARK: ${a.PASS_MARK * 100}%`, 312, 153, 'right');
      label(ctx, "'OPEN FOR A MONTH' SETS IT TO WORK ON REAL JOBS.", 8, 167);
    },
    spots: (s, set, refuse) => [
      ...a.FIXES.map((f, i) =>
        spot(`fix-${f.id}`, `${f.words.toLowerCase()}, ${f.under.toLowerCase()}`, fixAt(i).x, fixAt(i).y, 76, 23, () => {
          if (!s.fixes.includes(f.id) && s.fixes.length >= a.FIX_LIMIT) return refuse('Two changes at most. Take one back first.');
          set({ fixes: toggled(s.fixes, f.id), scores: [], runs: 0 });
        }, s.fixes.includes(f.id)),
      ),
      ...a.SIZES.map((n, i) => spot(`size${n}`, `Run ${n} test job${n > 1 ? 's' : ''}`, 8 + i * 26, 77, 24, 18, () => set({ size: n, scores: [], runs: 0 }), s.size === n)),
      spot('trial', 'Run the tests', 90, 77, 72, 18, () => {
        // Runs keep counting up, so that each has its own luck, even after a change.
        luck++;
        const score = Math.round(a.share(a.trial(s.size, new Set(s.fixes), luck)) * 100);
        set({ runs: luck, scores: [...s.scores, `${score}%`] });
      }),
    ],
    status(s) {
      if (!s.runs) return 'No tests run with this setup.';
      const runs = a.trial(s.size, new Set(s.fixes), s.runs);
      const bad = a.KINDS.filter((_, i) => runs.some((r) => r.kind === i && !r.good)).map((k) => plain(k.name));
      return `${Math.round(a.share(runs) * 100)}% right.${bad.length ? ` Wrong in: ${bad.join(', ')}.` : ''}`;
    },
    score: (s) => ['date', 'ask'].filter((f) => s.fixes.includes(f)).length / 2,
    async test(s, show) {
      const month = a.trial(a.MONTH, new Set(s.fixes), 4000 + luck++);
      sound.print();
      show({ runs: month, month: true });
      await pause(1100);
      const total = Math.round(a.share(month) * 100);
      if (total >= a.PASS_MARK * 100) return win;
      const worst = a.KINDS.map((k, i) => ({ k, good: a.share(month.filter((r) => r.kind === i)) })).sort((x, y) => x.good - y.good)[0]!;
      const fooled = s.scores.at(-1) === '100%' && s.size < 20 ? ` Your ${s.size === 1 ? 'one test job' : 'five test jobs'} went well, by luck.` : '';
      return fail(`${total}% right, and customers had to find the rest.${fooled} Worst: ${plain(worst.k.name)}.`);
    },
    answer: [{ size: 20 }, { fixes: ['date'] }, { fixes: ['date', 'ask'] }],
    about: 'The same setup can do well once and badly the next time. Test as often as you like. It costs nothing here.',
    bench: [TEST_ITEM],
    does: 'opens for a month',
    keep: ({ fixes, size, runs }) => ({ fixes, size, runs }),
  });
let luck = 0;

// ---- What it may do alone ----

const LEASH_ITEM = item('Ask first', 'Relay prepares the job, then waits until Noor says yes. Two minutes of her day, every time.', (ctx) => {
  box(ctx, light, mid, 12, 6, 36, 24);
  text(ctx, light, '?', 28, 14);
});
const MAY_NAME: Record<a.May, string> = { alone: 'ALONE', ask: 'ASK FIRST', never: 'NEVER' };

export const leashing: StepDef['create'] = (context) =>
  choices<{ leash: a.Leash }>(context, {
    theme: THEME,
    start: () => ({ leash: Object.fromEntries(a.DUTIES.map((d) => [d.id, 'never' as a.May])) }),
    restore: (s) => {
      const old = (s.leash && typeof s.leash === 'object' ? s.leash : {}) as Record<string, unknown>;
      return { leash: Object.fromEntries(a.DUTIES.map((d) => [d.id, oneOf(a.MAY, old[d.id], 'never')])) };
    },
    paint(ctx, _time, { leash }, { result }) {
      label(ctx, 'RELAY MAY...', 8, 7);
      label(ctx, 'RIGHT', 128, 7, 'right');
      label(ctx, 'A MONTH', 160, 7, 'right');
      label(ctx, 'ONE MISTAKE', 208, 7, 'right');
      a.DUTIES.forEach((d, i) => {
        const y = 16 + i * 23;
        rect(ctx, i % 2 ? dark : '#17334b', 6, y, 308, 21);
        label(ctx, d.name, 9, y + 4, 'left', light);
        label(ctx, d.undo, 9, y + 12, 'left', metal);
        label(ctx, `${d.right}%`, 128, y + 8, 'right', light);
        label(ctx, `${d.often} ×`, 160, y + 8, 'right', light);
        label(ctx, `£${d.cost}`, 208, y + 8, 'right', light);
        a.MAY.forEach((m, k) => tile(ctx, 214 + [0, 29, 68][k]!, y + 2, [27, 37, 28][k]!, 17, MAY_NAME[m], leash[d.id] === m));
      });
      const m = a.month(leash);
      label(ctx, `NOOR'S TIME FOR APPROVALS: ${m.minutes} MINUTES A MONTH. SHE HAS ${a.NOOR_MINUTES}.`, 8, 137, 'left', light);
      meter(ctx, 8, 146, 304, m.minutes, a.NOOR_MINUTES, 140, m.minutes > a.NOOR_MINUTES);
      label(ctx, result ? `MISTAKES COST ABOUT £${m.loss}. NOOR ACCEPTS £${a.LOSS_LIMIT}.` : `MISTAKES MAY COST £${a.LOSS_LIMIT} A MONTH. RUN THE MONTH TO SEE.`, 8, 158, 'left', light);
      meter(ctx, 8, 167, 304, result ? m.loss : 0, a.LOSS_LIMIT, 120, m.loss > a.LOSS_LIMIT);
    },
    spots: ({ leash }, set) =>
      a.DUTIES.flatMap((d, i) => a.MAY.map((m, k) => spot(`${d.id}-${m}`, `${plain(d.name)}: ${MAY_NAME[m].toLowerCase()}`, 214 + [0, 29, 68][k]!, 18 + i * 23, [27, 37, 28][k]!, 17, () => set({ leash: { ...leash, [d.id]: m } }), leash[d.id] === m))),
    status: ({ leash }) => `Approvals: ${a.month(leash).minutes} of ${a.NOOR_MINUTES} minutes.`,
    score({ leash }) {
      const m = a.month(leash);
      return (a.DUTIES.length - m.idle.length) / 10 + (m.minutes <= a.NOOR_MINUTES ? 0.2 : 0) + (m.loss <= a.LOSS_LIMIT ? 0.3 : 0);
    },
    async test({ leash }, show) {
      show(true);
      sound.print();
      await pause(800);
      const m = a.month(leash);
      if (m.idle.length) return fail(`Nobody did this all month: ${m.idle[0]!.name.toLowerCase()}. I want every job on the list to happen.`);
      if (m.minutes > a.NOOR_MINUTES) return fail(`${m.minutes} minutes of approvals. By the second week I pressed yes without reading.`);
      if (m.loss > a.LOSS_LIMIT) {
        const worst = a.DUTIES.filter((d) => leash[d.id] === 'alone').sort((x, y) => y.often * (100 - y.right) * y.cost - x.often * (100 - x.right) * x.cost)[0]!;
        return fail(`About £${m.loss} lost in a month. Most of it: ${worst.name.toLowerCase()}, alone. Often right is not enough when one mistake costs £${worst.cost}.`);
      }
      return win;
    },
    answer: ['hours', 'book', 'order', 'refund', 'mail'].map((_, i, all) => ({
      leash: Object.fromEntries(a.DUTIES.map((d) => [d.id, all.indexOf(d.id) > i ? 'never' : d.id === 'hours' || d.id === 'book' ? 'alone' : 'ask'])) as a.Leash,
    })),
    about: 'The scores come from 100 test runs of each job. When Noor checks, she catches nine mistakes in ten.',
    bench: [LEASH_ITEM],
    does: 'runs the month',
  });

// ---- Challenge: agent or not ----

const WAY_NAME: Record<a.Way, [string, string]> = { program: ['PLAIN PROGRAM', 'NO MODEL, FREE'], path: ['FIXED PATH', 'ONE MODEL CALL, 2P'], agent: ['AGENT', 'IT CHOOSES, 25P'] };
const WAY_ITEM = item('Fixed path', 'You wrote the steps. A model fills in one of them, such as reading a letter.', (ctx) => {
  for (let i = 0; i < 4; i++) box(ctx, light, i === 2 ? AMBER : mid, 5 + i * 13, 13, 11, 11);
});

export const choosing: StepDef['create'] = (context) =>
  choices<{ ways: Record<string, a.Way> }>(context, {
    theme: THEME,
    start: () => ({ ways: { bills: 'agent', post: 'agent', fault: 'agent' } }),
    restore: (s, f) => {
      const old = (s.ways && typeof s.ways === 'object' ? s.ways : {}) as Record<string, unknown>;
      return { ways: Object.fromEntries(a.TASKS.map((t) => [t.id, oneOf(a.WAYS, old[t.id], f.ways[t.id]!)])) };
    },
    paint(ctx, _time, { ways }, { result }) {
      a.TASKS.forEach((t, i) => {
        const y = 8 + i * 46;
        sheet(ctx, 8, y, 304, 42);
        text(ctx, light, t.name, 14, y + 5);
        t.about.forEach((w, k) => label(ctx, w, 14, y + 18 + k * 8));
        label(ctx, `NEEDS ${a.TASK_GOAL[t.id]}% RIGHT`, 14, y + 34, 'left', AMBER);
        a.WAYS.forEach((w, k) => tile(ctx, 122 + k * 58, y + 5, 56, 20, WAY_NAME[w][0], ways[t.id] === w));
        label(ctx, WAY_NAME[ways[t.id]!][1], 122, y + 31, 'left', light);
        if (result) {
          const right = t.right[ways[t.id]!];
          label(ctx, `${right}% RIGHT`, 270, y + 31, 'right', light);
          mark(ctx, 275, y + 29, right >= a.TASK_GOAL[t.id]);
        }
      });
      const total = a.priceOf(ways);
      label(ctx, `ONE OF EACH COSTS ${total}P. NOOR WILL PAY ${a.PENCE}P.`, 8, 151, 'left', light);
      meter(ctx, 8, 161, 304, total, a.PENCE, 80, total > a.PENCE);
    },
    spots: ({ ways }, set) =>
      a.TASKS.flatMap((t, i) => a.WAYS.map((w, k) => spot(`${t.id}-${w}`, `${plain(t.name)}: ${WAY_NAME[w].join(', ').toLowerCase()}`, 122 + k * 58, 13 + i * 46, 56, 20, () => set({ ways: { ...ways, [t.id]: w } }), ways[t.id] === w))),
    status: ({ ways }) => `${a.priceOf(ways)}p for one of each.`,
    score: ({ ways }) => a.TASKS.filter((t) => t.right[ways[t.id]!] >= a.TASK_GOAL[t.id]).length / 4 + (a.priceOf(ways) <= a.PENCE ? 0.25 : 0),
    async test({ ways }, show) {
      show(true);
      sound.print();
      await pause(700);
      const bad = a.TASKS.find((t) => t.right[ways[t.id]!] < a.TASK_GOAL[t.id]);
      if (bad) {
        const how = ways[bad.id]!;
        return fail(`${plain(bad.name)}: ${bad.right[how]}% right. ${how === 'agent' ? 'An agent has many ways to go wrong, and this job has only one way to go right.' : 'The steps were fixed, and this job would not fit them.'}`);
      }
      if (a.priceOf(ways) > a.PENCE) return fail(`${a.priceOf(ways)}p. Every job is good enough, but you are paying an agent to choose steps that never change.`);
      return win;
    },
    answer: [{ ways: { bills: 'program', post: 'agent', fault: 'agent' } }, { ways: { bills: 'program', post: 'path', fault: 'agent' } }],
    about: 'An agent chooses its own steps. That is worth paying for only when the steps cannot be known beforehand.',
    bench: [WAY_ITEM],
    does: 'runs one of each',
  });

// ---- Challenge: round in circles ----

const REPAIR_IDS = a.REPAIRS.map((r) => r.id as string);
export const circling: StepDef['create'] = (context) =>
  choices<{ line: number; repair: string }>(context, {
    theme: THEME,
    start: () => ({ line: -1, repair: '' }),
    restore: (s, f) => ({ line: whole(s.line, 0, a.TRACE.length - 1, f.line), repair: oneOf(REPAIR_IDS, s.repair, f.repair) }),
    paint(ctx, _time, s, { result }) {
      label(ctx, 'THE RECORD OF ONE JOB. PRESS THE LINE THAT KEEPS IT GOING ROUND.', 8, 7);
      a.TRACE.forEach((t, i) => {
        const y = 15 + i * 11;
        const on = s.line === i;
        rect(ctx, on ? light : mid, 8, y, 304, 10);
        if (on) rect(ctx, AMBER, 8, y, 3, 10);
        label(ctx, `${i + 1}`, 14, y + 3, 'left', on ? mid : metal);
        label(ctx, t.who, 24, y + 3, 'left', on ? mid : metal);
        label(ctx, t.words, 56, y + 3, 'left', on ? dark : light);
      });
      label(ctx, 'AND CHANGE ONE THING', 8, 108);
      a.REPAIRS.forEach((r, i) => tile(ctx, 8, 116 + i * 13, 304, 12, r.words, s.repair === r.id));
      if (result) label(ctx, a.REPAIRS.find((r) => r.id === s.repair)?.after ?? '', 8, 171, 'left', AMBER);
    },
    spots: (s, set) => [
      ...a.TRACE.map((t, i) => spot(`line${i}`, `Line ${i + 1}, ${t.who.toLowerCase()}: ${t.words.toLowerCase()}`, 8, 15 + i * 11, 304, 10, () => set({ line: i }), s.line === i)),
      ...a.REPAIRS.map((r, i) => spot(`repair-${r.id}`, r.words.toLowerCase(), 8, 116 + i * 13, 304, 12, () => set({ repair: r.id }), s.repair === r.id)),
    ],
    status: (s) => `Line: ${s.line < 0 ? 'none' : s.line + 1}. Change: ${a.REPAIRS.find((r) => r.id === s.repair)?.words.toLowerCase() ?? 'none'}.`,
    score: (s) => (s.line === a.CULPRIT || s.line === 5 ? 0.5 : 0) + (s.repair === 'say' ? 0.5 : 0),
    async test(s, show) {
      show(true);
      await pause(500);
      if (!s.repair) return fail('Nothing was changed, so it went round again.');
      if (s.repair !== 'say') return fail({ more: 'Fifty steps, and the same circle, only longer and dearer.', plead: 'It gave up sooner. Mr. Penn still has no booking.', hide: 'No more errors, and no booking either. Now nobody knows.' }[s.repair as 'more']);
      if (s.line !== a.CULPRIT && s.line !== 5) return fail('That change works. Now show which line caused the trouble: what did Relay learn from each reply?');
      return win;
    },
    answer: [{ line: a.CULPRIT }, { repair: 'say' }],
    about: 'Relay reads each reply and decides what to do next. A reply that says nothing teaches it nothing.',
    bench: [],
    does: 'tries again',
  });
