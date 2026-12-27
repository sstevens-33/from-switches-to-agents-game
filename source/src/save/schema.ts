export const GAME_ID = 'sand-to-agents';
export const SAVE_VERSION = 2;

/** 'own' if the player built it; 'ready-made' if the game finished or supplied it. */
export type PartSource = 'own' | 'ready-made';

/** Keyed by chapter id: '1' to '9', 'interlude' (1984) or 'interlude2' (2004). */
export interface ChapterProgress {
  completed: boolean;
  /** Id of the beat to resume at, or null at the start and after finishing. */
  beat: string | null;
}

/** One record per puzzle step and per challenge, keyed by its id, such as '1.and'. */
export interface PuzzleProgress {
  solved: boolean;
  /** Finished with "Finish it for me". Cleared if the player later solves it. */
  skipped: boolean;
  /** How many of the three hints were opened. */
  hints: number;
}

export interface RecapProgress {
  /** Right on the first try, by question id. */
  answers: Record<string, boolean>;
}

export interface Settings {
  sound: boolean;
  /** May Relay offer a hint after a quiet spell? */
  hintOffers: boolean;
  /** Show dialogue at once instead of letter by letter. */
  instantText: boolean;
  /** Say what a part is when the player points at it. Added in version 2; missing means on. */
  partTips: boolean;
}

export interface SaveData {
  game: typeof GAME_ID;
  version: typeof SAVE_VERSION;
  createdAt: string;
  updatedAt: string;
  /** True once the player has started this slot. */
  started: boolean;
  /** The chapter played last. */
  chapter: string;
  chapters: Record<string, ChapterProgress>;
  puzzles: Record<string, PuzzleProgress>;
  /** The player's own circuits, programs and rules, keyed by step id. Each step checks its own on load. */
  creations: Record<string, unknown>;
  parts: Record<string, PartSource>;
  recaps: Record<string, RecapProgress>;
  /** Codex cards opened. */
  codex: string[];
  settings: Settings;
}

export function newSave(now: Date = new Date()): SaveData {
  const stamp = now.toISOString();
  return {
    game: GAME_ID,
    version: SAVE_VERSION,
    createdAt: stamp,
    updatedAt: stamp,
    started: false,
    chapter: '1',
    chapters: {},
    puzzles: {},
    creations: {},
    parts: {},
    recaps: {},
    codex: [],
    settings: { sound: true, hintOffers: true, instantText: false, partTips: true },
  };
}
