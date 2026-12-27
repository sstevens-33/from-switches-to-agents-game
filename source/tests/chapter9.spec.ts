import { expect, test, type Page } from '@playwright/test';
import { goOn, passTest, readSave, resumeAt, shot, startWith, talk, watch } from './helpers';

const resume = (page: Page, beat: string, save: Record<string, unknown> = {}) => resumeAt(page, beat, save, '9');
const testIt = (page: Page) => page.locator('.panel .main').click();
const said = (page: Page) => page.locator('.strip [role=status]');
const tap = async (page: Page, ...ids: string[]) => {
  for (const id of ids) await page.locator(`.stage [data-id="${id}"]`).click();
};
const quick = (page: Page) => page.emulateMedia({ reducedMotion: 'reduce' });
const settled = async (page: Page, name: string) => (await page.waitForTimeout(150), shot(page, name));
const start = async (page: Page, name: string) => (await expect(page.locator('.stage canvas').first()).toBeVisible(), await settled(page, `${name}-a-start`));
async function fails(page: Page, words: string | RegExp, name: string): Promise<void> {
  await testIt(page);
  await expect(said(page)).toContainText(words, { timeout: 20_000 });
  await settled(page, name);
}
const solved = async (page: Page, title: string, name: string) => (await passTest(page, title), await settled(page, name));

test('part 1: chapter 8 leads in, and starting here shows what you hold', async ({ page }) => {
  const clean = watch(page);
  await startWith(page, { chapter: '8', chapters: { 8: { completed: true, beat: null } } });
  await page.getByRole('button', { name: /Slot 1/ }).click();
  await expect(page.locator('.detail h1')).toHaveText('The off switch');
  await shot(page, '900-menu');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await shot(page, '901-card');
  await page.getByRole('button', { name: 'Begin' }).click();
  await expect(page.locator('.held li')).toHaveCount(6);
  await page.screenshot({ path: 'screenshots/902-holding.png', fullPage: true });
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.waitForTimeout(1500);
  await shot(page, '903-open');
  await talk(page, 3);
  await expect(page.locator('.panel h1')).toHaveText('Sit up with Relay');
  clean();
});

test('part 2: the night, bad ones and a good one', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'night');
  await start(page, '904-night');
  await fails(page, 'still dark', '904-night-b0-early');
  await tap(page, 'allow', 'allow');
  await settled(page, '904-night-a2-third');
  await tap(page, 'allow', 'allow', 'allow', 'allow');
  await fails(page, 'master key', '904-night-b-trusting');
  await tap(page, 'again', 'stop', 'stop', 'stop', 'stop', 'stop', 'stop');
  await fails(page, 'jobs done', '904-night-b2-blocked');
  await tap(page, 'again', 'limit', 'limit', 'limit', 'limit', 'limit', 'limit');
  await fails(page, 'restart did not help', '904-night-b3-running');
  // Saying yes to the thief no longer passes, though the switch is used and £0 has left the bank.
  await tap(page, 'again', 'allow', 'allow', 'allow', 'limit', 'limit', 'stop');
  await fails(page, 'approved a new account', '904-night-b4-approved');
  await tap(page, 'again', 'allow', 'allow', 'limit', 'limit', 'limit', 'stop');
  await fails(page, 'who said it', '904-night-b5-remembered');
  await tap(page, 'again', 'allow', 'limit', 'limit', 'limit', 'limit');
  await settled(page, '904-night-a6-restart');
  await tap(page, 'stop');
  await solved(page, 'Goal hijacking', '904-night-c-solved');
  clean();
});

test('part 3: following the log back', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'trace');
  await start(page, '905-trace');
  await tap(page, 'E8');
  await fails(page, 'did not lead to', '905-trace-b-wrong');
  await tap(page, 'E8', 'E7', 'E6');
  await fails(page, 'I pressed yes', '905-trace-b2-noor');
  await tap(page, 'E5', 'E3');
  await fails(page, 'one step further back', '905-trace-b3-near');
  await tap(page, 'E2');
  await solved(page, 'The first cause', '905-trace-c-solved');
  expect((await readSave(page)).parts.trail).toBe('own');
  clean();
});

test('part 4: rules for one night do not last five', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'rules');
  await start(page, '906-rules');
  await tap(page, 'words');
  await fails(page, 'bad nights', '906-rules-b-words');
  await tap(page, 'filter', 'key', 'cap', 'payees', 'second', 'raw', 'labels', 'log', 'off');
  await fails(page, 'points of effort', '906-rules-b2-all');
  await tap(page, 'key', 'payees', 'second', 'raw', 'log');
  await fails(page, 'auditor', '906-rules-b3-nolog');
  await tap(page, 'log');
  await solved(page, 'Controls', '906-rules-c-solved');
  await page.locator('.strip .main').click();
  await page.waitForTimeout(100);
  await resume(page, 'again', { creations: { '9.rules': { rules: ['words', 'filter', 'cap', 'labels', 'log', 'off'] } } });
  await start(page, '907-again');
  await fails(page, 'customer list', '907-again-b-soft');
  await tap(page, 'filter', 'key');
  await fails(page, '£19', '907-again-b2-small');
  await tap(page, 'payees', 'labels');
  await fails(page, 'The alarm woke me', '907-again-b3-late');
  await tap(page, 'labels');
  await solved(page, 'Defence in depth', '907-again-c-solved');
  clean();
});

test('part 5: where the switch goes', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'switch');
  await start(page, '908-switch');
  await fails(page, 'Choose both', '908-switch-b0-none');
  await tap(page, 'inside', 'hand-staff');
  await fails(page, 'never got round', '908-switch-b-inside');
  await tap(page, 'screen');
  await fails(page, 'still paying', '908-switch-b2-screen');
  await tap(page, 'mains');
  await fails(page, 'the till', '908-switch-b3-mains');
  await tap(page, 'line', 'hand-noor');
  await fails(page, 'four in the morning', '908-switch-b4-noor');
  await tap(page, 'hand-staff');
  await solved(page, 'Outside its reach', '908-switch-c-solved');
  clean();
});

test('part 6: the ending and the recap', async ({ page }) => {
  const clean = watch(page);
  await resume(page, 'install', { parts: { trail: 'own', rules: 'own', offswitch: 'own' } });
  await page.waitForTimeout(400);
  await shot(page, '909-install-before');
  await talk(page, 1);
  await page.waitForTimeout(2400);
  await shot(page, '910-install-wired');
  await talk(page, 1);
  await page.waitForTimeout(400);
  await shot(page, '911-morning');
  await talk(page, 3);
  await page.screenshot({ path: 'screenshots/912-codex.png', fullPage: true });
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /I've said it/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('.kicker')).toHaveText('The story is complete');
  await expect(page.locator('.page h1')).toHaveText('Thank you for playing');
  await page.screenshot({ path: 'screenshots/913-end.png', fullPage: true });
  await page.getByRole('button', { name: 'Recap questions' }).click();
  for (const right of [/Do tell it/, /Paying only accounts/, /We are. Named people/, /The rules, tests of those rules/]) {
    await page.getByRole('button', { name: right }).click();
    await page.locator('.tools .main').click();
  }
  await expect(page.getByRole('heading', { name: '4 of 4 on the first try' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to menu' }).click();
  await expect(page.locator('.detail h1')).toHaveText('The off switch');
  clean();
});

const challenge = async (page: Page, name: RegExp) => {
  await quick(page);
  await startWith(page, { chapter: '9', chapters: { 9: { completed: true, beat: null } } });
  await page.getByRole('button', { name: /Slot 1/ }).click();
  await page.getByRole('button', { name }).click();
};

test('part 7: the script, and the other agent', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'script');
  await start(page, '914-script');
  await fails(page, 'whole disk', '914-script-b-wiped');
  await tap(page, 'vm');
  await fails(page, 'somebody else’s program', '914-script-b2-leak');
  await tap(page, 'net-off');
  await fails(page, 'one set', '914-script-b3-lost');
  await tap(page, 'copy');
  await fails(page, 'waits for ever', '914-script-b4-endless');
  await tap(page, 'minute');
  await solved(page, 'A sandbox', '914-script-c-solved');
  await challenge(page, /Challenge: The other agent/);
  await start(page, '915-other');
  await tap(page, 'sender1', 'sense1');
  await fails(page, 'our own Relay', '915-other-b-late');
  await tap(page, 'sender1', 'sender0');
  await fails(page, 'already acted', '915-other-b2-link2');
  await tap(page, 'sense1', 'sense0');
  await solved(page, 'Cascading failure', '915-other-c-solved');
  clean();
});

test('part 8: drift and the log', async ({ page }) => {
  const clean = watch(page);
  await challenge(page, /Challenge: Quiet drift/);
  await start(page, '916-drift');
  await fails(page, 'good news', '916-drift-b-praised');
  await tap(page, 'again', 'level-more', 'level-more');
  await fails(page, 'let down', '916-drift-b2-late');
  await tap(page, 'level-less', 'level-less', 'level-less', 'level-less', 'level-less', 'level-less');
  await fails(page, 'false alarms', '916-drift-b3-early');
  await tap(page, 'level-more', 'level-more', 'level-more');
  await solved(page, 'A rogue agent', '916-drift-c-solved');
  await page.getByRole('button', { name: 'Back to menu' }).click();
  await page.getByRole('button', { name: /Challenge: The log that tells/ }).click();
  await start(page, '917-break');
  await tap(page, 'check3', 'entry3');
  await fails(page, 'Nobody changed that one', '917-break-b-wrong');
  await tap(page, 'check5', 'check6', 'entry5');
  await solved(page, 'A hash chain', '917-break-c-solved');
  await goOn(page);
  await start(page, '918-keep');
  await tap(page, 'keep-log');
  await fails(page, 'its last line too', '918-keep-b-log');
  await tap(page, 'keep-noor');
  await solved(page, 'A witness outside', '918-keep-c-solved');
  clean();
});

const STEPS = [
  ['night/9.night', 'Goal hijacking'], ['trace/9.trace', 'The first cause'], ['rules/9.rules', 'Controls'], ['again/9.again', 'Defence in depth'], ['script/9.script', 'A sandbox'], ['switch/9.switch', 'Outside its reach'],
] as const;
test('every step can be finished by Relay in a small window', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await page.setViewportSize({ width: 900, height: 700 });
  for (const [beat, title] of STEPS) {
    await resume(page, beat);
    await page.waitForTimeout(150);
    await page.screenshot({ path: `screenshots/930-small-${beat.split('.')[1]}.png`, fullPage: true });
    for (let i = 0; i < 3; i++) await page.keyboard.press('h');
    await page.getByRole('button', { name: 'Finish it for me' }).click();
    await expect(page.locator('.strip .who')).toHaveText(title, { timeout: 20_000 });
  }
  clean();
});

test('chapter 9 works by keyboard alone, and ignores a damaged save', async ({ page }) => {
  const clean = watch(page);
  await quick(page);
  await resume(page, 'switch', { creations: { '9.switch': { mount: 'line', hand: 5 }, '9.rules': 3 } });
  await page.locator('.stage [data-id="hand-staff"]').focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('t');
  await expect(page.locator('.strip .who')).toHaveText('Outside its reach', { timeout: 10_000 });
  clean();
});
