import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { CircuitPuzzle } from '../src/board/activity';
import * as c from '../src/chapters/ch1/circuits';
import { toBits } from '../src/sim/circuit';
import { RELEASE, clickWire, drag, flip, goOn, meet, passTest, readSave, resumeAt, shot, talk, watch } from './helpers';

type Way = typeof drag;

async function solve(page: Page, puzzle: CircuitPuzzle, title: string, name: string, way: Way = drag): Promise<void> {
  await expect(page.locator('.board')).toBeVisible();
  await shot(page, `${name}-a-start`);
  for (const wire of puzzle.solution) await way(page, wire);
  await passTest(page, title);
  await shot(page, `${name}-b-solved`);
}

async function dial(page: Page, bits: Record<string, boolean>): Promise<void> {
  for (const [id, on] of Object.entries(bits)) {
    const lever = page.locator(`.stage [data-id="${id}"]`);
    if ((await lever.getAttribute('aria-checked')) !== String(on)) await flip(page, id);
  }
}

// The chapter in six parts that run side by side. Each part starts where the one before it ends.

test('part 1: from the title screen to Relay waking', async ({ page }) => {
  const clean = watch(page);
  await page.goto(RELEASE);
  await page.getByRole('button', { name: /Slot 1/ }).click();
  await shot(page, '01-card');
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.waitForTimeout(1600);
  await shot(page, '02-open');
  await talk(page, 3);

  // One switch, one lamp. A wrong answer first: it explains itself and nothing breaks.
  await page.locator('.panel .main').click();
  await expect(page.locator('.strip [role=status]')).toContainText('With the switch on, the lamp should be on. It is off.');
  await solve(page, c.loop, 'A circuit', '03-loop');
  await goOn(page);
  await page.waitForTimeout(400);
  await shot(page, '04-meet');
  await meet(page, 'Send current');
  await page.waitForTimeout(400);
  await shot(page, '04-meet-demo');
  await meet(page, 'My turn');
  await drag(page, ['battery.plus', 'S.a']);
  await drag(page, ['S.b', 'sign.a']);
  await flip(page, 'S');
  await expect(page.locator('.strip [role=status]')).toContainText('overheating');
  await shot(page, '04-overload');
  await page.getByRole('button', { name: 'Clear' }).click();
  await solve(page, c.relay, 'A relay', '05-relay', clickWire);
  await goOn(page);
  await page.waitForTimeout(700);
  await shot(page, '06-awake');
  await talk(page, 3);
  await expect(page.locator('.panel .kicker')).toHaveText('Puzzle 2 of 5: Both, either, not');
  expect((await readSave(page)).parts).toEqual({ switch: 'own', relay: 'own' });
  clean();
});

test('part 2: both, either, not', async ({ page }) => {
  const clean = watch(page);
  await resumeAt(page, 'gates');
  await solve(page, c.and, 'Both: AND', '07-and');
  await goOn(page);
  await solve(page, c.or, 'Either: OR', '08-or');

  // Leaving and coming back resumes at the next step.
  await page.reload();
  await page.getByRole('button', { name: /Slot 1.*Chapter 1/ }).click();
  await shot(page, '09-menu');
  const rows = page.locator('ol.list li');
  await expect(rows).toHaveText([/^1\. .*Not started/, /^2\. .*You are here, step 3 of 3/, /^3\. .*Not started/, /^4\./, /^5\./]);
  // The marked puzzle goes back into the story, at the same step.
  await rows.nth(1).getByRole('button').click();
  await expect(page.locator('.panel h1')).toHaveText('Safe to leave');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('.goal')).toContainText('safe to leave');
  await solve(page, c.not, 'Not: NOT', '10-not');
  await goOn(page);
  await shot(page, '11-decide');
  await talk(page, 3);
  await expect(page.locator('.panel .kicker')).toHaveText('Puzzle 3 of 5: One part to build them all');
  const save = await readSave(page);
  expect(save.chapters['1'].beat).toBe('nand');
  clean();
});

test('part 3: one part to build them all', async ({ page }) => {
  const clean = watch(page);
  await resumeAt(page, 'nand');
  await solve(page, c.nand, 'NAND', '12-nand');
  await goOn(page);
  await solve(page, c.nandNot, 'NOT, from NAND', '13-nand-not');
  await page.getByRole('button', { name: 'Look inside NAND 1' }).click();
  await expect(page.locator('dialog')).toContainText('You wired this one.');
  await page.waitForTimeout(200);
  await shot(page, '14-inside');
  await page.keyboard.press('Escape');
  await goOn(page);
  await solve(page, c.nandAnd, 'AND, from NAND', '15-nand-and');
  await goOn(page);
  await solve(page, c.nandOr, 'OR, from NAND', '16-nand-or');
  await goOn(page);
  await talk(page, 2);
  await expect(page.locator('.panel .kicker')).toHaveText('Puzzle 4 of 5: Counting on two fingers');
  clean();
});

test('part 4: counting and the half adder', async ({ page }) => {
  const clean = watch(page);
  await resumeAt(page, 'count');

  for (const [i, n] of [3, 6, 11].entries()) {
    await dial(page, toBits(c.COUNT_BITS, n));
    if (n === 11) await shot(page, '17-count');
    await page.getByRole('button', { name: 'Serve it' }).click();
    if (i < 2) await expect(page.locator('.targets .right')).toHaveCount(i + 1);
  }
  await expect(page.locator('.strip .who')).toHaveText('Binary');
  await goOn(page);
  await solve(page, c.half, 'A half adder', '18-half');
  await goOn(page);
  await page.waitForTimeout(300);
  await shot(page, '19-carry-why');
  expect((await readSave(page)).chapters['1'].beat).toBe('carry-why');
  clean();
});

test('part 5: the adder', async ({ page }) => {
  const clean = watch(page);
  await resumeAt(page, 'carry-why');
  await talk(page, 3);
  await solve(page, c.full, 'A full adder', '20-full');
  await goOn(page);
  await shot(page, '21-chain-start');
  for (const wire of c.chain.solution.slice(0, 3)) await drag(page, wire);
  await expect(page.locator('.strip [role=status]')).toContainText("I'll solder the rest");
  await expect(page.locator('.panel .main')).toBeEnabled();
  await page.waitForTimeout(1800);
  await passTest(page, 'An adding machine');
  await shot(page, '22-chain');
  expect((await readSave(page)).parts).toEqual({ full: 'own', adder8: 'own' });
  clean();
});

test('part 6: the order, the end of the chapter and the recap', async ({ page }) => {
  const clean = watch(page);
  await resumeAt(page, 'carry/1.order', {
    parts: { nand: 'own', adder8: 'ready-made' },
    creations: { '1.nand': { wires: c.nand.solution } },
  });
  await dial(page, toBits(c.A8, 57));
  await page.getByRole('button', { name: 'Hand it over' }).click();
  await expect(page.locator('.targets .right')).toHaveCount(1);
  await dial(page, toBits(c.B8, 75));
  await expect(page.locator('.now')).toHaveText('Now: 57 + 75 = 132');
  await page.getByRole('button', { name: 'Hand it over' }).click();
  await expect(page.locator('.strip .who')).toHaveText("Penn's order");
  await shot(page, '23-order');
  await goOn(page);
  await shot(page, '24-use');
  await talk(page, 3);
  await shot(page, '25-install-before');
  await talk(page, 1);
  await page.waitForTimeout(700);
  await shot(page, '26-install-during');
  await page.waitForTimeout(3000);
  await shot(page, '27-install-after');
  await talk(page, 3);

  await expect(page.getByRole('heading', { name: 'What we simplified' })).toBeVisible();
  await shot(page, '28-codex');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /I've said it/ }).click();
  await shot(page, '29-say');
  await page.getByRole('button', { name: 'Continue' }).click();

  await expect(page.getByRole('heading', { name: 'You carry forward' })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download backup' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^switches-to-agents_slot1_chapter1_\d{4}-\d\d-\d\d\.json$/);
  const backup = JSON.parse(readFileSync(await file.path(), 'utf8'));
  expect(backup.chapters['1']).toEqual({ completed: true, beat: null });
  expect(backup.parts).toEqual({ nand: 'own', adder8: 'ready-made' });
  expect(backup.creations['1.nand'].wires).toHaveLength(4);
  await shot(page, '30-end');

  await page.getByRole('button', { name: 'Recap questions' }).click();
  await page.locator('.options button').first().click();
  await shot(page, '31-recap');
  for (const right of [/Wired in different ways/, /It depends/, /On and off are digits/]) {
    await page.getByRole('button', { name: right }).click();
    await page.locator('.tools .main').click();
  }
  await expect(page.getByRole('heading', { name: '2 of 3 on the first try' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to menu' }).click();
  await expect(page.locator('.eras li').first()).toContainText('Complete');
  // A finished chapter 1 opens the menu at chapter 2.
  await expect(page.locator('.eras [aria-current]')).toContainText('The machine that remembers');
  await shot(page, '32-menu-done');
  // The end of the chapter also leads straight on.
  await resumeAt(page, 'end');
  await page.getByRole('button', { name: 'Chapter 2: The machine that remembers' }).click();
  await expect(page.getByRole('button', { name: 'Begin' })).toBeVisible();
  clean();
});

test('both challenges, opened from the menu before the story is played', async ({ page }) => {
  const clean = watch(page);
  await page.goto(RELEASE);
  await page.getByRole('button', { name: /Slot 1/ }).click();
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: /Four NANDs/ }).click();
  await solve(page, c.xor, 'XOR in four', '40-xor');
  await goOn(page);
  await page.getByRole('button', { name: /adder that subtracts/ }).click();
  await solve(page, c.subtract, "Two's complement", '41-subtract');
  // Look three levels down.
  await page.getByRole('button', { name: 'Look inside Adder 1', exact: true }).click();
  await page.locator('dialog [data-id=half1]').click();
  await page.locator('dialog [data-id=and1]').click();
  await page.locator('dialog [data-id=n1]').click();
  await expect(page.locator('dialog .path button')).toHaveText(['Adder', 'Half adder', 'AND', 'NAND']);
  await expect(page.locator('dialog')).toContainText('ready-made');
  await page.waitForTimeout(200);
  await shot(page, '42-inside-deep');
  await page.keyboard.press('Escape');
  await goOn(page);
  const save = await readSave(page);
  expect(save.parts).toEqual({ xor: 'own', subtractor: 'own' });
  // The story has not moved.
  expect(save.chapters['1']).toEqual({ completed: false, beat: 'title' });
  clean();
});
