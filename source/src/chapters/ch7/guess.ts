// Guessing: bets on the next letter, counting how far back helps, a network that really trains, and
// checking what it wrote against the order book.
import { audio } from '../../engine/audio';
import { el, reducedMotion, wait } from '../../engine/dom';
import { box, disc, line, rect, text } from '../../engine/pixel';
import type { StepDef } from '../../engine/types';
import * as l from '../../sim/letters';
import * as m from '../../sim/mind';
import { desk } from '../ch3/desk';
import { fail, oneOf, pause, saved, win } from '../ch4/common';
import { BOOK_ITEM, CHIP_ITEM, MODEL_ITEM, dark, keysFor, label, light, mark, metal, mid, myNet, note, notifier, panelOf, small, sound, spot, theme, tile } from './common';
import { HONEY, ROSE, TEAL } from './shop';

const seed = () => Math.floor(Math.random() * 2 ** 31);
/** One decimal, or a word when it has gone out of hand. */
const figure = (n: number) => (Number.isFinite(n) && n < 100 ? n.toFixed(1) : 'OVER 99');

// ---- Bets ----

const EMPTY = () => m.BETS.map((b) => [...b.letters, ''].map(() => 0));

export const betting: StepDef['create'] = (context) => {
  const notify = notifier(context);
  const stored = saved(context.saved).chips;
  let chips = EMPTY().map((row, b) => {
    const from = Array.isArray(stored) && Array.isArray(stored[b]) ? (stored[b] as unknown[]) : [];
    const kept = row.map((_, i) => (Number.isInteger(from[i]) && (from[i] as number) >= 0 ? (from[i] as number) : 0));
    return kept.reduce((a, n) => a + n, 0) <= m.CHIPS ? kept : row;
  });
  let tried = false;
  const status = note();
  const left = (b: number) => m.CHIPS - chips[b]!.reduce((a, n) => a + n, 0);
  const slotAt = (b: number, i: number) => ({ x: 9 + b * 104 + i * 24, y: 84 });

  const view = desk(theme, { bets: { x: 8, y: 83, w: 97, h: 78, name: 'CHIPS', tag: { x: 8, y: 162 } } }, (ctx) => {
    label(ctx, 'THE REST IS SMUDGED. WHICH LETTER COMES NEXT?', 8, 6);
    m.BETS.forEach((bet, b) => {
      const x = 8 + b * 104;
      rect(ctx, light, x, 15, 98, 15);
      rect(ctx, metal, x, 30, 98, 1);
      text(ctx, dark, bet.before, x + 4, 19);
      const end = x + 4 + bet.before.length * 6;
      rect(ctx, HONEY, end, 18, 7, 9);
      text(ctx, dark, '?', end + 1, 19);
      label(ctx, 'EARLIER MESSAGES SAID', x, 36);
      bet.earlier.forEach((w, i) => label(ctx, w, x + (i % 2) * 48, 44 + Math.floor(i / 2) * 7, 'left', light));
      label(ctx, tried ? 'LINE: WHAT CAME' : `CHIPS LEFT: ${left(b)}`, x, 75, 'left', left(b) && !tried ? HONEY : metal);
      const of = bet.tomorrow.reduce((a, n) => a + n, 0);
      [...bet.letters, 'ELSE'].forEach((letter, i) => {
        const at = slotAt(b, i);
        rect(ctx, mid, at.x, at.y, 22, 54);
        for (let c = 0; c < chips[b]![i]!; c++) disc(ctx, c % 2 ? '#ffe1a3' : HONEY, at.x + 10.5, at.y + 50 - c * 5, 8, 2);
        if (tried) {
          const h = Math.round((bet.tomorrow[i]! / of) * 50);
          rect(ctx, light, at.x, at.y + 52 - h, 22, 1);
          if (bet.tomorrow[i] && !chips[b]![i]) rect(ctx, ROSE, at.x, at.y + 52 - h, 22, h);
        }
        if (letter === 'ELSE') label(ctx, letter, at.x + 11, at.y + 58, 'center', light);
        else text(ctx, light, letter, at.x + 11, at.y + 57, { align: 'center' });
        tile(ctx, at.x, at.y + 67, 10, 10, '-');
        tile(ctx, at.x + 12, at.y + 67, 10, 10, '+');
      });
    });
    if (tried) {
      const all = m.allBets(chips);
      label(ctx, `TOMORROW'S POST: AS IF TORN BETWEEN ${figure(all)} LETTERS. GOAL: ${m.BET_PASS}`, 8, 170, 'left', all <= m.BET_PASS ? HONEY : light);
    } else label(ctx, 'ELSE: ANY OTHER LETTER AT ALL', 312, 170, 'right');
  });

  const changed = () => {
    tried = false;
    status.textContent = `Chips left: ${m.BETS.map((_, b) => left(b)).join(', ')}.`;
    notify();
  };
  const move = (b: number, i: number, by: number) => {
    if (by > 0 && !left(b)) return void (status.textContent = 'All ten chips are down. Take one back first.');
    if (by < 0 && !chips[b]![i]) return;
    chips = chips.map((row, r) => (r === b ? row.map((n, k) => (k === i ? n + by : n)) : row));
    by > 0 ? sound.pick() : sound.cut();
    changed();
  };
  view.hot(
    m.BETS.flatMap((bet, b) =>
      [...bet.letters, 'any other letter'].flatMap((letter, i) => {
        const at = slotAt(b, i);
        return [
          spot(`less${b}${i}`, `After ${bet.before}: take a chip off ${letter}`, at.x, at.y + 67, 10, 10, () => move(b, i, -1)),
          spot(`more${b}${i}`, `After ${bet.before}: put a chip on ${letter}`, at.x + 12, at.y + 67, 10, 10, () => move(b, i, 1)),
        ];
      }),
    ),
  );
  changed();

  return {
    el: view.el,
    panel: panelOf(small('Ten chips for each smudge. The more chips on the letter that comes, the better your score. No chips on it costs everything.'), status),
    score: () => (m.BETS.every((_, b) => !left(b)) ? 0.4 : 0) + (m.allBets(chips) <= m.BET_PASS ? 0.6 : Number.isFinite(m.allBets(chips)) ? 0.3 : 0),
    async test() {
      if (m.BETS.some((_, b) => left(b))) return fail('Some chips are still in your hand. Place all ten on each smudge.');
      tried = true;
      sound.print();
      await pause(700);
      const all = m.allBets(chips);
      status.textContent = `As if torn between ${figure(all)} letters.`;
      const broke = m.BETS.find((b, i) => !Number.isFinite(m.betDoubt(b, chips[i]!)));
      if (broke) {
        const i = m.BETS.indexOf(broke);
        const at = broke.tomorrow.findIndex((n, k) => n > 0 && !chips[i]![k]);
        return fail(at === broke.letters.length ? `After “${broke.before}” somebody slipped and wrote another letter. You had called that impossible.` : `After “${broke.before}” a ${broke.letters[at]} came. You had called that impossible.`);
      }
      if (all > m.BET_PASS) return fail(`As if torn between ${figure(all)} letters. Match your chips more closely to what earlier messages said.`);
      return win;
    },
    async solve() {
      chips = EMPTY();
      changed();
      for (const [b, row] of [[4, 3, 2, 1], [9, 0, 0, 1], [4, 5, 0, 1]].entries()) {
        chips = chips.map((r, i) => (i === b ? row : r));
        sound.pick();
        changed();
        await pause(500);
      }
    },
    clear: () => {
      chips = EMPTY();
      changed();
    },
    spotlight: view.spotlight,
    bench: [CHIP_ITEM],
    keys: keysFor('see tomorrow’s post'),
    save: () => ({ chips }),
  };
};

// ---- Counting ----

const MOST_BACK = 8;
const EXAMPLE = 'PLEASE SAVE THREE NUT CAKES FOR MAY';

export const counting: StepDef['create'] = (context) => {
  const notify = notifier(context);
  const old = l.written(l.OLD);
  const fresh = l.written(l.NEW);
  let back = oneOf([1, 2, 3, 4, 5, 6, 7, 8], saved(context.saved).back, 1);
  /** What each look back scored, once tried. */
  const tried = new Map<number, { doubt: number; rows: number; unseen: number; wrote: string }>();
  const status = note();
  const at = (n: number) => ({ x: 14 + (n - 1) * 24, w: 20 });

  const view = desk(theme, {}, (ctx) => {
    label(ctx, 'HOW MANY LETTERS BACK SHOULD IT LOOK? PRESS A COLUMN.', 8, 6);
    // The window on a message.
    const upTo = 22;
    [...EXAMPLE.slice(0, upTo)].forEach((c, i) => {
      const seen = i >= upTo - back;
      rect(ctx, seen ? light : mid, 8 + i * 9, 15, 8, 12);
      text(ctx, seen ? dark : metal, c, 9 + i * 9, 17);
    });
    rect(ctx, HONEY, 8 + upTo * 9, 15, 9, 12);
    text(ctx, dark, '?', 10 + upTo * 9, 17);
    label(ctx, 'IT SEES THE PALE LETTERS', 312, 19, 'right');
    // Columns: lower is better.
    const top = 40;
    const floor = 128;
    const high = (d: number) => Math.min(floor - top, Math.round((d / 10.5) * (floor - top)));
    for (let n = 1; n <= MOST_BACK; n++) {
      const { x, w } = at(n);
      const score = tried.get(n);
      rect(ctx, mid, x, top, w, floor - top);
      if (score) {
        const h = high(score.doubt);
        rect(ctx, n === back ? HONEY : metal, x, floor - h, w, h);
        label(ctx, figure(score.doubt), x + w / 2, floor - h - 8, 'center', light);
      } else label(ctx, '?', x + w / 2, floor - 10, 'center');
      tile(ctx, x, floor + 3, w, 12, String(n), n === back);
    }
    label(ctx, 'COLUMN: LETTERS IT IS TORN BETWEEN. SHORTER IS BETTER.', 14, 32);
    const now = tried.get(back);
    label(ctx, 'IT WROTE DOWN', 312, 44, 'right');
    text(ctx, light, now ? String(now.rows) : '-', 312, 52, { align: 'right' });
    label(ctx, 'BEGINNINGS', 312, 62, 'right');
    label(ctx, 'IN NEW POST, IT', 312, 78, 'right');
    label(ctx, 'HAD NEVER SEEN', 312, 85, 'right');
    text(ctx, now && now.unseen > 9 ? HONEY : light, now ? `${now.unseen} IN 100` : '-', 312, 93, { align: 'right' });
    label(ctx, 'LETTING IT WRITE A MESSAGE BY ITSELF:', 14, 150);
    if (now) text(ctx, light, now.wrote.slice(0, 49), 14, 160);
  });

  const spots = () =>
    view.hot(
      Array.from({ length: MOST_BACK }, (_, i) => i + 1).map((n) =>
        spot(`back${n}`, `Look back ${n} letter${n > 1 ? 's' : ''}${tried.has(n) ? `, torn between ${figure(tried.get(n)!.doubt)}` : ''}`, at(n).x, 40, at(n).w, 103, () => {
          back = n;
          sound.pick();
          changed();
        }, back === n),
      ),
    );
  const changed = () => {
    status.textContent = `Looking back ${back} letter(s).`;
    spots();
    notify();
  };
  changed();

  return {
    el: view.el,
    panel: panelOf(small('It has counted the 300 messages of the old post: after each beginning, which letter came next. Now it meets 80 new ones, slips of the pen and all.'), status),
    score: () => 1 - Math.min(1, Math.abs(back - l.BEST_BACK) / 4) * 0.8,
    async test() {
      const counts = new l.Counts(old, back);
      let unseen = 0;
      let all = 0;
      for (const f of fresh) for (let i = 0; i <= f.length; i++, all++) if (!counts.seen(f.slice(0, i))) unseen++;
      const doubt = l.doubt(counts, fresh);
      sound.print();
      tried.set(back, { doubt, rows: counts.rows, unseen: Math.round((unseen / all) * 100), wrote: l.write(counts, '', l.dice(seed()), 1, 49) });
      spots();
      await pause(500);
      const now = tried.get(back)!;
      status.textContent = `Torn between ${figure(doubt)} letters. Never seen: ${now.unseen} in 100.`;
      if (doubt <= l.COUNT_PASS) return win;
      if (back < l.BEST_BACK) return fail(`Torn between ${figure(doubt)} letters. ${back} letter${back > 1 ? 's' : ''} back tells it too little. A longer look might help.`);
      return fail(`Torn between ${figure(doubt)}. Of the beginnings in new post, ${now.unseen} in 100 were never seen, and there it has no idea.`);
    },
    async solve() {
      back = l.BEST_BACK;
      changed();
      await pause(500);
    },
    clear: () => {
      back = 1;
      tried.clear();
      changed();
    },
    bench: [],
    keys: keysFor('test the counts'),
    save: () => ({ back }),
  };
};

// ---- Training ----

/** How long one run takes to watch. The sums alone need about two seconds. */
const RUN_MS = 20_000;
const OWN_COPIES = 12;
const STEP_WORDS: Record<number, string> = { 0.01: 'TINY', 0.03: 'SMALL', 0.1: 'MEDIUM', 0.3: 'LARGE', 1: 'HUGE', 3: 'GIANT' };

export const training: StepDef['create'] = (context) => {
  const notify = notifier(context);
  const stored = saved(context.saved);
  let step: number = oneOf(l.STEPS, stored.step, 0.01);
  let mine = typeof stored.mine === 'string' ? l.tidy(stored.mine, 40) : '';
  let net: l.Net | null = null;
  /** Error after so many lessons. */
  let curve: { at: number; doubt: number }[] = [];
  let samples: { at: number; words: string }[] = [];
  let running = false;
  let beaten = false;
  const status = note();
  const fresh = l.written(l.NEW);
  const counted = l.doubt(new l.Counts(l.written(l.OLD), l.BEST_BACK), fresh);
  const own = context.store.data.parts.odds === 'own';
  const input = el('input', { type: 'text', value: mine, maxLength: 40, className: 'typed', attrs: { 'aria-label': 'A message of your own to add to the pile', autocomplete: 'off', spellcheck: 'false', placeholder: 'TOM WANTS PIZZA' } });
  input.oninput = () => {
    mine = l.tidy(input.value, 40);
    notify();
  };

  const LEFT = 26;
  const RIGHT = 214;
  const TOP = 18;
  const FLOOR = 104;
  // Equal steps down the chart are equal ratios, so 28 to 14 looks as big as 4 to 2.
  const yOf = (d: number) => TOP + ((Math.log(28) - Math.log(Math.max(1.5, Math.min(28, Number.isFinite(d) ? d : 28)))) / (Math.log(28) - Math.log(1.5))) * (FLOOR - TOP);
  const xOf = (at: number) => LEFT + (at / l.TRAINING) * (RIGHT - LEFT);

  const view = desk(theme, { dial: { x: 224, y: 22, w: 88, h: 34, name: 'STEP SIZE', tag: { x: 224, y: 60 } } }, (ctx, time) => {
    label(ctx, 'TORN BETWEEN HOW MANY LETTERS? LOWER IS BETTER.', 8, 6);
    rect(ctx, mid, LEFT, TOP, RIGHT - LEFT, FLOOR - TOP);
    for (const d of [28, 14, 7, 4, 2]) {
      const y = Math.round(yOf(d));
      rect(ctx, '#635c9c', LEFT, y, RIGHT - LEFT, 1);
      label(ctx, String(d), LEFT - 3, y - 2, 'right');
    }
    // The score to beat.
    const goal = Math.round(yOf(counted));
    for (let x = LEFT; x < RIGHT; x += 6) rect(ctx, light, x, goal, 4, 1);
    label(ctx, own ? 'YOUR COUNTING' : 'COUNTING', LEFT + 3, goal + 3, 'left', light);
    curve.forEach((c, i) => {
      const last = curve[i - 1] ?? c;
      line(ctx, HONEY, xOf(last.at), yOf(last.doubt), xOf(c.at), yOf(c.doubt), 2);
    });
    const now = curve.at(-1);
    label(ctx, `LESSONS: ${now?.at ?? 0} OF ${l.TRAINING}`, LEFT, FLOOR + 4);
    text(ctx, now && now.doubt < counted ? HONEY : light, now ? figure(now.doubt) : '-', RIGHT, FLOOR + 4, { align: 'right' });
    // The dial.
    label(ctx, 'STEP SIZE', 268, 14, 'center');
    box(ctx, metal, dark, 240, 22, 56, 20);
    label(ctx, STEP_WORDS[step]!, 268, 25, 'center', light);
    text(ctx, HONEY, String(step), 268, 32, { align: 'center' });
    tile(ctx, 224, 22, 14, 20, '-');
    tile(ctx, 298, 22, 14, 20, '+');
    l.STEPS.forEach((s, i) => rect(ctx, s <= step ? HONEY : mid, 240 + i * 10, 46, 6, 3 + i * 2));
    // The network, its lines shimmering as it learns.
    const shimmer = running ? Math.floor(time / 90) : 0;
    for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) if ((i * 3 + j + shimmer) % 4 === 0) line(ctx, running ? '#8d86ad' : mid, 232, 78 + i * 7, 266, 76 + j * 6);
    for (let j = 0; j < 6; j++) for (let k = 0; k < 4; k++) if ((j + k * 2 + shimmer) % 3 === 0) line(ctx, running ? '#8d86ad' : mid, 268, 76 + j * 6, 302, 80 + k * 8);
    for (let i = 0; i < 5; i++) disc(ctx, light, 231, 78 + i * 7, 2);
    for (let j = 0; j < 6; j++) disc(ctx, HONEY, 267, 76 + j * 6, 2);
    for (let k = 0; k < 4; k++) disc(ctx, TEAL, 303, 80 + k * 8, 2);
    // What it writes, newest at the bottom.
    label(ctx, 'WHAT IT WRITES WHEN LEFT TO ITSELF', 8, 120);
    samples.slice(-4).forEach((s, i, list) => {
      const newest = i === list.length - 1;
      label(ctx, String(s.at), 24, 131 + i * 12, 'right');
      text(ctx, newest ? light : metal, s.words.slice(0, 46), 30, 130 + i * 12);
    });
  });

  const spots = () =>
    view.hot([
      spot('less', `Smaller steps. Now ${STEP_WORDS[step]!.toLowerCase()}`, 224, 22, 14, 20, () => turn(-1)),
      spot('more', `Larger steps. Now ${STEP_WORDS[step]!.toLowerCase()}`, 298, 22, 14, 20, () => turn(1)),
    ]);
  const turn = (by: number) => {
    const next = l.STEPS[l.STEPS.indexOf(step as (typeof l.STEPS)[number]) + by];
    if (next === undefined) return void (status.textContent = by > 0 ? 'That is the largest step.' : 'That is the smallest step.');
    step = next;
    sound.pick();
    status.textContent = `Step size: ${STEP_WORDS[step]!.toLowerCase()}, ${step}.`;
    spots();
    notify();
  };
  spots();
  status.textContent = `Counting got as low as ${figure(counted)}. Beat it.`;

  return {
    el: view.el,
    panel: panelOf(small('Each lesson: guess 32 letters, see how wrong, move all 7,228 settings one step towards better. You may change the step while it runs.'), el('label', { className: 'stacked small' }, 'Add a message of your own, if you like:', input), status),
    score: () => Math.max(0, 1 - ((curve.at(-1)?.doubt ?? 28) - counted) / 25) * 0.9 + (beaten ? 0.1 : 0),
    async test() {
      const roll = l.dice(seed());
      const pupil = new l.Net(roll);
      const data = l.lessons([...l.written(l.OLD), ...(mine.length > 2 ? new Array<string>(OWN_COPIES).fill(mine) : [])]);
      net = null;
      beaten = false;
      running = true;
      input.disabled = true;
      const look = (at: number) => {
        curve = [...curve, { at, doubt: l.doubt(pupil, fresh) }];
      };
      const speak = (at: number) => (samples = [...samples, { at, words: l.write(pupil, '', roll, 0.6, 46) }]);
      curve = [];
      samples = [];
      look(0);
      speak(0);
      const began = performance.now();
      let done = 0;
      while (done < l.TRAINING) {
        // Evened out to a pace that can be watched. With reduced motion it runs flat out.
        const due = reducedMotion() ? done + 50 : Math.min(l.TRAINING, Math.ceil(((performance.now() - began) / RUN_MS) * l.TRAINING));
        for (let i = 0; done < Math.min(due, l.TRAINING) && i < 50; i++) {
          pupil.lesson(data, roll, step);
          done++;
          if (done % 50 === 0) look(done);
          if ([25, 100, 200, 400, 700, 1100, 1600, 2100, l.TRAINING].includes(done)) (speak(done), audio.play('tick'));
        }
        await wait(reducedMotion() ? 0 : 16);
        if (!view.el.isConnected) return { solved: false, message: '' };
      }
      running = false;
      input.disabled = false;
      const end = curve.at(-1)!.doubt;
      status.textContent = `Torn between ${figure(end)} letters. Counting: ${figure(counted)}.`;
      if (end < counted) {
        net = pupil;
        beaten = true;
        if (mine.length > 2) {
          const first = mine.split(' ')[0]!;
          samples = [...samples, { at: l.TRAINING, words: l.write(pupil, `${first} `, roll, 0.3, 46) }];
        }
        return win;
      }
      if (!Number.isFinite(end) || step >= 1) return fail(`Stuck at ${figure(end)}. The steps are so big that it keeps leaping over the answer.`);
      return fail(`${figure(end)}, and still falling. The steps are so small that the lessons ran out first.`);
    },
    async solve() {
      step = 0.3;
      spots();
      notify();
      await pause(400);
    },
    clear: () => {
      if (running) return;
      step = 0.01;
      curve = [];
      samples = [];
      spots();
      notify();
    },
    spotlight: view.spotlight,
    bench: [MODEL_ITEM],
    keys: keysFor('train'),
    save: () => ({ step, mine, ...(net ? { net: l.pack(net) } : {}) }),
  };
};

// ---- Is it true? ----

type Stamp = 'real' | 'made';
export const checking: StepDef['create'] = (context) => {
  const notify = notifier(context);
  const { net, own } = myNet(context);
  const stored = saved(context.saved);
  const kept = Array.isArray(stored.said) ? (stored.said as unknown[]).filter((s): s is string => typeof s === 'string' && l.understand(s) !== null) : [];
  const said = kept.length === 5 && kept.filter((m) => !l.isReal(m)).length >= l.MADE_UP ? kept : l.claims(net, l.dice(seed()));
  const from = Array.isArray(stored.stamps) ? (stored.stamps as unknown[]) : [];
  const stamps: (Stamp | null)[] = said.map((_, i) => (from[i] === 'real' || from[i] === 'made' ? from[i] : null) as Stamp | null);
  let looking = -1;
  let checked = false;
  const status = note();
  const indexed = context.store.data.parts.tables === 'own';

  const view = desk(theme, {}, (ctx) => {
    label(ctx, own ? 'YOUR MODEL WROTE THESE. PRESS ONE TO LOOK IT UP.' : 'THE MODEL WROTE THESE. PRESS ONE TO LOOK IT UP.', 8, 6);
    label(ctx, 'DID ANYBODY ASK FOR THIS?', 312, 6, 'right');
    said.forEach((words, i) => {
      const y = 14 + i * 16;
      rect(ctx, looking === i ? HONEY : metal, 8, y, 204, 14);
      rect(ctx, light, 8, y, 204, 12);
      label(ctx, words, 12, y + 4, 'left', dark);
      tile(ctx, 218, y, 42, 14, 'REAL', stamps[i] === 'real');
      tile(ctx, 263, y, 39, 14, 'MADE UP', stamps[i] === 'made');
      if (checked) mark(ctx, 305, y + 2, (stamps[i] === 'real') === l.isReal(words));
    });
    box(ctx, metal, dark, 8, 98, 304, 74);
    if (looking < 0) {
      label(ctx, 'THE ORDER BOOK IS CLOSED. PRESS A MESSAGE ABOVE.', 160, 132, 'center');
      return;
    }
    const lines = l.lookUp(said[looking]!);
    label(ctx, `THE ORDER BOOK, SAME CUSTOMER AND SAME KIND OF MESSAGE: ${lines.length}`, 14, 103);
    lines.slice(0, 8).forEach((w, i) => {
      label(ctx, '-', 14, 112 + i * 7);
      label(ctx, w, 22, 112 + i * 7, 'left', light);
    });
    label(ctx, indexed ? 'BY YOUR INDEX' : 'BY INDEX', 308, 103, 'right');
  });

  const spots = () =>
    view.hot(
      said.flatMap((words, i) => [
        spot(`look${i}`, `Look up: ${words}`, 8, 14 + i * 16, 204, 14, () => {
          looking = i;
          sound.tick();
          status.textContent = `The book has: ${l.lookUp(words).join('; ')}.`;
          spots();
        }, looking === i),
        ...(['real', 'made'] as const).map((s, k) =>
          spot(`${s}${i}`, `Stamp message ${i + 1} as ${s === 'real' ? 'real' : 'made up'}`, 218 + k * 45, 14 + i * 16, k ? 39 : 42, 14, () => {
            stamps[i] = s;
            checked = false;
            sound.print();
            spots();
            notify();
          }, stamps[i] === s),
        ),
      ]),
    );
  spots();
  status.textContent = 'Nothing looked up yet.';

  const right = () => said.filter((w, i) => stamps[i] !== null && (stamps[i] === 'real') === l.isReal(w)).length;
  return {
    el: view.el,
    panel: panelOf(small('It was only ever taught to guess the next letter. The order book knows what customers really asked for.'), status),
    score: () => right() / said.length,
    async test() {
      const bare = stamps.filter((s) => s === null).length;
      if (bare) return fail(`${bare} message(s) have no stamp yet. Look each one up in the order book.`);
      checked = true;
      sound.print();
      await pause(500);
      const bad = said.findIndex((w, i) => (stamps[i] === 'real') !== l.isReal(w));
      if (bad < 0) return win;
      return fail(stamps[bad] === 'real' ? `Message ${bad + 1} sounds right, but no line in the book says it.` : `Message ${bad + 1} is in the book, word for word.`);
    },
    async solve() {
      for (const [i, w] of said.entries()) {
        looking = i;
        spots();
        await pause(450);
        stamps[i] = l.isReal(w) ? 'real' : 'made';
        sound.print();
        spots();
        await pause(250);
      }
      notify();
    },
    clear: () => {
      stamps.fill(null);
      checked = false;
      spots();
      notify();
    },
    bench: [MODEL_ITEM, BOOK_ITEM],
    keys: keysFor('check the stamps'),
    save: () => ({ said, stamps }),
  };
};
