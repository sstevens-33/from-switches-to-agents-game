import { CHAPTERS } from './chapters';
import { fitStage } from './engine/stage';
import type { ChapterDef } from './engine/types';
import { playOutro } from './outro/outro';
import { SaveSlots, browserStorage, slotKey, type SaveStore } from './save/store';
import { el, button, openDialog } from './engine/dom';
import { showMenu } from './screens/menu';
import { codexPage, recapPage, sayPage } from './screens/pages';
import { playChapter, playPuzzle, type Exits } from './screens/play';
import { show, topBar, useTheme } from './screens/shell';
import './style.css';
import { showTitle } from './title/title';

const root = document.querySelector<HTMLElement>('#app')!;
const slots = new SaveSlots(browserStorage());
fitStage(document.documentElement);

/** The game now open. Another tab may save the same slot, and then this one must stand aside. */
let current: SaveStore | null = null;
window.addEventListener('storage', (e) => {
  if (current && e.key === slotKey(current.slot) && e.newValue !== null) current.stop();
});
function standAside(): void {
  void openDialog('This game is open in another tab', (close) => [
    el('p', { textContent: 'The other tab has newer progress. To keep it safe, this tab has stopped saving.' }),
    button('Load the newer game', close, 'main'),
  ]).then(() => window.location.reload());
}

function title(): void {
  current = null;
  showTitle(root, slots, CHAPTERS, (slot, fresh) => {
    const store = slots.open(slot);
    current = store;
    store.onConflict = standAside;
    const first = CHAPTERS[0]!.chapter!;
    if (fresh) play(first, store);
    else menu(store);
  });
}

/** `stay` keeps the menu on a chapter whose extras are being played; without it the story moves on. */
function menu(store: SaveStore, stay?: ChapterDef): void {
  const page = (chapter: ChapterDef, body: HTMLElement) => {
    useTheme(chapter.theme);
    show(root, 'paper', topBar(chapter.title, [{ label: 'Menu', run: () => menu(store, chapter) }]), body);
  };
  showMenu(root, CHAPTERS, store, {
    title,
    play: (chapter) => play(chapter, store),
    puzzle: (chapter, id) => playPuzzle(root, chapter, id, store, { ...exits(chapter, store), menu: () => menu(store, chapter) }),
    recap: (chapter) => page(chapter, recapPage(chapter, store, () => menu(store, chapter))),
    say: (chapter) => page(chapter, sayPage(chapter, () => menu(store, chapter), 'Back to menu')),
    outro: (chapter) => playOutro(root, store, { done: () => menu(store, chapter), menu: () => menu(store, chapter) }),
    codex: (chapter) => {
      store.update((d) => d.codex.includes(chapter.id) || d.codex.push(chapter.id));
      page(chapter, codexPage(chapter, () => menu(store, chapter), 'Back to menu'));
    },
  }, stay?.id);
}

const exits = (chapter: ChapterDef, store: SaveStore): Exits => ({
  menu: () => menu(store),
  next: following(chapter, store),
  recap: () => {
    useTheme(chapter.theme);
    show(
      root,
      'paper',
      topBar(chapter.title, [{ label: 'Menu', run: () => menu(store) }]),
      recapPage(chapter, store, () => menu(store)),
    );
  },
});

function following(chapter: ChapterDef, store: SaveStore): Exits['next'] {
  const entry = CHAPTERS[CHAPTERS.findIndex((e) => e.id === chapter.id) + 1];
  if (!entry?.chapter) return undefined;
  const { id, title, chapter: next } = entry;
  return { label: `${/^\d/.test(id) ? `Chapter ${id}` : 'Interlude'}: ${title}`, run: () => play(next, store) };
}

function play(chapter: ChapterDef, store: SaveStore): void {
  playChapter(root, chapter, store, exits(chapter, store));
}

title();
