import type { SaveStore } from '../save/store';
import { audio } from './audio';
import { button, el, openDialog } from './dom';

export function openSettings(store: SaveStore): void {
  const toggle = (label: string, key: 'sound' | 'hintOffers' | 'instantText' | 'partTips') => {
    const box = el('input', { type: 'checkbox', checked: store.data.settings[key] });
    box.onchange = () => {
      store.update((d) => (d.settings[key] = box.checked));
      audio.enabled = store.data.settings.sound;
      audio.play('pick');
    };
    return el('label', { className: 'toggle' }, box, label);
  };
  void openDialog('Settings', (close) => [
    toggle('Sound effects', 'sound'),
    toggle('Relay may offer a hint when I am stuck', 'hintOffers'),
    toggle('Show pop-up descriptions when I point at parts', 'partTips'),
    toggle('Show dialogue at once', 'instantText'),
    button('Close', close, 'main'),
  ]);
}
