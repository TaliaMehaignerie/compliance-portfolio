import { test, expect } from '@playwright/test';
import { contact } from '../../src/config/contact.ts';

const headerSpacing = () => {
  const header = getComputedStyle(document.querySelector('header.page-header')!);
  const nav = getComputedStyle(document.querySelector('header.page-header nav')!);
  return { top: header.paddingTop, bottom: header.marginBottom, gap: nav.columnGap };
};

test.describe('landing top', () => {
  test('header spacing: 22px above and 64px below (room for the cat), 20px between links', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/compliance/');
    expect(await page.evaluate(headerSpacing)).toEqual({ top: '22px', bottom: '64px', gap: '20px' });
  });

  test('phone header spacing: 16px above and between links, 52px below (room for the cat)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/compliance/');
    expect(await page.evaluate(headerSpacing)).toEqual({ top: '16px', bottom: '52px', gap: '16px' });
  });

  test('summary card: hook, eyebrow, single h1, lede, no chips, no links', async ({ page }) => {
    await page.goto('/compliance/');
    const card = page.locator('[data-section="summary"]');
    await expect(card).toHaveCount(1);
    await expect(card.locator('.summary__eyebrow')).toHaveText('Compliance');
    await expect(card.getByRole('heading', { level: 1 })).toHaveText(contact.name);
    await expect(page.locator('h1')).toHaveCount(1);
    // The lede summarizes the three projects and the lifecycle they follow, and carries no job-seeking line.
    const lede = card.locator('.summary__lede');
    await expect(lede).toContainText('one compliance lifecycle in three projects');
    for (const stage of ['assessing', 'managing', 'enforcing']) await expect(lede).toContainText(stage);
    await expect(card).not.toContainText(/looking for|role/i);
    // The credentials are on About, not here.
    await expect(card.locator('li, ul')).toHaveCount(0);
    await expect(card).not.toContainText(/Security\+|B\.S\.|Intern/);
    // The cat's own button (Story 4.4) is the one control on the card; it is not part of the card's content.
    await expect(card.locator('a, button:not([data-cat-button])')).toHaveCount(0);
  });

  test('the page does not introduce a fictional company: the diagram leads straight into the projects', async ({ page }) => {
    await page.goto('/compliance/');
    await expect(page.locator('p.narrative')).toHaveCount(0);
    // Outside the project sections themselves (the Assess card's own goal may say it) nothing names a fictional company.
    const outside = await page.evaluate(() => [...document.querySelectorAll('main > :not(section.project)')].map((el) => (el as HTMLElement).innerText).join(' '));
    expect(outside).not.toMatch(/fictional|Meridian/i);
    expect(await page.locator('main').innerText()).not.toMatch(/Meridian/i);
    // The first thing after the lifecycle diagram is the first project section.
    expect(await page.evaluate(() => document.querySelector('nav.life')!.nextElementSibling?.matches('section.project'))).toBe(true);
  });

  test('copy: no exclamation marks, no AI in the lede, TAL notes are bracketed', async ({ page }) => {
    await page.goto('/compliance/');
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
    await page.goto('/compliance/');
    const fit = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
      h1: getComputedStyle(document.querySelector('h1')!).fontSize,
    }));
    expect(fit.scroll).toBeLessThanOrEqual(fit.client);
    expect(fit.h1).toBe('36px');
  });

  test('wide: display type is 44px and the first Tab stop is the About link', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/compliance/');
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('h1')!).fontSize)).toBe('44px');
    await page.keyboard.press('Tab');
    await expect(page.locator(':focus')).toHaveText('About');
  });

});

test.describe('landing top, JS off', () => {
  test.use({ javaScriptEnabled: false });

  test('all content is present', async ({ page }) => {
    await page.goto('/compliance/');
    await expect(page.locator('[data-section="summary"] h1')).toHaveText(contact.name);
    await expect(page.locator('header.page-header').getByRole('link')).toHaveCount(5);
    await expect(page.getByRole('navigation', { name: 'Project lifecycle' })).toBeVisible();
  });
});
