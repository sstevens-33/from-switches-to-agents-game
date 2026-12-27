import { expect, test, type Page } from '@playwright/test';
import { goOn, meet, passTest, readSave, resumeAt, shot, startWith, talk, watch } from './helpers';

const resume = (page: Page, beat: string, save: Record<string, unknown> = {}) => resumeAt(page, beat, save, '7');
const testIt = (page: Page) => page.locator('.panel .main').click();
const said = (page: Page) => page.locator('.strip [role=status]');
const status = (page: Page) => page.locator('.panel .now');
const tap = async (page: Page, ...ids: string[]) => {
  for (const id of ids) await page.locator(`.stage [data-id="${id}"]`).click();
};
const quick = (page: Page) => page.emulateMedia({ reducedMotion: 'reduce' });
const settled = async (page: Page, name: string) => (await page.waitForTimeout(150), shot(page, name));
async function start(page: Page, name: string): Promise<void> {
  await expect(page.locator('.stage canvas').first()).toBeVisible();
  await settled(page, `${name}-a-start`);
}
async function fails(page: Page, words: string | RegExp, name: string): Promise<void> {
  await testIt(page);
  await expect(said(page)).toContainText(words, { timeout: 20_000 });
  await settled(page, name);
}
async function solved(page: Page, title: string, name: string): Promise<void> {
  await passTest(page, title);
  await settled(page, name);
}
const HANDS = ['neat', 'leaning', 'small', 'shaky'];
const PARTS = { adder8: 'own', tables: 'own', copies: 'own', compiler: 'own' };

/** Reads the order book for each message and stamps it, the way a player would. */
async function stampAll(page: Page): Promise<void> {
  for (let i = 0; i < 5; i++) {
    const message = (await page.locator(`.stage [data-id="look${i}"]`).getAttribute('aria-label'))!.replace('Look up: ', '');
    await tap(page, `look${i}`);
    const lines = (await status(page).textContent())!.replace('The book has: ', '').replace(/\.$/, '').split('; ');
    await tap(page, `${lines.includes(message) ? 'real' : 'made'}${i}`);
  }
}

test('part 1: starting here from the menu, with ready-made parts', async ({ page }) => {
  const clean = watch(page);
  await startWith(page, { chapter: '1', chapters: {} });
  await page.getByRole('button', { name: /Slot 1/ }).click();
  await page.getByRole('button', { name: /7\. The next word/ }).click();
  await shot(page, '700-menu');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await shot(page, '701-card');
  await page.getByRole('button', { name: 'Begin' }).click();
  await expect(page.getByRole('heading', { name: 'What you are holding' })).toBeVisible();
  await expect(page.locator('.held li')).toHaveCount(4);
  await expect(page.locator('.held')).toContainText('Chapter 1, ready-made');
  await page.screenshot({ path: 'screenshots/702-holding.png', fullPage: true });
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.waitForTimeout(1500);
  await shot(page, '703-open');
  await talk(page, 3);
  await expect(page.locator('.panel h1')).toHaveText('Write a rule');
  expect((await readSave(page)).parts).toEqual({});
  clean();
});

test('part 2: chapter 6 leads in, a rule fails and a neuron learns', async ({ page }) => {
  const clean = watch(page);
  const done = { completed: true, beat: null };
  await startWith(page, { chapter: '6', chapters: { 6: done }, parts: PARTS });
  await page.getByRole('button', { name: /Slot 1/ }).click();
  await expect(page.locator('.detail h1')).toHaveText('The next word');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.getByRole('button', { name: 'Begin' }).click();
  // Somebody with every part goes straight to the story.
  await talk(page, 3);
  await quick(page);
  await start(page, '704-rule');
  await fails(page, 'called it a 3', '704-rule-b-failed');
  await tap(page, 'c15');
  await tap(page, 'c0');
  await fails(page, 'turned it away', '704-rule-b2-strict');
  await page.getByRole('button', { name: 'Clear' }).click();
  // One bare square on the left and one inked at the bend, found by comparing slips.
  await tap(page, ...RULE);
  await solved(page, 'Rules run out', '704-rule-c-solved');
  await expect(status(page)).toContainText(/Afternoon: [23]\d of 48/);
  await goOn(page);
  await shot(page, '705-learn-meet');
  await meet(page, 'Show it a 3');
  await settled(page, '705-learn-meet2');
  await meet(page, 'My turn');
  await start(page, '705-learn');
  await fails(page, 'no examples', '705-learn-b0-empty');
  await tap(page, ...HANDS.map((h) => `three-${h}`));
  await fails(page, 'only ever saw one answer', '705-learn-b-onesided');
  await tap(page, 'other-neat', 'three-more', 'three-again', 'three-leaning', 'three-small', 'three-shaky');
  await fails(page, 'stumbles most', '705-learn-b2-narrow');
  await tap(page, 'three-more', 'three-again', 'three-leaning', 'three-small', 'three-shaky', 'other-leaning', 'other-small', 'other-shaky');
  await solved(page, 'Machine learning', '705-learn-c-solved');
  expect((await readSave(page)).parts.examples).toBe('own');
  clean();
});
/** Squares of a working rule: bare at row 4 column 3, inked at row 5 column 7. */
const RULE = ['c32', 'c32', 'c46'];

test('part 3: pieces', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'cut');
  await start(page, '706-pieces');
  await fails(page, 'own piece', '706-pieces-b0-none');
  const join = (name: string) => page.getByRole('button', { name, exact: true }).first().click();
  await join('Join L to O');
  await fails(page, 'only 1 place', '706-pieces-b-rare');
  await page.getByRole('button', { name: 'Undo' }).click();
  for (const name of ['Join T to H', 'Join TH to E', 'Join R to space', 'Join O to THE', 'Join THE to space', 'Join B to R']) await join(name);
  await settled(page, '706-pieces-b2-nearly');
  await join('Join O to R with space');
  await solved(page, 'Tokens', '706-pieces-c-solved');
  clean();
});

test('part 4: bets and counting', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'guess');
  await start(page, '707-bet');
  await fails(page, 'still in your hand', '707-bet-b0-empty');
  const put = async (b: number, chips: number[]) => {
    for (const [i, n] of chips.entries()) for (let k = 0; k < n; k++) await tap(page, `more${b}${i}`);
  };
  await put(0, [4, 3, 3, 0]);
  await put(1, [10]);
  await put(2, [5, 5]);
  await fails(page, 'called that impossible', '707-bet-b-zero');
  await tap(page, 'less00', 'more03', 'less10', 'more13', 'less21', 'more23');
  await solved(page, 'A chance for each', '707-bet-c-solved');
  await goOn(page);
  await start(page, '708-count');
  await fails(page, 'too little', '708-count-b-short');
  await tap(page, 'back8');
  await fails(page, 'never seen', '708-count-b2-long');
  await tap(page, 'back3');
  await fails(page, 'too little', '708-count-b3-near');
  await tap(page, 'back4');
  await solved(page, 'Counting runs out', '708-count-c-solved');
  expect((await readSave(page)).parts.odds).toBe('own');
  clean();
});

test('part 5: training a real network, then checking what it wrote', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'train', { parts: { odds: 'own', tables: 'own' } });
  await start(page, '709-train');
  await fails(page, 'so small', '709-train-b-small');
  await tap(page, 'more', 'more', 'more', 'more', 'more');
  await fails(page, 'leaping over', '709-train-b2-giant');
  await tap(page, 'less', 'less');
  await page.locator('input.typed').fill('Ada wants pizza!');
  await solved(page, 'Trained in your browser', '709-train-c-solved');
  const kept = (await readSave(page)).creations['7.train'];
  expect(kept).toMatchObject({ step: 0.3, mine: 'ADA WANTS PIZZA' });
  expect(kept.net.length).toBeGreaterThan(9000);
  await goOn(page);
  await start(page, '710-true');
  await fails(page, 'no stamp', '710-true-b0-none');
  for (let i = 0; i < 5; i++) await tap(page, `real${i}`);
  await tap(page, 'look0');
  await fails(page, 'no line in the book', '710-true-b-trusting');
  await stampAll(page);
  await solved(page, 'Likely is not true', '710-true-c-solved');
  clean();
});

test('part 6: training can be watched, and beats counting in under a minute', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'train/7.train');
  await tap(page, 'more', 'more', 'more');
  const began = Date.now();
  await testIt(page);
  await page.waitForTimeout(3000);
  await shot(page, '711-train-live-3s');
  await page.waitForTimeout(7000);
  await shot(page, '711-train-live-10s');
  await expect(page.locator('.strip .who')).toHaveText('Trained in your browser', { timeout: 40_000 });
  expect(Date.now() - began).toBeLessThan(45_000);
  await shot(page, '711-train-live-end');
  clean();
});

test('part 7: many workers, and which words matter', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'hands', { parts: { copies: 'own' } });
  await start(page, '712-workers');
  await fails(page, '98 ticks', '712-workers-b0-one');
  await tap(page, 'faster', 'faster', 'faster', 'faster');
  await fails(page, 'shuts itself down', '712-workers-b-hot');
  await tap(page, 'slower', 'slower', 'slower', 'slower', 'more', 'more', 'more', 'more', 'more');
  await fails(page, 'had to wait', '712-workers-b2-layers');
  await tap(page, 'split');
  await solved(page, 'Why GPUs', '712-workers-c-solved');
  await resume(page, 'see');
  await start(page, '713-attend');
  await fails(page, 'Nothing it looks at', '713-attend-b0-none');
  await tap(page, 'w1', 'w6');
  await fails(page, 'same way', '713-attend-b-same');
  await tap(page, 'w3', 'w11');
  await expect(status(page)).toContainText('Three looks');
  await tap(page, 'w3', 'w11');
  await solved(page, 'Attention', '713-attend-c-solved');
  await goOn(page);
  await start(page, '714-window');
  await fails(page, 'invented', '714-window-b-invented');
  await tap(page, 'last', 'prices');
  await fails(page, 'window holds 60', '714-window-b2-full');
  await tap(page, 'prices', 'hours');
  await fails(page, 'made up a price', '714-window-b3-guess');
  await tap(page, 'honest');
  await solved(page, 'The context window', '714-window-c-solved');
  expect((await readSave(page)).parts).toMatchObject({ window: 'own' });
  clean();
});

test('part 8: giving Relay the model, the end and the recap', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'install', { parts: { examples: 'own', pieces: 'own', odds: 'own', model: 'own', workers: 'ready-made', window: 'own' } });
  await page.waitForTimeout(300);
  await shot(page, '715-install-before');
  await talk(page, 1);
  await page.waitForTimeout(700);
  await shot(page, '716-install-during');
  await page.waitForTimeout(1900);
  await shot(page, '717-install-after');
  await talk(page, 3);
  await expect(page.getByRole('heading', { name: 'What we simplified' })).toBeVisible();
  await page.screenshot({ path: 'screenshots/718-codex.png', fullPage: true });
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /I've said it/ }).click();
  await page.screenshot({ path: 'screenshots/719-say.png', fullPage: true });
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('.kicker')).toHaveText('Chapter 7 complete');
  await shot(page, '720-end');
  await page.getByRole('button', { name: 'Recap questions' }).click();
  for (const right of [/It picks likely words/, /A chat usually changes nothing/, /At the examples it learned from/, /Choose what the question needs/]) {
    await page.getByRole('button', { name: right }).click();
    await page.locator('.tools .main').click();
  }
  await expect(page.getByRole('heading', { name: '4 of 4 on the first try' })).toBeVisible();
  expect((await readSave(page)).chapters['7']).toEqual({ completed: true, beat: null });
  clean();
});

test('part 9: the two challenges', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await startWith(page, { chapter: '7', chapters: { 7: { completed: true, beat: null } } });
  await page.getByRole('button', { name: /Slot 1/ }).click();
  await page.getByRole('button', { name: /7\. The next word/ }).click();
  await page.getByRole('button', { name: /Challenge: Learned, or memorized/ }).click();
  await shot(page, '721-memorized-training');
  await expect(status(page)).toContainText('four tests', { timeout: 30_000 });
  await start(page, '721-memorized');
  await fails(page, 'not tested', '721-memorized-b0-none');
  await tap(page, 'old');
  await fails(page, 'already seen', '721-memorized-b-old');
  await tap(page, 'new', 'v0', 'v0', 'v1', 'v2', 'v2', 'v2');
  await fails(page, 'Not so for A', '721-memorized-b2-wrong');
  await tap(page, 'v0', 'v0', 'v1');
  await solved(page, 'Overfitting', '721-memorized-c-solved');
  await page.getByRole('button', { name: 'Back to menu' }).click();
  await page.getByRole('button', { name: /Challenge: How much chance/ }).click();
  await start(page, '722-heat');
  await tap(page, 'more0', 'more0');
  await fails(page, 'came out wrong', '722-heat-b-labels');
  await tap(page, ...new Array<string>(6).fill('less0'));
  await fails(page, 'more surprise', '722-heat-b2-dull');
  await tap(page, ...new Array<string>(6).fill('more1'));
  await fails(page, 'too much chance', '722-heat-b3-wild');
  await tap(page, 'less1', 'less1', 'less1');
  await solved(page, 'Temperature', '722-heat-c-solved');
  clean();
});

const STEPS = [
  ['show/7.rule', 'Rules run out'], ['show/7.learn', 'Machine learning'], ['cut/7.pieces', 'Tokens'], ['guess/7.bet', 'A chance for each'], ['guess/7.count', 'Counting runs out'],
  ['train/7.train', 'Trained in your browser'], ['train/7.true', 'Likely is not true'], ['hands/7.workers', 'Why GPUs'], ['see/7.attend', 'Attention'], ['see/7.window', 'The context window'],
] as const;
for (const [half, steps] of [['first', STEPS.slice(0, 5)], ['second', STEPS.slice(5)]] as const) {
  test(`the ${half} five steps can be finished by Relay in a small window`, async ({ page }) => {
    const clean = watch(page);
    await quick(page);
    await page.setViewportSize({ width: 900, height: 700 });
    for (const [beat, title] of steps) {
      const name = beat.split('.')[1];
      await resume(page, beat);
      if (name === 'learn') (await meet(page, 'Show it a 3'), await meet(page, 'My turn'));
      await page.waitForTimeout(150);
      await page.screenshot({ path: `screenshots/730-small-${name}.png`, fullPage: true });
      await testIt(page);
      await expect(page.locator('.panel .main')).toBeEnabled({ timeout: 20_000 });
      await page.screenshot({ path: `screenshots/730-small-${name}-b-failed.png`, fullPage: true });
      for (let i = 0; i < 3; i++) await page.keyboard.press('h');
      await page.getByRole('button', { name: 'Finish it for me' }).click();
      await expect(page.locator('.strip .who')).toHaveText(title, { timeout: 30_000 });
      await page.screenshot({ path: `screenshots/730-small-${name}-c-solved.png`, fullPage: true });
    }
    clean();
  });
}

test('chapter 7 works by keyboard alone, and picks up unfinished work', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'see', { creations: { '7.attend': { looks: [1, 'x', 99] }, '7.train': { net: 'broken' } } });
  for (const id of ['w6', 'w11']) {
    await page.locator(`.stage [data-id="${id}"]`).focus();
    await page.keyboard.press('Space');
  }
  await page.keyboard.press('t');
  await expect(page.locator('.strip .who')).toHaveText('Attention', { timeout: 10_000 });
  clean();
});
