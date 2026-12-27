import { audio } from './audio';
import { button, el, reducedMotion } from './dom';
import type { Actor, Line } from './types';

export interface StripAction {
  label: string;
  run(): void;
  main?: boolean;
}

/** The dialogue box under the stage: portrait, name, words, and at most a few buttons. */
export class Strip {
  readonly el: HTMLElement;
  /** True while letters are still appearing. */
  talking = false;
  speaker: string | null = null;

  private readonly face = el('canvas', { width: 40, height: 40, attrs: { 'aria-hidden': 'true' } });
  private readonly name = el('p', { className: 'who' });
  // Sighted players see the words arrive; screen readers get the whole line at once.
  private readonly shown = el('p', { className: 'words', attrs: { 'aria-hidden': 'true' } });
  private readonly spoken = el('p', { className: 'sr-only', attrs: { role: 'status' } });
  private readonly actions = el('div', { className: 'actions' });
  private letters = 0;
  private words = '';
  private last = 0;
  private actor: Actor | null = null;

  constructor(
    private readonly cast: Record<string, Actor>,
    private readonly instant: () => boolean,
  ) {
    this.el = el(
      'section',
      { className: 'strip', attrs: { 'aria-label': 'Dialogue' } },
      this.face,
      el('div', { className: 'speech' }, this.name, this.shown, this.spoken),
      this.actions,
    );
    this.el.onclick = (e) => {
      if (!(e.target as Element).closest('button')) this.finish();
    };
    requestAnimationFrame(this.frame);
  }

  show(line: Line, actions: readonly StripAction[] = [], heading?: string): void {
    this.actor = this.cast[line.who] ?? null;
    this.speaker = line.who;
    this.name.textContent = heading ?? this.actor?.name ?? '';
    this.el.classList.toggle('found', heading !== undefined);
    this.words = line.text;
    this.spoken.textContent = `${this.name.textContent}: ${line.text}`;
    this.letters = this.instant() || reducedMotion() ? line.text.length : 0;
    this.talking = this.letters < line.text.length;
    this.paint();
    this.actions.replaceChildren(...actions.map((a) => button(a.label, a.run, a.main ? 'main' : '')));
    if (actions.some((a) => a.main)) {
      this.actions.querySelector<HTMLButtonElement>('.main')?.focus({ preventScroll: true });
    }
  }

  /** Shows the rest of the line. Returns false if it was already all there. */
  finish(): boolean {
    if (!this.talking) return false;
    this.letters = this.words.length;
    this.talking = false;
    this.paint();
    return true;
  }

  private paint(): void {
    const n = Math.floor(this.letters);
    // The unread part keeps its space, so words never jump to the next line.
    this.shown.replaceChildren(
      this.words.slice(0, n),
      el('span', { className: 'unread', textContent: this.words.slice(n) }),
    );
  }

  private frame = (time: number): void => {
    if (!this.el.isConnected && this.last > 0) return;
    const step = this.last ? Math.min(100, time - this.last) : 0;
    if (this.el.isConnected) this.last = time;
    if (this.talking) {
      const before = Math.floor(this.letters);
      this.letters += step * 0.045;
      if (this.letters >= this.words.length) this.finish();
      else if (Math.floor(this.letters) !== before) {
        this.paint();
        if (before % 3 === 0) audio.play('blip');
      }
    }
    const ctx = this.face.getContext('2d')!;
    ctx.clearRect(0, 0, 40, 40);
    this.actor?.portrait(ctx, reducedMotion() ? 0 : time, this.talking);
    requestAnimationFrame(this.frame);
  };
}
