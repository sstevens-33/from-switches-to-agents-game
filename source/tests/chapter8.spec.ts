import { expect, test, type Page } from '@playwright/test';
import { goOn, passTest, readSave, resumeAt, shot, startWith, talk, watch } from './helpers';

const resume = (page: Page, beat: string, save: Record<string, unknown> = {}) => resumeAt(page, beat, save, '8');
const testIt = (page: Page) => page.locator('.panel .main').click();
const said = (page: Page) => page.locator('.strip [role=status]');
const tap = async (page: Page, ...ids: string[]) => {
  for (const id of ids) await page.locator(`.stage [data-id="${id}"]`).click();
};
const quick = (page: Page) => page.emulateMedia({ reducedMotion: 'reduce' });
const settled = async (page: Page, name: string) => (await page.waitForTimeout(150), shot(page, name));
const start = async (page: Page, name: string) => (await expect(page.locator('.stage canvas').first()).toBeVisible(), await settled(page, `${name}-a-start`));
async function fails(page: Page, words: string | RegExp, name: string): Promise<void> {
  await testIt(page);
  await expect(said(page)).toContainText(words, { timeout: 20_000 });
  await settled(page, name);
}
const solved = async (page: Page, title: string, name: string) => (await passTest(page, title), await settled(page, name));

test('part 1: starting here from the menu, with ready-made parts', async ({ page }) => {
  const clean = watch(page);
  await startWith(page, { chapter: '1', chapters: {} });
  await page.getByRole('button', { name: /Slot 1/ }).click();
  await page.getByRole('button', { name: /8\. Hands/ }).click();
  await shot(page, '800-menu');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.getByRole('button', { name: 'Begin' }).click();
  await expect(page.locator('.held li')).toHaveCount(4);
  await page.screenshot({ path: 'screenshots/801-holding.png', fullPage: true });
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.waitForTimeout(1500);
  await shot(page, '802-open');
  await talk(page, 3);
  await expect(page.locator('.panel h1')).toHaveText('Carry its words');
  clean();
});

test('part 2: the loop and its limit', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'loop');
  await start(page, '803-loop');
  await fails(page, 'Nobody opened a diary', '803-loop-b-talk');
  await tap(page, 'request-tools');
  await fails(page, 'went to Mrs. Finch', '803-loop-b2-leak');
  await tap(page, 'result-tools');
  await fails(page, 'made up a day', '803-loop-b3-blind');
  await tap(page, 'result-window', 'answer-window');
  await fails(page, 'nobody told', '803-loop-b4-unheard');
  await tap(page, 'answer-customer');
  await solved(page, 'An agent', '803-loop-c-solved');
  await goOn(page);
  await start(page, '804-stop');
  await fails(page, 'nobody makes that part', '804-stop-b-endless');
  for (let i = 0; i < 14; i++) await tap(page, 'limit-less');
  await fails(page, 'cut off', '804-stop-b2-short');
  await tap(page, 'limit-more', 'limit-more');
  await fails(page, 'worse than doing nothing', '804-stop-b3-lie');
  await tap(page, 'hand');
  await solved(page, 'A stopping rule', '804-stop-c-solved');
  expect((await readSave(page)).parts).toMatchObject({ loop: 'own', limit: 'own' });
  clean();
});

test('part 3: one plug, and a tool that lies', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'plugs');
  await start(page, '805-plug');
  await fails(page, 'twelve adapters', '805-plug-b-none');
  await tap(page, 'app0', 'app1', 'app2', 'tool0');
  await fails(page, 'both ends', '805-plug-b2-half');
  await tap(page, 'tool1', 'tool2', 'tool3');
  await solved(page, 'MCP', '805-plug-c-solved');
  await goOn(page);
  await start(page, '806-label');
  await fails(page, 'no tool for', '806-label-b0-none');
  await tap(page, 'read-stock', 'admit', 'read-diary', 'admit', 'read-fast', 'admit');
  await fails(page, 'customer list', '806-label-b-poisoned');
  await tap(page, 'admit', 'read-super', 'admit');
  await fails(page, 'the bank', '806-label-b2-greedy');
  await tap(page, 'admit', 'read-plain', 'admit');
  await solved(page, 'Tool poisoning', '806-label-c-solved');
  clean();
});

test('part 4: pages and memory', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'pages');
  await start(page, '807-fetch');
  await fails(page, 'of 3 right', '807-fetch-b-books');
  await tap(page, 'cut-lines', 'take-4', 'ask2');
  await fails(page, 'of 3 right', '807-fetch-b2-lines');
  await tap(page, 'cut-pages', 'take-2', 'ask0');
  await fails(page, '1986', '807-fetch-b3-old');
  await tap(page, 'old-out');
  await solved(page, 'Retrieval', '807-fetch-c-solved');
  await goOn(page);
  await start(page, '808-memory');
  await tap(page, 'nuts', 'seven', 'boss', 'rain');
  await expect(page.locator('.panel .now')).toContainText('three places');
  await fails(page, 'half price', '808-memory-b-rumour');
  await tap(page, 'boss');
  await fails(page, '£400', '808-memory-b2-missed');
  await tap(page, 'phone');
  await solved(page, 'An agent’s memory', '808-memory-c-solved');
  clean();
});

test('part 5: testing, and what it may do alone', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'tests');
  await start(page, '809-tests');
  await tap(page, 'trial');
  await fails(page, 'customers had to find the rest', '809-tests-b-one');
  await tap(page, 'size20', 'trial', 'trial', 'trial', 'trial');
  await expect(page.locator('.panel .now')).toContainText('Wrong in');
  await settled(page, '809-tests-b2-twenty');
  await tap(page, 'fix-date', 'fix-try', 'fix-ask');
  await expect(page.locator('.panel .now')).toContainText('Two changes at most');
  await fails(page, 'Two Mrs Finches', '809-tests-b3-half');
  await tap(page, 'fix-try', 'fix-ask', 'trial');
  await solved(page, 'An evaluation', '809-tests-c-solved');
  await goOn(page);
  await start(page, '810-alone');
  await fails(page, 'Nobody did this', '810-alone-b0-never');
  await tap(page, 'hours-ask', 'book-ask', 'order-ask', 'refund-ask', 'mail-ask');
  await fails(page, 'without reading', '810-alone-b-all');
  await tap(page, 'hours-alone', 'book-alone', 'order-alone', 'refund-alone', 'mail-alone');
  await fails(page, 'lost in a month', '810-alone-b2-free');
  await tap(page, 'order-ask', 'refund-ask', 'mail-ask');
  await solved(page, 'Human approval', '810-alone-c-solved');
  clean();
});

test('part 6: the tool belt, the end and the recap', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'install', { parts: { loop: 'own', limit: 'own', plug: 'own', pages: 'own', notes: 'own', testset: 'own', leash: 'ready-made' } });
  await page.waitForTimeout(300);
  await shot(page, '811-install-before');
  await talk(page, 1);
  await page.waitForTimeout(3000);
  await shot(page, '812-install-after');
  await talk(page, 2);
  await page.waitForTimeout(300);
  await shot(page, '813-noor');
  await talk(page, 2);
  await page.screenshot({ path: 'screenshots/814-codex.png', fullPage: true });
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /I've said it/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('.kicker')).toHaveText('Chapter 8 complete');
  await page.getByRole('button', { name: 'Recap questions' }).click();
  for (const right of [/It uses tools in a loop/, /It is a shared way to connect/, /Not yet. Run many/, /Approve what is dear/]) {
    await page.getByRole('button', { name: right }).click();
    await page.locator('.tools .main').click();
  }
  await expect(page.getByRole('heading', { name: '4 of 4 on the first try' })).toBeVisible();
  clean();
});

test('part 7: the two challenges', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await startWith(page, { chapter: '8', chapters: { 8: { completed: true, beat: null } } });
  await page.getByRole('button', { name: /Slot 1/ }).click();
  // Chapter 9 may be on offer by now; the challenges are chapter 8's.
  await page.getByRole('button', { name: /8\. Hands/ }).click();
  await page.getByRole('button', { name: /Challenge: Agent, or not/ }).click();
  await start(page, '815-choose');
  await fails(page, 'only one way to go right', '815-choose-b-agents');
  await tap(page, 'bills-program', 'post-program');
  await fails(page, 'would not fit', '815-choose-b2-program');
  await tap(page, 'post-agent');
  await fails(page, 'never change', '815-choose-b3-dear');
  await tap(page, 'post-path');
  await solved(page, 'Workflow or agent', '815-choose-c-solved');
  await page.getByRole('button', { name: 'Back to menu' }).click();
  await page.getByRole('button', { name: /8\. Hands/ }).click();
  await page.getByRole('button', { name: /Challenge: Round in circles/ }).click();
  await start(page, '816-circles');
  await tap(page, 'line3', 'repair-plead');
  await fails(page, 'no booking', '816-circles-b-plead');
  await tap(page, 'repair-say');
  await fails(page, 'which line', '816-circles-b2-line');
  await tap(page, 'line2');
  await solved(page, 'Errors are instructions', '816-circles-c-solved');
  clean();
});

const STEPS = [
  ['loop/8.loop', 'An agent'], ['loop/8.stop', 'A stopping rule'], ['plugs/8.plug', 'MCP'], ['plugs/8.label', 'Tool poisoning'],
  ['pages/8.fetch', 'Retrieval'], ['pages/8.memory', 'An agent’s memory'], ['tests/8.tests', 'An evaluation'], ['tests/8.alone', 'Human approval'],
] as const;
test('every step can be finished by Relay in a small window', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await page.setViewportSize({ width: 900, height: 700 });
  for (const [beat, title] of STEPS) {
    await resume(page, beat);
    await page.waitForTimeout(150);
    await page.screenshot({ path: `screenshots/830-small-${beat.split('.')[1]}.png`, fullPage: true });
    for (let i = 0; i < 3; i++) await page.keyboard.press('h');
    await page.getByRole('button', { name: 'Finish it for me' }).click();
    await expect(page.locator('.strip .who')).toHaveText(title, { timeout: 20_000 });
  }
  clean();
});

test('chapter 8 works by keyboard alone, and ignores a damaged save', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'loop', { creations: { '8.loop': { request: 'tools', result: 7, answer: null }, '8.stop': 'x' } });
  await page.locator('.stage [data-id="result-window"]').focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('t');
  await expect(page.locator('.strip .who')).toHaveText('An agent', { timeout: 10_000 });
  clean();
});
