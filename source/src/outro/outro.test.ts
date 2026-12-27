import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../chapters';
import { ANSWER, ASK, EVENING, GOODBYE, LAMP, LIGHT, PRESS, STOPS, madeByPlayer, plate } from './story';

describe('the ending', () => {
  it('stops at every era, from today down to 1937', () => {
    expect(STOPS.map((s) => s.chapter.id)).toEqual(CHAPTERS.map((e) => e.id).reverse());
  });

  it('keeps the lines short, and names only real parts', () => {
    const lines = [ASK, PRESS.line, LAMP, ...ANSWER, EVENING, LIGHT.line, ...GOODBYE].map((l) => l.text);
    for (const text of [...lines, ...STOPS.map((s) => s.says)]) expect(text.split(/\s+/).length, text).toBeLessThanOrEqual(25);
    for (const s of STOPS) {
      expect(s.chapter.parts[s.part], s.part).toBeDefined();
      expect(s.chapter.cast.relay).toBeDefined();
      // The plate has room for 37 letters, and the pixel font has only these.
      const words = plate(s, { parts: { [s.part]: 'ready-made' } });
      expect(words.length).toBeLessThanOrEqual(37);
      expect(words + s.layer).toMatch(/^[A-Z0-9 ,.:'-]+$/);
    }
  });

  it('says honestly what the player made', () => {
    expect(plate(STOPS.at(-1)!, { parts: { nand: 'own' } })).toBe('YOU BUILT: NAND');
    expect(plate(STOPS.at(-1)!, { parts: {} })).toBe('');
    expect(madeByPlayer({ parts: { nand: 'own', cpu: 'own', adder8: 'ready-made', unknown: 'own' } })).toBe(2);
  });
});
