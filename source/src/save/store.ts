import { parseSave, type ParseResult } from './parse';
import { newSave, type SaveData } from './schema';

export const SLOTS = [1, 2, 3] as const;
export type Slot = (typeof SLOTS)[number];

/** Version 1 of the game kept a single save here. It moves into slot 1. */
export const LEGACY_KEY = 'sand-to-agents:save';
export const LEGACY_COPY_KEY = 'sand-to-agents:save:moved';
export const slotKey = (slot: Slot) => `sand-to-agents:slot:${slot}`;
export const backupKey = (slot: Slot) => `sand-to-agents:backup:${slot}`;

export type KeyValue = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export type SlotState =
  | { status: 'empty' }
  | { status: 'ok'; save: SaveData }
  | { status: 'corrupt' | 'newer-version' };

/** One open slot. Every change goes through update() and is written at once. */
export class SaveStore {
  constructor(
    readonly slot: Slot,
    readonly data: SaveData,
    /** Returns false if another tab has saved this slot since. */
    private write: (data: SaveData) => boolean | void,
  ) {}

  /** Called once, when another tab has gone on with the same game. Nothing is written after that. */
  onConflict?: () => void;
  private stopped = false;

  /** Another tab holds the newer game now. */
  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    this.onConflict?.();
  }

  update(change: (data: SaveData) => void, now: Date = new Date()): void {
    change(this.data);
    this.data.updatedAt = now.toISOString();
    if (this.stopped) return;
    if (this.write(this.data) === false) this.stop();
  }

  exportText(): string {
    return JSON.stringify(this.data, null, 2);
  }
}

export class SaveSlots {
  /** False when the browser refuses to keep anything. The game still runs. */
  available: boolean;
  private memory = new Map<string, string>();

  constructor(private storage: KeyValue | null) {
    this.available = storage !== null;
    this.moveLegacySave();
  }

  private get(key: string): string | null {
    // What could not be stored is newer than what is in storage.
    const kept = this.memory.get(key);
    if (kept !== undefined) return kept;
    try {
      return this.storage?.getItem(key) ?? null;
    } catch {
      this.available = false;
      return null;
    }
  }

  private set(key: string, text: string): boolean {
    try {
      if (!this.storage) throw new Error('no storage');
      this.storage.setItem(key, text);
      this.memory.delete(key);
      this.available = true;
      return true;
    } catch {
      this.available = false;
      this.memory.set(key, text);
      return false;
    }
  }

  private remove(key: string): void {
    this.memory.delete(key);
    try {
      this.storage?.removeItem(key);
    } catch {
      this.available = false;
    }
  }

  /** The old key is removed only once both copies are safely stored. */
  private moveLegacySave(): void {
    const old = this.get(LEGACY_KEY);
    if (old === null || this.get(slotKey(1)) !== null) return;
    if (this.set(slotKey(1), old) && this.set(LEGACY_COPY_KEY, old)) this.remove(LEGACY_KEY);
  }

  read(slot: Slot): SlotState {
    const text = this.get(slotKey(slot));
    if (text === null) return { status: 'empty' };
    const result = parseSave(text);
    if (!result.ok) {
      // Keep the unreadable save somewhere before anything overwrites it.
      if (this.get(backupKey(slot)) !== text) this.set(backupKey(slot), text);
      return { status: result.reason === 'newer-version' ? 'newer-version' : 'corrupt' };
    }
    return result.save.started ? { status: 'ok', save: result.save } : { status: 'empty' };
  }

  /** Opens a readable slot, or starts a new game in it. */
  open(slot: Slot, now: Date = new Date()): SaveStore {
    const state = this.read(slot);
    let last = this.get(slotKey(slot));
    const store = new SaveStore(slot, state.status === 'ok' ? state.save : newSave(now), (data) => {
      const there = this.get(slotKey(slot));
      // Somebody else wrote here: another tab. Its progress must not be lost.
      if (there !== null && there !== last) return false;
      last = JSON.stringify(data);
      this.set(slotKey(slot), last);
      return true;
    });
    if (state.status !== 'ok') store.update((d) => (d.started = true), now);
    return store;
  }

  /** Fills a slot only if the text is a readable save. */
  importInto(slot: Slot, text: string): ParseResult {
    const result = parseSave(text);
    if (result.ok) this.set(slotKey(slot), JSON.stringify({ ...result.save, started: true }));
    return result;
  }

  /** Says what is wrong with a file before the player is asked where to put it. */
  check(text: string): 'not-a-save' | 'newer-version' | null {
    const result = parseSave(text);
    return result.ok ? null : result.reason;
  }

  /** The slot exactly as stored, even if it can't be read. */
  text(slot: Slot): string {
    return this.get(slotKey(slot)) ?? '';
  }

  erase(slot: Slot): void {
    this.remove(slotKey(slot));
  }
}

export function browserStorage(): KeyValue | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Such as "switches-to-agents_slot1_chapter1_2026-12-24.json", in the player's own time zone. */
export function backupName(slot: Slot, chapter: string, now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return `switches-to-agents_slot${slot}_${/^\d/.test(chapter) ? 'chapter' : ''}${chapter}_${day}.json`;
}
