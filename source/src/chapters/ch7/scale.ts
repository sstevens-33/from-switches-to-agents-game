// Size and sight: one fast worker against many slow ones, which words a word looks at, and what fits
// in the window.
import { audio } from '../../engine/audio';
import { box, line, rect, text } from '../../engine/pixel';
import type { StepDef } from '../../engine/types';
import * as m from '../../sim/mind';
import { desk } from '../ch3/desk';
import { fail, oneOf, pause, saved, win } from '../ch4/common';
import { item, dark, keysFor, label, light, mark, metal, mid, note, notifier, panelOf, small, sound, spot, theme, tile } from './common';
import { HONEY, ROSE, SKY, TEAL } from './shop';

// ---- Many hands ----

const WORKER_ITEM = item('Worker', 'A small unit that does one sum at a time: your adder and a multiplier.', (ctx) => {
  for (let i = 0; i < 8; i++) box(ctx, metal, i % 3 ? mid : HONEY, 8 + (i % 4) * 12, 6 + Math.floor(i / 4) * 13, 10, 10);
});
const PART_NAME = ['LAYER 1: 64 SUMS', 'LAYER 2: 32 SUMS', 'ADD UP THE ERROR'] as const;

export const sharing: StepDef['create'] = (context) => {
  const notify = notifier(context);
  const stored = saved(context.saved);
  let works: m.Works = { clock: oneOf(m.CLOCKS, stored.clock, 1), workers: oneOf(m.WORKERS, stored.workers, 1), split: oneOf(['layer', 'sums'] as const, stored.split, 'layer') };
  /** How far the run has got, in ticks, or -1. */
  let at = -1;
  const status = note();
  const own = context.store.data.parts.copies === 'own';

  const view = desk(theme, {}, (ctx, time) => {
    const heat = m.heatOf(works);
    const parts = m.partsOf(works);
    const total = m.timeOf(works);
    label(ctx, 'ONE LESSON FOR A BIG MODEL. FINISH IT WITHOUT MELTING THE CHIP.', 8, 6);
    // Controls.
    for (const [x, name, value] of [[8, 'CLOCK SPEED', `${works.clock} GHZ`], [104, 'WORKERS', String(works.workers)]] as const) {
      label(ctx, name, x + 43, 15, 'center');
      tile(ctx, x, 23, 16, 18, '-');
      box(ctx, metal, dark, x + 18, 23, 50, 18);
      text(ctx, light, value, x + 43, 29, { align: 'center' });
      tile(ctx, x + 70, 23, 16, 18, '+');
    }
    label(ctx, 'HOW TO SHARE', 256, 15, 'center');
    tile(ctx, 200, 23, 112, 18, works.split === 'layer' ? 'A LAYER TO EACH' : 'THE SUMS OF A LAYER', works.split === 'sums', works.split === 'layer' ? '' : 'SPREAD OVER ALL');
    // Which part is running, and who is busy.
    let part = -1;
    let left = at;
    if (at >= 0) for (part = 0; part < 2 && left >= parts[part]!; part++) left -= parts[part]!;
    const running = at >= 0 && at < total;
    const helpful = part === 2 ? 1 : works.split === 'sums' ? Math.min(works.workers, m.LAYER_SUMS[part as 0 | 1] ?? 1) : 1;
    label(ctx, `THE CHIP: ${works.workers} WORKER${works.workers > 1 ? 'S' : ''}`, 8, 48);
    box(ctx, heat > m.HEAT_LIMIT ? ROSE : metal, dark, 8, 56, 196, 60);
    const across = 16;
    for (let i = 0; i < works.workers; i++) {
      const x = 11 + (i % across) * 12;
      const y = 60 + Math.floor(i / across) * 13;
      const mine = works.split === 'layer' && works.workers > 1 && part < 2 ? i === part : i < helpful;
      const busy = running && mine;
      rect(ctx, busy ? HONEY : mid, x, y, 10, 10);
      if (busy) text(ctx, dark, '+', x + 3 + (Math.floor(time / 120 + i) % 2), y + 3, { small: true });
      else rect(ctx, metal, x + 4, y + 5, 2, 1);
    }
    // Heat, as a thermometer.
    label(ctx, 'HEAT', 214, 48);
    text(ctx, heat > m.HEAT_LIMIT ? HONEY : light, String(heat), 312, 47, { align: 'right' });
    rect(ctx, mid, 214, 58, 98, 10);
    rect(ctx, heat > m.HEAT_LIMIT ? ROSE : TEAL, 214, 58, Math.min(98, Math.round((heat / 140) * 98)), 10);
    const limit = 214 + Math.round((m.HEAT_LIMIT / 140) * 98);
    rect(ctx, light, limit, 55, 1, 16);
    label(ctx, `LIMIT ${m.HEAT_LIMIT}`, limit, 73, 'center');
    label(ctx, 'HEAT = WORKERS ×', 214, 88);
    label(ctx, `CLOCK × CLOCK × CLOCK`, 214, 95);
    label(ctx, own ? 'LIKE YOUR SHELF OF PCS:' : 'LIKE THE PCS OF 2004:', 214, 107);
    label(ctx, 'MANY CHEAP HANDS', 214, 114);
    // The three parts along a time line.
    label(ctx, `TIME FOR ONE LESSON. GOAL: ${m.TIME_LIMIT} TICKS`, 8, 124);
    const scale = 296 / Math.max(20, total);
    let x = 8;
    parts.forEach((t, i) => {
      const w = Math.max(2, Math.round(t * scale));
      rect(ctx, [SKY, TEAL, ROSE][i]!, x, 133, w - 1, 14);
      if (at >= 0) rect(ctx, HONEY, x, 145, Math.max(0, Math.min(w - 1, Math.round((at - parts.slice(0, i).reduce((a, b) => a + b, 0)) * scale))), 2);
      x += w;
    });
    rect(ctx, light, 8 + m.TIME_LIMIT * scale, 130, 1, 20);
    text(ctx, total <= m.TIME_LIMIT ? HONEY : light, `${total % 1 ? total.toFixed(1) : total} TICKS`, 312, 122, { align: 'right' });
    PART_NAME.forEach((n, i) => {
      rect(ctx, [SKY, TEAL, ROSE][i]!, 8 + i * 104, 156, 6, 6);
      label(ctx, n, 17 + i * 104, 156, 'left', light);
    });
    label(ctx, 'LAYER 2 NEEDS ALL OF LAYER 1 FIRST. ONLY ONE CAN DO THE LAST PART.', 8, 169);
  });

  const changed = () => {
    at = -1;
    status.textContent = `Heat ${m.heatOf(works)} of ${m.HEAT_LIMIT}. ${m.timeOf(works).toFixed(1).replace('.0', '')} ticks.`;
    notify();
  };
  const step = <T extends number>(list: readonly T[], now: T, by: number) => list[Math.max(0, Math.min(list.length - 1, list.indexOf(now) + by))]!;
  const set = (next: Partial<m.Works>) => {
    works = { ...works, ...next };
    sound.pick();
    changed();
  };
  type Clock = (typeof m.CLOCKS)[number];
  type Count = (typeof m.WORKERS)[number];
  view.hot([
    spot('slower', 'Slow the clock', 8, 23, 16, 18, () => set({ clock: step(m.CLOCKS, works.clock as Clock, -1) })),
    spot('faster', 'Speed up the clock', 78, 23, 16, 18, () => set({ clock: step(m.CLOCKS, works.clock as Clock, 1) })),
    spot('fewer', 'Halve the workers', 104, 23, 16, 18, () => set({ workers: step(m.WORKERS, works.workers as Count, -1) })),
    spot('more', 'Double the workers', 174, 23, 16, 18, () => set({ workers: step(m.WORKERS, works.workers as Count, 1) })),
    spot('split', 'Change how the work is shared', 200, 23, 112, 18, () => set({ split: works.split === 'layer' ? 'sums' : 'layer' })),
  ]);
  changed();

  return {
    el: view.el,
    panel: panelOf(small('Every neuron in a layer does its own sum, and none needs its neighbour’s answer. A faster clock also needs more voltage, so heat climbs steeply.'), status),
    score: () => (m.heatOf(works) <= m.HEAT_LIMIT ? 0.2 : 0) + Math.min(1, m.TIME_LIMIT / m.timeOf(works)) * 0.8,
    async test() {
      const heat = m.heatOf(works);
      const total = m.timeOf(works);
      if (heat > m.HEAT_LIMIT) {
        at = 0;
        audio.play('buzz');
        await pause(700);
        at = -1;
        return fail(`Heat ${heat}. The chip shuts itself down to stay alive. ${works.clock > 2 ? 'A fast clock costs far more heat than it saves in time.' : 'Too many workers at this speed.'}`);
      }
      for (let i = 0; i <= 24; i++) {
        at = (total * i) / 24;
        if (i % 4 === 0) sound.tick();
        await pause(70);
      }
      if (total <= m.TIME_LIMIT) return win;
      if (works.split === 'layer' && works.workers > 1) return fail(`${total} ticks. One worker took a whole layer, the next had to wait for it, and nobody could help.`);
      return fail(`${total.toFixed(1).replace('.0', '')} ticks, and it must take ${m.TIME_LIMIT}. The chip is still cool, so there is room for more.`);
    },
    async solve() {
      works = { clock: 1, workers: 1, split: 'sums' };
      changed();
      while (works.workers < 32) {
        set({ workers: works.workers * 2 });
        await pause(260);
      }
    },
    clear: () => {
      works = { clock: 1, workers: 1, split: 'layer' };
      changed();
    },
    bench: [WORKER_ITEM],
    keys: keysFor('run a lesson'),
    save: () => ({ ...works }),
  };
};

// ---- Which words matter ----

const LOOK_ITEM = item('A look', 'A link from one word to another it needs. Here you choose them; a real model learns them.', (ctx) => {
  box(ctx, light, mid, 4, 20, 20, 11);
  box(ctx, light, mid, 38, 20, 18, 11);
  line(ctx, HONEY, 14, 19, 14, 8, 2);
  line(ctx, HONEY, 14, 8, 47, 8, 2);
  line(ctx, HONEY, 47, 8, 47, 19, 2);
});

export const attending: StepDef['create'] = (context) => {
  const notify = notifier(context);
  const stored = saved(context.saved).looks;
  const looks = new Set<number>(Array.isArray(stored) ? m.ATTEND_WORDS.map((_, i) => i).filter((i) => i !== m.IT_AT && stored.includes(i)).slice(0, m.LOOKS) : []);
  let tried = false;
  const status = note();
  // Where each word sits.
  let x = 9;
  const places = m.ATTEND_WORDS.map((w) => {
    const wide = (w === '?' ? 5 : w.length) * 6 + 4;
    const at = { x, w: wide };
    x += wide + 1;
    return at;
  });

  const view = desk(theme, {}, (ctx, time) => {
    label(ctx, "WHAT DOES 'IT' MEAN? CHOOSE THREE WORDS FOR IT TO LOOK AT.", 8, 6);
    const it = places[m.IT_AT]!;
    const from = it.x + it.w / 2;
    [...looks].forEach((i) => {
      const p = places[i]!;
      const to = p.x + p.w / 2;
      const top = 58 - Math.min(38, Math.round(Math.abs(to - from) / 6) + 6);
      line(ctx, HONEY, from, 62, from, top, 2);
      line(ctx, HONEY, Math.min(from, to), top, Math.max(from, to), top, 2);
      line(ctx, HONEY, to, top, to, 62, 2);
      const t = (time / 900 + i / 7) % 1;
      rect(ctx, light, to + (from - to) * t - 1, top - 1, 4, 4);
    });
    m.ATTEND_WORDS.forEach((w, i) => {
      const p = places[i]!;
      const chosen = looks.has(i);
      const self = i === m.IT_AT;
      // The last word changes from message to message.
      const word = w !== '?' ? w : Math.floor(time / 1200) % 2 ? 'SMALL' : 'BIG';
      rect(ctx, self ? HONEY : chosen ? light : mid, p.x, 63, p.w, 13);
      text(ctx, self || chosen ? dark : light, word, p.x + 2, 66);
      if (chosen) rect(ctx, HONEY, p.x, 74, p.w, 2);
    });
    label(ctx, `LOOKS LEFT: ${m.LOOKS - looks.size}`, 312, 81, 'right');
    m.MESSAGES.forEach((q, i) => {
      const left = 8 + i * 156;
      box(ctx, metal, dark, left, 92, 148, 80);
      label(ctx, `MESSAGE ${i + 1}: IT IS TOO ${q.clue}`, left + 6, 98, 'left', light);
      // The cake and the box, the size the message says.
      const cake = i === 0 ? 30 : 20;
      const crate = i === 0 ? 24 : 16;
      const floor = 152;
      rect(ctx, '#e9b27c', left + 20, floor - cake * 0.6, cake, cake * 0.6);
      rect(ctx, ROSE, left + 20, floor - cake * 0.6, cake, 4);
      rect(ctx, light, left + 20 + cake / 2, floor - cake * 0.6 - 4, 2, 4);
      box(ctx, '#c98a5a', dark, left + 92, floor - crate, crate + 8, crate);
      rect(ctx, metal, left + 6, floor, 136, 1);
      if (!tried) return;
      const read = m.reads(looks, q.clue);
      const spotAt = read === 'CAKE' ? left + 20 + cake / 2 : left + 96 + crate / 2;
      if (read !== 'NOTHING') {
        rect(ctx, HONEY, spotAt - 1, 108, 3, 12);
        rect(ctx, HONEY, spotAt - 3, 117, 7, 2);
      }
      label(ctx, read === 'NOTHING' ? 'IT MEANS... NO IDEA' : `RELAY READS: IT = THE ${read}`, left + 6, 160, 'left', light);
      mark(ctx, left + 134, 158, read === q.means);
    });
  });

  const spots = () =>
    view.hot(
      m.ATTEND_WORDS.flatMap((w, i) =>
        i === m.IT_AT
          ? []
          : [
              spot(`w${i}`, `Look at ${w === '?' ? 'the last word, big or small' : `${w.toLowerCase()}, word ${i + 1}`}`, places[i]!.x, 63, places[i]!.w, 13, () => {
                if (!looks.delete(i)) {
                  if (looks.size >= m.LOOKS) return void (status.textContent = 'Three looks are all it has. Take one back first.');
                  looks.add(i);
                }
                sound.pick();
                changed();
              }, looks.has(i)),
            ],
      ),
    );
  const changed = () => {
    tried = false;
    status.textContent = `“It” looks at: ${[...looks].map((i) => (m.ATTEND_WORDS[i] === '?' ? 'the last word' : m.ATTEND_WORDS[i])).join(', ') || 'nothing yet'}.`;
    spots();
    notify();
  };
  changed();

  return {
    el: view.el,
    panel: panelOf(small('Two messages, the same but for the last word. The same three looks must work for both.'), status),
    score: () => [m.CAKE_AT, m.BOX_AT, m.CLUE_AT].filter((i) => looks.has(i)).length / 3,
    async test() {
      tried = true;
      sound.print();
      await pause(700);
      const read = m.MESSAGES.map((q) => m.reads(looks, q.clue));
      const bad = m.MESSAGES.findIndex((q, i) => read[i] !== q.means);
      if (bad < 0) return win;
      if (read[bad] === 'NOTHING') return fail('Nothing it looks at could be too big or too small. What are the two things in the message?');
      if (looks.has(m.CLUE_AT)) return fail(`It can only see the ${read[bad]!.toLowerCase()}, so it means that every time. What else could it be?`);
      return fail(`It reads both messages the same way: it = the ${read[bad]!.toLowerCase()}. Which word makes them different?`);
    },
    async solve() {
      looks.clear();
      for (const i of [m.CAKE_AT, m.BOX_AT, m.CLUE_AT]) {
        looks.add(i);
        changed();
        await pause(420);
      }
    },
    clear: () => {
      looks.clear();
      changed();
    },
    bench: [LOOK_ITEM],
    keys: keysFor('read both'),
    save: () => ({ looks: [...looks] }),
  };
};

// ---- What fits in the window ----

const WINDOW_ITEM = item('The window', 'Everything the model can see while it answers, measured in pieces. What is not in it does not exist for the model.', (ctx) => {
  box(ctx, light, mid, 14, 4, 32, 28);
  for (let i = 0; i < 4; i++) rect(ctx, metal, 18, 9 + i * 5, 24 - i * 4, 2);
});
const SHEET_ITEM = item('Sheet', 'Something you can put in the window. The number is what it costs in pieces.', (ctx) => {
  box(ctx, metal, light, 18, 4, 24, 28);
  for (let i = 0; i < 3; i++) rect(ctx, mid, 22, 10 + i * 6, 16, 2);
});

export const filling: StepDef['create'] = (context) => {
  const notify = notifier(context);
  const stored = saved(context.saved).view;
  const inView = new Set<string>(Array.isArray(stored) ? m.SHEETS.map((s) => s.id).filter((id) => stored.includes(id)) : []);
  let said: ReturnType<typeof m.answers> | null = null;
  const status = note();
  const at = (i: number) => ({ x: 8 + (i % 2) * 84, y: 14 + Math.floor(i / 2) * 32 });

  const view = desk(theme, {}, (ctx) => {
    const used = m.filled(inView);
    const over = used > m.WINDOW;
    label(ctx, 'WHAT SHOULD RELAY SEE WHILE IT ANSWERS?', 8, 6);
    m.SHEETS.forEach((s, i) => {
      const { x, y } = at(i);
      const on = inView.has(s.id);
      rect(ctx, on ? light : mid, x, y, 81, 29);
      rect(ctx, on ? HONEY : metal, x, y + 27, 81, 2);
      label(ctx, s.name, x + 4, y + 3, 'left', on ? dark : light);
      s.words.forEach((w, k) => label(ctx, w, x + 4, y + 11 + k * 7, 'left', on ? mid : metal));
      label(ctx, String(s.pieces), x + 78, y + 3, 'right', on ? dark : HONEY);
    });
    // The window, filling from the top.
    label(ctx, `THE WINDOW: ${used} OF ${m.WINDOW} PIECES`, 180, 6, 'left', over ? HONEY : metal);
    box(ctx, over ? ROSE : light, dark, 180, 14, 132, 93);
    const tall = (pieces: number) => Math.round((pieces / m.WINDOW) * 89);
    let y = 16;
    for (const s of [{ name: "MRS FINCH'S QUESTIONS", pieces: m.QUESTION_PIECES }, ...m.SHEETS.filter((q) => inView.has(q.id))]) {
      const h = Math.min(tall(s.pieces), 105 - y);
      if (h > 1) {
        rect(ctx, y === 16 ? TEAL : SKY, 182, y, 128, h - 1);
        if (h > 7) label(ctx, s.name, 186, y + Math.max(1, Math.floor((h - 6) / 2)), 'left', light);
      }
      y += Math.max(0, h);
    }
    if (over) {
      rect(ctx, ROSE, 182, 97, 128, 9);
      label(ctx, 'TOO MUCH: IT DOES NOT FIT', 246, 99, 'center', light);
    }
    const questions = [["1. 'SAME AGAIN, BUT NO NUTS,", "FOR SATURDAY.'"], ["2. 'WHAT DID I PAY IN MARCH?'", '']] as const;
    questions.forEach(([a, b], i) => {
      const left = 8 + i * 156;
      box(ctx, metal, dark, left, 112, 148, 62);
      label(ctx, a, left + 5, 117, 'left', HONEY);
      label(ctx, b, left + 16, 124, 'left', HONEY);
      const reply = said && (i ? said.missing : said.order);
      if (!reply) return;
      reply.words.forEach((w, k) => label(ctx, w, left + 5, 139 + k * 8, 'left', light));
      mark(ctx, left + 134, 161, reply.good);
      label(ctx, reply.good ? 'RIGHT' : 'SMOOTH, AND WRONG', left + 5, 163, 'left', metal);
    });
  });

  const spots = () =>
    view.hot(
      m.SHEETS.map((s, i) =>
        spot(s.id, `${s.name.toLowerCase()}, ${s.pieces} pieces: ${s.words.join(' ').toLowerCase()}`, at(i).x, at(i).y, 81, 29, () => {
          if (!inView.delete(s.id)) inView.add(s.id);
          sound.pick();
          changed();
        }, inView.has(s.id)),
      ),
    );
  const changed = () => {
    said = null;
    status.textContent = `${m.filled(inView)} of ${m.WINDOW} pieces used.`;
    spots();
    notify();
  };
  changed();

  return {
    el: view.el,
    panel: panelOf(small('Her questions are already in, and cost 14 pieces. The answers below are written by the game, to show what a window does.'), status),
    score: () => ['last', 'hours', 'honest'].filter((id) => inView.has(id)).length / 3 - (m.filled(inView) > m.WINDOW ? 0.3 : 0),
    async test() {
      const used = m.filled(inView);
      if (used > m.WINDOW) return fail(`${used} pieces, and the window holds ${m.WINDOW}. Whatever does not fit is simply not seen. Take something out.`);
      said = m.answers(inView);
      sound.print();
      await pause(900);
      if (said.order.good && said.missing.good) return win;
      if (!inView.has('last')) return fail(inView.has('honest') ? 'It says it cannot see her last order. True, and no help to Mrs. Finch. What is “the same” as?' : 'A smooth answer, and invented: it never saw her last order.');
      if (!inView.has('hours')) return fail('Right cakes, but it cannot see that Saturday closes at noon.');
      return fail('It never saw what she paid, so it made up a price and a date. Nothing in view told it to do otherwise.');
    },
    async solve() {
      inView.clear();
      for (const id of ['last', 'hours', 'honest']) {
        inView.add(id);
        changed();
        await pause(420);
      }
    },
    clear: () => {
      inView.clear();
      changed();
    },
    bench: [WINDOW_ITEM, SHEET_ITEM],
    keys: keysFor('ask Relay'),
    save: () => ({ view: [...inView] }),
  };
};
