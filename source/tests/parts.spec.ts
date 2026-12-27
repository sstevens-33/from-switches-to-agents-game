import { expect, test, type Page } from '@playwright/test';
import { drag, meet, readSave, resumeAt, shot, watch } from './helpers';

/** Points at a spot on the board, given in its own 320 by 180 pixels. */
async function pointAt(page: Page, x: number, y: number): Promise<void> {
  const box = (await page.locator('.stage .board').boundingBox())!;
  await page.mouse.move(box.x + (x / 320) * box.width, box.y + (y / 180) * box.height);
}

test('a saved game at the relay meets the coil first, and any part can be asked about', async ({ page }) => {
  const clean = watch(page);
  // One hint used and one wire drawn, as saved before parts were introduced.
  const mine = { wires: [['battery.plus', 'S.a']] };
  await resumeAt(page, 'lamp/1.relay', {
    puzzles: { '1.relay': { solved: false, skipped: false, hints: 1 } },
    creations: { '1.relay': mine },
  });
  const said = page.locator('.strip [role=status]');
  const tip = page.locator('.stage .tip');
  const testIt = page.locator('.panel .main');
  await expect(said).toContainText('coil of wire');
  await expect(testIt).toBeDisabled();
  await meet(page, 'Send current');
  await expect(said).toContainText('pulls the arm onto ON');
  // The demonstration never reaches the save.
  expect((await readSave(page)).creations['1.relay']).toEqual(mine);
  await meet(page, 'My turn');
  await expect(testIt).toBeEnabled();
  await expect(said).toContainText('far more current');

  await pointAt(page, 164, 79);
  await expect(tip).toContainText('Magnet switch');
  await expect(tip).toContainText('makes the coil a magnet');
  await page.waitForTimeout(100);
  await shot(page, '54-point-part');
  await pointAt(page, 148, 92);
  await expect(tip).toContainText('No wire yet');
  await pointAt(page, 220, 104);
  await expect(tip).toContainText('Wire');
  await expect(tip).toContainText('This wire stays');
  await pointAt(page, 300, 160);
  await expect(tip).toBeHidden();

  // By keyboard, and as a list.
  await page.keyboard.press('w');
  const list = page.locator('dialog');
  await expect(list.locator('.bench li')).toHaveCount(4);
  await expect(list).toContainText('far more current');
  await page.waitForTimeout(200);
  await shot(page, '55-bench');
  await list.getByRole('button', { name: 'Close' }).click();

  // None of that was a hint, and the player's wire is still there.
  await expect(page.locator('.hints li')).toHaveCount(1);
  expect((await readSave(page)).puzzles['1.relay'].hints).toBe(1);
  expect((await readSave(page)).creations['1.relay']).toEqual(mine);

  // The tip comes back after Ida has said something else.
  await testIt.click();
  await expect(said).not.toContainText('far more current');
  await page.getByRole('button', { name: 'Show the tip again' }).click();
  await expect(said).toContainText('far more current');
  await drag(page, ['S.b', 'R.coilA']);
  clean();
});

test('parts explain themselves to the keyboard', async ({ page }) => {
  const clean = watch(page);
  await resumeAt(page, 'gates/1.not');
  await page.locator('.board button[tabindex="0"]').focus();
  const tip = page.locator('.stage .tip');
  const met = new Set<string>();
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowRight', 'ArrowRight']) {
    await page.keyboard.press(key);
    await expect(tip).toBeVisible();
    met.add((await tip.locator('strong').textContent())!);
  }
  expect(met.size).toBeGreaterThan(3);
  await page.keyboard.press('Escape');
  await expect(tip).toBeHidden();
  clean();
});

test('pop-up descriptions can be turned off and on in Settings', async ({ page }) => {
  const clean = watch(page);
  const tip = page.locator('.stage .tip');
  const setting = page.getByLabel(/pop-up descriptions/);
  const toggle = async () => {
    await page.getByRole('button', { name: 'Settings' }).click();
    await setting.click();
    await page.waitForTimeout(200);
    await shot(page, '56-settings-tips');
    await page.getByRole('button', { name: 'Close' }).click();
  };
  // A save from before this setting existed starts with them on.
  await resumeAt(page, 'gates', { settings: { sound: false, hintOffers: true, instantText: false } });
  await pointAt(page, 90, 75);
  await expect(tip).toBeVisible();
  await toggle();
  expect((await readSave(page)).settings).toEqual({ sound: false, hintOffers: true, instantText: false, partTips: false });

  // Off stays off after a reload. The list still explains everything.
  await page.reload();
  await page.getByRole('button', { name: /Slot 1/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await pointAt(page, 90, 75);
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(100);
  await expect(tip).toBeHidden();
  await page.getByRole('button', { name: "What's this?" }).click();
  await expect(page.locator('dialog .bench li').first()).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();

  await toggle();
  await pointAt(page, 92, 76);
  await expect(tip).toBeVisible();
  clean();
});
