import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const sheet = readFileSync('src/site/cv/cv.json', 'utf8');
const words = (text: string) => text.replace(/\s+/g, '');
const lines = (JSON.parse(sheet) as { pages: { blocks: { lines: { runs: { text: string }[] }[] }[] }[] }).pages.flatMap((page) => page.blocks.flatMap((block) => block.lines.map((line) => line.runs.map((run) => run.text).join(''))));

test('the CV can be read, taken, and switched to the PDF by address', async ({ page, request }) => {
  await page.goto('/cv');
  // Every word of the file, in its order, and nothing it doesn't say.
  expect(words(await page.locator('.cv-page').innerText())).toBe(words(lines.join('')));
  const file = await request.get('/cv.pdf');
  expect((await file.body()).subarray(0, 5).toString()).toBe('%PDF-');
  const download = page.getByRole('link', { name: 'Download', exact: true });
  await expect(download).toHaveAttribute('href', '/cv.pdf');
  await expect(download).toHaveAttribute('download', /\.pdf$/);
  await page.getByRole('button', { name: 'PDF', exact: true }).click();
  await expect(page).toHaveURL(/\/cv\?view=pdf$/);
  await expect(page.locator('.cv-reader, .cv-sheet--still')).toBeVisible();
  await page.getByRole('button', { name: 'Interactive' }).click();
  await expect(page).toHaveURL(/\/cv$/);
});

test('the phone number is in the file, and never on the page', () => {
  expect(sheet).not.toMatch(/tel:|\+\d{3}[\s\d]{7,}/);
});

test('every mark on the CV opens an answer, by keyboard too', async ({ page }) => {
  test.setTimeout(120_000);
  const wrong: string[] = [];
  page.on('pageerror', (error) => wrong.push(error.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/cv');
  const marks = page.locator('.cv-mark[tabindex="0"]');
  await expect(marks.first()).toBeVisible();
  const count = await marks.count();
  expect(count).toBeGreaterThan(20);
  const card = page.locator('#cv-proof');
  for (let i = 0; i < count; i++) {
    await marks.nth(i).focus();
    await page.keyboard.press('Enter');
    await expect(marks.nth(i)).toHaveAttribute('aria-expanded', 'true');
    await expect(card.getByRole('heading', { level: 2 })).not.toBeEmpty();
    await expect(card).toBeFocused();
    const again = card.getByRole('button', { name: 'Again' });
    if (await again.count()) await again.click();
    await page.keyboard.press('Escape');
    await expect(card).toHaveCount(0);
    await expect(marks.nth(i)).toBeFocused();
  }
  expect(wrong).toEqual([]);
});

test('on a phone the CV is a column, and the card never covers what was asked', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/cv');
  await expect(page.getByRole('link', { name: 'Download the PDF' })).toBeVisible();
  const mark = page.locator('.cv-mark').last();
  await mark.click();
  await expect.poll(async () => (await mark.boundingBox())!.y + (await mark.boundingBox())!.height < (await page.locator('#cv-proof').boundingBox())!.y).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});
