import { GAME_ID, SAVE_VERSION, newSave, type SaveData } from './schema';

type Raw = Record<string, unknown>;

/**
 * migrations[n] upgrades a version n save to version n + 1.
 * Never edit or remove a shipped migration: old saves must keep loading.
 */
export type Migrations = Record<number, (old: Raw) => Raw>;
export const MIGRATIONS: Migrations = {
  // Version 1 knew only which chapters were complete, and whether sound was on.
  1: (old) => ({
    ...old,
    chapter: '1',
    chapters: mapObject(old.chapters, (c) => ({ completed: c.completed === true, beat: null })),
    puzzles: {},
    creations: {},
    parts: {},
    recaps: {},
    codex: [],
    settings: { ...(isObject(old.settings) ? old.settings : {}), hintOffers: true, instantText: false },
  }),
};

export type ParseResult =
  | { ok: true; save: SaveData }
  | { ok: false; reason: 'not-a-save' | 'newer-version' };

function isObject(v: unknown): v is Raw {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Rebuilds a keyed record, dropping entries that are not objects. */
function mapObject<T>(value: unknown, make: (entry: Raw) => T): Record<string, T> {
  if (!isObject(value)) return {};
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, entry]) => (isObject(entry) ? [[key, make(entry)]] : [])),
  );
}

export function migrate(raw: Raw, target: number, migrations: Migrations): Raw | null {
  let data = raw;
  let version = data.version as number;
  while (version < target) {
    const step = migrations[version];
    if (!step) return null;
    data = { ...step(data), version: ++version };
  }
  return data;
}

export function parseSave(text: string): ParseResult {
  const bad: ParseResult = { ok: false, reason: 'not-a-save' };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return bad;
  }
  if (!isObject(raw) || raw.game !== GAME_ID) return bad;
  if (!Number.isInteger(raw.version) || (raw.version as number) < 1) return bad;
  if ((raw.version as number) > SAVE_VERSION) return { ok: false, reason: 'newer-version' };

  const data = migrate(raw, SAVE_VERSION, MIGRATIONS);
  if (!data) return bad;

  // Fill in anything missing or mistyped with defaults, keeping what is valid.
  const base = newSave();
  const settings = isObject(data.settings) ? data.settings : {};
  const date = (value: unknown, fallback: string) =>
    typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : fallback;
  return {
    ok: true,
    save: {
      game: GAME_ID,
      version: SAVE_VERSION,
      createdAt: date(data.createdAt, base.createdAt),
      updatedAt: date(data.updatedAt, base.updatedAt),
      started: data.started === true,
      chapter: typeof data.chapter === 'string' ? data.chapter : base.chapter,
      chapters: mapObject(data.chapters, (c) => ({
        completed: c.completed === true,
        beat: typeof c.beat === 'string' ? c.beat : null,
      })),
      puzzles: mapObject(data.puzzles, (p) => ({
        solved: p.solved === true,
        skipped: p.skipped === true,
        hints: Number.isInteger(p.hints) ? Math.min(3, Math.max(0, p.hints as number)) : 0,
      })),
      creations: isObject(data.creations) ? data.creations : {},
      parts: Object.fromEntries(
        Object.entries(isObject(data.parts) ? data.parts : {}).flatMap(([id, source]) =>
          source === 'own' || source === 'ready-made' ? [[id, source]] : [],
        ),
      ),
      recaps: mapObject(data.recaps, (r) => ({
        answers: Object.fromEntries(
          Object.entries(isObject(r.answers) ? r.answers : {}).map(([id, right]) => [id, right === true]),
        ),
      })),
      codex: Array.isArray(data.codex) ? data.codex.filter((c): c is string => typeof c === 'string') : [],
      settings: {
        sound: settings.sound !== false,
        hintOffers: settings.hintOffers !== false,
        partTips: settings.partTips !== false,
        instantText: settings.instantText === true,
      },
    },
  };
}
