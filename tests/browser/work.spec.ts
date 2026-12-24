import { expect, test } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';

const read = (file: string) => JSON.parse(readFileSync('content/' + file, 'utf8')) as unknown;
const { sections } = read('work.json') as { sections: { name: string; projects: string[] }[] };
const projects = sections.flatMap((section) => section.projects.map((slug) => ({ slug, section: section.name, page: existsSync(`content/projects/${slug}.md`), ...(read(`projects/${slug}.json`) as { name: string; source: string; live?: string }) })));

test('every project is in the Work room, in its section, with a page or a way to where it is', async ({ page }) => {
  await page.goto('/work');
  for (const { name: title } of sections) {
    const section = page.locator('.group', { has: page.getByRole('heading', { level: 2, name: title, exact: true }) });
    const its = projects.filter((project) => project.section === title);
    await expect(section.locator('.apps li')).toHaveCount(its.length);
    for (const { slug, name, page: own, source, live } of its) {
      await expect(section.getByRole('heading', { name, exact: true }).getByRole('link')).toHaveAttribute('href', own ? '/work/' + slug : source ?? live!);
    }
  }
  // The CV is there before any project, to read or to take.
  const top = page.locator('.work-top');
  await expect(top.getByRole('link', { name: 'See my CV' })).toHaveAttribute('href', '/cv');
  await expect(top.getByRole('link', { name: 'Download PDF' })).toHaveAttribute('download', /\.pdf$/);
  // The bar leads to a section and marks it.
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Systems' }).click();
  await expect(page.getByRole('navigation', { name: 'Sections' }).locator('[aria-current]')).toHaveText('Systems');
});

test('every project page opens cleanly, with all its pictures and no sideways scroll', async ({ page }) => {
  test.setTimeout(120_000);
  const wrong: string[] = [];
  page.on('response', (response) => { if (response.url().includes('/work/') && response.status() >= 400) wrong.push(response.url()); });
  page.on('pageerror', (error) => wrong.push(error.message));
  await page.setViewportSize({ width: 390, height: 844 });
  for (const { slug, ...project } of projects) if (project.page) {
    await page.goto('/work/' + slug);
    await expect(page.locator('main:not([hidden]) h1')).toHaveText(project.name);
    expect(await page.locator('.product-text > *').count(), slug).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), slug).toBeLessThanOrEqual(0);
  }
  expect(wrong).toEqual([]);
});

test('Memory Sequence can be played on its own photograph', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/work/memory-sequence');
  const pad = page.locator('.keypad');
  await pad.scrollIntoViewIfNeeded();
  await expect(page.locator('.keypad-lit')).toHaveCount(9);
  await pad.getByRole('button', { name: 'Play', exact: true }).click();
  let sequence: number[] = [];
  for (let round = 1; round <= 3; round++) {
    // Watch the lights: a key counts when it comes on after a moment of dark.
    sequence = await page.evaluate(async (length) => {
      const on = () => [...document.querySelectorAll<HTMLElement>('.keypad-lit')].findIndex((image) => image.dataset.on);
      const seen: number[] = [];
      const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
      while (on() >= 0) await wait(10);
      while (seen.length < length) { while (on() < 0) await wait(10); seen.push(on()); while (on() >= 0) await wait(10); }
      return seen;
    }, round);
    await expect(page.locator('.keypad-line')).toHaveText(round === 1 ? 'Your turn. One key.' : `Your turn. ${round} keys.`);
    for (const key of sequence) await page.locator('.keypad-key').nth(key).click();
  }
  // A wrong key ends it, and it says how far you got.
  await expect(pad).toHaveAttribute('data-phase', 'inputting', { timeout: 10_000 });
  await page.locator('.keypad-key').nth((sequence[0] + 1) % 9).click();
  await expect(page.locator('.keypad-line')).toHaveText('You remembered 3.');
});

test('the drawings answer: a digit is read, a letter is sent, a line is assembled, a branch is merged', async ({ page }) => {
  await page.goto('/work/risc-v-digit-classifier');
  await page.locator('.digits').scrollIntoViewIfNeeded();
  for (const digit of [2, 4, 6, 7, 9]) {
    await page.getByRole('button', { name: `Use a handwritten ${digit}` }).click();
    await expect(page.locator('.digits-says')).toHaveText(`It reads ${digit}.`);
  }

  await page.goto('/work/uart-terminal');
  await page.getByLabel('Send').fill('A');
  await expect(page.locator('.ladder--wire')).toHaveText('start10000010stop');

  await page.goto('/work/hack-assembler-and-vm-translator');
  await page.getByLabel('Assemble').fill('@5');
  await expect(page.locator('.bits p')).toHaveText(['0', '000000000000101']);
  await page.getByLabel('Assemble').fill('MD=M-1;JNE');
  await expect(page.locator('.bits p')).toHaveText(['111', '1110010', '011', '101']);

  await page.goto('/work/gitlet');
  const history = page.locator('.history');
  await history.getByRole('button', { name: 'commit' }).click();
  await history.getByRole('button', { name: 'merge feature' }).click();
  await expect(history.locator('circle')).toHaveCount(6);
  await expect(history).toContainText('You are on main.');

  await page.goto('/work/assembly-server');
  await page.locator('.trace').getByRole('button', { name: 'fork', exact: true }).click();
  await expect(page.locator('.trace pre')).toContainText('SYS_FORK');
});

test('an app runs inside the page only when asked, and a recording can be stopped', async ({ page }) => {
  await page.route('https://brutal-tomato.netlify.app/**', (route) => route.fulfill({ contentType: 'text/html', body: '<h1>25:00</h1>' }));
  await page.goto('/work/brutal-tomato');
  await expect(page.locator('.live iframe')).toHaveCount(0);
  await page.getByRole('button', { name: 'Run it here' }).click();
  await expect(page.frameLocator('.live iframe').getByRole('heading')).toHaveText('25:00');

  await page.goto('/work/pytri');
  await expect(page.locator('.moving img')).toHaveAttribute('src', /-moving\.webp$/);
  await page.locator('.moving').getByRole('button', { name: 'Pause' }).click();
  await expect(page.locator('.moving img')).not.toHaveAttribute('src', /-moving/);
});

test('tapping a section moves the glass there in one go, and it stays', async ({ page }) => {
  await page.goto('/work');
  const bar = page.getByRole('navigation', { name: 'Sections' });
  const drop = page.locator('.work-bar-drop');
  await expect(drop).toHaveCSS('opacity', '0');
  for (const name of ['Architecture', 'Frontend', 'Tools', 'Full stack']) {
    await page.evaluate(() => {
      const seen: string[] = ((window as unknown as { seen: string[] }).seen = []);
      new MutationObserver(() => { const now = document.querySelector('.work-bar-row [aria-current]')?.textContent; if (now && now !== seen.at(-1)) seen.push(now); }).observe(document.querySelector('.work-bar-row')!, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
    });
    const link = bar.getByRole('link', { name, exact: true });
    await link.click();
    await expect(link).toHaveAttribute('aria-current', 'true');
    // Under its link, once it has settled and the page has stopped.
    await page.waitForTimeout(1500);
    const [glass, under] = [await drop.boundingBox(), await link.boundingBox()];
    expect(Math.abs(glass!.x - under!.x)).toBeLessThan(1);
    expect(Math.abs(glass!.width - under!.width)).toBeLessThan(1);
    expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen.filter((n, i, all) => all.indexOf(n) === i))).toEqual([name]);
    await expect(page.locator('#' + name.toLowerCase().replaceAll(' ', '-'))).toBeInViewport();
  }
  // Pulled away on the way there, it lets go of where it was going.
  await bar.getByRole('link', { name: 'Tools', exact: true }).click();
  await page.waitForTimeout(120);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect(drop).toHaveCSS('opacity', '0');
  await bar.getByRole('link', { name: 'Frontend', exact: true }).click();
  await page.waitForTimeout(1500);
  // By hand, it follows the page; at the top there is no section, and no glass.
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect(drop).toHaveCSS('opacity', '0');
});
