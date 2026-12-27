// The same office in 2004, with shelves of cheap beige machines where the desk used to stand.
import { box, rect, text, type Ctx } from '../../engine/pixel';
import type { SceneState } from '../../engine/types';
import { DESK, GREEN, THEME, computer, officeDesk, room } from '../ch5/shop';
import { people } from '../people';

const { dark, mid, metal, light } = THEME;
const { person } = people(THEME);

/** One beige PC, lid off, with two lamps. */
function pc(ctx: Ctx, x: number, y: number, on: boolean, time: number, i: number): void {
  box(ctx, dark, metal, x, y, 30, 17);
  rect(ctx, mid, x + 3, y + 3, 16, 2);
  rect(ctx, mid, x + 3, y + 7, 16, 2);
  rect(ctx, on && Math.floor(time / 210 + i * 2.3) % 3 ? GREEN : dark, x + 23, y + 4, 3, 3);
  rect(ctx, on ? mid : dark, x + 23, y + 10, 3, 3);
}

function shelves(ctx: Ctx, time: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const x = 90 + (i % 4) * 36;
    const y = 58 + Math.floor(i / 4) * 24;
    pc(ctx, x, y, true, time, i);
  }
  for (let row = 0; row < 2; row++) rect(ctx, dark, 86, 75 + row * 24, 148, 2);
  rect(ctx, dark, 86, 56, 2, 68);
  rect(ctx, dark, 232, 56, 2, 68);
}

export function drawShop(ctx: Ctx, time: number, state: SceneState): void {
  const { beat, since, speaker, talking, waiting } = state;
  room(ctx, '2004');
  const fit = beat === 'install' ? (waiting ? 0 : Math.min(1, since / 1600)) : beat === 'open' ? 0 : 1;
  const count = beat === 'open' ? 0 : beat === 'install' ? Math.round(2 + fit * 6) : beat === 'found' ? 2 : 8;
  if (count) shelves(ctx, time, count);
  const arrive = beat === 'open' ? Math.max(0, 1 - since / 900) : 0;
  person(ctx, 'penn', 272 + Math.round(arrive ** 2 * 80), 54, time, speaker === 'penn' && talking);
  officeDesk(ctx);
  computer(ctx, 20, DESK - 56, speaker === 'relay' && talking, time, beat === 'served' || (beat === 'install' && fit >= 1) ? 'FOUND' : '');
  if (beat === 'open') {
    // More pages than anyone can read.
    for (let i = 0; i < 26; i++) {
      const x = 96 + ((i * 37) % 130);
      const y = DESK - 8 - ((i * 13) % 44) - (since < 1500 ? Math.max(0, 60 - since / 22) : 0);
      box(ctx, dark, light, x, y, 12, 9);
      rect(ctx, mid, x + 2, y + 2, 7, 1);
      rect(ctx, mid, x + 2, y + 5, 5, 1);
    }
  }
  if (beat === 'found') text(ctx, dark, 'WORD LIST', 160, 16, { small: true, align: 'center' });
}
