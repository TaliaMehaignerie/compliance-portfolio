import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import { demoBeatIds } from '../../src/config/demo-beats.ts';
import { beatIndex } from '../../src/enhancements/demo/progress.ts';

type Beat = { id: string; label: string; caption: string; alt: string };
const beats: Beat[] = JSON.parse(readFileSync(join(process.cwd(), 'src', 'content', 'demo-beats.json'), 'utf8'));

test.describe('beatIndex', () => {
  test('splits the travel into equal parts', () => {
    // 7 beats over 1000: the boundaries fall at about 142.9, 285.7, 428.6, 571.4, 714.3 and 857.1.
    expect([0, 142, 143, 285, 286, 428, 429, 571, 572, 714, 715, 857, 858, 999].map((s) => beatIndex(s, 1000, 7))).toEqual([
      0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6,
    ]);
    expect([0, 49, 50, 99].map((s) => beatIndex(s, 100, 2))).toEqual([0, 0, 1, 1]);
  });

  test('is the first beat before the stage sticks and the last after the track', () => {
    expect(beatIndex(-500, 1000, 7)).toBe(0);
    expect(beatIndex(1000, 1000, 7)).toBe(6);
    expect(beatIndex(5000, 1000, 7)).toBe(6);
  });

  test('is the first beat when there is no travel or no beats', () => {
    expect(beatIndex(100, 0, 7)).toBe(0);
    expect(beatIndex(100, -20, 7)).toBe(0);
    expect(beatIndex(100, Number.NaN, 7)).toBe(0);
    expect(beatIndex(100, 1000, 0)).toBe(0);
  });
});

const sectionHeight = (page: Page) => page.locator('#nist-browser').evaluate((el) => el.getBoundingClientRect().height);

// Scrolls so the stage has travelled `fraction` of its track.
async function scrollThrough(page: Page, fraction: number) {
  await page.evaluate((f) => {
    const root = document.querySelector('[data-demo-root]')!.getBoundingClientRect();
    const stage = document.querySelector<HTMLElement>('[data-demo-stage]')!;
    const line = parseFloat(getComputedStyle(stage).top);
    // Full motion makes in-page scrolling smooth; the test wants to land exactly where it says.
    scrollTo({ top: scrollY + root.top - line + f * (root.height - stage.offsetHeight), behavior: 'instant' });
  }, fraction);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
}

async function enhanced(page: Page) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.locator('[data-demo-root]').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-demo-root]')).toHaveAttribute('data-demo-ready', '');
}

const resolveColor = (page: Page, css: string) =>
  page.evaluate((c) => {
    const el = document.createElement('div');
    el.style.color = c;
    document.body.append(el);
    const v = getComputedStyle(el).color;
    el.remove();
    return v;
  }, css);

test.describe('enhanced demo', () => {
  test('is built when the section nears the viewport, with no change to the section height', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('[data-demo-root]')).not.toHaveAttribute('data-demo-ready', /.*/);
    await expect(page.locator('[data-demo-stage]')).toHaveCount(0);
    const before = await sectionHeight(page);
    await page.locator('[data-demo-root]').scrollIntoViewIfNeeded();
    await expect(page.locator('[data-demo-root]')).toHaveAttribute('data-demo-ready', '');
    expect(Math.abs((await sectionHeight(page)) - before)).toBeLessThanOrEqual(1);
    await expect(page.locator('[data-demo-stage] [data-demo-title]')).toHaveText('Demo of the live tool · plays as you scroll');
  });

  test('the static bar and list stay in the page, hidden', async ({ page }) => {
    await enhanced(page);
    const hidden = await page.evaluate(() =>
      ['[data-demo-root] > [data-demo-bar]', '[data-demo-root] > [data-demo-steps]'].map((s) => getComputedStyle(document.querySelector(s)!).visibility),
    );
    expect(hidden).toEqual(['hidden', 'hidden']);
    await expect(page.locator('[data-demo-root] > [data-demo-steps] > li')).toHaveCount(7);
  });

  test('scrolling selects the beat, scrolling back reverses it, and the stage does not move while it sticks', async ({ page }) => {
    await enhanced(page);
    const fractions = [0.02, 0.2, 0.4, 0.6, 0.8, 0.98];
    const read = () =>
      page.evaluate(() => ({
        top: document.querySelector('[data-demo-stage]')!.getBoundingClientRect().top,
        current: document.querySelector('[data-demo-stage] [aria-current="step"]')?.textContent ?? '',
        caption: document.querySelector('.demo__stage-caption')!.textContent,
        shown: [...document.querySelectorAll<HTMLImageElement>('[data-demo-stage] .demo__stage-shot img')].map((i) => !i.hidden),
      }));
    const expected = (f: number) => beats[beatIndex(f, 1, 7)]!;
    for (const f of [...fractions, ...[...fractions].reverse()]) {
      await scrollThrough(page, f);
      const s = await read();
      const beat = expected(f);
      expect(s.current, `at ${f}`).toContain(beat.label);
      expect(s.caption, `at ${f}`).toBe(beat.caption);
      expect(s.shown.filter(Boolean), `at ${f}`).toHaveLength(1);
      expect(s.shown[beats.indexOf(beat)], `at ${f}`).toBe(true);
      expect(s.top, `at ${f}`).toBeCloseTo(24, 0);
    }
  });

  test('before the stage sticks it is the first beat and moves with the page', async ({ page }) => {
    await enhanced(page);
    await scrollThrough(page, 0);
    await page.evaluate(() => scrollBy({ top: -300, behavior: 'instant' }));
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const s = await page.evaluate(() => ({
      top: document.querySelector('[data-demo-stage]')!.getBoundingClientRect().top,
      current: document.querySelector('[data-demo-stage] [aria-current="step"]')?.textContent ?? '',
    }));
    expect(s.top).toBeGreaterThan(24 + 200);
    expect(s.current).toContain(beats[0]!.label);
  });

  test('the stage never covers what follows the demo', async ({ page }) => {
    await enhanced(page);
    await scrollThrough(page, 1);
    // Keep scrolling past the end of the track: the stage leaves with the demo.
    for (const extra of [0, 150, 400, 900]) {
      await page.evaluate((y) => scrollBy({ top: y, behavior: 'instant' }), extra);
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      const { stageBottom, noteTop, rootBottom } = await page.evaluate(() => ({
        stageBottom: document.querySelector('[data-demo-stage]')!.getBoundingClientRect().bottom,
        noteTop: document.querySelector('#nist-browser details')!.getBoundingClientRect().top,
        rootBottom: document.querySelector('[data-demo-root]')!.getBoundingClientRect().bottom,
      }));
      expect(stageBottom, `after ${extra}px more`).toBeLessThanOrEqual(rootBottom + 1);
      expect(stageBottom, `after ${extra}px more`).toBeLessThanOrEqual(noteTop + 1);
    }
  });

  test('tracker: labelled list, one current step at weight 600, done and pending marks, coral only on Hard block', async ({ page }) => {
    await enhanced(page);
    await scrollThrough(page, 0.4);
    const tracker = page.locator('[data-demo-stage] ol.demo__tracker');
    await expect(tracker).toHaveAttribute('aria-label', 'Demo steps');
    await expect(tracker.locator('li')).toHaveCount(7);
    await expect(tracker.locator('[aria-current="step"]')).toHaveCount(1);
    const items = await tracker.locator('li').evaluateAll((els) =>
      els.map((el) => ({
        state: el.getAttribute('data-state'),
        dot: el.querySelector('.demo__tracker-dot')!.textContent,
        weight: getComputedStyle(el).fontWeight,
        label: getComputedStyle(el.querySelector('[data-demo-tracker-label]')!).color,
      })),
    );
    expect(items.map((i) => i.state)).toEqual(['done', 'done', 'current', 'pending', 'pending', 'pending', 'pending']);
    expect(items.map((i) => i.dot)).toEqual(['●', '●', '●', '○', '○', '○', '○']);
    expect(items.map((i) => i.weight)).toEqual(['400', '400', '600', '400', '400', '400', '400']);
    const coral = await resolveColor(page, 'var(--color-status-blocked)');
    expect(items.map((i) => i.label === coral)).toEqual(demoBeatIds.map((id) => id === 'hard-block'));
    await expect(page.locator('.demo__stage-caption')).toHaveAttribute('aria-live', 'polite');
  });

  test('the tracker label of a pending step is muted and a done step is primary', async ({ page }) => {
    await enhanced(page);
    await scrollThrough(page, 0.8);
    const colors = await page.locator('[data-demo-tracker-label]').evaluateAll((els) => els.map((el) => getComputedStyle(el.parentElement!).color));
    const primary = await resolveColor(page, 'var(--color-text-primary)');
    const muted = await resolveColor(page, 'var(--color-text-muted)');
    expect(colors[0]).toBe(primary);
    expect(colors[4]).toBe(primary);
    expect(colors[6]).toBe(muted);
  });

  test('keyboard order: buttons, Skip demo, AI note', async ({ page }) => {
    await enhanced(page);
    await page.locator('#nist-browser a.btn--ghost').focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('[data-demo-stage] a.demo__skip')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('#nist-browser-ai-note')).toBeFocused();
  });

  test('Skip demo still lands on the AI note', async ({ page }) => {
    await enhanced(page);
    await page.locator('[data-demo-stage] a.demo__skip').click();
    await expect(page.locator('#nist-browser-ai-note')).toBeFocused();
    await expect(page.locator('#nist-browser-ai-note')).toBeInViewport();
  });
});

test.describe('enhanced demo falls back to the static sequence', () => {
  async function expectStatic(page: Page) {
    await page.locator('[data-demo-root]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await expect(page.locator('[data-demo-root]')).not.toHaveAttribute('data-demo-ready', /.*/);
    await expect(page.locator('[data-demo-stage]')).toHaveCount(0);
    await expect(page.locator('[data-demo-root] [data-demo-steps] > li')).toHaveCount(7);
    expect(await page.locator('[data-demo-root] > [data-demo-steps]').evaluate((el) => getComputedStyle(el).visibility)).toBe('visible');
    await expect(page.locator('[data-demo-root] [data-demo-title]')).toHaveText('Demo of the live tool · 7 steps');
  }

  test('the demo module fails to load', async ({ page }) => {
    await page.route(/\/demo\.[\w-]+\.js$/, (route) => route.abort());
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });
    await expectStatic(page);
  });

  test('a failure after the stage is built removes the stage and the ready attribute', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });
    // Make the section taller the moment it is marked ready, which trips the height guard after the
    // stage is in the page. A recorder notes that the attribute was set at all, so a pass is not
    // just "nothing ever happened".
    await page.addStyleTag({ content: '[data-demo-ready] { padding-bottom: 40px; }' });
    await page.evaluate(() => {
      const root = document.querySelector('[data-demo-root]')!;
      (window as unknown as { readySet: number }).readySet = 0;
      new MutationObserver((records) => {
        for (const r of records) if (r.attributeName === 'data-demo-ready' && r.oldValue === null) (window as unknown as { readySet: number }).readySet++;
      }).observe(root, { attributes: true, attributeOldValue: true });
    });
    await page.locator('[data-demo-root]').scrollIntoViewIfNeeded();
    await expect.poll(() => page.evaluate(() => (window as unknown as { readySet: number }).readySet)).toBe(1);
    await expect(page.locator('[data-demo-root]')).not.toHaveAttribute('data-demo-ready', /.*/);
    await expect(page.locator('[data-demo-stage]')).toHaveCount(0);
    await expect(page.locator('[data-demo-root] [data-demo-steps] > li')).toHaveCount(7);
    expect(await page.locator('[data-demo-root] > [data-demo-steps]').evaluate((el) => getComputedStyle(el).visibility)).toBe('visible');
    // Its scroll handler is gone too: scrolling on does not bring the stage back.
    await page.evaluate(() => scrollBy({ top: 600, behavior: 'instant' }));
    await expect(page.locator('[data-demo-stage]')).toHaveCount(0);
  });

  test('init fails before anything is added, and the static sequence stays', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });
    // The module needs the bar to build the stage; without it init throws right after reading the beats.
    await page.evaluate(() => document.querySelector('[data-demo-root] > [data-demo-bar]')!.remove());
    await page.locator('[data-demo-root]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await expect(page.locator('[data-demo-root]')).not.toHaveAttribute('data-demo-ready', /.*/);
    await expect(page.locator('[data-demo-stage]')).toHaveCount(0);
    await expect(page.locator('[data-demo-root] [data-demo-steps] > li')).toHaveCount(7);
  });

  test('phone width', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'networkidle' });
    await expectStatic(page);
  });

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('the static sequence stays', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto('/', { waitUntil: 'networkidle' });
      await expectStatic(page);
    });
  });

  test.describe('JS off', () => {
    test.use({ javaScriptEnabled: false });
    test('the static sequence stays', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto('/');
      await expect(page.locator('[data-demo-stage]')).toHaveCount(0);
      await expect(page.locator('[data-demo-root] [data-demo-steps] > li')).toHaveCount(7);
    });
  });
});
