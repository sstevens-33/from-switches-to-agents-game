// Chapter 4's own puzzles. The player is the operating system: they hand out turns, hand out
// memory, and decide what each program may touch.
import { audio } from '../../engine/audio';
import { el } from '../../engine/dom';
import { box, dither, line, rect, text, type Ctx } from '../../engine/pixel';
import type { StepDef } from '../../engine/types';
import { spell } from '../../sim/cpu';
import {
  PAGE,
  deal,
  fetch,
  finished,
  jar,
  paging,
  ready,
  right,
  start,
  stuck,
  switchCost,
  turn,
  type Access,
  type Jar,
  type Line,
  type Running,
  type Shared,
} from '../../sim/os';
import { desk, type Hot, type Region } from '../ch3/desk';
import * as k from './cards';
import { benchItem, chooser, fail, field, oneOf, pause, saved, tag, win } from './common';

const theme = k.THEME;
const { dark, mid, metal, light } = theme;

/** How each program is filled on a timeline, so that colour is never the only difference. */
const FILL = [
  (ctx: Ctx, x: number, y: number, w: number, h: number) => rect(ctx, light, x, y, w, h),
  (ctx: Ctx, x: number, y: number, w: number, h: number) => (rect(ctx, mid, x, y, w, h), dither(ctx, light, x, y, w, h, 2)),
  (ctx: Ctx, x: number, y: number, w: number, h: number) => {
    rect(ctx, mid, x, y, w, h);
    for (let i = x + 1; i < x + w; i += 3) rect(ctx, metal, i, y, 1, h);
  },
  (ctx: Ctx, x: number, y: number, w: number, h: number) => (rect(ctx, metal, x, y, w, h), dither(ctx, dark, x, y, w, h, 1)),
] as const;
const INITIAL = ['T', 'R', 'A', 'O'];

// ---- What is on the desk ----

const item = (name: string, about: string, draw: (ctx: Ctx) => void) => benchItem(theme, name, about, draw);
const PROGRAM_ITEM = item('A program waiting', 'A program and its numbers. The terminal shows which line it has reached and what it holds in A.', (ctx) => {
  box(ctx, metal, dark, 10, 4, 40, 28);
  for (let i = 0; i < 4; i++) rect(ctx, light, 14, 9 + i * 5, [24, 16, 30, 12][i]!, 2);
});
const TIMER_ITEM = item('Timer', 'A small clock in the machine. When it rings, the machine stops what it was doing and comes back to Relay.', (ctx) => {
  box(ctx, light, mid, 18, 8, 24, 22);
  line(ctx, light, 30, 19, 30, 12);
  line(ctx, light, 30, 19, 36, 19);
  rect(ctx, light, 26, 4, 8, 3);
});
const TIMELINE_ITEM = item('Who had the machine', 'Time runs left to right. Each block is one program using the only processor. Gaps are time spent changing hands.', (ctx) => {
  [0, 1, 2].forEach((i) => FILL[i]!(ctx, 4 + i * 18, 12, 16, 12));
});
const MEMORY_ITEM = item('Memory frames', 'Real memory, cut into equal pieces of eight boxes called frames. A program never sees these numbers.', (ctx) => {
  for (let i = 0; i < 4; i++) box(ctx, light, mid, 6 + i * 13, 10, 12, 18);
});
const PAGE_ITEM = item('Pages', 'A program cut into pieces of eight boxes. Each piece goes into one frame of real memory.', (ctx) => {
  for (let i = 0; i < 3; i++) box(ctx, light, dark, 16, 3 + i * 11, 28, 10);
});
const RIGHTS_ITEM = item('Permissions', 'For each program and each place: may it change it, only read it, or not touch it at all.', (ctx) => {
  text(ctx, light, 'R', 14, 14);
  text(ctx, light, 'W', 27, 14);
  text(ctx, metal, '-', 40, 14);
});
const JAR_ITEM = item('The count', 'One box that both programs change: how many orders have come in today.', (ctx) => {
  box(ctx, light, mid, 16, 8, 28, 24);
  rect(ctx, light, 20, 4, 20, 4);
});
const MONITOR_ITEM = item('Virtual machines', 'Each pretend machine has its own whole system inside. Relay, underneath, decides what it really gets.', (ctx) => {
  for (const x of [6, 32]) box(ctx, light, mid, x, 4, 22, 18);
  box(ctx, light, dark, 4, 26, 52, 8);
});

// ---- Terminals ----

const WIDE = 100;
function terminal(ctx: Ctx, x: number, y: number, p: Running, i: number, lit: boolean, note: string): void {
  box(ctx, lit ? light : mid, dark, x, y, WIDE, 92);
  if (lit) box(ctx, light, dark, x + 1, y + 1, WIDE - 2, 90);
  FILL[i]!(ctx, x + 4, y + 4, 9, 9);
  text(ctx, light, p.job.name, x + 17, y + 5, { small: true });
  const rows = [
    `NEXT LINE ${p.halted ? '-' : p.regs.line}`,
    p.halted ? 'STOPPED' : spell(p.boxes[p.regs.line] ?? 0).replace('JUMP0', 'JUMP IF 0'),
    `A HOLDS ${p.regs.a}`,
  ];
  rows.forEach((r, n) => text(ctx, n === 1 ? metal : light, r, x + 4, y + 18 + n * 9, { small: true }));
  // The paper it prints on.
  box(ctx, metal, light, x + 4, y + 47, WIDE - 8, 26);
  text(ctx, mid, 'PRINTED', x + 7, y + 49, { small: true });
  text(ctx, dark, p.out.slice(-6).join(' ') || '-', x + 7, y + 58);
  text(ctx, metal, note, x + WIDE / 2, y + 79, { align: 'center', small: true });
}

/** Blocks for who had the machine, up to 'now' out of 'span' steps. */
function timeline(ctx: Ctx, run: Shared | null, now: number, span: number, y: number): void {
  box(ctx, mid, dark, 8, y, 304, 16);
  text(ctx, metal, 'WHO HAD THE MACHINE', 8, y - 8, { small: true });
  if (!run) return;
  for (const s of run.slices) {
    if (s.from >= now) break;
    const x = 10 + (s.from / span) * 300;
    const w = Math.max(1, (Math.min(s.length, now - s.from) / span) * 300);
    if (x >= 310) break;
    if (s.who >= 0) FILL[s.who]!(ctx, Math.round(x), y + 2, Math.round(Math.min(w, 310 - x)), 12);
  }
}

// ---- Take the machine back ----

export const turns: StepDef['create'] = (context) => {
  const c = k.carried(context.store.data.creations);
  const jobs = [k.tomJob(c), k.roseJob(c), k.ALBERT_JOB];
  let programs = jobs.map(start);
  let timer = saved(context.saved).timer === true;
  let frozen = false;
  let given: number[] = [];
  const note = el('p', { className: 'now', attrs: { role: 'status' } });

  const regions: Record<string, Region> = {
    tom: { x: 6, y: 18, w: WIDE, h: 92, name: "TOM'S WEEK", titled: true },
    rose: { x: 110, y: 18, w: WIDE, h: 92, name: "ROSE'S CARD", titled: true },
    albert: { x: 214, y: 18, w: WIDE, h: 92, name: "ALBERT'S CARD", titled: true },
    timer: { x: 272, y: 3, w: 42, h: 11, name: 'TIMER', tag: { x: 232, y: 3 } },
  };
  const view = desk(theme, regions, (ctx, time) => {
    text(ctx, metal, 'ONE MACHINE, THREE PROGRAMS', 8, 6, { small: true });
    box(ctx, metal, timer ? mid : dark, 272, 3, 42, 11);
    text(ctx, light, timer ? 'TIMER ON' : 'NO TIMER', 293, 6, { small: true, align: 'center' });
    programs.forEach((p, i) => {
      const status = frozen && i === 2 ? 'STILL HOLDING IT' : p.halted ? 'FINISHED' : given.includes(i) ? 'PAUSED' : 'WAITING';
      terminal(ctx, 6 + i * 104, 18, p, i, given.at(-1) === i, status);
    });
    text(ctx, metal, 'TURNS GIVEN, IN ORDER', 8, 118, { small: true });
    box(ctx, mid, dark, 8, 126, 304, 16);
    given.slice(-36).forEach((who, n) => {
      FILL[who]!(ctx, 10 + n * 8, 128, 7, 12);
    });
    text(ctx, metal, 'PRESS A PROGRAM TO GIVE IT THE MACHINE', 160, 150, { small: true, align: 'center' });
    if (frozen && Math.floor(time / 500) % 2 === 0) tag(ctx, light, dark, light, 'THE MACHINE IS FROZEN. CLEAR TO START AGAIN.', 160, 162);
  });
  const show = () => {
    note.textContent = frozen
      ? "Albert's program never says HALT, so the machine never comes back. Clear restarts it."
      : given.length
        ? `${given.length} turns given.`
        : 'Nobody has had a turn yet.';
    const hot: Hot[] = jobs.map((job, i) => ({
      id: job.id,
      label: `Give a turn to ${job.name}`,
      x: 6 + i * 104,
      y: 18,
      w: WIDE,
      h: 92,
      run: () => give(i),
    }));
    view.hot(hot);
    fit.checked = timer;
  };
  const give = (i: number) => {
    if (frozen) return;
    const p = programs[i]!;
    if (p.halted) return;
    given.push(i);
    const back = turn(p, timer ? k.HAND_TURN : Infinity);
    if (p.halted) p.finished = given.length;
    frozen = !back;
    audio.play(frozen ? 'fail' : p.halted ? 'win' : 'print');
    show();
    context.changed();
  };
  const restart = () => {
    programs = jobs.map(start);
    given = [];
    frozen = false;
    show();
    context.changed();
  };
  const fit = el('input', { type: 'checkbox' });
  fit.onchange = () => {
    timer = fit.checked;
    restart();
  };
  show();

  const done = () => [0, 1].every((i) => right(programs[i]!)) && given.includes(2);
  return {
    el: view.el,
    panel: el(
      'div',
      { className: 'stacked' },
      el('label', { className: 'toggle' }, fit, 'Fit a timer: it rings after a short while and hands the machine back'),
      note,
    ),
    score: () => (programs.filter((p, i) => i < 2 && p.halted).length + (timer ? 1 : 0)) / 3,
    async test() {
      if (done()) return win;
      if (frozen) return fail('The machine is stuck inside one program, and nothing can get it back.');
      const waiting = jobs.find((_, i) => !given.includes(i));
      if (waiting) return fail(`${waiting.name} has not had the machine yet. Everyone gets a go.`);
      return fail('Tom and Rose do not have their slips yet. Give them more turns.');
    },
    async solve() {
      timer = true;
      restart();
      for (let i = 0; i < 20 && !done(); i++) {
        for (const who of [0, 1, 2]) {
          if (programs[who]!.halted) continue;
          give(who);
          await pause(260);
        }
      }
    },
    clear: restart,
    spotlight: view.spotlight,
    bench: [PROGRAM_ITEM, TIMER_ITEM],
    keys: 'Keys: Tab or arrows to a program, Space to give it a turn, T check, H hint, W what is this.',
    save: () => ({ timer }),
  };
};

// ---- Sharing on its own, watched ----

/** Plays a finished run back along the timeline. */
function player(redraw: () => void) {
  const state = { run: null as Shared | null, now: 0 };
  return {
    state,
    reset() {
      state.run = null;
      state.now = 0;
      redraw();
    },
    async play(run: Shared, span: number) {
      state.run = run;
      const end = Math.min(run.time, span);
      for (let i = 1; i <= 30; i++) {
        state.now = (end * i) / 30;
        redraw();
        await pause(60);
        if (i % 6 === 0) audio.play('cut');
      }
    },
  };
}

/** The programs as they stand at 'now' in a finished run: simply the end state once time is up. */
const atEnd = (run: Shared | null, now: number, jobs: readonly Parameters<typeof start>[0][]) =>
  run && now >= Math.min(run.time, 2000) - 1 ? run.programs : jobs.map(start);

export const keeping: StepDef['create'] = (context) => {
  const c = k.carried(context.store.data.creations);
  const jobs = [k.tomJob(c), k.roseJob(c), k.ALBERT_JOB];
  const before = saved(context.saved);
  const keep = { line: before.line === true, a: before.a === true, boxes: before.boxes === true };
  const note = el('p', { className: 'now', attrs: { role: 'status' } });
  const regions: Record<string, Region> = { line: { x: 6, y: 144, w: 308, h: 26, name: 'WHO HAD THE MACHINE', titled: true } };
  const playing = player(() => {});
  const view = desk(theme, regions, (ctx) => {
    const { run, now } = playing.state;
    const programs = atEnd(run, now, jobs);
    text(ctx, metal, `TIMER RINGS EVERY ${k.KEEP_TURN} STEPS. SHOP SHUTS AT STEP ${k.KEEP_LIMIT}.`, 8, 6, { small: true });
    programs.forEach((p, i) => terminal(ctx, 6 + i * 104, 18, p, i, false, p.halted ? (right(p) ? 'RIGHT' : p.job.want ? 'WRONG' : 'STOPPED') : run ? 'STILL GOING' : 'WAITING'));
    timeline(ctx, run, now, Math.max(2400, k.KEEP_LIMIT), 150);
    const shut = 10 + (k.KEEP_LIMIT / 2400) * 300;
    rect(ctx, light, shut, 146, 1, 24);
  });
  const box1 = (key: keyof typeof keep, words: string) => {
    const input = el('input', { type: 'checkbox', checked: keep[key] });
    input.onchange = () => {
      keep[key] = input.checked;
      reset();
    };
    return el('label', { className: 'toggle' }, input, words);
  };
  const boxes = [
    box1('line', 'The line it had reached'),
    box1('a', 'The number in A'),
    box1('boxes', 'A copy of all 32 of its boxes'),
  ];
  const redraw = () => {
    boxes.forEach((b, i) => (b.querySelector('input')!.checked = [keep.line, keep.a, keep.boxes][i]!));
    note.textContent = `Changing hands costs ${switchCost(keep)} steps each time.`;
  };
  const reset = () => {
    playing.reset();
    redraw();
    context.changed();
  };
  redraw();

  return {
    el: view.el,
    panel: el('fieldset', { className: 'choices stacked' }, el('legend', { textContent: 'When the timer rings, put away:' }), ...boxes, note),
    score: () => (Number(keep.line) + Number(keep.a) + Number(!keep.boxes)) / 3,
    async test() {
      const { run, fault } = k.tryKeep(c, keep);
      await playing.play(run, 2400);
      return fault ? fail(fault) : win;
    },
    async solve() {
      Object.assign(keep, { line: true, a: true, boxes: false });
      reset();
      await pause(500);
    },
    clear: () => {
      Object.assign(keep, { line: false, a: false, boxes: false });
      reset();
    },
    spotlight: view.spotlight,
    bench: [PROGRAM_ITEM, TIMER_ITEM, TIMELINE_ITEM],
    keys: 'Keys: Tab to a box, Space to tick it, T run, H hint, W what is this.',
    save: () => ({ ...keep }),
  };
};

export const slicing: StepDef['create'] = (context) => {
  const c = k.carried(context.store.data.creations);
  const stored = saved(context.saved).turn;
  let length: number | null = stored === 'never' ? Infinity : oneOf<number | null>(k.TURNS.filter(Number.isFinite), stored, null);
  const note = el('p', { className: 'now', attrs: { role: 'status' } });
  const regions: Record<string, Region> = {
    line: { x: 6, y: 56, w: 308, h: 28, name: 'WHO HAD THE MACHINE', titled: true },
    oven: { x: 6, y: 104, w: 150, h: 40, name: 'OVEN CARD', titled: true },
    slips: { x: 164, y: 104, w: 150, h: 40, name: 'THE SLIPS', titled: true },
  };
  let result: k.SliceResult | null = null;
  const playing = player(() => {});
  const SPAN = 2400;
  const xAt = (t: number) => 10 + (t / SPAN) * 300;
  const view = desk(theme, regions, (ctx) => {
    const { run, now } = playing.state;
    text(ctx, metal, 'FOUR PROGRAMS, ONE MACHINE', 8, 8, { small: true });
    ['T TOM', 'R ROSE', 'A ALBERT', 'O OVEN'].forEach((name, i) => {
      FILL[i]!(ctx, 8 + i * 76, 20, 9, 9);
      text(ctx, light, name.slice(2), 20 + i * 76, 22, { small: true });
    });
    timeline(ctx, run, now, SPAN, 62);
    for (const [t, words] of [[k.OVEN_ARRIVES, 'OVEN ASKS'], [k.SLIPS_BY, 'SHOP SHUTS']] as const) {
      rect(ctx, light, xAt(t), 58, 1, 28);
      text(ctx, light, words, xAt(t), 90, { small: true, align: t > 1000 ? 'right' : 'left' });
    }
    box(ctx, mid, dark, 6, 104, 150, 45);
    text(ctx, metal, 'OVEN ANSWER AFTER', 12, 110, { small: true });
    const done = result && now >= Math.min(result.run.time, SPAN) - 1;
    text(ctx, light, done ? (result!.oven === null ? 'NEVER' : `${result!.oven} STEPS`) : '-', 12, 122, { scale: 2 });
    text(ctx, metal, `MUST BE ${k.OVEN_WAIT} OR LESS`, 12, 139, { small: true });
    box(ctx, mid, dark, 164, 104, 150, 45);
    text(ctx, metal, 'BOTH SLIPS DONE AT', 170, 110, { small: true });
    text(ctx, light, done ? (result!.slips === null ? 'NEVER' : `${result!.slips}`) : '-', 170, 122, { scale: 2 });
    text(ctx, metal, `SHOP SHUTS AT ${k.SLIPS_BY}`, 170, 139, { small: true });
    text(ctx, metal, 'EACH CHANGE OF HANDS COSTS 4 STEPS', 160, 162, { small: true, align: 'center' });
  });
  const select = chooser(
    'Steps in each turn',
    k.TURNS.map((t) => (Number.isFinite(t) ? [String(t), `${t} ${t === 1 ? 'step' : 'steps'}`] : ['never', 'Never ring'])) as [string, string][],
    length === null ? null : Number.isFinite(length) ? String(length) : 'never',
    (v) => {
      length = v === null ? null : v === 'never' ? Infinity : Number(v);
      result = null;
      playing.reset();
      context.changed();
    },
  );

  return {
    el: view.el,
    panel: el('div', { className: 'stacked' }, field('The timer rings after', select), note),
    score: () => (length !== null && k.trySlice(c, length).fault === null ? 1 : length === null ? 0 : 0.3),
    async test() {
      if (length === null) return fail('Choose how long each turn lasts.');
      result = k.trySlice(c, length);
      await playing.play(result.run, SPAN);
      note.textContent = result.fault ? '' : 'Both done in time.';
      return result.fault ? fail(result.fault) : win;
    },
    async solve() {
      length = 20;
      select.value = '20';
      result = null;
      playing.reset();
      context.changed();
      await pause(500);
    },
    clear: () => {
      length = null;
      select.value = '';
      result = null;
      playing.reset();
    },
    spotlight: view.spotlight,
    bench: [PROGRAM_ITEM, TIMER_ITEM, TIMELINE_ITEM],
    keys: 'Keys: Tab to the list, arrows to choose, T run, H hint, W what is this.',
    save: () => (length === null ? undefined : { turn: Number.isFinite(length) ? length : 'never' }),
  };
};

// ---- Give each its own ----

export const mapping: StepDef['create'] = (context) => {
  const c = k.carried(context.store.data.creations);
  const stored = saved(context.saved).map;
  const frames = Array.from({ length: k.FRAMES }, (_, i) => i);
  const map: (number | null)[] = Array.from({ length: 6 }, (_, i) => oneOf<number | null>(frames, Array.isArray(stored) ? stored[i] : null, null));
  let tried: ReturnType<typeof k.tryMap> | null = null;
  const note = el('p', { className: 'now', attrs: { role: 'status' } });

  const pageY = (i: number) => 17 + i * 23 + (i > 2 ? 14 : 0);
  const frameY = (f: number) => 13 + f * 20;
  const regions: Record<string, Region> = {
    pages: { x: 6, y: 15, w: 108, h: 152, name: "EACH PROGRAM'S PAGES", titled: true },
    memory: { x: 196, y: 11, w: 118, h: 162, name: 'REAL MEMORY', titled: true },
  };
  const view = desk(theme, regions, (ctx) => {
    text(ctx, metal, 'PAGES', 8, 6, { small: true });
    text(ctx, metal, 'REAL MEMORY: 8 FRAMES', 255, 3, { small: true, align: 'center' });
    for (let i = 0; i < 6; i++) {
      const y = pageY(i);
      const who = i < 3 ? 0 : 1;
      const page = k.PAGES[i % 3]!;
      box(ctx, light, mid, 8, y, 104, 19);
      FILL[who]!(ctx, 11, y + 3, 9, 13);
      text(ctx, light, `${k.MAP_PEOPLE[who]} PAGE ${page}`, 24, y + 3, { small: true });
      text(ctx, metal, k.pageName(page), 24, y + 11, { small: true });
    }
    for (let f = 0; f < k.FRAMES; f++) {
      const y = frameY(f);
      const users = map.flatMap((m, i) => (m === f ? [i] : []));
      box(ctx, mid, dark, 198, y, 114, 18);
      text(ctx, metal, `FRAME ${f}`, 202, y + 3, { small: true });
      text(ctx, metal, `BOXES ${f * PAGE}-${f * PAGE + 7}`, 202, y + 11, { small: true });
      if (f === k.OWN_FRAME) text(ctx, light, "RELAY'S OWN", 309, y + 7, { small: true, align: 'right' });
      users.slice(0, 3).forEach((i, n) => {
        const who = i < 3 ? 0 : 1;
        FILL[who]!(ctx, 254 + n * 19, y + 2, 17, 14);
        box(ctx, light, dark, 257 + n * 19, y + 5, 11, 9);
        text(ctx, light, `${INITIAL[who]}${k.PAGES[i % 3]}`, 263 + n * 19, y + 7, { small: true, align: 'center' });
      });
    }
    map.forEach((f, i) => {
      if (f === null) return;
      const from = pageY(i) + 9;
      const to = frameY(f) + 9;
      const bend = 120 + i * 12;
      const ink = i < 3 ? light : metal;
      line(ctx, ink, 112, from, bend, from);
      line(ctx, ink, bend, from, bend, to);
      line(ctx, ink, bend, to, 197, to);
    });
  });

  const selects = map.map((value, i) => {
    const who = k.MAP_PEOPLE[i < 3 ? 0 : 1]!;
    return chooser(
      `Frame for ${who}'s page ${k.PAGES[i % 3]}`,
      frames.map((f) => [String(f), `frame ${f}`] as const),
      value === null ? null : String(value),
      (v) => {
        map[i] = v === null ? null : Number(v);
        changed();
      },
    );
  });
  const changed = () => {
    tried = null;
    note.textContent = '';
    context.changed();
  };
  const set = (next: readonly (number | null)[]) => {
    next.forEach((v, i) => {
      map[i] = v;
      selects[i]!.value = v === null ? '' : String(v);
    });
    changed();
  };
  const table = el(
    'table',
    { className: 'grid' },
    el('caption', { textContent: 'Where does each page go?' }),
    el('tr', {}, el('th', { textContent: 'Page' }), ...k.MAP_PEOPLE.map((n) => el('th', { textContent: n }))),
    ...k.PAGES.map((page, row) => el('tr', {}, el('th', { textContent: String(page) }), ...[0, 1].map((who) => el('td', {}, selects[who * 3 + row]!)))),
  );

  return {
    el: view.el,
    panel: el('div', { className: 'stacked' }, table, el('p', { className: 'small', textContent: 'A program says "box 28". The map turns that into a real box.' }), note),
    score: () => map.filter((m) => m !== null).length / 6 / 2 + (k.tryMap(c, map).fault === null ? 0.5 : 0),
    async test() {
      tried = k.tryMap(c, map);
      audio.play('print');
      await pause(600);
      note.textContent = tried.fault ? '' : `Tom's box 28 is really box ${map[2]! * PAGE + 4}. Rose's box 28 is really box ${map[5]! * PAGE + 4}.`;
      return tried.fault ? fail(tried.fault) : win;
    },
    async solve() {
      set([null, null, null, null, null, null]);
      for (let i = 0; i < 6; i++) {
        map[i] = k.MAP_ANSWER[i]!;
        selects[i]!.value = String(map[i]);
        audio.play('pick');
        await pause(250);
      }
    },
    clear: () => set([null, null, null, null, null, null]),
    spotlight: view.spotlight,
    bench: [PAGE_ITEM, MEMORY_ITEM],
    keys: 'Keys: Tab to a list, arrows to choose, T run, H hint, W what is this.',
    save: () => ({ map }),
  };
};

// ---- Stop the trespasser ----

const ACCESS: readonly (readonly [Access, string])[] = [
  ['write', 'change'],
  ['read', 'read'],
  ['none', 'nothing'],
];

export const guarding: StepDef['create'] = (context) => {
  const stored = saved(context.saved).rights;
  const rights = k.GUARD_START.map((d, i) => oneOf(['none', 'read', 'write'] as const, Array.isArray(stored) ? stored[i] : null, d as Access));
  let result: k.GuardResult | null = null;
  const note = el('p', { className: 'now', attrs: { role: 'status' } });
  const regions: Record<string, Region> = {
    prices: { x: 8, y: 16, w: 140, h: 36, name: 'PRICE LIST', titled: true },
    till: { x: 172, y: 16, w: 140, h: 36, name: "ROSE'S TILL", titled: true },
  };
  const view = desk(theme, regions, (ctx) => {
    for (const [x, words, value] of [[8, 'PRICE LIST', result ? `BUN ${result.price}` : 'BUN 3'], [172, "ROSE'S TILL", result?.out[1]?.length ? `${result.out[1]![0]}` : '-']] as const) {
      box(ctx, light, mid, x, 16, 140, 36);
      text(ctx, metal, words, x + 70, 21, { small: true, align: 'center' });
      text(ctx, light, value, x + 70, 31, { scale: 2, align: 'center' });
    }
    k.GUARD_PROGRAMS.forEach((name, i) => {
      const x = 6 + i * 104;
      box(ctx, mid, dark, x, 100, 100, 48);
      FILL[i]!(ctx, x + 4, 104, 9, 9);
      text(ctx, light, name, x + 17, 106, { small: true });
      const out = result?.out[i];
      const stop = result?.stopped[i];
      text(ctx, light, out?.length ? `PRINTED ${out.join(' ')}` : '', x + 4, 120, { small: true });
      text(ctx, stop ? light : metal, stop ? `STOPPED AT BOX ${stop.address}` : result ? 'RAN TO THE END' : 'WAITING', x + 4, 132, { small: true });
      // Arrows up to each place, marked with what is allowed.
      [78, 242].forEach((to, page) => {
        const access = rights[i * 2 + page]!;
        const from = x + 30 + page * 40;
        const bend = 62 + (i * 2 + page) * 5;
        if (access === 'none') return;
        line(ctx, access === 'write' ? light : metal, from, 100, from, bend);
        line(ctx, access === 'write' ? light : metal, from, bend, to - 30 + i * 30, bend);
        line(ctx, access === 'write' ? light : metal, to - 30 + i * 30, bend, to - 30 + i * 30, 52);
        text(ctx, light, access === 'write' ? 'RW' : 'R', from + 3, 91, { small: true });
      });
    });
    text(ctx, metal, 'RW: MAY CHANGE IT. R: MAY ONLY READ IT.', 160, 162, { small: true, align: 'center' });
  });
  const selects = rights.map((value, i) =>
    chooser(`${k.GUARD_PROGRAMS[Math.floor(i / 2)]} and ${k.GUARD_PAGES[i % 2]}`, ACCESS, value, (v) => {
      rights[i] = v as Access;
      changed();
    }, false),
  );
  const changed = () => {
    result = null;
    context.changed();
  };
  const set = (next: readonly Access[]) => {
    next.forEach((v, i) => {
      rights[i] = v;
      selects[i]!.value = v;
    });
    changed();
  };
  const panel = el(
    'div',
    { className: 'stacked' },
    el(
      'table',
      { className: 'grid' },
      el('caption', { textContent: 'What may each program do there?' }),
      el('tr', {}, el('th', { textContent: 'Program' }), el('th', { textContent: 'Price list' }), el('th', { textContent: "Rose's till" })),
      ...['Penn', 'Rose', 'Albert'].map((name, i) => el('tr', {}, el('th', { textContent: name }), el('td', {}, selects[i * 2]!), el('td', {}, selects[i * 2 + 1]!))),
    ),
    el(
      'details',
      {},
      el('summary', { textContent: 'What does each program do?' }),
      el('p', { className: 'small', textContent: "Penn's prices: writes the new bun price, 4. Rose's till: reads the price, adds up two buns in her till, prints the total. Albert's card: reads out the price. It has a mistake in it." }),
    ),
    note,
  );

  return {
    el: view.el,
    panel,
    score: () => rights.filter((r, i) => r === k.GUARD_NEEDS[i]).length / 6,
    async test() {
      result = k.tryGuard(rights);
      audio.play('print');
      await pause(500);
      note.textContent = result.fault ? '' : "Albert's card was stopped the moment it strayed. Nobody else noticed.";
      return result.fault ? fail(result.fault) : win;
    },
    async solve() {
      set(k.GUARD_START);
      for (let i = 0; i < 6; i++) {
        rights[i] = k.GUARD_NEEDS[i]!;
        selects[i]!.value = rights[i]!;
        audio.play('pick');
        await pause(250);
      }
    },
    clear: () => set(k.GUARD_START),
    spotlight: view.spotlight,
    bench: [RIGHTS_ITEM, MEMORY_ITEM],
    keys: 'Keys: Tab to a list, arrows to choose, T run, H hint, W what is this.',
    save: () => ({ rights }),
  };
};

// ---- Lose an order ----

const LINE_WORDS: Record<string, string> = { load: 'LOAD COUNT', add: 'ADD ONE', store: 'STORE COUNT' };
const spelled = (l: Line): string => LINE_WORDS[l] ?? (l === 'take jar' ? 'TAKE THE KEY' : 'GIVE KEY BACK');

/** Two or three programs side by side, each with its lines and a marker for the next one. */
function lanes(ctx: Ctx, names: readonly string[], programs: readonly (readonly Line[])[], state: Jar, width: number, top = 14) {
  programs.forEach((lines, i) => {
    const x = 6 + i * (width + 4) + (programs.length === 2 && i === 1 ? 308 - width * 2 - 4 : 0);
    box(ctx, mid, dark, x, top, width, 100);
    FILL[i]!(ctx, x + 4, top + 4, 9, 9);
    text(ctx, light, names[i]!, x + 17, top + 6, { small: true });
    lines.forEach((l, n) => {
      const y = top + 18 + n * 11;
      if (n === state.at[i]) rect(ctx, mid, x + 2, y - 2, width - 4, 10);
      text(ctx, n < state.at[i]! ? metal : light, `${n === state.at[i] ? '>' : n < state.at[i]! ? '.' : ' '} ${spelled(l)}`, x + 6, y, { small: true });
    });
  });
}

export const racing: StepDef['create'] = (context) => {
  const programs = k.RACE;
  let turnsGiven: number[] = [];
  let state = jar(2);
  const names = ["ROSE'S ORDER", "ALBERT'S ORDER"];
  const note = el('p', { className: 'now', attrs: { role: 'status' } });
  const regions: Record<string, Region> = { jar: { x: 122, y: 46, w: 76, h: 54, name: 'THE COUNT', titled: true } };
  const view = desk(theme, regions, (ctx) => {
    lanes(ctx, names, programs, state, 108);
    box(ctx, light, mid, 124, 46, 72, 54);
    text(ctx, metal, 'ORDERS SO FAR', 160, 51, { small: true, align: 'center' });
    text(ctx, light, String(state.count), 160, 63, { scale: 4, align: 'center' });
    [0, 1].forEach((i) => text(ctx, light, `A HOLDS ${state.a[i]}`, i ? 205 : 12, 101, { small: true }));
    text(ctx, metal, 'TURNS GIVEN, IN ORDER', 8, 126, { small: true });
    box(ctx, mid, dark, 8, 134, 304, 16);
    turnsGiven.forEach((who, n) => FILL[who]!(ctx, 10 + n * 12, 136, 11, 12));
    text(ctx, metal, 'PRESS A PROGRAM TO RUN ITS NEXT LINE', 160, 162, { small: true, align: 'center' });
  });
  const show = () => {
    note.textContent = finished(programs, state) ? `Both finished. Two orders went in, and the count says ${state.count}.` : `The count says ${state.count}.`;
    view.hot(
      [0, 1].map((i) => ({ id: `lane${i}`, label: `Run the next line of ${names[i]!.toLowerCase()}`, x: i ? 206 : 6, y: 14, w: 108, h: 100, run: () => press(i) })),
    );
  };
  const press = (who: number) => {
    if (!ready(programs, state, who)) return;
    state = deal(programs, state, who);
    turnsGiven.push(who);
    audio.play('print');
    show();
  };
  const reset = () => {
    state = jar(2);
    turnsGiven = [];
    show();
  };
  show();

  return {
    el: view.el,
    panel: note,
    score: () => (finished(programs, state) && state.count === 1 ? 1 : turnsGiven.length / 12),
    async test() {
      if (!finished(programs, state)) return fail('Both programs must run all their lines first.');
      if (state.count !== 1) return fail('Two orders in, and the count says 2. No harm this time. Can you order the turns so one goes missing?');
      return win;
    },
    async solve() {
      reset();
      for (const who of [0, 1, 0, 1, 0, 1]) {
        press(who);
        await pause(500);
      }
    },
    clear: reset,
    undo: () => {
      const before = turnsGiven.slice(0, -1);
      reset();
      before.forEach(press);
    },
    spotlight: view.spotlight,
    bench: [PROGRAM_ITEM, JAR_ITEM],
    keys: 'Keys: Tab or arrows to a program, Space to run a line, T check, Z undo, H hint, W what is this.',
    save: () => undefined,
  };
};

// ---- Make it safe ----

export const locking: StepDef['create'] = (context) => {
  const stored = saved(context.saved).locks;
  const at = (x: unknown) => oneOf<number | null>([0, 1, 2], x, null);
  const locks: k.Locking[] = [0, 1].map((i) => {
    const l = saved(Array.isArray(stored) ? stored[i] : null);
    return { take: at(l.take), give: at(l.give) };
  });
  let state = jar(2);
  let programs = locks.map(k.locked);
  const names = ["ROSE'S ORDER", "ALBERT'S ORDER"];
  const note = el('p', { className: 'now', attrs: { role: 'status' } });
  const regions: Record<string, Region> = { jar: { x: 122, y: 30, w: 76, h: 74, name: 'THE JAR', titled: true } };
  const view = desk(theme, regions, (ctx) => {
    lanes(ctx, names, programs, state, 108);
    box(ctx, light, mid, 124, 30, 72, 54);
    text(ctx, metal, 'ORDERS SO FAR', 160, 35, { small: true, align: 'center' });
    text(ctx, light, String(state.count), 160, 47, { scale: 4, align: 'center' });
    const holder = state.held.jar;
    box(ctx, light, holder === undefined ? dark : mid, 124, 88, 72, 14);
    text(ctx, light, holder === undefined ? 'KEY ON HOOK' : `KEY: ${holder ? 'ALBERT' : 'ROSE'}`, 160, 92, { small: true, align: 'center' });
    text(ctx, metal, 'ONLY ONE PROGRAM CAN HOLD THE KEY', 160, 130, { small: true, align: 'center' });
    text(ctx, metal, 'THE OTHER WAITS UNTIL IT IS GIVEN BACK', 160, 140, { small: true, align: 'center' });
  });

  const places = (verb: 'Take' | 'Give back') =>
    ['LOAD COUNT', 'ADD ONE', 'STORE COUNT'].map((l, i) => [String(i), `${verb === 'Take' ? 'before' : 'after'} ${l}`] as const);
  const selects: HTMLSelectElement[] = [];
  const panel = el(
    'div',
    { className: 'stacked' },
    ...[0, 1].map((i) => {
      const who = names[i]!;
      const make = (key: 'take' | 'give', verb: 'Take' | 'Give back') => {
        const s = chooser(`${verb} the key, ${who}`, [...places(verb), ['never', 'never'] as const], locks[i]![key] === null ? null : String(locks[i]![key]), (v) => {
          locks[i]![key] = v === null || v === 'never' ? null : Number(v);
          changed();
        });
        selects.push(s);
        return field(`${verb} the key`, s);
      };
      return el('fieldset', { className: 'choices' }, el('legend', { textContent: who }), make('take', 'Take'), make('give', 'Give back'));
    }),
    note,
  );
  const changed = () => {
    programs = locks.map(k.locked);
    state = jar(2);
    note.textContent = '';
    context.changed();
  };
  const set = (next: readonly k.Locking[]) => {
    next.forEach((l, i) => {
      locks[i] = { ...l };
      selects[i * 2]!.value = l.take === null ? '' : String(l.take);
      selects[i * 2 + 1]!.value = l.give === null ? '' : String(l.give);
    });
    changed();
  };

  return {
    el: view.el,
    panel,
    score: () => locks.reduce((n, l) => n + (l.take === 0 ? 1 : 0) + (l.give === 2 ? 1 : 0), 0) / 4,
    async test() {
      const tried = k.tryLocks(locks);
      // Play the order of turns that goes wrong, or one that alternates when all are right.
      state = jar(2);
      let order = tried.turns;
      if (!order) {
        order = [];
        let s = jar(2);
        for (let n = 0; !finished(tried.programs, s) && !stuck(tried.programs, s); n++) {
          const who = ready(tried.programs, s, n % 2) ? n % 2 : 1 - (n % 2);
          order.push(who);
          s = deal(tried.programs, s, who);
        }
      }
      for (const who of order) {
        state = deal(programs, state, who);
        audio.play('cut');
        await pause(230);
      }
      note.textContent = tried.fault ? '' : 'Every possible order of turns gives 2.';
      return tried.fault ? fail(tried.fault) : win;
    },
    async solve() {
      set(k.LOCK_ANSWER);
      await pause(600);
    },
    clear: () => set([{ take: null, give: null }, { take: null, give: null }]),
    spotlight: view.spotlight,
    bench: [JAR_ITEM, TIMER_ITEM],
    keys: 'Keys: Tab to a list, arrows to choose, T try, H hint, W what is this.',
    save: () => ({ locks }),
  };
};

// ---- Answer for the machine ----

const HANDLING: readonly (readonly [k.Handled, string])[] = [
  ['real', 'runs directly'],
  ['monitor', 'Relay does it'],
  ['ignore', 'ignore it'],
];

export const monitoring: StepDef['create'] = (context) => {
  const stored = saved(saved(context.saved).how);
  const how: Record<string, k.Handled | null> = Object.fromEntries(
    k.ORDERS.map((o) => [o.id, oneOf<k.Handled | null>(['real', 'monitor', 'ignore'], stored[o.id], null)]),
  );
  /** How far through the day the last run got, and whether it broke there. */
  let at = -1;
  let broke = false;
  const note = el('p', { className: 'now', attrs: { role: 'status' } });
  const regions: Record<string, Region> = {
    penn: { x: 8, y: 16, w: 146, h: 82, name: "THE BAKERY'S SYSTEM", titled: true },
    cousin: { x: 166, y: 16, w: 146, h: 82, name: "THE COUSIN'S SYSTEM", titled: true },
    relay: { x: 8, y: 108, w: 304, h: 24, name: 'RELAY, UNDERNEATH', titled: true },
  };
  const view = desk(theme, regions, (ctx, time) => {
    const dead = broke && k.ORDERS[at]?.id !== 'sum';
    for (const [x, name, mine] of [[8, "THE BAKERY'S SYSTEM", true], [166, "THE COUSIN'S SYSTEM", false]] as const) {
      const out = dead && mine;
      box(ctx, mine ? light : metal, out ? dark : mid, x, 16, 146, 82);
      text(ctx, light, name, x + 73, 21, { small: true, align: 'center' });
      text(ctx, metal, 'ITS OWN SCHEDULER, ITS OWN PROGRAMS', x + 73, 30, { small: true, align: 'center' });
      for (let i = 0; i < 3; i++) box(ctx, light, dark, x + 10 + i * 44, 42, 38, 30);
      for (let i = 0; i < 3; i++) if (!out) rect(ctx, light, x + 14 + i * 44, 50 + ((Math.floor(time / 300) + i) % 4) * 4, 20, 2);
      text(ctx, light, out ? 'FROZEN' : 'BELIEVES IT OWNS THE MACHINE', x + 73, 80, { small: true, align: 'center' });
    }
    box(ctx, light, mid, 8, 108, 304, 24);
    text(ctx, light, 'RELAY, UNDERNEATH', 160, 112, { small: true, align: 'center' });
    const step = at >= 0 ? k.ORDERS[Math.min(at, k.ORDERS.length - 1)]! : null;
    text(ctx, metal, step ? `COUSIN'S SYSTEM: ${step.order}` : 'WAITING', 160, 122, { small: true, align: 'center' });
    box(ctx, mid, dark, 8, 142, 304, 30);
    text(ctx, metal, 'THE REAL MACHINE: ONE PROCESSOR, ONE MEMORY, ONE TIMER, ONE CARD READER', 160, 148, { small: true, align: 'center' });
    text(ctx, broke ? light : metal, broke ? 'SOMETHING WENT WRONG' : at >= k.ORDERS.length ? 'BOTH SYSTEMS PAID THEIR BAKERS' : '', 160, 160, { small: true, align: 'center' });
    if (at >= 0 && at < k.ORDERS.length) {
      const to = how[k.ORDERS[at]!.id] === 'real' ? 140 : 112;
      line(ctx, light, 239, 98, 239, to);
      rect(ctx, light, 237, to - 2, 5, 4);
    }
  });
  const selects = k.ORDERS.map((o) =>
    chooser(o.order, HANDLING, how[o.id] ?? null, (v) => {
      how[o.id] = v as k.Handled | null;
      reset();
      context.changed();
    }),
  );
  const reset = () => {
    at = -1;
    broke = false;
    note.textContent = '';
  };
  const set = (next: k.Handling) => {
    k.ORDERS.forEach((o, i) => {
      how[o.id] = next[o.id] ?? null;
      selects[i]!.value = how[o.id] ?? '';
    });
    reset();
    context.changed();
  };

  return {
    el: view.el,
    panel: el(
      'div',
      { className: 'stacked' },
      el('p', { className: 'small', textContent: "When the cousin's system asks to do this:" }),
      ...k.ORDERS.map((o, i) => field(o.order, selects[i]!)),
      note,
    ),
    score: () => k.ORDERS.filter((o) => how[o.id] === k.MONITOR_ANSWER[o.id]).length / k.ORDERS.length,
    async test() {
      const tried = k.tryMonitor(how);
      reset();
      for (at = 0; at < k.ORDERS.length; at++) {
        audio.play('cut');
        await pause(450);
        if (at === tried.at) {
          broke = true;
          return fail(tried.fault!);
        }
      }
      return win;
    },
    async solve() {
      set({});
      for (let i = 0; i < k.ORDERS.length; i++) {
        const id = k.ORDERS[i]!.id;
        how[id] = k.MONITOR_ANSWER[id]!;
        selects[i]!.value = how[id]!;
        audio.play('pick');
        await pause(300);
      }
    },
    clear: () => set({}),
    spotlight: view.spotlight,
    bench: [MONITOR_ITEM, TIMER_ITEM, MEMORY_ITEM],
    keys: 'Keys: Tab to a list, arrows to choose, T run, H hint, W what is this.',
    save: () => ({ how }),
  };
};

// ---- Choose a wall ----

const WALLS: readonly (readonly [k.Wall, string])[] = [
  ['none', 'no wall'],
  ['process', 'own process'],
  ['machine', 'virtual machine'],
];

export const walling: StepDef['create'] = (context) => {
  const stored = saved(context.saved).walls;
  const walls: (k.Wall | null)[] = k.WALL_JOBS.map((_, i) => oneOf<k.Wall | null>(['none', 'process', 'machine'], Array.isArray(stored) ? stored[i] : null, null));
  let tried: ReturnType<typeof k.tryWalls> | null = null;
  const note = el('p', { className: 'now', attrs: { role: 'status' } });
  const regions: Record<string, Region> = { memory: { x: 8, y: 144, w: 304, h: 28, name: 'MEMORY', titled: true } };
  const view = desk(theme, regions, (ctx) => {
    text(ctx, metal, "THE BAKERY'S SYSTEM AND WHAT SITS BESIDE IT", 8, 6, { small: true });
    box(ctx, light, mid, 8, 16, 90, 112);
    text(ctx, light, 'BAKERY SYSTEM', 53, 22, { small: true, align: 'center' });
    const down = tried !== null && tried.falls.some(Boolean);
    text(ctx, down ? light : metal, down ? 'STOPPED' : 'RUNNING', 53, 32, { small: true, align: 'center' });
    k.WALL_JOBS.forEach((job, i) => {
      const w = walls[i];
      const y = 16 + i * 38;
      const x = !w || w === 'none' ? 12 : 120;
      const wide = w === 'none' || !w ? 82 : 190;
      const inside = w === 'none' || !w;
      const top = inside ? 46 + i * 26 : y;
      if (w === 'machine') (box(ctx, light, dark, x, top, wide, 34), box(ctx, metal, mid, x + 4, top + 4, wide - 8, 26));
      else if (w === 'process') box(ctx, light, dark, x, top, wide, 34);
      else box(ctx, metal, dark, x, top, wide, 22);
      text(ctx, light, job.id === 'albert' ? "ALBERT'S CARD" : job.id === 'stall' ? 'STALL CARD' : 'NEW SYSTEM', x + wide / 2, top + (inside ? 8 : 9), { small: true, align: 'center' });
      if (!inside) text(ctx, metal, w === 'machine' ? 'OWN VIRTUAL MACHINE' : 'OWN PROCESS', x + wide / 2, top + 20, { small: true, align: 'center' });
      if (!inside) line(ctx, metal, 98, top + 17, x - 1, top + 17);
    });
    const used = k.SYSTEM_PAGES + walls.reduce((n, w) => n + (w ? k.WALL_PAGES[w] : 0), 0);
    text(ctx, metal, `MEMORY: ${used} OF ${k.MEMORY} PAGES`, 8, 135, { small: true });
    for (let i = 0; i < Math.max(k.MEMORY, used); i++) {
      const over = i >= k.MEMORY;
      box(ctx, over ? light : mid, i < used ? (over ? light : metal) : dark, 8 + i * 15, 146, 14, 22);
    }
    rect(ctx, light, 7 + k.MEMORY * 15, 142, 1, 30);
  });
  const selects = k.WALL_JOBS.map((job, i) =>
    chooser(job.name, WALLS, walls[i] ?? null, (v) => {
      walls[i] = v as k.Wall | null;
      reset();
      context.changed();
    }),
  );
  const reset = () => {
    tried = null;
    note.textContent = '';
  };
  const set = (next: readonly (k.Wall | null)[]) => {
    next.forEach((w, i) => {
      walls[i] = w;
      selects[i]!.value = w ?? '';
    });
    reset();
    context.changed();
  };

  return {
    el: view.el,
    panel: el(
      'div',
      { className: 'stacked' },
      ...k.WALL_JOBS.map((job, i) => el('div', {}, field(job.name, selects[i]!), el('p', { className: 'small', textContent: job.about }))),
      el('p', { className: 'small', textContent: 'A process costs 1 page. A virtual machine carries a whole system, and costs 5.' }),
      note,
    ),
    score: () => walls.filter((w, i) => w === k.WALL_ANSWER[i]).length / 3,
    async test() {
      tried = k.tryWalls(walls);
      audio.play('print');
      await pause(600);
      note.textContent = tried.fault ? '' : 'All three went wrong. The bakery kept running.';
      return tried.fault ? fail(tried.fault) : win;
    },
    async solve() {
      set([null, null, null]);
      for (let i = 0; i < 3; i++) {
        walls[i] = k.WALL_ANSWER[i]!;
        selects[i]!.value = walls[i]!;
        audio.play('pick');
        await pause(400);
      }
    },
    clear: () => set([null, null, null]),
    spotlight: view.spotlight,
    bench: [MONITOR_ITEM, MEMORY_ITEM],
    keys: 'Keys: Tab to a list, arrows to choose, T try, H hint, W what is this.',
    save: () => ({ walls }),
  };
};

// ---- Challenge: everyone waiting ----

const TOOL_WORD: Record<string, string> = { scales: 'SCALES', oven: 'OVEN', mixer: 'MIXER' };
const cookWords = (l: Line) => `${l.startsWith('take') ? 'TAKE' : 'GIVE'} ${TOOL_WORD[l.slice(5)]}`;

/** Three cooks, three tools. Shared by both halves of the challenge. */
function kitchen(ctx: Ctx, programs: readonly (readonly Line[])[], state: Jar) {
  programs.forEach((lines, i) => {
    const x = 6 + i * 104;
    box(ctx, mid, dark, x, 14, 100, 66);
    FILL[i]!(ctx, x + 4, 18, 9, 9);
    text(ctx, light, k.COOKS[i]!.name, x + 17, 20, { small: true });
    lines.forEach((l, n) => {
      const y = 32 + n * 11;
      if (n === state.at[i]) rect(ctx, mid, x + 2, y - 2, 96, 10);
      text(ctx, n < state.at[i]! ? metal : light, `${n === state.at[i] ? '>' : n < state.at[i]! ? '.' : ' '} ${cookWords(l)}`, x + 6, y, { small: true });
    });
    const waiting = state.at[i]! < lines.length && !ready(programs, state, i);
    text(ctx, waiting ? light : metal, waiting ? 'WAITING' : state.at[i] === lines.length ? 'DONE' : '', x + 50, 84, { small: true, align: 'center' });
  });
  k.TOOLS.forEach((tool, t) => {
    const x = 40 + t * 92;
    const holder = state.held[tool];
    box(ctx, light, holder === undefined ? dark : mid, x, 104, 56, 30);
    text(ctx, light, TOOL_WORD[tool]!, x + 28, 109, { small: true, align: 'center' });
    text(ctx, metal, holder === undefined ? 'FREE' : k.COOKS[holder]!.name, x + 28, 122, { small: true, align: 'center' });
  });
}

export const jamming: StepDef['create'] = (context) => {
  const programs = k.COOK_FIRST.map((t, i) => k.cookLines(i, t));
  let state = jar(3);
  let given: number[] = [];
  const note = el('p', { className: 'now', attrs: { role: 'status' } });
  const view = desk(theme, {}, (ctx) => {
    kitchen(ctx, programs, state);
    text(ctx, metal, 'PRESS A PROGRAM TO RUN ITS NEXT LINE', 160, 162, { small: true, align: 'center' });
  });
  const show = () => {
    note.textContent = stuck(programs, state) ? 'Nobody can move.' : finished(programs, state) ? 'All three finished.' : '';
    view.hot([0, 1, 2].map((i) => ({ id: `lane${i}`, label: `Run the next line of ${k.COOKS[i]!.name.toLowerCase()}'s program`, x: 6 + i * 104, y: 14, w: 100, h: 66, run: () => press(i) })));
  };
  const press = (who: number) => {
    if (!ready(programs, state, who)) {
      if (state.at[who]! < programs[who]!.length) note.textContent = `${k.COOKS[who]!.name} is waiting for a tool someone else holds.`;
      audio.play('cut');
      return;
    }
    state = deal(programs, state, who);
    given.push(who);
    audio.play('print');
    show();
  };
  const reset = () => {
    state = jar(3);
    given = [];
    show();
  };
  show();
  return {
    el: view.el,
    panel: note,
    score: () => (stuck(programs, state) ? 1 : Math.min(given.length, 3) / 6),
    async test() {
      if (stuck(programs, state)) return win;
      return fail(finished(programs, state) ? 'All three finished happily. Clear, and order the turns so that nobody can move.' : 'Somebody can still move.');
    },
    async solve() {
      reset();
      for (const who of [0, 1, 2]) {
        press(who);
        await pause(600);
      }
    },
    clear: reset,
    undo: () => {
      const before = given.slice(0, -1);
      reset();
      before.forEach(press);
    },
    keys: 'Keys: Tab or arrows to a program, Space to run a line, T check, Z undo, H hint.',
    save: () => undefined,
  };
};

export const ordering: StepDef['create'] = (context) => {
  const stored = saved(context.saved).first;
  const first = k.COOK_FIRST.map((t, i) => oneOf(k.COOKS[i]!.needs as readonly k.Tool[], Array.isArray(stored) ? stored[i] : null, t));
  let programs = first.map((t, i) => k.cookLines(i, t));
  let state = jar(3);
  const view = desk(theme, {}, (ctx) => {
    kitchen(ctx, programs, state);
    text(ctx, metal, 'CHANGE WHICH TOOL EACH ONE TAKES FIRST', 160, 162, { small: true, align: 'center' });
  });
  const selects = first.map((value, i) =>
    chooser(
      `${k.COOKS[i]!.name} takes first`,
      k.COOKS[i]!.needs.map((t) => [t, `the ${t}`] as const),
      value,
      (v) => {
        first[i] = v as k.Tool;
        changed();
      },
      false,
    ),
  );
  const changed = () => {
    programs = first.map((t, i) => k.cookLines(i, t));
    state = jar(3);
    context.changed();
  };
  const set = (next: readonly k.Tool[]) => {
    next.forEach((t, i) => {
      first[i] = t;
      selects[i]!.value = t;
    });
    changed();
  };
  return {
    el: view.el,
    panel: el('div', { className: 'stacked' }, ...k.COOKS.map((c, i) => field(`${c.name} takes first`, selects[i]!))),
    score: () => (k.tryOrder(first).fault ? 0 : 1),
    async test() {
      const tried = k.tryOrder(first);
      state = jar(3);
      for (const who of tried.turns ?? []) {
        state = deal(programs, state, who);
        audio.play('cut');
        await pause(350);
      }
      return tried.fault ? fail(tried.fault) : win;
    },
    async solve() {
      set(k.ORDER_ANSWER);
      await pause(600);
    },
    clear: () => set(k.COOK_FIRST),
    keys: 'Keys: Tab to a list, arrows to choose, T try, H hint.',
    save: () => ({ first }),
  };
};

// ---- Challenge: too little memory ----

export const swapping: StepDef['create'] = (context) => {
  let choices: number[] = [];
  const state = () => choices.reduce((s, out) => fetch(k.REQUESTS, s, out), fetch(k.REQUESTS, paging(k.SWAP_FRAMES)));
  const note = el('p', { className: 'now', attrs: { role: 'status' } });
  const view = desk(theme, {}, (ctx) => {
    const now = state();
    text(ctx, metal, 'PAGES THAT WILL BE ASKED FOR, IN ORDER', 8, 10, { small: true });
    k.REQUESTS.forEach((page, i) => {
      const x = 10 + i * 25;
      box(ctx, i === now.at ? light : mid, i < now.at ? mid : dark, x, 20, 22, 20);
      text(ctx, i < now.at ? metal : light, page, x + 11, 24, { scale: 2, align: 'center' });
      if (i === now.at) text(ctx, light, 'NOW', x + 11, 44, { small: true, align: 'center' });
    });
    text(ctx, metal, 'MEMORY HOLDS THREE', 160, 66, { small: true, align: 'center' });
    now.frames.forEach((page, f) => {
      const x = 76 + f * 60;
      box(ctx, light, mid, x, 76, 48, 40);
      text(ctx, light, page ?? '-', x + 24, 88, { scale: 3, align: 'center' });
    });
    text(ctx, metal, 'THE REST WAIT ON CARDS. FETCHING ONE IS SLOW.', 160, 128, { small: true, align: 'center' });
    text(ctx, light, `FETCHES SO FAR: ${now.loads}`, 160, 142, { scale: 2, align: 'center' });
    text(ctx, metal, now.at < k.REQUESTS.length ? 'PRESS A PAGE IN MEMORY TO SEND IT OUT' : 'ALL REQUESTS MET', 160, 166, { small: true, align: 'center' });
  });
  const show = () => {
    const now = state();
    note.textContent =
      now.at < k.REQUESTS.length ? `${k.REQUESTS[now.at]} is needed and memory is full. Which page goes?` : `All ${k.REQUESTS.length} requests met with ${now.loads} fetches.`;
    view.hot(
      now.at < k.REQUESTS.length
        ? now.frames.map((page, f) => ({ id: `frame${f}`, label: `Send page ${page} out`, x: 76 + f * 60, y: 76, w: 48, h: 40, run: () => press(f) }))
        : [],
    );
  };
  const press = (f: number) => {
    choices.push(f);
    audio.play('pick');
    show();
  };
  const reset = () => {
    choices = [];
    show();
  };
  show();
  return {
    el: view.el,
    panel: note,
    score: () => state().at / k.REQUESTS.length,
    async test() {
      const now = state();
      if (now.at < k.REQUESTS.length) return fail('There are still requests to meet.');
      if (now.loads > 7) return fail(`${now.loads} fetches. It can be done in 7. Look ahead before you choose.`);
      return win;
    },
    async solve() {
      reset();
      for (;;) {
        const now = state();
        if (now.at >= k.REQUESTS.length) break;
        const next = now.frames.map((p) => {
          const i = k.REQUESTS.indexOf(p as never, now.at);
          return i < 0 ? Infinity : i;
        });
        press(next.indexOf(Math.max(...next)));
        await pause(500);
      }
    },
    clear: reset,
    undo: () => (choices.pop(), show()),
    keys: 'Keys: Tab to a page, Space to send it out, T check, Z undo, H hint.',
    save: () => undefined,
  };
};
