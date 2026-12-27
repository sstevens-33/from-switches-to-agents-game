import type { Theme } from '../board/parts';
import type { SaveStore } from '../save/store';
import type { Ctx } from './pixel';

export interface Line {
  /** A key of the chapter's cast. */
  who: string;
  /** At most 25 words. */
  text: string;
}

export interface Outcome {
  solved: boolean;
  /** Shown under the board. On a failure it says what the machine did, not just that it was wrong. */
  message: string;
}

/** One kind of thing on the bench. */
export interface BenchItem {
  name: string;
  about: string;
  picture: HTMLCanvasElement;
}

/**
 * One thing to do on screen. Circuits are one kind; later chapters add their own (a CPU, a
 * network, a rule board) by returning something else that fits this shape.
 */
export interface Activity {
  /** Fills the stage, 16:9. */
  el: HTMLElement;
  /** Shown beside the stage, under the goal. */
  panel?: HTMLElement;
  /** Runs the machine where the player can watch. */
  test(): Promise<Outcome>;
  /** How close the player is, from 0 to 1. A rise counts as progress and holds back hint offers. */
  score(): number;
  /** Builds a working answer in front of the player. */
  solve(): Promise<void>;
  clear(): void;
  undo?(): void;
  /** Frames these parts and shows their names, until the player starts. */
  spotlight?(parts: readonly string[]): void;
  /** Shows a new part working by itself, or puts things back. */
  demo?(on: boolean): void;
  /** Everything on the bench, for the "What's this?" list. */
  bench?: readonly BenchItem[];
  /** Tells the player which keys work, if this is not a circuit board. */
  keys?: string;
  /** What to keep in the save. Undefined keeps nothing. */
  save?(): unknown;
}

export interface ActivityContext {
  store: SaveStore;
  theme: Theme;
  /** What save() returned earlier, or undefined. Never trust its shape. */
  saved: unknown;
  /** Call after every change the player makes. */
  changed(): void;
  /** Speaks in the dialogue strip. */
  say(message: string): void;
}

export interface StepDef {
  /** Unique across the game and permanent, because saves use it: '1.and'. */
  id: string;
  /** What to do, in at most five words: 'Light the lamp'. Must not give away an idea that is named at the end. */
  title: string;
  /** At most 30 words. */
  goal: string;
  /** Said when the step opens. The player can always read it again. */
  line?: Line;
  /** Parts seen for the first time. They are framed and named on the board, so the line can talk about them. */
  meet?: {
    parts: readonly string[];
    /** For a part whose job can't be seen until it runs. The player starts it, then the step begins. */
    demo?: { ask: Line; label: string; shows: Line };
  };
  /** Where to look, then the idea, then the next move. */
  hints: readonly [string, string, string];
  /** What the player just found, and its name. */
  done: { title: string; text: string };
  /** Parts this step earns, by id. */
  parts?: readonly string[];
  /** Label for the main button. Default: Test it. */
  testLabel?: string;
  create(context: ActivityContext): Activity;
}

export interface PuzzleDef {
  id: string;
  title: string;
  steps: readonly StepDef[];
}

export interface SceneState {
  /** Id of the current beat. */
  beat: string;
  /** Milliseconds since the beat began, or since the player acted. */
  since: number;
  /** True while the scene waits for the player to act. */
  waiting: boolean;
  /** Index of the line on screen, and who is saying it. */
  line: number;
  speaker: string | null;
  /** True while letters are still appearing. */
  talking: boolean;
}

export type Beat =
  | { id: string; kind: 'title' }
  /** Shows what the player carries, if some of it is ready-made because an earlier chapter was not played. */
  | { id: string; kind: 'holding' }
  /** At most 4 lines, and never two scenes in a row. */
  | {
      id: string;
      kind: 'scene';
      /** Something the player does first, such as fitting a part. The animation starts when they press it. */
      act?: { line: Line; label: string };
      lines: readonly Line[];
    }
  | { id: string; kind: 'puzzle'; puzzle: string }
  | { id: string; kind: 'codex' }
  | { id: string; kind: 'say' }
  /** The end of the whole story, after the last chapter's own pages. */
  | { id: string; kind: 'outro' }
  | { id: string; kind: 'end' };

/** An earlier part this chapter leans on. */
export interface Held {
  /** Its id in the save. */
  part: string;
  name: string;
  /** Where it is built, such as 'Chapter 1'. */
  from: string;
  /** What it does here, in one short line. */
  does: string;
}

export interface Question {
  id: string;
  style: 'Explain' | 'Choose' | 'Challenge';
  ask: string;
  options: readonly { text: string; right?: boolean; why: string }[];
}

export interface CodexCard {
  real: readonly string[];
  simplified: readonly string[];
  today: readonly string[];
}

export interface Actor {
  name: string;
  /** Draws a 40 by 40 portrait. */
  portrait(ctx: Ctx, time: number, talking: boolean): void;
}

export interface ChapterDef {
  /** '1' to '9', 'interlude' or 'interlude2'. Permanent. */
  id: string;
  title: string;
  year: string;
  /** One line for the chapter menu. */
  idea: string;
  theme: Theme;
  cast: Record<string, Actor>;
  /** Who comments on the player's work. Relay always offers the hints. */
  mentor: string;
  scene(ctx: Ctx, time: number, state: SceneState): void;
  /** For the 'holding' beat. */
  holding?: readonly Held[];
  beats: readonly Beat[];
  puzzles: readonly PuzzleDef[];
  challenges: readonly PuzzleDef[];
  recap: readonly Question[];
  codex: CodexCard;
  sayIt: { ask: string; model: string; points: readonly string[] };
  /** Parts to carry forward, in order, with plain names. */
  parts: Record<string, string>;
  /** Only the last chapter has one: the words on the page after "The End". */
  closing?: { title: string; text: string };
}
