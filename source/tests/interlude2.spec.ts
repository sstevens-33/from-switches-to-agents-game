import { expect, test, type Page } from '@playwright/test';
import { goOn, passTest, readSave, resumeAt, shot, startWith, talk, watch } from './helpers';

const resume = (page: Page, beat: string, save: Record<string, unknown> = {}) => resumeAt(page, beat, save, 'interlude2');
const testIt = (page: Page) => page.locator('.panel .main').click();
const said = (page: Page) => page.locator('.strip [role=status]');
const tap = async (page: Page, ...ids: string[]) => {
  for (const id of ids) await page.locator(`.stage [data-id="${id}"]`).click();
};
const quick = (page: Page) => page.emulateMedia({ reducedMotion: 'reduce' });
async function start(page: Page, name: string): Promise<void> {
  await expect(page.locator('.stage canvas').first()).toBeVisible();
  await page.waitForTimeout(200);
  await shot(page, `${name}-a-start`);
}
const settled = async (page: Page, name: string) => (await page.waitForTimeout(150), shot(page, name));

test('part 1: chapter 5 leads in, and the list is built', async ({ page }) => {
  const clean = watch(page);
  const done = { completed: true, beat: null };
  await startWith(page, { chapter: '5', chapters: { 1: done, 2: done, 3: done, 4: done, interlude: done, 5: done } });
  await page.getByRole('button', { name: /Slot 1/ }).click();
  await expect(page.locator('.detail h1')).toHaveText('Many cheap machines');
  await shot(page, '600-menu');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.waitForTimeout(1600);
  await shot(page, '601-open');
  await talk(page, 3);
  await start(page, '602-list');
  await quick(page);
  await tap(page, 'bakery', 'diary', 'mill');
  await testIt(page);
  await expect(said(page)).toContainText('not in the list');
  await settled(page, '602-list-b-failed');
  await tap(page, 'guide', 'club', 'watches', 'a1', 'a2', 'a3');
  await testIt(page);
  await expect(said(page)).toContainText('does not hold both');
  await tap(page, 'a3', 'a6');
  await passTest(page, 'A search index');
  await shot(page, '602-list-c-solved');
  await goOn(page);
  await start(page, '603-rank');
  await testIt(page);
  await expect(said(page)).toContainText('WATCHES is first');
  await tap(page, 'l0', 'l1', 'l2', 'l3', 'l4', 'l5', 'l6');
  await testIt(page);
  await expect(said(page)).toContainText('empty pages');
  await settled(page, '603-rank-b-failed');
  await tap(page, 'weigh');
  await passTest(page, 'Link ranking');
  await shot(page, '603-rank-c-solved');
  await goOn(page);
  await page.waitForTimeout(400);
  await shot(page, '604-found');
  clean();
});

test('part 2: dealing and dying', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'keep');
  await start(page, '605-deal');
  for (let i = 0; i < 12; i++) await tap(page, `m${i % 2}`);
  await testIt(page);
  await expect(said(page)).toContainText('still reading');
  await settled(page, '605-deal-b-failed');
  await page.getByRole('button', { name: 'Clear' }).click();
  // Pile: 2 1 3 6 2 4 1 3 5 2 4 3.
  for (const m of [1, 1, 1, 0, 2, 3, 2, 4, 5, 6, 6, 7]) await tap(page, `m${m}`);
  await passTest(page, 'Split and join');
  await shot(page, '605-deal-c-solved');
  await goOn(page);
  await start(page, '606-copies');
  await tap(page, 'go', 'go');
  await testIt(page);
  await expect(said(page)).toContainText('are gone');
  await settled(page, '606-copies-b-lost');
  await page.getByRole('button', { name: 'Clear' }).click();
  await tap(page, 'c4', 'go');
  await expect(page.locator('.panel .now')).toContainText('do not fit');
  await settled(page, '606-copies-b1-four');
  await tap(page, 'c3', 'go');
  await expect(page.locator('.panel .now')).toContainText('holds a copy');
  await settled(page, '606-copies-b2-waiting');
  await tap(page, 'm3', 'go');
  // Both pieces of the second machine's work find new readers.
  await tap(page, 'm4', 'm4');
  await passTest(page, 'Replication');
  await shot(page, '606-copies-c-solved');
  expect((await readSave(page)).parts.copies).toBe('own');
  clean();
});

test('part 3: the shelves, the end and the recap', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'install', { parts: { wordlist: 'own', copies: 'own' } });
  await page.waitForTimeout(300);
  await shot(page, '607-install-before');
  await talk(page, 1);
  await page.waitForTimeout(1800);
  await shot(page, '608-install-after');
  await talk(page, 3);
  await expect(page.getByRole('heading', { name: 'What we simplified' })).toBeVisible();
  await page.screenshot({ path: 'screenshots/609-codex.png', fullPage: true });
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /I've said it/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('.kicker')).toHaveText('Interlude complete');
  await shot(page, '610-end');
  await page.getByRole('button', { name: 'Recap questions' }).click();
  for (const right of [/The work can be shared/, /More copies survive more failures/, /Look first at what the search reads/]) {
    await page.getByRole('button', { name: right }).click();
    await page.locator('.tools .main').click();
  }
  await expect(page.getByRole('heading', { name: '3 of 3 on the first try' })).toBeVisible();
  expect((await readSave(page)).chapters.interlude2).toEqual({ completed: true, beat: null });
  clean();
});

test('every step of the interlude can be finished by Relay, also in a small window', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await page.setViewportSize({ width: 900, height: 700 });
  for (const [beat, title] of [
    ['find/interlude2.list', 'A search index'], ['find/interlude2.rank', 'Link ranking'], ['keep/interlude2.deal', 'Split and join'], ['keep/interlude2.copies', 'Replication'],
  ] as const) {
    await resume(page, beat);
    await page.waitForTimeout(150);
    await page.screenshot({ path: `screenshots/620-small-${beat.split('.')[1]}.png`, fullPage: true });
    for (let i = 0; i < 3; i++) await page.keyboard.press('h');
    await page.getByRole('button', { name: 'Finish it for me' }).click();
    await expect(page.locator('.strip .who')).toHaveText(title, { timeout: 20_000 });
  }
  clean();
});
