import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import { demoBeatIds } from '../../src/config/demo-beats.ts';
import { beatIndex } from '../../src/enhancements/demo/progress.ts';
import { demoFinalBeatEvent, events } from '../../src/enhancements/events.ts';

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

// Counts pf:demo:final-beat on the page.
async function countFinalBeats(page: Page) {
  await page.evaluate((name) => {
    (window as unknown as { finalBeats: number }).finalBeats = 0;
    document.addEventListener(name, () => (window as unknown as { finalBeats: number }).finalBeats++);
  }, demoFinalBeatEvent);
  return () => page.evaluate(() => (window as unknown as { finalBeats: number }).finalBeats);
}

// Like `enhanced`, with the counter installed before the demo is built.
async function enhancedCounting(page: Page) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/', { waitUntil: 'networkidle' });
  const count = await countFinalBeats(page);
  await page.locator('[data-demo-root]').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-demo-root]')).toHaveAttribute('data-demo-ready', '');
  return count;
}

const currentLabel = (page: Page) => page.locator('[data-demo-stage] [aria-current="step"]').textContent();
const lastBeat = beats[beats.length - 1]!;

test.describe('final-beat event', () => {
  test('is registered as a moment event', () => {
    expect(events[demoFinalBeatEvent]).toEqual({ kind: 'moment', emitter: 'NIST demo' });
  });

  test('fires once each time the last beat is entered by scrolling, and nothing breaks without a listener', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    const count = await enhancedCounting(page);
    for (const f of [0.02, 0.5, 0.8]) await scrollThrough(page, f);
    expect(await count()).toBe(0);
    await scrollThrough(page, 0.98);
    await expect.poll(count).toBe(1);
    await scrollThrough(page, 0.995); // still the last beat: no second event
    await page.waitForTimeout(150);
    expect(await count()).toBe(1);
    await scrollThrough(page, 0.5);
    await scrollThrough(page, 0.98);
    await expect.poll(count).toBe(2);
    expect(errors).toEqual([]);
  });

  test('is sent only once the reader has stayed on the last beat for 600ms, not for a quick pass', async ({ page }) => {
    const count = await enhancedCounting(page);
    await scrollThrough(page, 0.98);
    await scrollThrough(page, 0.5); // gone again at once
    await page.waitForTimeout(900);
    expect(await count()).toBe(0);
    const entered = Date.now();
    await scrollThrough(page, 0.98);
    await page.waitForTimeout(300);
    expect(await count(), 'still dwelling').toBe(0);
    await expect.poll(count).toBe(1);
    expect(Date.now() - entered).toBeGreaterThan(550);
    await page.waitForTimeout(900);
    expect(await count(), 'once per stay').toBe(1);
  });

  test('is not sent when the reader passes the demo and stays below it, or skips it, or leaves the mode, within the 600ms', async ({ page }) => {
    const count = await enhancedCounting(page);
    // Scrolls on past the end of the track and stays there: the last beat by the arithmetic, but not in the demo.
    await scrollThrough(page, 0.98);
    await page.evaluate(() => {
      const root = document.querySelector('[data-demo-root]')!.getBoundingClientRect();
      scrollTo({ top: scrollY + root.bottom + 50, behavior: 'instant' });
    });
    await page.waitForTimeout(1000);
    expect(await count(), 'passed the demo').toBe(0);
    // Skip within the dwell.
    await scrollThrough(page, 0.5);
    await scrollThrough(page, 0.98);
    await page.locator('[data-demo-stage] [data-demo-skip]').click();
    await page.waitForTimeout(1200);
    expect(await count(), 'skipped').toBe(0);
    // Mode ends within the dwell.
    await scrollThrough(page, 0.5);
    await scrollThrough(page, 0.98);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(1000);
    expect(await count(), 'mode ended').toBe(0);
  });

  test('a page with no listener scrolls to the end without error', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await enhanced(page);
    await scrollThrough(page, 0.98);
    await expect.poll(() => currentLabel(page)).toContain(lastBeat.label);
    expect(errors).toEqual([]);
  });

  test('is not sent when the demo is built with the reader already past the end', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });
    const count = await countFinalBeats(page);
    await page.evaluate(() => {
      const root = document.querySelector('[data-demo-root]')!.getBoundingClientRect();
      scrollTo({ top: scrollY + root.bottom - 100, behavior: 'instant' });
    });
    await expect(page.locator('[data-demo-root]')).toHaveAttribute('data-demo-ready', '');
    await expect.poll(() => currentLabel(page)).toContain(lastBeat.label);
    await page.waitForTimeout(200);
    expect(await count()).toBe(0);
  });
});

test.describe('skip demo', () => {
  for (const how of ['click', 'Enter'] as const) {
    test(`${how}: lands on the AI note, shows the final beat without the event, then scroll takes over again`, async ({ page }) => {
      const count = await enhancedCounting(page);
      await scrollThrough(page, 0.3);
      await expect.poll(() => currentLabel(page)).toContain(beats[2]!.label);
      const skip = page.locator('[data-demo-stage] a.demo__skip');
      if (how === 'click') await skip.click();
      else {
        await skip.focus();
        await page.keyboard.press('Enter');
      }
      // Shown at once, before the smooth scroll has finished.
      const states = await page.locator('[data-demo-stage] ol.demo__tracker li').evaluateAll((els) => els.map((el) => el.getAttribute('data-state')));
      expect(states).toEqual(['done', 'done', 'done', 'done', 'done', 'done', 'current']);
      await expect(page.locator('#nist-browser-ai-note')).toBeFocused();
      await expect(page.locator('#nist-browser-ai-note')).toBeInViewport();
      await page.waitForTimeout(500);
      expect(await currentLabel(page)).toContain(lastBeat.label);
      await expect(page.locator('.demo__stage-caption')).toHaveText(lastBeat.caption);
      expect(await count()).toBe(0);

      // Back into the track once the hold has ended: scroll selects the beat again.
      await scrollThrough(page, 0.2);
      await expect.poll(() => currentLabel(page)).toContain(beats[1]!.label);
      expect(await count()).toBe(0);
    });
  }
});

test.describe('mode changes', () => {
  const stepTop = (page: Page, id: string) =>
    page.locator(`[data-demo-root] [data-demo-steps] > [data-demo-beat="${id}"]`).evaluate((el) => el.getBoundingClientRect().top);

  test('reduced motion reverts to the static sequence on the same beat, and full motion builds it again', async ({ page }) => {
    const count = await enhancedCounting(page);
    await scrollThrough(page, 0.6);
    const beat = beats[beatIndex(0.6, 1, 7)]!;
    await expect.poll(() => currentLabel(page)).toContain(beat.label);
    const before = await sectionHeight(page);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('[data-demo-root]')).not.toHaveAttribute('data-demo-ready', /.*/);
    await expect(page.locator('[data-demo-stage]')).toHaveCount(0);
    expect(await page.locator('[data-demo-root] > [data-demo-steps]').evaluate((el) => getComputedStyle(el).visibility)).toBe('visible');
    expect(Math.abs((await sectionHeight(page)) - before)).toBeLessThanOrEqual(1);
    expect(Math.abs((await stepTop(page, beat.id)) - 24)).toBeLessThanOrEqual(2);

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('[data-demo-root]')).toHaveAttribute('data-demo-ready', '');
    await expect(page.locator('[data-demo-stage]')).toHaveCount(1);
    expect(Math.abs((await sectionHeight(page)) - before)).toBeLessThanOrEqual(1);
    expect(await count()).toBe(0);
  });

  test('a phone width reverts the demo, and a wide one builds it again', async ({ page }) => {
    await enhanced(page);
    await scrollThrough(page, 0.4);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('[data-demo-root]')).not.toHaveAttribute('data-demo-ready', /.*/);
    await expect(page.locator('[data-demo-stage]')).toHaveCount(0);
    await expect(page.locator('[data-demo-root] [data-demo-steps] > li')).toHaveCount(7);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.locator('[data-demo-root]').scrollIntoViewIfNeeded();
    await expect(page.locator('[data-demo-root]')).toHaveAttribute('data-demo-ready', '');
  });

  test('a reader outside the track is not moved by a revert', async ({ page }) => {
    await enhanced(page);
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('[data-demo-root]')).not.toHaveAttribute('data-demo-ready', /.*/);
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });

  test('a flip before the demo is built builds nothing until the mode allows it', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
    await page.locator('[data-demo-root]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await expect(page.locator('[data-demo-root]')).not.toHaveAttribute('data-demo-ready', /.*/);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('[data-demo-root]')).toHaveAttribute('data-demo-ready', '');
  });
});

test.describe('mode changes: edges', () => {
  test('a reader below the track is not moved by a revert', async ({ page }) => {
    await enhanced(page);
    await page.evaluate(() => {
      const root = document.querySelector('[data-demo-root]')!.getBoundingClientRect();
      scrollTo({ top: scrollY + root.bottom - 100, behavior: 'instant' });
    });
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const before = await page.evaluate(() => scrollY);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('[data-demo-root]')).not.toHaveAttribute('data-demo-ready', /.*/);
    expect(await page.evaluate(() => scrollY)).toBe(before);
  });

  test('a flip while the demo module is still loading builds nothing', async ({ page }) => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const chunk = /\/demo\.[\w-]+\.js$/;
    await page.route(chunk, async (route) => {
      await gate;
      await route.continue();
    });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });
    const requested = page.waitForRequest(chunk);
    await page.locator('[data-demo-root]').scrollIntoViewIfNeeded();
    await requested;
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
    const loaded = page.waitForResponse(chunk);
    release();
    await loaded;
    await page.evaluate(() => new Promise((done) => setTimeout(done, 300)));
    await expect(page.locator('[data-demo-root]')).not.toHaveAttribute('data-demo-ready', /.*/);
    await expect(page.locator('[data-demo-stage]')).toHaveCount(0);
  });

  test('keyboard focus on the stage Skip demo link moves to the static one on a revert', async ({ page }) => {
    await enhanced(page);
    await scrollThrough(page, 0.5);
    await page.locator('[data-demo-stage] a.demo__skip').focus();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('[data-demo-stage]')).toHaveCount(0);
    await expect(page.locator('[data-demo-root] > [data-demo-bar] a.demo__skip')).toBeFocused();
  });
});

test.describe('skip demo: live caption', () => {
  test('the caption region is off while the final beat is held and polite again afterwards', async ({ page }) => {
    await enhanced(page);
    await scrollThrough(page, 0.3);
    const caption = page.locator('.demo__stage-caption');
    await expect(caption).toHaveAttribute('aria-live', 'polite');
    await page.locator('[data-demo-stage] a.demo__skip').click();
    await expect(caption).toHaveAttribute('aria-live', 'off');
    await expect(caption).toHaveAttribute('aria-live', 'polite');
    await expect(caption).toHaveText(lastBeat.caption);
  });
});
