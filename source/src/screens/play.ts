import { audio } from '../engine/audio';
import { button, el, reducedMotion } from '../engine/dom';
import { WIDTH, noise, rect, text } from '../engine/pixel';
import { puzzleView } from '../engine/puzzle';
import { openSettings } from '../engine/settings';
import { scene } from '../engine/stage';
import { Strip } from '../engine/strip';
import type { Beat, ChapterDef } from '../engine/types';
import { playOutro } from '../outro/outro';
import type { SaveStore } from '../save/store';
import { codexPage, endPage, holdingPage, sayPage } from './pages';
import { show, topBar, useTheme } from './shell';

export interface Exits {
  menu(): void;
  recap(): void;
  /** The next chapter in the story, if it is built. */
  next?: { label: string; run(): void };
}

const chapterName = (chapter: ChapterDef) =>
  `${/^\d/.test(chapter.id) ? `Chapter ${chapter.id}` : 'Interlude'}: ${chapter.title}`;

/** Plays a chapter beat by beat. The save always knows where to pick up again. */
export function playChapter(root: HTMLElement, chapter: ChapterDef, store: SaveStore, exits: Exits): void {
  useTheme(chapter.theme);
  audio.enabled = store.data.settings.sound;
  const bar = () =>
    topBar(chapterName(chapter), [
      { label: 'Settings', run: () => openSettings(store) },
      { label: 'Menu', run: exits.menu },
    ]);

  // A resume point is a beat id, with the step after a slash inside a puzzle.
  const [savedBeat, savedStep] = (store.data.chapters[chapter.id]?.beat ?? '').split('/');
  let index = Math.max(0, chapter.beats.findIndex((b) => b.id === savedBeat));

  const mark = (beat: Beat | undefined, step?: string) =>
    store.update((d) => {
      d.chapter = chapter.id;
      d.chapters[chapter.id] = {
        completed: d.chapters[chapter.id]?.completed ?? false,
        beat: beat ? beat.id + (step ? `/${step}` : '') : null,
      };
    });
  const next = () => {
    index++;
    run();
  };

  function run(step?: string): void {
    const beat = chapter.beats[index]!;
    if (beat.kind === 'end') {
      store.update((d) => (d.chapters[chapter.id] = { completed: true, beat: null }));
      return show(root, 'paper', bar(), endPage(chapter, store, exits));
    }
    // Nothing to explain to someone who has been given or has built every part.
    if (beat.kind === 'holding' && (chapter.holding ?? []).every((h) => store.data.parts[h.part])) return next();
    mark(beat, step);
    switch (beat.kind) {
      case 'title':
        return titleCard();
      case 'holding':
        return show(root, 'paper', bar(), holdingPage(chapter, store, next));
      case 'scene':
        return playScene(beat);
      case 'puzzle': {
        const puzzle = chapter.puzzles.find((p) => p.id === beat.puzzle)!;
        const view = puzzleView({
          chapter,
          puzzle,
          store,
          step,
          onStepDone: (after) => (after ? mark(beat, after.id) : mark(chapter.beats[index + 1])),
          onDone: next,
        });
        return show(root, 'play', bar(), view.main, view.strip, view.panel);
      }
      case 'codex':
        store.update((d) => d.codex.includes(chapter.id) || d.codex.push(chapter.id));
        return show(root, 'paper', bar(), codexPage(chapter, next, 'Continue'));
      case 'say':
        return show(root, 'paper', bar(), sayPage(chapter, next, 'Continue'));
      case 'outro':
        return playOutro(root, store, {
          ended: () => store.update((d) => (d.chapters[chapter.id] = { completed: true, beat: null })),
          done: () => (useTheme(chapter.theme), next()),
          menu: exits.menu,
        });
    }
  }

  function titleCard(): void {
    const { theme } = chapter;
    const words = chapter.title.toUpperCase().split(' ');
    const lines: string[] = [];
    for (const word of words) {
      const last = lines.at(-1);
      if (last !== undefined && last.length + word.length < 16) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    const canvas = scene((ctx, time) => {
      rect(ctx, theme.dark, 0, 0, WIDTH, 180);
      // Sparks fall past the year.
      for (let i = 0; i < 40; i++) {
        const y = (noise(i) * 200 + time * (0.006 + noise(i + 5) * 0.012)) % 190;
        rect(ctx, i % 5 ? theme.mid : theme.metal, noise(i + 40) * WIDTH, y, 1, 1 + (i % 3));
      }
      text(ctx, theme.metal, chapter.year, WIDTH / 2, 34, { scale: 6, align: 'center', shadow: theme.mid });
      rect(ctx, theme.metal, WIDTH / 2 - 60, 90, 120, 1);
      lines.forEach((l, i) => text(ctx, theme.light, l, WIDTH / 2, 102 + i * 20, { scale: 2, align: 'center' }));
    }, `${chapter.year}. ${chapter.title}`);
    const begin = button('Begin', () => (audio.play('fanfare'), next()), 'main');
    show(root, 'play card', bar(), el('div', { className: 'stage' }, canvas), el('div', { className: 'begin' }, begin));
    begin.focus();
  }

  function playScene(beat: Beat & { kind: 'scene' }): void {
    const strip = new Strip(chapter.cast, () => store.data.settings.instantText);
    let line = 0;
    let began = performance.now();
    let waiting = beat.act !== undefined;
    const canvas = scene(
      (ctx, time) =>
        chapter.scene(ctx, time, {
          beat: beat.id,
          since: reducedMotion() ? 60_000 : performance.now() - began,
          waiting,
          line,
          speaker: strip.speaker,
          talking: strip.talking,
        }),
      'The Switchyard repair shop',
    );
    const advance = () => {
      if (strip.finish()) return;
      if (++line < beat.lines.length) return say();
      audio.play('page');
      next();
    };
    const say = () => strip.show(beat.lines[line]!, [{ label: 'Next', run: advance, main: true }]);
    canvas.onclick = () => void (waiting ? strip.finish() : advance());
    show(root, 'play', bar(), el('div', { className: 'stage' }, canvas), strip.el);
    if (!beat.act) return say();
    const act = () => {
      if (strip.finish()) return;
      waiting = false;
      began = performance.now();
      audio.play('fanfare');
      say();
    };
    strip.show(beat.act.line, [{ label: beat.act.label, run: act, main: true }]);
  }

  run(savedStep);
}

/** One puzzle or challenge on its own, from the chapter menu. The story position stays put. */
export function playPuzzle(
  root: HTMLElement,
  chapter: ChapterDef,
  puzzleId: string,
  store: SaveStore,
  exits: Exits,
): void {
  useTheme(chapter.theme);
  audio.enabled = store.data.settings.sound;
  const puzzle = [...chapter.puzzles, ...chapter.challenges].find((p) => p.id === puzzleId)!;
  const view = puzzleView({ chapter, puzzle, store, onDone: exits.menu, doneLabel: 'Back to menu' });
  const bar = topBar(`${chapterName(chapter)} (one puzzle)`, [
    { label: 'Settings', run: () => openSettings(store) },
    { label: 'Menu', run: exits.menu },
  ]);
  show(root, 'play', bar, view.main, view.strip, view.panel);
}
