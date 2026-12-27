import { el, reducedMotion } from './dom';
import { HEIGHT, WIDTH, type Ctx } from './pixel';

/**
 * Sets the size of one art pixel for the whole page, so that the stage fits the window and each
 * art pixel covers a whole number of screen pixels where possible.
 */
export function fitStage(root: HTMLElement): void {
  const fit = () => {
    const wide = window.innerWidth >= 1000;
    const ratio = window.devicePixelRatio || 1;
    const across = window.innerWidth - (wide ? 320 : 24);
    const down = window.innerHeight - (wide ? 210 : 250);
    // A small window scrolls. The picture leaves room for the words and buttons, but stays large enough to read.
    const ideal = Math.max(1, Math.min(across / WIDTH, wide ? down / HEIGHT : Math.max(2.2, down / HEIGHT)));
    const whole = Math.floor(ideal * ratio) / ratio;
    // On a coarse screen a whole step can waste a third of the space. Prefer size there.
    root.style.setProperty('--px', `${whole / ideal > 0.85 ? whole : ideal}px`);
  };
  fit();
  window.addEventListener('resize', fit);
}

/** A canvas that redraws itself until it leaves the page. */
export function scene(draw: (ctx: Ctx, time: number) => void, label: string): HTMLCanvasElement {
  const canvas = el('canvas', {
    width: WIDTH,
    height: HEIGHT,
    className: 'scene',
    attrs: { role: 'img', 'aria-label': label },
  });
  const ctx = canvas.getContext('2d')!;
  let seen = false;
  const frame = (time: number) => {
    if (!canvas.isConnected && seen) return;
    seen ||= canvas.isConnected;
    draw(ctx, reducedMotion() ? 0 : time);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return canvas;
}
