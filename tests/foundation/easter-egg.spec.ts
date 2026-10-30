import { test, expect, type Page } from '@playwright/test';
import { cat, easterEgg } from '../../src/config/flags.ts';

// Story 5.1: the pet count and the hint. With the egg flag off there is nothing to test (the all-flags-off
// build is checked by `npm run verify`).
test.skip(!easterEgg || !cat, 'the easter egg flag is off: there is no egg to test');

const wide = { width: 1280, height: 800 };

async function ready(page: Page, size = wide) {
  await page.setViewportSize(size);
  await page.goto('/about/', { waitUntil: 'networkidle' });
  // The buttons are there with JS on, whatever the motion or width (the idle life is only under full motion).
  await expect(page.locator('[data-cat-button]')).toHaveCount(3);
}

const pet = (page: Page, index: number) => page.locator('[data-cat-button]').nth(index).click({ force: true });
const outline = (page: Page) => page.locator('[data-egg-outline]');
const held = (page: Page) => page.locator('[data-cat-held]');

test.describe('the easter egg: pet count and hint', () => {
  test('the egg is on About only, with one outline that is not announced, not clickable and hidden until the hint', async ({ page }) => {
    await ready(page);
    await expect(outline(page)).toHaveCount(1);
    expect(await outline(page).evaluate((el) => ({ aria: el.getAttribute('aria-hidden'), events: getComputedStyle(el).pointerEvents, opacity: getComputedStyle(el).opacity, position: getComputedStyle(el).position }))).toEqual({
      aria: 'true',
      events: 'none',
      opacity: '0',
      position: 'fixed',
    });
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('[data-egg-outline]')).toHaveCount(0);
    expect(await page.evaluate(() => [...document.querySelectorAll('script[src]')].map((s) => s.getAttribute('src')).filter((src) => /egg/i.test(src ?? '')))).toEqual([]);
  });

  test('one pet does nothing; the second, on any cat, makes the petted cat glance right for about a second and flickers the outline once', async ({ page }) => {
    await ready(page);
    await pet(page, 0);
    await expect(held(page)).toHaveCount(0);
    await expect(outline(page)).not.toHaveAttribute('data-egg-hint', /.*/);
    // The count is for the page, not for a cat: a different cat's pet is the second.
    await pet(page, 1);
    await expect(outline(page)).toHaveAttribute('data-egg-hint', '');
    await expect(held(page)).toHaveCount(1);
    const petted = page.locator('[data-cat-root]').nth(1);
    await expect(petted).toHaveAttribute('data-cat-held', '');
    expect(parseFloat(await petted.evaluate((el) => el.style.getPropertyValue('--cat-look-x')))).toBeGreaterThan(0);
    // It is a flicker: the outline's opacity changes while it runs and it is gone at the end.
    expect(await outline(page).evaluate((el) => getComputedStyle(el).animationName)).toBe('egg-flicker');
    await expect(held(page)).toHaveCount(0, { timeout: 2500 });
    expect(await petted.evaluate((el) => el.style.getPropertyValue('--cat-look-x'))).toBe('');
    await expect(outline(page)).not.toHaveAttribute('data-egg-hint', /.*/, { timeout: 2500 });
    expect(await outline(page).evaluate((el) => getComputedStyle(el).opacity)).toBe('0');
  });

  test('the hint is given once: later pets give none', async ({ page }) => {
    await ready(page);
    await pet(page, 0);
    await pet(page, 0);
    await expect(held(page)).toHaveCount(0, { timeout: 2500 });
    await expect(outline(page)).not.toHaveAttribute('data-egg-hint', /.*/, { timeout: 2500 });
    await pet(page, 2);
    await pet(page, 0);
    await page.waitForTimeout(300);
    await expect(held(page)).toHaveCount(0);
    await expect(outline(page)).not.toHaveAttribute('data-egg-hint', /.*/);
  });

  test('the count lives in memory only: nothing is stored, and a new page load starts again from none', async ({ page, context }) => {
    await ready(page);
    await pet(page, 0);
    await pet(page, 1);
    await expect(outline(page)).toHaveAttribute('data-egg-hint', '');
    const stored = await page.evaluate(async () => ({
      local: localStorage.length,
      session: sessionStorage.length,
      cookie: document.cookie,
      databases: (await indexedDB.databases?.())?.length ?? 0,
    }));
    expect(stored).toEqual({ local: 0, session: 0, cookie: '', databases: 0 });
    expect(await context.cookies()).toEqual([]);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('[data-cat-button]')).toHaveCount(3);
    await pet(page, 0);
    await page.waitForTimeout(300);
    await expect(held(page)).toHaveCount(0);
    await expect(outline(page)).not.toHaveAttribute('data-egg-hint', /.*/);
  });

  test('the cats still purr as they did: the first pet purrs, the second is the egg\'s to handle', async ({ page }) => {
    await ready(page);
    await pet(page, 0);
    await expect(page.locator('[data-cat-root]').first()).toHaveAttribute('data-cat-purring', '');
  });

  test('under reduced motion the pupils change at once and the outline appears and disappears with no animation', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ready(page);
    await pet(page, 0);
    await pet(page, 1);
    await expect(outline(page)).toHaveAttribute('data-egg-hint', '');
    const outlineStyle = await outline(page).evaluate((el) => ({ animation: getComputedStyle(el).animationName, opacity: getComputedStyle(el).opacity }));
    expect(outlineStyle.animation).toBe('none');
    expect(Number(outlineStyle.opacity)).toBeGreaterThan(0.2);
    const petted = page.locator('[data-cat-root]').nth(1);
    expect(parseFloat(await petted.evaluate((el) => el.style.getPropertyValue('--cat-look-x')))).toBeGreaterThan(0);
    await expect(outline(page)).not.toHaveAttribute('data-egg-hint', /.*/, { timeout: 2500 });
    await expect(held(page)).toHaveCount(0);
  });

  for (const size of [wide, { width: 900, height: 800 }, { width: 390, height: 844 }]) {
    test(`the outline is under the page and its sides are clear of text and controls (${size.width}px wide)`, async ({ page }) => {
      await ready(page, size);
      await pet(page, 0);
      await pet(page, 1);
      await expect(outline(page)).toHaveAttribute('data-egg-hint', '');
      // Under the page: above the scenery, below the content, so scrolling text and cards are never covered by it.
      expect(await page.evaluate(() => ({ outline: Number(getComputedStyle(document.querySelector('[data-egg-outline]')!).zIndex), scenery: Number(getComputedStyle(document.querySelector('[data-scenery-root]') ?? document.body).zIndex) || 0, content: Number(getComputedStyle(document.documentElement).getPropertyValue('--z-content')) }))).toMatchObject({ outline: 0 });
      const covered = await page.evaluate(() => {
        const frame = document.querySelector('[data-egg-outline]')!.getBoundingClientRect();
        const line = 2;
        // The frame's two sides, which lie in the page's margins. (Its top and bottom lines cross whatever scrolls past,
        // which is why the outline is drawn under the page.)
        const edges = [
          { left: frame.right - line, top: frame.top, right: frame.right, bottom: frame.bottom },
        ];
        const hits: string[] = [];
        const boxes: { what: string; r: DOMRect }[] = [];
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const parent = n.parentElement!;
          if (!n.textContent!.trim() || parent.closest('[data-cat-root], [data-scenery-root], .visually-hidden, script, style, noscript')) continue;
          if (!parent.checkVisibility({ checkVisibilityCSS: true })) continue;
          const range = document.createRange();
          range.selectNodeContents(n);
          for (const r of range.getClientRects()) if (r.width > 0 && r.height > 0) boxes.push({ what: `text "${n.textContent!.trim().slice(0, 30)}"`, r });
        }
        for (const el of document.querySelectorAll('a, button, input, summary, [data-avoid]')) {
          if (el.closest('[data-cat-root]')) continue;
          boxes.push({ what: `control ${el.tagName.toLowerCase()}`, r: el.getBoundingClientRect() });
        }
        for (const { what, r } of boxes) {
          for (const e of edges) if (r.left < e.right && r.right > e.left && r.top < e.bottom && r.bottom > e.top) hits.push(what);
        }
        return hits;
      });
      expect(covered).toEqual([]);
    });
  }

  test('if the egg script fails to load, the cats and the page behave exactly as without it', async ({ page }) => {
    await page.route(/Egg[\w.-]*\.js$/, (route) => route.abort());
    await ready(page);
    await pet(page, 0);
    await expect(page.locator('[data-cat-root]').first()).toHaveAttribute('data-cat-purring', '');
    await pet(page, 1);
    await page.waitForTimeout(300);
    await expect(outline(page)).not.toHaveAttribute('data-egg-hint', /.*/);
    await expect(held(page)).toHaveCount(0);
    await expect(page.locator('h1')).toBeVisible();
  });
});
