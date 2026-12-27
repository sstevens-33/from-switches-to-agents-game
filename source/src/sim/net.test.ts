import { describe, expect, it } from 'vitest';
import * as n from './net';

const CUTS = [8, 16, 24, 32];
const ALL: n.Stamps = { to: true, number: true, total: true };

describe('packets', () => {
  it('cuts into pieces that join up again', () => {
    expect(n.pieces(n.ORDER, CUTS).join('')).toBe(n.ORDER);
    expect(n.pieces(n.ORDER, CUTS).every((p) => p.length <= n.ROOM)).toBe(true);
    expect(n.pieces('ABC', [0, 3, 1, 1])).toEqual(['A', 'BC']);
  });
  it('needs small pieces and all three stamps', () => {
    expect(n.post(n.ORDER, CUTS, ALL)).toEqual({ problem: null, read: n.ORDER });
    expect(n.post(n.ORDER, [16], ALL).problem).toBe('big');
    expect(n.post(n.ORDER, CUTS, { ...ALL, to: false }).problem).toBe('address');
    const scrambled = n.post(n.ORDER, CUTS, { ...ALL, number: false });
    expect(scrambled.problem).toBe('order');
    expect(scrambled.read).not.toBe(n.ORDER);
    const short = n.post(n.ORDER, CUTS, { ...ALL, total: false });
    expect(short.problem).toBe('end');
    expect(n.ORDER.startsWith(short.read)).toBe(true);
  });
  it('arrives out of order for any sensible cutting', () => {
    for (let count = 5; count <= 12; count++) {
      const order = n.arrivals(count);
      expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: count }, (_, i) => i));
      expect(order).not.toEqual(order.map((_, i) => i));
    }
  });
});

describe('resending', () => {
  const play = (choose: (line: n.Line) => number | null, ticks = 40) => {
    let line = n.newLine();
    for (let i = 0; i < ticks && !n.delivered(line); i++) {
      const p = choose(line);
      line = p === null ? n.tick(line) : n.sendPacket(line, p);
    }
    return line;
  };
  it('gets everything there with a patient sender', () => {
    const line = play(n.patient);
    expect(n.delivered(line)).toBe(true);
    expect(line.sends).toBe(6);
    expect(line.log.join(' ')).toContain('already has 3');
  });
  it('fails if nothing is ever sent twice', () => {
    const once = play((l) => {
      const i = l.sentAt.indexOf(null);
      return i < 0 ? null : i;
    });
    expect(n.delivered(once)).toBe(false);
    expect(once.confirmed).toEqual([true, false, false, true]);
  });
  it('floods the line if it never waits', () => {
    const rush = play((l) => l.confirmed.indexOf(false));
    expect(rush.sends).toBeGreaterThan(n.SEND_LIMIT);
    const loud = play((l) => {
      const waiting = l.confirmed.map((ok, i) => (ok ? -1 : i)).filter((i) => i >= 0);
      return waiting[l.sends % waiting.length]!;
    });
    expect(loud.sends).toBeGreaterThan(n.SEND_LIMIT);
    // Everything twice, without looking, is too much as well.
    expect(2 * n.PACKETS).toBeGreaterThan(n.SEND_LIMIT);
  });
});

describe('names and routes', () => {
  it('leads from the root to May’s own server', () => {
    let at: n.ServerId = 'root';
    for (let i = 0; i < 5 && !n.SERVERS[at].answers; i++) at = n.SERVERS[at].refers!;
    expect(at).toBe('penn');
    expect(n.questions(true)).toBeLessThan(n.questions(false));
  });
  it('gets through with any one cable cut', () => {
    expect(n.routeTrouble(n.GOOD_SIGNS)).toBeNull();
  });
  it('accepts another good set of signposts', () => {
    const other: n.Signs = { ...n.GOOD_SIGNS, S: { main: 'B', spare: 'A' } };
    expect(n.routeTrouble(other)).toBeNull();
  });
  it('needs spares, and catches loops', () => {
    const noSpare = Object.fromEntries(n.ROUTERS.map((r) => [r, { main: n.GOOD_SIGNS[r]!.main, spare: null }]));
    expect(n.travel(noSpare, null).end).toBe('arrived');
    expect(n.routeTrouble(noSpare)!.journey.end).toBe('stuck');
    const back: n.Signs = { ...n.GOOD_SIGNS, A: { main: 'C', spare: 'S' } };
    expect(n.routeTrouble(back)!.journey.end).toBe('loop');
  });
});

describe('keys and certificates', () => {
  it('gives both ends the same key without sending a secret', () => {
    for (let secret = 2; secret <= 9; secret++) {
      const out = n.agree({ secret, sent: 'mine', base: 'hers', times: 'secret' });
      expect(out.problem).toBeNull();
      expect(out.ours).toBe(out.theirs);
    }
  });
  it('rejects the tempting wrong trades', () => {
    const good = { secret: 6, sent: 'mine', base: 'hers', times: 'secret' } as const;
    expect(n.agree({ ...good, sent: 'secret' }).problem).toBe('told');
    expect(n.agree({ ...good, sent: 'public' }).problem).toBe('nothing');
    expect(n.agree({ ...good, base: 'mine' }).problem).toBe('differ');
    expect(n.agree({ ...good, times: 'hers' }).problem).toBe('differ');
    expect(n.agree({ ...good, secret: null }).problem).toBe('unfinished');
  });
  it('needs all four checks, and no others', () => {
    const need: n.Check[] = ['name', 'signer', 'date', 'proof'];
    expect(n.fooled(new Set(need))).toBeUndefined();
    expect(n.passes(n.CALLERS[0]!, new Set(need))).toBe(true);
    // Ticking everything turns the real May away.
    for (const extra of ['polite', 'line'] as const) expect(n.passes(n.CALLERS[0]!, new Set([...need, extra]))).toBe(false);
    for (const skip of need) expect(n.fooled(new Set(need.filter((c) => c !== skip))), skip).toBeDefined();
    expect(n.fooled(new Set(['polite', 'line']))).toBeDefined();
  });
  it('holds both good and bad certificates', () => {
    expect(n.PAPERS.filter((p) => p.good)).toHaveLength(2);
  });
});

describe('web requests', () => {
  it('answers the two real jobs', () => {
    expect(n.serve({ method: 'GET', path: '/menu', body: 'none' }).status).toBe(200);
    expect(n.serve({ method: 'POST', path: '/orders', body: 'order' }).status).toBe(201);
  });
  it('refuses the rest with a fitting number', () => {
    expect(n.serve({ method: 'GET', path: '/orders', body: 'order' }).status).toBe(405);
    expect(n.serve({ method: 'POST', path: '/menu', body: 'none' }).status).toBe(405);
    expect(n.serve({ method: 'POST', path: '/orders', body: 'none' }).status).toBe(400);
    expect(n.serve({ method: 'GET', path: '/recipes', body: 'none' }).status).toBe(404);
    expect(n.serve({ method: null, path: '/menu', body: 'none' }).status).toBe(400);
  });
  it('puts trusted jobs at the shop and quick ones in the browser', () => {
    const right: n.Placing = Object.fromEntries(n.JOBS.map((j) => [j.id, j.side]));
    expect(n.splitTrouble(right)).toBeNull();
    for (const job of n.JOBS) {
      const wrong = { ...right, [job.id]: job.side === 'browser' ? 'server' : 'browser' } as n.Placing;
      expect(n.splitTrouble(wrong), job.id).not.toBeNull();
    }
  });
  it('is quick enough only with the two changes that matter', () => {
    const fixes = Object.keys(n.FIXES) as n.Fix[];
    const good = fixes.flatMap((a, i) => fixes.slice(i + 1).map((b) => [a, b])).filter((p) => n.visit(new Set(p)).total <= n.PATIENCE);
    expect(good).toEqual([['keep', 'pictures']]);
    expect(fixes.every((f) => n.visit(new Set([f])).total > n.PATIENCE)).toBe(true);
  });
});
