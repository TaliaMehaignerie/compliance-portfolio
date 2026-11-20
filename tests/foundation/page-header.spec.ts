import { test, expect, type Page } from '@playwright/test';
import { contact } from '../../src/config/contact.ts';

// Story 8.1: the page header is the same on every page. About, Compliance and SOC Analyst on the left with the
// current one marked, Email and LinkedIn on the right, and no name.
const pages = [
  { id: 'about', label: 'About', path: '/' },
  { id: 'compliance', label: 'Compliance', path: '/compliance/' },
  { id: 'soc', label: 'SOC Analyst', path: '/soc-analyst/' },
] as const;

const header = (page: Page) => page.locator('header.page-header');

for (const current of pages) {
  test.describe(`page header on ${current.path}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(current.path);
    });

    test('About, Compliance and SOC Analyst on the left in that order, each to its own page', async ({ page }) => {
      const left = header(page).getByRole('navigation', { name: 'Pages' }).getByRole('link');
      await expect(left).toHaveText(pages.map((p) => p.label));
      for (const [i, p] of pages.entries()) await expect(left.nth(i)).toHaveAttribute('href', p.path);
      await expect(left.first()).not.toHaveAttribute('target', /.*/);
    });

    test('Email (mailto) and LinkedIn (new tab) on the right, after the page links', async ({ page }) => {
      const right = header(page).getByRole('navigation', { name: 'Email and LinkedIn' }).getByRole('link');
      await expect(right).toHaveCount(2);
      await expect(right.nth(0)).toHaveText('Email');
      await expect(right.nth(0)).toHaveAttribute('href', `mailto:${contact.email}`);
      await expect(right.nth(0)).not.toHaveAttribute('target', /.*/);
      await expect(right.nth(1)).toHaveAttribute('href', contact.linkedin);
      await expect(right.nth(1)).toHaveAttribute('target', '_blank');
      await expect(right.nth(1)).toHaveAttribute('rel', 'noopener noreferrer');
      await expect(right.nth(1)).toHaveAccessibleName(/LinkedIn.*opens in new tab/);
      await expect(right.nth(1).locator('[aria-hidden="true"]')).toHaveCount(1);

      const pagesBox = (await header(page).getByRole('navigation', { name: 'Pages' }).boundingBox())!;
      const rightBox = (await header(page).getByRole('navigation', { name: 'Email and LinkedIn' }).boundingBox())!;
      expect(pagesBox.x + pagesBox.width).toBeLessThan(rightBox.x);
      expect(Math.abs(pagesBox.y - rightBox.y)).toBeLessThan(8);
    });

    test('the name is not in the header, and there are no project jump links', async ({ page }) => {
      await expect(header(page)).not.toContainText(contact.name);
      await expect(header(page).locator('a[href*="#"]')).toHaveCount(0);
      await expect(header(page).getByRole('link')).toHaveCount(5);
    });

    test('only the current page is marked, with aria-current="page"', async ({ page }) => {
      await expect(header(page).locator('[aria-current]')).toHaveCount(1);
      await expect(header(page).getByRole('link', { name: current.label, exact: true })).toHaveAttribute('aria-current', 'page');
      for (const other of pages.filter((p) => p.id !== current.id)) {
        await expect(header(page).getByRole('link', { name: other.label, exact: true })).not.toHaveAttribute('aria-current', /.*/);
      }
    });

    test('the current page also differs by weight and underline, not by colour alone', async ({ page }) => {
      const style = (name: string) =>
        header(page)
          .getByRole('link', { name, exact: true })
          .evaluate((el) => {
            const s = getComputedStyle(el);
            return { weight: s.fontWeight, line: s.textDecorationLine, thickness: s.textDecorationThickness };
          });
      const marked = await style(current.label);
      expect(marked.weight).toBe('600');
      expect(marked.line).toBe('underline');
      expect(marked.thickness).toBe('2px');
      for (const other of pages.filter((p) => p.id !== current.id)) {
        const plain = await style(other.label);
        expect(plain.weight).toBe('500');
        expect(plain.line).toBe('none');
      }
    });

    test('the first Tab stops go About, Compliance, SOC Analyst, Email, LinkedIn: the reading order', async ({ page }) => {
      const stops: string[] = [];
      for (let i = 0; i < 5; i++) {
        await page.keyboard.press('Tab');
        stops.push(((await page.locator(':focus').textContent()) ?? '').trim());
      }
      expect(stops.map((s) => s.replace(/ ↗.*$/, ''))).toEqual(['About', 'Compliance', 'SOC Analyst', 'Email', 'LinkedIn']);
    });
  });
}

test('each page link leads to its page, and from there the header marks that page', async ({ page }) => {
  await page.goto('/');
  for (const target of [pages[1], pages[2], pages[0]]) {
    await header(page).getByRole('link', { name: target.label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${target.path}$`));
    await expect(header(page).locator('[aria-current="page"]')).toHaveText(target.label);
  }
});

test.describe('page header: phone', () => {
  for (const current of pages) {
    test(`${current.path}: fits at 390px, every link is at least 24x24, and the links read in order`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(current.path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

      const boxes = await header(page).getByRole('link').evaluateAll((els) =>
        els.map((el) => {
          const r = el.getBoundingClientRect();
          return { text: el.textContent!.trim(), left: r.left, right: r.right, top: r.top, width: r.width, height: r.height };
        }),
      );
      expect(boxes).toHaveLength(5);
      for (const b of boxes) {
        expect(b.width, b.text).toBeGreaterThanOrEqual(24);
        expect(b.height, b.text).toBeGreaterThanOrEqual(24);
        expect(b.left, b.text).toBeGreaterThanOrEqual(0);
        expect(b.right, b.text).toBeLessThanOrEqual(390);
      }
      // Reading order: the page links on one row, Email and LinkedIn on the row below, each row left to right.
      const [about, compliance, soc, email, linkedin] = boxes as [(typeof boxes)[number], ...typeof boxes];
      expect(about.left).toBeLessThan(compliance.left);
      expect(compliance.left).toBeLessThan(soc.left);
      expect(soc.top).toBeLessThan(email.top);
      expect(email.left).toBeLessThan(linkedin.left);
    });
  }
});

test.describe('page header, JS off', () => {
  test.use({ javaScriptEnabled: false });

  for (const current of pages) {
    test(`${current.path}: all five links are there and the current one is marked`, async ({ page }) => {
      await page.goto(current.path);
      await expect(header(page).getByRole('link')).toHaveCount(5);
      await expect(header(page).locator('[aria-current="page"]')).toHaveText(current.label);
    });
  }
});
