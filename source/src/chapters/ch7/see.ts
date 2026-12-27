// Seeing: a rule of pixels that fails on new handwriting, one neuron that learns from examples, and
// text cut into pieces.
import { audio } from '../../engine/audio';
import { disc, rect, text, type Ctx } from '../../engine/pixel';
import type { StepDef } from '../../engine/types';
import * as d from '../../sim/digits';
import * as m from '../../sim/mind';
import { desk } from '../ch3/desk';
import { fail, pause, saved, win } from '../ch4/common';
import { NEURON_ITEM, PIECE_ITEM, SLIP_ITEM, STACK_ITEM, WEIGHT_ITEM, dark, keysFor, label, light, metal, mid, note, notifier, panelOf, paper, slips, small, sound, spot, theme } from './common';
import { HONEY, ROSE, TEAL } from './shop';

const good = (marks: readonly boolean[]) => marks.filter(Boolean).length;

// ---- Write a rule ----

const GRID = { x: 8, y: 22, size: 12 };

export const ruling: StepDef['create'] = (context) => {
  const notify = notifier(context);
  const stored = saved(context.saved).rule;
  let rule: number[] = Array.from({ length: d.CELLS }, (_, i) => (Array.isArray(stored) && [1, -1].includes(stored[i] as number) ? (stored[i] as number) : 0));
  /** The slip shown faintly under the rule. */
  let under = 0;
  let morning: boolean[] = [];
  let afternoon: boolean[] = [];
  const status = note();

  const view = desk(theme, {}, (ctx) => {
    label(ctx, 'YOUR RULE FOR A 3', GRID.x, 6);
    label(ctx, 'PRESS A SQUARE TO CHANGE IT', GRID.x, 13);
    const ink = d.MORNING[under]!.ink;
    rect(ctx, mid, GRID.x, GRID.y, 121, 121);
    rule.forEach((r, i) => {
      const x = GRID.x + 1 + (i % d.SIDE) * GRID.size;
      const y = GRID.y + 1 + Math.floor(i / d.SIDE) * GRID.size;
      rect(ctx, ink[i] ? (ink[i] === 1 ? '#8d86ad' : '#b9b3d2') : light, x, y, 11, 11);
      if (r > 0) (rect(ctx, HONEY, x, y, 11, 11), rect(ctx, dark, x + 2, y + 2, 7, 7));
      if (r < 0) (rect(ctx, HONEY, x, y, 11, 11), rect(ctx, light, x + 2, y + 2, 7, 7));
    });
    rect(ctx, HONEY, 8, 149, 11, 11);
    rect(ctx, dark, 10, 151, 7, 7);
    label(ctx, 'MUST HAVE INK', 23, 152);
    rect(ctx, HONEY, 8, 163, 11, 11);
    rect(ctx, light, 10, 165, 7, 7);
    label(ctx, 'MUST BE BARE', 23, 166);
    label(ctx, 'THE MORNING POST: PRESS ONE TO SEE IT', 140, 6);
    d.MORNING.forEach((s, i) => {
      const x = 140 + (i % 4) * 43;
      const y = 15 + Math.floor(i / 4) * 34;
      if (i === under) rect(ctx, HONEY, x - 2, y - 2, 24, 24);
      paper(ctx, s.ink, x, y, 2);
      label(ctx, s.digit === 3 ? 'A 3' : 'NOT', x + 23, y + 2);
      if (morning[i] !== undefined) {
        rect(ctx, morning[i] ? TEAL : ROSE, x + 23, y + 11, 15, 8);
        label(ctx, morning[i] ? 'OK' : 'NO', x + 27, y + 13, 'left', light);
      }
    });
    label(ctx, afternoon.length ? `THE AFTERNOON POST: ${good(afternoon)} OF ${d.AFTERNOON.length} RIGHT` : 'THE AFTERNOON POST HAS NOT COME YET', 140, 88);
    if (afternoon.length) slips(ctx, d.AFTERNOON.slice(0, afternoon.length).map((s) => s.ink), afternoon, 141, 98, 13);
  });

  const changed = () => {
    morning = [];
    afternoon = [];
    status.textContent = `Squares in your rule: ${rule.filter(Boolean).length}.`;
    spots();
    notify();
  };
  const say = (r: number) => (r > 0 ? 'must have ink' : r < 0 ? 'must be bare' : 'not looked at');
  const spots = () =>
    view.hot([
      ...rule.map((r, i) =>
        spot(`c${i}`, `Row ${Math.floor(i / d.SIDE) + 1}, column ${(i % d.SIDE) + 1}: ${say(r)}`, GRID.x + 1 + (i % d.SIDE) * GRID.size, GRID.y + 1 + Math.floor(i / d.SIDE) * GRID.size, 11, 11, () => {
          rule[i] = r === 0 ? 1 : r === 1 ? -1 : 0;
          sound.pick();
          changed();
        }),
      ),
      ...d.MORNING.map((s, i) =>
        spot(`m${i}`, `Look at slip ${i + 1}, ${s.digit === 3 ? 'a 3' : `a ${s.digit}, not a 3`}`, 140 + (i % 4) * 43, 15 + Math.floor(i / 4) * 34, 40, 20, () => {
          under = i;
          sound.tick();
          spots();
        }, under === i),
      ),
    ]);
  changed();

  return {
    el: view.el,
    panel: panelOf(small('Press once for “must have ink”, twice for “must be bare”. A slip is read as a 3 only if every marked square agrees.'), status),
    score: () => good(d.rightByRule(rule, d.MORNING)) / d.MORNING.length,
    async test() {
      const all = d.rightByRule(rule, d.MORNING);
      morning = [];
      afternoon = [];
      for (const ok of all) {
        morning = [...morning, ok];
        sound.tick();
        await pause(140);
      }
      const bad = all.indexOf(false);
      if (bad >= 0) {
        under = bad;
        spots();
        const s = d.MORNING[bad]!;
        return fail(s.digit === 3 ? `Slip ${bad + 1} is a 3, and your rule turned it away. It is under your rule now.` : `Slip ${bad + 1} is a ${s.digit}, and your rule called it a 3. It is under your rule now.`);
      }
      await pause(500);
      const late = d.rightByRule(rule, d.AFTERNOON);
      for (let i = 4; i <= late.length; i += 4) {
        afternoon = late.slice(0, i);
        sound.tick();
        await pause(120);
      }
      status.textContent = `Morning: all right. Afternoon: ${good(late)} of ${late.length} right.`;
      return win;
    },
    async solve() {
      rule = d.exampleRule();
      changed();
      await pause(600);
    },
    clear: () => {
      rule = rule.map(() => 0);
      changed();
    },
    bench: [SLIP_ITEM],
    keys: keysFor('open the post'),
    save: () => ({ rule: [...rule] }),
  };
};

// ---- One neuron ----

const HAND: Record<d.Hand, string> = { neat: 'NEAT', leaning: 'LEANING', small: 'SMALL', shaky: 'SHAKY' };
const stackAt = (i: number) => ({ x: 8 + (i % 4) * 50, y: [22, 57, 95][Math.floor(i / 4)]!, w: 47, h: 27 });

export const learning: StepDef['create'] = (context) => {
  const notify = notifier(context);
  const stored = saved(context.saved).stacks;
  const chosen = new Set<string>(Array.isArray(stored) ? d.STACKS.map((s) => s.id).filter((id) => stored.includes(id)).slice(0, d.TIME_FOR) : []);
  let neuron = d.newNeuron();
  let marks: boolean[] = [];
  /** The slip being shown right now. */
  let showing: d.Example | null = null;
  const status = note();
  const own = context.store.data.parts.adder8 === 'own';

  const weights = (ctx: Ctx, x: number, y: number) => {
    rect(ctx, mid, x - 1, y - 1, 92, 92);
    const most = Math.max(0.4, ...neuron.weights.map(Math.abs));
    neuron.weights.forEach((w, i) => {
      const cx = x + (i % d.SIDE) * 9;
      const cy = y + Math.floor(i / d.SIDE) * 9;
      rect(ctx, dark, cx, cy, 8, 8);
      const size = Math.round((Math.abs(w) / most) * 4) * 2;
      if (!size) return;
      const at = 4 - size / 2;
      rect(ctx, w > 0 ? HONEY : ROSE, cx + at, cy + at, size, size);
      if (w < 0 && size > 2) rect(ctx, dark, cx + at + 1, cy + at + 1, size - 2, size - 2);
    });
  };

  const view = desk(theme, { neuron: { x: 219, y: 21, w: 92, h: 92, name: 'NEURON', inside: true } }, (ctx) => {
    label(ctx, `PICK UP TO ${d.TIME_FOR} STACKS TO LEARN FROM. YOU HAVE ${chosen.size}.`, 8, 5);
    label(ctx, 'SORTED AS 3', 8, 15);
    label(ctx, 'SORTED AS NOT 3', 8, 50);
    label(ctx, 'MORE STACKS', 8, 86);
    d.STACKS.forEach((s, i) => {
      const { x, y, w, h } = stackAt(i);
      const on = chosen.has(s.id);
      rect(ctx, on ? HONEY : mid, x, y, w, h);
      if (on) rect(ctx, dark, x + 1, y + 1, w - 2, h - 2);
      for (let k = 0; k < 3; k++) paper(ctx, s.slips[k]!.ink, x + 4 + k * 14, y + 4, 1);
      const words = i < 8 ? HAND[s.hand] : i < 10 ? '3, NEAT' : s.slips[0]!.three ? "TOM'S 3S" : 'TOM: NOT 3';
      label(ctx, words, x + w / 2, y + 18, 'center', light);
    });
    label(ctx, 'ITS 100 WEIGHTS', 265, 13, 'center');
    weights(ctx, 220, 22);
    if (showing) {
      paper(ctx, showing.ink, 220, 115, 1);
      const sum = d.total(neuron, showing.ink);
      label(ctx, `SUM ${sum > 0 ? '+' : '-'}${Math.abs(sum).toFixed(1)}: ${sum > 0 ? 'A 3' : 'NOT'}`, 234, 118, 'left', light);
    } else label(ctx, own ? 'ADDED UP BY YOUR ADDER' : 'INK × WEIGHT, ADDED UP', 265, 118, 'center');
    label(ctx, marks.length ? `THE AFTERNOON POST: ${good(marks)} OF ${d.AFTERNOON.length} RIGHT. GOAL: ${d.PASS}` : `THE SAME AFTERNOON POST IS WAITING. GOAL: ${d.PASS} OF ${d.AFTERNOON.length}`, 8, 131);
    slips(ctx, d.AFTERNOON.map((s) => s.ink), marks, 9, 143, 24, 12);
  });

  const spots = () =>
    view.hot(
      d.STACKS.map((s, i) => {
        const { x, y, w, h } = stackAt(i);
        const words = `${s.id.includes('tom') ? 'Old Tom’s stack, sorted without glasses' : `${HAND[s.hand].toLowerCase()} hand`}, sorted as ${s.slips[0]!.three ? '3' : 'not 3'}`;
        return spot(s.id, words, x, y, w, h, () => {
          if (!chosen.delete(s.id)) {
            if (chosen.size >= d.TIME_FOR) return void (status.textContent = `There is only time for ${d.TIME_FOR}. Put one back first.`);
            chosen.add(s.id);
          }
          sound.pick();
          changed();
        }, chosen.has(s.id));
      }),
    );
  const changed = () => {
    neuron = d.newNeuron();
    marks = [];
    showing = null;
    status.textContent = `${chosen.size} of ${d.TIME_FOR} stacks chosen.`;
    spots();
    notify();
  };
  changed();

  return {
    el: view.el,
    panel: panelOf(small('Solid squares count for a 3, hollow ones against. It starts knowing nothing, and nobody types in a rule.'), status),
    score: () => {
      const kinds = d.STACKS.slice(0, 8).filter((s) => chosen.has(s.id)).length;
      return kinds / 8;
    },
    async test() {
      neuron = d.newNeuron();
      marks = [];
      const examples = d.dealt(chosen);
      for (let r = 0; r < d.ROUNDS && examples.length; r++) {
        // The first round goes slip by slip, so each lesson can be seen.
        for (const [i, e] of examples.entries()) {
          if (r === 0 && i < 24) {
            showing = e;
            await pause(60);
          }
          d.teach(neuron, e);
        }
        showing = examples[(r * 7) % examples.length]!;
        sound.tick();
        await pause(45);
      }
      showing = null;
      const all = d.rightByNeuron(neuron);
      for (let i = 6; i <= all.length; i += 6) {
        marks = all.slice(0, i);
        await pause(70);
      }
      const n = good(all);
      status.textContent = `${n} of ${all.length} right.`;
      const problem = d.neuronProblem(chosen);
      if (!problem) return win;
      if (problem === 'nothing') return fail('It has seen no examples, so it knows nothing. Pick some stacks.');
      if (problem === 'one-sided') return fail(`${n} right. It only ever saw one answer, so it gives that answer to everything.`);
      if (problem === 'labels') return fail(`${n} right. Look closely at Old Tom’s stacks: some are sorted wrong, and it learned his mistakes.`);
      const missed = d.HANDS.map((h) => [h, d.AFTERNOON.filter((s, i) => s.hand === h && !all[i]).length] as const).reduce((a, b) => (b[1] > a[1] ? b : a));
      return fail(`${n} right, and ${d.PASS} needed. It stumbles most on ${missed[0]} writing. Has it seen enough of every hand?`);
    },
    async solve() {
      chosen.clear();
      for (const s of d.STACKS.slice(0, 8)) {
        chosen.add(s.id);
        changed();
        await pause(160);
      }
    },
    clear: () => {
      chosen.clear();
      changed();
    },
    demo: (on) => {
      const e = d.STACKS[0]!.slips[1]!;
      if (on) {
        for (let i = 0; i < 3; i++) d.teach(neuron, e);
        showing = e;
      } else changed();
    },
    spotlight: view.spotlight,
    bench: [SLIP_ITEM, STACK_ITEM, NEURON_ITEM, WEIGHT_ITEM],
    keys: keysFor('learn'),
    save: () => ({ stacks: [...chosen] }),
  };
};

// ---- Cut text into pieces ----

const shown = (piece: string) => piece.replaceAll(' ', '');

export const pieces: StepDef['create'] = (context) => {
  const notify = notifier(context);
  let pairs: m.Pair[] = [];
  const stored = saved(context.saved).pairs;
  if (Array.isArray(stored)) {
    for (const p of stored.slice(0, m.FUSINGS)) if (Array.isArray(p) && typeof p[0] === 'string' && typeof p[1] === 'string' && p[0] && p[1]) pairs.push([p[0], p[1]]);
  }
  let tried = false;
  const status = note();
  const wide = (piece: string) => piece.length * 6 + 3;
  const rowAt = (l: number) => 18 + l * 23;

  /** One line of pieces as little blocks. A space shows as a dot on the line. */
  const row = (ctx: Ctx, list: readonly string[], x: number, y: number, h: number) => {
    let left = x;
    for (const p of list) {
      rect(ctx, p.length > 1 ? light : mid, left, y, wide(p) - 1, h);
      if (p.length > 1) rect(ctx, HONEY, left, y + h - 2, wide(p) - 1, 2);
      text(ctx, p.length > 1 ? dark : light, p, left + 1, y + 3);
      [...p].forEach((c, i) => c === ' ' && rect(ctx, p.length > 1 ? '#8d86ad' : metal, left + 3 + i * 6, y + 7, 2, 2));
      left += wide(p);
    }
  };

  const view = desk(theme, { first: { x: 7, y: 17, w: 236, h: 16, name: 'PIECES', tag: { x: 250, y: 20 } } }, (ctx) => {
    label(ctx, 'PRESS A PIECE TO JOIN IT TO THE NEXT ONE, EVERYWHERE AT ONCE', 8, 6);
    m.LINES.forEach((l, i) => row(ctx, m.cut(l, pairs), 8, rowAt(i), 14));
    const n = m.countPieces(pairs);
    label(ctx, 'JOINS LEFT', 312, 18 + 20, 'right');
    for (let i = 0; i < m.FUSINGS; i++) disc(ctx, i < m.FUSINGS - pairs.length ? HONEY : mid, 309 - i * 8, 49, 3);
    label(ctx, 'PIECES', 312, 62, 'right');
    text(ctx, n <= m.MOST_PIECES ? HONEY : light, String(n), 312, 70, { scale: 2, align: 'right' });
    label(ctx, `GOAL ${m.MOST_PIECES}`, 312, 88, 'right');
    label(ctx, 'YOUR PIECES, IN THE ORDER YOU MADE THEM', 8, 112);
    let x = 8;
    pairs.forEach(([a, b]) => {
      row(ctx, [a + b], x, 120, 13);
      x += wide(a + b) + 4;
    });
    if (tried) {
      label(ctx, 'TWO NEW WORDS ARRIVE. EACH PIECE COSTS THE SAME TO READ.', 8, 142);
      m.TRY_WORDS.forEach((w, i) => {
        const cut = m.cut(w, pairs);
        const left = 8 + i * 156;
        row(ctx, cut, left, 151, 14);
        label(ctx, `COSTS ${cut.length}`, left, 169, 'left', cut.length > 4 ? HONEY : light);
      });
    }
  });

  const spots = () =>
    view.hot(
      m.LINES.flatMap((l, i) => {
        const list = m.cut(l, pairs);
        let left = 8;
        return list.map((p, k) => {
          const x = left;
          left += wide(p);
          const next = list[k + 1];
          const name = (q: string) => (q === ' ' ? 'space' : q.trim() === q ? q : `${shown(q)} with space`);
          return spot(`p${i}-${k}`, next === undefined ? `${name(p)}, the last piece` : `Join ${name(p)} to ${name(next)}`, x, rowAt(i), wide(p) - 1, 14, () => next !== undefined && join(p, next));
        });
      }),
    );
  const changed = (words?: string) => {
    tried = false;
    status.textContent = words ?? `${m.countPieces(pairs)} pieces, ${m.FUSINGS - pairs.length} joins left.`;
    spots();
    notify();
  };
  const join = (a: string, b: string) => {
    if (pairs.length >= m.FUSINGS) return void (status.textContent = 'No joins left. Undo one to try another.');
    const before = m.countPieces(pairs);
    pairs = [...pairs, [a, b]];
    sound.pick();
    changed(`Joined in ${before - m.countPieces(pairs)} place(s). ${m.countPieces(pairs)} pieces now.`);
  };
  changed();

  return {
    el: view.el,
    panel: panelOf(small('One join works in every line at once. A dot marks a space.'), status),
    score: () => Math.min(1, (m.countPieces([]) - m.countPieces(pairs)) / (m.countPieces([]) - m.MOST_PIECES)),
    async test() {
      const n = m.countPieces(pairs);
      if (n > m.MOST_PIECES) {
        if (!pairs.length) return fail(`Every letter is its own piece: ${n} of them. Join two that often stand together.`);
        const saves = pairs.map((p, i) => [p, m.countPieces(pairs.slice(0, i)) - m.countPieces(pairs.slice(0, i + 1))] as const);
        const [worst, times] = saves.reduce((a, b) => (b[1] < a[1] ? b : a));
        const name = (worst[0] + worst[1]).replaceAll(' ', '·');
        return fail(`${n} pieces, and the goal is ${m.MOST_PIECES}. Joining “${name}” helped in only ${times} place(s). Look for a pair that keeps coming back.`);
      }
      tried = true;
      audio.play('print');
      await pause(900);
      return win;
    },
    async solve() {
      pairs = [];
      changed();
      for (const p of m.bestPairs()) {
        join(...p);
        await pause(420);
      }
    },
    undo: () => {
      pairs = pairs.slice(0, -1);
      sound.cut();
      changed();
    },
    clear: () => {
      pairs = [];
      changed();
    },
    spotlight: view.spotlight,
    bench: [PIECE_ITEM],
    keys: `${keysFor('read the post')} Z undo.`,
    save: () => ({ pairs }),
  };
};
