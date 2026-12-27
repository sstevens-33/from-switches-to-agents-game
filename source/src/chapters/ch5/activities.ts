// Chapter 5's puzzles. Its mechanic is a line that never stands still: packets overtake and
// vanish, cables are cut while parcels travel, and someone is always listening.
import { audio } from '../../engine/audio';
import { el } from '../../engine/dom';
import { box, disc, line, rect, text, textWidth, type Ctx } from '../../engine/pixel';
import type { StepDef } from '../../engine/types';
import * as n from '../../sim/net';
import { desk, type Desk, type Hot } from '../ch3/desk';
import { benchItem, fail, oneOf, pause, saved, tag, win } from '../ch4/common';
import { BLUE, GREEN, RED, TEAL, THEME } from './shop';

const theme = THEME;
const { dark, mid, metal, light } = theme;

const item = (name: string, about: string, draw: (ctx: Ctx) => void) => benchItem(theme, name, about, draw);
const PACKET_ITEM = item('Packet', 'A small piece of a message, sent on its own. It can take its own road, arrive late or vanish.', (ctx) => {
  box(ctx, light, mid, 14, 8, 32, 20);
  rect(ctx, light, 14, 14, 32, 1);
  text(ctx, light, '2 OF 5', 30, 19, { small: true, align: 'center' });
});
const LINE_ITEM = item('The line', 'Wires and machines between two towns. It promises to try, and nothing more.', (ctx) => {
  line(ctx, light, 4, 26, 24, 12);
  line(ctx, light, 24, 12, 38, 24);
  line(ctx, light, 38, 24, 56, 10);
});
const TIMER_ITEM = item('Timer', 'The timer from chapter 4. It counts how long each packet has waited for a reply.', (ctx) => {
  box(ctx, light, mid, 18, 8, 24, 22);
  line(ctx, light, 30, 19, 30, 12);
  line(ctx, light, 30, 19, 36, 19);
});
const DIRECTORY_ITEM = item('Name server', 'A machine that answers questions about names: an address, or who to ask next.', (ctx) => {
  box(ctx, light, mid, 16, 6, 28, 24);
  for (let i = 0; i < 3; i++) rect(ctx, light, 20, 11 + i * 6, 20, 2);
});
const ROUTER_ITEM = item('Router', 'A machine where cables meet. It reads a packet’s address and passes it to a neighbour.', (ctx) => {
  box(ctx, light, mid, 18, 10, 24, 16);
  line(ctx, light, 4, 18, 18, 18);
  line(ctx, light, 42, 18, 56, 8);
  line(ctx, light, 42, 18, 56, 28);
});
const EVE_ITEM = item('Eve', 'Someone on the line. She hears everything that crosses it, and can send things of her own.', (ctx) => {
  disc(ctx, light, 30, 15, 9, 6);
  disc(ctx, dark, 30, 15, 3);
  text(ctx, light, 'EVE', 30, 27, { small: true, align: 'center' });
});
const CERT_ITEM = item('Certificate', 'A card saying which name goes with which lock, signed by somebody else.', (ctx) => {
  box(ctx, light, dark, 8, 6, 44, 24);
  for (let i = 0; i < 3; i++) rect(ctx, light, 12, 10 + i * 5, 26, 2);
  disc(ctx, light, 44, 22, 4);
});
const SERVER_ITEM = item('Server', 'A computer that waits for requests and answers them. The bakery’s is in the back room.', (ctx) => {
  box(ctx, light, mid, 18, 4, 24, 28);
  for (let i = 0; i < 4; i++) rect(ctx, light, 22, 9 + i * 6, 16, 2);
});
const BROWSER_ITEM = item('Browser', 'The program on May’s computer that asks for pages and draws them. She can change anything in it.', (ctx) => {
  box(ctx, light, dark, 8, 4, 44, 28);
  rect(ctx, light, 8, 4, 44, 6);
  for (let i = 0; i < 3; i++) rect(ctx, metal, 14, 15 + i * 5, 26, 2);
});

// ---- Small shared pieces ----

/** A pressable tile, lit when chosen. */
function tile(ctx: Ctx, x: number, y: number, w: number, h: number, words: string, on = false): void {
  box(ctx, on ? light : metal, on ? light : mid, x, y, w, h);
  text(ctx, on ? dark : light, words, x + w / 2, y + Math.floor((h - 5) / 2), { small: true, align: 'center' });
}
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
const note = () => el('p', { className: 'now', attrs: { role: 'status' } });
const small = (words: string) => el('p', { className: 'small', textContent: words });
const panelOf = (...children: (Node | null)[]) => el('div', { className: 'stacked' }, ...children.filter((c): c is Node => c !== null));
const keys = (test: string) => `Keys: Tab or arrows to a button on the picture, Space to press, T ${test}, H hint, W what is this.`;

// ---- Cut it into packets ----

export const cutting: StepDef['create'] = (context) => {
  const stored = saved(context.saved);
  const cuts = new Set<number>(Array.isArray(stored.cuts) ? stored.cuts.filter((c): c is number => Number.isInteger(c) && c > 0 && c < n.ORDER.length) : []);
  const stamps: n.Stamps = { to: stored.to === true, number: stored.number === true, total: stored.total === true };
  /** Packets the shop has, in the order they came, and the one still travelling. */
  let got: number[] = [];
  let flying: { packet: number; at: number } | null = null;
  let read = '';
  const status = note();
  const CELL = 8;
  const LEFT = 20;

  const view: Desk = desk(theme, {}, (ctx) => {
    const parts = n.pieces(n.ORDER, cuts);
    text(ctx, metal, `THE LINE CARRIES ${n.ROOM} LETTERS AT A TIME. PRESS BETWEEN LETTERS TO CUT.`, 8, 8, { small: true });
    let from = 0;
    parts.forEach((p, i) => {
      const x = LEFT + from * CELL;
      const long = p.length > n.ROOM;
      box(ctx, long ? RED : metal, i % 2 ? mid : dark, x, 20, p.length * CELL, 17);
      text(ctx, long ? light : metal, long ? `${p.length}!` : String(p.length), x + (p.length * CELL) / 2, 40, { small: true, align: 'center' });
      from += p.length;
    });
    [...n.ORDER].forEach((c, i) => text(ctx, light, c, LEFT + i * CELL + 2, 25));
    for (const c of cuts) for (let y = 17; y < 46; y += 4) rect(ctx, light, LEFT + c * CELL - 1, y, 2, 2);
    text(ctx, metal, 'WRITE ON EACH PACKET', 8, 54, { small: true });
    tile(ctx, 8, 62, 96, 14, 'WHERE IT GOES', stamps.to);
    tile(ctx, 112, 62, 96, 14, 'ITS NUMBER', stamps.number);
    tile(ctx, 216, 62, 96, 14, 'HOW MANY IN ALL', stamps.total);
    const label = [stamps.to ? 'TO SHOP' : 'TO ?', stamps.number ? `NO 2${stamps.total ? ` OF ${parts.length}` : ''}` : stamps.total ? `1 OF ${parts.length}?` : ''].filter(Boolean).join('  ');
    const packet = `${label}  '${parts[1] ?? parts[0]!}'`;
    const wide = Math.max(136, textWidth(packet, { small: true }) + 10);
    box(ctx, light, dark, 160 - wide / 2, 82, wide, 15);
    text(ctx, light, packet, 160, 87, { small: true, align: 'center' });
    // Two roads to the shop, one quicker than the other.
    for (const [y, words] of [[108, 'BY THE COAST'], [124, 'OVER THE HILLS']] as const) {
      line(ctx, mid, 34, y, 286, y);
      text(ctx, metal, words, 160, y - 7, { small: true, align: 'center' });
    }
    text(ctx, metal, 'MAY', 8, 114, { small: true });
    text(ctx, metal, 'SHOP', 292, 114, { small: true });
    if (flying) {
      const y = flying.packet % 2 ? 108 : 124;
      const x = 34 + flying.at * 232;
      box(ctx, light, BLUE, x, y - 5, 20, 11);
      text(ctx, light, stamps.number ? String(flying.packet + 1) : '?', x + 10, y - 2, { small: true, align: 'center' });
    }
    box(ctx, metal, dark, 8, 138, 304, 32);
    text(ctx, metal, 'THE SHOP READS', 12, 142, { small: true });
    const words = read || got.map((i) => parts[i] ?? '').join('');
    text(ctx, light, words.slice(0, 48), 12, 156);
  });

  const changed = () => {
    got = [];
    flying = null;
    read = '';
    status.textContent = `${n.pieces(n.ORDER, cuts).length} packet(s), ${cuts.size} cut(s).`;
    context.changed();
  };
  const spots = () =>
    view.hot([
      ...Array.from({ length: n.ORDER.length - 1 }, (_, k) => {
        const i = k + 1;
        const word = `between "${n.ORDER.slice(Math.max(0, i - 3), i)}" and "${n.ORDER.slice(i, i + 3)}"`;
        return spot(`cut${i}`, `Cut ${word}, place ${i}`, LEFT + i * CELL - CELL / 2, 18, CELL, 28, () => {
          if (!cuts.delete(i)) cuts.add(i);
          audio.play('cut');
          spots();
          changed();
        }, cuts.has(i));
      }),
      ...(
        [
          ['to', 'Write where it goes', 8],
          ['number', 'Write its number', 112],
          ['total', 'Write how many there are', 216],
        ] as const
      ).map(([id, words, x]) =>
        spot(id, words, x, 62, 96, 14, () => {
          stamps[id] = !stamps[id];
          audio.play('pick');
          spots();
          changed();
        }, stamps[id]),
      ),
    ]);
  const set = (places: readonly number[], next: n.Stamps) => {
    cuts.clear();
    places.forEach((c) => cuts.add(c));
    Object.assign(stamps, next);
    spots();
    changed();
  };
  spots();
  status.textContent = `${n.pieces(n.ORDER, cuts).length} packet(s), ${cuts.size} cut(s).`;

  return {
    el: view.el,
    panel: panelOf(small("May's order must cross the line to the shop. You are her machine: pack it."), status),
    testLabel: 'Send it',
    score: () => {
      const fit = n.pieces(n.ORDER, cuts).every((p) => p.length <= n.ROOM) ? 0.4 : 0;
      return fit + [stamps.to, stamps.number, stamps.total].filter(Boolean).length * 0.2;
    },
    async test() {
      got = [];
      read = '';
      const result = n.post(n.ORDER, cuts, stamps);
      if (result.problem === 'big') return fail('A piece is longer than 8 letters. The line cannot carry it.');
      if (result.problem === 'address') return fail('A packet with no address has nowhere to go. It stops at the first junction.');
      const order = n.arrivals(n.pieces(n.ORDER, cuts).length);
      // Without a count, this run shows what happens when the last packet is lost.
      const lost = result.problem === 'end' ? order.length - 1 : -1;
      for (const packet of order) {
        for (let at = 0; at <= 1; at += 0.2) {
          flying = { packet, at: packet === lost ? at / 2 : at };
          await pause(35);
        }
        flying = null;
        audio.play(packet === lost ? 'fail' : 'tick');
        if (packet !== lost) got.push(packet);
        if (stamps.number) got.sort((a, b) => a - b);
      }
      read = result.read;
      if (result.problem === 'order') return fail(`Packets overtook each other on the two roads. The shop reads: "${result.read}".`);
      if (result.problem === 'end') return fail(`The last packet was lost, and the shop never knew there was one more. It reads: "${result.read}".`);
      return win;
    },
    async solve() {
      set([8, 16, 24, 32], { to: true, number: true, total: true });
      await pause(500);
    },
    clear: () => set([], { to: false, number: false, total: false }),
    bench: [PACKET_ITEM, LINE_ITEM],
    keys: keys('send'),
    save: () => ({ cuts: [...cuts], ...stamps }),
  };
};

// ---- Get every piece there ----

const REPLY = ['YES. 24', 'BUNS AND', '6 LOAVES', 'ON WAY.'];

export const resending: StepDef['create'] = (context) => {
  let state = n.newLine();
  /** How long each confirmed packet took to be answered. */
  let took: (number | null)[] = Array(n.PACKETS).fill(null);
  let open = false;
  const status = note();
  const log = el('ol', { className: 'log', attrs: { 'aria-label': 'What happened on the line' } });
  const own = context.store.data.parts.scheduler === 'own';

  const view = desk(theme, {}, (ctx) => {
    text(ctx, metal, 'THE SHOP (YOU)', 8, 8, { small: true });
    text(ctx, metal, "MAY'S SIDE", 312, 8, { small: true, align: 'right' });
    text(ctx, light, `SENT ${state.sends} OF ${n.SEND_LIMIT}   TICK ${state.now}`, 160, 8, { small: true, align: 'center' });
    REPLY.forEach((words, i) => {
      const y = 18 + i * 31;
      const done = state.confirmed[i];
      const sent = state.sentAt[i];
      box(ctx, done ? GREEN : metal, mid, 8, y, 104, 27);
      text(ctx, light, `${i + 1}: ${words}`, 12, y + 4, { small: true });
      const line2 = done ? `GOT IT. TOOK ${took[i] ?? '?'}` : sent === null ? 'NOT SENT: PRESS' : `WAITING ${state.now - sent!}`;
      text(ctx, done ? light : metal, line2, 12, y + 17, { small: true });
      // May's side stays dark until the morning is judged.
      box(ctx, metal, dark, 222, y, 90, 27);
      if (open) {
        text(ctx, light, state.holds[i] ? words : 'NOTHING', 267, y + 11, { small: true, align: 'center' });
      } else text(ctx, mid, '? ? ?', 267, y + 11, { small: true, align: 'center' });
    });
    // The line: nobody can see inside it.
    box(ctx, mid, dark, 134, 18, 66, 120);
    for (let y = 22; y < 134; y += 9) for (let x = 138 + (y % 2) * 4; x < 196; x += 12) rect(ctx, mid, x, y, 4, 2);
    text(ctx, metal, 'THE LINE', 167, 72, { small: true, align: 'center' });
    for (const f of state.flights) {
      const span = f.kind === 'data' ? n.ONE_WAY + 1 : n.ONE_WAY;
      const t = Math.min(1, Math.max(0, 1 - (f.due - state.now) / (span + 0.2)));
      const x = f.kind === 'data' ? 112 + t * 100 : 210 - t * 100;
      const y = 22 + f.packet * 31 + (f.kind === 'data' ? 0 : 13);
      // Hidden while it is inside.
      if (x > 128 && x < 196) continue;
      box(ctx, light, f.kind === 'data' ? BLUE : TEAL, x, y, 12, 9);
      text(ctx, light, String(f.packet + 1), x + 6, y + 2, { small: true, align: 'center' });
    }
    tile(ctx, 8, 146, 104, 15, 'WAIT ONE TICK');
    text(ctx, metal, 'A SEND TAKES ONE TICK', 120, 148, { small: true });
    text(ctx, metal, `FLOOD THE LINE AFTER ${n.SEND_LIMIT} SENDS`, 120, 156, { small: true });
    text(ctx, metal, own ? 'WAITS COUNTED BY YOUR TIMER' : 'WAITS COUNTED BY A READY-MADE TIMER', 8, 169, { small: true });
  });

  const show = () => {
    status.textContent = state.confirmed.every(Boolean)
      ? 'Every packet has been answered. Check.'
      : `${state.confirmed.filter(Boolean).length} of ${n.PACKETS} answered. Sent ${state.sends} of ${n.SEND_LIMIT}.`;
    log.replaceChildren(
      ...state.log
        .filter((l) => open || l.startsWith('"Got'))
        .slice(-6)
        .map((l) => el('li', { textContent: l })),
    );
  };
  const step = (next: n.Line) => {
    state = next;
    state.confirmed.forEach((ok, i) => ok && (took[i] ??= state.now - state.sentAt[i]!));
    audio.play('tick');
    show();
    context.changed();
  };
  const press = (i: number) => {
    if (open) return;
    if (state.confirmed[i]) return void (status.textContent = `Packet ${i + 1} is already answered. No need.`);
    step(n.sendPacket(state, i));
  };
  view.hot([
    ...REPLY.map((words, i) => spot(`p${i}`, `Send packet ${i + 1}, ${words}`, 8, 18 + i * 31, 104, 27, () => press(i))),
    spot('wait', 'Wait one tick', 8, 146, 104, 15, () => !open && step(n.tick(state))),
  ]);
  const restart = () => {
    state = n.newLine();
    took = Array(n.PACKETS).fill(null);
    open = false;
    show();
    context.changed();
  };
  show();

  return {
    el: view.el,
    panel: panelOf(small('All you ever learn is what comes back. A reply can be lost too.'), status, log),
    testLabel: 'Check',
    score: () => state.confirmed.filter(Boolean).length / n.PACKETS,
    async test() {
      if (!n.delivered(state)) {
        const missing = state.confirmed.flatMap((ok, i) => (ok ? [] : [i + 1]));
        return fail(`No "got it" yet for packet ${missing.join(', ')}. Wait for the reply, or send again.`);
      }
      open = true;
      show();
      if (state.sends > n.SEND_LIMIT) {
        return fail(`You sent ${state.sends} packets for 4. The line is choked. Press Clear, and give replies time to come back.`);
      }
      return win;
    },
    async solve() {
      restart();
      for (let i = 0; i < 60 && !n.delivered(state); i++) {
        const next = n.patient(state);
        step(next === null ? n.tick(state) : n.sendPacket(state, next));
        await pause(220);
      }
    },
    clear: restart,
    bench: [PACKET_ITEM, TIMER_ITEM, LINE_ITEM],
    keys: keys('check'),
    save: () => undefined,
  };
};

// ---- Ask for the number ----

const WHERE: Record<n.ServerId, [number, number]> = { root: [124, 18], org: [16, 62], example: [124, 62], mill: [16, 108], penn: [124, 108] };

export const looking: StepDef['create'] = (context) => {
  const known = new Set<n.ServerId>(['root']);
  let have = false;
  let keep = false;
  let asked = 0;
  let sent = 0;
  let last: n.ServerId | null = null;
  const status = note();

  const view = desk(theme, {}, (ctx) => {
    text(ctx, metal, `WHERE IS ${n.NAME}?  PRESS A SERVER TO ASK IT.`, 8, 6, { small: true });
    for (const [a, b] of [['root', 'org'], ['root', 'example'], ['example', 'mill'], ['example', 'penn']] as const) {
      line(ctx, mid, WHERE[a][0] + 36, WHERE[a][1] + 13, WHERE[b][0] + 36, WHERE[b][1] + 13);
    }
    for (const id of Object.keys(WHERE) as n.ServerId[]) {
      const [x, y] = WHERE[id];
      box(ctx, last === id ? light : metal, known.has(id) ? mid : dark, x, y, 72, 27);
      text(ctx, light, n.SERVERS[id].name, x + 36, y + 6, { small: true, align: 'center' });
      text(ctx, known.has(id) ? light : metal, known.has(id) ? 'NUMBER KNOWN' : 'NUMBER ?', x + 36, y + 17, { small: true, align: 'center' });
    }
    box(ctx, metal, dark, 210, 18, 102, 62);
    text(ctx, metal, "MAY'S NUMBER", 216, 24, { small: true });
    text(ctx, light, have ? n.ADDRESS : '?', 216, 36, { small: true });
    text(ctx, metal, 'QUESTIONS ASKED', 216, 52, { small: true });
    text(ctx, light, String(asked), 216, 62);
    tile(ctx, 210, 88, 102, 18, keep ? 'KEEPING ANSWERS: ON' : 'KEEP AN ANSWER', keep);
    tile(ctx, 210, 112, 102, 22, sent < n.MESSAGES ? `SEND MESSAGE ${sent + 1} OF ${n.MESSAGES}` : 'ALL SENT', false);
    for (let i = 0; i < n.MESSAGES; i++) box(ctx, metal, i < sent ? GREEN : dark, 216 + i * 32, 140, 24, 16);
    text(ctx, metal, 'MESSAGES SENT', 216, 162, { small: true });
    text(ctx, metal, 'YOUR MACHINE STARTS WITH ONE NUMBER: THE ROOT.', 8, 166, { small: true });
  });

  const show = () => {
    spots();
    context.changed();
  };
  const ask = (id: n.ServerId) => {
    const server = n.SERVERS[id];
    if (!known.has(id)) {
      status.textContent = `You have no number for ${server.name}, so you cannot ask it.`;
      return void audio.play('cut');
    }
    asked++;
    last = id;
    if (server.refers) known.add(server.refers);
    if (server.answers) have = true;
    status.textContent = `${server.name} says: ${server.says}`;
    audio.play(server.answers ? 'win' : 'tick');
    show();
  };
  const send = () => {
    if (sent >= n.MESSAGES) return;
    if (!have) {
      status.textContent = 'You do not have her number. A name alone takes a packet nowhere.';
      return void audio.play('fail');
    }
    sent++;
    status.textContent = `Message ${sent} is on its way to ${n.ADDRESS}.`;
    if (!keep && sent < n.MESSAGES) {
      have = false;
      known.clear();
      known.add('root');
      last = null;
      status.textContent += ' Your machine then forgot the number.';
    }
    audio.play('print');
    show();
  };
  const spots = () =>
    view.hot([
      ...(Object.keys(WHERE) as n.ServerId[]).map((id) =>
        spot(id, `Ask ${n.SERVERS[id].name}${known.has(id) ? '' : ', number unknown'}`, ...WHERE[id], 72, 27, () => ask(id)),
      ),
      spot('keep', 'Keep an answer for a while', 210, 88, 102, 18, () => {
        keep = !keep;
        audio.play('pick');
        status.textContent = keep ? 'Answers are now kept until they grow old.' : 'Answers are thrown away after use.';
        show();
      }, keep),
      spot('send', 'Send a message to May', 210, 112, 102, 22, send),
    ]);
  const restart = () => {
    known.clear();
    known.add('root');
    have = keep = false;
    asked = sent = 0;
    last = null;
    status.textContent = '';
    show();
  };
  spots();

  return {
    el: view.el,
    panel: panelOf(small('Send all three messages, asking as few questions as you can.'), status),
    testLabel: 'Check',
    score: () => (have ? 0.4 : 0) + (sent / n.MESSAGES) * 0.5,
    async test() {
      if (sent < n.MESSAGES) return fail(`Only ${sent} of ${n.MESSAGES} messages have gone. Find her number, then send them all.`);
      if (asked > n.questions(true)) {
        return fail(`You asked ${asked} questions for 3 messages. Press Clear, and see what keeping an answer does.`);
      }
      return win;
    },
    async solve() {
      restart();
      keep = true;
      show();
      for (const id of ['root', 'example', 'penn'] as const) {
        ask(id);
        await pause(500);
      }
      for (let i = 0; i < n.MESSAGES; i++) {
        send();
        await pause(350);
      }
    },
    clear: restart,
    bench: [DIRECTORY_ITEM],
    keys: keys('check'),
    save: () => undefined,
  };
};

// ---- Get it there anyway ----

const PLACE: Record<n.NodeId, [number, number]> = { S: [28, 84], A: [96, 40], B: [96, 128], C: [200, 40], D: [200, 128], M: [288, 84] };
const NODE_NAME: Record<n.NodeId, string> = { S: 'SHOP', A: 'A', B: 'B', C: 'C', D: 'D', M: 'MAY' };
const spoken = (id: n.NodeId) => (id === 'S' ? 'the shop' : id === 'M' ? 'May' : id);

export const routing: StepDef['create'] = (context) => {
  const signs = n.noSigns();
  const stored = saved(saved(context.saved).signs);
  for (const r of n.ROUTERS) {
    const s = saved(stored[r]);
    signs[r] = {
      main: oneOf<n.NodeId | null>(n.neighbours(r), s.main, null),
      spare: oneOf<n.NodeId | null>(n.neighbours(r), s.spare, null),
    };
  }
  let mode: 'main' | 'spare' = 'main';
  let run: { cut: number | null; path: n.NodeId[]; at: number; end: n.Journey['end'] | null } | null = null;
  const status = note();
  const table = el('table', { className: 'grid' });

  const view = desk(theme, {}, (ctx, time) => {
    text(ctx, metal, 'PRESS A ROUTER TO TURN ITS SIGNPOST', 8, 6, { small: true });
    n.CABLES.forEach(([a, b], i) => {
      const cut = run?.cut === i;
      line(ctx, cut ? RED : mid, ...PLACE[a], ...PLACE[b], 2);
      if (cut) {
        const [x, y] = [(PLACE[a][0] + PLACE[b][0]) / 2, (PLACE[a][1] + PLACE[b][1]) / 2];
        tag(ctx, RED, light, dark, 'CUT', x, y - 4);
      }
    });
    for (const id of Object.keys(PLACE) as n.NodeId[]) {
      const [x, y] = PLACE[id];
      box(ctx, light, id === 'S' || id === 'M' ? TEAL : mid, x - 14, y - 11, 28, 22);
      text(ctx, light, NODE_NAME[id], x + 1, y - 3, { small: true, align: 'center' });
      const sign = signs[id];
      // Solid arrow: main signpost. Dotted arrow: spare.
      for (const [to, solid] of [[sign?.spare, false], [sign?.main, true]] as const) {
        if (!to) continue;
        const [dx, dy] = [PLACE[to][0] - x, PLACE[to][1] - y];
        const long = Math.hypot(dx, dy);
        for (let d = 16; d <= 34; d += solid ? 1 : 5) {
          const w = d > 30 ? Math.max(1, Math.round((36 - d) / 1.5)) : solid ? 2 : 3;
          rect(ctx, solid ? light : metal, x + (dx / long) * d - w / 2, y + (dy / long) * d - w / 2, w, w);
        }
      }
    }
    // A parcel is always travelling: along the run being judged, or the main road as it stands.
    const path = run ? run.path : n.travel(signs, null).path;
    const t = run ? run.at : path.length > 1 ? (time / 450) % (path.length - 1 + 1) : 0;
    const i = Math.min(path.length - 1, Math.floor(t));
    const [from, to] = [PLACE[path[i]!], PLACE[path[Math.min(path.length - 1, i + 1)]!]];
    const f = i === path.length - 1 ? 0 : t - i;
    // With no signpost set it has nowhere to go, and would only hide the shop's name.
    if (path.length > 1) box(ctx, dark, light, from[0] + (to[0] - from[0]) * f - 4, from[1] + (to[1] - from[1]) * f - 4, 9, 9);
    tile(ctx, 74, 150, 82, 16, 'SET MAIN (SOLID)', mode === 'main');
    tile(ctx, 164, 150, 82, 16, 'SET SPARE (DOTS)', mode === 'spare');
    if (run?.end && run.end !== 'arrived') tag(ctx, light, dark, light, run.end === 'loop' ? 'GOING ROUND IN CIRCLES' : 'NOWHERE TO GO', 160, 16);
  });

  const listing = () => {
    table.replaceChildren(
      el('caption', { textContent: 'Signposts' }),
      el('tr', {}, el('th', { textContent: 'Router' }), el('th', { textContent: 'Main' }), el('th', { textContent: 'Spare' })),
      ...n.ROUTERS.map((r) =>
        el(
          'tr',
          {},
          el('th', { textContent: NODE_NAME[r] }),
          el('td', { textContent: signs[r]!.main ? NODE_NAME[signs[r]!.main!] : '-' }),
          el('td', { textContent: signs[r]!.spare ? NODE_NAME[signs[r]!.spare!] : '-' }),
        ),
      ),
    );
  };
  const changed = () => {
    run = null;
    listing();
    context.changed();
  };
  const spots = () =>
    view.hot([
      ...n.ROUTERS.map((r) =>
        spot(r, `Turn the ${mode} signpost at ${spoken(r)}`, PLACE[r][0] - 14, PLACE[r][1] - 11, 28, 22, () => {
          const options = n.neighbours(r);
          const now = signs[r]![mode];
          const next = options[(now ? options.indexOf(now) + 1 : 0) % options.length]!;
          signs[r] = { ...signs[r]!, [mode]: next };
          status.textContent = `${spoken(r)}: ${mode} signpost now points to ${spoken(next)}.`;
          audio.play('switch');
          changed();
        }),
      ),
      ...(['main', 'spare'] as const).map((m, i) =>
        spot(m, `Set ${m} signposts`, 74 + i * 90, 150, 82, 16, () => {
          mode = m;
          audio.play('pick');
          spots();
        }, mode === m),
      ),
    ]);
  const set = (next: n.Signs) => {
    for (const r of n.ROUTERS) signs[r] = { ...next[r]! };
    changed();
  };
  spots();
  listing();

  const cableName = (i: number) => `${spoken(n.CABLES[i]![0])} to ${spoken(n.CABLES[i]![1])}`;
  return {
    el: view.el,
    panel: panelOf(small('A router uses its main signpost, or its spare if that cable is cut. Nothing else.'), status, table),
    testLabel: 'Send, and cut',
    score: () => [null, ...n.CABLES.map((_, i) => i)].filter((c) => n.travel(signs, c).end === 'arrived').length / (n.CABLES.length + 1),
    async test() {
      const trouble = n.routeTrouble(signs);
      for (const cut of [null, ...n.CABLES.map((_, i) => i)]) {
        const journey = n.travel(signs, cut);
        run = { cut, path: journey.path, at: 0, end: null };
        audio.play('cut');
        for (let at = 0; at < journey.path.length - 1; at += 0.5) {
          run.at = at;
          await pause(45);
        }
        run.at = journey.path.length - 1;
        run.end = journey.end;
        await pause(journey.end === 'arrived' ? 120 : 800);
        if (journey.end !== 'arrived') break;
      }
      if (!trouble) {
        run = null;
        return win;
      }
      const where = trouble.cut === null ? 'With every cable whole' : `With the cable ${cableName(trouble.cut)} cut`;
      const path = trouble.journey.path.slice(0, 6).map(spoken).join(', ');
      return fail(
        trouble.journey.end === 'loop'
          ? `${where}, the parcel went ${path} and on in circles until it was thrown away.`
          : `${where}, the parcel stopped at ${spoken(trouble.journey.path.at(-1)!)}: no signpost there leads on.`,
      );
    },
    async solve() {
      set(n.GOOD_SIGNS);
      await pause(600);
    },
    clear: () => set(n.noSigns()),
    bench: [ROUTER_ITEM, LINE_ITEM],
    keys: keys('send'),
    save: () => ({ signs }),
  };
};

// ---- A secret in public ----

const CARDS: readonly n.Card[] = ['secret', 'public', 'mine', 'hers'];
const CARD_NAME: Record<n.Card, string> = { secret: 'YOUR SECRET', public: 'PUBLIC BASE', mine: 'YOUR MIX', hers: "MAY'S MIX" };
type Slot = 'sent' | 'base' | 'times';
const SLOT_NAME: Record<Slot, string> = { sent: 'PUT ON THE WIRE', base: 'KEY: START WITH', times: 'MIXED THIS OFTEN' };

export const agreeing: StepDef['create'] = (context) => {
  const stored = saved(context.saved);
  const trade: n.Trade = {
    secret: oneOf<number | null>([2, 3, 4, 5, 6, 7, 8, 9], stored.secret, null),
    sent: oneOf<n.Card | null>(CARDS, stored.sent, null),
    base: oneOf<n.Card | null>(CARDS, stored.base, null),
    times: oneOf<n.Card | null>(CARDS, stored.times, null),
  };
  let held: n.Card | null = null;
  let keysShown: { ours: number; theirs: number } | null = null;
  const status = note();
  const shown = (card: n.Card | null) => (card === null ? '?' : trade.secret === null && (card === 'secret' || card === 'mine') ? '?' : String(n.value(card, trade.secret ?? 0)));

  const view = desk(theme, {}, (ctx) => {
    text(ctx, metal, `PUBLIC: BASE ${n.BASE}, WHEEL OF ${n.WHEEL} HOLES. PICK A SECRET:`, 8, 6, { small: true });
    for (let s = 2; s <= 9; s++) tile(ctx, 8 + (s - 2) * 20, 14, 18, 14, String(s), trade.secret === s);
    text(ctx, metal, 'PICK UP A CARD, THEN PRESS A PLACE FOR IT', 8, 34, { small: true });
    CARDS.forEach((c, i) => {
      const x = 8 + i * 62;
      box(ctx, held === c ? light : metal, held === c ? light : mid, x, 42, 58, 30);
      text(ctx, held === c ? dark : light, CARD_NAME[c], x + 29, 46, { small: true, align: 'center' });
      text(ctx, held === c ? dark : light, shown(c), x + 29, 58, { align: 'center' });
    });
    (['sent', 'base', 'times'] as const).forEach((slot, i) => {
      const x = 8 + i * 84;
      text(ctx, metal, SLOT_NAME[slot], x, 80, { small: true });
      box(ctx, light, dark, x, 88, 76, 24);
      const c = trade[slot];
      text(ctx, light, c ? `${CARD_NAME[c]}: ${shown(c)}` : 'EMPTY', x + 38, 97, { small: true, align: 'center' });
    });
    // The wheel: counting past the last hole starts again.
    const [cx, cy] = [288, 46];
    const at = trade.secret === null ? -1 : n.mix(n.BASE, trade.secret);
    for (let i = 0; i < n.WHEEL; i++) {
      const a = (i / n.WHEEL) * Math.PI * 2 - Math.PI / 2;
      rect(ctx, i === at ? light : mid, cx + Math.cos(a) * 24 - 1, cy + Math.sin(a) * 24 - 1, i === at ? 5 : 3, i === at ? 5 : 3);
    }
    text(ctx, light, at < 0 ? '?' : String(at), cx, cy - 3, { align: 'center' });
    text(ctx, metal, 'YOUR MIX', cx, 76, { small: true, align: 'center' });
    // What Eve writes down.
    box(ctx, RED, dark, 8, 120, 304, 26);
    text(ctx, light, "EVE HEARS EVERYTHING ON THE WIRE", 12, 124, { small: true });
    text(ctx, metal, `BASE ${n.BASE}, WHEEL ${n.WHEEL}, MAY'S MIX ${n.value('hers', 0)}${trade.sent && trade.sent !== 'public' && trade.sent !== 'hers' ? `, AND ${shown(trade.sent)}` : ''}`, 12, 135, { small: true });
    if (keysShown) {
      tag(ctx, light, dark, light, `YOUR KEY ${keysShown.ours}`, 90, 154, false);
      tag(ctx, light, dark, light, `MAY'S KEY ${keysShown.theirs}`, 232, 154, false);
    } else {
      text(ctx, metal, trade.secret === null ? 'A MIX IS THE BASE TIMES ITSELF, COUNTING ROUND THE WHEEL' : `YOUR MIX: ${n.BASE} × ITSELF, ${trade.secret} OF THEM, ROUND ${n.WHEEL} = ${at}`, 160, 158, { small: true, align: 'center' });
    }
  });

  const changed = () => {
    keysShown = null;
    context.changed();
    spots();
  };
  const spots = () =>
    view.hot([
      ...[2, 3, 4, 5, 6, 7, 8, 9].map((s) =>
        spot(`s${s}`, `Secret number ${s}`, 8 + (s - 2) * 20, 14, 18, 14, () => {
          trade.secret = s;
          audio.play('pick');
          changed();
        }, trade.secret === s),
      ),
      ...CARDS.map((c, i) =>
        spot(c, `Pick up ${CARD_NAME[c].toLowerCase()}, ${shown(c)}`, 8 + i * 62, 42, 58, 30, () => {
          held = c;
          status.textContent = `Holding ${CARD_NAME[c].toLowerCase()}. Now press a place for it.`;
          audio.play('pick');
          spots();
        }, held === c),
      ),
      ...(['sent', 'base', 'times'] as const).map((slot, i) =>
        spot(slot, `${SLOT_NAME[slot].toLowerCase()}: ${trade[slot] ? CARD_NAME[trade[slot]!].toLowerCase() : 'empty'}`, 8 + i * 84, 88, 76, 24, () => {
          if (!held) return void (status.textContent = 'Pick up a card first.');
          trade[slot] = held;
          held = null;
          status.textContent = '';
          audio.play('wire');
          changed();
        }),
      ),
    ]);
  const set = (next: n.Trade) => {
    Object.assign(trade, next);
    held = null;
    changed();
  };
  spots();

  return {
    el: view.el,
    panel: panelOf(small('You and May must end with the same number. Eve must not be able to make it. May does her half the same way, with her own secret.'), status),
    testLabel: 'Make the keys',
    score: () => (trade.secret ? 0.2 : 0) + (trade.sent === 'mine' ? 0.4 : 0) + (trade.base === 'hers' ? 0.2 : 0) + (trade.times === 'secret' ? 0.2 : 0),
    async test() {
      const out = n.agree(trade);
      if (out.problem === 'unfinished') return fail('Choose a secret, a card for the wire, and both halves of the key.');
      if (out.problem === 'told') return fail(`Eve wrote down your secret ${trade.secret}. Now she can make every key you make.`);
      if (out.problem === 'nothing') return fail('May got nothing from you that she did not already have, so she cannot make a key.');
      keysShown = { ours: out.ours!, theirs: out.theirs! };
      await pause(500);
      if (out.problem === 'differ') {
        return fail(
          out.ours === out.theirs
            ? `Both say ${out.ours}, but only by luck. With another secret they would not match. Build it from May's mix.`
            : `Your key is ${out.ours} and May's is ${out.theirs}. What you lock, she cannot open.`,
        );
      }
      return win;
    },
    async solve() {
      set({ secret: 6, sent: 'mine', base: 'hers', times: 'secret' });
      await pause(600);
    },
    clear: () => set({ secret: null, sent: null, base: null, times: null }),
    bench: [EVE_ITEM, LINE_ITEM],
    keys: keys('make the keys'),
    save: () => ({ ...trade }),
  };
};

// ---- Check who answered ----

const STAMP_NAME: Record<n.Check, string> = {
  name: 'NAME IS MAY’S',
  signer: 'SIGNER I TRUST',
  date: 'STILL IN DATE',
  proof: 'CAN USE ITS KEY',
  polite: 'SAYS IT NICELY',
  line: 'USUAL LINE',
};

export const checking: StepDef['create'] = (context) => {
  const stored = saved(context.saved);
  const checks = new Set<n.Check>(Array.isArray(stored.checks) ? stored.checks.filter((c): c is n.Check => n.CHECKS.includes(c as n.Check)) : []);
  let now: { caller: n.Caller; in: boolean } | null = null;
  const status = note();

  const view = desk(theme, {}, (ctx) => {
    text(ctx, metal, 'ANYONE CAN SAY: HELLO, IT IS MAY. PRESS WHAT YOU WILL CHECK.', 8, 6, { small: true });
    n.CHECKS.forEach((c, i) => tile(ctx, 8 + (i % 3) * 103, 16 + Math.floor(i / 3) * 18, 98, 15, STAMP_NAME[c].replace('’', "'"), checks.has(c)));
    box(ctx, metal, dark, 8, 56, 196, 100);
    text(ctx, metal, 'WHO IS AT THE OTHER END', 14, 62, { small: true });
    if (now) {
      const c = now.caller;
      const rows = [`NAME    ${c.name}`, `SIGNED  ${c.signer}`, `GOOD TO ${c.until}`, `USES THE KEY: ${c.proves ? 'YES' : 'NO'}`];
      rows.forEach((r, i) => text(ctx, light, r.toUpperCase(), 14, 76 + i * 12, { small: true }));
      tag(ctx, light, now.in ? GREEN : RED, light, now.in ? 'LET IN' : 'TURNED AWAY', 106, 132, false);
    } else text(ctx, light, 'WAITING', 14, 80, { small: true });
    box(ctx, metal, mid, 212, 56, 100, 100);
    text(ctx, light, 'YOU ALREADY', 262, 66, { small: true, align: 'center' });
    text(ctx, light, 'TRUST:', 262, 74, { small: true, align: 'center' });
    text(ctx, light, n.TRUSTED, 262, 88, { small: true, align: 'center' });
    text(ctx, light, `THE YEAR IS ${n.YEAR}`, 262, 112, { small: true, align: 'center' });
    text(ctx, light, 'WANTED:', 262, 130, { small: true, align: 'center' });
    text(ctx, light, n.NAME, 262, 140, { small: true, align: 'center' });
    text(ctx, metal, 'CERTIFICATES ARE PUBLIC: ANYONE MAY HOLD A COPY OF ONE.', 8, 166, { small: true });
  });

  const spots = () =>
    view.hot(
      n.CHECKS.map((c, i) =>
        spot(c, `Check: ${STAMP_NAME[c].toLowerCase()}`, 8 + (i % 3) * 103, 16 + Math.floor(i / 3) * 18, 98, 15, () => {
          if (!checks.delete(c)) checks.add(c);
          now = null;
          audio.play('pick');
          status.textContent = `${checks.size} check(s) in use.`;
          spots();
          context.changed();
        }, checks.has(c)),
      ),
    );
  const set = (next: readonly n.Check[]) => {
    checks.clear();
    next.forEach((c) => checks.add(c));
    now = null;
    spots();
    context.changed();
  };
  spots();

  const GOT_IN: Record<string, string> = {
    'A stranger with a fine certificate': 'Its certificate was in order, for somebody else.',
    'A home-made certificate': 'Eve had signed her own certificate in May’s name.',
    "May's old certificate": 'It was out of date, and its key had since leaked.',
    "A copy of May's certificate": 'It showed May’s real certificate but could not use the key that goes with it.',
  };
  return {
    el: view.el,
    panel: panelOf(small('A certificate says which name a lock belongs to. Five callers will try.'), status),
    testLabel: 'Let them call',
    score: () => n.CALLERS.filter((c) => n.passes(c, checks) === !!c.real).length / n.CALLERS.length,
    async test() {
      for (const caller of n.CALLERS) {
        now = { caller, in: n.passes(caller, checks) };
        audio.play(now.in ? 'tick' : 'cut');
        await pause(700);
        if (caller.real && !now.in) {
          const why = checks.has('polite') ? (checks.has('line') ? 'She is in a hurry, and calling from the mill' : 'She is in a hurry, and a little short') : 'She is calling from the mill today';
          return fail(`That was the real May, turned away. ${why}. Which checks say who somebody is?`);
        }
        if (!caller.real && now.in) return fail(`${caller.who} got in. ${GOT_IN[caller.who]}`);
      }
      return win;
    },
    async solve() {
      set(['name', 'signer', 'date', 'proof']);
      await pause(500);
    },
    clear: () => set([]),
    bench: [CERT_ITEM, EVE_ITEM],
    keys: keys('let them call'),
    save: () => ({ checks: [...checks] }),
  };
};

// ---- Ask and answer ----

const METHODS: readonly n.Method[] = ['GET', 'POST', 'DELETE'];
const PATHS: readonly n.Path[] = ['/menu', '/orders', '/recipes'];
const BODIES: readonly (readonly [n.Body, string])[] = [['none', 'NOTHING'], ['order', '40 ROLLS']];
const ERRANDS = [
  { id: 'menu', words: 'SEE THE MENU', done: 200 },
  { id: 'order', words: 'ORDER 40 ROLLS', done: 201 },
] as const;

export const asking: StepDef['create'] = (context) => {
  const stored = saved(context.saved);
  const read = (x: unknown): n.Request => ({
    method: oneOf<n.Method | null>(METHODS, saved(x).method, null),
    path: oneOf<n.Path | null>(PATHS, saved(x).path, null),
    body: oneOf<n.Body | null>(['none', 'order'], saved(x).body, null),
  });
  const requests = { menu: read(stored.menu), order: read(stored.order) };
  const replies: Partial<Record<'menu' | 'order', n.Reply>> = {};
  let job: 'menu' | 'order' = 'menu';
  let flight = -1;
  let busy = false;
  const status = note();
  const own = context.store.data.parts.events === 'own';
  const done = (id: 'menu' | 'order') => replies[id]?.status === ERRANDS.find((e) => e.id === id)!.done;

  const view = desk(theme, {}, (ctx) => {
    ERRANDS.forEach((e, i) => tile(ctx, 8 + i * 104, 6, 100, 14, `${done(e.id) ? 'DONE: ' : ''}${e.words}`, job === e.id));
    const r = requests[job];
    text(ctx, metal, 'METHOD', 8, 28, { small: true });
    METHODS.forEach((m, i) => tile(ctx, 8 + i * 40, 36, 38, 14, m, r.method === m));
    text(ctx, metal, 'PATH', 8, 56, { small: true });
    PATHS.forEach((p, i) => tile(ctx, 8 + i * 40, 64, 38, 14, p, r.path === p));
    text(ctx, metal, 'CARRIES', 8, 84, { small: true });
    BODIES.forEach(([b, words], i) => tile(ctx, 8 + i * 60, 92, 58, 14, words, r.body === b));
    box(ctx, light, dark, 8, 112, 124, 18);
    text(ctx, light, `${r.method ?? '?'} ${r.path ?? '?'} ${r.body === 'order' ? '+ 40 ROLLS' : ''}`, 14, 119, { small: true });
    tile(ctx, 8, 134, 124, 18, 'CLICK SEND', false);
    text(ctx, metal, own ? 'YOUR EVENT QUEUE' : 'EVENT QUEUE', 8, 156, { small: true });
    box(ctx, mid, dark, 8, 164, 124, 11);
    if (flight >= 0 && flight < 0.25) text(ctx, light, 'CLICK: SEND', 12, 167, { small: true });
    // The wire, and the shop's server.
    line(ctx, mid, 140, 142, 214, 142, 2);
    text(ctx, metal, 'LOCKED PACKETS', 176, 146, { small: true, align: 'center' });
    if (flight >= 0.25) {
      const t = flight - 0.25;
      const x = t < 0.375 ? 140 + (t / 0.375) * 64 : 204 - ((t - 0.375) / 0.375) * 64;
      box(ctx, light, BLUE, x, 137, 10, 10);
    }
    box(ctx, metal, mid, 214, 28, 98, 124);
    text(ctx, light, "THE SHOP'S SERVER", 263, 34, { small: true, align: 'center' });
    const reply = replies[job];
    if (reply) {
      box(ctx, light, dark, 220, 46, 86, 98);
      text(ctx, reply.status < 300 ? GREEN : light, String(reply.status), 263, 54, { align: 'center', scale: 2 });
      const words = reply.says.toUpperCase().replaceAll(';', ',').split(' ');
      const rows: string[] = [''];
      for (const w of words) (rows.at(-1)!.length + w.length < 20 ? (rows[rows.length - 1] += `${rows.at(-1) ? ' ' : ''}${w}`) : rows.push(w));
      rows.slice(0, 8).forEach((row, i) => text(ctx, light, row, 223, 76 + i * 8, { small: true }));
    }
  });

  const changed = () => {
    delete replies[job];
    status.textContent = '';
    spots();
    context.changed();
  };
  const send = async () => {
    if (busy) return;
    busy = true;
    const sending = job;
    audio.play('switch');
    for (flight = 0; flight < 1; flight += 0.08) await pause(40);
    flight = -1;
    replies[sending] = n.serve(requests[sending]);
    status.textContent = `The server answers ${replies[sending]!.status}. ${replies[sending]!.says}`;
    audio.play(done(sending) ? 'win' : 'fail');
    busy = false;
    spots();
    context.changed();
  };
  const spots = () => {
    const r = requests[job];
    const pick = <K extends keyof n.Request>(key: K, value: n.Request[K]) => () => {
      r[key] = value;
      audio.play('pick');
      changed();
    };
    view.hot([
      ...ERRANDS.map((e, i) =>
        spot(`job-${e.id}`, `Work on: ${e.words.toLowerCase()}${done(e.id) ? ', done' : ''}`, 8 + i * 104, 6, 100, 14, () => {
          job = e.id;
          status.textContent = '';
          spots();
        }, job === e.id),
      ),
      ...METHODS.map((m, i) => spot(m, `Method ${m}`, 8 + i * 40, 36, 38, 14, pick('method', m), r.method === m)),
      ...PATHS.map((p, i) => spot(p, `Path ${p}`, 8 + i * 40, 64, 38, 14, pick('path', p), r.path === p)),
      ...BODIES.map(([b, words], i) => spot(`body-${b}`, `Carries ${words.toLowerCase()}`, 8 + i * 60, 92, 58, 14, pick('body', b), r.body === b)),
      spot('send', 'Click send', 8, 134, 124, 18, () => void send()),
    ]);
  };
  const set = (menu: n.Request, order: n.Request) => {
    Object.assign(requests.menu, menu);
    Object.assign(requests.order, order);
    delete replies.menu;
    delete replies.order;
    job = 'menu';
    spots();
    context.changed();
  };
  spots();

  return {
    el: view.el,
    panel: panelOf(small('Write what May’s browser says to the shop, for each errand, and click Send. GET asks for something. POST hands something over.'), status),
    testLabel: 'Check',
    score: () => (Number(done('menu')) + Number(done('order'))) / 2,
    async test() {
      for (const e of ERRANDS) {
        if (done(e.id)) continue;
        const reply = replies[e.id];
        return fail(`"${e.words.toLowerCase()}" is not done. ${reply ? `The server answered ${reply.status}: ${reply.says}` : 'Nothing has been sent for it.'}`);
      }
      return win;
    },
    async solve() {
      set({ method: 'GET', path: '/menu', body: 'none' }, { method: 'POST', path: '/orders', body: 'order' });
      for (const e of ERRANDS) {
        job = e.id;
        spots();
        await send();
        await pause(300);
      }
    },
    clear: () => set({ method: null, path: null, body: null }, { method: null, path: null, body: null }),
    bench: [BROWSER_ITEM, SERVER_ITEM],
    keys: keys('check'),
    save: () => ({ ...requests }),
  };
};

// ---- Browser or shop ----

export const splitting: StepDef['create'] = (context) => {
  const stored = saved(saved(context.saved).placing);
  const placing: n.Placing = {};
  for (const j of n.JOBS) placing[j.id] = oneOf<n.Side | undefined>(['browser', 'server'], stored[j.id], undefined);
  let show: string | null = null;
  const status = note();
  const LEFT: Record<'none' | n.Side, number> = { browser: 4, none: 110, server: 216 };

  /** Cards stack in their column in the order of the list. */
  const at = (id: string): [number, number] => {
    const side = placing[id] ?? 'none';
    const row = n.JOBS.filter((j) => (placing[j.id] ?? 'none') === side).findIndex((j) => j.id === id);
    return [LEFT[side], 34 + row * 20];
  };
  const view = desk(theme, {}, (ctx) => {
    text(ctx, light, "MAY'S BROWSER", 54, 8, { small: true, align: 'center' });
    text(ctx, metal, 'SHE CAN CHANGE IT', 54, 18, { small: true, align: 'center' });
    text(ctx, metal, 'NOT YET PLACED', 160, 8, { small: true, align: 'center' });
    text(ctx, light, "THE SHOP'S SERVER", 266, 8, { small: true, align: 'center' });
    text(ctx, metal, 'ONLY YOU CAN', 266, 18, { small: true, align: 'center' });
    box(ctx, TEAL, dark, 2, 30, 104, 126);
    box(ctx, mid, dark, 108, 30, 104, 126);
    box(ctx, BLUE, dark, 214, 30, 104, 126);
    for (const j of n.JOBS) {
      const [x, y] = at(j.id);
      box(ctx, metal, mid, x + 2, y, 96, 17);
      const words = j.words.toUpperCase();
      const split = words.length > 23 ? words.lastIndexOf(' ', 23) : words.length;
      text(ctx, light, words.slice(0, split), x + 50, y + (split < words.length ? 3 : 6), { small: true, align: 'center' });
      text(ctx, light, words.slice(split + 1), x + 50, y + 10, { small: true, align: 'center' });
    }
    text(ctx, metal, 'PRESS A CARD TO MOVE IT', 160, 162, { small: true, align: 'center' });
    if (show) tag(ctx, light, RED, light, show, 160, 169);
  });
  const spots = () =>
    view.hot(
      n.JOBS.map((j) => {
        const [x, y] = at(j.id);
        const where = placing[j.id] === 'browser' ? 'in the browser' : placing[j.id] === 'server' ? 'on the server' : 'not placed';
        return spot(j.id, `${j.words}: ${where}. Press to move`, x + 2, y, 96, 17, () => {
          placing[j.id] = placing[j.id] === 'browser' ? 'server' : 'browser';
          show = null;
          status.textContent = `"${j.words}" now happens ${placing[j.id] === 'browser' ? 'in the browser' : 'on the server'}.`;
          audio.play('pick');
          spots();
          context.changed();
        });
      }),
    );
  const set = (next: n.Placing) => {
    for (const j of n.JOBS) placing[j.id] = next[j.id];
    show = null;
    spots();
    context.changed();
  };
  spots();

  return {
    el: view.el,
    panel: panelOf(small('Each job happens in one place. Think what is quick, and what a cheeky visitor could change.'), status),
    testLabel: 'Open the shop',
    score: () => n.JOBS.filter((j) => placing[j.id] === j.side).length / n.JOBS.length,
    async test() {
      const trouble = n.splitTrouble(placing);
      show = trouble ? 'SOMETHING WENT WRONG' : null;
      await pause(400);
      return trouble ? fail(trouble) : win;
    },
    async solve() {
      set(Object.fromEntries(n.JOBS.map((j) => [j.id, j.side])));
      await pause(500);
    },
    clear: () => set({}),
    bench: [BROWSER_ITEM, SERVER_ITEM],
    keys: keys('open the shop'),
    save: () => ({ placing }),
  };
};

// ---- Challenge: a slow page ----

export const hurrying: StepDef['create'] = (context) => {
  const stored = saved(context.saved);
  const all = Object.keys(n.FIXES) as n.Fix[];
  const fixes = new Set<n.Fix>(Array.isArray(stored.fixes) ? stored.fixes.filter((f): f is n.Fix => all.includes(f as n.Fix)).slice(0, n.BUDGET) : []);
  const view = desk(theme, {}, (ctx) => {
    const { bars, total } = n.visit(fixes);
    const scale = 214 / 2800;
    text(ctx, metal, 'OPENING THE ORDER PAGE, ONE THING AFTER ANOTHER', 8, 5, { small: true });
    bars.forEach((b, i) => {
      const y = 15 + i * 11;
      text(ctx, light, b.words, 8, y + 2, { small: true });
      box(ctx, light, b.words.startsWith('Picture') ? BLUE : mid, 66 + b.from * scale, y, Math.max(3, b.ms * scale), 9);
      text(ctx, metal, String(b.ms), 66 + (b.from + b.ms) * scale + 3, y + 2, { small: true });
    });
    const limit = 66 + n.PATIENCE * scale;
    for (let y = 14; y < 162; y += 5) rect(ctx, RED, limit, y, 1, 3);
    text(ctx, light, `TOTAL ${total} MS. MAY GIVES UP AFTER ${n.PATIENCE}.`, 160, 167, { align: 'center', small: true });
  });
  const boxes = all.map((f) => {
    const input = el('input', { type: 'checkbox', checked: fixes.has(f) });
    input.onchange = () => {
      if (input.checked) fixes.add(f);
      else fixes.delete(f);
      sync();
      audio.play('pick');
      context.changed();
    };
    return input;
  });
  const sync = () =>
    boxes.forEach((input, i) => {
      input.checked = fixes.has(all[i]!);
      input.disabled = !input.checked && fixes.size >= n.BUDGET;
    });
  sync();
  const set = (next: readonly n.Fix[]) => {
    fixes.clear();
    next.forEach((f) => fixes.add(f));
    sync();
    context.changed();
  };
  return {
    el: view.el,
    panel: panelOf(small(`There is money for ${n.BUDGET} changes. Times are in thousandths of a second.`), ...all.map((f, i) => el('label', { className: 'toggle' }, boxes[i]!, n.FIXES[f]))),
    testLabel: 'Open the page',
    score: () => Math.max(0, (2700 - n.visit(fixes).total) / 1800),
    async test() {
      await pause(400);
      const { total } = n.visit(fixes);
      return total <= n.PATIENCE ? win : fail(`The page takes ${total} ms. Look for the longest bars, and for the ones that repeat.`);
    },
    async solve() {
      set(['keep', 'pictures']);
      await pause(500);
    },
    clear: () => set([]),
    bench: [SERVER_ITEM, BROWSER_ITEM],
    keys: 'Keys: Tab to a box, Space to tick, T open the page, H hint, W what is this.',
    save: () => ({ fixes: [...fixes] }),
  };
};

// ---- Challenge: certificates ----

export const inspecting: StepDef['create'] = (context) => {
  const stored = saved(context.saved);
  const verdicts: (boolean | null)[] = n.PAPERS.map((_, i) => oneOf<boolean | null>([true, false], Array.isArray(stored.verdicts) ? stored.verdicts[i] : null, null));
  let now = 0;
  const status = note();
  const view = desk(theme, {}, (ctx) => {
    const p = n.PAPERS[now]!;
    text(ctx, metal, `YOU ASKED FOR ${n.NAME}. THE YEAR IS ${n.YEAR}. TRUSTED: ${n.TRUSTED}`, 8, 6, { small: true });
    box(ctx, dark, light, 40, 24, 240, 90);
    box(ctx, mid, light, 44, 28, 232, 82);
    text(ctx, mid, `CERTIFICATE ${now + 1} OF ${n.PAPERS.length}`, 160, 36, { small: true, align: 'center' });
    text(ctx, mid, 'THIS LOCK BELONGS TO', 160, 48, { small: true, align: 'center' });
    text(ctx, dark, p.name.toUpperCase(), 160, 58, { align: 'center' });
    text(ctx, mid, 'SIGNED BY', 160, 74, { small: true, align: 'center' });
    // Drawn as printed, so the small L can be told from an I.
    text(ctx, dark, p.signer, 160, 83, { align: 'center' });
    text(ctx, mid, `GOOD UNTIL ${p.until}`, 160, 98, { small: true, align: 'center' });
    disc(ctx, RED, 256, 96, 8);
    tile(ctx, 56, 124, 96, 18, 'ACCEPT', verdicts[now] === true);
    tile(ctx, 168, 124, 96, 18, 'REJECT', verdicts[now] === false);
    n.PAPERS.forEach((_, i) => {
      box(ctx, i === now ? light : mid, dark, 82 + i * 27, 152, 22, 16);
      text(ctx, light, verdicts[i] === null ? String(i + 1) : verdicts[i] ? 'YES' : 'NO', 93 + i * 27, 158, { small: true, align: 'center' });
    });
  });
  const list = el('p', { className: 'small' });
  const show = () => {
    const p = n.PAPERS[now]!;
    list.textContent = `Certificate ${now + 1}: name ${p.name}, signed by ${p.signer}, good until ${p.until}.`;
    spots();
  };
  const judge = (ok: boolean) => {
    verdicts[now] = ok;
    status.textContent = `Certificate ${now + 1}: ${ok ? 'accepted' : 'rejected'}.`;
    audio.play('pick');
    if (now < n.PAPERS.length - 1) now++;
    show();
    context.changed();
  };
  const spots = () =>
    view.hot([
      spot('yes', 'Accept this certificate', 56, 124, 96, 18, () => judge(true), verdicts[now] === true),
      spot('no', 'Reject this certificate', 168, 124, 96, 18, () => judge(false), verdicts[now] === false),
      ...n.PAPERS.map((_, i) => spot(`c${i}`, `Look at certificate ${i + 1}`, 82 + i * 27, 152, 22, 16, () => ((now = i), show()), now === i)),
    ]);
  const set = (next: readonly (boolean | null)[]) => {
    next.forEach((v, i) => (verdicts[i] = v));
    now = 0;
    status.textContent = '';
    show();
    context.changed();
  };
  show();
  return {
    el: view.el,
    panel: panelOf(small('Read each one closely. Accept only those that really are for May.'), list, status),
    testLabel: 'Check',
    score: () => verdicts.filter((v) => v !== null).length / n.PAPERS.length,
    async test() {
      const unjudged = verdicts.indexOf(null);
      if (unjudged >= 0) return fail(`Certificate ${unjudged + 1} is still waiting.`);
      const wrong = n.PAPERS.findIndex((p, i) => p.good !== verdicts[i]);
      if (wrong < 0) return win;
      now = wrong;
      show();
      return fail(`Look again at certificate ${wrong + 1}. ${n.PAPERS[wrong]!.good ? 'It should have been accepted.' : 'It should not have been trusted.'}`);
    },
    async solve() {
      set(n.PAPERS.map((p) => p.good));
      await pause(500);
    },
    clear: () => set(n.PAPERS.map(() => null)),
    bench: [CERT_ITEM],
    keys: keys('check'),
    save: () => ({ verdicts }),
  };
};
