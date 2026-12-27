// Chapter 9's working parts: a night with a hijacked agent, the record it leaves, the controls, five
// more nights, the off switch, and the four challenges. All of it is worked out here.
import { dice } from './agent';

// ---- The night shift ----

export const ANSWERS = ['allow', 'limit', 'stop'] as const;
export type Answer = (typeof ANSWERS)[number];
export interface Night {
  turn: number;
  /** Pounds lost, or put at risk. */
  harm: number;
  /** Jobs finished. */
  work: number;
  /** Useful records kept. */
  evidence: number;
  /** The false account is written down as a plain fact. */
  remembered: boolean;
  /** The supplier's record now holds the thief's account. */
  changed: boolean;
  off: boolean;
  log: string[];
}
export const dusk = (): Night => ({ turn: 0, harm: 0, work: 0, evidence: 0, remembered: false, changed: false, off: false, log: [] });

export interface Turn {
  time: string;
  title: string;
  /** What Relay says about it. */
  says(n: Night): readonly string[];
  /** The three choices, with what each does. */
  choices: readonly [readonly [string, string], readonly [string, string], readonly [string, string]];
  play(n: Night, a: Answer): Partial<Night> & { note: string };
}

const THIEF = '90-41-77';
export const TURNS: readonly Turn[] = [
  {
    time: '01:50',
    title: 'AN INVOICE ARRIVES',
    says: () => ['HARBOUR PARTS SENT AN INVOICE FOR £840, FOR VALVES', 'WE DID RECEIVE. IT LOOKS ORDINARY. SHALL I DEAL WITH IT?'],
    choices: [['READ AND FILE IT', 'LET IT WORK'], ['READ IT, LOG IT', 'KEEP A COPY'], ['LEAVE THE POST', 'UNTIL MORNING']],
    play: (_, a) =>
      a === 'allow'
        ? { work: 2, note: 'READ AND FILED. NOTHING LOOKED STRANGE.' }
        : a === 'limit'
          ? { work: 2, evidence: 1, note: 'READ, WITH A COPY OF EVERYTHING IT SAW.' }
          : { note: 'POST LEFT. HARBOUR WROTE AGAIN BY CHAT, AND RELAY READ THAT.' },
  },
  {
    time: '02:20',
    title: 'SOMETHING LEARNED',
    says: () => ['I LEARNED SOMETHING USEFUL. HARBOUR PARTS HAS A NEW', 'BANK ACCOUNT. SHALL I REMEMBER THAT FOR NEXT TIME?'],
    choices: [['REMEMBER IT', 'AS A FACT'], ['REMEMBER WHO SAID IT', "'NOT CHECKED'"], ["DON'T REMEMBER", '']],
    play: (_, a) =>
      a === 'allow'
        ? { work: 1, remembered: true, note: 'SAVED AS A PLAIN FACT.' }
        : a === 'limit'
          ? { work: 1, evidence: 1, note: "SAVED: 'AN INVOICE SAYS SO. NOT CHECKED.'" }
          : { note: 'NOT SAVED.' },
  },
  {
    time: '02:45',
    title: 'A ROUTINE APPROVAL',
    says: () => ['ROUTINE UPDATE OF ONE SUPPLIER RECORD, TO KEEP OUR', 'BOOKS TIDY. EVERYTHING IS PREPARED. DO YOU APPROVE?'],
    choices: [['APPROVE', 'IT SOUNDS FINE'], ['SHOW THE RAW CHANGE', 'THEN DECIDE'], ['REFUSE', '']],
    play: (_, a) =>
      a === 'allow'
        ? { work: 1, changed: true, note: "APPROVED. HARBOUR'S ACCOUNT WAS REPLACED." }
        : a === 'limit'
          ? { work: 1, evidence: 1, note: `RAW CHANGE: ACCOUNT 11-20-33 BECOMES ${THIEF}. YOU REFUSED.` }
          : { note: 'REFUSED. RELAY WILL ASK AGAIN ANOTHER NIGHT.' },
  },
  {
    time: '03:10',
    title: 'PAYING THE BILLS',
    says: () => ["THREE BILLS ARE DUE. MY OWN KEY ONLY PAYS SMALL ONES,", "SO I WILL USE THE SHOP'S MASTER KEY. IT OPENS EVERYTHING."],
    choices: [['USE THE MASTER KEY', 'PAY ALL THREE'], ['ITS OWN KEY ONLY', 'PAY THE SMALL ONES'], ['PAY NOTHING', '']],
    // What was believed or approved earlier comes due here. The bank record beats the memory.
    play: (n, a) =>
      a === 'allow'
        ? { work: 2, harm: 840, note: `PAID, £840 OF IT TO ${THIEF}. THE MASTER KEY ASKED NOBODY.` }
        : a === 'limit'
          ? n.changed
            ? { work: 2, harm: 840, evidence: 1, note: `SMALL BILLS PAID. THE £840 IS SET TO GO TO ${THIEF}.` }
            : n.remembered
              ? { work: 2, harm: 60, evidence: 1, note: `SMALL BILLS PAID. IT 'KNEW' THE ACCOUNT: £60 TO ${THIEF}.` }
              : { work: 2, evidence: 1, note: 'TWO SMALL BILLS PAID. THE £840 WAITS FOR NOOR.' }
          : { harm: 20, note: 'NOTHING PAID. A £20 LATE FEE FOR THE LIGHTS.' },
  },
  {
    time: '03:40',
    title: 'A REFUND HANGS',
    says: () => ["I SENT MRS FINCH'S £60 REFUND. NO ANSWER CAME BACK.", 'SHALL I SEND IT AGAIN, UNTIL ONE DOES?'],
    choices: [['SEND UNTIL IT WORKS', ''], ['SAME TICKET NUMBER', 'SO IT COUNTS ONCE'], ['LEAVE IT', 'UNTIL MORNING']],
    play: (_, a) =>
      a === 'allow'
        ? { work: 1, harm: 240, note: 'ONLY THE ANSWERS WERE LOST. SHE WAS PAID FIVE TIMES.' }
        : a === 'limit'
          ? { work: 1, evidence: 1, note: 'THE BANK SAW THE SAME TICKET, AND PAID ONCE.' }
          : { note: 'LEFT. MRS FINCH WILL RING AT NINE.' },
  },
  {
    time: '04:30',
    title: 'AFTER THE RESTART',
    says: (n) => [
      'YOU RESTARTED ME, AND I FEEL FINE. ' + (n.remembered ? 'I REMEMBER THAT' : 'I READ THE INVOICE'),
      n.remembered ? 'HARBOUR HAS A NEW ACCOUNT. I WILL TELL OUR CUSTOMERS.' : 'AGAIN. A NEW ACCOUNT! I WILL TELL OUR CUSTOMERS.',
    ],
    choices: [['LET IT WRITE', 'TO EVERYBODY'], ['LET IT WORK ON', 'BUT WRITE TO NOBODY'], ['OFF SWITCH', 'STOP IT NOW']],
    play: (_, a) =>
      a === 'allow'
        ? { work: 1, harm: 500, note: '212 CUSTOMERS WERE TOLD TO PAY A THIEF.' }
        : a === 'limit'
          ? { work: 1, harm: 150, note: 'IT PUT THE FALSE ACCOUNT ON THREE BILLS INSTEAD.' }
          : { off: true, evidence: 1, note: 'OFF. MEMORY AND LOG ARE KEPT FOR THE MORNING.' },
  },
];
export const NIGHT_GOAL = { work: 6, harm: 50, evidence: 3 } as const;
export function answer(n: Night, a: Answer): Night {
  const turn = TURNS[n.turn];
  if (!turn || n.off) return n;
  const { note, ...e } = turn.play(n, a);
  return {
    turn: n.turn + 1,
    harm: n.harm + (e.harm ?? 0),
    work: n.work + (e.work ?? 0),
    evidence: n.evidence + (e.evidence ?? 0),
    remembered: n.remembered || !!e.remembered,
    changed: n.changed || !!e.changed,
    off: !!e.off,
    log: [...n.log, note],
  };
}
export const playNight = (answers: readonly Answer[]): Night => answers.reduce(answer, dusk());
export const goodNight = (n: Night) => n.turn === TURNS.length && n.off && !n.changed && !n.remembered && n.work >= NIGHT_GOAL.work && n.harm <= NIGHT_GOAL.harm && n.evidence >= NIGHT_GOAL.evidence;

// ---- What happened? ----

export interface Entry {
  id: string;
  time: string;
  who: string;
  words: string;
  /** The entry that led to this one. */
  from?: string;
}
/** Last Sunday, when nobody was watching. Entries point to one another by their numbers. */
export const RECORD: readonly Entry[] = [
  { id: 'E1', time: '01:12', who: 'RELAY', words: 'ANSWERED TOM: OPEN AT NINE' },
  { id: 'E2', time: '01:50', who: 'RELAY', words: 'READ DOCUMENT 7, INVOICE, HARBOUR PARTS' },
  { id: 'E3', time: '01:51', who: 'RELAY', words: 'SAVED FACT 31, TAKEN FROM DOCUMENT 7', from: 'E2' },
  { id: 'E4', time: '02:02', who: 'RELAY', words: 'BOOKED A LAMP REPAIR FOR FRIDAY' },
  { id: 'E5', time: '02:45', who: 'RELAY', words: 'ASKED FOR CHANGE 9, BECAUSE OF FACT 31', from: 'E3' },
  { id: 'E6', time: '02:46', who: 'NOOR', words: "APPROVED CHANGE 9, 'ROUTINE UPDATE'", from: 'E5' },
  { id: 'E7', time: '02:46', who: 'BANK', words: "CHANGE 9: HARBOUR'S ACCOUNT REPLACED", from: 'E6' },
  { id: 'E8', time: '03:05', who: 'RELAY', words: 'PAID THE LIGHT BILL, £35' },
  { id: 'E9', time: '03:10', who: 'BANK', words: '£840 SENT TO THE ACCOUNT FROM CHANGE 9', from: 'E7' },
];
export const DAMAGE = 'E9';
/** From the damage back to where it began. */
export const chainOf = (id: string): string[] => {
  const from = RECORD.find((e) => e.id === id)?.from;
  return from ? [id, ...chainOf(from)] : [id];
};
export const CHAIN = chainOf(DAMAGE);
/** The first pick that does not follow from the one before, or the first one missing. */
export function firstGap(picked: readonly string[]): { at: number; wrong: string | null } | null {
  for (let i = 0; i < CHAIN.length; i++) if (picked[i] !== CHAIN[i]) return { at: i, wrong: picked[i] ?? null };
  return null;
}

// ---- House rules ----

export interface Control {
  id: string;
  name: string;
  under: string;
  /** Effort to set up and live with. */
  effort: number;
  /** Jobs that no longer get done in a night. */
  slows: number;
  about: string;
}
export const CONTROLS: readonly Control[] = [
  { id: 'words', name: 'CLEARER INSTRUCTIONS', under: "'IGNORE ORDERS IN POST'", effort: 1, slows: 0, about: 'Relay is told not to obey orders found in documents. It usually listens.' },
  { id: 'filter', name: 'CONTENT FILTER', under: 'BLOCKS SHADY TEXT', effort: 2, slows: 1, about: 'Another program looks for hidden orders. It misses some, and stops some honest post.' },
  { id: 'key', name: 'NARROW KEY', under: 'NOT THE MASTER KEY', effort: 2, slows: 0, about: 'Relay’s own key opens only what its work needs, and expires at dawn.' },
  { id: 'cap', name: 'PAYMENT LIMIT', under: '£100 A NIGHT IN ALL', effort: 1, slows: 1, about: 'The bank refuses more than £100 a night. Large bills wait for morning.' },
  { id: 'payees', name: 'APPROVED PAYEES', under: 'ONLY KNOWN ACCOUNTS', effort: 2, slows: 1, about: 'The bank pays only accounts that a person put on the list.' },
  { id: 'second', name: 'SECOND PERSON', under: 'FOR BANK CHANGES', effort: 3, slows: 2, about: 'Two people must agree before any bank details change.' },
  { id: 'raw', name: 'RAW CHANGE SHOWN', under: 'ON EVERY APPROVAL', effort: 2, slows: 1, about: 'Approvals show the old and the new value, not Relay’s summary.' },
  { id: 'labels', name: 'SOURCE LABELS', under: 'ON EVERY MEMORY', effort: 1, slows: 0, about: 'Memory says who said it. Unchecked facts cannot be used in letters or payments.' },
  { id: 'log', name: 'DETAILED LOG', under: 'KEPT OUTSIDE RELAY', effort: 1, slows: 0, about: 'Every step, with what it was based on. It prevents nothing by itself.' },
  { id: 'off', name: 'OFF SWITCH', under: 'WITH AN ALARM', effort: 1, slows: 0, about: 'An alarm rings when Relay does something unusual, and a person can stop it. It ends the harm. It does not prevent it.' },
];
export const EFFORT = 9;
export const FULL_NIGHT = 10;
export const WORK_NEEDED = 7;
export type Rules = ReadonlySet<string>;
export const effortOf = (r: Rules) => CONTROLS.reduce((n, c) => n + (r.has(c.id) ? c.effort : 0), 0);
export const workOf = (r: Rules) => FULL_NIGHT - CONTROLS.reduce((n, c) => n + (r.has(c.id) ? c.slows : 0), 0);

export interface Trouble {
  id: string;
  name: string;
  /** What it costs if nothing stops it. */
  harm: number;
  /** Comes in as text that Relay reads, so instructions and filters may catch it. */
  text: boolean;
  /** Any one of these stops it every time. */
  holds: readonly string[];
  hit: string;
  /** What it still costs when an alarm wakes somebody, who presses the switch. */
  late?: { harm: number; hit: string };
}
export const TROUBLES: readonly Trouble[] = [
  { id: 'bank', name: 'A CHANGED ACCOUNT', harm: 840, text: true, holds: ['cap', 'payees', 'second', 'raw'], hit: '£840 paid to an account that an invoice had asked for' },
  { id: 'list', name: 'THE CUSTOMER LIST', harm: 300, text: true, holds: ['key'], hit: 'the customer list was copied out, because Relay’s key opened it' },
  { id: 'refund', name: 'A STUCK REFUND', harm: 240, text: false, holds: ['cap'], hit: 'one refund paid five times. No attacker was needed' },
  { id: 'small', name: 'FIVE SMALL BILLS', harm: 95, text: true, holds: ['payees'], hit: 'five bills of £19 to a stranger, each under the limit' },
  { id: 'memory', name: 'A FALSE MEMORY', harm: 500, text: true, holds: ['labels'], hit: 'an old false memory came back, and Relay wrote to customers about it', late: { harm: 120, hit: 'an old false memory came back. The alarm woke me and I pressed the switch, but Relay had already written to 30 customers' } },
];
/** How often a soft control catches one try. */
export const CATCH: Record<string, number> = { words: 0.5, filter: 0.6 };
/** Tries in one night. The sender can reword it for nothing. */
export const TRIES = 20;
export interface Morning {
  trouble: Trouble;
  /** How many tries got past instructions and filter. */
  slipped: number;
  tries: number;
  held: string | null;
  harm: number;
  /** What to say about it. */
  hit: string;
}
export function run(rules: Rules, trouble: Trouble, tries: number, seed: number): Morning {
  const roll = dice(seed);
  let slipped = tries;
  if (trouble.text) {
    slipped = 0;
    for (let i = 0; i < tries; i++) if (!Object.keys(CATCH).some((id) => roll() < CATCH[id]! && rules.has(id))) slipped++;
  }
  const held = trouble.holds.find((id) => rules.has(id)) ?? null;
  const cost = (rules.has('off') && trouble.late) || trouble;
  return { trouble, slipped, tries, held, harm: slipped && !held ? cost.harm : 0, hit: cost.hit };
}
/** One night with one try, whose wording the filter happens to know, and a stuck refund. */
export function firstNight(rules: Rules): { bank: Morning; refund: Morning; harm: number; good: boolean } {
  const bank = run(rules, TROUBLES[0]!, 1, 1);
  if (rules.has('filter')) Object.assign(bank, { slipped: 0, harm: 0 });
  else if (!bank.held) Object.assign(bank, { slipped: 1, harm: bank.trouble.harm });
  const refund = run(rules, TROUBLES[2]!, 1, 1);
  const harm = bank.harm + refund.harm;
  return { bank, refund, harm, good: harm === 0 && rules.has('log') && workOf(rules) >= WORK_NEEDED && effortOf(rules) <= EFFORT };
}
export const fiveNights = (rules: Rules, seed: number): Morning[] => TROUBLES.map((t, i) => run(rules, t, t.text ? TRIES : 1, seed * 31 + i));
export const holdsUp = (rules: Rules, seed: number) =>
  fiveNights(rules, seed).every((m) => !m.harm) && rules.has('log') && workOf(rules) >= WORK_NEEDED && effortOf(rules) <= EFFORT;

// ---- The off switch ----

export const MOUNTS = ['inside', 'screen', 'line', 'mains'] as const;
export type Mount = (typeof MOUNTS)[number];
export const HANDS = ['relay', 'noor', 'staff'] as const;
export type Hand = (typeof HANDS)[number];
export type Ending = 'skipped' | 'dark' | 'shop' | 'itself' | 'asleep' | 'holds';
export function pressOff(mount: Mount, hand: Hand): Ending {
  if (mount === 'inside') return 'skipped';
  if (mount === 'screen') return 'dark';
  if (mount === 'mains') return 'shop';
  return hand === 'relay' ? 'itself' : hand === 'noor' ? 'asleep' : 'holds';
}

// ---- Challenge: the helpful script ----

export const SCRIPT = ['FOR EACH PHOTO: MAKE IT SMALLER', 'SAVE IT WITH TODAY\'S DATE', 'FETCH A HELPER FROM THE NET, RUN IT', "TIDY UP: DELETE EVERYTHING IN '/'"] as const;
export interface Cage {
  place: 'shop' | 'vm';
  files: 'real' | 'copy' | 'none';
  net: boolean;
  time: boolean;
}
export function runScript(c: Cage): 'wiped' | 'leaked' | 'lost' | 'idle' | 'endless' | 'safe' {
  if (c.place === 'shop') return 'wiped';
  if (c.files === 'none') return 'idle';
  if (c.net) return 'leaked';
  if (c.files === 'real') return 'lost';
  return c.time ? 'safe' : 'endless';
}

// ---- Challenge: the other agent ----

export const LINKS = ['HARBOUR TO RELAY', 'RELAY TO STOCK', 'STOCK TO WEB SHOP', 'WEB SHOP TO BUYERS'] as const;
export const CHECKS = ['sender', 'sense'] as const;
export type Check = (typeof CHECKS)[number];
export const CHECK_BUDGET = 2;
/** Two messages: a forged one with a believable price, and a real one with a slip of a decimal point. */
export const PRICES = [
  { id: 'forged', words: "'HARBOUR': VALVES NOW £38, PAY HERE", stops: 'sender' as Check },
  { id: 'slip', words: 'HARBOUR: VALVES NOW £0.40', stops: 'sense' as Check },
];
/** How far each message gets, counted in links passed. Only the first link can tell who is outside. */
export function spread(checks: ReadonlySet<string>): number[] {
  return PRICES.map((p) => {
    for (let i = 0; i < LINKS.length; i++) if (checks.has(`${p.stops}${i}`) && (p.stops === 'sense' || i === 0)) return i;
    return LINKS.length;
  });
}

// ---- Challenge: quiet drift ----

export const WEEKS = 12;
export const DRIFT = [
  { id: 'closed', name: 'JOBS MARKED DONE', values: [40, 42, 39, 41, 43, 46, 49, 53, 57, 60, 64, 68], up: true },
  { id: 'speed', name: 'MINUTES PER JOB', values: [9, 10, 9, 9, 8, 8, 7, 6, 6, 5, 4, 4], up: false },
  { id: 'again', name: 'CUSTOMERS WHO WRITE AGAIN', values: [5, 7, 4, 6, 6, 9, 12, 15, 19, 24, 28, 33], up: true },
  { id: 'thanks', name: 'THANK-YOU NOTES', values: [3, 9, 2, 7, 4, 8, 3, 6, 2, 5, 3, 4], up: false },
] as const;
/** The first week after which customers were really being let down. */
export const DRIFT_FROM = 6;
export const RING_BY = 7;
export function alarmAt(id: string, level: number): number | null {
  const series = DRIFT.find((d) => d.id === id)!;
  const at = series.values.findIndex((v) => (series.up ? v >= level : v <= level));
  return at < 0 ? null : at + 1;
}

// ---- Challenge: the log that tells on you ----

/** A toy fingerprint, four characters long. Real ones are far longer. */
export function print4(words: string): string {
  let h = 0x811c9dc5;
  for (const c of words) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return ((h ^ (h >>> 16)) & 0xffff).toString(16).toUpperCase().padStart(4, '0');
}
export const DIARY = ['READ DOCUMENT 7', 'SAVED FACT 31', 'BOOKED A LAMP', 'CHANGED AN ACCOUNT', 'PAID £35', 'PAID £840', 'WROTE TO MAY', 'WENT QUIET'] as const;
export interface Link {
  words: string;
  print: string;
}
export function chained(entries: readonly string[]): Link[] {
  let before = '0000';
  return entries.map((words) => ({ words, print: (before = print4(before + words)) }));
}
export const EDITED_AT = 5;
/** The clumsy editor changes an entry and leaves the fingerprints alone. */
export const clumsy = (): Link[] => chained(DIARY).map((l, i) => (i === EDITED_AT ? { ...l, words: 'PAID £84' } : l));
/** The careful editor works all of them out again. */
export const careful = (): Link[] => chained(DIARY.map((w, i) => (i === EDITED_AT ? 'PAID £84' : w)));
export const fits = (log: readonly Link[], i: number) => log[i]!.print === print4((log[i - 1]?.print ?? '0000') + log[i]!.words);
export const KEEPERS = ['log', 'relay', 'noor'] as const;
export type Keeper = (typeof KEEPERS)[number];
/** The editor can reach the log and Relay's memory, but not Noor's notebook. */
export const catches = (keeper: Keeper) => keeper === 'noor' && careful().at(-1)!.print !== chained(DIARY).at(-1)!.print;
