// Who is asking, and what may they do: logging in, roles, and a narrow key lent to a delivery
// firm. The two challenges, the last cake and the master key, are here too.
import { audio } from '../../engine/audio';
import { box, line, rect, text, type Ctx } from '../../engine/pixel';
import type { StepDef } from '../../engine/types';
import * as c from '../../sim/cloud';
import { desk, type Desk } from '../ch3/desk';
import { fail, oneOf, pause, saved, win } from '../ch4/common';
import { DATABASE_ITEM, KEY_ITEM, PHONE_ITEM, TABLE_ITEM, dark, keysFor, light, mark, metal, mid, note, panelOf, small, sound, spot, theme, tile, walker } from './common';
import { CORAL, LEAF, SUN } from './shop';

// ---- Who is calling ----

const PROOF: Record<c.Proof, [string, string]> = { name: ['YOUR NAME', ''], password: ['NAME AND', 'PASSWORD'], code: ['PASSWORD AND', 'PHONE CODE'], daily: ['CODE AND A NEW', 'WORD EVERY DAY'] };
const KEPT: Record<c.Kept, [string, string]> = { typed: ['AS TYPED', ''], hashed: ['SCRAMBLED', ''], salted: ['SCRAMBLED WITH', 'A SALT EACH'] };
const STAFF = [['JO', 'PLUM123'], ['ANN', 'PLUM123'], ['BO', 'RYE4EVER']] as const;
const CALLER: Record<c.Caller, string> = {
  jo: 'JO, AT WORK',
  guesser: 'A PRANKSTER WHO KNOWS JO',
  reused: "JO'S PASSWORD, FROM ELSEWHERE",
  thief: 'A THIEF WITH YOUR FILE',
};

const PROOF_AT: Record<c.Proof, readonly [number, number]> = { name: [8, 38], password: [48, 40], code: [90, 52], daily: [144, 59] };

export const login: StepDef['create'] = (context) => {
  /** Nothing is saved while the step is still being built. */
  let ready = false;
  const notify = () => void (ready && context.changed());
  const stored = saved(context.saved);
  const now: c.Login = { proof: oneOf(c.PROOFS, stored.proof, 'name'), kept: oneOf(c.KEPT, stored.kept, 'typed') };
  let results: boolean[] = [];
  const status = note();

  const view = desk(theme, {}, (ctx) => {
    text(ctx, metal, 'TO SIGN IN, THE SHOP ASKS FOR', 8, 6, { small: true });
    c.PROOFS.forEach((p) => tile(ctx, PROOF_AT[p][0], 13, PROOF_AT[p][1], 20, PROOF[p][0], now.proof === p, PROOF[p][1]));
    text(ctx, metal, 'AND KEEPS PASSWORDS', 8, 38, { small: true });
    c.KEPT.forEach((k, i) => tile(ctx, 8 + i * 64, 45, 60, 20, KEPT[k][0], now.kept === k, KEPT[k][1]));
    box(ctx, metal, dark, 206, 6, 108, 59);
    text(ctx, metal, "THE SHOP'S PASSWORD FILE", 210, 10, { small: true });
    STAFF.forEach(([who, word], i) => {
      const kept = now.proof === 'name' ? 'NONE' : now.kept === 'typed' ? word : c.scramble(word, now.kept === 'salted' ? who : '');
      text(ctx, light, who, 210, 20 + i * 11, { small: true });
      text(ctx, i < 2 && now.kept === 'hashed' && now.proof !== 'name' ? SUN : light, kept, 236, 20 + i * 11, { small: true });
    });
    if (now.kept === 'hashed' && now.proof !== 'name') text(ctx, SUN, 'SAME WORD, SAME SCRAMBLE', 210, 56, { small: true });
    text(ctx, metal, 'WHO COMES TODAY', 8, 74, { small: true });
    c.CALLERS.forEach((caller, i) => {
      const y = 82 + i * 22;
      rect(ctx, mid, 8, y, 306, 19);
      walker(ctx, 14, y + 5, caller === 'jo' ? LEAF : CORAL);
      text(ctx, light, CALLER[caller], 26, y + 7, { small: true });
      const got = results[i];
      if (got === undefined) return;
      text(ctx, light, caller === 'thief' ? (got ? 'LEARNS PASSWORDS' : now.proof === 'name' ? 'NOTHING TO STEAL' : 'LEARNS NOTHING QUICKLY') : got ? 'GETS IN' : caller === 'jo' ? 'FORGOT TODAY\'S WORD' : 'TURNED AWAY', 294, y + 7, { small: true, align: 'right' });
      mark(ctx, 298, y + 5, got === (caller === 'jo'));
    });
  });

  const spots = () =>
    view.hot([
      ...c.PROOFS.map((p) => spot(`proof-${p}`, `Ask for ${PROOF[p].join(' ').trim().toLowerCase()}`, PROOF_AT[p][0], 13, PROOF_AT[p][1], 20, () => set({ ...now, proof: p }), now.proof === p)),
      ...c.KEPT.map((k, i) => spot(`kept-${k}`, `Keep passwords ${KEPT[k].join(' ').trim().toLowerCase()}`, 8 + i * 64, 45, 60, 20, () => set({ ...now, kept: k }), now.kept === k)),
    ]);
  const set = (next: c.Login) => {
    Object.assign(now, next);
    results = [];
    sound.pick();
    status.textContent = `Asks for ${PROOF[now.proof].join(' ').trim().toLowerCase()}. Keeps passwords ${KEPT[now.kept].join(' ').trim().toLowerCase()}.`;
    spots();
    notify();
  };
  set(now);

  ready = true;
  return {
    el: view.el,
    panel: panelOf(small('Jo must get in. Nobody else should, and a stolen password file should be of little use.'), status),
    testLabel: 'Open for sign-in',
    score: () => c.CALLERS.filter((caller) => c.gets(now, caller) === (caller === 'jo')).length / c.CALLERS.length,
    async test() {
      results = [];
      for (const caller of c.CALLERS) {
        results.push(c.gets(now, caller));
        audio.play(results.at(-1) === (caller === 'jo') ? 'tick' : 'fail');
        await pause(450);
      }
      if (c.gets(now, 'guesser')) return fail('A prankster types JO and is in. A name is not proof.');
      if (c.gets(now, 'reused')) return fail('Another website lost Jo’s password, and Jo used it here too. A stranger walks in.');
      if (c.gets(now, 'thief')) {
        return fail(
          now.kept === 'typed'
            ? 'A thief copied the password file and read every password straight out of it.'
            : 'Jo and Ann show the same scramble, and the thief has a list of common words already scrambled.',
        );
      }
      if (!c.gets(now, 'jo')) return fail('Nobody can learn a new password every day. Jo is locked out, and Bo has started writing them on the wall.');
      return win;
    },
    async solve() {
      set({ ...now, proof: 'code' });
      await pause(450);
      set({ ...now, kept: 'salted' });
      await pause(450);
    },
    clear: () => set({ proof: 'name', kept: 'typed' }),
    bench: [PHONE_ITEM, TABLE_ITEM],
    keys: keysFor('open'),
    save: () => ({ ...now }),
  };
};

// ---- A grid of who may do what ----

const GRID_X = 62;
const CELL = 42;

/** Rows down the side, things to do along the top, and a box to tick where they meet. */
function permissions<R extends string, K extends string>(options: {
  rows: readonly (readonly [R, string])[];
  columns: readonly (readonly [K, string, string])[];
  top: number;
  height: number;
  granted: Set<`${R}:${K}`>;
  behind(ctx: Ctx): void;
  changed(): void;
}): { view: Desk; redraw(): void; flag(cell: string | null): void } {
  const { rows, columns, top, height, granted } = options;
  let flagged: string | null = null;
  const view = desk(theme, {}, (ctx) => {
    options.behind(ctx);
    columns.forEach(([, a, b], i) => {
      text(ctx, metal, a, GRID_X + i * CELL + 20, top, { small: true, align: 'center' });
      text(ctx, metal, b, GRID_X + i * CELL + 20, top + 7, { small: true, align: 'center' });
    });
    rows.forEach(([row, name], r) => {
      const y = top + 16 + r * height;
      text(ctx, light, name, 8, y + Math.floor(height / 2) - 4, { small: true });
      columns.forEach(([column], i) => {
        const x = GRID_X + i * CELL;
        const on = granted.has(`${row}:${column}`);
        rect(ctx, on ? light : mid, x + 1, y, CELL - 3, height - 3);
        if (on) text(ctx, dark, 'YES', x + 20, y + Math.floor(height / 2) - 4, { small: true, align: 'center' });
        if (flagged === `${row}:${column}`) {
          rect(ctx, CORAL, x + 1, y, CELL - 3, 2);
          rect(ctx, CORAL, x + 1, y + height - 5, CELL - 3, 2);
          text(ctx, on ? dark : SUN, '!', x + 5, y + Math.floor(height / 2) - 4, { small: true });
        }
      });
    });
  });
  const redraw = () =>
    view.hot(
      rows.flatMap(([row, rowName], r) =>
        columns.map(([column, a, b], i) =>
          spot(`${row}-${column}`, `${rowName.toLowerCase()} may ${`${a} ${b}`.trim().toLowerCase()}`, GRID_X + i * CELL + 1, top + 16 + r * height, CELL - 3, height - 3, () => {
            const cell = `${row}:${column}` as const;
            if (!granted.delete(cell)) granted.add(cell);
            flagged = null;
            sound.pick();
            redraw();
            options.changed();
          }, granted.has(`${row}:${column}`)),
        ),
      ),
    );
  redraw();
  return { view, redraw, flag: (cell) => (flagged = cell) };
}

/** Keeps only the ticks a save may rightly hold. */
function loadGrants<R extends string, K extends string>(value: unknown, rows: readonly R[], columns: readonly K[]): Set<`${R}:${K}`> {
  const all = rows.flatMap((r) => columns.map((k) => `${r}:${k}` as const));
  return new Set(Array.isArray(value) ? all.filter((cell) => value.includes(cell)) : []);
}

// ---- Give each job less ----

const ROLE: Record<c.Role, string> = { customer: 'CUSTOMER', baker: 'BAKER', driver: 'DRIVER', manager: 'MANAGER' };
const RIGHT: Record<c.Right, [string, string, string]> = {
  own: ['SEE OWN', 'ORDERS', 'see their own orders'],
  orders: ['SEE ALL', 'ORDERS', 'see all orders'],
  addresses: ['SEE', 'ADDRESSES', 'see addresses'],
  delivered: ['MARK AS', 'DELIVERED', 'mark cakes delivered'],
  prices: ['CHANGE', 'PRICES', 'change prices'],
  refunds: ['PAY', 'REFUNDS', 'pay refunds'],
};
const HARM: Record<c.Right, string> = {
  own: 'That job never needs it.',
  orders: 'With that login, anyone’s order can be read.',
  addresses: 'A lost phone would tell a stranger where people live.',
  delivered: 'Cakes could be marked delivered that never left.',
  prices: 'A stolen login could sell every cake for a penny.',
  refunds: 'A stolen login could empty the till.',
};
const JOBS = ['CUSTOMERS SEE THEIR OWN ORDER. THE BAKER BAKES WHAT IS ORDERED.', 'THE DRIVER DELIVERS. THE MANAGER RUNS PRICES AND REFUNDS.'];

export const roles: StepDef['create'] = (context) => {
  /** Nothing is saved while the step is still being built. */
  let ready = false;
  const notify = () => void (ready && context.changed());
  const granted = loadGrants(saved(context.saved).granted, c.ROLES, c.RIGHTS);
  const status = note();
  const own = context.store.data.parts.memorymap === 'own';
  let checked = false;
  const changed = () => {
    checked = false;
    status.textContent = `${granted.size} permission(s) given.`;
    notify();
  };
  const grid = permissions<c.Role, c.Right>({
    rows: c.ROLES.map((r) => [r, ROLE[r]]),
    columns: c.RIGHTS.map((k) => [k, RIGHT[k][0], RIGHT[k][1]]),
    top: 38,
    height: 26,
    granted,
    changed,
    behind: (ctx) => {
      JOBS.forEach((j, i) => text(ctx, metal, j, 8, 8 + i * 9, { small: true }));
      text(ctx, metal, own ? 'AS IN CHAPTER 4, WHERE YOU SET WHO MAY TOUCH WHAT.' : 'AS IN CHAPTER 4, WHERE EACH PROGRAM HAD PERMISSIONS.', 8, 160, { small: true });
      text(ctx, metal, 'THE SERVER CHECKS THIS ON EVERY REQUEST.', 8, 169, { small: true });
      if (checked) mark(ctx, 300, 164, c.roleProblem(granted) === null);
    },
  });
  const fill = (cells: Iterable<`${c.Role}:${c.Right}`>) => {
    granted.clear();
    for (const cell of cells) granted.add(cell);
    grid.flag(null);
    grid.redraw();
    changed();
  };
  changed();

  ready = true;
  return {
    el: grid.view.el,
    panel: panelOf(small('Each role signs in as itself now. Give each what its job needs, and nothing more.'), status),
    testLabel: 'Run a morning',
    score: () => {
      const need = c.needed();
      return Math.max(0, ([...granted].filter((g) => need.has(g)).length - [...granted].filter((g) => !need.has(g)).length) / need.size);
    },
    async test() {
      checked = true;
      sound.print();
      await pause(500);
      const problem = c.roleProblem(granted);
      if (!problem) return win;
      grid.flag(`${problem.role}:${problem.right}`);
      const does = RIGHT[problem.right][2];
      return fail(
        problem.kind === 'missing'
          ? `The ${problem.role} cannot ${does}, and the morning stops there.`
          : `The ${problem.role} can ${does} but has no need to. ${HARM[problem.right]}`,
      );
    },
    async solve() {
      fill([]);
      for (const cell of c.needed()) {
        fill([...granted, cell]);
        await pause(220);
      }
    },
    clear: () => fill([]),
    bench: [KEY_ITEM],
    keys: keysFor('run a morning'),
    save: () => ({ granted: [...granted] }),
  };
};

// ---- Lend, don't give ----

const CARD: Record<c.Card, [string, string]> = {
  visit: ['QUICKWHEEL SENDS', 'YOU TO THE SHOP'],
  login: ['YOU SIGN IN', 'AT THE SHOP'],
  consent: ['THE SHOP ASKS:', 'LET THEM SEE?'],
  token: ['THE SHOP GIVES', 'THEM A KEY'],
  use: ['THEY SHOW THE', 'KEY EACH TIME'],
  password: ['YOU TYPE YOUR', 'PASSWORD TO THEM'],
};
/** Where each card's message goes: 0 you, 1 Quickwheel, 2 the shop. */
const ARROW: Record<c.Card, [number, number]> = { visit: [1, 2], login: [0, 2], consent: [2, 0], token: [2, 1], use: [1, 2], password: [0, 1] };
const DEALT: readonly c.Card[] = ['token', 'password', 'consent', 'visit', 'use', 'login'];
const WHY_NOT: readonly string[] = [
  'Nothing has happened yet. Quickwheel has to send you to the shop first.',
  'The shop must know who you are before anything else.',
  'The shop must ask what you agree to before it hands anything over.',
  'You have said yes. Now the shop should hand something to Quickwheel.',
  'Last, Quickwheel uses what it was given.',
];

export const sharing: StepDef['create'] = (context) => {
  /** Nothing is saved while the step is still being built. */
  let ready = false;
  const notify = () => void (ready && context.changed());
  const stored = saved(context.saved).laid;
  let laid: c.Card[] = Array.isArray(stored) ? c.distinct(stored.filter((s): s is c.Card => c.CARDS.includes(s as c.Card))).slice(0, 5) : [];
  let shown = -1;
  const status = note();

  const view = desk(theme, {}, (ctx) => {
    const x = [40, 160, 280];
    ['YOU', 'QUICKWHEEL', 'THE SHOP'].forEach((name, i) => {
      rect(ctx, mid, x[i]! - 32, 6, 64, 13);
      text(ctx, light, name, x[i]!, 10, { small: true, align: 'center' });
      line(ctx, mid, x[i]!, 19, x[i]!, 112);
    });
    laid.forEach((card, i) => {
      const [from, to] = ARROW[card];
      const y = 30 + i * 18;
      const colour = shown >= i ? SUN : metal;
      line(ctx, colour, x[from]!, y, x[to]!, y);
      const tip = x[to]!;
      const back = to > from ? -5 : 5;
      line(ctx, colour, tip, y, tip + back, y - 3);
      line(ctx, colour, tip, y, tip + back, y + 3);
      const words = `${i + 1}. ${CARD[card].join(' ')}`;
      const middle = (x[from]! + tip) / 2;
      rect(ctx, dark, middle - words.length * 2 - 2, y - 8, words.length * 4 + 3, 7);
      text(ctx, colour, words, middle, y - 7, { small: true, align: 'center' });
    });
    if (!laid.length) text(ctx, mid, 'PRESS THE CARDS IN ORDER', 160, 60, { small: true, align: 'center' });
    DEALT.forEach((card, i) => {
      const at = laid.indexOf(card);
      tile(ctx, 8 + (i % 3) * 103, 118 + Math.floor(i / 3) * 28, 98, 24, CARD[card][0], at >= 0, CARD[card][1]);
    });
  });

  const spots = () =>
    view.hot(
      DEALT.map((card, i) =>
        spot(card, `${CARD[card].join(' ').toLowerCase()}${laid.includes(card) ? `, step ${laid.indexOf(card) + 1}. Press to lift.` : ''}`, 8 + (i % 3) * 103, 118 + Math.floor(i / 3) * 28, 98, 24, () => {
          if (laid.includes(card)) set(laid.filter((x) => x !== card));
          else if (laid.length < 5) set([...laid, card]);
          else status.textContent = 'Five steps are laid already. Lift one first.';
        }, laid.includes(card)),
      ),
    );
  const set = (next: c.Card[]) => {
    laid = next;
    shown = -1;
    sound.pick();
    status.textContent = `${laid.length} of 5 steps laid.`;
    spots();
    notify();
  };
  set(laid);

  ready = true;
  return {
    el: view.el,
    panel: panelOf(small('Quickwheel needs today’s delivery addresses from your shop account. Five of these six cards do it safely.'), status),
    testLabel: 'Try it',
    score: () => laid.filter((card, i) => c.HANDSHAKE[i] === card).length / c.HANDSHAKE.length,
    async test() {
      const problem = c.shareProblem(laid);
      const stop = laid.findIndex((card, i) => c.HANDSHAKE[i] !== card);
      for (let i = 0; i < (stop < 0 ? laid.length : stop + 1); i++) {
        shown = i;
        sound.tick();
        await pause(350);
      }
      if (problem === 'password') return fail('Quickwheel now holds your password. It can do anything you can, until you change it.');
      if (problem === 'early') return fail(WHY_NOT[stop]!);
      if (problem === 'short') return fail('The steps stop too soon. The driver still has no addresses.');
      return win;
    },
    async solve() {
      set([]);
      for (const card of c.HANDSHAKE) {
        await pause(300);
        set([...laid, card]);
      }
    },
    clear: () => set([]),
    bench: [KEY_ITEM, PHONE_ITEM],
    keys: keysFor('try it'),
    save: () => ({ laid: [...laid] }),
  };
};

// ---- Narrow and short ----

const SCOPE: Record<c.Scope, [string, string, string]> = {
  addresses: ["TODAY'S", 'ADDRESSES', 'read today’s addresses'],
  orders: ['READ ALL', 'ORDERS', 'read every order ever made'],
  change: ['CHANGE', 'ORDERS', 'change orders'],
  refunds: ['PAY', 'REFUNDS', 'pay refunds to anyone'],
};
const LIFE: Record<c.Life, string> = { hour: '1 HOUR', shift: 'ONE SHIFT', year: '1 YEAR', forever: 'FOR EVER' };

export const narrowing: StepDef['create'] = (context) => {
  /** Nothing is saved while the step is still being built. */
  let ready = false;
  const notify = () => void (ready && context.changed());
  const stored = saved(context.saved);
  const scopes = new Set<c.Scope>(Array.isArray(stored.scopes) ? c.SCOPES.filter((s) => (stored.scopes as unknown[]).includes(s)) : c.SCOPES);
  let life: c.Life = oneOf(c.LIVES, stored.life, 'forever');
  let cancel = stored.cancel === true;
  let week = 0;
  const lent = (): c.Lent => ({ scopes, life, cancel });
  const status = note();

  const view = desk(theme, {}, (ctx) => {
    text(ctx, metal, 'THE KEY MAY', 8, 6, { small: true });
    c.SCOPES.forEach((s, i) => tile(ctx, 8 + i * 77, 13, 73, 20, SCOPE[s][0], scopes.has(s), SCOPE[s][1]));
    text(ctx, metal, 'IT LASTS', 8, 39, { small: true });
    c.LIVES.forEach((l, i) => tile(ctx, 8 + i * 77, 46, 73, 15, LIFE[l], life === l));
    tile(ctx, 8, 66, 150, 15, cancel ? 'YOU CAN CANCEL IT AT ONCE' : 'NO WAY TO CANCEL IT', cancel);
    // A week of deliveries, with the theft on Wednesday at noon.
    text(ctx, metal, 'A WEEK. EACH DAY THE DRIVER WORKS 8 TO 4.', 8, 89, { small: true });
    const days = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
    days.forEach((day, d) => {
      const x = 8 + d * 44;
      box(ctx, mid, dark, x, 98, 42, 46);
      text(ctx, metal, day, x + 21, 101, { small: true, align: 'center' });
      if (d >= week) return;
      const hours = life === 'hour' ? 1 : 8;
      rect(ctx, scopes.has('addresses') ? LEAF : CORAL, x + 4, 110, (34 * (scopes.has('addresses') ? hours : 8)) / 8, 8);
      text(ctx, light, !scopes.has('addresses') ? 'NONE' : hours < 8 ? '1 HR' : 'DONE', x + 21, 112, { small: true, align: 'center' });
      const left = c.thiefHours(lent());
      const usable = d === 2 ? left > 0 : d > 2 && left > (d - 2) * 24;
      if (d === 2) text(ctx, SUN, 'STOLEN!', x + 21, 122, { small: true, align: 'center' });
      if (usable) rect(ctx, CORAL, x + 4, 131, 34, 9), text(ctx, light, 'THIEF', x + 21, 133, { small: true, align: 'center' });
    });
    const hours = c.thiefHours(lent());
    if (week >= 7) {
      const words = hours === Infinity ? 'FOR EVER' : hours >= 24 * 30 ? 'ALL YEAR' : `${hours} HOUR(S)`;
      text(ctx, hours > c.NOTICED_AFTER ? SUN : light, `THE THIEF CAN USE IT ${words}`, 8, 150, { small: true });
      text(ctx, scopes.size > 1 ? SUN : light, `AND CAN DO ${scopes.size} KIND(S) OF THING WITH IT`, 8, 159, { small: true });
    }
    text(ctx, metal, 'YOU HEAR OF THE THEFT ONE HOUR LATER.', 8, 170, { small: true });
  });

  const spots = () =>
    view.hot([
      ...c.SCOPES.map((s, i) =>
        spot(`scope-${s}`, `Key may ${SCOPE[s][2]}`, 8 + i * 77, 13, 73, 20, () => {
          if (!scopes.delete(s)) scopes.add(s);
          changed();
        }, scopes.has(s)),
      ),
      ...c.LIVES.map((l, i) =>
        spot(`life-${l}`, `Key lasts ${LIFE[l].toLowerCase()}`, 8 + i * 77, 46, 73, 15, () => {
          life = l;
          changed();
        }, life === l),
      ),
      spot('cancel', 'You can cancel the key', 8, 66, 150, 15, () => {
        cancel = !cancel;
        changed();
      }, cancel),
    ]);
  const changed = () => {
    week = 0;
    sound.pick();
    status.textContent = `${scopes.size} permission(s), lasts ${LIFE[life].toLowerCase()}, ${cancel ? 'can' : 'cannot'} be cancelled.`;
    spots();
    notify();
  };
  const reset = () => {
    c.SCOPES.forEach((s) => scopes.add(s));
    life = 'forever';
    cancel = false;
    changed();
  };
  changed();

  ready = true;
  return {
    el: view.el,
    panel: panelOf(small('This is the key Quickwheel gets. Shape it so that the driver can work, and a thief who takes it gets little.'), status),
    testLabel: 'Live the week',
    score: () => (scopes.has('addresses') && scopes.size === 1 ? 0.4 : 0) + (life === 'shift' ? 0.4 : 0) + (cancel ? 0.2 : 0),
    async test() {
      for (week = 1; week <= 7; week++) {
        sound.tick();
        await pause(280);
      }
      week = 7;
      const problem = c.lentProblem(lent());
      if (!problem) return win;
      const extra = [...scopes].find((s) => s !== 'addresses');
      return fail(
        {
          'no-addresses': 'The driver has no addresses. Nothing gets delivered.',
          extra: `Whoever steals this key can also ${extra ? SCOPE[extra][2] : ''}. The driver never needs that.`,
          'too-short': 'The key dies after an hour. At nine o’clock the driver loses the route.',
          'too-long': `A key that lasts ${life === 'year' ? 'a year' : 'for ever'} works for whoever holds it, for as long as nobody notices.`,
          'no-cancel': 'You know it was stolen, and all you can do is wait for it to run out.',
        }[problem],
      );
    },
    async solve() {
      reset();
      for (const s of ['orders', 'change', 'refunds'] as const) scopes.delete(s);
      changed();
      await pause(400);
      life = 'shift';
      changed();
      await pause(400);
      cancel = true;
      changed();
    },
    clear: reset,
    bench: [KEY_ITEM],
    keys: keysFor('live the week'),
    save: () => ({ scopes: [...scopes], life, cancel }),
  };
};

// ---- Challenge: the last cake ----

const MOVES: readonly string[] = ['READ: CAKES LEFT?', 'WRITE THE ORDER', 'TAKE ONE OFF'];

export const lastCake: StepDef['create'] = (context) => {
  /** Nothing is saved while the step is still being built. */
  let ready = false;
  const notify = () => void (ready && context.changed());
  const stored = saved(context.saved);
  const till: Required<c.Till> = { wrapped: stored.wrapped === true, locks: stored.locks === true, whole: stored.locks === true && stored.whole === true };
  let showing: { turns: (0 | 1)[]; upto: number } | null = null;
  let crashed = false;
  const status = note();
  const own = context.store.data.parts.lock === 'own';

  const view = desk(theme, {}, (ctx) => {
    text(ctx, metal, 'TWO PEOPLE, TWO SERVERS, ONE CAKE LEFT.', 8, 6, { small: true });
    tile(ctx, 8, 14, 150, 22, 'BOTH WRITES HAPPEN', till.wrapped, till.wrapped ? 'OR NEITHER: ONE TRANSACTION' : 'ONE AT A TIME, ON THEIR OWN');
    tile(ctx, 162, 14, 150, 22, 'READING THE COUNT', till.locks, till.whole ? 'LOCKS THE WHOLE SHOP' : till.locks ? 'LOCKS THIS CAKE TO THE END' : 'LOCKS NOTHING');
    for (const who of [0, 1] as const) {
      const x = who ? 172 : 8;
      text(ctx, light, who ? 'SERVER B' : 'SERVER A', x + 66, 43, { small: true, align: 'center' });
      MOVES.forEach((m, i) => {
        rect(ctx, mid, x, 52 + i * 17, 140, 14);
        text(ctx, light, m, x + 6, 57 + i * 17, { small: true });
      });
    }
    if (showing) {
      const step = [0, 0];
      showing.turns.slice(0, showing.upto).forEach((who, order) => {
        const i = step[who]!++;
        const x = who ? 172 : 8;
        rect(ctx, SUN, x + 122, 53 + i * 17, 14, 12);
        text(ctx, dark, String(order + 1), x + 129, 57 + i * 17, { small: true, align: 'center' });
      });
    }
    const sale = showing && showing.upto >= showing.turns.length ? c.twoBuyers(till, showing.turns) : null;
    text(ctx, metal, 'ORDER BOOK', 60, 112, { small: true, align: 'center' });
    text(ctx, metal, 'CAKES TAKEN OFF THE SHELF', 244, 112, { small: true, align: 'center' });
    const book = crashed ? c.afterCrash(till) : sale;
    text(ctx, light, book ? String(book.orders) : '?', 60, 124, { scale: 3, align: 'center' });
    text(ctx, light, book ? String(book.taken) : '?', 244, 124, { scale: 3, align: 'center' });
    if (crashed) text(ctx, SUN, 'A SERVER DIED AFTER WRITING THE ORDER', 160, 152, { small: true, align: 'center' });
    text(ctx, metal, own ? 'THE LOCK IS THE ONE YOU BUILT IN CHAPTER 4' : 'THE LOCK IS THE IDEA FROM CHAPTER 4', 8, 169, { small: true });
  });

  const spots = () =>
    view.hot(
      (
        [
          ['wrapped', 'Make both writes one transaction', 8],
          ['locks', 'Lock the count while buying', 162],
        ] as const
      ).map(([id, label, x]) =>
        spot(id, label, x, 14, 150, 22, () => {
          // The lock has three sizes: none, the whole shop, and only this cake.
          if (id === 'locks') [till.locks, till.whole] = !till.locks ? [true, true] : till.whole ? [true, false] : [false, false];
          else till[id] = !till[id];
          changed();
        }, till[id]),
      ),
    );
  const changed = () => {
    showing = null;
    crashed = false;
    sound.pick();
    status.textContent = `${till.wrapped ? 'One transaction' : 'Separate writes'}; ${till.whole ? 'reading locks the whole shop' : till.locks ? 'reading locks this count' : 'no lock'}.`;
    spots();
    notify();
  };
  const set = (next: Required<c.Till>) => {
    Object.assign(till, next);
    changed();
  };
  changed();

  ready = true;
  return {
    el: view.el,
    panel: panelOf(small('Every order of turns must sell the cake once, and a server dying halfway must leave the books agreeing.'), status),
    testLabel: 'Rush them both',
    score: () => (till.wrapped ? 0.4 : 0) + (till.locks ? 0.3 : 0) + (till.locks && !till.whole ? 0.1 : 0),
    async test() {
      crashed = false;
      const bad = c.oversells(till);
      const turns = bad ?? (till.wrapped && till.locks ? ([0, 0, 0, 1, 1, 1] as (0 | 1)[]) : ([0, 1, 0, 1, 0, 1] as (0 | 1)[]));
      for (let upto = 1; upto <= turns.length; upto++) {
        showing = { turns, upto };
        sound.tick();
        await pause(300);
      }
      if (bad) {
        if (till.locks) return fail('Without a transaction, the lock let go the moment the count was read. Both buyers got the last cake.');
        return fail(till.wrapped ? 'Both read 1 before either wrote. Being all or nothing did not stop two orders for one cake.' : 'Both read 1 before either wrote. Two orders, one cake.');
      }
      await pause(500);
      crashed = true;
      audio.play('buzz');
      await pause(600);
      if (till.wrapped && till.whole) return fail('One cake, one order, and the books agree. But the whole shop was locked, so everybody buying bread had to wait. Lock less.');
      return c.tillHolds(till) ? win : fail('A server died halfway: an order in the book, and the cake still counted on the shelf.');
    },
    async solve() {
      set({ wrapped: true, locks: false, whole: false });
      await pause(400);
      set({ wrapped: true, locks: true, whole: false });
      await pause(400);
    },
    clear: () => set({ wrapped: false, locks: false, whole: false }),
    bench: [DATABASE_ITEM],
    keys: keysFor('rush them'),
    save: () => ({ ...till }),
  };
};

// ---- Challenge: the master key ----

const PROGRAM: Record<c.Program, string> = { website: 'WEBSITE', till: 'TILL', backup: 'BACKUP', wheels: 'QUICKWHEEL' };
const SPOKEN: Record<c.Program, string> = { website: 'website', till: 'till', backup: 'backup', wheels: 'Quickwheel app' };
const DOES: Record<c.Act, [string, string, string]> = {
  menu: ['READ', 'MENU', 'read the menu'],
  add: ['ADD AN', 'ORDER', 'add orders'],
  read: ['READ', 'ORDERS', 'read orders'],
  addresses: ['READ', 'ADDRESSES', 'read addresses'],
  refund: ['PAY', 'REFUNDS', 'pay refunds'],
  prices: ['CHANGE', 'PRICES', 'change prices'],
};

export const masterKey: StepDef['create'] = (context) => {
  /** Nothing is saved while the step is still being built. */
  let ready = false;
  const notify = () => void (ready && context.changed());
  const granted = loadGrants(saved(context.saved).granted, c.PROGRAMS, c.DOES);
  const status = note();
  const changed = () => {
    status.textContent = `${granted.size} permission(s) given across four keys.`;
    notify();
  };
  const grid = permissions<c.Program, c.Act>({
    rows: c.PROGRAMS.map((p) => [p, PROGRAM[p]]),
    columns: c.DOES.map((d) => [d, DOES[d][0], DOES[d][1]]),
    top: 76,
    height: 22,
    granted,
    changed,
    behind: (ctx) => {
      text(ctx, metal, "LAST MONTH'S LOG: WHAT EACH PROGRAM DID WITH THE ONE MASTER KEY", 8, 6, { small: true });
      c.LOG.forEach((e, i) => {
        const x = i < 4 ? 8 : 164;
        const y = 16 + (i % 4) * 14;
        rect(ctx, mid, x, y, 148, 13);
        text(ctx, light, `${PROGRAM[e.who]}: ${DOES[e.did][0]} ${DOES[e.did][1]}`, x + 3, y + 1, { small: true });
        text(ctx, metal, e.note, x + 3, y + 7, { small: true });
      });
    },
  });
  const fill = (cells: Iterable<`${c.Program}:${c.Act}`>) => {
    granted.clear();
    for (const cell of cells) granted.add(cell);
    grid.flag(null);
    grid.redraw();
    changed();
  };
  changed();

  ready = true;
  return {
    el: grid.view.el,
    panel: panelOf(small('Retire the master key. Give each program its own, with exactly what its real work needs.'), status),
    testLabel: 'Swap the keys',
    score: () => {
      const need = c.honest();
      return Math.max(0, ([...granted].filter((g) => need.has(g)).length - [...granted].filter((g) => !need.has(g)).length) / need.size);
    },
    async test() {
      sound.print();
      await pause(400);
      const problem = c.keyProblem(granted);
      if (!problem) return win;
      grid.flag(`${problem.who}:${problem.did}`);
      const who = SPOKEN[problem.who];
      const does = DOES[problem.did][2];
      if (problem.kind === 'missing') return fail(`The ${who} can no longer ${does}, and its real work breaks.`);
      if (problem.kind === 'stranger') return fail(`That line was at 3 am from an unknown place. The ${who} has no such job: someone else was using the key.`);
      return fail(`The ${who} never needed to ${does}. A leaked key would give that away for nothing.`);
    },
    async solve() {
      fill([]);
      for (const cell of c.honest()) {
        fill([...granted, cell]);
        await pause(200);
      }
    },
    clear: () => fill([]),
    bench: [KEY_ITEM],
    keys: keysFor('swap the keys'),
    save: () => ({ granted: [...granted] }),
  };
};
