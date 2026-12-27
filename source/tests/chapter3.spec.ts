import { expect, test, type Page } from '@playwright/test';
import * as k from '../src/chapters/ch3/cards';
import * as p from '../src/chapters/ch2/programs';
import { goOn, passTest, readSave, resumeAt, shot, startWith, talk, watch } from './helpers';

const resume = (page: Page, beat: string, save: Record<string, unknown> = {}) => resumeAt(page, beat, save, '3');
const testIt = (page: Page) => page.locator('.panel .main').click();
const said = (page: Page) => page.locator('.strip [role=status]');
const press = (page: Page, id: string) => page.locator(`.stage [data-id="${id}"]`).click();
/** A look at a step once it has settled. */
async function start(page: Page, name: string): Promise<void> {
  await expect(page.locator('.stage canvas').first()).toBeVisible();
  await page.waitForTimeout(250);
  await shot(page, `${name}-a-start`);
}

test('part 1: chapter 2 leads in, and the line is cut', async ({ page }) => {
  const clean = watch(page);
  // A save with chapters 1 and 2 complete, from before chapter 3 existed.
  await startWith(page, {
    chapter: '2',
    chapters: { 1: { completed: true, beat: null }, 2: { completed: true, beat: null } },
    parts: { nand: 'own', cpu: 'own', wages: 'own' },
    puzzles: { '2.wages': { solved: true, skipped: false, hints: 0 } },
    creations: { '2.wages': { program: p.program(p.wages.solution, p.wages.lines) } },
  });
  await page.getByRole('button', { name: /Slot 1/ }).click();
  await expect(page.locator('.detail h1')).toHaveText('Say it in words');
  await shot(page, '300-menu');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await shot(page, '301-card');
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.waitForTimeout(1300);
  await shot(page, '302-open');
  await talk(page, 3);
  await start(page, '303-words');
  await page.keyboard.press('w');
  await expect(page.locator('dialog')).toContainText('Punched card');
  await shot(page, '303-words-bench');
  await page.keyboard.press('Escape');
  await testIt(page);
  await expect(said(page)).toContainText('as one word');
  await shot(page, '303-words-b-failed');
  for (const i of k.rightCuts(k.CUT_LINE)) await press(page, `gap${i}`);
  await passTest(page, 'Words');
  await shot(page, '303-words-c-solved');
  expect((await readSave(page)).parts.words).toBe('own');
  clean();
});

test('part 2: the shape of the line', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'shape/3.join');
  await start(page, '304-join');
  await press(page, 'sign3');
  await press(page, 'sign1');
  await testIt(page);
  await expect(said(page)).toContainText("Penn's rule pays 150");
  await shot(page, '304-join-b-failed');
  await page.getByRole('button', { name: 'Clear' }).click();
  await press(page, 'sign1');
  await press(page, 'sign3');
  await passTest(page, 'A tree');
  await shot(page, '304-join-c-solved');
  await goOn(page);
  await start(page, '305-brackets');
  await testIt(page);
  await expect(said(page)).toContainText('this pays 66');
  await shot(page, '305-brackets-b-failed');
  await press(page, 'b0');
  await page.waitForTimeout(150);
  await shot(page, '305-brackets-b2-open');
  await press(page, 'b3');
  await passTest(page, 'Grammar');
  await shot(page, '305-brackets-c-solved');
  await goOn(page);
  await page.waitForTimeout(500);
  await shot(page, '306-shaped');
  clean();
});

test('part 3: two sums and one A', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'steps');
  await start(page, '307-sides');
  await press(page, 'first');
  await page.getByRole('button', { name: 'Put A aside' }).click();
  await press(page, 'second');
  await press(page, 'top');
  await testIt(page);
  await expect(said(page)).toContainText('It should be 60');
  await shot(page, '307-sides-b-failed');
  await page.getByRole('button', { name: 'Clear' }).click();
  await press(page, 'second');
  await page.getByRole('button', { name: 'Put A aside' }).click();
  await press(page, 'first');
  await press(page, 'top');
  await passTest(page, 'A spare box');
  await shot(page, '307-sides-c-solved');
  clean();
});

test('part 4: the rules', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'steps/3.rules');
  await start(page, '308-rules');
  const choose = (label: string, value: string) => page.getByLabel(label, { exact: true }).selectOption(value);
  await choose('Rule for a name or number', 'LOAD');
  for (const [i, m] of ['left', 'aside', 'right', 'join'].entries()) await choose(`Step ${i + 1} for two sides`, m);
  await choose('Rule for NAME =', 'STORE');
  await testIt(page);
  await expect(said(page)).toContainText('Card 1: I printed', { timeout: 10_000 });
  await shot(page, '308-rules-b-failed');
  for (const [i, m] of ['right', 'aside', 'left', 'join'].entries()) await choose(`Step ${i + 1} for two sides`, m);
  await passTest(page, 'A compiler');
  await shot(page, '308-rules-c-solved');
  await press(page, 'card2');
  await page.waitForTimeout(150);
  await shot(page, '308-rules-d-card3');
  clean();
});

test("part 5: Penn's new rule", async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'steps/3.penn');
  await start(page, '309-penn');
  await testIt(page);
  await expect(said(page)).toContainText('should be 174', { timeout: 15_000 });
  await shot(page, '309-penn-b-failed');
  const card = page.getByRole('textbox', { name: 'The card' });
  await card.fill('PRINT HOURZ');
  await expect(page.locator('.writing .now')).toContainText('I do not know any HOURZ');
  await shot(page, '309-penn-b2-typo');
  await card.fill(k.NEW_CARD);
  await passTest(page, 'Source code');
  await shot(page, '309-penn-c-solved');
  await goOn(page);
  await page.waitForTimeout(500);
  await shot(page, '310-orders');
  clean();
});

test('part 6: now or later', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'when');
  await start(page, '311-when');
  const way = (job: string, name: string) => page.getByRole('group', { name: job }).getByLabel(name).check();
  await way('Ten paydays from one card', 'Translate a line, run it, then the next');
  await way('Penn tries a rule once', 'Translate the whole card first');
  await testIt(page);
  await expect(said(page)).toContainText('The other way takes', { timeout: 10_000 });
  await shot(page, '311-when-b-failed');
  await way('Ten paydays from one card', 'Translate the whole card first');
  await way('Penn tries a rule once', 'Translate a line, run it, then the next');
  await passTest(page, 'Compile or interpret');
  await shot(page, '311-when-c-solved');
  await goOn(page);
  await expect(page.locator('.panel h1')).toHaveText('Pay everyone or nobody');
  clean();
});

test('part 6b: a mistyped name', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'when/3.mistake');
  await start(page, '312-mistake');
  await page.getByLabel('Translate a line, run it, then the next').check();
  await testIt(page);
  await expect(said(page)).toContainText('got paid and the others did not', { timeout: 10_000 });
  await shot(page, '312-mistake-b-halfpaid');
  await page.getByLabel('Translate the whole card first').check();
  await testIt(page);
  await expect(said(page)).toContainText('Nothing printed');
  await shot(page, '312-mistake-b2-caught');
  await page.getByLabel(/^Replace /).selectOption('ROSESUN');
  await passTest(page, 'A compile error');
  await shot(page, '312-mistake-c-solved');
  await goOn(page);
  await page.waitForTimeout(500);
  await shot(page, '313-payday');
  clean();
});

test('part 7: the card reader, the end and the recap', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'install', { parts: { words: 'own', parser: 'own', compiler: 'own', language: 'ready-made' } });
  await page.waitForTimeout(300);
  await shot(page, '314-install-before');
  await talk(page, 1);
  await page.waitForTimeout(700);
  await shot(page, '315-install-during');
  await page.waitForTimeout(1600);
  await shot(page, '316-install-after');
  await talk(page, 3);
  await expect(page.getByRole('heading', { name: 'What we simplified' })).toBeVisible();
  await page.screenshot({ path: 'screenshots/317-codex.png', fullPage: true });
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /I've said it/ }).click();
  await shot(page, '318-say');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'You carry forward' })).toBeVisible();
  await shot(page, '319-end');
  await page.getByRole('button', { name: 'Recap questions' }).click();
  for (const right of [/Instructions the machine can run/, /It only means the text could be translated/, /they see results at once/]) {
    await page.getByRole('button', { name: right }).click();
    await page.locator('.tools .main').click();
  }
  await expect(page.getByRole('heading', { name: '3 of 3 on the first try' })).toBeVisible();
  expect((await readSave(page)).chapters['3']).toEqual({ completed: true, beat: null });
  clean();
});

test('challenges: trim the orders, and a second machine', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'title');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: /Lazy, but right/ }).click();
  await start(page, '320-skip');
  await page.getByLabel(/Never write a name back/).check();
  await testIt(page);
  await expect(said(page)).toContainText('Shorter, but wrong');
  await shot(page, '320-skip-b-failed');
  await page.getByLabel(/Never write a name back/).uncheck();
  await page.getByLabel(/A plain name on the right/).check();
  await page.getByLabel(/STORE X then LOAD X/).check();
  await passTest(page, 'Optimisation');
  await shot(page, '320-skip-c-solved');
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: /A second machine/ }).click();
  await start(page, '321-port');
  const label = (op: string) => page.getByLabel(`Number for ${op}`, { exact: true });
  for (const op of k.PORT_OPS) await label(op === 'JUMP0' ? 'JUMP IF 0' : op).selectOption(String(op === 'ADD' ? 7 : op === 'SUB' ? 2 : k.MANUAL.find((m) => m.op === op)!.code));
  await testIt(page);
  await expect(said(page)).toContainText('the other machine', { timeout: 10_000 });
  await shot(page, '321-port-b-failed');
  await label('ADD').selectOption('2');
  await label('SUB').selectOption('7');
  await passTest(page, 'Portability');
  await shot(page, '321-port-c-solved');
  clean();
});

test('by keyboard alone: cutting, joining and typing', async ({ page }) => {
  const clean = watch(page);
  const key = (name: string) => page.keyboard.press(name);
  await resume(page, 'shape');
  await page.locator('.stage [data-id="gap0"]').focus();
  await key('ArrowRight');
  await key('ArrowRight');
  await key('Space');
  await expect(page.locator('.stage [data-id="gap2"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.stage [data-id="gap2"]')).toBeFocused();
  await key('z');
  await expect(page.locator('.stage [data-id="gap2"]')).toHaveAttribute('aria-pressed', 'false');

  await resume(page, 'shape/3.join');
  await page.locator('.stage [data-id="sign1"]').focus();
  await key('Enter');
  await page.locator('.stage [data-id="sign3"]').focus();
  await key('Space');
  await key('t');
  await expect(page.locator('.strip .who')).toHaveText('A tree');

  await resume(page, 'steps/3.penn');
  const card = page.getByRole('textbox', { name: 'The card' });
  await card.focus();
  // Letters that are also shortcuts must reach the card.
  await card.fill('');
  await page.keyboard.type('print hours * rate + tz h w');
  await expect(card).toHaveValue('print hours * rate + tz h w');
  await expect(page.locator('dialog')).toHaveCount(0);
  clean();
});

test('every step of the chapter can be finished by Relay', async ({ page }) => {
  const clean = watch(page);
  // Reduced motion, so watching is quick.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [beat, title] of [
    ['shape/3.words', 'Words'], ['shape/3.join', 'A tree'], ['shape/3.brackets', 'Grammar'], ['steps/3.sides', 'A spare box'],
    ['steps/3.rules', 'A compiler'], ['steps/3.penn', 'Source code'], ['when/3.when', 'Compile or interpret'], ['when/3.mistake', 'A compile error'],
  ] as const) {
    await resume(page, beat);
    for (let i = 0; i < 3; i++) await page.keyboard.press('h');
    await page.getByRole('button', { name: 'Finish it for me' }).click();
    await expect(page.locator('.strip .who')).toHaveText(title, { timeout: 20_000 });
  }
  clean();
});
