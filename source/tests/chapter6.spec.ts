import { expect, test, type Page } from '@playwright/test';
import { goOn, passTest, readSave, resumeAt, shot, startWith, talk, watch } from './helpers';

const resume = (page: Page, beat: string, save: Record<string, unknown> = {}) => resumeAt(page, beat, save, '6');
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
/** A failure: press the main button, read what went wrong, and picture it. */
async function fails(page: Page, words: string, name: string): Promise<void> {
  await testIt(page);
  await expect(said(page)).toContainText(words, { timeout: 15_000 });
  await settled(page, name);
}
async function solved(page: Page, title: string, name: string): Promise<void> {
  await passTest(page, title);
  await settled(page, name);
}

test('part 1: the 2004 interlude leads in, and the order book is tidied', async ({ page }) => {
  const clean = watch(page);
  const done = { completed: true, beat: null };
  await startWith(page, { chapter: 'interlude2', chapters: { 1: done, 2: done, 3: done, 4: done, interlude: done, 5: done, interlude2: done } });
  await page.getByRole('button', { name: /Slot 1/ }).click();
  await expect(page.locator('.detail h1')).toHaveText('Everyone at once');
  await shot(page, '600-menu');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await shot(page, '601-card');
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.waitForTimeout(1500);
  await shot(page, '602-open');
  await talk(page, 3);
  await quick(page);
  await start(page, '603-tables');
  await fails(page, 'written 3 times', '603-tables-b-repeat');
  await tap(page, 'day', 'address', 'price', 'price');
  await fails(page, 'room for one', '603-tables-b2-clash');
  await tap(page, 'day', 'day');
  await solved(page, 'Linked tables', '603-tables-c-solved');
  await goOn(page);
  await start(page, '604-index');
  await fails(page, 'all 40,000', '604-index-b-failed');
  await tap(page, 'customer', 'day', 'cake');
  await fails(page, 'Nobody searches', '604-index-b2-idle');
  await tap(page, 'cake');
  await solved(page, 'An index', '604-index-c-solved');
  expect((await readSave(page)).parts.tables).toBe('own');
  clean();
});

test('part 2: the search box is broken, then closed', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'form');
  await start(page, '605-inject');
  await tap(page, 't-quote');
  await fails(page, 'quote is left open', '605-inject-b-failed');
  await tap(page, 't-or', 't-quote', 't-a', 't-quote', 't-equals', 't-quote', 't-a');
  await expect(page.locator('input.typed')).toHaveValue("FINCH' OR 'A' = 'A");
  await solved(page, 'SQL injection', '605-inject-c-solved');
  await goOn(page);
  await start(page, '606-bind');
  await fails(page, 'saw other', '606-bind-b-failed');
  await tap(page, 'laid-read', 'laid-put', 'card-strip', 'card-read', 'card-put');
  await fails(page, "Mr. O'Brien", '606-bind-b2-stripped');
  await tap(page, 'laid-strip');
  await solved(page, 'Parameters', '606-bind-c-solved');
  expect((await readSave(page)).parts.bound).toBe('own');
  clean();
});

test('part 3: the box and the rush', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'more', { parts: { monitor: 'own', copies: 'own' } });
  await start(page, '607-pack');
  await tap(page, 'code', 'settings', 'password');
  await fails(page, 'old library', '607-pack-b-failed');
  await tap(page, 'library');
  await fails(page, 'password', '607-pack-b2-password');
  await tap(page, 'password', 'system');
  await fails(page, '40 seconds', '607-pack-b3-system');
  await tap(page, 'system');
  await solved(page, 'A container', '607-pack-c-solved');
  await goOn(page);
  await start(page, '608-rush');
  await tap(page, 'more0', 'more0', 'more0');
  await fails(page, 'sat idle', '608-rush-b-first');
  await tap(page, 'door', 'less0', 'more1', 'more1', 'more1', 'more2', 'more2', 'more2');
  await fails(page, 'kept sending', '608-rush-b2-dead');
  await tap(page, 'checks');
  await solved(page, 'A load balancer', '608-rush-c-solved');
  expect((await readSave(page)).parts.fleet).toBe('own');
  clean();
});

test('part 4: one door for apps, and a safe retry', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'pocket', { parts: { packets: 'own' } });
  await start(page, '609-api');
  await fails(page, 'password', '609-api-b-failed');
  await tap(page, 'phone', 'web');
  await fails(page, 'never updated', '609-api-b2-old');
  await tap(page, 'rule');
  await fails(page, 'drift apart', '609-api-b3-both');
  await tap(page, 'rule');
  await solved(page, 'An API', '609-api-c-solved');
  await goOn(page);
  await start(page, '610-retry');
  await fails(page, 'no cake', '610-retry-b-failed');
  await tap(page, 'again');
  await fails(page, 'still waiting', '610-retry-b3-waits');
  await tap(page, 'again');
  await fails(page, 'cakes and pays', '610-retry-b2-double');
  await tap(page, 'same', 'remembers');
  await solved(page, 'Safe to retry', '610-retry-c-solved');
  clean();
});

test('part 5: who is calling, and what may they do', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'who');
  await start(page, '611-login');
  await fails(page, 'prankster', '611-login-b-failed');
  await tap(page, 'proof-daily', 'kept-salted');
  await fails(page, 'locked out', '611-login-b3-daily');
  await tap(page, 'proof-code', 'kept-hashed');
  await fails(page, 'same scramble', '611-login-b2-hashed');
  await tap(page, 'kept-salted');
  await solved(page, 'Authentication', '611-login-c-solved');
  await goOn(page);
  await start(page, '612-roles');
  await tap(page, 'customer-own', 'baker-orders', 'driver-addresses', 'driver-delivered', 'manager-orders', 'manager-prices');
  await fails(page, 'cannot pay refunds', '612-roles-b-missing');
  await tap(page, 'manager-refunds', 'driver-refunds');
  await fails(page, 'empty the till', '612-roles-b2-extra');
  await tap(page, 'driver-refunds');
  await solved(page, 'Authorization', '612-roles-c-solved');
  expect((await readSave(page)).parts.roles).toBe('own');
  clean();
});

test('part 6: a key for the delivery firm', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'friend');
  await start(page, '613-share');
  await tap(page, 'password');
  await fails(page, 'your password', '613-share-b-failed');
  await tap(page, 'password', 'visit', 'consent');
  await fails(page, 'who you are', '613-share-b2-early');
  await tap(page, 'consent', 'login', 'consent', 'token', 'use');
  await solved(page, 'Delegated access', '613-share-c-solved');
  await goOn(page);
  await start(page, '614-key');
  await fails(page, 'also', '614-key-b-failed');
  await tap(page, 'scope-orders', 'scope-change', 'scope-refunds', 'life-hour', 'cancel');
  await fails(page, 'after an hour', '614-key-b2-short');
  await tap(page, 'life-shift');
  await solved(page, 'A narrow key', '614-key-c-solved');
  expect((await readSave(page)).parts.keys).toBe('own');
  clean();
});

test('part 7: opening the doors, the end and the recap', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'install', { parts: { tables: 'own', bound: 'own', fleet: 'own', api: 'own', retry: 'own', roles: 'ready-made', keys: 'own' } });
  await page.waitForTimeout(300);
  await shot(page, '615-install-before');
  await talk(page, 1);
  await page.waitForTimeout(700);
  await shot(page, '616-install-during');
  await page.waitForTimeout(1500);
  await shot(page, '617-install-after');
  await talk(page, 3);
  await expect(page.getByRole('heading', { name: 'What we simplified' })).toBeVisible();
  await page.screenshot({ path: 'screenshots/618-codex.png', fullPage: true });
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /I've said it/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('.kicker')).toHaveText('Chapter 6 complete');
  await shot(page, '619-end');
  await page.getByRole('button', { name: 'Recap questions' }).click();
  for (const right of [/Logging in proves who you are/, /Virtual machines, or containers inside them/, /send it with the same key|Send it with the same key/, /It breaks honest names/]) {
    await page.getByRole('button', { name: right }).click();
    await page.locator('.tools .main').click();
  }
  await expect(page.getByRole('heading', { name: '4 of 4 on the first try' })).toBeVisible();
  expect((await readSave(page)).chapters['6']).toEqual({ completed: true, beat: null });
  clean();
});

test('part 8: the two challenges', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await startWith(page, { chapter: '6', chapters: { 6: { completed: true, beat: null } } });
  await page.getByRole('button', { name: /Slot 1/ }).click();
  await page.getByRole('button', { name: /6\. Everyone at once/ }).click();
  await page.getByRole('button', { name: /Challenge: The last cake/ }).click();
  await start(page, '620-cake');
  await fails(page, 'Two orders', '620-cake-b-failed');
  await tap(page, 'locks');
  await fails(page, 'lock let go', '620-cake-b2-lock');
  await tap(page, 'locks', 'locks', 'wrapped');
  await fails(page, 'all or nothing', '620-cake-b3-wrapped');
  await tap(page, 'locks');
  await fails(page, 'Lock less', '620-cake-b4-shop');
  await tap(page, 'locks');
  await solved(page, 'Transaction and lock', '620-cake-c-solved');
  await page.getByRole('button', { name: 'Back to menu' }).click();
  await page.getByRole('button', { name: /6\. Everyone at once/ }).click();
  await page.getByRole('button', { name: /Challenge: The master key/ }).click();
  await start(page, '621-master');
  await fails(page, 'can no longer', '621-master-b-failed');
  await tap(page, 'website-menu', 'website-add', 'till-add', 'till-menu', 'till-refund', 'backup-read', 'wheels-addresses', 'wheels-prices');
  await fails(page, '3 am', '621-master-b2-stranger');
  await tap(page, 'wheels-prices');
  await solved(page, 'Rights from evidence', '621-master-c-solved');
  clean();
});

test('every step of chapter 6 can be finished by Relay, also in a small window', async ({ page }) => {
  test.setTimeout(120_000);
  const clean = watch(page);
  await quick(page);
  await page.setViewportSize({ width: 900, height: 700 });
  for (const [beat, title] of [
    ['book/6.tables', 'Linked tables'], ['book/6.index', 'An index'], ['form/6.inject', 'SQL injection'], ['form/6.bind', 'Parameters'],
    ['more/6.pack', 'A container'], ['more/6.balance', 'A load balancer'], ['pocket/6.api', 'An API'], ['pocket/6.retry', 'Safe to retry'],
    ['who/6.login', 'Authentication'], ['who/6.roles', 'Authorization'], ['friend/6.share', 'Delegated access'], ['friend/6.key', 'A narrow key'],
  ] as const) {
    await resume(page, beat);
    await page.waitForTimeout(150);
    await page.screenshot({ path: `screenshots/630-small-${beat.split('.')[1]}.png`, fullPage: true });
    // Every step starts in a state that fails, so the failure can be seen small too.
    await testIt(page);
    await expect(page.locator('.strip .who')).toHaveText('Relay');
    await expect(page.locator('.panel .main')).toBeEnabled({ timeout: 15_000 });
    await page.screenshot({ path: `screenshots/630-small-${beat.split('.')[1]}-b-failed.png`, fullPage: true });
    for (let i = 0; i < 3; i++) await page.keyboard.press('h');
    await page.getByRole('button', { name: 'Finish it for me' }).click();
    await expect(page.locator('.strip .who')).toHaveText(title, { timeout: 20_000 });
    await page.screenshot({ path: `screenshots/630-small-${beat.split('.')[1]}-c-solved.png`, fullPage: true });
  }
  clean();
});

test('chapter 6 works by keyboard alone', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'pocket');
  const press = async (id: string) => {
    await page.locator(`.stage [data-id="${id}"]`).focus();
    await page.keyboard.press('Space');
  };
  for (const id of ['phone', 'web', 'rule', 'rule']) await press(id);
  await page.keyboard.press('t');
  await expect(page.locator('.strip .who')).toHaveText('An API', { timeout: 10_000 });
  clean();
});
