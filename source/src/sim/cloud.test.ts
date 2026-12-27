import { describe, expect, it } from 'vitest';
import * as c from './cloud';

describe('linked tables', () => {
  it('has exactly one tidy arrangement', () => {
    const good: c.Homes[] = [];
    for (const address of c.TABLES)
      for (const price of c.TABLES)
        for (const day of c.TABLES)
          for (const count of c.TABLES) if (c.tidiness({ address, price, day, count }).ok) good.push({ address, price, day, count });
    expect(good).toEqual([c.TIDY]);
  });
  it('says what goes wrong', () => {
    expect(c.tidiness(c.allInOrders())).toMatchObject({ problem: 'repeat', column: 'address', times: 3 });
    expect(c.tidiness({ ...c.TIDY, day: 'customers' })).toMatchObject({ problem: 'clash', key: 'FINCH' });
    expect(c.placesToChange(c.TIDY)).toBe(1);
    expect(c.placesToChange(c.allInOrders())).toBe(3);
  });
});

describe('indexes', () => {
  it('needs both searched columns and no others', () => {
    const good = new Set<c.Searchable>(['customer', 'day']);
    expect(c.missingIndex(good)).toBeNull();
    expect(c.idleIndex(good)).toBeNull();
    expect(c.missingIndex(new Set(['customer']))).toBe('day');
    expect(c.idleIndex(new Set([...good, 'cake']))).toBe('cake');
    expect(c.readsPerMinute(good)).toBeLessThan(c.readsPerMinute(new Set()) / 500);
    expect(c.writesPerOrder(good)).toBe(3);
  });
});

describe('a command made of typed words', () => {
  it('returns only the named order for honest words', () => {
    expect(c.glued('name', 'finch').found).toMatchObject([{ number: '101' }]);
  });
  it('lets typed words change the command', () => {
    expect(c.seesOthers(c.glued('name', "FINCH' OR 'A' = 'A").found, 'FINCH')).toBe(true);
    expect(c.seesOthers(c.glued('name', "X' OR NAME = 'HARRIS").found, 'FINCH')).toBe(true);
    expect(c.glued('name', "O'BRIEN").found).toBe('unreadable');
    expect(c.glued('name', "FINCH'").found).toBe('unreadable');
    expect(c.glued('name', 'FINCH OR 1 = 1').found).toEqual([]);
  });
  it('keeps words as words when the command is read first', () => {
    expect(c.bound('name', "FINCH' OR 'A' = 'A")).toEqual([]);
    expect(c.bound('name', "O'BRIEN")).toHaveLength(1);
  });
  it('accepts only reading before putting in', () => {
    const all: c.Stage[][] = [[]];
    const grow = (so: c.Stage[]) => {
      for (const s of ['read', 'put', 'strip'] as const) {
        if (so.includes(s)) continue;
        all.push([...so, s]);
        grow([...so, s]);
      }
    };
    grow([]);
    const good = all.filter((stages) => c.VISITORS.every((v) => c.serve(stages, v) === 'right'));
    // Crossing out after the words are safely in only spoils O'Brien, so it never passes.
    expect(good).toEqual([['read', 'put']]);
    expect(c.serve(['put', 'read'], c.VISITORS[2]!)).toBe('others');
    expect(c.serve(['strip', 'put', 'read'], c.VISITORS[1]!)).not.toBe('right');
    expect(c.serve(['strip', 'put', 'read'], c.VISITORS[3]!)).toBe('others');
  });
});

describe('boxes', () => {
  it('needs code, library and settings, and nothing else', () => {
    expect(c.packProblem(new Set(['code', 'library', 'settings']))).toBeNull();
    expect(c.packProblem(new Set(['code', 'settings']))).toBe('library');
    expect(c.packProblem(new Set(['code', 'library', 'settings', 'password']))).toBe('password');
    expect(c.packProblem(new Set(['code', 'library', 'settings', 'system']))).toBe('system');
    expect(c.fits(new Set(['system']))).toBeLessThan(c.fits(new Set()));
  });
});

describe('the rush', () => {
  const setup = (boxes: number[], door: c.Door = 'shared', checks = true): c.Setup => ({ boxes, door, checks });
  it('is met by three boxes on each of three machines', () => {
    expect(c.rushPasses(setup([3, 3, 3]))).toBe(true);
    expect(c.cost(setup([3, 3, 3]))).toBeLessThanOrEqual(c.BUDGET);
  });
  it('needs each part of the answer', () => {
    expect(c.rushPasses(setup([3, 3, 3], 'first'))).toBe(false);
    expect(c.rushPasses(setup([3, 3, 3], 'shared', false))).toBe(false);
    expect(c.rushPasses(setup([4, 4, 0]))).toBe(false);
    expect(c.rushPasses(setup([4, 4, 4]))).toBe(false);
    expect(c.rushPasses(c.newSetup())).toBe(false);
  });
  it('never loses an order it has not counted', () => {
    for (const s of [setup([1, 0, 0], 'first', false), setup([3, 3, 3]), setup([2, 4, 1], 'shared', false)]) {
      const moments = c.rush(s);
      const served = moments.reduce((n, m) => n + m.served, 0);
      expect(served + c.lostIn(moments) + moments.at(-1)!.waiting).toBe(c.CROWD.reduce((a, b) => a + b, 0));
    }
  });
});

describe('doors and retries', () => {
  it('passes only when both ask the API and the rule lives there', () => {
    expect(c.doorProblem({ web: 'api', phone: 'api', rule: 'api' })).toBeNull();
    expect(c.doorProblem({ web: 'api', phone: 'database', rule: 'api' })).toBe('phone-key');
    expect(c.doorProblem({ web: 'database', phone: 'api', rule: 'api' })).toBe('web-key');
    expect(c.doorProblem({ web: 'api', phone: 'api', rule: 'apps' })).toBe('old-apps');
    expect(c.doorProblem({ web: 'api', phone: 'api', rule: 'both' })).toBe('two-copies');
  });
  it('bakes one cake each only with all three rules', () => {
    let good = 0;
    for (const again of [false, true]) for (const same of [false, true]) for (const remembers of [false, true]) if (c.oneEach({ again, same, remembers })) good++;
    expect(good).toBe(1);
    expect(c.oneEach({ again: true, same: true, remembers: true })).toBe(true);
  });
});

describe('who and what', () => {
  it('holds only with a phone code and salted scrambles', () => {
    const good = c.PROOFS.flatMap((proof) => c.KEPT.map((kept) => ({ proof, kept }))).filter(c.loginHolds);
    expect(good).toEqual([{ proof: 'code', kept: 'salted' }]);
    expect(c.scramble('PLUM123')).toBe(c.scramble('PLUM123'));
    expect(c.scramble('PLUM123', 'JO')).not.toBe(c.scramble('PLUM123', 'ANN'));
  });
  it('wants exactly what each role needs', () => {
    expect(c.roleProblem(c.needed())).toBeNull();
    for (const cell of c.needed()) {
      const less = c.needed();
      less.delete(cell);
      expect(c.roleProblem(less)?.kind).toBe('missing');
    }
    expect(c.roleProblem(new Set([...c.needed(), 'driver:refunds' as const]))).toMatchObject({ kind: 'extra', role: 'driver' });
  });
});

describe('a lent key', () => {
  it('has one order of steps', () => {
    expect(c.shareProblem(c.HANDSHAKE)).toBeNull();
    expect(c.shareProblem(['password'])).toBe('password');
    expect(c.shareProblem(['visit', 'consent'])).toBe('early');
    expect(c.shareProblem(['visit', 'login'])).toBe('short');
  });
  it('must be narrow, last a shift and be cancellable', () => {
    const good = c.LIVES.flatMap((life) => [true, false].map((cancel) => ({ life, cancel, scopes: new Set<c.Scope>(['addresses']) }))).filter((l) => !c.lentProblem(l));
    expect(good.map((g) => [g.life, g.cancel])).toEqual([['shift', true]]);
    expect(c.lentProblem({ life: 'shift', cancel: true, scopes: new Set(['addresses', 'refunds']) })).toBe('extra');
    expect(c.thiefHours({ life: 'forever', cancel: false, scopes: new Set() })).toBe(Infinity);
    expect(c.thiefHours({ life: 'shift', cancel: true, scopes: new Set() })).toBe(1);
  });
});

describe('the last cake', () => {
  it('is sold once only with a transaction and a lock', () => {
    expect(c.everyTurn()).toHaveLength(20);
    const held = [false, true].flatMap((wrapped) => [false, true].map((locks) => ({ wrapped, locks }))).filter(c.tillHolds);
    expect(held).toEqual([{ wrapped: true, locks: true }]);
    // Locking the whole shop sells one cake too, and stops everybody else.
    expect(c.oversells({ wrapped: true, locks: true, whole: true })).toBeNull();
    expect(c.tillHolds({ wrapped: true, locks: true, whole: true })).toBe(false);
    // A transaction alone does not stop two buyers reading the same count.
    expect(c.oversells({ wrapped: true, locks: false })).not.toBeNull();
    expect(c.oversells({ wrapped: false, locks: true })).not.toBeNull();
    expect(c.oversells({ wrapped: true, locks: true })).toBeNull();
  });
});

describe('the master key', () => {
  it('is replaced by what honest work used', () => {
    expect(c.keyProblem(c.honest())).toBeNull();
    expect(c.keyProblem(new Set())?.kind).toBe('missing');
    expect(c.keyProblem(new Set([...c.honest(), 'wheels:prices' as const]))?.kind).toBe('stranger');
    expect(c.keyProblem(new Set([...c.honest(), 'backup:refund' as const]))?.kind).toBe('extra');
  });
});
