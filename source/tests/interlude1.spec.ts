import { expect, test, type Page } from '@playwright/test';
import { goOn, passTest, readSave, resumeAt, shot, startWith, talk, watch } from './helpers';

const resume = (page: Page, beat: string, save: Record<string, unknown> = {}) => resumeAt(page, beat, save, 'interlude');
const testIt = (page: Page) => page.locator('.panel .main').click();
const said = (page: Page) => page.locator('.strip [role=status]');
const tap = (page: Page, id: string) => page.locator(`.stage [data-id="${id}"]`).click();
const pick = (page: Page, label: string, value: string) => page.getByLabel(label, { exact: true }).selectOption(value);
const quick = (page: Page) => page.emulateMedia({ reducedMotion: 'reduce' });
async function start(page: Page, name: string): Promise<void> {
  await expect(page.locator('.stage canvas').first()).toBeVisible();
  await page.waitForTimeout(250);
  await shot(page, `${name}-a-start`);
}
const settled = async (page: Page, name: string) => (await page.waitForTimeout(150), shot(page, name));

const gate = async (page: Page, pairs: [string, string, string, string]) => {
  const labels = ['Kind of the top pair', 'Joining of the top pair', 'Kind of the bottom pair', 'Joining of the bottom pair'];
  for (const [i, v] of pairs.entries()) await pick(page, labels[i]!, v);
};

test('part 1: chapter 4 leads in, and the gate is rebuilt', async ({ page }) => {
  const clean = watch(page);
  const done = { completed: true, beat: null };
  await startWith(page, { chapter: '4', chapters: { 1: done, 2: done, 3: done, 4: done }, parts: { nand: 'own', adder: 'own' } });
  await page.getByRole('button', { name: /Slot 1/ }).click();
  await expect(page.locator('.detail h1')).toHaveText('The machine on the desk');
  await shot(page, 'i00-menu');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await shot(page, 'i01-card');
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.waitForTimeout(1300);
  await shot(page, 'i02-open');
  await talk(page, 3);
  await start(page, 'i03-swap');
  await quick(page);
  await gate(page, ['on0', 'side', 'on1', 'side']);
  await testIt(page);
  await expect(said(page)).toContainText('short circuit');
  await settled(page, 'i03-swap-b-failed');
  await gate(page, ['on0', 'side', 'on1', 'row']);
  await passTest(page, 'The same logic');
  await shot(page, 'i03-swap-c-solved');
  await goOn(page);
  await start(page, 'i04-chip');
  await testIt(page);
  await expect(said(page)).toContainText('Relays fill the room');
  await settled(page, 'i04-chip-b-relays');
  await pick(page, 'Built from', 'transistor');
  await testIt(page);
  await expect(said(page)).toContainText('boards');
  await settled(page, 'i04-chip-b2-boards');
  await pick(page, 'Put together as', 'chip');
  await passTest(page, 'A microprocessor');
  await shot(page, 'i04-chip-c-solved');
  expect((await readSave(page)).parts.chip).toBe('own');
  clean();
});

test('part 2: down to the transistors', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'smaller/interlude.zoom');
  await start(page, 'i05-zoom');
  await tap(page, 'screen');
  await expect(page.locator('.panel .now')).toContainText('only shows');
  await testIt(page);
  await expect(said(page)).toContainText('further in');
  await settled(page, 'i05-zoom-b-failed');
  for (const [i, id] of ['case', 'cpu', 'adder', 'col7', 'gate1'].entries()) {
    await tap(page, id);
    await settled(page, `i05-zoom-level${i + 2}`);
  }
  await passTest(page, 'All the way down');
  await shot(page, 'i05-zoom-c-solved');
  await goOn(page);
  await page.waitForTimeout(400);
  await shot(page, 'i06-shrunk');
  clean();
});

test('part 3: presses and windows', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'click');
  await start(page, 'i07-hear');
  await pick(page, 'The machine notices a press', 'interrupt');
  await pick(page, 'The press is then', 'now');
  await testIt(page);
  await expect(said(page)).toContainText('Lost');
  await settled(page, 'i07-hear-b-failed');
  await pick(page, 'The press is then', 'queue');
  await passTest(page, 'An event queue');
  await shot(page, 'i07-hear-c-solved');
  await goOn(page);
  await start(page, 'i08-window');
  await pick(page, 'A click goes to', 'first');
  await pick(page, 'A clicked window', 'raise');
  await pick(page, 'Typing goes to', 'clicked');
  await testIt(page);
  await expect(said(page)).toContainText('Click 1 reached');
  await settled(page, 'i08-window-b-failed');
  await pick(page, 'A click goes to', 'front');
  await pick(page, 'Typing goes to', 'pointer');
  await testIt(page);
  await expect(said(page)).toContainText('should read');
  await settled(page, 'i08-window-b2-keys');
  await pick(page, 'Typing goes to', 'clicked');
  await passTest(page, 'Focus');
  await shot(page, 'i08-window-c-solved');
  clean();
});

test('part 4: onto the counter, the end and the recap', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'install', { parts: { chip: 'own', events: 'ready-made' } });
  await page.waitForTimeout(300);
  await shot(page, 'i09-install-before');
  await talk(page, 1);
  await page.waitForTimeout(600);
  await shot(page, 'i10-install-during');
  await page.waitForTimeout(1200);
  await shot(page, 'i11-install-after');
  await talk(page, 3);
  await expect(page.getByRole('heading', { name: 'What we simplified' })).toBeVisible();
  await page.screenshot({ path: 'screenshots/i12-codex.png', fullPage: true });
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /I've said it/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'You carry forward' })).toBeVisible();
  await expect(page.locator('.kicker')).toHaveText('Interlude complete');
  await shot(page, 'i13-end');
  await page.getByRole('button', { name: 'Recap questions' }).click();
  for (const right of [/Size, cost, power and speed/, /Note each press in a queue/, /The press interrupts the machine/]) {
    await page.getByRole('button', { name: right }).click();
    await page.locator('.tools .main').click();
  }
  await expect(page.getByRole('heading', { name: '3 of 3 on the first try' })).toBeVisible();
  expect((await readSave(page)).chapters.interlude).toEqual({ completed: true, beat: null });
  clean();
});

test('every step of the interlude can be finished by Relay, also in a small window', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await page.setViewportSize({ width: 900, height: 700 });
  for (const [beat, title] of [
    ['smaller/interlude.swap', 'The same logic'], ['smaller/interlude.chip', 'A microprocessor'], ['smaller/interlude.zoom', 'All the way down'],
    ['click/interlude.interrupt', 'An event queue'], ['click/interlude.windows', 'Focus'],
  ] as const) {
    await resume(page, beat);
    await page.waitForTimeout(150);
    await page.screenshot({ path: `screenshots/i20-small-${beat.split('.')[1]}.png`, fullPage: true });
    for (let i = 0; i < 3; i++) await page.keyboard.press('h');
    await page.getByRole('button', { name: 'Finish it for me' }).click();
    await expect(page.locator('.strip .who')).toHaveText(title, { timeout: 20_000 });
  }
  clean();
});
