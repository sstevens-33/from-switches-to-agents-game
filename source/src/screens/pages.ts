import { audio } from '../engine/audio';
import { button, download, el } from '../engine/dom';
import type { ChapterDef } from '../engine/types';
import { backupName, type SaveStore } from '../save/store';
import type { Exits } from './play';

const list = (items: readonly string[]) => el('ul', {}, ...items.map((t) => el('li', { textContent: t })));

export function codexPage(chapter: ChapterDef, done: () => void, label: string): HTMLElement {
  const { real, simplified, today } = chapter.codex;
  return el(
    'article',
    { className: 'page' },
    el('p', { className: 'kicker', textContent: `From the shop's notebook, ${chapter.year}` }),
    el('h1', { textContent: chapter.title }),
    el('h2', { textContent: 'What is real' }),
    list(real),
    el('h2', { textContent: 'What we simplified' }),
    list(simplified),
    el('h2', { textContent: 'Why it matters today' }),
    list(today),
    el('div', { className: 'tools' }, button(label, done, 'main')),
  );
}

/** For players who start here: the story so far in a breath, and the parts the shop lends them. */
export function holdingPage(chapter: ChapterDef, store: SaveStore, done: () => void): HTMLElement {
  return el(
    'article',
    { className: 'page' },
    el('p', { className: 'kicker', textContent: 'Before you begin' }),
    el('h1', { textContent: 'What you are holding' }),
    el('p', { textContent: 'You are the apprentice in the Switchyard, a repair shop. Relay, its guide, began in 1937 as one switch and has gained a part in every era. These come up again today.' }),
    el(
      'ul',
      { className: 'held' },
      ...(chapter.holding ?? []).map((h) =>
        el(
          'li',
          {},
          el('strong', { textContent: h.name }),
          ` ${h.from}, ${store.data.parts[h.part] === 'own' ? 'built by you' : 'ready-made'}. `,
          h.does,
        ),
      ),
    ),
    el('p', { className: 'small', textContent: 'Build a part in its own chapter, at any time, and yours takes its place.' }),
    el('div', { className: 'tools' }, button('Start', done, 'main')),
  );
}

export function sayPage(chapter: ChapterDef, done: () => void, label: string): HTMLElement {
  const { ask, model, points } = chapter.sayIt;
  const answer = el('div', { attrs: { 'aria-live': 'polite' } });
  const reveal = button(
    "I've said it. Compare",
    () => {
      audio.play('page');
      reveal.remove();
      answer.append(
        el('h2', { textContent: 'One good answer' }),
        el('blockquote', { textContent: model }),
        el('h2', { textContent: 'Did yours include these?' }),
        ...points.map((p) => el('label', { className: 'toggle' }, el('input', { type: 'checkbox' }), p)),
        el('p', { className: 'small', textContent: 'Nothing is graded or saved. Missing one? Say it again with it in.' }),
      );
      finish.textContent = label;
      finish.className = 'main';
    },
    'main',
  );
  const finish = button('Skip', done);
  return el(
    'article',
    { className: 'page' },
    el('p', { className: 'kicker', textContent: 'Say it' }),
    el('h1', { textContent: ask }),
    el('p', { textContent: 'Say your answer out loud, in two sentences. Then compare.' }),
    answer,
    el('div', { className: 'tools' }, reveal, finish),
  );
}

/** Saves live in one browser, so each chapter ends with an easy way to keep a copy. */
export function backupBox(store: SaveStore, chapter: string): HTMLElement {
  const status = el('p', { className: 'small', attrs: { role: 'status' } });
  return el(
    'section',
    { className: 'box' },
    el('h2', { textContent: 'Keep a backup?' }),
    el('p', {
      textContent:
        "Your game is saved in this browser only. Clearing the browser's data would erase it. A backup file is safe from that.",
    }),
    button('Download backup', () => {
      const name = backupName(store.slot, chapter);
      download(name, store.exportText());
      status.textContent = `Saved as ${name}. Use Import on the title screen to bring it back.`;
    }),
    status,
  );
}

export function endPage(chapter: ChapterDef, store: SaveStore, exits: Exits): HTMLElement {
  const interlude = !/^\d/.test(chapter.id);
  return el(
    'article',
    { className: 'page' },
    el('p', { className: 'kicker', textContent: chapter.closing ? 'The story is complete' : `${interlude ? 'Interlude' : `Chapter ${chapter.id}`} complete` }),
    ...(chapter.closing
      ? [el('h1', { textContent: chapter.closing.title }), el('p', { textContent: chapter.closing.text })]
      : [el('h1', { textContent: 'You carry forward' })]),
    !chapter.closing && el(
      'ul',
      { className: 'parts' },
      ...Object.entries(chapter.parts)
        .filter(([id]) => store.data.parts[id])
        .map(([id, name]) =>
          el('li', {}, el('strong', { textContent: name }), store.data.parts[id] === 'own' ? ' built by you' : ' ready-made'),
        ),
    ),
    backupBox(store, chapter.id),
    el('p', { textContent: exits.next ? 'The recap questions are optional. You can also find them in the menu.' : 'Chapter 9 has recap questions too, if you want them.' }),
    el(
      'div',
      { className: 'tools' },
      ...(exits.next ? [button(exits.next.label, exits.next.run, 'main')] : []),
      button('Recap questions', exits.recap),
      button('Back to menu', exits.menu, exits.next ? '' : 'main'),
    ),
  );
}

export function recapPage(chapter: ChapterDef, store: SaveStore, done: () => void): HTMLElement {
  const page = el('article', { className: 'page' });
  let index = 0;
  let right = 0;

  const ask = () => {
    const question = chapter.recap[index];
    if (!question) {
      page.replaceChildren(
        el('p', { className: 'kicker', textContent: 'Recap finished' }),
        el('h1', { textContent: `${right} of ${chapter.recap.length} on the first try` }),
        el('p', { textContent: 'You can come back to these from the chapter menu at any time.' }),
        el('div', { className: 'tools' }, button('Back to menu', done, 'main')),
      );
      page.querySelector('button')!.focus();
      return;
    }
    let tried = false;
    const next = button(index + 1 < chapter.recap.length ? 'Next question' : 'Finish', () => (index++, ask()), 'main');
    next.hidden = true;
    const options = question.options.map((option) => {
      const why = el('p', { className: 'why' });
      const b = button(option.text, () => {
        b.setAttribute('aria-pressed', 'true');
        b.classList.add(option.right ? 'right' : 'wrong');
        why.textContent = `${option.right ? '✓ Yes.' : '✗ Not quite.'} ${option.why}`;
        audio.play(option.right ? 'win' : 'fail');
        if (!tried) {
          tried = true;
          if (option.right) right++;
          store.update((d) => {
            const recap = (d.recaps[chapter.id] ??= { answers: {} });
            recap.answers[question.id] = option.right === true;
          });
        }
        if (option.right) {
          next.hidden = false;
          next.focus();
        }
      });
      return el('li', {}, b, why);
    });
    page.replaceChildren(
      el('p', { className: 'kicker', textContent: `Recap ${index + 1} of ${chapter.recap.length}: ${question.style}` }),
      el('h1', { textContent: question.ask }),
      el('ul', { className: 'options', attrs: { 'aria-live': 'polite' } }, ...options),
      el('div', { className: 'tools' }, next, button('Leave', done)),
    );
  };
  ask();
  return page;
}
