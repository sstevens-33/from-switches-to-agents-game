import { audio } from '../engine/audio';
import { button, el } from '../engine/dom';
import { openSettings } from '../engine/settings';
import type { ChapterDef, PuzzleDef } from '../engine/types';
import type { SaveStore } from '../save/store';
import { NIGHT, show, topBar, useTheme } from './shell';

export interface ChapterEntry {
  id: string;
  title: string;
  year: string;
  /** Missing until the chapter is built. */
  chapter?: ChapterDef;
}

export interface MenuActions {
  title(): void;
  play(chapter: ChapterDef): void;
  puzzle(chapter: ChapterDef, id: string): void;
  recap(chapter: ChapterDef): void;
  codex(chapter: ChapterDef): void;
  say(chapter: ChapterDef): void;
  /** The ending again, once it has been reached. */
  outro(chapter: ChapterDef): void;
}

export function showMenu(
  root: HTMLElement,
  entries: readonly ChapterEntry[],
  store: SaveStore,
  actions: MenuActions,
  /** The chapter to open on, if not the one the story is at. */
  stay?: string,
): void {
  useTheme(NIGHT);
  audio.enabled = store.data.settings.sound;
  const progress = (id: string) => store.data.chapters[id];
  const last = entries.findIndex((e) => e.id === store.data.chapter && e.chapter);
  // A finished chapter hands over to the next one, unless that has been finished too.
  const after = entries[last + 1];
  const moveOn = last >= 0 && progress(entries[last]!.id)?.completed && !progress(entries[last]!.id)?.beat && after?.chapter && !progress(after.id)?.completed;
  let open = entries.find((e) => e.id === stay) ?? (moveOn ? after : entries[last]) ?? entries.find((e) => e.chapter)!;

  const state = (entry: ChapterEntry) =>
    !entry.chapter ? 'Not built yet' : progress(entry.id)?.completed ? 'Complete ✓' : progress(entry.id)?.beat ? 'In progress' : 'Ready';

  const puzzleState = (puzzle: PuzzleDef) => {
    const records = puzzle.steps.map((s) => store.data.puzzles[s.id]);
    if (records.every((r) => r?.solved)) return 'Done ✓';
    if (records.every((r) => r?.solved || r?.skipped)) return 'Done with help ✓';
    return records.some((r) => r?.solved || r?.skipped) ? 'Started ◐' : 'Not started ○';
  };

  /** The puzzle the story is at, or will reach next. */
  const storyPlace = (chapter: ChapterDef): { puzzle: string; note: string } | null => {
    const at = progress(chapter.id);
    if (!at?.beat) return at?.completed ? null : { puzzle: chapter.puzzles[0]!.id, note: 'Start here ▶' };
    const [beatId, stepId] = at.beat.split('/');
    const from = Math.max(0, chapter.beats.findIndex((b) => b.id === beatId));
    const beat = chapter.beats.slice(from).find((b) => b.kind === 'puzzle');
    if (!beat) return null;
    if (beat.id !== beatId) return { puzzle: beat.puzzle, note: 'Up next ▶' };
    const { steps } = chapter.puzzles.find((p) => p.id === beat.puzzle)!;
    const step = Math.max(0, steps.findIndex((s) => s.id === stepId)) + 1;
    return { puzzle: beat.puzzle, note: `You are here, step ${step} of ${steps.length} ▶` };
  };

  const row = (label: string, note: string, run: () => void, about = '') =>
    el(
      'li',
      {},
      el(
        'button',
        { type: 'button', onclick: run },
        el('span', { className: 'name', textContent: label }),
        ...(about ? [el('span', { className: 'about', textContent: about })] : []),
        el('span', { className: 'note', textContent: note }),
      ),
    );

  const detail = (chapter: ChapterDef): HTMLElement => {
    const at = progress(chapter.id);
    const recap = store.data.recaps[chapter.id];
    const right = Object.values(recap?.answers ?? {}).filter(Boolean).length;
    const place = storyPlace(chapter);
    const kind = /^\d/.test(chapter.id) ? 'chapter' : 'interlude';
    const play = at?.beat ? 'Continue' : at?.completed ? 'Play again' : 'Start';
    return el(
      'section',
      { className: 'detail' },
      el('h1', { textContent: chapter.title }),
      el('p', { textContent: chapter.idea }),
      button(play, () => actions.play(chapter), 'main'),
      el('h2', { textContent: `The ${chapter.puzzles.length} puzzles in this ${kind}` }),
      el('p', { className: 'small', textContent: `The story (${play}) plays these in order. Or pick just one.` }),
      el(
        'ol',
        { className: 'list' },
        ...chapter.puzzles.map((p, i) => {
          const here = place?.puzzle === p.id;
          // The story's own puzzle opens in the story. Played by itself, it would not move the story on.
          const item = row(`${i + 1}. ${p.title}`, here ? place.note : puzzleState(p), () =>
            here ? actions.play(chapter) : actions.puzzle(chapter, p.id),
          );
          if (here) item.firstElementChild!.setAttribute('aria-current', 'step');
          return item;
        }),
      ),
      el('h2', { textContent: 'Optional extras' }),
      el(
        'ul',
        { className: 'list' },
        ...chapter.challenges.map((p) => row(`Challenge: ${p.title}`, puzzleState(p), () => actions.puzzle(chapter, p.id))),
        row('Recap questions', recap ? `${right} of ${chapter.recap.length} right first time` : '', () => actions.recap(chapter), 'Check what stuck'),
        row('Say it', '', () => actions.say(chapter), 'Practise explaining the idea aloud'),
        ...(at?.completed && chapter.beats.some((b) => b.kind === 'outro') ? [row('The ending', '', () => actions.outro(chapter), 'Watch it again')] : []),
        row('Notebook page', store.data.codex.includes(chapter.id) ? 'Read ✓' : '', () => actions.codex(chapter), 'What is real, what we simplified'),
      ),
    );
  };

  const render = () => {
    const list = el(
      'ol',
      { className: 'eras' },
      ...entries.map((entry) => {
        const b = el(
          'button',
          { type: 'button', disabled: !entry.chapter, onclick: () => ((open = entry), render()) },
          el('span', { className: 'year', textContent: entry.year }),
          el('span', { className: 'name', textContent: `${/^\d/.test(entry.id) ? `${entry.id}. ` : ''}${entry.title}` }),
          el('span', { className: 'state', textContent: state(entry) }),
        );
        if (entry === open) b.setAttribute('aria-current', 'true');
        return el('li', {}, b);
      }),
    );
    show(
      root,
      'menu',
      topBar(`Slot ${store.slot}`, [
        { label: 'Settings', run: () => openSettings(store) },
        { label: 'Title screen', run: actions.title },
      ]),
      el('nav', { className: 'chapters', attrs: { 'aria-labelledby': 'chapters' } }, el('h2', { id: 'chapters', textContent: 'Chapters: one long story' }), list),
      detail(open.chapter!),
    );
  };
  render();
}
