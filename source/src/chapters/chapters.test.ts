import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '.';

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

// Rules that every chapter must keep.
describe.each(CHAPTERS.flatMap((e) => (e.chapter ? [e.chapter] : [])))('chapter $id', (chapter) => {
  const puzzles = [...chapter.puzzles, ...chapter.challenges];
  const steps = puzzles.flatMap((p) => p.steps);
  const scenes = chapter.beats.flatMap((b) => (b.kind === 'scene' ? [b] : []));

  it('keeps dialogue short', () => {
    const lines = [
      ...scenes.flatMap((s) => [...s.lines, ...(s.act ? [s.act.line] : [])]),
      ...steps.flatMap((s) => (s.line ? [s.line] : [])),
      ...steps.flatMap((s) => (s.meet?.demo ? [s.meet.demo.ask, s.meet.demo.shows] : [])),
    ];
    for (const { who, text } of lines) {
      expect(words(text), text).toBeLessThanOrEqual(25);
      expect(chapter.cast[who], who).toBeDefined();
    }
    for (const s of steps) {
      expect(words(s.title), s.title).toBeLessThanOrEqual(5);
      expect(s.title).not.toBe(s.done.title);
      expect(words(s.goal), s.goal).toBeLessThanOrEqual(30);
      expect(words(s.done.text), s.done.text).toBeLessThanOrEqual(25);
      for (const h of s.hints) expect(words(h), h).toBeLessThanOrEqual(30);
    }
  });

  it('never shows more than four lines before the player does something', () => {
    let run = 0;
    for (const beat of chapter.beats) {
      if (beat.kind === 'scene') {
        if (beat.act) {
          expect(run + 1, beat.id).toBeLessThanOrEqual(4);
          run = 0;
        }
        run += beat.lines.length;
      } else if (beat.kind === 'puzzle') {
        if (chapter.puzzles.find((p) => p.id === beat.puzzle)!.steps[0]!.line) run++;
        expect(run, beat.id).toBeLessThanOrEqual(4);
        run = 0;
      } else run = 0;
      expect(run, beat.id).toBeLessThanOrEqual(4);
    }
  });

  it('is complete and uses unique ids', () => {
    const unique = (ids: string[]) => expect(new Set(ids).size).toBe(ids.length);
    unique(chapter.beats.map((b) => b.id));
    unique(puzzles.map((p) => p.id));
    unique(steps.map((s) => s.id));
    unique(steps.map((s) => s.title));
    for (const s of steps) expect(s.id.startsWith(`${chapter.id}.`)).toBe(true);

    const played = chapter.beats.flatMap((b) => (b.kind === 'puzzle' ? [b.puzzle] : []));
    expect(played).toEqual(chapter.puzzles.map((p) => p.id));
    expect(chapter.beats.at(-1)!.kind).toBe('end');
    for (const kind of ['codex', 'say']) expect(chapter.beats.some((b) => b.kind === kind)).toBe(true);
    for (const part of steps.flatMap((s) => s.parts ?? [])) expect(chapter.parts[part], part).toBeDefined();
  });

  it('has fair recap questions', () => {
    for (const q of chapter.recap) {
      expect(q.options.filter((o) => o.right)).toHaveLength(1);
      expect(q.options.every((o) => o.why)).toBe(true);
    }
    // The right answer must not always sit in the same place.
    expect(new Set(chapter.recap.map((q) => q.options.findIndex((o) => o.right))).size).toBeGreaterThan(1);
    // Nor may its length give it away, in either direction.
    const lengths = chapter.recap.map((q) => ({ right: q.options.find((o) => o.right)!.text.length, wrong: q.options.filter((o) => !o.right).map((o) => o.text.length) }));
    expect(lengths.filter((l) => l.right > Math.max(...l.wrong)).length).toBeLessThanOrEqual(chapter.recap.length / 2);
    expect(lengths.filter((l) => l.right < Math.min(...l.wrong)).length).toBeLessThanOrEqual(chapter.recap.length / 2);
  });
});
