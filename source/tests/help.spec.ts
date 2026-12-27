import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readSave, resumeAt, shot, watch } from './helpers';

/** Lets the game's clock run, one second at a time, without waiting for real. */
async function quiet(page: Page, seconds: number): Promise<void> {
  for (let i = 0; i < seconds; i++) await page.clock.fastForward(1000);
}

test('a puzzle can be wired and tested with the keyboard alone', async ({ page }) => {
  const clean = watch(page);
  await resumeAt(page, 'lamp');
  const status = page.locator('.board [aria-live]');
  const go = async (id: string) => {
    // Arrow keys reach everything, starting from the board's one tab stop.
    for (let i = 0; i < 12; i++) {
      const [now, x, y, tx, ty] = await page.evaluate((target) => {
        const a = document.activeElement as HTMLElement;
        const t = document.querySelector<HTMLElement>(`[data-id="${target}"]`)!;
        const mid = (e: HTMLElement) => [e.offsetLeft + e.offsetWidth / 2, e.offsetTop + e.offsetHeight / 2] as const;
        return [a.dataset.id, ...mid(a), ...mid(t)] as const;
      }, id);
      if (now === id) return;
      const [dx, dy] = [tx - x, ty - y];
      await page.keyboard.press(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : dy > 0 ? 'ArrowDown' : 'ArrowUp');
    }
    throw new Error(`Could not reach ${id}`);
  };
  await page.locator('.board button[tabindex="0"]').focus();
  for (const [from, to] of [['battery.plus', 'S.a'], ['S.b', 'lamp.a'], ['lamp.b', 'battery.minus']] as const) {
    await go(from);
    await page.keyboard.press('Enter');
    await expect(status).toContainText('Wire started');
    await go(to);
    await page.keyboard.press('Enter');
    await expect(status).toContainText('Joined');
  }
  await page.keyboard.press('Delete');
  await expect(status).toContainText('Cut the wire');
  await page.keyboard.press('z');
  await expect(status).toContainText('Undone');
  await go('S');
  await page.keyboard.press('Space');
  await expect(page.getByRole('switch', { name: 'Switch' })).toBeChecked();
  await expect(status).toContainText('Lamp on');
  await shot(page, '50-keyboard');
  await page.keyboard.press('t');
  await expect(page.locator('.strip .who')).toHaveText('A circuit', { timeout: 10_000 });
  await expect(page.getByRole('button', { name: 'Next' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('.step')).toContainText('Step 2 of 2');
  await expect(page.locator('.panel h1')).toHaveText('Light the big sign');
  clean();
});

test('three hints on request, then Finish it for me', async ({ page }) => {
  const clean = watch(page);
  await resumeAt(page, 'gates');
  const finish = page.getByRole('button', { name: 'Finish it for me' });
  await expect(page.locator('.hints li')).toHaveCount(0);
  await expect(finish).toBeHidden();
  await page.getByRole('button', { name: 'Hint 1 of 3' }).click();
  await page.keyboard.press('h');
  await page.getByRole('button', { name: 'Hint 3 of 3' }).click();
  await expect(page.locator('.hints li')).toHaveCount(3);
  await shot(page, '51-hints');
  await finish.click();
  await expect(page.locator('.strip .who')).toHaveText('Both: AND', { timeout: 15_000 });
  await shot(page, '52-finished');
  const save = await readSave(page);
  expect(save.puzzles['1.and']).toEqual({ solved: false, skipped: true, hints: 3 });
  expect(save.creations['1.and']).toBeUndefined();
  expect(save.chapters['1'].beat).toBe('gates/1.or');
  clean();
});

test('Relay offers a hint after two quiet minutes, and can be told to stop', async ({ page }) => {
  const clean = watch(page);
  await page.clock.install();
  await resumeAt(page, 'gates');
  const offer = page.getByRole('button', { name: 'Show a hint' });
  await quiet(page, 115);
  await expect(offer).toBeHidden();
  await quiet(page, 8);
  await expect(offer).toBeVisible();
  await shot(page, '53-offer');
  await page.getByRole('button', { name: 'Not now' }).click();
  await quiet(page, 125);
  await page.getByRole('button', { name: "Don't offer again" }).click();
  await quiet(page, 200);
  await expect(offer).toBeHidden();
  expect((await readSave(page)).settings.hintOffers).toBe(false);

  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByLabel(/Relay may offer/)).not.toBeChecked();
  await shot(page, '54-settings');
  clean();
});
