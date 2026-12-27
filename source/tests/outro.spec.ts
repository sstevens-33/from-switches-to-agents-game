import { expect, test, type Page } from '@playwright/test';
import { RELEASE, readSave, shot, startWith, talk, watch } from './helpers';

const said = (page: Page) => page.locator('.strip [role=status]');
const resume = async (page: Page) => {
  await startWith(page, { chapter: '9', chapters: { 9: { completed: false, beat: 'outro' } }, parts: { rules: 'own', loop: 'own', model: 'ready-made', cpu: 'own', nand: 'own' } });
  await page.getByRole('button', { name: /Slot 1/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
};

test('the ending plays by itself after one press', async ({ page }) => {
  const clean = watch(page);
  await resume(page);
  await expect(said(page)).toContainText('is my radio ready');
  await shot(page, '960-ask');
  await talk(page, 1);
  await page.waitForTimeout(300);
  await shot(page, '961-press');
  // A click on the picture must not press the switch.
  await page.locator('.stage').click();
  await page.locator('.stage').click();
  await page.getByRole('button', { name: 'Press the switch' }).click();
  await page.waitForTimeout(450);
  await shot(page, '962-pressed');
  await expect(said(page)).toContainText('rules outside me');
  await page.waitForTimeout(500);
  await shot(page, '963-falling');
  // It waits for a slow reader.
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.waitForTimeout(7000);
  await expect(said(page)).toContainText('rules outside me');
  await page.getByRole('button', { name: 'Keep going' }).click();
  const stops = ['use a tool', 'each next word', 'many copies', 'An index', 'packets', 'on a chip', 'operating system', 'A compiler', 'fetches one', 'made of switches'];
  for (const [i, words] of stops.entries()) {
    // The first and last floors go by themselves; Next hurries the others.
    await expect(said(page)).toContainText(words, { timeout: 15_000 });
    await page.waitForTimeout(1500);
    await shot(page, `964-stop-${i}`);
    if (i > 0 && i < stops.length - 1) await talk(page, 1);
  }
  await expect(said(page)).toContainText('One switch, one lamp', { timeout: 20_000 });
  await page.waitForTimeout(3000);
  await shot(page, '965-lamp');
  // The quiet moment lasts as long as the player likes.
  await page.getByRole('button', { name: 'Next' }).click();
  await page.waitForTimeout(1500);
  await shot(page, '966-climb');
  await expect(said(page)).toContainText('mended and tested');
  await talk(page, 2);
  await page.waitForTimeout(400);
  await shot(page, '967-evening');
  await talk(page, 1);
  await page.getByRole('button', { name: 'Light the lamp' }).click();
  await page.getByRole('button', { name: 'Light the lamp' }).click({ timeout: 1000 }).catch(() => {});
  await page.waitForTimeout(1200);
  await shot(page, '968-lit');
  await talk(page, 2);
  await expect(page.getByRole('heading', { name: 'Built by you, 1937 to today: 4 parts' })).toBeVisible();
  await page.waitForTimeout(1800);
  await shot(page, '969-end');
  expect((await readSave(page)).chapters['9']).toEqual({ completed: true, beat: null });
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('.page h1')).toHaveText('Thank you for playing');
  await page.screenshot({ path: 'screenshots/970-after.png', fullPage: true });
  clean();
});

test('the ending can be skipped, and watched again from the menu', async ({ page }) => {
  const clean = watch(page);
  await resume(page);
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Back to menu' }).click();
  await page.getByRole('button', { name: /The ending/ }).click();
  await expect(said(page)).toContainText('is my radio ready');
  await page.locator('.top').getByRole('button', { name: 'Menu' }).click();
  await expect(page.locator('.detail h1')).toHaveText('The off switch');
  clean();
});

test('the ending works without motion, by keyboard, in a small window', async ({ page }) => {
  const clean = watch(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 900, height: 600 });
  await resume(page);
  const end = page.getByRole('heading', { name: /Built by you/ });
  for (let i = 0; i < 25 && !(await end.isVisible()); i++) {
    if (i === 5) await shot(page, '971-small');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(60);
  }
  await expect(end).toBeVisible();
  await shot(page, '972-small-end');
  await page.keyboard.press('Enter');
  await expect(page.locator('.page h1')).toHaveText('Thank you for playing');
  clean();
});

test('nobody sees the ending in the menu before reaching it', async ({ page }) => {
  await page.goto(RELEASE);
  await startWith(page, { chapter: '9', chapters: { 9: { completed: false, beat: 'night' } } });
  await page.getByRole('button', { name: /Slot 1/ }).click();
  await expect(page.locator('.detail h1')).toHaveText('The off switch');
  await expect(page.getByRole('button', { name: /The ending/ })).toHaveCount(0);
});
