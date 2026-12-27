import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { RELEASE, goOn, readSave, resumeAt, shot, startWith, watch } from './helpers';

const V1 =
  '{"game":"sand-to-agents","version":1,"createdAt":"2026-12-24T00:00:00.000Z",' +
  '"updatedAt":"2026-12-24T00:00:00.000Z","started":true,' +
  '"chapters":{"1":{"completed":true}},"settings":{"sound":false}}';
const file = (text: string) => ({ name: 'save.json', mimeType: 'application/json', buffer: Buffer.from(text) });

test('three slots: export, import with a warning, erase', async ({ page }) => {
  const clean = watch(page);
  await page.goto(RELEASE);
  const slot = (n: number) => page.locator('.slot').nth(n - 1);
  await expect(slot(1)).toContainText('Empty');
  await shot(page, 'title');

  await slot(2).click();
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: 'Title screen' }).click();
  await expect(slot(2)).toContainText('Chapter 1: The switch that switches');
  await expect(slot(2)).toContainText('Last played');
  await expect(slot(1)).toContainText('Empty');

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export' }).click();
  const text = readFileSync(await (await download).path(), 'utf8');
  expect(JSON.parse(text).version).toBe(2);

  const picker = page.locator('input[type=file]');
  await picker.setInputFiles(file('garbage'));
  await expect(page.locator('.message')).toHaveText('That file is not a save for this game.');
  await picker.setInputFiles(file(V1));
  await shot(page, '60-import');
  await page.getByRole('button', { name: 'Slot 2: Chapter 1' }).click();
  await expect(page.getByRole('heading', { name: 'Replace slot 2?' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  expect((await readSave(page, 2)).settings.sound).toBe(true);
  await picker.setInputFiles(file(V1));
  await page.getByRole('button', { name: 'Slot 3: Empty' }).click();
  await expect(page.locator('.message')).toHaveText('Save imported into slot 3.');
  await shot(page, '61-slots');

  await page.getByRole('button', { name: 'Erase' }).first().click();
  await page.getByRole('button', { name: 'Erase it' }).click();
  await expect(slot(2)).toContainText('Empty');
  await expect(slot(3)).toContainText('Chapter 1');
  clean();
});

test('a version 1 save moves into slot 1, and a damaged one is kept', async ({ page }) => {
  const clean = watch(page);
  await page.goto(RELEASE);
  await page.evaluate((v1) => {
    localStorage.clear();
    localStorage.setItem('sand-to-agents:save', v1);
    localStorage.setItem('sand-to-agents:slot:2', '{broken');
  }, V1);
  await page.reload();
  await expect(page.locator('.slot').nth(1)).toContainText('Damaged save');
  expect(await page.evaluate(() => localStorage.getItem('sand-to-agents:backup:2'))).toBe('{broken');
  await page.locator('.slot').first().click();
  await expect(page.locator('.eras li').first()).toContainText('Complete');
  // A finished chapter 1 opens the menu at chapter 2.
  await expect(page.locator('.eras [aria-current]')).toContainText('The machine that remembers');
  clean();
});

test('small windows stay usable', async ({ page }) => {
  const clean = watch(page);
  await page.setViewportSize({ width: 390, height: 780 });
  await resumeAt(page, 'gates');
  await shot(page, '70-narrow');
  const wide = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(wide).toBeLessThanOrEqual(390);
  clean();
});

test('works with reduced motion', async ({ page }) => {
  const clean = watch(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await resumeAt(page, 'install');
  await page.getByRole('button', { name: 'Fit the adder' }).click();
  await expect(page.locator('.strip .words')).toHaveText('I can add. What was the first number?');
  await expect(page.locator('.strip .unread')).toHaveText('');
  await page.waitForTimeout(100);
  await shot(page, '71-reduced');
  clean();
});

test('a second tab with newer progress is never overwritten', async ({ page, context }) => {
  const save = { chapter: '8', chapters: { 8: { completed: false, beat: 'loop/8.loop' } } };
  await startWith(page, save);
  const other = await context.newPage();
  await other.goto(RELEASE);
  const open = async (p: typeof page) => {
    await p.bringToFront();
    await p.getByRole('button', { name: /Slot 1/ }).click();
    await p.getByRole('button', { name: 'Continue' }).click();
  };
  await open(page);
  await expect(page.locator('.panel h1')).toBeVisible();
  await open(other);
  await other.locator('.stage [data-id="request-tools"]').click();
  const kept = (await readSave(other)).creations['8.loop'];
  expect(kept).toBeDefined();
  // The tab that was left behind stands aside, writes nothing, and can fetch the newer game.
  await page.bringToFront();
  await expect(page.getByRole('heading', { name: 'This game is open in another tab' })).toBeVisible();
  await page.screenshot({ path: 'screenshots/950-two-tabs.png' });
  expect((await readSave(page)).creations['8.loop']).toEqual(kept);
  await page.getByRole('button', { name: 'Load the newer game' }).click();
  await expect(page.getByRole('button', { name: /Slot 1/ })).toBeVisible();
  expect((await readSave(page)).creations['8.loop']).toEqual(kept);
});

test('the next step keeps a keyboard player on the board', async ({ page }) => {
  await startWith(page, { chapter: '8', chapters: { 8: { completed: false, beat: 'loop/8.loop' } } });
  await page.getByRole('button', { name: /Slot 1/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.locator('.stage [data-id="request-tools"]').click();
  await page.locator('.stage [data-id="result-window"]').click();
  await page.locator('.stage [data-id="answer-customer"]').click();
  await page.keyboard.press('t');
  await goOn(page);
  await expect(page.locator('.panel h1')).toHaveText('Know when to stop');
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement?.closest('.stage') !== null)).toBe(true);
});

test('a small window keeps Test in sight', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 600 });
  await startWith(page, { chapter: '8', chapters: { 8: { completed: false, beat: 'loop/8.stop' } } });
  await page.getByRole('button', { name: /Slot 1/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('.panel .main')).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: 'screenshots/951-small.png' });
});

test('the published copy explains saves, offers a download, and helps phones', async ({ page }) => {
  await page.goto(RELEASE);
  await expect(page.getByRole('link', { name: 'Download to play offline' })).toHaveCount(0);
  const server = createServer((_, reply) => reply.setHeader('content-type', 'text/html').end(readFileSync(new URL(RELEASE))));
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  await page.goto(`http://127.0.0.1:${(server.address() as AddressInfo).port}/play/`);
  await expect(page.getByText('Your game saves in this browser')).toBeVisible();
  await expect(page.getByText('Turn it sideways')).toBeHidden();
  await shot(page, '980-online');
  const saving = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download to play offline' }).click();
  const file = await saving;
  expect(file.suggestedFilename()).toBe('from-switches-to-agents.html');
  expect(readFileSync((await file.path())!, 'utf8')).toBe(readFileSync(new URL(RELEASE), 'utf8'));
  await page.setViewportSize({ width: 390, height: 760 });
  await expect(page.getByText('Turn it sideways')).toBeVisible();
  await shot(page, '981-online-phone');
  server.closeAllConnections();
  server.close();
});
