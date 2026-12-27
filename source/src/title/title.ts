import { audio } from '../engine/audio';
import { button, download, el, openDialog } from '../engine/dom';
import { scene } from '../engine/stage';
import { SLOTS, backupName, type SaveSlots, type Slot, type SlotState } from '../save/store';
import type { ChapterEntry } from '../screens/menu';
import { NIGHT, show, useTheme } from '../screens/shell';
import { drawScene } from './scene';

const PROBLEM = {
  corrupt: 'Could not be read. A copy was kept.',
  'newer-version': 'From a newer version of the game. A copy was kept.',
} as const;

const day = (stamp: string) =>
  new Date(stamp).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

export function showTitle(
  root: HTMLElement,
  slots: SaveSlots,
  entries: readonly ChapterEntry[],
  open: (slot: Slot, fresh: boolean) => void,
): void {
  useTheme(NIGHT);
  const message = el('p', { className: 'message', attrs: { role: 'status' } });
  const say = (text: string) => (message.textContent = text);

  const describe = (state: SlotState): [string, string] => {
    if (state.status === 'empty') return ['Empty', 'Start a new game'];
    if (state.status !== 'ok') return ['Damaged save', PROBLEM[state.status]];
    const { save } = state;
    const entry = entries.find((e) => e.id === save.chapter);
    const name = /^\d/.test(save.chapter) ? `Chapter ${save.chapter}` : 'Interlude';
    return [entry ? `${name}: ${entry.title}` : name, `Last played ${day(save.updatedAt)}`];
  };

  const confirm = (title: string, text: string, yes: string, run: () => void) =>
    openDialog(title, (close) => [
      el('p', { textContent: text }),
      el('div', { className: 'tools' }, button('Cancel', close, 'main'), button(yes, () => (close(), run()))),
    ]);

  const chooseSlot = (text: string) =>
    openDialog('Which slot should this fill?', (close) => [
      ...SLOTS.map((slot) => {
        const state = slots.read(slot);
        const [name] = describe(state);
        return button(`Slot ${slot}: ${name}`, () => {
          close();
          const fill = () => {
            const ok = slots.importInto(slot, text).ok;
            render();
            say(ok ? `Save imported into slot ${slot}.` : 'That file is not a save for this game.');
          };
          if (state.status === 'empty') fill();
          else void confirm(`Replace slot ${slot}?`, `${name} will be replaced by the file.`, 'Replace it', fill);
        });
      }),
      button('Cancel', close, 'main'),
    ], 'stack');

  const picker = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
  picker.onchange = async () => {
    const file = picker.files?.[0];
    picker.value = '';
    if (!file) return;
    const text = await file.text();
    const problem = slots.check(text);
    if (problem === 'newer-version') say('That save is from a newer version of the game.');
    else if (problem) say('That file is not a save for this game.');
    else void chooseSlot(text);
  };

  const list = el('ul', { className: 'slots' });
  const render = () => {
    list.replaceChildren(
      ...SLOTS.map((slot) => {
        const state = slots.read(slot);
        const [name, note] = describe(state);
        const start = () => {
          audio.play('fanfare');
          open(slot, state.status !== 'ok');
        };
        const card = el(
          'button',
          {
            type: 'button',
            className: 'slot',
            onclick: () =>
              state.status === 'ok' || state.status === 'empty'
                ? start()
                : void confirm('Start a new game here?', 'The damaged save stays in a backup copy.', 'Start new', start),
          },
          el('strong', { textContent: `Slot ${slot}` }),
          el('span', { textContent: name }),
          el('span', { className: 'note', textContent: note }),
        );
        const tools =
          state.status === 'empty'
            ? []
            : [
                button(
                  'Export',
                  () => {
                    const chapter = state.status === 'ok' ? state.save.chapter : 'damaged';
                    download(backupName(slot, chapter), slots.text(slot));
                    say(`Slot ${slot} downloaded.`);
                  },
                  'quiet',
                ),
                button(
                  'Erase',
                  () =>
                    void confirm(`Erase slot ${slot}?`, `${name} will be gone. Export it first to keep a copy.`, 'Erase it', () => {
                      slots.erase(slot);
                      render();
                      say(`Slot ${slot} erased.`);
                    }),
                  'quiet',
                ),
              ];
        return el('li', {}, card, el('div', { className: 'tools' }, ...tools));
      }),
    );
  };
  render();
  // Only the published copy needs these. A downloaded file is already where it will stay.
  const online = window.location.protocol !== 'file:';
  if (!slots.available) say('This browser will not keep your progress. Export your save before you close the page.');

  show(
    root,
    'title',
    el('h1', { className: 'sr-only', textContent: 'From Switches to Agents' }),
    el('div', { className: 'stage' }, scene(drawScene, 'A desert at night. A switch is wired to a chip with a blinking lamp.')),
    list,
    el('div', { className: 'tools' }, button('Import a save file', () => picker.click(), 'quiet'), picker, online && el('a', { href: './', download: 'from-switches-to-agents.html', textContent: 'Download to play offline' })),
    el('p', { className: 'small upright', textContent: 'On a phone? Turn it sideways, or play on a computer.' }),
    online && el('p', { className: 'small', textContent: 'Your game saves in this browser. Opened this from an app like X? Switch to your normal browser first, so you can find your save again.' }),
    message,
  );
}
