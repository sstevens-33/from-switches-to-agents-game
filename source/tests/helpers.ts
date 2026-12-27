import { expect, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Wire } from '../src/sim/circuit';

/** The built release, opened from disk the way a player opens it. */
export const RELEASE = pathToFileURL(resolve(process.env.RELEASE ?? 'dist/index.html')).href;

/** Fails the test on any page error, console error or network request. */
export function watch(page: Page): () => void {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  page.on('request', (r) => /^https?:/.test(r.url()) && problems.push(r.url()));
  return () => expect(problems).toEqual([]);
}

export const shot = (page: Page, name: string) => page.screenshot({ path: `screenshots/${name}.png` });

const pin = (page: Page, name: string) => page.locator(`.stage [data-id="${name}"]`);

export async function drag(page: Page, [from, to]: Wire): Promise<void> {
  const centre = async (name: string) => {
    const b = (await pin(page, name).boundingBox())!;
    return [b.x + b.width / 2, b.y + b.height / 2] as const;
  };
  await page.mouse.move(...(await centre(from)));
  await page.mouse.down();
  await page.mouse.move(...(await centre(to)), { steps: 4 });
  await page.mouse.up();
}

export async function clickWire(page: Page, [from, to]: Wire): Promise<void> {
  await pin(page, from).click();
  await pin(page, to).click();
}

export const flip = (page: Page, id: string) => page.locator(`.stage [data-id="${id}"]`).click();

/** Presses the main button in the dialogue strip until the line changes or the screen moves on. */
async function press(page: Page): Promise<void> {
  const line = page.locator('.strip [role=status]');
  const next = page.locator('.strip .main');
  const before = await line.textContent();
  await next.click();
  // The first press may only have finished the sentence.
  if ((await next.count()) && (await line.textContent()) === before) await next.click();
}

/** Reads a scene to its end. */
export async function talk(page: Page, lines: number): Promise<void> {
  for (let i = 0; i < lines; i++) await press(page);
}

/** Leaves a solved step. */
export async function goOn(page: Page): Promise<void> {
  await expect(page.locator('.strip.found')).toBeVisible();
  await press(page);
}

/** Opens the game with slot 1 already filled in, for tests that start partway. */
export async function startWith(page: Page, save: Record<string, unknown>): Promise<void> {
  await page.goto(RELEASE);
  await page.evaluate(
    (text) => localStorage.setItem('sand-to-agents:slot:1', text),
    JSON.stringify({ game: 'sand-to-agents', version: 2, started: true, ...save }),
  );
  await page.reload();
}

/** Opens a chapter at a story beat, the way Continue does. */
export async function resumeAt(page: Page, beat: string, save: Record<string, unknown> = {}, chapter = '1'): Promise<void> {
  await startWith(page, { chapter, chapters: { [chapter]: { completed: false, beat } }, ...save });
  await page.getByRole('button', { name: /Slot 1/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
}

export const readSave = (page: Page, slot = 1) =>
  page.evaluate((n) => JSON.parse(localStorage.getItem(`sand-to-agents:slot:${n}`)!), slot);

export async function passTest(page: Page, title: string): Promise<void> {
  await page.locator('.panel .main').click();
  await expect(page.locator('.strip .who')).toHaveText(title, { timeout: 15_000 });
}

/** Takes one step through the introduction of a new part. */
export const meet = (page: Page, label: string) => page.getByRole('button', { name: label }).click();
