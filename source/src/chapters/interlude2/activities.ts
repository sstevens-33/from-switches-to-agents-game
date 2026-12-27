// The 2004 interlude's puzzles. Its mechanic is a shelf of machines working at once, each with
// its own progress bar. The player deals out the work, and some of the machines die.
import { audio } from '../../engine/audio';
import { el } from '../../engine/dom';
import { box, line, rect, text, type Ctx } from '../../engine/pixel';
import type { StepDef } from '../../engine/types';
import * as s from '../../sim/search';
import { desk, type Hot } from '../ch3/desk';
import { benchItem, fail, pause, saved, tag, win } from '../ch4/common';
import { BLUE, GREEN, RED, THEME } from '../ch5/shop';

const theme = THEME;
const { dark, mid, metal, light } = theme;

const item = (name: string, about: string, draw: (ctx: Ctx) => void) => benchItem(theme, name, about, draw);
const PAGE_ITEM = item('A page', 'One page on the web, with its words and its links to other pages.', (ctx) => {
  box(ctx, light, dark, 16, 3, 28, 30);
  for (let i = 0; i < 4; i++) rect(ctx, light, 20, 9 + i * 6, [20, 14, 18, 10][i]!, 2);
});
const LIST_ITEM = item('Word list', 'For each word, the pages that hold it. Like the index at the back of a book.', (ctx) => {
  for (let i = 0; i < 3; i++) {
    rect(ctx, light, 6, 7 + i * 9, 16, 3);
    for (let k = 0; k < 3 - i; k++) rect(ctx, metal, 28 + k * 9, 7 + i * 9, 6, 3);
  }
});
const LINK_ITEM = item('Link', 'Words on one page that take you to another. Whoever wrote them thought that page worth visiting.', (ctx) => {
  line(ctx, light, 6, 18, 48, 18, 2);
  line(ctx, light, 40, 12, 48, 18, 2);
  line(ctx, light, 40, 24, 48, 18, 2);
});
const PC_ITEM = item('A cheap machine', 'An ordinary PC. Slower than a great computer, far cheaper, and sooner or later it stops.', (ctx) => {
  box(ctx, light, mid, 12, 8, 36, 22);
  rect(ctx, light, 16, 13, 18, 2);
  rect(ctx, GREEN, 40, 13, 4, 4);
});
const BUNDLE_ITEM = item('Bundle of pages', 'A share of all the pages. One machine can read it through and report what it found.', (ctx) => {
  for (let i = 0; i < 3; i++) box(ctx, light, dark, 16 + i * 4, 6 + i * 5, 26, 18);
});

const spot = (id: string, label: string, x: number, y: number, w: number, h: number, run: () => void, pressed?: boolean): Hot => ({
  id,
  label,
  x,
  y,
  w,
  h,
  run,
  ...(pressed === undefined ? {} : { pressed }),
});
function tile(ctx: Ctx, x: number, y: number, w: number, h: number, words: string, on = false): void {
  box(ctx, on ? light : metal, on ? light : mid, x, y, w, h);
  text(ctx, on ? dark : light, words, x + w / 2, y + Math.floor((h - 5) / 2), { small: true, align: 'center' });
}
const note = () => el('p', { className: 'now', attrs: { role: 'status' } });
const small = (words: string) => el('p', { className: 'small', textContent: words });
const panelOf = (...children: Node[]) => el('div', { className: 'stacked' }, ...children);
const keys = (test: string) => `Keys: Tab or arrows to a button on the picture, Space to press, T ${test}, H hint, W what is this.`;

// ---- The word list ----

export const listing: StepDef['create'] = (context) => {
  const filed = new Set<string>();
  const answer = new Set<string>();
  const status = note();
  const own = context.store.data.parts.webapp === 'own';
  const number = (id: string) => s.PAGES.findIndex((p) => p.id === id) + 1;
  const list = () => s.index(s.PAGES.filter((p) => filed.has(p.id)));
  const PLACE = (i: number): [number, number] => [6 + (i % 2) * 90, 18 + Math.floor(i / 2) * 36];

  const view = desk(theme, {}, (ctx) => {
    text(ctx, metal, 'PRESS A PAGE TO READ IT ONCE', 6, 6, { small: true });
    text(ctx, metal, 'THE WORD LIST', 192, 6, { small: true });
    s.PAGES.forEach((p, i) => {
      const [x, y] = PLACE(i);
      box(ctx, filed.has(p.id) ? light : metal, filed.has(p.id) ? mid : dark, x, y, 86, 32);
      text(ctx, light, `${i + 1}: ${p.name}`, x + 4, y + 4, { small: true });
      const words = filed.has(p.id) ? [...new Set(p.words)].join(' ').toUpperCase() : '???';
      text(ctx, metal, words.slice(0, 20), x + 4, y + 16, { small: true });
      text(ctx, metal, words.slice(20), x + 4, y + 23, { small: true });
    });
    box(ctx, metal, dark, 190, 14, 124, 112);
    [...list()].slice(0, 12).forEach(([word, ids], i) => {
      text(ctx, s.QUERY.includes(word) ? light : metal, word.toUpperCase(), 196, 20 + i * 9, { small: true });
      text(ctx, s.QUERY.includes(word) ? light : metal, ids.map(number).join(' '), 248, 20 + i * 9, { small: true });
    });
    box(ctx, light, dark, 6, 130, 308, 16);
    text(ctx, light, 'SEARCH: RYE BREAD. PRESS THE PAGES HOLDING BOTH WORDS.', 160, 136, { small: true, align: 'center' });
    s.PAGES.forEach((p, i) => tile(ctx, 40 + i * 40, 150, 34, 18, String(i + 1), answer.has(p.id)));
  });

  const show = () => {
    spots();
    context.changed();
  };
  const spots = () =>
    view.hot([
      ...s.PAGES.map((p, i) =>
        spot(p.id, `Read page ${i + 1}, ${p.name}`, ...PLACE(i), 86, 32, () => {
          filed.add(p.id);
          status.textContent = `Page ${i + 1} holds: ${[...new Set(p.words)].join(', ')}.`;
          audio.play('page');
          show();
        }, filed.has(p.id)),
      ),
      ...s.PAGES.map((p, i) =>
        spot(`a${i + 1}`, `Answer includes page ${i + 1}`, 40 + i * 40, 150, 34, 18, () => {
          if (!answer.delete(p.id)) answer.add(p.id);
          audio.play('pick');
          show();
        }, answer.has(p.id)),
      ),
    ]);
  const set = (f: readonly string[], a: readonly string[]) => {
    filed.clear();
    answer.clear();
    f.forEach((id) => filed.add(id));
    a.forEach((id) => answer.add(id));
    status.textContent = '';
    show();
  };
  spots();
  const all = s.PAGES.map((p) => p.id);

  return {
    el: view.el,
    panel: panelOf(
      small(own ? 'The search arrives over the web server you built.' : 'The search arrives over a ready-made web server.'),
      small('Reading a billion pages for every search, at one a second, would take about 30 years.'),
      status,
    ),
    testLabel: 'Answer the search',
    score: () => (filed.size / s.PAGES.length) * 0.5 + (answer.size ? 0.2 : 0),
    async test() {
      if (filed.size < s.PAGES.length) return fail(`${s.PAGES.length - filed.size} page(s) are not in the list yet. A search can only find what was read beforehand.`);
      const right = s.search(list(), s.QUERY);
      const extra = [...answer].find((id) => !right.includes(id));
      const missing = right.find((id) => !answer.has(id));
      await pause(300);
      if (extra) return fail(`Page ${number(extra)} does not hold both words. Compare the two lines in the word list.`);
      if (missing) return fail(`A page holding both words is missing. Compare the lines for RYE and BREAD.`);
      return win;
    },
    async solve() {
      set(all, []);
      await pause(400);
      set(all, s.search(s.index(s.PAGES), s.QUERY));
      await pause(400);
    },
    clear: () => set([], []),
    bench: [PAGE_ITEM, LIST_ITEM],
    keys: keys('answer'),
    save: () => undefined,
  };
};

// ---- Which comes first ----

const AT: Record<string, [number, number]> = {
  bakery: [52, 36],
  diary: [164, 36],
  watches: [164, 128],
  guide: [108, 84],
  mill: [28, 128],
  club: [96, 138],
  x1: [128, 152],
  x2: [150, 160],
  x3: [190, 160],
  x4: [208, 146],
};
const SHORT: Record<string, string> = { bakery: 'BAKERY', diary: 'DIARY', watches: 'WATCHES', guide: 'GUIDE', mill: 'MILL', club: 'CLUB' };

export const ranking: StepDef['create'] = () => {
  const counted = new Set<number>();
  let farm = false;
  let weigh = false;
  const status = note();
  const links = () => (farm ? [...s.LINKS, ...s.FARM] : s.LINKS);
  const all = () => counted.size === s.LINKS.length;
  const by = (): s.Ranking => (!all() ? 'words' : weigh ? 'weighted' : 'links');
  const order = () => s.rank(by(), links());
  /** Where an arrow is pressed: nearer its end, so links that run both ways stay apart. */
  const mark = ([from, to]: s.Link): [number, number] => [AT[from]![0] + (AT[to]![0] - AT[from]![0]) * 0.7, AT[from]![1] + (AT[to]![1] - AT[from]![1]) * 0.7];

  const view = desk(theme, {}, (ctx) => {
    text(ctx, metal, 'ARROWS ARE LINKS. PRESS EACH ARROW TO COUNT IT.', 6, 6, { small: true });
    links().forEach((l, i) => {
      const [from, to] = [AT[l[0]]!, AT[l[1]]!];
      const [x, y] = mark(l);
      const done = counted.has(i) || i >= s.LINKS.length;
      line(ctx, done ? light : mid, from[0], from[1], to[0], to[1]);
      const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
      const long = Math.hypot(dx, dy);
      // An arrow head at the pressing place.
      for (const side of [-1, 1]) line(ctx, done ? light : metal, x, y, x - (dx / long) * 6 + (dy / long) * 4 * side, y - (dy / long) * 6 - (dx / long) * 4 * side);
    });
    for (const [id, [x, y]] of Object.entries(AT)) {
      if (id.startsWith('x')) {
        if (farm) box(ctx, RED, light, x - 4, y - 4, 9, 9);
        continue;
      }
      box(ctx, light, mid, x - 22, y - 8, 44, 16);
      text(ctx, light, SHORT[id]!, x, y - 2, { small: true, align: 'center' });
    }
    box(ctx, metal, dark, 228, 16, 86, 114);
    text(ctx, metal, 'RESULTS FOR', 234, 22, { small: true });
    text(ctx, light, 'RYE BREAD', 234, 30, { small: true });
    order().forEach((id, i) => {
      const y = 44 + i * 26;
      box(ctx, i === 0 ? light : mid, dark, 232, y, 78, 22);
      text(ctx, light, `${i + 1}. ${SHORT[id]}`, 236, y + 4, { small: true });
      const worth = by() === 'words' ? `${s.mentions(id)} MENTIONS` : `${s.score(links(), id, weigh)} VOTE${s.score(links(), id, weigh) === 1 ? '' : 'S'}`;
      text(ctx, metal, worth, 236, y + 13, { small: true });
    });
    tile(ctx, 228, 134, 86, 36, weigh ? 'WEIGHING: ON' : 'WEIGH LINKS', weigh);
  });

  const spots = () =>
    view.hot([
      ...s.LINKS.map((l, i) => {
        const [x, y] = mark(l);
        return spot(`l${i}`, `Count the link from ${SHORT[l[0]]!.toLowerCase()} to ${SHORT[l[1]]!.toLowerCase()}`, x - 6, y - 6, 12, 12, () => {
          counted.add(i);
          status.textContent = `${counted.size} of ${s.LINKS.length} links counted.`;
          audio.play('tick');
          spots();
        }, counted.has(i));
      }),
      spot('weigh', 'Weigh each link by the links its own page has', 228, 134, 86, 36, () => {
        weigh = !weigh;
        status.textContent = weigh ? 'A link now counts as many votes as its own page has links to it.' : 'Every link counts one vote.';
        audio.play('pick');
        spots();
      }, weigh),
    ]);
  const restart = () => {
    counted.clear();
    farm = weigh = false;
    status.textContent = '';
    spots();
  };
  spots();

  return {
    el: view.el,
    panel: panelOf(small('Which page should come first? Pages that only repeat the words are not the answer.'), status),
    testLabel: 'Show results',
    score: () => (counted.size / s.LINKS.length) * 0.6 + (weigh ? 0.3 : 0),
    async test() {
      await pause(300);
      if (!all()) return fail(`WATCHES is first: it says "rye bread" most often. Count every link, ${s.LINKS.length - counted.size} still to go.`);
      // Once the counting works, the seller fights back.
      if (!farm) {
        farm = true;
        audio.play('buzz');
        await pause(700);
        if (!weigh) return fail('The watch seller made four empty pages that link to the watches. Now it is first again.');
      }
      const first = order()[0];
      return first === 'bakery' && weigh ? win : fail('Empty pages still count. A link from a page that nobody links to should be worth little.');
    },
    async solve() {
      restart();
      for (let i = 0; i < s.LINKS.length; i++) {
        counted.add(i);
        await pause(200);
      }
      farm = true;
      await pause(500);
      weigh = true;
      spots();
      await pause(500);
    },
    clear: restart,
    bench: [PAGE_ITEM, LINK_ITEM],
    keys: keys('show results'),
    save: () => undefined,
  };
};

// ---- Deal out the reading ----

const COLUMN = 38;
const column = (m: number) => 8 + m * COLUMN;

export const dealing: StepDef['create'] = (context) => {
  const stored = saved(context.saved);
  let dealt: number[] = Array.isArray(stored.dealt)
    ? stored.dealt.filter((m): m is number => Number.isInteger(m) && m >= 0 && m < s.MACHINES).slice(0, s.PILE.length)
    : [];
  /** How far the reading has got, in ticks. -1 before it starts. */
  let now = -1;
  let joined = false;
  const status = note();

  const view = desk(theme, {}, (ctx) => {
    text(ctx, metal, `PRESS A MACHINE TO GIVE IT THE NEXT BUNDLE. ALL DONE BY TICK ${s.DEADLINE}.`, 8, 6, { small: true });
    text(ctx, metal, 'PILE', 8, 18, { small: true });
    s.PILE.slice(dealt.length).forEach((size, i) => {
      box(ctx, i === 0 ? light : metal, i === 0 ? mid : dark, 30 + i * 23, 14, 21, 14);
      text(ctx, light, String(size), 40 + i * 23, 19, { small: true, align: 'center' });
    });
    const load = s.loads(dealt);
    load.forEach((total, m) => {
      const x = column(m);
      // Bundles stack up from the machine; read ones turn green.
      let base = 120;
      let read = now;
      dealt.forEach((who, i) => {
        if (who !== m) return;
        const h = s.PILE[i]! * 7;
        base -= h;
        box(ctx, light, mid, x, base, 30, h - 1);
        const done = Math.max(0, Math.min(s.PILE[i]!, read));
        if (done > 0) rect(ctx, GREEN, x + 1, base + h - 2 - done * 7, 28, done * 7);
        read -= s.PILE[i]!;
        text(ctx, light, String(s.PILE[i]), x + 15, base + Math.floor(h / 2) - 3, { small: true, align: 'center' });
      });
      tile(ctx, x, 124, 30, 22, `PC ${m + 1}`);
      text(ctx, total > s.DEADLINE ? light : metal, `${total}${total > s.DEADLINE ? '!' : ''}`, x + 15, 150, { small: true, align: 'center' });
    });
    for (let x = 6; x < 314; x += 5) rect(ctx, RED, x, 120 - s.DEADLINE * 7, 3, 1);
    if (now >= 0) text(ctx, light, `TICK ${now}`, 312, 32, { small: true, align: 'right' });
    if (joined) tag(ctx, light, BLUE, light, 'ONE LIST: RYE 1 2 3 6   BREAD 1 2 5 6', 160, 162, false);
  });

  const changed = () => {
    now = -1;
    joined = false;
    status.textContent = `${dealt.length} of ${s.PILE.length} bundles dealt.`;
    context.changed();
  };
  view.hot(
    Array.from({ length: s.MACHINES }, (_, m) =>
      spot(`m${m}`, `Give the next bundle to machine ${m + 1}`, column(m), 124, 30, 22, () => {
        if (dealt.length >= s.PILE.length) return;
        dealt.push(m);
        audio.play('pick');
        changed();
      }),
    ),
  );
  status.textContent = `${dealt.length} of ${s.PILE.length} bundles dealt.`;

  return {
    el: view.el,
    panel: panelOf(small('Each machine reads its own bundles, all at the same time. The job ends when the slowest one does.'), status),
    testLabel: 'Start reading',
    undo: () => {
      dealt.pop();
      changed();
    },
    score: () => (dealt.length / s.PILE.length) * 0.5 + (s.finishTime(dealt) <= s.DEADLINE ? 0.4 : 0),
    async test() {
      if (dealt.length < s.PILE.length) return fail(`${s.PILE.length - dealt.length} bundle(s) are still on the pile.`);
      const end = s.finishTime(dealt);
      joined = false;
      for (now = 0; now <= end; now++) {
        audio.play('tick');
        await pause(260);
      }
      now = end;
      if (end > s.DEADLINE) {
        const load = s.loads(dealt);
        const slow = load.indexOf(end);
        const idle = load.filter((l) => l < end / 2).length;
        return fail(`PC ${slow + 1} was still reading at tick ${end}, while ${idle} machine(s) sat mostly idle. Press Clear and spread it.`);
      }
      joined = true;
      await pause(600);
      return win;
    },
    async solve() {
      dealt = s.goodDeal();
      changed();
      await pause(600);
    },
    clear: () => {
      dealt = [];
      changed();
    },
    bench: [BUNDLE_ITEM, PC_ITEM],
    keys: keys('start') + ' Z takes back.',
    save: () => ({ dealt }),
  };
};

// ---- Machines die ----

export const copying: StepDef['create'] = (context) => {
  let shelf = s.newShelf(1);
  let started = false;
  const status = note();
  const letter = (b: number) => s.BUNDLES[b]!;

  const view = desk(theme, {}, (ctx, time) => {
    text(ctx, metal, 'COPIES OF EACH BUNDLE', 8, 8, { small: true });
    [1, 2, 3, 4].forEach((c, i) => tile(ctx, 96 + i * 30, 4, 26, 14, String(c), shelf.copies === c));
    text(ctx, s.fits(shelf.copies) ? light : RED, `DISK: ${shelf.copies * s.BUNDLES.length} OF ${s.ROOM * s.MACHINES}`, 312, 8, { small: true, align: 'right' });
    const wait = s.waiting(shelf);
    for (let m = 0; m < s.MACHINES; m++) {
      const x = column(m);
      const up = s.alive(shelf, m);
      const offers = wait !== null && s.survivors(shelf, wait).includes(m);
      box(ctx, offers && Math.floor(time / 350) % 2 ? light : up ? metal : RED, up ? mid : dark, x, 28, 30, 88);
      text(ctx, light, up ? `PC ${m + 1}` : 'DEAD', x + 15, 32, { small: true, align: 'center' });
      text(ctx, metal, 'HOLDS', x + 15, 44, { small: true, align: 'center' });
      const held = s.BUNDLES.split('').map((_, b) => b).filter((b) => s.holders(b, shelf.copies).includes(m));
      text(ctx, up ? light : mid, held.map(letter).join(''), x + 15, 52, { small: true, align: 'center' });
      text(ctx, metal, 'READS', x + 15, 66, { small: true, align: 'center' });
      shelf.worker
        .flatMap((w, b) => (w === m ? [b] : []))
        .forEach((b, i) => {
          box(ctx, light, BLUE, x + 4, 74 + i * 11, 22, 10);
          text(ctx, light, letter(b), x + 15, 76 + i * 11, { small: true, align: 'center' });
        });
      if (up && started) rect(ctx, GREEN, x + 2, 112, Math.min(26, ((time / 90 + m * 11) % 30) | 0), 2);
    }
    tile(ctx, 8, 128, 130, 18, !started ? 'START THE MORNING' : shelf.dead < s.DEATHS.length ? 'CARRY ON' : 'THE MORNING IS OVER', false);
    if (wait !== null) tag(ctx, light, dark, light, `BUNDLE ${letter(wait)} NEEDS A READER`, 224, 132, false);
    const gone = s.lost(shelf);
    if (gone.length) tag(ctx, light, RED, light, `LOST: ${gone.map(letter).join(' ')}`, 224, 150, false);
    text(ctx, metal, 'A DEAD MACHINE TAKES ITS WHOLE DISK AND ITS UNFINISHED WORK.', 8, 160, { small: true });
  });

  const spots = () =>
    view.hot([
      ...[1, 2, 3, 4].map((c, i) =>
        spot(`c${c}`, `Keep ${c} cop${c === 1 ? 'y' : 'ies'} of each bundle`, 96 + i * 30, 4, 26, 14, () => {
          if (started) return void (status.textContent = 'The morning has begun. Press Clear to change the copies.');
          shelf = s.newShelf(c);
          status.textContent = `${c} cop${c === 1 ? 'y' : 'ies'}: ${c * s.BUNDLES.length} bundles on disk. There is room for ${s.ROOM * s.MACHINES}.`;
          audio.play('pick');
          spots();
          context.changed();
        }, shelf.copies === c),
      ),
      spot('go', 'Run the morning on', 8, 128, 130, 18, carryOn),
      ...Array.from({ length: s.MACHINES }, (_, m) =>
        spot(`m${m}`, `Give the waiting bundle to machine ${m + 1}${s.alive(shelf, m) ? '' : ', which is dead'}`, column(m), 28, 30, 88, () => take(m)),
      ),
    ]);
  const carryOn = () => {
    if (!s.fits(shelf.copies)) return void ((status.textContent = `Four copies do not fit. Each disk has room for ${s.ROOM} bundles.`), audio.play('fail'));
    const wait = s.waiting(shelf);
    if (wait !== null && s.survivors(shelf, wait).length) return void (status.textContent = `First find a reader for bundle ${letter(wait)}.`);
    if (shelf.dead >= s.DEATHS.length) return;
    started = true;
    const gone = s.DEATHS[shelf.dead]!;
    shelf = s.die(shelf);
    const now = s.waiting(shelf);
    status.textContent = `PC ${gone + 1} died.${now !== null ? (s.survivors(shelf, now).length ? ` Press a machine that holds a copy of ${letter(now)}.` : ` Nobody else holds ${letter(now)}.`) : ''}`;
    audio.play('buzz');
    spots();
    context.changed();
  };
  const take = (m: number) => {
    const b = s.waiting(shelf);
    if (b === null) return;
    const next = s.hand(shelf, m);
    if (next === shelf) {
      status.textContent = s.alive(shelf, m) ? `PC ${m + 1} holds no copy of bundle ${letter(b)}.` : `PC ${m + 1} is dead.`;
      return void audio.play('fail');
    }
    shelf = next;
    status.textContent = `PC ${m + 1} now reads bundle ${letter(b)}.`;
    audio.play('wire');
    spots();
    context.changed();
  };
  const restart = (copies = 1) => {
    shelf = s.newShelf(copies);
    started = false;
    status.textContent = '';
    spots();
    context.changed();
  };
  spots();

  return {
    el: view.el,
    panel: panelOf(small('Every bundle must be read by the end of the morning, whatever breaks. Press Clear to try another plan.'), status),
    testLabel: 'Check the work',
    score: () => (s.fits(shelf.copies) ? shelf.copies / 3 : 0) * 0.4 + (shelf.dead / s.DEATHS.length) * 0.4,
    async test() {
      await pause(300);
      if (!s.fits(shelf.copies)) return fail(`Four copies do not fit. Each disk has room for ${s.ROOM} bundles.`);
      const gone = s.lost(shelf);
      if (gone.length) return fail(`${gone.length > 1 ? 'Bundles' : 'Bundle'} ${gone.map(letter).join(' and ')} ${gone.length > 1 ? 'were' : 'was'} only on machines that died. Those pages are gone from the list.`);
      if (!started || shelf.dead < s.DEATHS.length) return fail('The morning is not over. Run it on.');
      const b = s.waiting(shelf);
      return b === null ? win : fail(`Bundle ${letter(b)} has no reader. Give it to a machine that holds a copy.`);
    },
    async solve() {
      restart(3);
      while (shelf.dead < s.DEATHS.length) {
        carryOn();
        await pause(400);
        for (let b = s.waiting(shelf); b !== null; b = s.waiting(shelf)) {
          take(s.survivors(shelf, b)[0]!);
          await pause(300);
        }
      }
    },
    clear: () => restart(),
    bench: [PC_ITEM, BUNDLE_ITEM],
    keys: keys('check'),
    save: () => undefined,
  };
};
