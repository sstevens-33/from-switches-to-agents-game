// The two challenges: spot the machine that memorized, and set how much chance to allow for two jobs.
import { audio } from '../../engine/audio';
import { wait } from '../../engine/dom';
import { box, rect, text } from '../../engine/pixel';
import type { StepDef } from '../../engine/types';
import * as l from '../../sim/letters';
import { READY_NET } from '../../sim/readyNet';
import { desk } from '../ch3/desk';
import { fail, oneOf, pause, saved, win } from '../ch4/common';
import { MODEL_ITEM, dark, keysFor, label, light, mark, metal, mid, note, notifier, panelOf, small, sound, spot, theme, tile } from './common';
import { HONEY, TEAL } from './shop';

// ---- Learned, or memorized? ----

const GUESSES = ['?', 'learned', 'memorized', 'started'] as const;
type Guess = (typeof GUESSES)[number];
const SAYS: Record<Guess, string> = { '?': '? PRESS', learned: 'LEARNED', memorized: 'MEMORIZED', started: 'BARELY BEGAN' };
const TRUTH: readonly Guess[] = ['learned', 'memorized', 'started'];
const TRIES = 4;
const EACH = 5;

export const memorizing: StepDef['create'] = (context) => {
  const notify = notifier(context);
  const guesses: Guess[] = ['?', '?', '?'];
  let nets: l.Net[] = [];
  let trained = 0;
  let trials: { kind: 'old' | 'new'; doubts: number[] }[] = [];
  const status = note();
  // The pile all three have seen, and one none of them has.
  const old = l.written(l.OLD).slice(0, 25);
  const fresh = l.written(l.NEW);
  const total = l.LEARNERS.reduce((n, x) => n + x.lessons, 0);
  let failed = false;

  const view = desk(theme, {}, (ctx) => {
    label(ctx, 'THREE MACHINES. ONE LEARNED, ONE MEMORIZED, ONE BARELY BEGAN.', 8, 6);
    if (nets.length < 3) {
      label(ctx, 'TRAINING ALL THREE, FOR REAL...', 160, 74, 'center', light);
      rect(ctx, mid, 60, 86, 200, 8);
      rect(ctx, HONEY, 60, 86, Math.round((trained / total) * 200), 8);
      return;
    }
    tile(ctx, 8, 14, 98, 20, 'TEST ON 5 OLD MESSAGES', false, 'ALL THREE SAW THESE');
    tile(ctx, 110, 14, 98, 20, 'TEST ON 5 NEW MESSAGES', false, 'NONE SAW THESE');
    label(ctx, `TESTS LEFT: ${TRIES - trials.length}`, 312, 21, 'right', HONEY);
    l.LEARNERS.forEach((m, i) => {
      const x = 80 + i * 78;
      text(ctx, light, m.name, x + 37, 42, { align: 'center' });
    });
    label(ctx, 'TORN BETWEEN', 8, 40);
    label(ctx, 'HOW MANY LETTERS', 8, 47);
    trials.forEach((t, r) => {
      const y = 55 + r * 17;
      label(ctx, t.kind === 'old' ? 'OLD MESSAGES' : 'NEW MESSAGES', 8, y + 5, 'left', light);
      t.doubts.forEach((d, i) => {
        const x = 80 + i * 78;
        rect(ctx, mid, x, y, 74, 14);
        rect(ctx, d < 3 ? TEAL : '#8d86ad', x, y, Math.min(74, Math.round((d / 14) * 74)), 14);
        text(ctx, light, d < 99 ? d.toFixed(1) : 'OVER 99', x + 70, y + 4, { align: 'right' });
      });
    });
    label(ctx, 'YOUR VERDICT', 8, 140);
    l.LEARNERS.forEach((_, i) => {
      tile(ctx, 80 + i * 78, 134, 74, 18, SAYS[guesses[i]!], guesses[i] !== '?');
      if (failed) mark(ctx, 112 + i * 78, 156, guesses[i] === TRUTH[i]);
    });
    label(ctx, 'SHORT BARS ARE GOOD. PRESS A VERDICT TO CHANGE IT.', 8, 170);
  });

  const test = (kind: 'old' | 'new') => {
    if (trials.length >= TRIES) return void (status.textContent = 'No tests left. Decide, or press Clear to start again.');
    const from = trials.filter((t) => t.kind === kind).length * EACH;
    const some = (kind === 'old' ? old : fresh).slice(from, from + EACH);
    trials = [...trials, { kind, doubts: nets.map((n) => l.doubt(n, some)) }];
    audio.play('print');
    status.textContent = `${kind === 'old' ? 'Old' : 'New'} messages. ${trials.at(-1)!.doubts.map((d, i) => `${l.LEARNERS[i]!.name}: ${d.toFixed(1)}`).join(', ')}.`;
    notify();
  };
  const spots = () =>
    view.hot(
      nets.length < 3
        ? []
        : [
            spot('old', 'Test all three on five old messages', 8, 14, 98, 20, () => test('old')),
            spot('new', 'Test all three on five new messages', 110, 14, 98, 20, () => test('new')),
            ...l.LEARNERS.map((m, i) =>
              spot(`v${i}`, `Verdict on ${m.name}: ${SAYS[guesses[i]!].toLowerCase()}`, 80 + i * 78, 134, 74, 18, () => {
                guesses[i] = GUESSES[(GUESSES.indexOf(guesses[i]!) % 3) + 1]!;
                failed = false;
                sound.pick();
                spots();
                notify();
              }),
            ),
          ],
    );
  status.textContent = 'Training. This takes a few seconds.';

  const ready = (async () => {
    await wait(30);
    const made: l.Net[] = [];
    for (const m of l.LEARNERS) {
      const roll = l.dice(9);
      const net = new l.Net(roll);
      const data = l.lessons(l.written(l.OLD).slice(0, m.tickets));
      for (let i = 0; i < m.lessons; i++) {
        net.lesson(data, roll, m.step);
        trained++;
        if (i % 25 === 0) {
          await wait(0);
          if (!view.el.isConnected && trained > 100) return;
        }
      }
      made.push(net);
    }
    nets = made;
    status.textContent = 'Trained. You have four tests.';
    spots();
  })();

  return {
    el: view.el,
    panel: panelOf(small('A tests the same way as B and C. You cannot see how they were trained, only how they do.'), status),
    score: () => guesses.filter((g, i) => g === TRUTH[i]).length / 3,
    async test() {
      await ready;
      const kinds = new Set(trials.map((t) => t.kind));
      if (!trials.length) return fail('You have not tested any of them yet.');
      if (!kinds.has('new')) return fail('You only used messages they had already seen. Knowing those proves nothing about new ones.');
      if (!kinds.has('old')) return fail('You only used new messages. Without the old ones, you cannot tell forgetting from never having learned.');
      if (guesses.includes('?')) return fail('Give all three a verdict.');
      const bad = guesses.findIndex((g, i) => g !== TRUTH[i]);
      if (bad < 0) return win;
      failed = true;
      return fail(`Not so for ${l.LEARNERS[bad]!.name}. Compare its bar on old messages with its bar on new ones.`);
    },
    async solve() {
      await ready;
      trials = [];
      test('old');
      await pause(700);
      test('new');
      await pause(700);
      TRUTH.forEach((g, i) => (guesses[i] = g));
      spots();
    },
    clear: () => {
      trials = [];
      guesses.fill('?');
      failed = false;
      spots();
      notify();
    },
    bench: [MODEL_ITEM],
    keys: keysFor('give the verdict'),
  };
};

// ---- How much chance ----

export const heating: StepDef['create'] = (context) => {
  const notify = notifier(context);
  const stored = saved(context.saved);
  const net = l.unpack(READY_NET)!;
  const heats: [number, number] = [oneOf(l.HEATS, stored.code, 1.2), oneOf(l.HEATS, stored.ideas, 0)];
  let lists: [string[], string[]] = [[], []];
  const status = note();
  const JOBS = [
    { name: 'THE LABEL PRINTER', job: "FINISH 'TWO LEMON P...'" },
    { name: 'THE SHOP WINDOW', job: 'THINK UP NEW MESSAGES' },
  ] as const;
  const figures = () => {
    const [codes, ideas] = lists;
    return {
      right: codes.filter((c) => c === l.CODE.right).length,
      different: new Set(ideas).size,
      readable: ideas.filter(l.readable).length,
    };
  };

  const view = desk(theme, {}, (ctx) => {
    label(ctx, 'ONE MODEL, TWO JOBS. HOW MUCH CHANCE MAY EACH TAKE?', 8, 6);
    const f = figures();
    JOBS.forEach((j, i) => {
      const y = 14 + i * 81;
      box(ctx, metal, dark, 8, y, 304, 77);
      label(ctx, j.name, 14, y + 6, 'left', HONEY);
      label(ctx, j.job, 14, y + 14, 'left', light);
      tile(ctx, 14, y + 24, 14, 16, '-');
      box(ctx, metal, mid, 30, y + 24, 44, 16);
      text(ctx, light, heats[i]!.toFixed(1), 52, y + 29, { align: 'center' });
      tile(ctx, 76, y + 24, 14, 16, '+');
      label(ctx, 'CHANCE ALLOWED', 52, y + 44, 'center');
      const list = lists[i]!;
      if (!list.length) return;
      list.slice(0, 7).forEach((w, k) => {
        const good = i ? l.readable(w) : w === l.CODE.right;
        const words = i ? w || '(NOTHING)' : `TWO ${w.split('TWO ')[1] ?? ''}`;
        mark(ctx, 108, y + 5 + k * 10, good);
        label(ctx, words, 121, y + 7 + k * 10, 'left', light);
      });
      if (!i) label(ctx, `RIGHT: ${f.right} OF ${l.DRAWS}`, 14, y + 60, 'left', light);
      else {
        label(ctx, `READABLE: ${f.readable} OF ${l.DRAWS}`, 14, y + 56, 'left', light);
        label(ctx, `DIFFERENT: ${f.different}`, 14, y + 65, 'left', light);
      }
    });
  });

  const changed = () => {
    status.textContent = `Printer ${heats[0].toFixed(1)}, window ${heats[1].toFixed(1)}.`;
    notify();
  };
  const turn = (i: 0 | 1, by: number) => {
    const next = l.HEATS[l.HEATS.indexOf(heats[i] as (typeof l.HEATS)[number]) + by];
    if (next === undefined) return;
    heats[i] = next;
    lists[i] = [];
    sound.pick();
    changed();
  };
  view.hot(
    ([0, 1] as const).flatMap((i) => [
      spot(`less${i}`, `Less chance for ${JOBS[i].name.toLowerCase()}`, 14, 38 + i * 81, 14, 16, () => turn(i, -1)),
      spot(`more${i}`, `More chance for ${JOBS[i].name.toLowerCase()}`, 76, 38 + i * 81, 14, 16, () => turn(i, 1)),
    ]),
  );
  changed();

  return {
    el: view.el,
    panel: panelOf(small(`Each job runs ${l.DRAWS} times; you see the first seven. Labels must all be right. Window messages must be mostly readable (${l.WANT_READABLE}) and mostly different (${l.WANT_DIFFERENT}).`), status),
    score: () => (heats[0] <= 0.3 ? 0.5 : 0) + (heats[1] > 0.3 && heats[1] < 1.3 ? 0.5 : 0),
    async test() {
      const roll = l.dice(Math.floor(Math.random() * 2 ** 31));
      lists = [l.finishCode(net, heats[0], roll), []];
      sound.print();
      await pause(500);
      lists = [lists[0], l.invent(net, heats[1], roll)];
      sound.print();
      await pause(500);
      const f = figures();
      status.textContent = `Labels right: ${f.right}. Messages readable: ${f.readable}, different: ${f.different}.`;
      if (f.right < l.DRAWS) return fail(`${l.DRAWS - f.right} label(s) came out wrong. This job has one right answer, so why roll dice for it?`);
      if (f.different < l.WANT_DIFFERENT) return fail(`Only ${f.different} different message(s) in ${l.DRAWS}. The window needs more surprise.`);
      if (f.readable < l.WANT_READABLE) return fail(`Only ${f.readable} of ${l.DRAWS} can be read. That is too much chance.`);
      return win;
    },
    async solve() {
      heats[0] = 0;
      heats[1] = 0.9;
      lists = [[], []];
      changed();
      await pause(500);
    },
    clear: () => {
      heats[0] = 1.2;
      heats[1] = 0;
      lists = [[], []];
      changed();
    },
    bench: [MODEL_ITEM],
    keys: keysFor('run both jobs'),
    save: () => ({ code: heats[0], ideas: heats[1] }),
  };
};
