import type { Theme } from '../board/parts';
import { button, el } from '../engine/dom';

/** Sets the era's four tones for every button and box on the page. */
export function useTheme(theme: Theme): void {
  for (const [name, color] of Object.entries(theme)) document.documentElement.style.setProperty(`--${name}`, color);
}

/** The colours outside any chapter. */
export const NIGHT: Theme = { dark: '#0d0a1f', mid: '#2f2360', metal: '#ffd27a', light: '#f4efff' };

export interface TopButton {
  label: string;
  run(): void;
}

export const topBar = (where: string, buttons: readonly TopButton[]): HTMLElement =>
  el(
    'header',
    { className: 'top' },
    el('p', { textContent: where }),
    el('nav', { attrs: { 'aria-label': 'Game' } }, ...buttons.map((b) => button(b.label, b.run, 'quiet'))),
  );

/** Replaces everything on screen and moves keyboard focus into the new page, unless something there took it. */
export function show(root: HTMLElement, className: string, ...children: (Node | false)[]): void {
  root.className = className;
  root.replaceChildren(...children.filter((c) => c !== false));
  window.scrollTo(0, 0);
  if (root.contains(document.activeElement)) return;
  const start = root.querySelector<HTMLElement>('.panel') ? root.querySelector<HTMLElement>('.stage') : root.querySelector<HTMLElement>('h1');
  if (!start) return;
  start.tabIndex = -1;
  start.focus({ preventScroll: true });
}
