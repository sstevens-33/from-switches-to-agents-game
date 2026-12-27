import { expect, test, type Page } from '@playwright/test';
import * as k from '../src/chapters/ch4/cards';
import * as p from '../src/chapters/ch2/programs';
import { goOn, passTest, readSave, resumeAt, shot, startWith, talk, watch } from './helpers';

const resume = (page: Page, beat: string, save: Record<string, unknown> = {}) => resumeAt(page, beat, save, '4');
const testIt = (page: Page) => page.locator('.panel .main').click();
const said = (page: Page) => page.locator('.strip [role=status]');
const press = (page: Page, id: string, times = 1) => page.locator(`.stage [data-id="${id}"]`).click({ clickCount: times, delay: 20 });
const tap = async (page: Page, ...ids: string[]) => {
  for (const id of ids) await page.locator(`.stage [data-id="${id}"]`).click();
};
const pick = (page: Page, label: string, value: string) => page.getByLabel(label, { exact: true }).selectOption(value);
const quick = (page: Page) => page.emulateMedia({ reducedMotion: 'reduce' });
/** A look at a step once it has settled. */
async function start(page: Page, name: string): Promise<void> {
  await expect(page.locator('.stage canvas').first()).toBeVisible();
  await page.waitForTimeout(250);
  await shot(page, `${name}-a-start`);
}
const settled = async (page: Page, name: string) => (await page.waitForTimeout(150), shot(page, name));
void press;

test('part 1: chapter 3 leads in, and the timer takes the machine back', async ({ page }) => {
  const clean = watch(page);
  // A save with chapters 1 to 3 complete, from before chapter 4 existed.
  await startWith(page, {
    chapter: '3',
    chapters: { 1: { completed: true, beat: null }, 2: { completed: true, beat: null }, 3: { completed: true, beat: null } },
    parts: { nand: 'own', cpu: 'own', wages: 'own', language: 'own' },
    puzzles: { '2.wages': { solved: true, skipped: false, hints: 0 }, '3.penn': { solved: true, skipped: false, hints: 0 } },
    creations: { '2.wages': { program: p.program(p.wages.solution, p.wages.lines) }, '3.penn': { card: k.READY.card } },
  });
  await page.getByRole('button', { name: /Slot 1/ }).click();
  await expect(page.locator('.detail h1')).toHaveText('Taking turns');
  await shot(page, '400-menu');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await shot(page, '401-card');
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.waitForTimeout(1300);
  await shot(page, '402-open');
  await talk(page, 3);
  await start(page, '403-turns');
  await page.keyboard.press('w');
  await expect(page.locator('dialog')).toContainText('Timer');
  await shot(page, '403-turns-bench');
  await page.keyboard.press('Escape');
  await tap(page, 'tom', 'albert');
  await testIt(page);
  await expect(said(page)).toContainText('stuck inside one program');
  await settled(page, '403-turns-b-frozen');
  await page.getByLabel(/Fit a timer/).check();
  await tap(page, 'tom', 'rose', 'albert', 'tom', 'rose', 'tom', 'rose', 'tom', 'rose');
  await passTest(page, 'A timer interrupt');
  await shot(page, '403-turns-c-solved');
  clean();
});

test('part 2: put away the right things, then choose the turn', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'timer/4.keep');
  await start(page, '404-keep');
  await testIt(page);
  await expect(said(page)).toContainText('It should print');
  await settled(page, '404-keep-b-failed');
  await page.getByLabel('The line it had reached').check();
  await page.getByLabel('The number in A').check();
  await passTest(page, 'A process');
  await shot(page, '404-keep-c-solved');
  await goOn(page);
  await start(page, '405-slice');
  await pick(page, 'Steps in each turn', '1');
  await testIt(page);
  await expect(said(page)).toContainText('changing hands');
  await settled(page, '405-slice-b-short');
  await pick(page, 'Steps in each turn', '100');
  await testIt(page);
  await expect(said(page)).toContainText('bread burns');
  await settled(page, '405-slice-b2-long');
  await pick(page, 'Steps in each turn', '20');
  await passTest(page, 'Scheduling');
  await shot(page, '405-slice-c-solved');
  await goOn(page);
  await page.waitForTimeout(400);
  await shot(page, '406-shared');
  expect((await readSave(page)).parts.scheduler).toBe('own');
  clean();
});

test('part 3: memory maps and permissions', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'boxes');
  await start(page, '407-map');
  const place = async (frames: number[]) => {
    const labels = ["Tom's page 0", "Tom's page 1", "Tom's page 3", "Rose's page 0", "Rose's page 1", "Rose's page 3"];
    for (const [i, f] of frames.entries()) await pick(page, `Frame for ${labels[i]}`, String(f));
  };
  await place([1, 2, 3, 4, 5, 3]);
  await testIt(page);
  await expect(said(page)).toContainText('on top of');
  await settled(page, '407-map-b-failed');
  await place(k.MAP_ANSWER as number[]);
  await passTest(page, 'Virtual memory');
  await shot(page, '407-map-c-solved');
  await goOn(page);
  await start(page, '408-guard');
  await testIt(page);
  await expect(said(page)).toContainText('now says 0');
  await settled(page, '408-guard-b-failed');
  const who = ["PENN'S PRICES", "ROSE'S TILL", "ALBERT'S CARD"];
  for (const [i, access] of k.GUARD_NEEDS.entries()) await pick(page, `${who[Math.floor(i / 2)]} and ${i % 2 ? "Rose's till" : 'the price list'}`, access);
  await passTest(page, 'Permissions');
  await shot(page, '408-guard-c-solved');
  clean();
});

test('part 4: the lost order and the key', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'jar');
  await start(page, '409-race');
  await tap(page, 'lane0', 'lane0', 'lane0', 'lane1', 'lane1', 'lane1');
  await testIt(page);
  await expect(said(page)).toContainText('the count says 2');
  await settled(page, '409-race-b-failed');
  await page.getByRole('button', { name: 'Clear' }).click();
  await tap(page, 'lane0', 'lane1', 'lane0', 'lane1', 'lane0', 'lane1');
  await passTest(page, 'A race condition');
  await shot(page, '409-race-c-solved');
  await goOn(page);
  await start(page, '410-lock');
  const key = async (take: string, give: string) => {
    for (const name of ["ROSE'S ORDER", "ALBERT'S ORDER"]) {
      await pick(page, `Take the key, ${name}`, take);
      await pick(page, `Give back the key, ${name}`, give);
    }
  };
  await key('2', '2');
  await testIt(page);
  await expect(said(page)).toContainText('the count says 1');
  await settled(page, '410-lock-b-failed');
  await key('0', 'never');
  await testIt(page);
  await expect(said(page)).toContainText('for ever');
  await settled(page, '410-lock-b2-held');
  await key('0', '2');
  await passTest(page, 'A lock');
  await shot(page, '410-lock-c-solved');
  clean();
});

test('part 5: two systems, and how strong a wall', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'inside');
  await start(page, '411-monitor');
  for (const o of k.ORDERS) await pick(page, o.order, o.id === 'halt' || o.id === 'sum' ? 'real' : 'monitor');
  await testIt(page);
  await expect(said(page)).toContainText('stopped the machine');
  await settled(page, '411-monitor-b-failed');
  await pick(page, 'Stop the machine', 'monitor');
  await passTest(page, 'A virtual machine');
  await shot(page, '411-monitor-c-solved');
  await goOn(page);
  await start(page, '412-walls');
  for (const job of k.WALL_JOBS) await pick(page, job.name, 'machine');
  await testIt(page);
  await expect(said(page)).toContainText('pages');
  await settled(page, '412-walls-b-failed');
  await pick(page, "Albert's new card", 'process');
  await pick(page, "The market stall's card", 'process');
  await passTest(page, 'Isolation');
  await shot(page, '412-walls-c-solved');
  await goOn(page);
  await page.waitForTimeout(400);
  await shot(page, '413-payday');
  clean();
});

test('part 6: the terminals, the end and the recap', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'install', { parts: { scheduler: 'own', memorymap: 'own', lock: 'own', monitor: 'ready-made' } });
  await page.waitForTimeout(300);
  await shot(page, '414-install-before');
  await talk(page, 1);
  await page.waitForTimeout(700);
  await shot(page, '415-install-during');
  await page.waitForTimeout(1600);
  await shot(page, '416-install-after');
  await talk(page, 3);
  await expect(page.getByRole('heading', { name: 'What we simplified' })).toBeVisible();
  await page.screenshot({ path: 'screenshots/417-codex.png', fullPage: true });
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /I've said it/ }).click();
  await shot(page, '418-say');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'You carry forward' })).toBeVisible();
  await shot(page, '419-end');
  await page.getByRole('button', { name: 'Recap questions' }).click();
  for (const right of [/From one program hurting the others/, /It depends on the harm/, /They can\. The timer/]) {
    await page.getByRole('button', { name: right }).click();
    await page.locator('.tools .main').click();
  }
  await expect(page.getByRole('heading', { name: '3 of 3 on the first try' })).toBeVisible();
  expect((await readSave(page)).chapters['4']).toEqual({ completed: true, beat: null });
  clean();
});

test('challenges: everyone waiting, and too little room', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'title');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: /Everyone waiting/ }).click();
  await start(page, '420-jam');
  await tap(page, 'lane0', 'lane1', 'lane2');
  await settled(page, '420-jam-b-stuck');
  await passTest(page, 'Deadlock');
  await shot(page, '420-jam-c-solved');
  await goOn(page);
  await start(page, '421-order');
  await testIt(page);
  await expect(said(page)).toContainText('all three wait');
  await settled(page, '421-order-b-failed');
  await pick(page, 'MRS PENN takes first', 'scales');
  await passTest(page, 'Lock ordering');
  await shot(page, '421-order-c-solved');
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: /Not enough room/ }).click();
  await start(page, '422-swap');
  while (await page.locator('.stage [data-id="frame0"]').count()) await page.locator('.stage [data-id="frame0"]').click();
  await testIt(page);
  await expect(said(page)).toContainText('can be done in 7');
  await settled(page, '422-swap-b-failed');
  await page.getByRole('button', { name: 'Clear' }).click();
  for (let i = 0; i < 3; i++) await page.keyboard.press('h');
  await page.getByRole('button', { name: 'Finish it for me' }).click();
  await expect(page.locator('.strip .who')).toHaveText('Paging');
  await shot(page, '422-swap-c-solved');
  clean();
});

test('every step of the chapter can be finished by Relay', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  for (const [beat, title] of [
    ['timer/4.turns', 'A timer interrupt'], ['timer/4.keep', 'A process'], ['timer/4.slice', 'Scheduling'],
    ['boxes/4.map', 'Virtual memory'], ['boxes/4.guard', 'Permissions'], ['jar/4.race', 'A race condition'],
    ['jar/4.lock', 'A lock'], ['inside/4.monitor', 'A virtual machine'], ['inside/4.walls', 'Isolation'],
  ] as const) {
    await resume(page, beat);
    for (let i = 0; i < 3; i++) await page.keyboard.press('h');
    await page.getByRole('button', { name: 'Finish it for me' }).click();
    await expect(page.locator('.strip .who')).toHaveText(title, { timeout: 20_000 });
  }
  clean();
});

test('a smaller window: the panels still work', async ({ page }) => {
  const clean = watch(page);
  await page.setViewportSize({ width: 900, height: 700 });
  for (const [beat, name] of [
    ['timer/4.turns', '430-turns'], ['timer/4.slice', '431-slice'], ['boxes/4.map', '432-map'], ['boxes/4.guard', '433-guard'],
    ['jar/4.lock', '434-lock'], ['inside/4.monitor', '435-monitor'], ['inside/4.walls', '436-walls'],
  ] as const) {
    await resume(page, beat);
    await page.waitForTimeout(200);
    await page.screenshot({ path: `screenshots/${name}-small.png`, fullPage: true });
    await expect(page.locator('.panel .main')).toBeVisible();
  }
  clean();
});

test('by keyboard alone: dealing turns, running lines and sending pages out', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  const key = (name: string) => page.keyboard.press(name);
  const at = (id: string) => page.locator(`.stage [data-id="${id}"]`);

  await resume(page, 'timer/4.turns');
  await page.getByLabel(/Fit a timer/).focus();
  await key('Space');
  await at('tom').focus();
  await key('Space');
  await key('ArrowRight');
  await expect(at('rose')).toBeFocused();
  for (const step of ['', 'ArrowRight', 'ArrowLeft ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight']) {
    for (const k of step.split(' ').filter(Boolean)) await key(k);
    await key('Space');
  }
  await key('t');
  await expect(page.locator('.strip .who')).toHaveText('A timer interrupt', { timeout: 15_000 });

  await resume(page, 'jar/4.race');
  await at('lane0').focus();
  await key('Space');
  await key('z');
  await expect(at('lane0')).toBeFocused();

  await resume(page, 'title');
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('button', { name: /Not enough room/ }).click();
  await at('frame0').focus();
  await key('ArrowRight');
  await expect(at('frame1')).toBeFocused();
  clean();
});
