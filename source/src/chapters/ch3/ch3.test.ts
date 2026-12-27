import { describe, expect, it } from 'vitest';
import { RULES, evaluate, isFault, parse, type Rules } from '../../sim/compiler';
import * as k from './cards';
import { chapter3 } from '.';

const tree = (text: string) => {
  const s = parse(text);
  if (isFault(s)) throw new Error(s.message);
  return s.value;
};

describe('cut the line apart', () => {
  const right = new Set(k.rightCuts(k.CUT_LINE));
  it('accepts the right cuts, and needs each one', () => {
    expect(k.pieces(k.CUT_LINE, right)).toEqual(['PAY', '=', '(', 'HOURS', '+', 'SUNDAY', ')', '×', 'RATE']);
    expect(k.cutFault(k.CUT_LINE, right)).toBeNull();
    for (const c of right) expect(k.cutFault(k.CUT_LINE, new Set([...right].filter((x) => x !== c)))).not.toBeNull();
  });
  it('says what is wrong with a piece', () => {
    expect(k.cutFault(k.CUT_LINE, new Set())).toContain('as one word');
    expect(k.cutFault(k.CUT_LINE, new Set([...right, 0]))).toContain('cut in two');
  });
});

describe('the shape', () => {
  const joinAt = (order: readonly number[]) => {
    let forest: (ReturnType<typeof tree> | string)[] = [...k.FLAT];
    const slots = [0, 1, 2, 3, 4];
    for (const sign of order) {
      const i = slots.indexOf(sign);
      forest = k.join(forest, i)!;
      slots.splice(i - 1, 3, sign);
    }
    return forest[0] as ReturnType<typeof tree>;
  };
  it('pays right only when plus is joined first', () => {
    expect(k.payFault(joinAt([1, 3]))).toBeNull();
    expect(k.payFault(joinAt([3, 1]))).toBe("For Tom this pays 66. Penn's rule pays 150.");
  });
  it('needs the brackets round the sum, and allows extra ones', () => {
    const fault = (on: number[]) => {
      const s = parse(k.bracketed(new Set(on)));
      return isFault(s) ? s.message : k.payFault(s.value);
    };
    expect(k.bracketed(new Set([0, 3]))).toBe('PAY = (HOURS + SUNDAY) × RATE');
    expect(fault([0, 3])).toBeNull();
    expect(fault([0, 3, 4, 5])).toBeNull();
    for (const on of [[], [0], [3], [2, 5], [0, 5]]) expect(fault(on), String(on)).not.toBeNull();
  });
});

describe('work out two sides by hand', () => {
  const printed = (acts: k.Act[]) => k.printed(k.assemble(k.byHand(acts).orders, k.SIDES_JOBS[0].values));
  it('works when the taken-away side is parked first', () => {
    expect(k.byHand(k.SIDES_ANSWER).done).toBe(true);
    for (const job of k.SIDES_JOBS) expect(k.printed(k.assemble(k.byHand(k.SIDES_ANSWER).orders, job.values))).toEqual([job.print]);
  });
  it('shows what goes wrong otherwise', () => {
    expect(k.byHand(['first', 'aside', 'second', 'join']).done).toBe(false);
    expect(printed(['first', 'aside', 'second', 'join'])).toEqual([(10 - 70) & 255]);
    expect(k.byHand(['second', 'first']).note).toContain('written over');
    expect(k.byHand(['second', 'first', 'join']).done).toBe(false);
  });
});

describe('the rules', () => {
  const all = (rules: Rules) => k.RULE_CARDS.every((t) => k.tryRules(rules, t).ok);
  it('passes with the right rules', () => expect(all(RULES)).toBe(true));
  it('fails with any other order, verb, or a blank step', () => {
    const moves = ['left', 'right', 'aside', 'join'] as const;
    let good = 0;
    for (const a of moves) for (const b of moves) for (const c of moves) for (const d of moves) if (all({ ...RULES, branches: [a, b, c, d] })) good++;
    expect(good).toBe(1);
    for (const name of ['STORE', 'ADD'] as const) expect(all({ ...RULES, name })).toBe(false);
    for (const set of ['LOAD', 'ADD'] as const) expect(all({ ...RULES, set })).toBe(false);
  });
});

describe("Penn's new rule", () => {
  it('starts wrong and is solved by the new card', () => {
    expect(k.tryCard(k.OLD_CARD).ok).toBe(false);
    expect(k.tryCard(k.NEW_CARD)).toMatchObject({ ok: true, fault: null });
    expect(k.BAKERS.map(k.newPay)).toEqual([174, 200, 0]);
  });
  it('accepts other ways of saying it', () => {
    expect(k.tryCard('PRINT (SUNDAY + SUNDAY + HOURS) * RATE').ok).toBe(true);
    expect(k.tryCard('ALL = HOURS + SUNDAY + SUNDAY\nPRINT ALL x RATE').ok).toBe(true);
  });
  it('explains mistakes before running', () => {
    expect(k.tryCard('PRINT HOUR').fault?.message).toContain('HOUR');
  });
});

describe('now or later', () => {
  it('has a different best way for each job', () => {
    expect(k.CASES.map(k.bestMethod)).toEqual(['first', 'along']);
  });
  it('runs the same card either way', () => {
    const card = k.typoCard(0, true);
    expect(k.payday('first', card).slips).toEqual([50, 35, 22]);
    expect(k.payday('along', card).slips).toEqual([50, 35, 22]);
  });
  it.each(k.TYPOS.map((t, week) => [week, t] as const))('catches the mistake of week %i before anything, or partway', (week, t) => {
    const card = k.typoCard(week, false);
    expect(k.payday('first', card)).toMatchObject({ slips: [], fault: { line: t.line + 1 } });
    const along = k.payday('along', card);
    expect(along.slips).toHaveLength(t.line);
    expect(along.fault?.line).toBe(t.line + 1);
    expect(t.line).toBeGreaterThan(0);
  });
});

describe('challenges', () => {
  it('needs both safe shortcuts and neither unsafe one', () => {
    const ids = k.SHORTCUTS.map((s) => s.id);
    const good: string[] = [];
    for (let mask = 0; mask < 16; mask++) {
      const on = Object.fromEntries(ids.filter((_, i) => mask & (1 << i)).map((id) => [id, true]));
      const r = k.trySkip(on);
      if (!r.broken && r.lines <= k.SKIP_MOST) good.push(Object.keys(on).sort().join());
    }
    expect(good).toEqual(['direct,reload']);
  });
  it('runs on the second machine only with its own numbers', () => {
    const back = Object.fromEntries(k.MANUAL.map((m) => [m.op, m.code]));
    for (const b of k.BAKERS) {
      const code = k.mustCompile(k.PORT_CARD, b.values);
      expect(k.runSecond(code, back)).toEqual(k.printed(code));
    }
    const tom = k.mustCompile(k.PORT_CARD, k.BAKERS[0]!.values);
    // A wrong HALT can still get away with it: the empty box after the program means 'rest' to them.
    for (const op of k.PORT_OPS.filter((o) => o !== 'HALT')) {
      const wrong = { ...back, [op]: (back[op]! + 1) % 8 };
      expect(k.runSecond(tom, wrong), op).not.toEqual(k.printed(tom));
    }
    expect(new Set(k.MANUAL.map((m) => m.code)).size).toBe(8);
  });
});

describe('the chapter', () => {
  it('keeps the promised numbers', () => {
    expect(evaluate(tree('PRINT (HOURS + SUNDAY) × RATE'), k.BAKERS[0]!.values)).toBe(150);
    expect(chapter3.puzzles).toHaveLength(3);
    expect(chapter3.challenges).toHaveLength(2);
  });
});
