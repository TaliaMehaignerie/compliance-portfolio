import { test, expect } from '@playwright/test';
import { listPages } from './lib/files.ts';
import { ancestorProblems, stickyShifts, type AncestorStyle } from './lib/sticky.ts';
import { pageUrl, targets } from './lib/targets.ts';

const wide = { width: 1280, height: 800 };

test('the demo stage stays sticky at wide width and no ancestor can break it', async ({ browser }) => {
  const context = await browser.newContext({ viewport: wide });
  const page = await context.newPage();
  await page.goto(pageUrl(targets.default, ''), { waitUntil: 'networkidle' });
  expect(await page.evaluate(() => document.documentElement.getAttribute('data-width'))).toBe('wide');

  await page.locator('[data-demo-root]').scrollIntoViewIfNeeded();
  await expect(page.locator('[data-demo-root]')).toHaveAttribute('data-demo-ready', '', { timeout: 10_000 });

  // Every ancestor of the stage, up to <html>, with the styles that would break sticking.
  const chain = await page.evaluate((): AncestorStyle[] => {
    const out: AncestorStyle[] = [];
    for (let el = document.querySelector('[data-demo-stage]')!.parentElement; el; el = el.parentElement) {
      const s = getComputedStyle(el);
      const cls = el.classList[0] ? `.${el.classList[0]}` : '';
      out.push({
        label: `<${el.tagName.toLowerCase()}${cls}>`,
        transform: s.transform,
        filter: s.filter,
        willChange: s.willChange,
        contain: s.contain,
        overflowX: s.overflowX,
        overflowY: s.overflowY,
      });
    }
    return out;
  });
  expect(chain.length).toBeGreaterThan(2);
  expect(ancestorProblems(chain)).toEqual([]);

  expect(await page.locator('[data-demo-stage]').evaluate((el) => getComputedStyle(el).position)).toBe('sticky');

  // Scroll through the track: the stage's top must not move while the page does.
  const { line, tops } = await page.evaluate(async () => {
    const stage = document.querySelector<HTMLElement>('[data-demo-stage]')!;
    const root = document.querySelector<HTMLElement>('[data-demo-root]')!;
    const stickyLine = parseFloat(getComputedStyle(stage).top);
    const travel = root.getBoundingClientRect().height - stage.offsetHeight;
    const rootTop = root.getBoundingClientRect().top + scrollY;
    const samples: number[] = [];
    for (const f of [0.1, 0.35, 0.6, 0.9]) {
      scrollTo({ top: rootTop - stickyLine + f * travel, behavior: 'instant' });
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      samples.push(stage.getBoundingClientRect().top);
    }
    return { line: stickyLine, tops: samples };
  });
  expect(stickyShifts(tops, line)).toEqual([]);

  // At the end of the track the stage must leave with the demo, not hang over the content after it.
  const overhang = await page.evaluate(async () => {
    const stage = document.querySelector<HTMLElement>('[data-demo-stage]')!;
    const root = document.querySelector<HTMLElement>('[data-demo-root]')!;
    scrollTo({ top: root.getBoundingClientRect().bottom + scrollY - innerHeight + 200, behavior: 'instant' });
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    return stage.getBoundingClientRect().bottom - root.getBoundingClientRect().bottom;
  });
  expect(overhang, 'px the stage hangs below the demo at the end of the track').toBeLessThanOrEqual(1);
  await context.close();
});

for (const { route } of listPages(targets.default.dir)) {
  test(`no animation runs under reduced motion: /${route}`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: wide, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto(pageUrl(targets.default, route), { waitUntil: 'networkidle' });
    const running: string[] = [];
    const maxScroll = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
      await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), Math.round(Math.max(0, maxScroll) * fraction));
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      running.push(
        ...(await page.evaluate(() =>
          document.getAnimations().map((a) => `${a.constructor.name} ${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? ''}`.trim()),
        )),
      );
    }
    expect([...new Set(running)], `animations running under reduced motion on /${route}`).toEqual([]);
    await context.close();
  });
}
