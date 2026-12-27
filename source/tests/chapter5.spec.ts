import { expect, test, type Page } from '@playwright/test';
import { goOn, passTest, readSave, resumeAt, shot, startWith, talk, watch } from './helpers';

const resume = (page: Page, beat: string, save: Record<string, unknown> = {}) => resumeAt(page, beat, save, '5');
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

test('part 1: the interlude leads in, and the order is packed', async ({ page }) => {
  const clean = watch(page);
  const done = { completed: true, beat: null };
  await startWith(page, { chapter: 'interlude', chapters: { 1: done, 2: done, 3: done, 4: done, interlude: done }, parts: { chip: 'own', events: 'own' } });
  await page.getByRole('button', { name: /Slot 1/ }).click();
  await expect(page.locator('.detail h1')).toHaveText('The wire outside');
  await shot(page, '500-menu');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await shot(page, '501-card');
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.waitForTimeout(1300);
  await shot(page, '502-open');
  await talk(page, 3);
  await start(page, '503-cut');
  await quick(page);
  await testIt(page);
  await expect(said(page)).toContainText('longer than 8');
  await settled(page, '503-cut-b-long');
  await tap(page, 'cut8', 'cut16', 'cut24', 'cut32', 'to');
  await testIt(page);
  await expect(said(page)).toContainText('overtook');
  await settled(page, '503-cut-b2-scrambled');
  await tap(page, 'number');
  await testIt(page);
  await expect(said(page)).toContainText('one more');
  await tap(page, 'total');
  await passTest(page, 'Packets');
  await shot(page, '503-cut-c-solved');
  clean();
});

test('part 2: resending by hand', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'packets/5.resend', { parts: { scheduler: 'own' } });
  await start(page, '504-resend');
  await tap(page, 'p0', 'p1', 'p2', 'p3');
  await testIt(page);
  await expect(said(page)).toContainText('No "got it"');
  await settled(page, '504-resend-b-failed');
  await tap(page, 'wait', 'wait', 'wait', 'wait', 'p1', 'p2');
  for (let i = 0; i < 6; i++) await tap(page, 'wait');
  await passTest(page, 'Acknowledge and resend');
  await shot(page, '504-resend-c-solved');
  await goOn(page);
  await page.waitForTimeout(300);
  await shot(page, '505-whole');
  expect((await readSave(page)).parts.packets).toBe('own');
  clean();
});

test('part 3: the name and the roads', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'address');
  await start(page, '506-lookup');
  await tap(page, 'penn');
  await expect(page.locator('.panel .now')).toContainText('no number');
  await tap(page, 'root', 'example', 'penn', 'send', 'root', 'example', 'penn', 'send', 'root', 'example', 'penn', 'send');
  await testIt(page);
  await expect(said(page)).toContainText('9 questions');
  await settled(page, '506-lookup-b-failed');
  await page.getByRole('button', { name: 'Clear' }).click();
  await tap(page, 'keep', 'root', 'example', 'penn', 'send', 'send', 'send');
  await passTest(page, 'The name system');
  await shot(page, '506-lookup-c-solved');
  await goOn(page);
  await start(page, '507-route');
  await tap(page, 'S', 'A', 'A', 'B', 'C', 'C', 'D');
  await testIt(page);
  await expect(said(page)).toContainText('parcel');
  await settled(page, '507-route-b-failed');
  await page.getByRole('button', { name: 'Clear' }).click();
  // Each press turns the signpost to the next neighbour.
  await tap(page, 'S', 'A', 'A', 'A', 'B', 'B', 'B', 'C', 'C', 'C', 'D', 'D', 'D');
  await settled(page, '507-route-b2-half');
  await page.getByRole('button', { name: 'Clear' }).click();
  clean();
});

test('part 4: a key and a certificate', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'secret');
  await start(page, '508-key');
  await tap(page, 's6', 'secret', 'sent', 'hers', 'base', 'secret', 'times');
  await testIt(page);
  await expect(said(page)).toContainText('Eve wrote down');
  await settled(page, '508-key-b-told');
  await tap(page, 'mine', 'sent', 'mine', 'base');
  await testIt(page);
  await expect(said(page)).toContainText('cannot open');
  await settled(page, '508-key-b2-differ');
  await tap(page, 'hers', 'base');
  await passTest(page, 'Key exchange');
  await shot(page, '508-key-c-solved');
  await goOn(page);
  await start(page, '509-check');
  await tap(page, 'name');
  await testIt(page);
  await expect(said(page)).toContainText('got in');
  await settled(page, '509-check-b-failed');
  await tap(page, 'signer', 'date', 'proof', 'polite', 'line');
  await testIt(page);
  await expect(said(page)).toContainText('the real May');
  await settled(page, '509-check-b2-turned-away');
  await tap(page, 'polite', 'line');
  await passTest(page, 'A certificate');
  await shot(page, '509-check-c-solved');
  expect((await readSave(page)).parts.secure).toBe('own');
  clean();
});

test('part 5: requests and the two ends', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'ask', { parts: { events: 'own' } });
  await start(page, '510-request');
  await tap(page, 'DELETE', '/orders', 'body-none', 'send');
  await expect(page.locator('.panel .now')).toContainText('405');
  await settled(page, '510-request-b-failed');
  await tap(page, 'GET', '/menu', 'send');
  await expect(page.locator('.panel .now')).toContainText('200');
  await tap(page, 'job-order', 'POST', '/orders', 'body-order', 'send');
  await expect(page.locator('.panel .now')).toContainText('201');
  await passTest(page, 'HTTP');
  await shot(page, '510-request-c-solved');
  await goOn(page);
  await start(page, '511-split');
  for (const id of ['layout', 'total', 'empty', 'price', 'stock', 'book']) await tap(page, id);
  await testIt(page);
  await expect(said(page)).toContainText('penny');
  await settled(page, '511-split-b-failed');
  await tap(page, 'price', 'stock', 'book');
  await passTest(page, 'Client and server');
  await shot(page, '511-split-c-solved');
  clean();
});

test('part 6: a road that survives a cut', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  const signs = { S: { main: 'A', spare: 'B' }, A: { main: 'C', spare: 'B' }, B: { main: 'D', spare: 'A' }, C: { main: 'M', spare: null }, D: { main: 'M', spare: 'C' } };
  await resume(page, 'address/5.route', { creations: { '5.route': { signs } } });
  await testIt(page);
  await expect(said(page)).toContainText('C to May');
  await settled(page, '507-route-b3-cut');
  await tap(page, 'spare', 'C', 'C');
  await passTest(page, 'Routing');
  await shot(page, '507-route-c-solved');
  clean();
});

test('part 7: plugging in, the end and the recap', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'install', { parts: { packets: 'own', names: 'own', secure: 'ready-made', webapp: 'own' } });
  await page.waitForTimeout(300);
  await shot(page, '512-install-before');
  await talk(page, 1);
  await page.waitForTimeout(600);
  await shot(page, '513-install-during');
  await page.waitForTimeout(1200);
  await shot(page, '514-install-after');
  await talk(page, 3);
  await expect(page.getByRole('heading', { name: 'What we simplified' })).toBeVisible();
  await page.screenshot({ path: 'screenshots/515-codex.png', fullPage: true });
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /I've said it/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('.kicker')).toHaveText('Chapter 5 complete');
  await shot(page, '516-end');
  await page.getByRole('button', { name: 'Recap questions' }).click();
  for (const right of [/The browser looks up the name/, /Keep a quick check in the browser/, /It means the line is private/]) {
    await page.getByRole('button', { name: right }).click();
    await page.locator('.tools .main').click();
  }
  await expect(page.getByRole('heading', { name: '3 of 3 on the first try' })).toBeVisible();
  expect((await readSave(page)).chapters['5']).toEqual({ completed: true, beat: null });
  clean();
});

test('part 8: the two challenges', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await startWith(page, { chapter: '5', chapters: { 5: { completed: true, beat: null } } });
  await page.getByRole('button', { name: /Slot 1/ }).click();
  // With chapter 5 done, the menu opens on what comes next.
  await page.getByRole('button', { name: /5\. The wire outside/ }).click();
  await page.getByRole('button', { name: /Challenge: Why so slow/ }).click();
  await start(page, '517-slow');
  await page.getByLabel('Make the pictures smaller').check();
  await testIt(page);
  await expect(said(page)).toContainText('takes');
  await settled(page, '517-slow-b-failed');
  await page.getByLabel('Keep one connection open').check();
  await passTest(page, 'Latency');
  await shot(page, '517-slow-c-solved');
  await page.getByRole('button', { name: 'Back to menu' }).click();
  await page.getByRole('button', { name: /5\. The wire outside/ }).click();
  await page.getByRole('button', { name: /Challenge: The wrong name/ }).click();
  await start(page, '518-cert');
  await tap(page, 'yes', 'yes', 'no', 'no', 'no', 'yes');
  await testIt(page);
  await expect(said(page)).toContainText('certificate 1');
  await settled(page, '518-cert-b-failed');
  await tap(page, 'no');
  await passTest(page, 'Look-alike names');
  await shot(page, '518-cert-c-solved');
  clean();
});

test('every step of chapter 5 can be finished by Relay, also in a small window', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await page.setViewportSize({ width: 900, height: 700 });
  for (const [beat, title] of [
    ['packets/5.cut', 'Packets'], ['packets/5.resend', 'Acknowledge and resend'], ['address/5.lookup', 'The name system'], ['address/5.route', 'Routing'],
    ['secret/5.key', 'Key exchange'], ['secret/5.check', 'A certificate'], ['ask/5.request', 'HTTP'], ['ask/5.split', 'Client and server'],
  ] as const) {
    await resume(page, beat);
    await page.waitForTimeout(150);
    await page.screenshot({ path: `screenshots/520-small-${beat.split('.')[1]}.png`, fullPage: true });
    for (let i = 0; i < 3; i++) await page.keyboard.press('h');
    await page.getByRole('button', { name: 'Finish it for me' }).click();
    await expect(page.locator('.strip .who')).toHaveText(title, { timeout: 20_000 });
  }
  clean();
});

test('the first steps work by keyboard alone', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'secret');
  const press = async (id: string) => {
    await page.locator(`.stage [data-id="${id}"]`).focus();
    await page.keyboard.press('Space');
  };
  for (const id of ['s4', 'mine', 'sent', 'hers', 'base', 'secret', 'times']) await press(id);
  await page.keyboard.press('t');
  await expect(page.locator('.strip .who')).toHaveText('Key exchange', { timeout: 10_000 });
  clean();
});
