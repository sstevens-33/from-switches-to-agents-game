import { describe, expect, it } from 'vitest';
import { migrate, parseSave } from './parse';
import {
  LEGACY_COPY_KEY,
  LEGACY_KEY,
  SaveSlots,
  backupKey,
  backupName,
  slotKey,
  type KeyValue,
} from './store';

const memory = (initial: Record<string, string> = {}): KeyValue & { map: Map<string, string> } => {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
};

// Frozen saves, one per version. Never change them: they prove old saves keep loading.
const V1 =
  '{"game":"sand-to-agents","version":1,"createdAt":"2026-12-24T00:00:00.000Z",' +
  '"updatedAt":"2026-12-24T00:00:00.000Z","started":true,' +
  '"chapters":{"1":{"completed":true}},"settings":{"sound":false}}';
const V2 =
  '{"game":"sand-to-agents","version":2,"createdAt":"2026-12-24T00:00:00.000Z",' +
  '"updatedAt":"2026-12-25T00:00:00.000Z","started":true,"chapter":"1",' +
  '"chapters":{"1":{"completed":false,"beat":"gates"},"interlude":{"completed":true,"beat":null}},' +
  '"puzzles":{"1.loop":{"solved":true,"skipped":false,"hints":2}},' +
  '"creations":{"1.loop":{"wires":[["battery.plus","switch.a"]]}},' +
  '"parts":{"switch":"own","relay":"ready-made"},"recaps":{"1":{"answers":{"nand":true}}},' +
  '"codex":["1"],"settings":{"sound":true,"hintOffers":false,"instantText":true}}';

const load = (text: string) => {
  const result = parseSave(text);
  if (!result.ok) throw new Error(result.reason);
  return result.save;
};

describe('parseSave', () => {
  it('loads a version 1 save', () => {
    const save = load(V1);
    expect(save.version).toBe(2);
    expect(save.chapters['1']).toEqual({ completed: true, beat: null });
    expect(save.settings).toEqual({ sound: false, hintOffers: true, instantText: false, partTips: true });
    expect(save.puzzles).toEqual({});
  });

  it('loads a version 2 save, adding only settings that came later', () => {
    const old = JSON.parse(V2);
    expect(load(V2)).toEqual({ ...old, settings: { ...old.settings, partTips: true } });
  });

  it.each(['', 'nope', '[]', 'null', '{"game":"other","version":1}', '{"game":"sand-to-agents","version":0}'])(
    'rejects %s',
    (text) => expect(parseSave(text)).toEqual({ ok: false, reason: 'not-a-save' }),
  );

  it('refuses a save from a newer game', () => {
    expect(parseSave('{"game":"sand-to-agents","version":99}')).toEqual({ ok: false, reason: 'newer-version' });
  });

  it('replaces damaged fields with defaults and keeps the rest', () => {
    const save = load(
      '{"game":"sand-to-agents","version":2,"updatedAt":"soon","chapters":[],"codex":[1,"1"],' +
        '"puzzles":{"a":7,"b":{"solved":true,"hints":50}},"parts":{"x":"stolen","nand":"own"}}',
    );
    expect(save.chapters).toEqual({});
    expect(save.codex).toEqual(['1']);
    expect(save.puzzles).toEqual({ b: { solved: true, skipped: false, hints: 3 } });
    expect(save.parts).toEqual({ nand: 'own' });
    expect(save.settings.sound).toBe(true);
    expect(Date.parse(save.updatedAt)).not.toBeNaN();
  });

  it('runs migrations in order', () => {
    const out = migrate({ version: 1, a: 1 }, 3, {
      1: (s) => ({ ...s, b: (s.a as number) + 1 }),
      2: (s) => ({ ...s, c: (s.b as number) + 1 }),
    });
    expect(out).toEqual({ version: 3, a: 1, b: 2, c: 3 });
  });
});

describe('SaveSlots', () => {
  it('never overwrites what another tab has saved since', () => {
    const kept = new Map<string, string>();
    const storage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) };
    new SaveSlots(storage).open(1).update((d) => (d.chapter = '2'));
    const [first, second] = [new SaveSlots(storage).open(1), new SaveSlots(storage).open(1)];
    let told = 0;
    second.onConflict = () => told++;
    first.update((d) => (d.chapter = '3'));
    first.update((d) => (d.chapter = '4'));
    second.update((d) => d.codex.push('1'));
    second.update((d) => d.codex.push('2'));
    expect(told).toBe(1);
    expect(new SaveSlots(storage).open(1).data).toMatchObject({ chapter: '4', codex: [] });
  });
  it('moves a version 1 save into slot 1 and keeps a copy', () => {
    const storage = memory({ [LEGACY_KEY]: V1 });
    const slots = new SaveSlots(storage);
    const state = slots.read(1);
    expect(state.status === 'ok' && state.save.chapters['1']?.completed).toBe(true);
    expect(storage.map.get(LEGACY_COPY_KEY)).toBe(V1);
    expect(storage.map.has(LEGACY_KEY)).toBe(false);

    slots.erase(1);
    expect(new SaveSlots(storage).read(1).status).toBe('empty');
  });

  it('never lets an old save replace a used slot 1', () => {
    const storage = memory({ [LEGACY_KEY]: V1, [slotKey(1)]: V2 });
    new SaveSlots(storage);
    expect(storage.map.get(slotKey(1))).toBe(V2);
    expect(storage.map.get(LEGACY_KEY)).toBe(V1);
  });

  it('autosaves every change and reloads it', () => {
    const storage = memory();
    new SaveSlots(storage).open(2).update((d) => (d.chapter = '7'));
    expect(new SaveSlots(storage).open(2).data.chapter).toBe('7');
  });

  it('keeps slots independent', () => {
    const slots = new SaveSlots(memory());
    slots.open(1).update((d) => (d.chapter = '9'));
    slots.open(2);
    expect(slots.open(1).data.chapter).toBe('9');
    expect(slots.open(2).data.chapter).toBe('1');
    expect(slots.read(3).status).toBe('empty');
  });

  it('round-trips export and import into another slot', () => {
    const slots = new SaveSlots(memory({ [slotKey(1)]: V2 }));
    expect(slots.importInto(3, slots.open(1).exportText()).ok).toBe(true);
    expect(slots.open(3).data).toEqual(slots.open(1).data);
  });

  it('keeps the slot when an import is bad', () => {
    const slots = new SaveSlots(memory({ [slotKey(1)]: V2 }));
    expect(slots.importInto(1, 'garbage').ok).toBe(false);
    expect(slots.open(1).data.settings.instantText).toBe(true);
  });

  it('backs up a damaged save per slot before it can be overwritten', () => {
    const storage = memory({ [slotKey(2)]: '{broken', [slotKey(3)]: '{"game":"sand-to-agents","version":99}' });
    const slots = new SaveSlots(storage);
    expect(slots.read(2).status).toBe('corrupt');
    expect(slots.read(3).status).toBe('newer-version');
    slots.open(2);
    expect(storage.map.get(backupKey(2))).toBe('{broken');
    expect(slots.read(2).status).toBe('ok');
  });

  it('still works when storage is missing or full', () => {
    const slots = new SaveSlots(null);
    slots.open(1).update((d) => (d.chapter = '3'));
    expect(slots.available).toBe(false);
    expect(slots.open(1).data.chapter).toBe('3');

    const full = memory({ [slotKey(1)]: V2 });
    full.setItem = () => {
      throw new Error('quota');
    };
    const fullSlots = new SaveSlots(full);
    fullSlots.open(1).update((d) => (d.chapter = '5'));
    expect(fullSlots.available).toBe(false);
    expect(fullSlots.open(1).data.chapter).toBe('5');
  });

  it('names backups by slot, chapter and date', () => {
    const day = new Date(2026, 11, 4);
    expect(backupName(1, '1', day)).toBe('switches-to-agents_slot1_chapter1_2026-12-04.json');
    expect(backupName(2, 'interlude', day)).toBe('switches-to-agents_slot2_interlude_2026-12-04.json');
  });
});
