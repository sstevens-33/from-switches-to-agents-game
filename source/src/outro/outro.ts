import { CAST as CAST_1937 } from '../chapters/ch1/shop';
import { THEME as BRASS } from '../chapters/ch1/circuits';
import { CAST, THEME as NOW } from '../chapters/ch9/shop';
import { CAST as CAST_2020 } from '../chapters/ch7/shop';
import { chapter9 } from '../chapters/ch9';
import { audio, bell, tune } from '../engine/audio';
import { button, el, reducedMotion } from '../engine/dom';
import { HEIGHT, WIDTH, rect, type Ctx } from '../engine/pixel';
import { openSettings } from '../engine/settings';
import { scene } from '../engine/stage';
import { Strip } from '../engine/strip';
import type { Actor, Line } from '../engine/types';
import type { SaveStore } from '../save/store';
import { show, topBar, useTheme } from '../screens/shell';
import { SLAB, alongLamp, eraFloor, evening, lampFloor, signal, street, switchFloor, wire } from './art';
import { ANSWER, ASK, EVENING, GOODBYE, LAMP, LIGHT, PRESS, RISE, STOPS, madeByPlayer, plate } from './story';

export interface OutroExits {
  /** "The End" is on screen: the story is finished, whatever the player does next. */
  ended?(): void;
  /** Leaves "The End". */
  done(): void;
  menu(): void;
}

/** One falling note for each floor, and the same notes back up. */
const SCALE = [1047, 880, 784, 659, 587, 523, 440, 392, 330, 294, 262];
const LULLABY = [392, 523, 659, 587, 523, 440, 523, 392, 330, 392, 523, 494, 523];

const FALL = 1000;
const STAY = 5200;
const CLIMB = 3000;
const LAMP_FLOOR = STOPS.length + 1;

type Phase = 'ask' | 'press' | 'fall' | 'lamp' | 'climb' | 'answer' | 'evening';
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

/** The end of the whole story: one press, followed down to the first lamp and back. */
export function playOutro(root: HTMLElement, store: SaveStore, exits: OutroExits): void {
  audio.enabled = store.data.settings.sound;
  const cast: Record<string, Actor> = { ...CAST, penn: CAST_2020.penn!, relay: CAST.relay! };
  const strip = new Strip(cast, () => store.data.settings.instantText);
  let phase: Phase = 'ask';
  /** Milliseconds in this phase, or on this floor. Stands still while paused. */
  let spent = 0;
  let last = 0;
  let paused = false;
  let closed = false;
  let lamp = false;
  /** 0 is the switch, then one floor for each era, then the lamp. */
  let floor = 0;
  let onward: () => void = () => {};

  const enter = (next: Phase) => {
    phase = next;
    spent = 0;
  };
  const say = (line: Line, run: () => void, label = 'Next') => {
    onward = run;
    const pause = phase === 'fall' && !reducedMotion() ? [{ label: paused ? 'Keep going' : 'Pause', run: () => ((paused = !paused), say(line, run, label), strip.finish()) }] : [];
    strip.show(line, [{ label, run: advance, main: true }, ...pause]);
  };
  const advance = () => {
    if (!strip.finish()) onward();
  };

  // ---- The story ----

  const press = () => {
    useTheme(BRASS);
    enter('press');
    say(PRESS.line, () => {
      if (closed) return;
      closed = true;
      spent = 0;
      audio.play('switch');
      if (reducedMotion()) return fallTo(1);
      // The button has done its work.
      strip.show(PRESS.line);
      strip.finish();
      onward = () => {};
    }, PRESS.label);
  };
  const fallTo = (to: number) => {
    floor = to;
    enter('fall');
    const stop = STOPS[to - 1]!;
    useTheme(stop.chapter.theme);
    cast.relay = stop.chapter.cast.relay!;
    audio.play(bell(SCALE[to - 1]!));
    say({ who: 'relay', text: stop.says }, () => (to < STOPS.length ? fallTo(to + 1) : reachLamp()));
  };
  const reachLamp = () => {
    floor = LAMP_FLOOR;
    paused = false;
    useTheme(BRASS);
    cast.ida = CAST_1937.ida!;
    enter('lamp');
    strip.show({ who: 'relay', text: '…' });
    onward = lightLamp;
    if (reducedMotion()) lightLamp();
  };
  const lightLamp = () => {
    if (lamp) return;
    lamp = true;
    spent = FALL + 1500;
    audio.play(tune([131, 196, 262, 330, 392], 0.22, 'triangle', 0.12, 9));
    say(LAMP, climb);
  };
  const climb = () => {
    cast.relay = CAST.relay!;
    cast.ida = CAST.ida!;
    if (reducedMotion()) return answer();
    enter('climb');
    audio.play(tune([...SCALE].reverse(), CLIMB / 1000 / SCALE.length));
    strip.show(RISE, []);
    onward = answer;
  };
  const answer = () => {
    useTheme(NOW);
    floor = 1;
    enter('answer');
    say(ANSWER[0]!, () => say(ANSWER[1]!, night));
  };
  const night = () => {
    lamp = false;
    enter('evening');
    say(EVENING, () =>
      say(LIGHT.line, () => {
        lamp = true;
        spent = 0;
        audio.play('switch');
        say(GOODBYE[0]!, () => say(GOODBYE[1]!, theEnd));
      }, LIGHT.label),
    );
  };

  // ---- The picture ----

  /** Every floor keeps its last picture, for the quick climb back. */
  const pictures = Array.from({ length: LAMP_FLOOR + 1 }, () => {
    const c = el('canvas', { width: WIDTH, height: HEIGHT });
    return { canvas: c, ctx: c.getContext('2d')! };
  });
  const made = STOPS.map((s) => plate(s, store.data));
  const paint = (i: number, time: number, lit: number) => {
    const { ctx } = pictures[i]!;
    if (i === 0) switchFloor(ctx, closed);
    else if (i === LAMP_FLOOR) lampFloor(ctx, lamp ? Math.min(1, (spent - FALL - 1500) / 900) : 0, time);
    else eraFloor(ctx, time, STOPS[i - 1]!, made[i - 1]!, strip.talking && i === floor, lit);
  };
  /** Shows the building with its top edge 'at' floors down. */
  const building = (ctx: Ctx, at: number) => {
    rect(ctx, '#05060f', 0, 0, WIDTH, HEIGHT);
    const tall = HEIGHT + SLAB;
    const base = Math.min(LAMP_FLOOR, Math.floor(at));
    for (const i of [base, base + 1]) {
      const p = pictures[i];
      const y = Math.round((i - at) * tall);
      if (!p || y >= HEIGHT) continue;
      ctx.drawImage(p.canvas, 0, y);
      wire(ctx, i === 0 ? y + 112 : y, i === LAMP_FLOOR ? y + 143 : y + tall, i === LAMP_FLOOR && lamp ? HEIGHT : 84);
    }
  };

  const draw = (ctx: Ctx, time: number) => {
    const still = reducedMotion();
    const now = performance.now();
    const step = last ? Math.min(100, now - last) : 0;
    last = now;
    // A hidden tab stops drawing, so the journey waits. So does an open dialog.
    if (!paused && !document.querySelector('dialog[open]')) spent += step;
    if (phase === 'ask' || phase === 'answer') {
      chapter9.scene(ctx, time, { beat: 'install', since: 60_000, waiting: false, line: 1, speaker: strip.speaker, talking: strip.talking });
    } else if (phase === 'evening') {
      evening(ctx, time, lamp ? (still ? 1 : Math.min(1, spent / 900)) : 0, strip.speaker, strip.talking);
    } else if (phase === 'press') {
      paint(0, time, 1);
      building(ctx, 0);
      if (closed) {
        const t = Math.min(1, spent / 700);
        signal(ctx, time, 78 - t * 69, 113 - Math.max(0, t - 0.8) * 5 * 29);
        if (spent > 800) fallTo(1);
      }
    } else if (phase === 'climb') {
      const t = Math.min(1, spent / CLIMB);
      building(ctx, LAMP_FLOOR + (1 - LAMP_FLOOR) * ease(t));
      signal(ctx, time);
      if (t >= 1) answer();
    } else {
      const t = still ? 1 : Math.min(1, spent / FALL);
      paint(floor, time, t < 0.7 ? 0 : (t - 0.7) / 0.3);
      building(ctx, floor - 1 + ease(t));
      if (phase === 'fall') {
        signal(ctx, time);
        if (!still && spent > FALL + STAY) advanceBySelf();
      } else if (!lamp) {
        const [x, y] = alongLamp(Math.max(0, Math.min(1, (spent - FALL) / 1500)));
        signal(ctx, time, x, y);
        if (spent > FALL + 1500) lightLamp();
      }
    }
  };
  const advanceBySelf = () => {
    strip.finish();
    onward();
  };

  function theEnd(): void {
    exits.ended?.();
    useTheme(NOW);
    let since = 0;
    let before = 0;
    const canvas = scene((ctx, time) => {
      const now = performance.now();
      since += before ? Math.min(100, now - before) : 0;
      before = now;
      street(ctx, time, reducedMotion() ? 60_000 : since);
    }, 'The end. The Switchyard after dark, with one lamp left on');
    const count = madeByPlayer(store.data);
    const go = button('Continue', exits.done, 'main');
    show(
      root,
      'play card',
      topBar('From Switches to Agents', [{ label: 'Menu', run: exits.menu }]),
      el('div', { className: 'stage' }, canvas),
      el(
        'div',
        { className: 'begin credits' },
        el('h1', { textContent: count ? `Built by you, 1937 to today: ${count} ${count === 1 ? 'part' : 'parts'}` : 'From one switch to an agent' }),
        el('p', { textContent: 'With Ida Marlow, Mr. Penn, May Penn, Noor and Relay' }),
        el('p', { textContent: 'Every picture and sound was made in code' }),
        go,
      ),
    );
    go.focus();
    audio.play(tune(LULLABY, 0.42, 'triangle', 0.13));
  }

  const canvas = scene(draw, 'The signal travels through every era of the shop');
  canvas.onclick = () => {
    // A click on the picture never presses the switch or lights the lamp for the player.
    if (strip.finish() || (phase === 'press' && !closed) || (phase === 'evening' && !lamp && strip.speaker === 'ida')) return;
    onward();
  };
  useTheme(NOW);
  show(
    root,
    'play',
    topBar('The end of the story', [
      { label: 'Settings', run: () => openSettings(store) },
      { label: 'Skip', run: theEnd },
      { label: 'Menu', run: exits.menu },
    ]),
    el('div', { className: 'stage' }, canvas),
    strip.el,
  );
  say(ASK, press);
}
