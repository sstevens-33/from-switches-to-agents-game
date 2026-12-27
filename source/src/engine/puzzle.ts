import type { SaveStore } from '../save/store';
import { audio } from './audio';
import { button, el, openDialog } from './dom';
import { Nudge } from './nudge';
import { Strip } from './strip';
import type { Activity, ChapterDef, Line, PuzzleDef, StepDef } from './types';

export interface PuzzleOptions {
  chapter: ChapterDef;
  puzzle: PuzzleDef;
  store: SaveStore;
  /** Which step to open first. */
  step?: string;
  /** Called as soon as a step is finished, with the step that follows, if any. */
  onStepDone?(next: StepDef | undefined): void;
  onDone(): void;
  /** Label for the last button. */
  doneLabel?: string;
}

/** Letters pressed inside a list or a text box belong to it. */
const typing = (e: KeyboardEvent) =>
  e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || (e.target as Element).closest?.('select, input, textarea');

/** 'Step 2 of 3' with the same marks the chapter menu uses. */
const stepLine = (index: number, count: number) =>
  el(
    'p',
    { className: 'step' },
    `Step ${index + 1} of ${count} `,
    el('span', {
      textContent: Array.from({ length: count }, (_, i) => (i < index ? '✓' : i === index ? '▶' : '○')).join(' '),
      attrs: { 'aria-hidden': 'true' },
    }),
  );

/** Runs the steps of one puzzle: goal, board, tests, hints, and a way past when stuck. */
export function puzzleView(options: PuzzleOptions): { main: HTMLElement; strip: HTMLElement; panel: HTMLElement } {
  const { chapter, puzzle, store } = options;
  const strip = new Strip(chapter.cast, () => store.data.settings.instantText);
  const stage = el('div', { className: 'stage', tabIndex: -1, attrs: { role: 'group' } });
  const panel = el('aside', { className: 'panel', attrs: { 'aria-label': 'Puzzle' } });
  /** What the step says about itself. It must stay within reach after anyone else speaks. */
  let tip: Line = { who: chapter.mentor, text: '' };
  const showTip = () => strip.show(tip);
  const mentor = (text: string) =>
    strip.show({ who: chapter.mentor, text }, [{ label: 'Show the tip again', run: showTip }]);

  const number = chapter.puzzles.indexOf(puzzle) + 1;
  const place = number ? `Puzzle ${number} of ${chapter.puzzles.length}` : 'Optional challenge';

  let index = Math.max(0, puzzle.steps.findIndex((s) => s.id === options.step));
  let keys: Record<string, () => void> = {};
  let every = 0;

  const record = (id: string) => store.data.puzzles[id] ?? { solved: false, skipped: false, hints: 0 };

  function open(): void {
    const step = puzzle.steps[index]!;
    const before = record(step.id);
    let finished = false;
    let working = false;
    let hintsShown = before.solved ? 0 : before.hints;

    const activity: Activity = step.create({
      store,
      theme: chapter.theme,
      // Solving it again starts from an empty board. The first answer stays safe in the save.
      saved: before.solved ? undefined : store.data.creations[step.id],
      say: mentor,
      changed: () => {
        nudge.update(activity.score());
        refresh();
        // While Relay is finishing it, the wires on the board are not the player's work.
        if (working || finished || record(step.id).solved) return;
        const kept = activity.save?.();
        if (kept !== undefined) store.update((d) => (d.creations[step.id] = kept));
      },
    });
    tip = step.line ?? { who: chapter.mentor, text: step.goal };
    const nudge = new Nudge(activity.score());

    const test = button(step.testLabel ?? 'Test it', () => void runTest(), 'main');
    const undo = button('Undo', () => activity.undo?.());
    const clear = button('Clear', () => activity.clear());
    const hint = button('', () => showHint());
    const finish = button('Finish it for me', () => void finishIt());
    const what = button("What's this?", () => explainBench());
    const hints = el('ol', { className: 'hints', attrs: { 'aria-live': 'polite' } });

    function refresh(): void {
      for (const b of [test, undo, clear, hint, finish]) b.disabled = working;
      hint.textContent = hintsShown < 3 ? `Hint ${hintsShown + 1} of 3` : 'No more hints';
      hint.disabled ||= hintsShown >= 3;
      finish.hidden = hintsShown < 3;
      hint.hidden = hintsShown >= 3 || finished;
      if (finished) finish.hidden = true;
      test.disabled ||= finished;
    }

    /** Names everything on the bench. This is not a hint and is never counted as one. */
    function explainBench(): void {
      void openDialog('On the bench', (close) => [
        el('p', { textContent: tip.text }),
        el(
          'ul',
          { className: 'bench' },
          ...(activity.bench ?? []).map((b) =>
            el('li', {}, b.picture, el('div', {}, el('strong', { textContent: b.name }), el('p', { textContent: b.about }))),
          ),
        ),
        button('Close', close, 'main'),
      ], 'wide');
    }

    /** Lets the player watch a new part work before it matters. */
    function meet(): void {
      activity.spotlight?.(step.meet?.parts ?? []);
      const demo = step.meet?.demo;
      if (!demo) return showTip();
      working = true;
      refresh();
      strip.show(demo.ask, [
        {
          label: demo.label,
          main: true,
          run: () => {
            activity.demo?.(true);
            strip.show(demo.shows, [
              {
                label: 'My turn',
                main: true,
                run: () => {
                  activity.demo?.(false);
                  activity.spotlight?.([]);
                  working = false;
                  refresh();
                  showTip();
                },
              },
            ]);
          },
        },
      ]);
    }

    function showHint(): void {
      if (hintsShown >= 3 || finished || working) return;
      hints.append(el('li', { textContent: step.hints[hintsShown]! }));
      hintsShown++;
      audio.play('page');
      nudge.rest();
      if (!record(step.id).solved) {
        store.update((d) => {
          const now = record(step.id);
          d.puzzles[step.id] = { ...now, hints: Math.max(now.hints, hintsShown) };
        });
      }
      refresh();
      hints.lastElementChild?.scrollIntoView({ block: 'nearest' });
    }

    async function runTest(): Promise<void> {
      if (working || finished) return;
      working = true;
      activity.spotlight?.([]);
      refresh();
      const outcome = await activity.test();
      working = false;
      nudge.update(activity.score());
      if (!panel.isConnected) return;
      if (outcome.solved) complete(false);
      else {
        mentor(outcome.message);
        activity.save && !record(step.id).solved && store.update((d) => (d.creations[step.id] = activity.save!()));
      }
      refresh();
    }

    async function finishIt(): Promise<void> {
      if (working || finished) return;
      working = true;
      refresh();
      strip.show({ who: 'relay', text: 'Watch closely. I will go slowly.' });
      await activity.solve();
      if (!panel.isConnected) return;
      await activity.test();
      working = false;
      if (panel.isConnected) complete(true);
    }

    function complete(skipped: boolean): void {
      finished = true;
      const next = puzzle.steps[index + 1];
      store.update((d) => {
        const now = record(step.id);
        d.puzzles[step.id] = {
          solved: now.solved || !skipped,
          skipped: !now.solved && skipped,
          hints: now.hints,
        };
        if (!skipped) {
          const kept = activity.save?.();
          if (kept !== undefined) d.creations[step.id] = kept;
        }
        for (const part of step.parts ?? []) {
          if (!skipped) d.parts[part] = 'own';
          else d.parts[part] ??= 'ready-made';
        }
      });
      options.onStepDone?.(next);
      audio.play(next ? 'win' : 'fanfare');
      panel.classList.add('solved');
      strip.show(
        { who: chapter.mentor, text: step.done.text },
        [
          {
            label: next ? 'Next step' : (options.doneLabel ?? 'Continue'),
            main: true,
            run: () => {
              if (strip.finish()) return;
              audio.play('page');
              if (!next) return options.onDone();
              index++;
              open();
            },
          },
        ],
        step.done.title,
      );
      refresh();
    }

    keys = { t: () => void runTest(), h: showHint, z: () => !working && !finished && activity.undo?.(), w: explainBench };

    for (let i = 0; i < hintsShown; i++) hints.append(el('li', { textContent: step.hints[i]! }));
    panel.classList.remove('solved');
    const parts = [
      el('p', { className: 'kicker', textContent: `${place}: ${puzzle.title}` }),
      el('h1', { textContent: step.title }),
      ...(puzzle.steps.length > 1 ? [stepLine(index, puzzle.steps.length)] : []),
      el('p', { className: 'goal', textContent: step.goal }),
      ...(activity.panel ? [activity.panel] : []),
      // Stays in sight when the panel is long enough to scroll.
      el(
        'div',
        { className: 'controls' },
        el('div', { className: 'tools' }, test, activity.undo && undo, clear),
        el('div', { className: 'tools' }, hint, finish, activity.bench && what),
      ),
      hints,
      (activity.keys || activity.undo) &&
        el('p', {
          className: 'keys',
          textContent: activity.keys ?? 'Click a wire to cut it. Keys: arrows and Enter to wire, Delete to cut, T test, H hint, W what is this, Z undo.',
        }),
    ];
    panel.replaceChildren(...parts.filter((p) => p instanceof HTMLElement));
    stage.replaceChildren(activity.el);
    // The next Tab goes to the first thing on the board, and a screen reader hears the new goal.
    stage.setAttribute('aria-label', `${step.title}. ${step.goal}`);
    if (stage.isConnected) stage.focus({ preventScroll: true });
    refresh();
    if (before.solved) showTip();
    else meet();

    window.clearInterval(every);
    let last = Date.now();
    every = window.setInterval(() => {
      if (!panel.isConnected) return window.clearInterval(every);
      const now = Date.now();
      // A sleeping laptop or a hidden tab is not a stuck player.
      const passed = Math.min(2000, now - last);
      last = now;
      if (finished || working || document.hidden || document.querySelector('dialog[open]')) return;
      if (!store.data.settings.hintOffers || hintsShown >= 3) return;
      if (nudge.tick(passed)) offer();
    }, 1000);

    function offer(): void {
      strip.show({ who: 'relay', text: 'Stuck? I can point at something.' }, [
        { label: 'Show a hint', run: () => (showHint(), showTip()) },
        { label: 'Not now', run: () => (nudge.rest(), showTip()) },
        {
          label: "Don't offer again",
          run: () => {
            store.update((d) => (d.settings.hintOffers = false));
            mentor('Relay will wait to be asked. You can change this in Settings.');
          },
        },
      ]);
    }
  }

  const onKey = (e: KeyboardEvent) => {
    if (!panel.isConnected) return document.removeEventListener('keydown', onKey);
    if (typing(e)) return;
    keys[e.key.toLowerCase()]?.();
  };
  document.addEventListener('keydown', onKey);

  open();
  return { main: stage, strip: strip.el, panel };
}
