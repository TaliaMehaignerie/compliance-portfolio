import { test, expect, type Page } from '@playwright/test';
import { events, sectionChangeEvent } from '../../src/enhancements/events.ts';
import { pickSection, referenceLine } from '../../src/enhancements/core/section-line.ts';

// Story 4.2: the section observer. It alone decides which `data-section` the reader is in, mirrors it to
// <html data-current-section> and sends pf:sections:current-change.

const order = {
  '/': ['summary', 'gap-analysis', 'nist-browser', 'azure', 'contact'],
  '/about/': ['about-intro', 'background', 'why-compliance', 'internship', 'outside-work', 'contact'],
};

test.describe('the reference line', () => {
  test('sits at 40% of the viewport until the last viewport of scrolling, then slides to the bottom', () => {
    expect(referenceLine(800, 5000, 0)).toBeCloseTo(320);
    expect(referenceLine(800, 800, 4200)).toBeCloseTo(320);
    expect(referenceLine(800, 400, 4600)).toBeCloseTo(320 + 480 * 0.5);
    expect(referenceLine(800, 0, 5000)).toBeCloseTo(800);
    expect(referenceLine(800, -20, 5020)).toBeCloseTo(800);
  });

  test('a short page starts at 40% too, and the line only moves down the page as the reader scrolls down', () => {
    // 1400px of viewport on a page 2000px tall: there is no scrolling yet, so no slide yet.
    expect(referenceLine(1400, 600, 0)).toBeCloseTo(560);
    const page = 2000;
    let last = -Infinity;
    for (let scrolled = 0; scrolled <= 600; scrolled += 25) {
      const placeOnPage = scrolled + referenceLine(1400, 600 - scrolled, scrolled);
      expect(placeOnPage, `${scrolled}px down`).toBeGreaterThanOrEqual(last);
      last = placeOnPage;
    }
    expect(last).toBeCloseTo(page);
  });

  test('picks the last section at or above the line, or the first when none is', () => {
    expect(pickSection([-500, -50, 300, 900], 320)).toBe(2);
    expect(pickSection([-500, -50, 300, 900], 299)).toBe(1);
    expect(pickSection([100, 400, 900], 50)).toBe(0);
    expect(pickSection([100, 400, 900], 900)).toBe(2);
    expect(pickSection([], 100)).toBe(0);
  });
});

test('the event is registered as a state event that mirrors data-current-section', () => {
  expect(events[sectionChangeEvent]).toEqual({ kind: 'state', emitter: 'section observer', mirrors: ['data-current-section'] });
});

const recordEvents = (page: Page) =>
  page.addInitScript((name) => {
    const seen: { current: string; previous: string | null }[] = [];
    (window as unknown as { seen: typeof seen }).seen = seen;
    document.addEventListener(name, (e) => seen.push((e as CustomEvent).detail));
  }, sectionChangeEvent);
const seenEvents = (page: Page) => page.evaluate(() => (window as unknown as { seen: { current: string; previous: string | null }[] }).seen);

const scrollTo = async (page: Page, fraction: number) => {
  await page.evaluate((f) => window.scrollTo({ top: Math.round((document.documentElement.scrollHeight - innerHeight) * f), behavior: 'instant' }), fraction);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
};
const currentSection = (page: Page) => page.evaluate(() => document.documentElement.getAttribute('data-current-section'));

for (const [path, sections] of Object.entries(order)) {
  test.describe(path, () => {
    for (const viewport of [{ width: 1280, height: 800 }, { width: 1280, height: 1400 }, { width: 390, height: 800 }]) {
      test(`every section is current in turn, down and back up (${viewport.width} x ${viewport.height})`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await recordEvents(page);
        await page.goto(path);
        // A tall window can already have the second section's top above the line at the top of the page.
        const first = (await currentSection(page))!;
        const start = sections.indexOf(first);
        expect(start, 'the page starts on its first or second section').toBeLessThanOrEqual(1);
        const down: string[] = [first];
        for (let i = 0; i <= 80; i++) {
          await scrollTo(page, i / 80);
          const now = (await currentSection(page))!;
          if (down.at(-1) !== now) down.push(now);
        }
        // No section is skipped, and the end of the page is the last section.
        expect(down).toEqual(sections.slice(start));
        expect(await currentSection(page)).toBe(sections.at(-1));
        const up: string[] = [];
        for (let i = 80; i >= 0; i--) {
          await scrollTo(page, i / 80);
          const now = (await currentSection(page))!;
          if (up.at(-1) !== now) up.push(now);
        }
        expect(up).toEqual([...sections.slice(start)].reverse());
      });
    }

    test('sends one event per change, starting with an init event whose previous is null', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await recordEvents(page);
      await page.goto(path);
      for (let i = 0; i <= 40; i++) await scrollTo(page, i / 40);
      const seen = await seenEvents(page);
      expect(seen.map((e) => e.current)).toEqual(sections);
      expect(seen.map((e) => e.previous)).toEqual([null, ...sections.slice(0, -1)]);
    });
  });
}

test.describe('deep links', () => {
  test('/#nist-browser starts in that section and sends nothing else after load', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await recordEvents(page);
    await page.goto('/#nist-browser');
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => new Promise((done) => setTimeout(done, 300)));
    expect(await seenEvents(page)).toEqual([{ current: 'nist-browser', previous: null }]);
    expect(await currentSection(page)).toBe('nist-browser');
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(500);
  });

  for (const [path, hash, section] of [
    ['/', '#azure', 'azure'],
    ['/', '#contact', 'contact'],
    ['/', '#nist-browser-ai-note', 'nist-browser'],
    ['/', '#summary', 'summary'],
  ] as const) {
    test(`${path}${hash}: the section it names is current after the browser's jump and the hold, with no event after the first`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await recordEvents(page);
      await page.goto(path + hash);
      await page.waitForLoadState('networkidle');
      // Past the 150ms quiet wait and the 1s fallback (a hash at the very top never scrolls).
      await page.evaluate(() => new Promise((done) => setTimeout(done, 1400)));
      expect(await currentSection(page)).toBe(section);
      expect(await seenEvents(page)).toEqual([{ current: section, previous: null }]);
    });
  }

  test('an element inside a section sets that section, and a hash naming nothing leaves it to the scroll', async ({ page }) => {
    await page.goto('/#nist-browser-ai-note');
    expect(await currentSection(page)).toBe('nist-browser');
    const other = await page.context().newPage();
    await other.goto('/#no-such-thing');
    expect(await currentSection(other)).toBe('summary');
  });
});

test('with JS off there is no current section', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  expect(await currentSection(page)).toBeNull();
  await context.close();
});
