import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// One of every kind of page. What the Accessibility page promises is checked here.
const pages = ['/', '/about', '/work', '/work/memory-sequence', '/work/gitlet', '/cv', '/library', '/library/1984', '/garden', '/garden/about-this-garden', '/garden/paintbox', '/now', '/uses', '/apart', '/contact', '/guestbook', '/guestbook/sign', '/accessibility', '/colophon', '/nothing-here'];

for (const theme of ['light', 'dark'] as const) for (const width of [1440, 390]) {
  test(`every kind of page meets WCAG 2.2 AA, ${theme}, ${width} wide`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: theme, reducedMotion: 'reduce' });
    for (const path of pages) {
      const page = await context.newPage();
      await page.goto(path);
      await expect(page.locator('main:not([hidden]) h1')).toHaveCount(1);
      await page.waitForTimeout(800);
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).disableRules(['label-content-name-mismatch']).analyze();
      expect(violations.map((v) => `${path} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path + ' scrolls sideways').toBeLessThanOrEqual(0);
      await page.close();
    }
    await context.close();
  });
}

test('the way past the controls is in sight when it is reached', async ({ page }) => {
  for (const path of ['/work', '/cv']) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await expect(page.locator('main:not([hidden]) h1')).toHaveCount(1);
    await page.keyboard.press('Tab');
    const link = page.getByRole('link', { name: 'Skip to content' });
    await expect(link).toBeFocused();
    expect(await link.evaluate((el) => { const r = el.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === el; })).toBe(true);
  }
});

test('search engines are told who and what each page is about, once', async ({ page }) => {
  for (const [path, type] of [['/', 'Person'], ['/cv', 'ProfilePage'], ['/work/gitlet', 'SoftwareSourceCode'], ['/garden/about-this-garden', 'BlogPosting']]) {
    await page.goto(path);
    await expect(page.locator('meta[name="description"]')).toHaveCount(1);
    const data = page.locator('script[type="application/ld+json"]');
    await expect(data).toHaveCount(1);
    expect((JSON.parse((await data.textContent())!)['@graph'] as { '@type': string }[]).map((node) => node['@type'])).toContain(type);
  }
});
