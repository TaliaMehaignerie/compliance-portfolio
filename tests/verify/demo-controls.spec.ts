import { mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import { pageUrl, targets } from './lib/targets.ts';

// Story 7.1: the NIST demo never holds the page. In the built site, with the pointer outside the demo the page scrolls
// past it and the beat never changes; the beat moves only by the buttons, the arrow keys, the wheel while the pointer
// is over the stage (passing through to the page at both ends) and, on touch, a sideways swipe.

const laptop = { width: 1280, height: 800 };
const phone = { width: 390, height: 844 };
const beatCount = 7;

async function open(page: Page) {
  await page.goto(pageUrl(targets.default, ''), { waitUntil: 'networkidle' });
  await expect(page.locator('[data-demo-root]')).toHaveAttribute('data-demo-ready', '', { timeout: 10_000 });
  await page.locator('[data-demo-stage]').scrollIntoViewIfNeeded();
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
}
const beat = (page: Page) =>
  page.locator('[data-demo-stage] ol.demo__tracker li').evaluateAll((els) => els.findIndex((el) => el.getAttribute('data-state') === 'current'));
const scrollY = (page: Page) => page.evaluate(() => window.scrollY);
const next = (page: Page) => page.getByRole('button', { name: 'Next step' });
const previous = (page: Page) => page.getByRole('button', { name: 'Previous step' });

test('scrolling with the pointer outside the demo passes it and never changes the beat', async ({ browser }) => {
  const context = await browser.newContext({ viewport: laptop });
  const page = await context.newPage();
  await open(page);
  // The demo is an ordinary block: not sticky, and not taller than the window plus a little.
  const box = await page.locator('[data-demo-stage]').evaluate((el) => ({ position: getComputedStyle(el).position, height: el.getBoundingClientRect().height }));
  expect(box.position).toBe('static');
  expect(box.height).toBeLessThanOrEqual(800);
  await page.mouse.move(5, 5);
  const from = await page.evaluate(() => document.querySelector('[data-demo-root]')!.getBoundingClientRect().top + window.scrollY);
  // Scroll from above the demo to below it, in wheel steps, with the pointer in the page's margin.
  await page.evaluate((top) => window.scrollTo({ top: top - 300, behavior: 'instant' }), from);
  for (let i = 0; i < 14; i++) {
    await page.mouse.wheel(0, 150);
    await page.waitForTimeout(30);
    expect(await beat(page), `after ${i + 1} wheel steps`).toBe(0);
  }
  const bottom = await page.evaluate(() => document.querySelector('[data-demo-root]')!.getBoundingClientRect().bottom);
  expect(bottom, 'the demo has been passed').toBeLessThan(0);
  await context.close();
});

test('the wheel over the stage steps one beat per flick, and passes through to the page at both ends', async ({ browser }) => {
  const context = await browser.newContext({ viewport: laptop });
  const page = await context.newPage();
  await open(page);
  await page.locator('[data-demo-stage] .demo__stage-shot').hover();
  const y = await scrollY(page);
  await page.mouse.wheel(0, 100);
  await expect.poll(() => beat(page)).toBe(1);
  expect(await scrollY(page)).toBe(y);
  // At the first beat, scrolling up leaves the demo.
  await page.waitForTimeout(300);
  await page.mouse.wheel(0, -100);
  await expect.poll(() => beat(page)).toBe(0);
  await page.waitForTimeout(300);
  await page.mouse.wheel(0, -200);
  await expect.poll(() => scrollY(page)).toBeLessThan(y);
  // At the last beat, scrolling down leaves it too.
  await page.locator('[data-demo-stage]').scrollIntoViewIfNeeded();
  while ((await beat(page)) < beatCount - 1) await next(page).click();
  await page.locator('[data-demo-stage] .demo__stage-shot').hover();
  const end = await scrollY(page);
  await page.waitForTimeout(300);
  await page.mouse.wheel(0, 300);
  await expect.poll(() => scrollY(page)).toBeGreaterThan(end);
  expect(await beat(page)).toBe(beatCount - 1);
  await context.close();
});

for (const [name, viewport] of [['laptop', laptop], ['phone', phone]] as const) {
  test(`the buttons and the arrow keys step the demo, and the ends are aria-disabled (${name})`, async ({ browser }) => {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    await open(page);
    await expect(previous(page)).toHaveAttribute('aria-disabled', 'true');
    await next(page).click();
    await expect.poll(() => beat(page)).toBe(1);
    await page.locator('[data-demo-stage] .demo__stage-caption').click();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => beat(page)).toBe(2);
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => beat(page)).toBe(1);
    while ((await beat(page)) < beatCount - 1) await next(page).click();
    await expect(next(page)).toHaveAttribute('aria-disabled', 'true');
    await expect(previous(page)).toHaveAttribute('aria-disabled', 'false');
    // Nothing is clipped at this width: the page does not scroll sideways.
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await context.close();
  });
}

for (const [name, viewport] of [['phone', phone], ['laptop with a touch screen', laptop]] as const) {
  test(`a sideways swipe steps the demo under touch emulation (${name})`, async ({ browser }) => {
    const context = await browser.newContext({ viewport, hasTouch: true });
    const page = await context.newPage();
    await open(page);
    const box = (await page.locator('[data-demo-stage] .demo__stage-shot').boundingBox())!;
    const y = box.y + Math.min(box.height / 2, 120);
    const cx = box.x + box.width / 2;
    const swipe = async (from: number, to: number, fromY = y, toY = y) => {
      const cdp = await context.newCDPSession(page);
      const point = (x: number, py: number) => ({ x, y: py, id: 1 });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(from, fromY)] });
      for (let i = 1; i <= 6; i++) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(from + ((to - from) * i) / 6, fromY + ((toY - fromY) * i) / 6)] });
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await cdp.detach();
    };
    await swipe(cx + box.width / 4, cx - box.width / 4);
    await expect.poll(() => beat(page)).toBe(1);
    await swipe(cx - box.width / 4, cx + box.width / 4);
    await expect.poll(() => beat(page)).toBe(0);
    // A vertical swipe scrolls the page and leaves the beat alone.
    const before = await scrollY(page);
    await swipe(cx, cx, y + 120, y - 120);
    await expect.poll(() => scrollY(page)).toBeGreaterThan(before);
    expect(await beat(page)).toBe(0);
    await context.close();
  });
}

// For a human to look at before any deploy (the folder is gitignored): the stage at 390px on its first beat and on the
// Hard block beat, so its legibility on a phone is judged by eye as well as measured.
test('the stage at 390px fits the window and its screenshots are written for a look', async ({ browser }) => {
  const context = await browser.newContext({ viewport: phone, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await open(page);
  const outDir = join(process.cwd(), 'verify-screenshots');
  mkdirSync(outDir, { recursive: true });
  for (const [name, steps] of [['first-beat', 0], ['hard-block', 2]] as const) {
    for (let i = 0; i < steps; i++) await next(page).click();
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const fit = await page.evaluate(() => {
      const stage = document.querySelector('[data-demo-stage]')!.getBoundingClientRect();
      const image = [...document.querySelectorAll<HTMLImageElement>('[data-demo-stage] .demo__stage-shot img')].find((el) => !el.hidden)!.getBoundingClientRect();
      return { right: stage.right, left: stage.left, client: document.documentElement.clientWidth, imageWidth: image.width, stageWidth: stage.width };
    });
    expect(fit.left).toBeGreaterThanOrEqual(0);
    expect(fit.right).toBeLessThanOrEqual(fit.client);
    // The screenshot takes the width the card gives it, so the tool's own text is as large as it can be.
    expect(fit.imageWidth).toBeGreaterThan(fit.stageWidth - 40);
    const path = join(outDir, `demo-stage-phone-390-${name}.png`);
    await page.locator('[data-demo-stage]').screenshot({ path });
    expect(statSync(path).size).toBeGreaterThan(0);
  }
  await context.close();
});
