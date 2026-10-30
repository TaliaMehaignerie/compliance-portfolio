import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import { demoBeatIds } from '../../src/config/demo-beats.ts';
import { demoFinalBeatEvent, events } from '../../src/enhancements/events.ts';

// Story 7.1: the demo is an ordinary block the reader steps through (buttons, arrow keys, the wheel over it,
// a sideways swipe); scrolling the page never changes the beat and passes the demo.

type Beat = { id: string; label: string; caption: string; alt: string };
const beats: Beat[] = JSON.parse(readFileSync(join(process.cwd(), 'src', 'content', 'demo-beats.json'), 'utf8'));
const lastBeat = beats[beats.length - 1]!;
const wide = { width: 1280, height: 800 };
const phone = { width: 390, height: 844 };

const frames = (page: Page, count = 2) => page.evaluate((n) => new Promise((done) => {
  let left = n;
  const tick = () => (--left <= 0 ? done(true) : requestAnimationFrame(tick));
  requestAnimationFrame(tick);
}), count);

const resolveColor = (page: Page, css: string) =>
  page.evaluate((c) => {
    const el = document.createElement('div');
    el.style.color = c;
    document.body.append(el);
    const v = getComputedStyle(el).color;
    el.remove();
    return v;
  }, css);

// The demo is built at load; this waits for it and puts it in view.
async function enhanced(page: Page, viewport = wide) {
  await page.setViewportSize(viewport);
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(page.locator('[data-demo-root]')).toHaveAttribute('data-demo-ready', '');
  await page.locator('[data-demo-stage]').scrollIntoViewIfNeeded();
  await frames(page);
}

const currentIndex = (page: Page) =>
  page.locator('[data-demo-stage] ol.demo__tracker li').evaluateAll((els) => els.findIndex((el) => el.getAttribute('data-state') === 'current'));
const currentLabel = (page: Page) => page.locator('[data-demo-stage] [aria-current="step"]').textContent();
const nextButton = (page: Page) => page.getByRole('button', { name: 'Next step' });
const previousButton = (page: Page) => page.getByRole('button', { name: 'Previous step' });
const overStage = (page: Page) => page.locator('[data-demo-stage] .demo__stage-shot').hover();
const scrollY = (page: Page) => page.evaluate(() => window.scrollY);

// Counts pf:demo:final-beat on the page.
async function countFinalBeats(page: Page) {
  await page.evaluate((name) => {
    (window as unknown as { finalBeats: number }).finalBeats = 0;
    document.addEventListener(name, () => (window as unknown as { finalBeats: number }).finalBeats++);
  }, demoFinalBeatEvent);
  return () => page.evaluate(() => (window as unknown as { finalBeats: number }).finalBeats);
}
async function enhancedCounting(page: Page) {
  await page.setViewportSize(wide);
  await page.goto('/', { waitUntil: 'networkidle' });
  const count = await countFinalBeats(page);
  await expect(page.locator('[data-demo-root]')).toHaveAttribute('data-demo-ready', '');
  await page.locator('[data-demo-stage]').scrollIntoViewIfNeeded();
  return count;
}
// To the last beat by the Next button.
async function toLast(page: Page) {
  while ((await currentIndex(page)) < beats.length - 1) await nextButton(page).click();
  await expect.poll(() => currentIndex(page)).toBe(beats.length - 1);
}

test.describe('the built demo', () => {
  test('is built at load, whatever the width; the static bar and list are in the page but not displayed', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('[data-demo-root]')).toHaveAttribute('data-demo-ready', '');
    expect(await scrollY(page)).toBe(0);
    await expect(page.locator('[data-demo-stage] [data-demo-title]')).toHaveText('Demo of the live tool · step through it');
    const shown = await page.evaluate(() =>
      ['[data-demo-root] > [data-demo-bar]', '[data-demo-root] > [data-demo-steps]'].map((s) => getComputedStyle(document.querySelector(s)!).display),
    );
    expect(shown).toEqual(['none', 'none']);
    await expect(page.locator('[data-demo-root] > [data-demo-steps] > li')).toHaveCount(7);
  });

  test('is an ordinary block: not sticky, between 560px and 800px tall, and the page is far shorter than with the static list', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize(wide);
    await page.goto('/', { waitUntil: 'networkidle' });
    const staticHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('[data-demo-root]')).toHaveAttribute('data-demo-ready', '');
    await page.locator('[data-demo-stage]').scrollIntoViewIfNeeded();
    const stage = await page.locator('[data-demo-stage]').evaluate((el) => ({ position: getComputedStyle(el).position, height: el.getBoundingClientRect().height, touch: getComputedStyle(el).touchAction }));
    expect(stage.position).toBe('static');
    expect(stage.height).toBeGreaterThanOrEqual(560);
    expect(stage.height).toBeLessThanOrEqual(800);
    // Pinch zoom stays, so the tool's small text can be read on a phone.
    expect(stage.touch).toBe('pan-y pinch-zoom');
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThan(staticHeight - 1500);
    // A short window still gets a stage the screenshot can be read in.
    await page.setViewportSize({ width: 1280, height: 400 });
    expect(await page.locator('[data-demo-stage]').evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(560);
  });

  test('shows the first beat, one frame, and the tracker', async ({ page }) => {
    await enhanced(page);
    expect(await currentIndex(page)).toBe(0);
    await expect(page.locator('.demo__stage-caption')).toHaveText(beats[0]!.caption);
    const shown = await page.locator('[data-demo-stage] .demo__stage-shot img').evaluateAll((els) => els.map((i) => !(i as HTMLImageElement).hidden));
    expect(shown.filter(Boolean)).toHaveLength(1);
    expect(shown[0]).toBe(true);
  });

  test('scrolling the page never changes the beat, and the page scrolls past the demo', async ({ page }) => {
    await enhanced(page);
    await page.mouse.move(4, 4);
    const start = await scrollY(page);
    for (let i = 0; i < 12; i++) {
      await page.mouse.wheel(0, 200);
      await page.waitForTimeout(40);
    }
    expect(await scrollY(page)).toBeGreaterThan(start + 400);
    expect(await currentIndex(page)).toBe(0);
    // And by script, at any scroll position through the demo.
    for (const f of [0, 0.3, 0.6, 1]) {
      await page.evaluate((fraction) => {
        const r = document.querySelector('[data-demo-root]')!.getBoundingClientRect();
        window.scrollTo({ top: window.scrollY + r.top - 100 + fraction * r.height, behavior: 'instant' });
      }, f);
      await frames(page);
      expect(await currentIndex(page)).toBe(0);
    }
  });

  test('the wheel over the stage steps one beat per flick and the page stays still', async ({ page }) => {
    await enhanced(page);
    await overStage(page);
    const y = await scrollY(page);
    await page.mouse.wheel(0, 100);
    await expect.poll(() => currentIndex(page)).toBe(1);
    // The tail of the same flick: more events a few ms apart do nothing and do not scroll the page.
    for (let i = 0; i < 6; i++) {
      await page.mouse.wheel(0, 100);
      await page.waitForTimeout(20);
    }
    expect(await currentIndex(page)).toBe(1);
    expect(await scrollY(page)).toBe(y);
    // A new flick, after the wheel has been quiet.
    await page.waitForTimeout(300);
    await page.mouse.wheel(0, 100);
    await expect.poll(() => currentIndex(page)).toBe(2);
    await page.waitForTimeout(300);
    await page.mouse.wheel(0, -100);
    await expect.poll(() => currentIndex(page)).toBe(1);
    expect(await scrollY(page)).toBe(y);
    // Small deltas add up to a step.
    await page.waitForTimeout(300);
    for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 20);
    await expect.poll(() => currentIndex(page)).toBe(2);
  });

  test('at the first beat scrolling up, and at the last scrolling down, the page scrolls: the stage is not a trap', async ({ page }) => {
    await enhanced(page);
    await overStage(page);
    const top = await scrollY(page);
    await page.mouse.wheel(0, -200);
    await expect.poll(() => scrollY(page)).toBeLessThan(top);
    expect(await currentIndex(page)).toBe(0);
    await page.locator('[data-demo-stage]').scrollIntoViewIfNeeded();
    await toLast(page);
    await overStage(page);
    const bottom = await scrollY(page);
    await page.waitForTimeout(300);
    await page.mouse.wheel(0, 300);
    await expect.poll(() => scrollY(page)).toBeGreaterThan(bottom);
    expect(await currentIndex(page)).toBe(beats.length - 1);
  });

  test('a flick that steps onto the last beat is swallowed to its end, and Ctrl+wheel is left to zoom', async ({ page }) => {
    await enhanced(page);
    for (let i = 0; i < beats.length - 2; i++) await nextButton(page).click();
    await overStage(page);
    const y = await scrollY(page);
    await page.waitForTimeout(300);
    await page.mouse.wheel(0, 100);
    await expect.poll(() => currentIndex(page)).toBe(beats.length - 1);
    for (let i = 0; i < 5; i++) {
      await page.mouse.wheel(0, 100);
      await page.waitForTimeout(20);
    }
    expect(await scrollY(page)).toBe(y);
    await page.waitForTimeout(300);
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -100);
    await page.keyboard.up('Control');
    expect(await currentIndex(page)).toBe(beats.length - 1);
  });

  test('a line-mode wheel notch (Firefox) and a sideways trackpad swipe step the demo too', async ({ page }) => {
    await enhanced(page);
    const wheel = (init: { deltaX?: number; deltaY?: number; deltaMode?: number }) =>
      page.locator('[data-demo-stage] .demo__stage-shot').evaluate((el, i) => el.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, ...i })), init);
    await wheel({ deltaY: 3, deltaMode: 1 });
    await expect.poll(() => currentIndex(page)).toBe(1);
    await page.waitForTimeout(300);
    await wheel({ deltaX: 90, deltaY: 5 });
    await expect.poll(() => currentIndex(page)).toBe(2);
    await page.waitForTimeout(300);
    await wheel({ deltaX: -90, deltaY: 5 });
    await expect.poll(() => currentIndex(page)).toBe(1);
  });

  test('a held arrow key steps once, not through every beat', async ({ page }) => {
    await enhanced(page);
    await page.locator('[data-demo-stage] .demo__stage-caption').click();
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down('ArrowRight');
    await page.keyboard.up('ArrowRight');
    await expect.poll(() => currentIndex(page)).toBe(1);
    await page.waitForTimeout(200);
    expect(await currentIndex(page)).toBe(1);
  });

  test('a page opened on an anchor below the demo lands on it, though the stage is built while it glides there', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/#azure', { waitUntil: 'networkidle' });
    await expect(page.locator('[data-demo-root]')).toHaveAttribute('data-demo-ready', '');
    await page.waitForTimeout(800);
    const top = await page.locator('#azure').evaluate((el) => el.getBoundingClientRect().top);
    expect(top).toBeGreaterThan(-5);
    expect(top).toBeLessThan(200);
    expect(await scrollY(page)).toBeGreaterThan(1000);
    await page.goto('/#contact', { waitUntil: 'networkidle' });
    await expect(page.locator('[data-demo-root]')).toHaveAttribute('data-demo-ready', '');
    await page.waitForTimeout(800);
    await expect(page.locator('#contact')).toBeInViewport();
  });

  test('the stage\'s screenshots stay lazy until the reader steps, then the beats around the one shown are fetched', async ({ page }) => {
    await enhanced(page);
    const loading = () => page.locator('[data-demo-stage] .demo__stage-shot img').evaluateAll((els) => els.map((el) => (el as HTMLImageElement).loading));
    expect(await loading()).toEqual(Array(7).fill('lazy'));
    await nextButton(page).click();
    await expect.poll(loading).toEqual(['eager', 'eager', 'eager', 'eager', 'lazy', 'lazy', 'lazy']);
    await page.locator('[data-demo-stage] a.demo__skip').click();
    await expect.poll(async () => (await loading())[6]).toBe('eager');
    expect((await loading())[5]).toBe('eager');
  });

  test('on a phone the stage is the same height on every beat, whatever the frame\'s shape', async ({ page }) => {
    await enhanced(page, phone);
    const heights: number[] = [];
    for (let i = 0; i < beats.length; i++) {
      if (i > 0) await nextButton(page).click();
      heights.push(await page.locator('[data-demo-stage]').evaluate((el) => el.getBoundingClientRect().height));
    }
    expect(Math.max(...heights) - Math.min(...heights), JSON.stringify(heights)).toBeLessThanOrEqual(1);
  });

  test('the buttons step, and at either end the one that cannot go further is aria-disabled, inert and still focusable', async ({ page }) => {
    await enhanced(page);
    await expect(previousButton(page)).toHaveAttribute('aria-disabled', 'true');
    await expect(nextButton(page)).toHaveAttribute('aria-disabled', 'false');
    // Playwright treats aria-disabled as not clickable; a real reader can click it and nothing happens.
    await previousButton(page).click({ force: true });
    expect(await currentIndex(page)).toBe(0);
    await nextButton(page).click();
    await expect.poll(() => currentIndex(page)).toBe(1);
    await expect(previousButton(page)).toHaveAttribute('aria-disabled', 'false');
    await toLast(page);
    await expect(nextButton(page)).toHaveAttribute('aria-disabled', 'true');
    await nextButton(page).focus();
    await nextButton(page).click({ force: true });
    expect(await currentIndex(page)).toBe(beats.length - 1);
    await expect(nextButton(page)).toBeFocused();
    await previousButton(page).click();
    await expect.poll(() => currentIndex(page)).toBe(beats.length - 2);
    // Their focus ring, and the names.
    await previousButton(page).focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(previousButton(page)).toBeFocused();
    await expect(previousButton(page)).toHaveCSS('outline-width', '2px');
  });

  test('ArrowLeft and ArrowRight step while focus is in the stage, including after a click on it', async ({ page }) => {
    await enhanced(page);
    await page.locator('[data-demo-stage] .demo__stage-caption').click();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => currentIndex(page)).toBe(1);
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => currentIndex(page)).toBe(2);
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => currentIndex(page)).toBe(1);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    expect(await currentIndex(page)).toBe(0);
    // From a button, too; and a modified arrow key is left alone.
    await nextButton(page).focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => currentIndex(page)).toBe(1);
    await page.keyboard.press('Shift+ArrowRight');
    expect(await currentIndex(page)).toBe(1);
    // Outside the stage the arrow keys do nothing to it.
    await page.locator('#nist-browser h2').click();
    await page.keyboard.press('ArrowRight');
    expect(await currentIndex(page)).toBe(1);
  });

  test('tracker: labelled list, one current step at weight 600, done and pending marks, coral only on Hard block', async ({ page }) => {
    await enhanced(page);
    await nextButton(page).click();
    await nextButton(page).click();
    await expect.poll(() => currentIndex(page)).toBe(2);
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
    await expect(page.locator('.demo__stage-caption')).toHaveText(beats[2]!.caption);
  });

  test('the tracker label of a pending step is muted and a done step is primary', async ({ page }) => {
    await enhanced(page);
    for (let i = 0; i < 4; i++) await nextButton(page).click();
    await expect.poll(() => currentIndex(page)).toBe(4);
    const colors = await page.locator('[data-demo-tracker-label]').evaluateAll((els) => els.map((el) => getComputedStyle(el.parentElement!).color));
    const primary = await resolveColor(page, 'var(--color-text-primary)');
    const muted = await resolveColor(page, 'var(--color-text-muted)');
    expect(colors[0]).toBe(primary);
    expect(colors[4]).toBe(primary);
    expect(colors[6]).toBe(muted);
  });

  test('keyboard order: the card\'s buttons, Previous, Next, Skip demo, the AI note', async ({ page }) => {
    await enhanced(page);
    await page.locator('#nist-browser a.btn--ghost').focus();
    await page.keyboard.press('Tab');
    await expect(previousButton(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(nextButton(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('[data-demo-stage] a.demo__skip')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('#nist-browser-ai-note')).toBeFocused();
  });

  test('Skip demo lands on the AI note and leaves the final beat showing', async ({ page }) => {
    await enhanced(page);
    await page.locator('[data-demo-stage] a.demo__skip').click();
    await expect(page.locator('#nist-browser-ai-note')).toBeFocused();
    await expect(page.locator('#nist-browser-ai-note')).toBeInViewport();
    expect(await currentIndex(page)).toBe(beats.length - 1);
    await expect(page.locator('.demo__stage-caption')).toHaveText(lastBeat.caption);
  });
});

test.describe('touch and phones', () => {
  test.use({ hasTouch: true });

  // A swipe by touch events from the browser's own input path, so pointer events and touch-action behave as for a finger.
  async function swipe(page: Page, from: [number, number], to: [number, number], steps = 6) {
    const cdp = await page.context().newCDPSession(page);
    const point = (x: number, y: number) => ({ x, y, id: 1 });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(...from)] });
    for (let i = 1; i <= steps; i++) {
      const x = from[0] + ((to[0] - from[0]) * i) / steps;
      const y = from[1] + ((to[1] - from[1]) * i) / steps;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(x, y)] });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  }
  const shotCentre = async (page: Page) => {
    const box = (await page.locator('[data-demo-stage] .demo__stage-shot').boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + Math.min(box.height / 2, 150), width: box.width };
  };

  for (const [label, viewport] of [['a phone', phone], ['a laptop with a touch screen', wide]] as const) {
    test(`${label}: a sideways swipe steps the demo (left is next), a vertical one scrolls the page, a mouse drag does nothing`, async ({ page }) => {
      await enhanced(page, viewport);
      const { x, y, width } = await shotCentre(page);
      await swipe(page, [x + width / 4, y], [x - width / 4, y]);
      await expect.poll(() => currentIndex(page)).toBe(1);
      await swipe(page, [x + width / 4, y], [x - width / 4, y]);
      await expect.poll(() => currentIndex(page)).toBe(2);
      await swipe(page, [x - width / 4, y], [x + width / 4, y]);
      await expect.poll(() => currentIndex(page)).toBe(1);
      // Too short, or mostly vertical: nothing.
      await swipe(page, [x, y], [x - 20, y]);
      await swipe(page, [x, y + 60], [x - 50, y - 120]);
      await page.waitForTimeout(200);
      expect(await currentIndex(page)).toBe(1);
      // The page itself still scrolls under a vertical swipe.
      const before = await scrollY(page);
      await swipe(page, [x, y + 120], [x, y - 120], 10);
      await expect.poll(() => scrollY(page)).toBeGreaterThan(before);
      expect(await currentIndex(page)).toBe(1);
      // A mouse drag is not a swipe.
      await page.mouse.move(x + 100, y);
      await page.mouse.down();
      await page.mouse.move(x - 150, y, { steps: 6 });
      await page.mouse.up();
      expect(await currentIndex(page)).toBe(1);
    });
  }

  test('at 390px the stage fits the window, is as tall as its content, and the screenshot is as wide as the card allows', async ({ page }) => {
    await enhanced(page, phone);
    const fit = await page.evaluate(() => {
      const stage = document.querySelector('[data-demo-stage]')!.getBoundingClientRect();
      const image = [...document.querySelectorAll<HTMLImageElement>('[data-demo-stage] .demo__stage-shot img')].find((i) => !i.hidden)!.getBoundingClientRect();
      return { scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth, stageRight: stage.right, imageWidth: image.width, stageWidth: stage.width, stageHeight: stage.height };
    });
    expect(fit.scroll).toBeLessThanOrEqual(fit.client);
    expect(fit.stageRight).toBeLessThanOrEqual(fit.client);
    expect(fit.imageWidth).toBeGreaterThan(fit.stageWidth - 40);
    expect(fit.stageHeight).toBeLessThan(1400);
    // Both step buttons are at least 24px each way, and wrap rather than overflow.
    for (const button of [previousButton(page), nextButton(page)]) {
      const box = (await button.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(24);
      expect(box.x + box.width).toBeLessThanOrEqual(fit.client);
    }
  });
});

test.describe('the demo falls back to the static sequence', () => {
  async function expectStatic(page: Page) {
    await page.locator('[data-demo-root]').scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    await expect(page.locator('[data-demo-root]')).not.toHaveAttribute('data-demo-ready', /.*/);
    await expect(page.locator('[data-demo-stage]')).toHaveCount(0);
    await expect(page.locator('[data-demo-root] [data-demo-steps] > li')).toHaveCount(7);
    expect(await page.locator('[data-demo-root] > [data-demo-steps]').evaluate((el) => getComputedStyle(el).display)).not.toBe('none');
    await expect(page.locator('[data-demo-root] [data-demo-title]')).toHaveText('Demo of the live tool · 7 steps');
  }

  test('the demo module fails to load', async ({ page }) => {
    await page.route(/\/demo\.[\w-]+\.js$/, (route) => route.abort());
    await page.setViewportSize(wide);
    await page.goto('/', { waitUntil: 'networkidle' });
    await expectStatic(page);
  });

  test('a failure after the stage is built removes the stage and the ready attribute', async ({ page }) => {
    // The stage is in the page and marked ready when its listeners go on; make the last of them throw. A
    // recorder (installed first) notes that the attribute was set at all, so a pass is not just "nothing
    // ever happened".
    await page.addInitScript(() => {
      (window as unknown as { readySet: number }).readySet = 0;
      new MutationObserver((records) => {
        for (const r of records) if (r.attributeName === 'data-demo-ready' && r.oldValue === null) (window as unknown as { readySet: number }).readySet++;
      }).observe(document, { attributes: true, attributeOldValue: true, subtree: true, attributeFilter: ['data-demo-ready'] });
      const add = EventTarget.prototype.addEventListener;
      EventTarget.prototype.addEventListener = function (this: EventTarget, type: string, ...rest: unknown[]) {
        if (type === 'pointercancel' && (this as Element).matches?.('[data-demo-stage]')) throw new Error('listener refused');
        return (add as (...a: unknown[]) => void).call(this, type, ...rest);
      } as typeof add;
    });
    await page.setViewportSize(wide);
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect.poll(() => page.evaluate(() => (window as unknown as { readySet: number }).readySet)).toBe(1);
    await expect(page.locator('[data-demo-root]')).not.toHaveAttribute('data-demo-ready', /.*/);
    await expect(page.locator('[data-demo-stage]')).toHaveCount(0);
    await expect(page.locator('[data-demo-root] [data-demo-steps] > li')).toHaveCount(7);
    expect(await page.locator('[data-demo-root] > [data-demo-steps]').evaluate((el) => getComputedStyle(el).display)).not.toBe('none');
  });

  test('init fails before anything is added, and the static sequence stays', async ({ page }) => {
    // The module needs the bar to build the stage; without it init throws right after reading the beats.
    await page.addInitScript(() => {
      new MutationObserver(() => document.querySelector('[data-demo-root] > [data-demo-bar]')?.remove()).observe(document, { childList: true, subtree: true });
    });
    await page.setViewportSize(wide);
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await expect(page.locator('[data-demo-root]')).not.toHaveAttribute('data-demo-ready', /.*/);
    await expect(page.locator('[data-demo-stage]')).toHaveCount(0);
    await expect(page.locator('[data-demo-root] [data-demo-steps] > li')).toHaveCount(7);
  });

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('the static sequence stays, at a laptop and at a phone width', async ({ page }) => {
      await page.setViewportSize(wide);
      await page.goto('/', { waitUntil: 'networkidle' });
      await expectStatic(page);
      await page.setViewportSize(phone);
      await expectStatic(page);
    });
  });

  test.describe('JS off', () => {
    test.use({ javaScriptEnabled: false });
    test('the static sequence stays', async ({ page }) => {
      await page.setViewportSize(wide);
      await page.goto('/');
      await expect(page.locator('[data-demo-stage]')).toHaveCount(0);
      await expect(page.locator('[data-demo-root] [data-demo-steps] > li')).toHaveCount(7);
    });
  });
});

test.describe('the final-beat event', () => {
  test('is registered as a moment event', () => {
    expect(events[demoFinalBeatEvent]).toEqual({ kind: 'moment', emitter: 'NIST demo' });
  });

  test('is sent once after 600ms on the last beat, however it was reached, and nothing breaks without a listener', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    const count = await enhancedCounting(page);
    expect(await count()).toBe(0);
    for (let i = 0; i < beats.length - 2; i++) await nextButton(page).click();
    await page.waitForTimeout(800);
    expect(await count(), 'not before the last beat').toBe(0);
    await nextButton(page).click();
    await page.waitForTimeout(300);
    expect(await count(), 'still dwelling').toBe(0);
    await expect.poll(count).toBe(1);
    await page.waitForTimeout(900);
    expect(await count(), 'once per stay').toBe(1);
    // Away and back again, by the keys: a second stay is a second event.
    await page.locator('[data-demo-stage] .demo__stage-caption').click();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowRight');
    await expect.poll(count).toBe(2);
    expect(errors).toEqual([]);
  });

  test('is not sent for a quick pass, when the demo is skipped, or when the mode ends within the 600ms', async ({ page }) => {
    const count = await enhancedCounting(page);
    for (let i = 0; i < beats.length - 1; i++) await nextButton(page).click();
    await previousButton(page).click(); // gone again at once
    await page.waitForTimeout(900);
    expect(await count(), 'quick pass').toBe(0);
    await nextButton(page).click();
    await page.locator('[data-demo-stage] [data-demo-skip]').click();
    await page.waitForTimeout(1200);
    expect(await count(), 'skipped').toBe(0);
    await previousButton(page).click();
    await nextButton(page).click();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(1000);
    expect(await count(), 'mode ended').toBe(0);
  });

  test('is not sent when the reader steps to the last beat and scrolls away within the 600ms', async ({ page }) => {
    const count = await enhancedCounting(page);
    for (let i = 0; i < beats.length - 1; i++) await nextButton(page).click();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(1000);
    expect(await count()).toBe(0);
  });

  test('is not sent when the demo is built', async ({ page }) => {
    const count = await enhancedCounting(page);
    await page.waitForTimeout(900);
    expect(await count()).toBe(0);
  });
});

test.describe('skip demo', () => {
  for (const how of ['click', 'Enter'] as const) {
    test(`${how}: lands on the AI note, shows the final beat without the event, and the stage still steps`, async ({ page }) => {
      const count = await enhancedCounting(page);
      await nextButton(page).click();
      await nextButton(page).click();
      await expect.poll(() => currentLabel(page)).toContain(beats[2]!.label);
      const skip = page.locator('[data-demo-stage] a.demo__skip');
      if (how === 'click') await skip.click();
      else {
        await skip.focus();
        await page.keyboard.press('Enter');
      }
      const states = await page.locator('[data-demo-stage] ol.demo__tracker li').evaluateAll((els) => els.map((el) => el.getAttribute('data-state')));
      expect(states).toEqual(['done', 'done', 'done', 'done', 'done', 'done', 'current']);
      await expect(page.locator('#nist-browser-ai-note')).toBeFocused();
      await expect(page.locator('#nist-browser-ai-note')).toBeInViewport();
      await expect(page.locator('.demo__stage-caption')).toHaveText(lastBeat.caption);
      await page.waitForTimeout(900);
      expect(await count()).toBe(0);
      // Back to the demo: it is where Skip left it and the buttons work.
      await page.locator('[data-demo-stage]').scrollIntoViewIfNeeded();
      await previousButton(page).click();
      await expect.poll(() => currentIndex(page)).toBe(beats.length - 2);
    });
  }

  test('the caption region is off while Skip demo moves focus, and polite again afterwards', async ({ page }) => {
    await enhanced(page);
    await nextButton(page).click();
    const caption = page.locator('.demo__stage-caption');
    await expect(caption).toHaveAttribute('aria-live', 'polite');
    await page.locator('[data-demo-stage] a.demo__skip').click();
    await expect(caption).toHaveAttribute('aria-live', 'off');
    await expect(caption).toHaveAttribute('aria-live', 'polite');
    await expect(caption).toHaveText(lastBeat.caption);
  });
});

test.describe('mode changes and the reader\'s place', () => {
  // How far below the window's top an element is; a reader's place is kept when this does not change.
  const noteTop = (page: Page) => page.locator('#nist-browser details').evaluate((el) => el.getBoundingClientRect().top);
  const stepTop = (page: Page, id: string) =>
    page.locator(`[data-demo-root] [data-demo-steps] > [data-demo-beat="${id}"]`).evaluate((el) => el.getBoundingClientRect().top);

  test('reduced motion reverts to the static sequence with the reader on the same beat, and full motion builds it again', async ({ page }) => {
    const count = await enhancedCounting(page);
    for (let i = 0; i < 3; i++) await nextButton(page).click();
    await expect.poll(() => currentLabel(page)).toContain(beats[3]!.label);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('[data-demo-root]')).not.toHaveAttribute('data-demo-ready', /.*/);
    await expect(page.locator('[data-demo-stage]')).toHaveCount(0);
    expect(await page.locator('[data-demo-root] > [data-demo-steps]').evaluate((el) => getComputedStyle(el).display)).not.toBe('none');
    // The reader was inside the demo: the step for their beat is where the stage's top was.
    expect(Math.abs((await stepTop(page, beats[3]!.id)) - 24)).toBeLessThanOrEqual(40);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('[data-demo-root]')).toHaveAttribute('data-demo-ready', '');
    await expect(page.locator('[data-demo-stage]')).toHaveCount(1);
    expect(await count()).toBe(0);
  });

  test('a width change does not revert or rebuild the demo', async ({ page }) => {
    await enhanced(page);
    await nextButton(page).click();
    await page.setViewportSize(phone);
    await frames(page);
    await expect(page.locator('[data-demo-root]')).toHaveAttribute('data-demo-ready', '');
    expect(await currentIndex(page)).toBe(1);
    await page.setViewportSize(wide);
    await frames(page);
    expect(await currentIndex(page)).toBe(1);
  });

  test('a reader below the demo keeps their place when the stage reverts and when it comes back', async ({ page }) => {
    await enhanced(page);
    await page.locator('#nist-browser details').scrollIntoViewIfNeeded();
    await frames(page);
    const before = await noteTop(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('[data-demo-root]')).not.toHaveAttribute('data-demo-ready', /.*/);
    await frames(page);
    expect(Math.abs((await noteTop(page)) - before)).toBeLessThanOrEqual(2);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('[data-demo-root]')).toHaveAttribute('data-demo-ready', '');
    await frames(page);
    expect(Math.abs((await noteTop(page)) - before)).toBeLessThanOrEqual(2);
  });

  test('a reader above the demo is not moved by a revert', async ({ page }) => {
    await enhanced(page);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('[data-demo-root]')).not.toHaveAttribute('data-demo-ready', /.*/);
    expect(await scrollY(page)).toBe(0);
  });

  test('a page loaded under reduced motion builds nothing until the mode allows it', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize(wide);
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
    await page.waitForTimeout(500);
    await expect(page.locator('[data-demo-root]')).not.toHaveAttribute('data-demo-ready', /.*/);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('[data-demo-root]')).toHaveAttribute('data-demo-ready', '');
  });

  test('a flip while the demo module is still loading builds nothing', async ({ page }) => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const chunk = /\/demo\.[\w-]+\.js$/;
    await page.route(chunk, async (route) => {
      await gate;
      await route.continue();
    });
    await page.setViewportSize(wide);
    const requested = page.waitForRequest(chunk);
    await page.goto('/', { waitUntil: 'commit' });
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
    await page.locator('[data-demo-stage] a.demo__skip').focus();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('[data-demo-stage]')).toHaveCount(0);
    await expect(page.locator('[data-demo-root] > [data-demo-bar] a.demo__skip')).toBeFocused();
  });
});
