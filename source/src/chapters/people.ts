// The people who keep coming back. Each chapter draws them in its own four tones.
import type { Theme } from '../board/parts';
import { disc, dither, line, rect, sprite, type Ctx } from '../engine/pixel';

/** Faces are symmetrical, so only the left half is drawn by hand. */
const mirror = (half: readonly string[]) => half.map((row) => row + [...row].reverse().join(''));

const IDA = mirror([
  '.........0000',
  '........01111',
  '........01121',
  '........01111',
  '......0000111',
  '....001111000',
  '...0111111111',
  '..01111112111',
  '..01111222211',
  '.011112233333',
  '.011123333333',
  '.011233333333',
  '.011200000333',
  '.012303330300',
  '.012303030333',
  '.022303330333',
  '..02300000332',
  '..02333333332',
  '..00333333322',
  '...0333333333',
  '...0233330000',
  '....023333333',
  '....002333333',
  '.....00022233',
  '.......000022',
  '........02222',
  '........02222',
]);

const PENN = mirror([
  '.....00000000',
  '...0033333333',
  '..03333333333',
  '.033333333333',
  '.033333332333',
  '.033333323333',
  '..03333323333',
  '...0333323333',
  '...0222222222',
  '...0333333333',
  '..01333333333',
  '..01333000333',
  '.021333333333',
  '.023333003333',
  '.023333003332',
  '.023333333322',
  '..02333333222',
  '..02330000022',
  '..02300000000',
  '..02330000333',
  '...0233333000',
  '...0223333333',
  '....022333333',
  '.....00222222',
  '.......000000',
  '........02222',
]);

export type Who = 'ida' | 'penn';

export function people({ dark, mid, metal, light }: Theme) {
  const TONES = { '0': dark, '1': mid, '2': metal, '3': light };

  /** The parts of a face that move. */
  function face(ctx: Ctx, who: Who, x: number, y: number, time: number, talking: boolean): void {
    sprite(ctx, who === 'ida' ? IDA : PENN, TONES, x, y);
    const beat = (time + (who === 'ida' ? 0 : 1700)) % 4300;
    if (beat > 100 && beat < 230) {
      // Blink.
      if (who === 'ida') for (const ex of [6, 17]) (rect(ctx, light, x + ex, y + 13, 3, 3), rect(ctx, dark, x + ex, y + 14, 3, 1));
      else for (const ex of [7, 17]) (rect(ctx, light, x + ex, y + 13, 2, 2), rect(ctx, dark, x + ex, y + 14, 2, 1));
    }
    if (talking && Math.floor(time / 110) % 2 === 0) {
      if (who === 'ida') rect(ctx, dark, x + 10, y + 20, 6, 2);
      else rect(ctx, dark, x + 10, y + 20, 6, 2);
    }
  }

  function body(ctx: Ctx, who: Who, cx: number, top: number): void {
    const wide = who === 'ida' ? 19 : 25;
    for (let i = 0; i < 46; i++) {
      const half = Math.min(wide, 7 + i * (who === 'ida' ? 2.2 : 2.6));
      rect(ctx, dark, cx - half - 1, top + i, half * 2 + 2, 1);
      rect(ctx, who === 'ida' ? mid : metal, cx - half, top + i, half * 2, 1);
    }
    if (who === 'ida') {
      // Work apron with a pocket of tools over a dark shirt.
      dither(ctx, dark, cx - 18, top + 6, 36, 40, 1, (x) => Math.abs(x - cx) > 10);
      rect(ctx, metal, cx - 10, top + 10, 20, 36);
      rect(ctx, metal, cx - 9, top + 1, 2, 10);
      rect(ctx, metal, cx + 7, top + 1, 2, 10);
      rect(ctx, dark, cx - 6, top + 22, 12, 1);
      rect(ctx, dark, cx - 6, top + 22, 1, 10);
      rect(ctx, dark, cx + 5, top + 22, 1, 10);
      rect(ctx, light, cx - 3, top + 17, 2, 6);
      rect(ctx, light, cx + 1, top + 19, 1, 4);
      rect(ctx, light, cx - 4, top, 8, 2);
      rect(ctx, light, cx - 2, top + 2, 4, 2);
    } else {
      // Baker's whites, two rows of buttons, a dusting of flour.
      rect(ctx, light, cx - 16, top + 9, 32, 37);
      rect(ctx, light, cx - 13, top + 2, 4, 8);
      rect(ctx, light, cx + 9, top + 2, 4, 8);
      for (let i = 0; i < 4; i++) (rect(ctx, mid, cx - 6, top + 14 + i * 7, 2, 2), rect(ctx, mid, cx + 4, top + 14 + i * 7, 2, 2));
      rect(ctx, mid, cx - 8, top, 16, 3);
      rect(ctx, dark, cx - 1, top + 3, 1, 2);
    }
  }

  function person(ctx: Ctx, who: Who, cx: number, top: number, time: number, speaking: boolean): void {
    // Breathing: one pixel, slowly. Speaking: a small nod.
    const lift = Math.sin(time / (who === 'ida' ? 900 : 1100)) > 0.3 ? 1 : 0;
    const nod = speaking && Math.floor(time / 330) % 3 === 0 ? 1 : 0;
    body(ctx, who, cx, top + 26 + lift);
    face(ctx, who, cx - 13, top + lift + nod, time, speaking);
  }

  function loaf(ctx: Ctx, x: number, y: number): void {
    disc(ctx, metal, x + 6.5, y + 8, 7, 5);
    disc(ctx, light, x + 6.5, y + 6.5, 5.5, 3);
    disc(ctx, metal, x + 6.5, y + 8.5, 6, 4);
    for (const dx of [2, 6, 10]) line(ctx, light, x + dx, y + 5, x + dx + 1, y + 8);
  }

  return { person, face, body, loaf };
}
