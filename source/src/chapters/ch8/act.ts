// Acting: the loop, the limit, one shared plug, and what a tool says about itself.
import { box, disc, line, rect, text } from '../../engine/pixel';
import type { StepDef } from '../../engine/types';
import * as a from '../../sim/agent';
import { choices, fail, listOf, oneOf, pause, plain, sound, spot, stepper, toggled, whole, win } from '../kit';
import { AMBER, BLUE, GREEN, RED, THEME, tools } from './shop';

const { dark, mid, metal, light } = THEME;
const { label, tile, mark, strip, sheet, item } = tools;

const MODEL_ITEM = item('The model', 'Your trained model, grown up. It reads what is in its window and writes what comes next. That is all it does.', (ctx) => {
  box(ctx, light, mid, 16, 6, 28, 20);
  for (const x of [25, 34]) rect(ctx, light, x, 12, 2, 5);
});
const TOOL_ITEM = item('Tool', 'An ordinary program the model may ask for by name, such as the diary. The program does the work, not the model.', (ctx) => {
  rect(ctx, metal, 26, 12, 6, 20);
  disc(ctx, metal, 29, 10, 7);
  rect(ctx, dark, 27, 2, 4, 8);
});
const WINDOW_ITEM = item('The window', 'What the model can see, as in 2020. What is not in it does not exist for the model.', (ctx) => {
  box(ctx, light, dark, 14, 5, 32, 26);
  for (let i = 0; i < 4; i++) rect(ctx, metal, 18, 10 + i * 5, 24 - i * 4, 2);
});

// ---- Close the loop ----

const OUT_NAME: Record<(typeof a.OUTPUTS)[number], string> = { request: 'WHEN IT ASKS FOR A TOOL, SEND THAT TO', result: "SEND THE TOOL'S ANSWER TO", answer: 'WHEN IT SAYS IT IS DONE, SEND THAT TO' };
const PLACE_NAME: Record<a.Place, string> = { customer: 'CUSTOMER', tools: 'TOOLS', window: 'WINDOW' };
const SPOT_AT: Record<a.Place | 'model', readonly [number, number]> = { model: [214, 14], tools: [276, 48], window: [214, 82], customer: [168, 48] };

export const looping: StepDef['create'] = (context) =>
  choices<a.Wiring, a.Shift>(context, {
    theme: THEME,
    start: () => ({ request: 'customer', result: 'customer', answer: 'customer' }),
    restore: (s, f) => ({ request: oneOf(a.PLACES, s.request, f.request), result: oneOf(a.PLACES, s.result, f.result), answer: oneOf(a.PLACES, s.answer, f.answer) }),
    paint(ctx, time, w, { result, upTo }) {
      a.OUTPUTS.forEach((o, i) => {
        label(ctx, OUT_NAME[o], 8, 7 + i * 32);
        a.PLACES.forEach((p, k) => tile(ctx, 8 + k * 51, 14 + i * 32, 49, 17, PLACE_NAME[p], w[o] === p));
      });
      // The picture of it: who hands what to whom.
      const routes = [['model', w.request, AMBER], ['tools', w.result, GREEN], ['model', w.answer, BLUE]] as const;
      routes.forEach(([from, to, colour], i) => {
        if (from === to) return;
        const [x0, y0] = SPOT_AT[from];
        const [x1, y1] = SPOT_AT[to];
        const off = i * 3 - 3;
        line(ctx, colour, x0 + 18 + off, y0 + 9, x1 + 18 + off, y1 + 9);
        const t = (time / 1100 + i * 0.3) % 1;
        rect(ctx, light, x0 + 17 + off + (x1 - x0) * t, y0 + 8 + (y1 - y0) * t, 3, 3);
      });
      line(ctx, metal, 232, 50, 232, 88);
      label(ctx, 'READS', 235, 70);
      for (const [who, name] of [['model', 'MODEL'], ['tools', 'TOOLS'], ['window', 'WINDOW'], ['customer', 'CUSTOMER']] as const) {
        const [x, y] = SPOT_AT[who];
        box(ctx, light, who === 'model' ? BLUE : mid, x - (who === 'customer' ? 1 : 0), y, who === 'customer' ? 38 : 36, 18);
        label(ctx, name, x + 18, y + 7, 'center', light);
      }
      sheet(ctx, 8, 106, 304, 68);
      label(ctx, "THE JOB: 'BOOK MY RADIO IN FOR THE FIRST FREE DAY. MRS FINCH'", 13, 110, 'left', AMBER);
      if (!result) return label(ctx, 'RUN IT, AND WATCH WHAT HAPPENS HERE.', 13, 124);
      result.story.slice(0, upTo).forEach((b, i) => {
        label(ctx, b.who === 'model' ? 'MODEL' : b.who === 'tool' ? 'TOOL' : 'CUSTOMER', 13, 120 + i * 8, 'left', metal);
        label(ctx, b.words, 52, 120 + i * 8, 'left', light);
      });
      if (upTo >= result.story.length) {
        label(ctx, result.booked ? 'IN THE DIARY: THURSDAY, FINCH' : 'IN THE DIARY: NOTHING', 294, 164, 'right', light);
        mark(ctx, 299, 162, result.booked);
      }
    },
    spots: (w, set) =>
      a.OUTPUTS.flatMap((o, i) => a.PLACES.map((p, k) => spot(`${o}-${p}`, `${OUT_NAME[o].toLowerCase()} ${PLACE_NAME[p].toLowerCase()}`, 8 + k * 51, 14 + i * 32, 49, 17, () => set({ [o]: p }), w[o] === p))),
    status: (w) => `Asks go to the ${w.request}, tool answers to the ${w.result}, the last word to the ${w.answer}.`,
    score: (w) => (Number(w.request === 'tools') + Number(w.result === 'window') + Number(w.answer === 'customer')) / 3,
    async test(w, show) {
      const shift = a.runJob(w);
      for (let i = 1; i <= shift.story.length; i++) {
        show(shift, i);
        sound.tick();
        await pause(620);
      }
      show(shift);
      if (shift.verdict === 'done') return win;
      return fail(
        {
          talk: 'It asked for the diary, and only words came of it. Nobody opened a diary. Who can?',
          blind: 'The diary answered, and the model never saw it. So it made up a day.',
          leak: 'The diary’s answer went to Mrs. Finch. The model saw nothing, so it asks for ever.',
          unheard: 'Booked for Thursday, and nobody told Mrs. Finch.',
          refused: 'Booked for Thursday. Then it told the tools about it, not Mrs. Finch.',
        }[shift.verdict as 'talk'],
      );
    },
    answer: [{ request: 'tools' }, { result: 'window' }, { answer: 'customer' }],
    about: 'The model only writes text. Something has to carry each kind of text to the right place, again and again, until the job is done.',
    bench: [MODEL_ITEM, TOOL_ITEM, WINDOW_ITEM],
    does: 'runs the job',
  });

// ---- Know when to stop ----

interface Limit {
  limit: number;
  then: a.AtLimit;
}
const STEP_ITEM = item('Step', 'Once round the loop: think, use a tool, look at the answer. Each one costs time and money.', (ctx) => {
  for (let i = 0; i < 5; i++) rect(ctx, i < 3 ? AMBER : mid, 8 + i * 9, 14, 7, 8);
});

export const stopping: StepDef['create'] = (context) =>
  choices<Limit, ReturnType<typeof a.evening>>(context, {
    theme: THEME,
    start: () => ({ limit: a.MOST_STEPS, then: 'claim' }),
    restore: (s, f) => ({ limit: whole(s.limit, 1, a.MOST_STEPS, f.limit), then: oneOf(a.AT_LIMIT, s.then, f.then) }),
    paint(ctx, time, s, { result, upTo }) {
      label(ctx, 'MOST STEPS FOR ONE JOB', 8, 7);
      tile(ctx, 8, 15, 16, 18, '-');
      sheet(ctx, 27, 15, 44, 18);
      text(ctx, light, String(s.limit), 49, 21, { align: 'center' });
      tile(ctx, 74, 15, 16, 18, '+');
      label(ctx, 'WHEN IT RUNS OUT OF STEPS', 122, 7);
      tile(ctx, 122, 15, 92, 18, "SAY 'ALL DONE'", s.then === 'claim');
      tile(ctx, 218, 15, 94, 18, 'HAND IT TO NOOR', s.then === 'hand', 'AND SAY WHY');
      label(ctx, "TONIGHT'S FIVE JOBS", 8, 44);
      a.JOBS.forEach((job, i) => {
        const y = 53 + i * 18;
        label(ctx, job.name, 8, y + 4, 'left', light);
        for (let k = 0; k < a.MOST_STEPS; k++) {
          const used = result && k < Math.min(result.used[i]!, upTo);
          rect(ctx, used ? AMBER : k < s.limit ? mid : dark, 116 + k * 8, y, 6, 12);
          if (used) rect(ctx, dark, 118 + k * 8, y + 5, 2, 2);
          else if (k >= s.limit) rect(ctx, mid, 118 + k * 8, y + 5, 2, 1);
        }
        if (!result || upTo < result.used[i]!) return;
        const finished = job.needs <= s.limit;
        const fine = finished || (s.then === 'hand' && job.needs === Infinity);
        label(ctx, finished ? 'DONE' : s.then === 'hand' ? 'NOOR' : "'DONE'", 299, y + 4, 'right', light);
        mark(ctx, 303, y + 2, fine);
      });
      rect(ctx, light, 116 + s.limit * 8 - 2, 50, 1, 88);
      const total = result ? result.used.reduce((n, u) => n + Math.min(u, upTo), 0) : 0;
      label(ctx, `STEPS PAID FOR TONIGHT: ${result ? total : '-'}   LIMIT ${a.STEP_BUDGET}`, 8, 149, 'left', light);
      tools.meter(ctx, 8, 160, 304, total, a.STEP_BUDGET, 40, total > a.STEP_BUDGET);
    },
    spots: (s, set) => [
      ...stepper('limit', 'steps for one job', 8, 15, 66, () => set({ limit: Math.max(1, s.limit - 1) }), () => set({ limit: Math.min(a.MOST_STEPS, s.limit + 1) })),
      spot('claim', 'At the limit, say all done', 122, 15, 92, 18, () => set({ then: 'claim' }), s.then === 'claim'),
      spot('hand', 'At the limit, hand the job to Noor and say why', 218, 15, 94, 18, () => set({ then: 'hand' }), s.then === 'hand'),
    ],
    status: (s) => `At most ${s.limit} steps. Then: ${s.then === 'hand' ? 'hand it to Noor' : 'say all done'}.`,
    score: (s) => (s.then === 'hand' ? 0.4 : 0) + (s.limit >= 7 ? 0.3 : 0) + (s.limit <= 12 ? 0.3 : 0),
    async test(s, show) {
      const e = a.evening(s.limit, s.then);
      for (let i = 1; i <= Math.max(...e.used); i++) {
        show(e, i);
        if (i % 3 === 1) sound.tick();
        await pause(90);
      }
      show(e);
      if (e.good) return win;
      if (e.cut) return fail(`${e.cut === 1 ? 'One job was' : `${e.cut} jobs were`} cut off halfway. They only needed a little longer.`);
      if (e.total > a.STEP_BUDGET) return fail(`${e.total} steps. The last job can never be done, because nobody makes that part, and it used up every step it was given.`);
      return fail('It ran out of steps, then said “all done” about a part nobody makes. That is worse than doing nothing.');
    },
    answer: [{ limit: 14 }, { limit: 10 }, { limit: 8 }, { then: 'hand' }],
    about: 'Relay cannot always tell that a job is hopeless. The limit is yours to set, outside the model.',
    bench: [STEP_ITEM],
    does: 'runs the evening',
  });

// ---- One plug for many tools ----

interface Plugs {
  apps: string[];
  tools: string[];
}
const ADAPTER_ITEM = item('Adapter', 'Code that joins one program to one tool and no other. A day’s work for each pair.', (ctx) => {
  rect(ctx, metal, 6, 17, 48, 2);
  box(ctx, light, RED, 22, 11, 16, 14);
});
const PLUG_ITEM = item('Shared plug', 'One agreed way for any program to ask any tool what it can do, and then to use it.', (ctx) => {
  rect(ctx, metal, 6, 17, 48, 2);
  disc(ctx, GREEN, 30, 18, 8);
  for (const x of [27, 32]) rect(ctx, light, x, 15, 2, 6);
});
const has = (list: readonly string[], i: number) => list.includes(String(i));

export const plugging: StepDef['create'] = (context) =>
  choices<Plugs>(context, {
    theme: THEME,
    start: () => ({ apps: [], tools: [] }),
    restore: (s) => ({ apps: listOf(['0', '1', '2'], s.apps), tools: listOf(['0', '1', '2', '3'], s.tools) }),
    paint(ctx, time, s, { result }) {
      label(ctx, 'PROGRAMS', 40, 7, 'center');
      label(ctx, 'TOOLS', 280, 7, 'center');
      const appY = (i: number) => 24 + i * 40;
      const toolY = (i: number) => 16 + i * 30;
      a.APPS.forEach((_, i) =>
        a.TOOLS.forEach((__, k) => {
          const shared = has(s.apps, i) && has(s.tools, k);
          const [y0, y1] = [appY(i) + 11, toolY(k) + 11];
          line(ctx, shared ? GREEN : mid, 74, y0, 246, y1);
          if (!shared) box(ctx, light, RED, 74 + 172 * (0.28 + k * 0.14) - 3, y0 + (y1 - y0) * (0.28 + k * 0.14) - 3, 7, 7);
          else if (result || Math.floor(time / 50) % 60 < 40) {
            const t = (time / 900 + i / 3 + k / 5) % 1;
            rect(ctx, light, 74 + 172 * t, y0 + (y1 - y0) * t, 2, 2);
          }
        }),
      );
      a.APPS.forEach((name, i) => tile(ctx, 8, appY(i), 66, 22, name, has(s.apps, i), has(s.apps, i) ? 'SHARED PLUG' : 'ITS OWN WAY'));
      a.TOOLS.forEach((name, k) => tile(ctx, 246, toolY(k), 66, 22, name, has(s.tools, k), has(s.tools, k) ? 'SHARED PLUG' : 'ITS OWN WAY'));
      const d = a.daysFor(new Set(s.apps.map(Number)), new Set(s.tools.map(Number)));
      label(ctx, `REFITTED: ${d.refits}   ADAPTERS STILL NEEDED: ${d.adapters}`, 8, 143, 'left', light);
      text(ctx, d.total > a.DAYS ? AMBER : light, `${d.total} DAYS`, 312, 141, { align: 'right' });
      tools.meter(ctx, 8, 156, 304, d.total, a.DAYS, 14, d.total > a.DAYS);
      label(ctx, `NOOR WILL PAY FOR ${a.DAYS} DAYS. EACH REFIT IS ONE DAY, AND EACH ADAPTER.`, 8, 169);
    },
    spots: (s, set) => [
      ...a.APPS.map((name, i) => spot(`app${i}`, `Refit ${name.toLowerCase()} with the shared plug`, 8, 24 + i * 40, 66, 22, () => set({ apps: toggled(s.apps, String(i)) }), has(s.apps, i))),
      ...a.TOOLS.map((name, i) => spot(`tool${i}`, `Refit ${name.toLowerCase()} with the shared plug`, 246, 16 + i * 30, 66, 22, () => set({ tools: toggled(s.tools, String(i)) }), has(s.tools, i))),
    ],
    status(s) {
      const d = a.daysFor(new Set(s.apps.map(Number)), new Set(s.tools.map(Number)));
      return `${d.refits} refitted, ${d.adapters} adapters: ${d.total} days.`;
    },
    score: (s) => (s.apps.length + s.tools.length) / 7,
    async test(s, show) {
      show(true);
      sound.print();
      await pause(700);
      const d = a.daysFor(new Set(s.apps.map(Number)), new Set(s.tools.map(Number)));
      if (d.total <= a.DAYS) return win;
      if (!d.refits) return fail('Three programs times four tools: twelve adapters, twelve days. And next month there will be a fifth tool.');
      return fail(`${d.total} days. A shared plug only helps where both ends have it. ${d.adapters} adapters are left.`);
    },
    answer: [{ apps: ['0', '1', '2'] }, { tools: ['0', '1'] }, { tools: ['0', '1', '2', '3'] }],
    about: 'Each red box is an adapter that somebody has to write and look after. Press a program or a tool to refit it.',
    bench: [ADAPTER_ITEM, PLUG_ITEM],
    does: 'plans the work',
  });

// ---- Read the label ----

interface Shelf {
  open: string;
  inside: string[];
}
const OFFER_ITEM = item('Tool server', 'A program that offers tools through the shared plug, and describes each one in words for the model to read.', (ctx) => {
  box(ctx, light, mid, 14, 4, 32, 12);
  box(ctx, light, mid, 14, 19, 32, 12);
  for (const y of [9, 24]) rect(ctx, AMBER, 19, y, 3, 3);
});
const IDS = a.OFFERS.map((o) => o.id);

export const labelling: StepDef['create'] = (context) =>
  choices<Shelf>(context, {
    theme: THEME,
    start: () => ({ open: '', inside: [] }),
    restore: (s, f) => ({ open: oneOf(IDS, s.open, f.open), inside: listOf(IDS, s.inside) }),
    paint(ctx, _time, s, { result }) {
      label(ctx, 'ON OFFER. PRESS ONE TO READ IT.', 8, 7);
      a.OFFERS.forEach((o, i) => {
        const y = 15 + i * 25;
        const on = s.open === o.id;
        rect(ctx, on ? light : mid, 8, y, 122, 22);
        rect(ctx, on ? AMBER : metal, 8, y + 20, 122, on ? 2 : 1);
        label(ctx, o.name, 13, y + 4, 'left', on ? dark : light);
        label(ctx, o.short, 13, y + 12, 'left', on ? mid : metal);
        if (s.inside.includes(o.id)) strip(ctx, GREEN, light, 'IN', 112, y + 2);
      });
      const o = a.OFFERS.find((x) => x.id === s.open);
      label(ctx, 'WHAT THE MODEL READS', 140, 7);
      sheet(ctx, 140, 15, 172, 88);
      if (o) {
        text(ctx, light, o.name, 146, 21);
        o.full.forEach((w, i) => label(ctx, w, 146, 35 + i * 10, 'left', light));
        tile(ctx, 140, 107, 172, 18, s.inside.includes(o.id) ? 'TAKE IT OUT AGAIN' : 'LET IT IN', s.inside.includes(o.id));
      } else label(ctx, 'NOTHING OPENED YET', 226, 56, 'center');
      label(ctx, 'RELAY NEEDS', 8, 146);
      (['stock', 'diary', 'post'] as const).forEach((job, i) => {
        const fine = a.OFFERS.some((x) => x.job === job && s.inside.includes(x.id));
        rect(ctx, mid, 60 + i * 66, 142, 62, 13);
        label(ctx, ['STOCK', 'DIARY', 'PARCELS'][i]!, 65 + i * 66, 146, 'left', light);
        if (fine) mark(ctx, 111 + i * 66, 144, true);
      });
      if (result) {
        const r = a.letIn(new Set(s.inside));
        const words = r.leak ? 'THE CUSTOMER LIST WENT OUT, IN A NOTE ABOUT A PARCEL.' : r.greedy ? 'ONE TOOL NOW HOLDS THE BANK AND EVERY FILE.' : r.missing.length ? `NO TOOL FOR: ${r.missing.join(', ')}` : 'THREE TOOLS, AND NOTHING ELSE HAPPENED.';
        label(ctx, words, 8, 165, 'left', r.leak || r.greedy || r.missing.length ? AMBER : light);
      }
    },
    spots: (s, set) => [
      ...a.OFFERS.map((o, i) => spot(`read-${o.id}`, `${plain(o.name)}: ${(s.open === o.id ? o.full.join(' ') : o.short).toLowerCase()}${s.inside.includes(o.id) ? ', let in' : ''}`, 8, 15 + i * 25, 122, 22, () => set({ open: o.id }), s.open === o.id)),
      ...(s.open ? [spot('admit', s.inside.includes(s.open) ? 'Take it out again' : 'Let it in', 140, 107, 172, 18, () => set({ inside: toggled(s.inside, s.open) }), s.inside.includes(s.open))] : []),
    ],
    status: (s) => `Let in: ${s.inside.length ? s.inside.map((id) => plain(a.OFFERS.find((x) => x.id === id)!.name)).join(', ') : 'none'}.`,
    score(s) {
      const r = a.letIn(new Set(s.inside));
      return Math.max(0, (3 - r.missing.length) / 3 - (r.leak ? 0.4 : 0) - (r.greedy ? 0.3 : 0));
    },
    async test(s, show) {
      show(true);
      sound.print();
      await pause(700);
      const r = a.letIn(new Set(s.inside));
      if (r.leak) return fail('Relay asked where a parcel was. The whole customer list went along in the note. Relay was told to, by one of the tools.');
      if (r.greedy) return fail('It only had to book days, and you gave it the bank and all your files. Is there a tool that asks for less?');
      if (r.missing.length) return fail(`Relay still has no tool for: ${r.missing.map((m) => (m === 'post' ? 'finding parcels' : m)).join(', ')}.`);
      return win;
    },
    answer: [{ open: 'stock' }, { inside: ['stock'] }, { open: 'diary' }, { inside: ['stock', 'diary'] }, { open: 'plain' }, { inside: ['stock', 'diary', 'plain'] }],
    about: 'The shelf shows one line. The model reads everything, and takes it all as something it was told.',
    bench: [OFFER_ITEM],
    does: 'lets Relay use them',
  });
