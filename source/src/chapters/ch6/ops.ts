// Running the shop: packing the app into a box, meeting a live rush on rented machines, giving the
// phone and the website one door, and making a retry safe.
import { audio } from '../../engine/audio';
import { box, line, rect, text, type Ctx } from '../../engine/pixel';
import type { StepDef } from '../../engine/types';
import * as c from '../../sim/cloud';
import { desk } from '../ch3/desk';
import { fail, oneOf, pause, saved, win } from '../ch4/common';
import { BOX_ITEM, DATABASE_ITEM, DOOR_ITEM, MACHINE_ITEM, PHONE_ITEM, dark, drum, keysFor, light, mark, metal, mid, note, panelOf, small, sound, spot, theme, tile, walker } from './common';
import { CORAL, GRAPE, LEAF, SUN, mini } from './shop';

// ---- Pack the app ----

const PACK: Record<c.Packed, [string, string]> = {
  code: ['THE CODE', ''],
  library: ['LIBRARY 2.0', ''],
  settings: ['SETTINGS', ''],
  password: ['DATABASE', 'PASSWORD'],
  system: ['A WHOLE', 'OPERATING SYSTEM'],
};
const IN_BOX: Record<c.Packed, string> = { code: 'CODE', library: 'LIBRARY', settings: 'SETTINGS', password: 'PASSWORD', system: 'SYSTEM' };
const PACK_FAIL: Record<c.PackProblem, string> = {
  code: 'The box starts, and there is nothing inside to run.',
  library: 'The new machine only has an old library. Your code asks for something it lacks, and stops.',
  settings: 'The copy starts, but has no idea where the order book is.',
  password: 'It runs. But anyone who copies this box can read the database password inside it.',
  system: 'It runs, but each box is a whole computer: 40 seconds to start and only 2 to a machine.',
};

export const packing: StepDef['create'] = (context) => {
  /** Nothing is saved while the step is still being built. */
  let ready = false;
  const notify = () => void (ready && context.changed());
  const stored = saved(context.saved).inside;
  const inside = new Set<c.Packed>(Array.isArray(stored) ? c.PACKABLE.filter((p) => stored.includes(p)) : []);
  let started = 0;
  const status = note();
  const own = context.store.data.parts.monitor === 'own';

  const view = desk(theme, {}, (ctx) => {
    text(ctx, metal, 'PRESS WHAT GOES INSIDE THE BOX', 8, 6, { small: true });
    c.PACKABLE.forEach((p, i) => tile(ctx, 8, 14 + i * 24, 84, 21, PACK[p][0], inside.has(p), PACK[p][1]));
    text(ctx, metal, 'YOUR BOX', 138, 14, { small: true, align: 'center' });
    box(ctx, light, mid, 104, 22, 68, 92);
    c.PACKABLE.filter((p) => inside.has(p)).forEach((p, i) => {
      rect(ctx, p === 'password' ? CORAL : p === 'system' ? GRAPE : dark, 108, 26 + i * 17, 60, 15);
      text(ctx, light, IN_BOX[p], 138, 31 + i * 17, { small: true, align: 'center' });
    });
    text(ctx, metal, 'A NEW RENTED MACHINE', 248, 14, { small: true, align: 'center' });
    box(ctx, metal, dark, 184, 22, 128, 132);
    rect(ctx, mid, 188, 132, 120, 18);
    text(ctx, light, 'ITS OPERATING SYSTEM', 248, 136, { small: true, align: 'center' });
    text(ctx, metal, 'AND AN OLD LIBRARY 1.0', 248, 143, { small: true, align: 'center' });
    for (let i = 0; i < started; i++) {
      const x = 190 + (i % 2) * 60;
      const y = 92 - Math.floor(i / 2) * 38;
      const whole = inside.has('system');
      rect(ctx, whole ? GRAPE : mid, x, y, 56, 36);
      mini(ctx, x + 20, y + (whole ? 6 : 11), 0, inside.has('code') && inside.has('library'));
      if (whole) text(ctx, light, 'OWN SYSTEM', x + 28, y + 26, { small: true, align: 'center' });
    }
    if (started) text(ctx, light, `STARTS IN ${c.startSeconds(inside)} S. ${c.fits(inside)} FIT.`, 248, 160, { small: true, align: 'center' });
    text(ctx, metal, own ? 'YOUR CHAPTER 4 VIRTUAL MACHINE CARRIED A WHOLE SYSTEM' : 'A VIRTUAL MACHINE, AS IN CHAPTER 4, CARRIES A WHOLE SYSTEM', 8, 170, { small: true });
  });

  const spots = () =>
    view.hot(
      c.PACKABLE.map((p, i) =>
        spot(p, `Put in ${PACK[p].join(' ').trim().toLowerCase()}`, 8, 14 + i * 24, 84, 21, () => {
          if (!inside.delete(p)) inside.add(p);
          sound.pick();
          changed();
        }, inside.has(p)),
      ),
    );
  const changed = () => {
    started = 0;
    status.textContent = `${inside.size} thing(s) in the box.`;
    spots();
    notify();
  };
  const set = (next: readonly c.Packed[]) => {
    inside.clear();
    next.forEach((p) => inside.add(p));
    changed();
  };
  changed();

  ready = true;
  return {
    el: view.el,
    panel: panelOf(small('The box must start on any machine, fast and many to a machine, and give nothing away. Secrets can be handed in as it starts.'), status),
    testLabel: 'Start copies',
    score: () => (['code', 'library', 'settings'] as const).filter((p) => inside.has(p)).length / 4 + (inside.has('password') || inside.has('system') ? 0 : 0.25),
    async test() {
      for (let i = 1; i <= c.fits(inside); i++) {
        started = i;
        sound.tick();
        await pause(inside.has('system') ? 700 : 200);
      }
      const problem = c.packProblem(inside);
      return problem ? fail(PACK_FAIL[problem]) : win;
    },
    async solve() {
      set([]);
      for (const p of ['code', 'library', 'settings'] as const) {
        set([...inside, p]);
        await pause(350);
      }
    },
    clear: () => set([]),
    bench: [BOX_ITEM, MACHINE_ITEM],
    keys: keysFor('start copies'),
    save: () => ({ inside: [...inside] }),
  };
};

// ---- Meet the rush ----

const count = (n: unknown): number => (Number.isInteger(n) && (n as number) >= 0 && (n as number) <= c.SLOTS ? (n as number) : 0);

export const balancing: StepDef['create'] = (context) => {
  /** Nothing is saved while the step is still being built. */
  let ready = false;
  const notify = () => void (ready && context.changed());
  const stored = saved(context.saved);
  let setup: c.Setup = Array.isArray(stored.boxes)
    ? { boxes: Array.from({ length: c.MACHINES }, (_, i) => count((stored.boxes as unknown[])[i])), door: oneOf(['first', 'shared'] as const, stored.door, 'first'), checks: stored.checks === true }
    : c.newSetup();
  let moments: c.Moment[] = [];
  /** How far the rush has got. */
  let at = -1;
  const status = note();
  const copies = context.store.data.parts.copies === 'own';

  const view = desk(theme, {}, (ctx, time) => {
    const now = moments[at];
    const spent = c.cost(setup);
    text(ctx, spent > c.BUDGET ? SUN : metal, `RENT ${spent} OF ${c.BUDGET}`, 8, 6, { small: true });
    text(ctx, metal, `MACHINE ${c.MACHINE_COST} AN HOUR + ${c.BOX_COST} A BOX. A BOX TAKES ${c.PER_BOX} ORDERS.`, 312, 6, { small: true, align: 'right' });
    // The crowd at the door.
    rect(ctx, mid, 8, 16, 42, 96);
    text(ctx, light, 'DOOR', 29, 20, { small: true, align: 'center' });
    const crowd = now?.arriving ?? 0;
    for (let i = 0; i < crowd; i++) walker(ctx, 13 + (i % 3) * 12, 30 + Math.floor(i / 3) * 13 + (Math.floor(time / 200 + i) % 2), [SUN, light, metal][i % 3]!);
    for (let m = 0; m < c.MACHINES; m++) {
      const x = 62 + m * 86;
      const dead = now?.dead === m;
      box(ctx, dead ? CORAL : setup.boxes[m] ? metal : mid, dark, x, 16, 78, 96);
      text(ctx, dead ? SUN : metal, dead ? 'STOPPED!' : setup.boxes[m] ? `MACHINE ${m + 1}` : 'NOT RENTED', x + 39, 20, { small: true, align: 'center' });
      for (let b = 0; b < c.SLOTS; b++) {
        const y = 28 + b * 20;
        if (b >= setup.boxes[m]!) {
          rect(ctx, mid, x + 6, y + 8, 66, 1);
          continue;
        }
        mini(ctx, x + 6, y + 2, time, !dead, dead ? CORAL : GRAPE);
        const queue = now?.queues[m]?.[b] ?? 0;
        for (let q = 0; q < c.QUEUE; q++) rect(ctx, q < queue ? SUN : mid, x + 28 + q * 14, y + 5, 11, 9);
      }
      tile(ctx, x, 115, 37, 13, '- BOX');
      tile(ctx, x + 41, 115, 37, 13, '+ BOX');
    }
    tile(ctx, 8, 132, 150, 14, setup.door === 'first' ? 'ALL TO THE FIRST BOX' : 'EACH TO THE LEAST BUSY', setup.door === 'shared');
    tile(ctx, 162, 132, 150, 14, setup.checks ? 'SKIP BOXES THAT DO NOT ANSWER' : 'DOOR DOES NOT CHECK THE BOXES', setup.checks);
    // The lunch rush, moment by moment: who came, and who was turned away.
    c.CROWD.forEach((n, t) => {
      const x = 68 + t * 9;
      rect(ctx, t <= at ? metal : mid, x, 176 - n, 7, n);
      const lost = t <= at ? moments[t]!.lost : 0;
      if (lost) rect(ctx, CORAL, x, 176 - Math.min(n, lost), 7, Math.min(n, lost));
      if (t === c.DIES_AT) line(ctx, SUN, x - 1, 150, x - 1, 176);
    });
    const so = moments.slice(0, at + 1);
    text(ctx, metal, 'THE RUSH', 8, 153, { small: true });
    text(ctx, light, `SERVED ${so.reduce((s, m) => s + m.served, 0)}`, 8, 162, { small: true });
    text(ctx, c.lostIn(so) ? SUN : light, `LOST ${c.lostIn(so)}`, 8, 170, { small: true });
    text(ctx, metal, copies ? 'YOUR 2004 LESSON:' : 'THE LESSON OF 2004:', 312, 153, { small: true, align: 'right' });
    text(ctx, metal, 'PLAN FOR ONE', 312, 161, { small: true, align: 'right' });
    text(ctx, metal, 'TO DIE', 312, 169, { small: true, align: 'right' });
  });

  const changed = () => {
    moments = [];
    at = -1;
    status.textContent = `Machines: ${setup.boxes.map((n) => `${n} box(es)`).join(', ')}. Rent ${c.cost(setup)} of ${c.BUDGET}.`;
    notify();
  };
  const add = (m: number, by: number) => {
    const boxes = [...setup.boxes];
    const next = boxes[m]! + by;
    if (next < 0 || next > c.SLOTS) return void (status.textContent = next < 0 ? 'That machine is already empty.' : 'That machine is full.');
    boxes[m] = next;
    setup = { ...setup, boxes };
    by > 0 ? sound.pick() : sound.cut();
    changed();
  };
  view.hot([
    ...Array.from({ length: c.MACHINES }, (_, m) => [
      spot(`less${m}`, `Remove a box from machine ${m + 1}`, 62 + m * 86, 115, 37, 13, () => add(m, -1)),
      spot(`more${m}`, `Add a box to machine ${m + 1}`, 103 + m * 86, 115, 37, 13, () => add(m, 1)),
    ]).flat(),
    spot('door', 'How the door shares out orders', 8, 132, 150, 14, () => {
      setup = { ...setup, door: setup.door === 'first' ? 'shared' : 'first' };
      sound.pick();
      changed();
    }),
    spot('checks', 'Check which boxes answer', 162, 132, 150, 14, () => {
      setup = { ...setup, checks: !setup.checks };
      sound.pick();
      changed();
    }),
  ]);
  changed();

  ready = true;
  return {
    el: view.el,
    panel: panelOf(small('The yellow line marks where one machine stops, and it will be your busiest. A few lost orders in that moment are forgivable.'), status),
    testLabel: 'Open the doors',
    score: () => Math.max(0, 1 - c.lostIn(c.rush(setup)) / 60) * 0.8 + (c.cost(setup) <= c.BUDGET ? 0.2 : 0),
    async test() {
      moments = c.rush(setup);
      for (at = 0; at < moments.length; at++) {
        audio.play(moments[at]!.lost ? 'buzz' : 'tick');
        await pause(260);
      }
      at = moments.length - 1;
      const lost = c.lostIn(moments);
      status.textContent = `Lost ${lost} order(s). Rent ${c.cost(setup)} of ${c.BUDGET}.`;
      if (lost > c.PATIENCE) {
        const dead = c.doomed(setup) + 1;
        const before = c.lostIn(moments.slice(0, c.DIES_AT));
        if (setup.door === 'first' && setup.boxes.reduce((a, b) => a + b, 0) > 1) return fail(`Everyone queued at one box while the others sat idle. ${lost} orders were lost.`);
        if (before > c.PATIENCE) return fail(`The boxes could not keep up as the crowd grew. ${lost} orders were lost.`);
        if (!setup.checks) return fail(`Machine ${dead} stopped, and the door kept sending people to it. ${lost} orders were lost.`);
        return fail(`When machine ${dead} stopped, the boxes left could not keep up. ${lost} orders were lost.`);
      }
      if (c.cost(setup) > c.BUDGET) return fail(`Nearly everyone was served, but the rent is ${c.cost(setup)} and the shop has ${c.BUDGET} an hour.`);
      return win;
    },
    async solve() {
      setup = c.newSetup();
      changed();
      for (const m of [1, 2, 0, 1, 2, 0, 1, 2]) {
        add(m, 1);
        await pause(150);
      }
      setup = { ...setup, door: 'shared', checks: true };
      changed();
      await pause(300);
    },
    clear: () => {
      setup = c.newSetup();
      changed();
    },
    bench: [DOOR_ITEM, BOX_ITEM, MACHINE_ITEM],
    keys: keysFor('open'),
    save: () => ({ boxes: [...setup.boxes], door: setup.door, checks: setup.checks }),
  };
};

// ---- One kitchen, two doors ----

const DOOR_FAIL: Record<c.DoorProblem, string> = {
  'phone-key': 'The phone app now carries the database password. Anyone can dig it out and read every order.',
  'web-key': 'The website writes straight to the database, past every check the API makes.',
  'old-apps': 'Penn now closes at four. Phones that never updated still take orders at midnight.',
  'two-copies': 'On Friday Penn stays open until six. The API knows, but old phones still say closed at four. Two copies of a rule drift apart.',
};

export const doors: StepDef['create'] = (context) => {
  /** Nothing is saved while the step is still being built. */
  let ready = false;
  const notify = () => void (ready && context.changed());
  const stored = saved(context.saved);
  let now: c.Doors = {
    web: oneOf(['api', 'database'] as const, stored.web, 'database'),
    phone: oneOf(['api', 'database'] as const, stored.phone, 'database'),
    rule: oneOf(['api', 'apps', 'both'] as const, stored.rule, 'apps'),
  };
  let tried = false;
  const status = note();

  const view = desk(theme, {}, (ctx) => {
    text(ctx, metal, 'PRESS AN APP TO MOVE ITS WIRE. PRESS THE RULE TO MOVE IT.', 8, 6, { small: true });
    const apps = [['web', 'THE WEBSITE', 26], ['phone', 'THE PHONE APP', 92]] as const;
    for (const [id, name, y] of apps) {
      const direct = now[id] === 'database';
      line(ctx, direct ? SUN : LEAF, 90, y + 20, direct ? 252 : 134, direct ? 78 : 66, 2);
      tile(ctx, 8, y, 82, 40, name, false, direct ? 'USES DATABASE' : 'ASKS THE API');
      if (direct) rect(ctx, CORAL, 14, y + 31, 70, 7), text(ctx, light, 'HOLDS PASSWORD', 49, y + 32, { small: true, align: 'center' });
      if (now.rule !== 'api') rect(ctx, GRAPE, 14, y + 2, 70, 7), text(ctx, light, 'CLOSES AT 4', 49, y + 3, { small: true, align: 'center' });
    }
    box(ctx, metal, mid, 134, 40, 60, 56);
    text(ctx, light, 'THE API', 164, 48, { small: true, align: 'center' });
    text(ctx, metal, 'CHECKS EVERY', 164, 58, { small: true, align: 'center' });
    text(ctx, metal, 'REQUEST', 164, 65, { small: true, align: 'center' });
    if (now.rule !== 'apps') rect(ctx, GRAPE, 139, 80, 50, 9), text(ctx, light, 'CLOSES AT 4', 164, 82, { small: true, align: 'center' });
    line(ctx, LEAF, 194, 68, 252, 78, 2);
    drum(ctx, 252, 52, 52, 60);
    text(ctx, light, 'DATABASE', 278, 79, { small: true, align: 'center' });
    tile(ctx, 96, 146, 128, 22, 'CLOSING TIME CHECKED', now.rule === 'api', { api: 'ONCE, BY THE API', apps: 'BY EACH APP', both: 'BY THE APPS AND THE API' }[now.rule]);
    if (tried) mark(ctx, 156, 112, c.doorProblem(now) === null);
  });

  const changed = () => {
    tried = false;
    status.textContent = `Website: ${now.web === 'api' ? 'asks the API' : 'uses the database'}. Phone: ${now.phone === 'api' ? 'asks the API' : 'uses the database'}. Rule: ${{ api: 'in the API', apps: 'in each app', both: 'in the apps and in the API' }[now.rule]}.`;
    notify();
  };
  const flip = (next: c.Doors) => {
    now = next;
    sound.pick();
    changed();
  };
  const other = (r: c.Reaches): c.Reaches => (r === 'api' ? 'database' : 'api');
  view.hot([
    spot('web', 'Move the website’s wire', 8, 26, 82, 40, () => flip({ ...now, web: other(now.web) })),
    spot('phone', 'Move the phone app’s wire', 8, 92, 82, 40, () => flip({ ...now, phone: other(now.phone) })),
    spot('rule', 'Move the closing time rule', 96, 146, 128, 22, () => flip({ ...now, rule: ({ apps: 'both', both: 'api', api: 'apps' } as const)[now.rule] })),
  ]);
  changed();

  ready = true;
  return {
    el: view.el,
    panel: panelOf(small('A phone app lives on other people’s telephones. Anything inside it can be dug out, and some are never updated.'), status),
    testLabel: 'Close at four',
    score: () => (now.web === 'api' ? 0.33 : 0) + (now.phone === 'api' ? 0.34 : 0) + (now.rule === 'api' ? 0.33 : 0),
    async test() {
      tried = true;
      sound.print();
      await pause(500);
      const problem = c.doorProblem(now);
      return problem ? fail(DOOR_FAIL[problem]) : win;
    },
    async solve() {
      for (const next of [{ ...now, phone: 'api' }, { ...now, phone: 'api', web: 'api' }, { phone: 'api', web: 'api', rule: 'api' }] as const) {
        flip(next);
        await pause(400);
      }
    },
    clear: () => flip(c.oldDoors()),
    bench: [PHONE_ITEM, DATABASE_ITEM],
    keys: keysFor('close at four'),
    save: () => ({ ...now }),
  };
};

// ---- A phone that loses its signal ----

export const retrying: StepDef['create'] = (context) => {
  /** Nothing is saved while the step is still being built. */
  let ready = false;
  const notify = () => void (ready && context.changed());
  const stored = saved(context.saved);
  /** Waiting for an answer that may never come is no better than giving up. */
  let waits = stored.again !== true && stored.waits === true;
  const rules: c.Retry = { again: stored.again === true, same: stored.same === true, remembers: stored.remembers === true };
  /** Cakes baked for each customer shown so far. */
  let baked: number[] = [];
  let moving: { customer: number; at: number; broke: boolean; back: boolean } | null = null;
  const status = note();
  const own = context.store.data.parts.packets === 'own';

  const view = desk(theme, {}, (ctx: Ctx) => {
    text(ctx, metal, 'SILENCE CAN MEAN THE ORDER WAS LOST, OR ONLY THE YES WAS.', 8, 6, { small: true });
    tile(ctx, 8, 14, 98, 22, 'NO ANSWER? THE APP', rules.again, rules.again ? 'SENDS AGAIN' : waits ? 'WAITS FOR EVER' : 'GIVES UP');
    tile(ctx, 111, 14, 98, 22, 'EACH TRY CARRIES', rules.same, rules.same ? 'THE SAME NUMBER' : 'A NEW NUMBER');
    tile(ctx, 214, 14, 98, 22, 'THE KITCHEN', rules.remembers, rules.remembers ? 'SKIPS SEEN NUMBERS' : 'BAKES EVERY ORDER');
    text(ctx, metal, 'PHONE', 20, 44, { small: true, align: 'center' });
    text(ctx, metal, 'THE TUNNEL', 160, 44, { small: true, align: 'center' });
    text(ctx, metal, 'CAKES BAKED', 312, 44, { small: true, align: 'right' });
    c.JOURNEYS.forEach((journey, i) => {
      const y = 52 + i * 22;
      box(ctx, metal, dark, 14, y, 12, 18);
      walker(ctx, 17, y + 4);
      rect(ctx, mid, 34, y + 2, 208, 14);
      // What the signal does to each try.
      journey.forEach((t, k) => {
        const words = t === 'ok' ? 'GETS THROUGH' : t === 'no-send' ? 'ORDER LOST' : 'YES LOST';
        text(ctx, t === 'ok' ? metal : SUN, `${k + 1}: ${words}`, 40 + k * 68, y + 7, { small: true });
      });
      const n = baked[i];
      if (n === undefined) return;
      for (let k = 0; k < n; k++) rect(ctx, SUN, 252 + k * 14, y + 7, 11, 8), rect(ctx, CORAL, 256 + k * 14, y + 4, 3, 3);
      text(ctx, light, String(n), 302, y + 7, { small: true });
      mark(ctx, 308, y + 4, n === 1);
    });
    if (moving) {
      const y = 52 + moving.customer * 22;
      const x = moving.back ? 232 - moving.at * 190 : 42 + moving.at * 190;
      rect(ctx, moving.broke ? CORAL : light, x, y + 1, 9, 6);
    }
    text(ctx, metal, own ? 'YOU BUILT RESENDING IN CHAPTER 5' : 'CHAPTER 5 RESENDS UNANSWERED PACKETS', 8, 168, { small: true });
  });

  const spots = () =>
    view.hot(
      (
        [
          ['again', 'What the app does when no answer comes', 8],
          ['same', 'What number each try carries', 111],
          ['remembers', 'Whether the kitchen remembers numbers', 214],
        ] as const
      ).map(([id, label, x]) =>
        spot(id, label, x, 14, 98, 22, () => {
          // Three ways to deal with silence, one after another.
          if (id === 'again') [rules.again, waits] = rules.again ? [false, false] : waits ? [true, false] : [false, true];
          else rules[id] = !rules[id];
          sound.pick();
          changed();
        }, rules[id]),
      ),
    );
  const changed = () => {
    baked = [];
    moving = null;
    status.textContent = `${rules.again ? 'Sends again' : waits ? 'Waits for ever' : 'Gives up'}, ${rules.same ? 'same number' : 'new number'}, kitchen ${rules.remembers ? 'remembers' : 'forgets'}.`;
    spots();
    notify();
  };
  const set = (next: c.Retry) => {
    Object.assign(rules, next);
    waits = false;
    changed();
  };
  changed();

  ready = true;
  return {
    el: view.el,
    panel: panelOf(small('Five people order one cake each while their train goes through a tunnel. Each should get exactly one.'), status),
    testLabel: 'Send the orders',
    score: () => c.JOURNEYS.filter((j) => c.cakesFor(rules, j) === 1).length / c.JOURNEYS.length,
    async test() {
      baked = [];
      for (const [i, journey] of c.JOURNEYS.entries()) {
        for (const t of rules.again ? journey : journey.slice(0, 1)) {
          for (const back of [false, true]) {
            if (back && t === 'no-send') break;
            const broke = back ? t === 'no-answer' : t === 'no-send';
            for (let step = 0; step <= 1; step += 0.25) {
              moving = { customer: i, at: broke ? step / 2 : step, broke: broke && step > 0.5, back };
              await pause(28);
            }
          }
        }
        moving = null;
        baked[i] = c.cakesFor(rules, journey);
        audio.play(baked[i] === 1 ? 'tick' : 'fail');
        await pause(150);
      }
      const bad = baked.findIndex((n) => n !== 1);
      if (bad < 0) return win;
      if (baked[bad] === 0) return fail(`Customer ${bad + 1} gets no cake: the order was lost on the way, and the app ${waits ? 'is still waiting for an answer to it' : 'gave up'}.`);
      const why = rules.same ? 'the kitchen baked it again' : 'the new number made it look like a new order';
      return fail(`Customer ${bad + 1} gets ${baked[bad]} cakes and pays for each. The yes was lost, so the app sent again, and ${why}.`);
    },
    async solve() {
      set({ again: false, same: false, remembers: false });
      for (const next of [{ again: true }, { same: true }, { remembers: true }]) {
        set({ ...rules, ...next });
        await pause(400);
      }
    },
    clear: () => set({ again: false, same: false, remembers: false }),
    bench: [PHONE_ITEM, DATABASE_ITEM],
    keys: keysFor('send'),
    save: () => ({ ...rules, waits }),
  };
};
