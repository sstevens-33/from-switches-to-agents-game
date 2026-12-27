import { expect, test, type Page } from '@playwright/test';
import type { CircuitPuzzle } from '../src/board/activity';
import * as c from '../src/chapters/ch2/circuits';
import * as p from '../src/chapters/ch2/programs';
import { decode, encode, needsBox } from '../src/sim/cpu';
import { toBits, type Inputs, type Wire } from '../src/sim/circuit';
import { drag, flip, goOn, passTest, readSave, resumeAt, shot, startWith, talk, watch } from './helpers';

const resume = (page: Page, beat: string, save: Record<string, unknown> = {}) => resumeAt(page, beat, save, '2');
const testIt = (page: Page) => page.locator('.panel .main').click();
const said = (page: Page) => page.locator('.strip [role=status]');

/** Fails once with nothing wired, then solves by dragging. */
async function solve(page: Page, puzzle: CircuitPuzzle, title: string, name: string, says: string): Promise<void> {
  await expect(page.locator('.board')).toBeVisible();
  await page.waitForTimeout(150);
  await shot(page, `${name}-a-start`);
  await testIt(page);
  await expect(said(page)).toContainText(says, { timeout: 15_000 });
  await shot(page, `${name}-b-failed`);
  const { helper, solution } = puzzle;
  for (const wire of solution.slice(0, helper?.after)) await drag(page, wire as Wire);
  if (helper) {
    await expect(said(page)).toContainText(helper.says);
    await expect(page.locator('.stage .board .wire, .stage .board')).toBeVisible();
    await page.waitForTimeout(280 * (solution.length - helper.after) + 200);
  }
  await passTest(page, title);
  await shot(page, `${name}-c-solved`);
}

async function dial(page: Page, set: Inputs): Promise<void> {
  for (const [id, on] of Object.entries(set)) {
    const lever = page.locator(`.stage [data-id="${id}"]`);
    if ((await lever.getAttribute('aria-checked')) !== String(on)) await flip(page, id);
  }
}

/** Fills in the lists beside the machine. */
async function writeProgram(page: Page, lines: readonly string[]): Promise<void> {
  for (const [i, text] of lines.entries()) {
    const { op, box } = decode(p.write(text)!);
    await page.getByLabel(`Line ${i}, instruction`).selectOption(op);
    if (needsBox(op)) await page.getByLabel(new RegExp(`^Line ${i}, (box|go to)$`)).selectOption(String(box));
  }
}

const CONTROL = { puzzles: { '2.control': { solved: true, skipped: false, hints: 0 } }, creations: { '2.control': { wires: c.control.solution } } };

// The chapter in parts that run side by side. Each part starts where the one before it ends.

test('part 1: chapter 1 leads in, and a loop that holds', async ({ page }) => {
  const clean = watch(page);
  // A save from before chapter 2 existed.
  await startWith(page, { chapter: '1', chapters: { 1: { completed: true, beat: null } }, parts: { nand: 'own', adder8: 'own' } });
  await page.getByRole('button', { name: /Slot 1/ }).click();
  await expect(page.locator('.detail h1')).toHaveText('The machine that remembers');
  await shot(page, '60-menu');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await shot(page, '61-card');
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.waitForTimeout(1300);
  await shot(page, '62-open');
  await talk(page, 2);
  await page.waitForTimeout(500);
  await shot(page, '62-open-notebook');
  await talk(page, 1);
  await solve(page, c.keep, 'Feedback', '63-keep', 'Hold the button: the lamp should be on, not off.');
  await goOn(page);
  await solve(page, c.latch, 'A latch', '64-latch', 'the lamp should be');
  expect((await readSave(page)).parts).toEqual({ nand: 'own', adder8: 'own', latch: 'own' });
  clean();
});

test('part 1b: one bit, and a look inside the latch', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'hold/2.bit', { puzzles: { '2.latch': { solved: true, skipped: false, hints: 0 } }, creations: { '2.latch': { wires: c.latch.solution } } });
  await solve(page, c.bit, 'One bit of memory', '65-bit', 'the lamp should be');
  await page.getByRole('button', { name: 'Look inside Latch' }).click();
  await expect(page.locator('dialog')).toContainText('You wired this one.');
  await page.waitForTimeout(200);
  await shot(page, '66-inside-latch');
  await page.keyboard.press('Escape');
  await goOn(page);
  await page.waitForTimeout(400);
  await shot(page, '67-kept');
  const save = await readSave(page);
  expect(save.chapters['2'].beat).toBe('kept');
  expect(save.parts).toEqual({ bit: 'own' });
  clean();
});

test('part 2: on the beat', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'beat');
  await solve(page, c.register, 'A register', '70-register', 'the cells should say 57, not 0.');
  await goOn(page);
  await expect(page.locator('.panel h1')).toHaveText('Add as you go');
  clean();
});

test('part 2b: a running total', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'beat/2.total');
  await solve(page, c.total, 'A running total', '71-total', 'the screen should say 57, not 0.');
  await page.getByRole('button', { name: 'Look inside Register' }).click();
  await page.waitForTimeout(200);
  await shot(page, '72-inside-register');
  await page.locator('dialog [data-id=c7]').click();
  await page.waitForTimeout(200);
  await shot(page, '73-inside-cell');
  await page.keyboard.press('Escape');
  await goOn(page);
  await page.waitForTimeout(400);
  await shot(page, '74-gone');
  clean();
});

test('part 3: numbered boxes', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'boxes');
  await solve(page, c.pick, 'An address', '75-pick', 'should be on. It is off.');
  await goOn(page);
  await page.waitForTimeout(200);
  await shot(page, '76-boxes-a-start');
  await testIt(page);
  await expect(said(page)).toContainText('Box 5 holds 0. I was asked for 42.');
  await shot(page, '76-boxes-b-failed');
  const where = ['B0', 'B1', 'B2', 'B3', 'B4'];
  const what = Array.from({ length: 8 }, (_, i) => `N${i}`);
  for (const [box, n] of [[5, 42], [12, 5]] as const) {
    await dial(page, { ...toBits(where, box), ...toBits(what, n), WRITE: true });
    await flip(page, 'bigCrank');
    await page.waitForTimeout(300);
    await testIt(page);
  }
  await expect(page.locator('.targets .right')).toHaveCount(2);
  await dial(page, toBits(where, 5));
  await testIt(page);
  await expect(said(page)).toContainText('WRITE is still on');
  await dial(page, { WRITE: false });
  await testIt(page);
  await expect(page.locator('.strip .who')).toHaveText('Memory');
  await shot(page, '76-boxes-c-solved');
  await goOn(page);
  await page.waitForTimeout(400);
  await shot(page, '77-who');
  clean();
});

test('part 4: fetch, decode, do', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'cpu');
  await page.waitForTimeout(200);
  await shot(page, '80-code-a-start');
  await testIt(page);
  await shot(page, '80-code-b-failed');
  for (const [op, box] of [['LOAD', 28], ['ADD', 29], ['STORE', 31]] as const) {
    await dial(page, toBits(c.CODE, encode(op, box)));
    await testIt(page);
  }
  await expect(page.locator('.strip .who')).toHaveText('An instruction');
  await shot(page, '80-code-c-solved');
  await goOn(page);
  await page.waitForTimeout(200);
  await shot(page, '81-byhand-a-start');
  await page.getByLabel('Picked box → A', { exact: true }).check();
  await testIt(page);
  await expect(said(page)).toContainText('I put it back', { timeout: 5000 });
  await shot(page, '81-byhand-b-failed');
  for (const [i, path] of ['Next box → INSTRUCTION', 'Picked box → A', 'Next box → INSTRUCTION', 'A + picked box → A', 'Next box → INSTRUCTION', 'A → picked box', 'Next box → INSTRUCTION', 'Open nothing and stop'].entries()) {
    await page.getByLabel(path, { exact: true }).check();
    await testIt(page);
    await expect(page.locator('.panel .main')).toBeEnabled({ enabled: i < 7 });
    if (i === 3) (await page.waitForTimeout(400), await shot(page, '81-byhand-b2-adding'));
  }
  await expect(page.locator('.strip .who')).toHaveText('Fetch, decode, execute');
  await shot(page, '81-byhand-c-solved');
  await goOn(page);
  await solve(page, c.control, 'A control unit', '82-control', 'With the instruction LOAD');
  await goOn(page);
  await page.waitForTimeout(400);
  await shot(page, '83-alone');
  expect((await readSave(page)).parts).toEqual({ control: 'own', cpu: 'own' });
  clean();
});

test('part 5: your own program', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'program', CONTROL);
  await page.waitForTimeout(200);
  await shot(page, '84-sum-a-start');
  await testIt(page);
  await expect(said(page)).toContainText('without printing anything');
  await writeProgram(page, ['LOAD 28', 'ADD 29', 'OUT', 'HALT']);
  await testIt(page);
  await expect(said(page)).toContainText('I should print 24. I printed 17.', { timeout: 10_000 });
  await shot(page, '84-sum-b-failed');
  await writeProgram(page, p.sum.solution);
  await passTest(page, 'A program');
  await shot(page, '84-sum-c-solved');
  await goOn(page);
  await expect(page.locator('.panel h1')).toHaveText('Count down, then stop');
  clean();
});

test('part 5b: a loop', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'program/2.countdown', CONTROL);
  await page.waitForTimeout(200);
  await shot(page, '85-countdown-a-start');
  await writeProgram(page, ['LOAD 28', 'OUT', 'SUB 29', 'JUMP 1']);
  await testIt(page);
  await expect(said(page)).toContainText('round and round', { timeout: 10_000 });
  await shot(page, '85-countdown-b-failed');
  await writeProgram(page, p.countdown.solution);
  await passTest(page, 'A loop with a way out');
  await shot(page, '85-countdown-c-solved');
  clean();
});

test('part 6: the wages', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'program/2.wages', CONTROL);
  await page.waitForTimeout(200);
  await shot(page, '86-wages-a-start');
  await testIt(page);
  await expect(said(page)).toContainText('Tom: 42 hours at 3:', { timeout: 10_000 });
  await shot(page, '86-wages-b-failed');
  await writeProgram(page, p.wages.solution);
  await passTest(page, 'Payday');
  await shot(page, '86-wages-c-solved');
  expect((await readSave(page)).creations['2.wages'].program).toHaveLength(11);
  await goOn(page);
  await page.waitForTimeout(400);
  await shot(page, '87-payday');
  clean();
});

test('part 6b: near and far', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'near');
  await page.waitForTimeout(200);
  await shot(page, '88-near-a-start');
  for (const box of [8, 9, 10, 31]) await page.locator('.near li').filter({ hasText: new RegExp(`^${box}\\D`) }).locator('input').check();
  await testIt(page);
  await expect(said(page)).toContainText('it is far', { timeout: 10_000 });
  await shot(page, '88-near-b-failed');
  for (const box of [8, 9, 10]) await page.locator('.near li').filter({ hasText: new RegExp(`^${box}\\D`) }).locator('input').uncheck();
  for (const box of [0, 1, 28]) await page.locator('.near li').filter({ hasText: new RegExp(`^${box}\\D`) }).locator('input').check();
  await passTest(page, 'A cache');
  await shot(page, '88-near-c-solved');
  clean();
});

test('part 7: the cabinet, the end and the recap', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'install', { parts: { latch: 'own', cpu: 'own', wages: 'ready-made' } });
  await page.waitForTimeout(300);
  await shot(page, '90-install-before');
  await talk(page, 1);
  await page.waitForTimeout(700);
  await shot(page, '91-install-during');
  await page.waitForTimeout(1600);
  await shot(page, '92-install-after');
  await talk(page, 3);
  await expect(page.getByRole('heading', { name: 'What we simplified' })).toBeVisible();
  await page.screenshot({ path: 'screenshots/93-codex.png', fullPage: true });
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /I've said it/ }).click();
  await shot(page, '94-say');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'You carry forward' })).toBeVisible();
  await shot(page, '95-end');
  await page.getByRole('button', { name: 'Recap questions' }).click();
  for (const right of [/Its instructions are numbers/, /Fast memory costs more/, /exactly what was written/]) {
    await page.getByRole('button', { name: right }).click();
    await page.locator('.tools .main').click();
  }
  await expect(page.getByRole('heading', { name: '3 of 3 on the first try' })).toBeVisible();
  expect((await readSave(page)).chapters['2']).toEqual({ completed: true, beat: null });
  clean();
});

test('challenge: shorten a program', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'title');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: /Say it in eight/ }).click();
  await page.waitForTimeout(200);
  await shot(page, '96-shorter-a-start');
  await testIt(page);
  await expect(said(page)).toContainText('10 lines');
  await page.getByLabel('Line 8, instruction').selectOption('');
  await page.getByLabel('Line 9, instruction').selectOption('');
  await writeProgram(page, p.shorter.solution);
  await passTest(page, 'Doubling');
  await shot(page, '96-shorter-c-solved');
  clean();
});

test('challenge: find the mistake, then look inside the machine', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'title');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: /never stops/ }).click();
  await page.waitForTimeout(200);
  await shot(page, '97-endless-a-start');
  await testIt(page);
  await expect(said(page)).toContainText('round and round', { timeout: 10_000 });
  await shot(page, '97-endless-b-failed');
  await page.getByLabel('Line 3, box').selectOption('28');
  await passTest(page, 'A bug');
  await shot(page, '97-endless-c-solved');
  // From the finished machine down to the relays.
  await page.getByRole('button', { name: 'Look inside Register A' }).click();
  await page.waitForTimeout(150);
  await shot(page, '98-inside-a');
  await page.locator('dialog [data-id=c0]').click();
  await page.locator('dialog [data-id=first]').click();
  await page.locator('dialog [data-id=latch]').click();
  await page.locator('dialog [data-id=n1]').click();
  await expect(page.locator('dialog .path button')).toHaveText(['A', 'Cell', 'One bit', 'Latch', 'NAND']);
  await page.waitForTimeout(150);
  await shot(page, '99-inside-deep');
  clean();
});

test('by keyboard alone: the crank, the hand-worked machine and a program', async ({ page }) => {
  const clean = watch(page);
  const key = (k: string) => page.keyboard.press(k);
  await resume(page, 'boxes/2.boxes');
  await page.locator('.stage [data-id="B0"]').focus();
  await key('Space');
  await expect(page.locator('.now')).toHaveText('Box 1 holds 0');
  await dialKeys(page, ['N1', 'WRITE', 'bigCrank']);
  await expect(page.locator('.now')).toHaveText('Box 1 holds 2');

  await resume(page, 'cpu/2.byhand');
  await page.getByLabel('Next box → INSTRUCTION', { exact: true }).focus();
  await key('Space');
  await key('Tab');
  await key('Escape');
  await page.locator('.panel .main').focus();
  await key('Enter');
  await expect(said(page)).toContainText('Fetched.');
  await expect(page.getByLabel('Next box → INSTRUCTION', { exact: true })).not.toBeChecked();

  await resume(page, 'program/2.sum');
  await page.getByLabel('Line 0, instruction').focus();
  await page.keyboard.type('LOAD');
  await expect(page.getByLabel('Line 0, instruction')).toHaveValue('LOAD');
  await expect(page.getByLabel('Line 0, instruction')).toBeFocused();
  await key('Tab');
  await expect(page.getByLabel('Line 0, box')).toBeFocused();
  await page.getByRole('button', { name: 'One turn' }).focus();
  await key('z');
  await expect(page.getByLabel('Line 0, instruction')).toHaveValue('');
  clean();
});

async function dialKeys(page: Page, ids: readonly string[]): Promise<void> {
  for (const id of ids) {
    await page.locator(`.stage [data-id="${id}"]`).focus();
    await page.keyboard.press('Space');
  }
}

test('every step of the chapter can be finished by Relay', async ({ page }) => {
  const clean = watch(page);
  // Reduced motion, so watching is quick.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [beat, title] of [['boxes/2.boxes', 'Memory'], ['cpu/2.code', 'An instruction'], ['cpu/2.byhand', 'Fetch, decode, execute'], ['program/2.countdown', 'A loop with a way out'], ['near', 'A cache']] as const) {
    await resume(page, beat);
    for (let i = 0; i < 3; i++) await page.keyboard.press('h');
    await page.getByRole('button', { name: 'Finish it for me' }).click();
    await expect(page.locator('.strip .who')).toHaveText(title, { timeout: 20_000 });
  }
  clean();
});
