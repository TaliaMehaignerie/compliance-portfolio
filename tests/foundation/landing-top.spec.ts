import { test, expect } from '@playwright/test';
import { contact } from '../../src/config/contact.ts';

const headerSpacing = () => {
  const header = getComputedStyle(document.querySelector('header.page-header')!);
  const nav = getComputedStyle(document.querySelector('header.page-header nav')!);
  return { top: header.paddingTop, bottom: header.marginBottom, gap: nav.columnGap };
};

test.describe('landing top', () => {
  test('header: name left, Email / LinkedIn / About right, no jump links', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    const header = page.locator('header.page-header');
    await expect(header.locator('.page-header__name')).toHaveText(contact.name);
    await expect(header.locator('.page-header__name a')).toHaveCount(0);

    const links = header.getByRole('link');
    await expect(links).toHaveCount(3);

    const email = links.nth(0);
    await expect(email).toHaveText('Email');
    await expect(email).toHaveAttribute('href', `mailto:${contact.email}`);
    await expect(email).not.toHaveAttribute('target', /.*/);

    const linkedin = links.nth(1);
    await expect(linkedin).toHaveAttribute('href', contact.linkedin);
    await expect(linkedin).toHaveAttribute('target', '_blank');
    await expect(linkedin).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(linkedin).toHaveAccessibleName(/LinkedIn.*opens in new tab/);
    await expect(linkedin.locator('[aria-hidden="true"]')).toHaveCount(1);

    const about = links.nth(2);
    await expect(about).toHaveText('About');
    await expect(about).toHaveAttribute('href', /\/about\/$/);
    await expect(about).not.toHaveAttribute('target', /.*/);

    // No project jump links anywhere in the header.
    await expect(header.locator('a[href*="#"]')).toHaveCount(0);

    // Name sits left of the links, on one row.
    const name = (await header.locator('.page-header__name').boundingBox())!;
    const nav = (await header.locator('nav').boundingBox())!;
    expect(name.x).toBeLessThan(nav.x);
    expect(Math.abs(name.y - nav.y)).toBeLessThan(8);
  });

  test('header spacing: 22px above and 64px below (room for the cat), 20px between links', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    expect(await page.evaluate(headerSpacing)).toEqual({ top: '22px', bottom: '64px', gap: '20px' });
  });

  test('phone header spacing: 16px above and between links, 52px below (room for the cat)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    expect(await page.evaluate(headerSpacing)).toEqual({ top: '16px', bottom: '52px', gap: '16px' });
  });

  test('summary card: hook, eyebrow, single h1, lede, three chips, no links', async ({ page }) => {
    await page.goto('/');
    const card = page.locator('[data-section="summary"]');
    await expect(card).toHaveCount(1);
    await expect(card.getByText('Portfolio', { exact: true })).toBeVisible();
    await expect(card.getByRole('heading', { level: 1 })).toHaveText(contact.name);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(card.locator('.summary__lede')).toContainText("I'm looking for an entry-level compliance analyst role");
    await expect(card.locator('li')).toHaveText(['B.S. Computer Science', 'CompTIA Security+', 'Risk Management Intern']);
    // The cat's own button (Story 4.4) is the one control on the card; it is not part of the card's content.
    await expect(card.locator('a, button:not([data-cat-button])')).toHaveCount(0);
  });

  test('narrative: text-muted, left-aligned, about 38em, 36px margins', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    const narrative = page.locator('p.narrative');
    await expect(narrative).toHaveCount(1);
    const style = await narrative.evaluate((el) => {
      const s = getComputedStyle(el);
      const probe = document.createElement('div');
      probe.style.color = 'var(--color-text-muted)';
      document.body.append(probe);
      const muted = getComputedStyle(probe).color;
      probe.remove();
      return {
        color: s.color,
        muted,
        align: s.textAlign,
        marginTop: s.marginTop,
        marginBottom: s.marginBottom,
        maxWidth: parseFloat(s.maxWidth) / parseFloat(s.fontSize),
      };
    });
    expect(style.color).toBe(style.muted);
    expect(['left', 'start']).toContain(style.align);
    expect(style.marginTop).toBe('36px');
    expect(style.marginBottom).toBe('36px');
    expect(style.maxWidth).toBeCloseTo(38, 1);
  });

  test('copy: no exclamation marks, no AI in the lede, TAL notes are bracketed', async ({ page }) => {
    await page.goto('/');
    const text = await page.locator('body').innerText();
    expect(text).not.toContain('!');
    expect(await page.locator('[data-section="summary"] .summary__lede').innerText()).not.toMatch(/\bAI\b/);
    const notes = text.match(/TAL:/g) ?? [];
    const bracketed = text.match(/\[TAL: [^\]]+\]/g) ?? [];
    // Every note is bracketed; the test must still pass once Tal has written the notes away.
    expect(bracketed).toHaveLength(notes.length);
  });

  test('phone: no horizontal scroll, display type is 36px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const fit = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
      h1: getComputedStyle(document.querySelector('h1')!).fontSize,
    }));
    expect(fit.scroll).toBeLessThanOrEqual(fit.client);
    expect(fit.h1).toBe('36px');
  });

  test('wide: display type is 44px and the first Tab stop is the Email link', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('h1')!).fontSize)).toBe('44px');
    await page.keyboard.press('Tab');
    await expect(page.locator(':focus')).toHaveText('Email');
  });

  test('the About link leads to the About page, and the name there leads back', async ({ page }) => {
    await page.goto('/');
    await page.locator('header.page-header').getByRole('link', { name: 'About' }).click();
    await expect(page).toHaveURL(/\/about\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('About me');
    await expect(page.locator('main')).toContainText('[TAL:');
    await page.locator('header.page-header .page-header__name a').click();
    await expect(page).toHaveURL(/localhost:\d+\/$/);
    await expect(page.locator('[data-section="summary"] h1')).toHaveText(contact.name);
  });
});

test.describe('landing top, JS off', () => {
  test.use({ javaScriptEnabled: false });

  test('all content is present', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-section="summary"] h1')).toHaveText(contact.name);
    await expect(page.locator('header.page-header').getByRole('link')).toHaveCount(3);
    await expect(page.locator('p.narrative')).toBeVisible();
  });
});
