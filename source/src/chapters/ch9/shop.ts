// The Switchyard now, at night: moonlight, Relay's own glow, and the switch from 1937 on the wall.
import { line, rect, text, type Ctx } from '../../engine/pixel';
import type { Actor, SceneState } from '../../engine/types';
import { CAST as CAST_1993 } from '../ch5/shop';
import { CAST as CAST_2020, screen } from '../ch7/shop';
import { AMBER, DESK, NOOR, arm, bench, noor, oldSwitch, room } from '../ch8/shop';
import { kit } from '../kit';

/** Midnight, moonlit slate, pale violet and lamplight. */
export const THEME = { dark: '#0d1026', mid: '#383f74', metal: '#b9c0ea', light: '#fff6e0' };
const { dark, light } = THEME;
export const GREEN = '#23765c';
export const RED = '#c13a53';
export const GOLD = '#ffd166';
export const tools = kit(THEME, { good: GREEN, bad: RED, accent: GOLD });

const STAGE: Record<string, number> = { open: 0, after: 1, traced: 2, ruled: 3, held: 4, install: 5 };

export function drawShop(ctx: Ctx, time: number, state: SceneState): void {
  const { beat, since, speaker, talking, waiting } = state;
  const stage = STAGE[beat] ?? 0;
  const wired = beat === 'install' && !waiting;
  /** The sun comes up over the last lines. */
  const morning = wired && state.line >= 1;
  room(ctx, time, !morning);
  text(ctx, morning ? '#10263a' : light, morning ? '07:00' : beat === 'open' ? '23:55' : '05:10', 130, 6, { align: 'center' });
  if (stage > 0) noor(ctx, 266, 40, time, speaker === 'noor' && talking);
  // The first switch, on a shelf. In the end it is wired between Relay and everything Relay can reach.
  rect(ctx, morning ? '#a86d42' : '#523733', 70, 52, 46, 3);
  oldSwitch(ctx, 76, 33, wired);
  if (wired) {
    const grown = Math.min(1, since / 1600);
    const ink = morning ? '#b97f1f' : GOLD;
    line(ctx, ink, 104, 48, 104 + 16 * grown, 48);
    if (grown >= 1) {
      line(ctx, ink, 120, 48, 120, 76);
      const t = (time / 700) % 1;
      rect(ctx, morning ? '#c13a53' : light, 119, 48 + t * 26, 3, 3);
    }
  }
  bench(ctx, !morning);
  for (const side of [-1, 1] as const) arm(ctx, 150 + side * 38, DESK - 16, side, 1, time, beat === 'open');
  screen(ctx, 112, DESK - 54, speaker === 'relay' && talking, time, beat !== 'after');
  rect(ctx, '#7a4a35', 122, DESK - 7, 56, 7);
  for (let i = 0; i < 4; i++) rect(ctx, [AMBER, '#bfdbe4', RED, light][i]!, 127 + i * 13, DESK - 11, 4, 9);
  // Post keeps coming through the door, all night.
  if (beat === 'open') {
    const t = (since % 1500) / 1500;
    rect(ctx, light, 24 + t * 72, 72 + Math.sin(t * Math.PI) * -18 + t * 40, 12, 8);
    rect(ctx, RED, 28 + t * 72, 75 + Math.sin(t * Math.PI) * -18 + t * 40, 4, 2);
  }
  for (let i = 0; i < 3; i++) rect(ctx, light, 216 + i * 2, DESK - 3 - i * 3, 18, 2);
  if (stage === 1 || stage === 2) {
    rect(ctx, RED, 184, 20, 16, 11);
    text(ctx, light, '!', 190, 22);
  }
  if (morning) text(ctx, dark, 'NIGHT REPORT: NOTHING LOST', 130, 20, { small: true, align: 'center' });
}

export const CAST: Record<string, Actor> = { relay: CAST_2020.relay!, noor: NOOR, may: CAST_2020.may!, ida: CAST_1993.ida! };
