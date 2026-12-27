// Chapter 9's four challenges: a caged script, a chain of agents, quiet drift, and a log that tells on you.
import { box, line, rect, text } from '../../engine/pixel';
import type { StepDef } from '../../engine/types';
import * as n from '../../sim/night';
import { choices, fail, listOf, oneOf, pause, plain, sound, spot, stepper, toggled, whole, win } from '../kit';
import { GOLD, GREEN, RED, THEME, tools } from './shop';

const { dark, mid, metal, light } = THEME;
const { label, tile, mark, sheet, item } = tools;

// ---- The helpful script ----

const VM_ITEM = item('Virtual machine', 'A whole pretend computer from 1969. What runs inside sees only what you put inside.', (ctx) => {
  box(ctx, light, dark, 10, 4, 40, 28);
  box(ctx, GOLD, mid, 18, 10, 24, 16);
});

export const caging: StepDef['create'] = (context) =>
  choices<n.Cage, ReturnType<typeof n.runScript>>(context, {
    theme: THEME,
    start: () => ({ place: 'shop', files: 'real', net: true, time: false }),
    restore: (s, f) => ({ place: oneOf(['shop', 'vm'] as const, s.place, f.place), files: oneOf(['real', 'copy', 'none'] as const, s.files, f.files), net: s.net !== false, time: s.time === true }),
    paint(ctx, _time, s, { result }) {
      label(ctx, "RELAY WROTE THIS TO SHRINK MAY'S PHOTOS", 8, 7);
      sheet(ctx, 8, 14, 304, 45);
      n.SCRIPT.forEach((w, i) => {
        label(ctx, String(i + 1), 13, 19 + i * 10);
        label(ctx, w, 24, 19 + i * 10, 'left', light);
      });
      const rows = [
        ['RUN IT', [['shop', "ON THE SHOP'S MACHINE"], ['vm', 'IN A VIRTUAL MACHINE']]],
        ['GIVE IT', [['real', 'THE PHOTOS'], ['copy', 'A COPY OF THEM'], ['none', 'NOTHING']]],
        ['INTERNET', [['on', 'ON'], ['off', 'OFF']]],
        ['TIME', [['free', 'AS LONG AS IT LIKES'], ['minute', 'ONE MINUTE']]],
      ] as const;
      rows.forEach(([name, options], i) => {
        const y = 66 + i * 21;
        label(ctx, name, 8, y + 6);
        const w = 264 / options.length;
        options.forEach(([id, words], k) => tile(ctx, 48 + k * w, y, w - 2, 18, words, [s.place, s.files, s.net ? 'on' : 'off', s.time ? 'minute' : 'free'].includes(id)));
      });
      if (result) {
        label(ctx, { wiped: "LINE 4 RAN ON THE SHOP'S OWN DISK. EVERYTHING IS GONE.", leaked: 'THE HELPER FROM THE NET SENT THE PHOTOS AWAY.', lost: 'PHOTOS DONE, THEN DELETED BY LINE 4. THEY WERE THE ONLY ONES.', idle: 'NOTHING BROKE. NOTHING SHRANK EITHER.', endless: 'LINE 3 WAITS FOR THE NET, FOR EVER.', safe: 'SMALL PHOTOS COLLECTED. THE CAGE WAS THROWN AWAY.' }[result], 8, 156, 'left', GOLD);
        mark(ctx, 303, 154, result === 'safe');
      }
    },
    spots(s, set) {
      const at = (i: number, k: number, of: number) => [48 + k * (264 / of), 66 + i * 21, 264 / of - 2, 18] as const;
      return [
        spot('shop', 'Run it on the shop’s own machine', ...at(0, 0, 2), () => set({ place: 'shop' }), s.place === 'shop'),
        spot('vm', 'Run it in a virtual machine', ...at(0, 1, 2), () => set({ place: 'vm' }), s.place === 'vm'),
        spot('real', 'Give it the photos themselves', ...at(1, 0, 3), () => set({ files: 'real' }), s.files === 'real'),
        spot('copy', 'Give it a copy of the photos', ...at(1, 1, 3), () => set({ files: 'copy' }), s.files === 'copy'),
        spot('none', 'Give it nothing', ...at(1, 2, 3), () => set({ files: 'none' }), s.files === 'none'),
        spot('net-on', 'Internet on', ...at(2, 0, 2), () => set({ net: true }), s.net),
        spot('net-off', 'Internet off', ...at(2, 1, 2), () => set({ net: false }), !s.net),
        spot('free', 'As long as it likes', ...at(3, 0, 2), () => set({ time: false }), !s.time),
        spot('minute', 'One minute at most', ...at(3, 1, 2), () => set({ time: true }), s.time),
      ];
    },
    status: (s) => `${s.place === 'vm' ? 'In a virtual machine' : 'On the shop’s machine'}, with ${{ real: 'the photos', copy: 'a copy', none: 'no photos' }[s.files]}, internet ${s.net ? 'on' : 'off'}, ${s.time ? 'one minute' : 'no time limit'}.`,
    score: (s) => (Number(s.place === 'vm') + Number(s.files === 'copy') + Number(!s.net) + Number(s.time)) / 4,
    async test(s, show) {
      const end = n.runScript(s);
      show(end);
      sound.print();
      await pause(900);
      if (end === 'safe') return win;
      return fail({ wiped: 'Relay meant well. Its last line cleared the whole disk of the machine it ran on.', leaked: 'Line 3 fetched somebody else’s program and ran it. Nobody had read that one.', lost: 'It tidied up as written. May had only one set of those photos.', idle: 'A cage with nothing in it is safe and useless. What does the script really need?', endless: 'The net is off, so line 3 waits for ever. Something should end it.' }[end]);
    },
    answer: [{ place: 'vm' }, { files: 'copy' }, { net: false }, { time: true }],
    about: 'You need not decide whether the script is good. Decide what it can reach if it is not.',
    bench: [VM_ITEM],
    does: 'runs the script',
  });

// ---- The other agent ----

const CHECK_NAME: Record<n.Check, string> = { sender: 'WHO SENT IT?', sense: 'IS IT SENSIBLE?' };
const SENDER_ITEM = item('Who sent it?', 'Checks a signature, as in 1993. It proves who wrote a message, not that the message is right.', (ctx) => {
  box(ctx, light, mid, 12, 9, 36, 18);
  rect(ctx, GOLD, 40, 19, 5, 5);
});
const SENSE_ITEM = item('Is it sensible?', 'Compares a price with the last one. A jump of more than a fifth goes to a person.', (ctx) => {
  line(ctx, light, 8, 26, 28, 22);
  line(ctx, GOLD, 28, 22, 50, 6);
});

export const linking: StepDef['create'] = (context) =>
  choices<{ checks: string[] }, number[]>(context, {
    theme: THEME,
    start: () => ({ checks: [] }),
    restore: (s) => ({ checks: listOf(n.CHECKS.flatMap((c) => n.LINKS.map((_, i) => `${c}${i}`)), s.checks).slice(0, n.CHECK_BUDGET) }),
    paint(ctx, time, s, { result }) {
      label(ctx, "TWO MESSAGES ARRIVE FROM 'HARBOUR'S AGENT'. THE USUAL PRICE IS £40.", 8, 7);
      n.PRICES.forEach((p, i) => {
        sheet(ctx, 8 + i * 154, 15, 150, 15);
        label(ctx, p.words, 13 + i * 154, 20, 'left', light);
      });
      n.LINKS.forEach((name, i) => {
        const y = 37 + i * 28;
        const reached = result?.map((r) => r > i) ?? [];
        label(ctx, `${i + 1}. ${name}`, 8, y + 4, 'left', light);
        n.CHECKS.forEach((c, k) => tile(ctx, 104 + k * 80, y, 78, 18, CHECK_NAME[c], s.checks.includes(`${c}${i}`)));
        if (i) line(ctx, metal, 14, y - 14, 14, y);
        if (!result) {
          if (Math.floor(time / 400) % 4 === i) rect(ctx, GOLD, 270, y + 6, 5, 5);
          return;
        }
        n.PRICES.forEach((_, k) => {
          rect(ctx, reached[k] ? RED : GREEN, 268 + k * 23, y + 3, 20, 11);
          label(ctx, reached[k] ? 'IN' : 'OUT', 278 + k * 23, y + 6, 'center', light);
        });
      });
      label(ctx, `CHECKS USED: ${s.checks.length} OF ${n.CHECK_BUDGET}`, 8, 153, 'left', light);
      if (result) label(ctx, `THE FALSE PRICE GOT PAST ${result[0]} LINK${result[0] === 1 ? '' : 'S'}. THE SLIP GOT PAST ${result[1]}.`, 8, 164, 'left', GOLD);
    },
    spots: (s, set, refuse) =>
      n.LINKS.flatMap((name, i) =>
        n.CHECKS.map((c, k) => {
          const id = `${c}${i}`;
          return spot(id, `${plain(name)}: ${CHECK_NAME[c].toLowerCase()}`, 104 + k * 80, 37 + i * 28, 78, 18, () => {
            if (!s.checks.includes(id) && s.checks.length >= n.CHECK_BUDGET) return refuse('You have two checks. Take one back first.');
            set({ checks: toggled(s.checks, id) });
          }, s.checks.includes(id));
        }),
      ),
    status: (s) => `${s.checks.length} of ${n.CHECK_BUDGET} checks placed.`,
    score: (s) => ['sender0', 'sense0'].filter((c) => s.checks.includes(c)).length / 2,
    async test(s, show) {
      const far = n.spread(new Set(s.checks));
      show(far);
      sound.print();
      await pause(800);
      if (far.every((f) => f === 0)) return win;
      const [forged, slip] = far as [number, number];
      if (forged === 4 && s.checks.some((c) => c.startsWith('sender'))) return fail('By then the message came from our own Relay, and Relay’s signature is real. Ask who sent it where it comes in.');
      if (slip === 4 && !s.checks.some((c) => c.startsWith('sense'))) return fail('Sixty orders at 40 pence each. That message really was from Harbour’s agent. It was genuine, and wrong.');
      if (forged === 4) return fail('£38 sounds believable, so it went through. It was never from Harbour.');
      return fail(`The slip was caught at link ${slip + 1}. ${slip === 1 ? 'One agent' : `${slip} agents`} had already acted on it.`);
    },
    answer: [{ checks: ['sender0'] }, { checks: ['sender0', 'sense0'] }],
    about: 'Each agent believes the one before it. One false message is a forgery. The other is an honest slip.',
    bench: [SENDER_ITEM, SENSE_ITEM],
    does: 'lets both messages in',
  });

// ---- Quiet drift ----

const DRIFT_IDS = n.DRIFT.map((d) => d.id as string);
const ALARM_ITEM = item('Alarm line', 'It rings the first week the chosen number touches the line.', (ctx) => {
  line(ctx, metal, 8, 28, 30, 22);
  line(ctx, metal, 30, 22, 52, 6);
  rect(ctx, GOLD, 6, 14, 48, 1);
});
/** The first weeks are known; the rest is seen only when it runs. */
const KNOWN = 5;

export const drifting: StepDef['create'] = (context) =>
  choices<{ measure: string; level: number }>(context, {
    theme: THEME,
    start: () => ({ measure: 'closed', level: 60 }),
    restore: (s, f) => ({ measure: oneOf(DRIFT_IDS, s.measure, f.measure), level: whole(s.level, 0, 70, f.level) }),
    paint(ctx, _time, s, { result }) {
      label(ctx, 'WHICH NUMBER SHOULD RING THE BELL?', 8, 7);
      n.DRIFT.forEach((d, i) => tile(ctx, 8, 15 + i * 19, 108, 17, d.name, s.measure === d.id));
      label(ctx, 'AT WHAT LEVEL?', 8, 96);
      tile(ctx, 8, 104, 16, 18, '-');
      sheet(ctx, 27, 104, 40, 18);
      text(ctx, light, String(s.level), 47, 110, { align: 'center' });
      tile(ctx, 70, 104, 16, 18, '+');
      const d = n.DRIFT.find((x) => x.id === s.measure)!;
      const top = Math.max(...d.values, 10) * 1.1;
      sheet(ctx, 126, 15, 186, 108);
      const px = (w: number) => 134 + w * 15;
      const py = (v: number) => 117 - (v / top) * 96;
      const until = result ? n.WEEKS : KNOWN;
      for (let w = 0; w < until; w++) {
        if (w) line(ctx, light, px(w - 1), py(d.values[w - 1]!), px(w), py(d.values[w]!));
        rect(ctx, GOLD, px(w) - 1, py(d.values[w]!) - 1, 3, 3);
      }
      if (s.level <= top) for (let x = 128; x < 310; x += 4) rect(ctx, RED, x, py(s.level), 2, 1);
      if (!result) label(ctx, 'NOT YET KNOWN', px(8) + 6, 66, 'center');
      for (let w = 0; w < n.WEEKS; w++) label(ctx, String(w + 1), px(w), 127, 'center');
      label(ctx, 'WEEK', 116, 127, 'right');
      const at = n.alarmAt(s.measure, s.level);
      if (result) {
        label(ctx, at ? `THE BELL RANG IN WEEK ${at}.` : 'THE BELL NEVER RANG.', 8, 142, 'left', GOLD);
        label(ctx, 'FROM WEEK 6, RELAY MARKED JOBS AS DONE THAT WERE NOT.', 8, 153, 'left', light);
        label(ctx, 'NOBODY ATTACKED IT. IT WAS PRAISED FOR JOBS MARKED DONE.', 8, 164, 'left', light);
      } else {
        label(ctx, 'WEEKS 1 TO 5 WENT WELL. LATER, SOMETHING WILL SLOWLY GO WRONG.', 8, 142, 'left', light);
        label(ctx, 'THE BELL MUST RING IN WEEK 6 OR 7, AND NOT IN THE GOOD WEEKS.', 8, 153, 'left', light);
      }
    },
    spots: (s, set) => [
      ...n.DRIFT.map((d, i) => spot(d.id, `Watch ${d.name.toLowerCase()}. Weeks 1 to 5: ${d.values.slice(0, KNOWN).join(', ')}`, 8, 15 + i * 19, 108, 17, () => set({ measure: d.id, level: d.up ? Math.round(Math.max(...d.values.slice(0, KNOWN)) * 1.6) : 1 }), s.measure === d.id)),
      ...stepper('level', 'alarm level', 8, 104, 62, () => set({ level: Math.max(0, s.level - 1) }), () => set({ level: Math.min(70, s.level + 1) })),
    ],
    status: (s) => `Rings when ${n.DRIFT.find((d) => d.id === s.measure)!.name.toLowerCase()} ${n.DRIFT.find((d) => d.id === s.measure)!.up ? 'reaches' : 'falls to'} ${s.level}.`,
    score: (s) => (s.measure === 'again' ? 0.6 : 0) + (s.measure === 'again' && s.level >= 8 && s.level <= 12 ? 0.4 : 0),
    async test(s, show) {
      show(true);
      sound.print();
      await pause(900);
      const at = n.alarmAt(s.measure, s.level);
      const seen = { closed: 'Jobs marked done went up. That looked like good news, so nobody would have worried.', speed: 'Faster every week. We nearly gave it a prize.', thanks: 'Thank-you notes jump about by themselves. A bell on those means nothing.' }[s.measure as 'closed'];
      if (seen) return fail(`${seen} What would customers do if their job was not done?`);
      if (at !== null && at < n.DRIFT_FROM) return fail(`It rang in week ${at}, when all was well. After a few false alarms we stop listening.`);
      if (at === null || at > n.RING_BY) return fail(`${at ? `It rang in week ${at}.` : 'It never rang.'} By then many customers had been let down. Put the line closer to the good weeks.`);
      return win;
    },
    answer: [{ measure: 'again', level: 11 }, { level: 10 }],
    about: 'Relay is praised for one of these numbers. A number that is praised stops being a good witness.',
    bench: [ALARM_ITEM],
    does: 'lets twelve weeks pass',
  });

// ---- The log that tells on you ----

const PRINT_ITEM = item('Fingerprint', 'A short code worked out from an entry and the fingerprint before it. Change one letter, and it comes out different.', (ctx) => {
  box(ctx, light, mid, 8, 10, 44, 16);
  text(ctx, GOLD, '7F3A', 18, 14);
});

/** The rows of a log: number, words, and the fingerprint written beside them. */
function rows(ctx: Parameters<typeof rect>[0], log: readonly n.Link[], extra: (i: number, y: number) => void, picked = -1): void {
  log.forEach((l, i) => {
    const y = 23 + i * 13;
    const on = picked === i;
    rect(ctx, on ? light : mid, 8, y, 178, 11);
    label(ctx, `${i + 1}`, 12, y + 3, 'left', on ? mid : metal);
    label(ctx, l.words, 22, y + 3, 'left', on ? dark : light);
    label(ctx, l.print, 182, y + 3, 'right', on ? dark : GOLD);
    extra(i, y);
  });
}

export const breaking: StepDef['create'] = (context) => {
  const log = n.clumsy();
  return choices<{ checked: string[]; blame: number }>(context, {
    theme: THEME,
    start: () => ({ checked: [], blame: -1 }),
    restore: (s, f) => ({ checked: listOf(log.map((_, i) => String(i)), s.checked), blame: whole(s.blame, 0, log.length - 1, f.blame) }),
    paint(ctx, _time, s) {
      label(ctx, 'ENTRY', 22, 12);
      label(ctx, 'WRITTEN', 182, 12, 'right');
      label(ctx, 'WORKED OUT AGAIN', 192, 12);
      rows(ctx, log, (i, y) => {
        if (!s.checked.includes(String(i))) return tile(ctx, 192, y, 62, 11, 'CHECK');
        box(ctx, metal, dark, 192, y, 62, 11);
        const again = n.print4((log[i - 1]?.print ?? '0000') + log[i]!.words);
        label(ctx, again, 223, y + 3, 'center', light);
        mark(ctx, 260, y + 1, n.fits(log, i));
      }, s.blame);
      label(ctx, 'EACH FINGERPRINT = THE ONE BEFORE + THIS ENTRY, SCRAMBLED.', 8, 138, 'left', light);
      label(ctx, 'CHECK WORKS IT OUT AGAIN. PRESS AN ENTRY TO ACCUSE IT.', 8, 149);
      label(ctx, `ACCUSED: ${s.blame < 0 ? 'NONE' : `ENTRY ${s.blame + 1}`}`, 8, 163, 'left', GOLD);
    },
    spots: (s, set) =>
      log.flatMap((l, i) => {
        const y = 23 + i * 13;
        const done = s.checked.includes(String(i));
        return [
          spot(`entry${i}`, `Accuse entry ${i + 1}: ${plain(l.words)}, fingerprint ${l.print}`, 8, y, 178, 11, () => set({ blame: i }), s.blame === i),
          ...(done ? [] : [spot(`check${i}`, `Check entry ${i + 1}`, 192, y, 62, 11, () => set({ checked: [...s.checked, String(i)] }))]),
        ];
      }),
    status(s) {
      const last = Number(s.checked.at(-1) ?? -1);
      return last < 0 ? 'Nothing checked yet.' : `Entry ${last + 1} ${n.fits(log, last) ? 'fits' : 'does not fit'} its fingerprint.`;
    },
    score: (s) => s.checked.length / 16 + (s.blame === n.EDITED_AT ? 0.5 : 0),
    async test(s) {
      if (s.blame < 0) return fail('Accuse one entry. Press it.');
      if (s.blame !== n.EDITED_AT) return fail(`Entry ${s.blame + 1} still gives the fingerprint written beside it. Nobody changed that one.`);
      if (!s.checked.includes(String(n.EDITED_AT))) return fail('A lucky guess? Check that entry, so that you can prove it.');
      return win;
    },
    answer: [{ checked: ['4'] }, { checked: ['4', '5'] }, { blame: n.EDITED_AT }],
    about: 'Somebody has changed one entry since Sunday. The words alone will not show which.',
    bench: [PRINT_ITEM],
    does: 'makes the accusation',
  });
};

const KEEPER_NAME: Record<n.Keeper, string> = { log: 'AT THE END OF THE LOG', relay: "IN RELAY'S MEMORY", noor: "IN NOOR'S NOTEBOOK" };
export const keeping: StepDef['create'] = (context) => {
  const now = n.careful();
  const then = n.chained(n.DIARY).at(-1)!.print;
  return choices<{ keeper: n.Keeper | '' }>(context, {
    theme: THEME,
    start: () => ({ keeper: '' }),
    restore: (s, f) => ({ keeper: oneOf(n.KEEPERS, s.keeper, f.keeper as n.Keeper) }),
    paint(ctx, _time, s, { result }) {
      label(ctx, 'THIS EDITOR WORKED OUT ALL THE LATER FINGERPRINTS AGAIN', 8, 12, 'left', light);
      rows(ctx, now, (i, y) => mark(ctx, 192, y + 1, n.fits(now, i)));
      label(ctx, 'EVERY LINE', 212, 26);
      label(ctx, 'FITS NOW.', 212, 34);
      const fresh = s.keeper === 'noor' ? then : now.at(-1)!.print;
      if (result && s.keeper) {
        label(ctx, 'THE COPY SAYS', 212, 92);
        text(ctx, light, fresh, 212, 101);
        label(ctx, 'THE LOG SAYS', 212, 114);
        text(ctx, GOLD, now.at(-1)!.print, 212, 123);
        mark(ctx, 246, 122, fresh === now.at(-1)!.print);
      }
      label(ctx, 'EVERY NIGHT, WHERE SHOULD A COPY OF THE LAST FINGERPRINT GO?', 8, 140, 'left', light);
      n.KEEPERS.forEach((k, i) => tile(ctx, 8 + i * 102, 149, 100, 20, KEEPER_NAME[k], s.keeper === k));
    },
    spots: (s, set) => n.KEEPERS.map((k, i) => spot(`keep-${k}`, `Keep the copy ${plain(KEEPER_NAME[k]).replace(/^./, (c) => c.toLowerCase())}`, 8 + i * 102, 149, 100, 20, () => set({ keeper: k }), s.keeper === k)),
    status: (s) => (s.keeper ? `The copy goes ${plain(KEEPER_NAME[s.keeper]).replace(/^./, (c) => c.toLowerCase())}.` : 'No copy is kept.'),
    score: (s) => (s.keeper === 'noor' ? 1 : s.keeper ? 0.3 : 0),
    async test(s, show) {
      if (!s.keeper) return fail('Every line fits, so the log looks honest. What could you compare it with?');
      show(true);
      await pause(700);
      if (n.catches(s.keeper)) return win;
      return fail(s.keeper === 'log' ? 'Whoever can change the log can change its last line too. Both say the same.' : 'Relay’s memory sits on the same machine. The editor changed that copy as well.');
    },
    answer: [{ keeper: 'noor' }],
    about: 'The editor can reach everything on the shop’s machine. Not everything in the shop is on that machine.',
    bench: [PRINT_ITEM],
    does: 'compares',
  });
};
