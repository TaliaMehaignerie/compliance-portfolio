import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import { scenery } from '../../src/config/flags.ts';
import { listPages } from './lib/files.ts';
import { fireflySizeProblems, fireflyTokenProblems, parseTokens, type FireflyMeasure } from './lib/luminance.ts';
import { collectBlockers, overlapProblems, type Box } from './lib/overlap.ts';
import { pageUrl, targets } from './lib/targets.ts';

// The fireflies are the one scenery element allowed above the luminance ceiling, so they are held to what
// makes that safe: two warm tokens and no more, at most twelve points, a core of at most 4px and a glow of
// at most 12px, and none ever over any text or control. The last is measured at several scroll positions
// and at four points along every loop, on both pages and at several window widths.
test.skip(!scenery, 'the scenery flag is off: there are no fireflies to check');

test('the two firefly tokens are the exception: warm, and no third', () => {
  const css = readFileSync(join(process.cwd(), 'src', 'styles', 'tokens.css'), 'utf8');
  expect(fireflyTokenProblems(parseTokens(css))).toEqual([]);
});

const widths = [1280, 1600, 1920];
const fractions = [0, 0.2, 0.4, 0.6, 0.8, 1];
const phases = [0, 0.25, 0.5, 0.75];

// Every firefly's glow box (its core and the glow around it), cut to the part of its gutter it can be seen in,
// and the size of each as the browser has it.
async function visibleFireflies(page: Page): Promise<{ boxes: Box[]; measured: FireflyMeasure[] }> {
  return page.evaluate(() => {
    const boxes: { left: number; top: number; right: number; bottom: number }[] = [];
    const measured: { core: number; glow: number }[] = [];
    for (const light of document.querySelectorAll<HTMLElement>('[data-scenery-firefly-light]')) {
      const style = getComputedStyle(light);
      const core = Math.max(parseFloat(style.width), parseFloat(style.height));
      // `0px 0px 8px 3px` after the colour: the glow reaches its blur plus its spread beyond the core.
      const numbers = [...style.boxShadow.matchAll(/(-?[\d.]+)px/g)].map((m) => Number(m[1]));
      const [, , blur = 0, spread = 0] = numbers.slice(-4);
      const glow = blur + spread;
      measured.push({ core, glow });
      const r = light.getBoundingClientRect();
      const g = light.closest('[data-scenery-gutter]')!.getBoundingClientRect();
      const box = { left: r.left - glow, top: r.top - glow, right: r.right + glow, bottom: r.bottom + glow };
      // A gutter clips what leaves it, so only the part inside it can be seen.
      const seen = { left: Math.max(box.left, g.left), top: Math.max(box.top, g.top), right: Math.min(box.right, g.right), bottom: Math.min(box.bottom, g.bottom) };
      if (seen.left < seen.right && seen.top < seen.bottom) boxes.push(seen);
    }
    return { boxes, measured };
  });
}

for (const { route } of listPages(targets.default.dir)) {
  for (const width of widths) {
    test(`at most twelve small fireflies, none over any text: /${route} at ${width}px wide`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width, height: 800 } });
      const page = await context.newPage();
      await page.goto(pageUrl(targets.default, route), { waitUntil: 'networkidle' });
      await expect(page.locator('html')).toHaveAttribute('data-scenery-ready', '');
      expect(await page.locator('[data-scenery-firefly]').count()).toBeGreaterThan(0);
      // Each loop held at one point of its run at a time.
      const holdAt = (phase: number) =>
        page.evaluate((at) => {
          for (const a of document.getAnimations()) {
            a.pause();
            if ((a as CSSAnimation).animationName === 'scenery-firefly-path') {
              a.effect!.updateTiming({ delay: 0 });
              a.currentTime = Number(a.effect!.getTiming().duration) * at;
            }
          }
        }, phase);

      const problems: string[] = [];
      let seenAny = 0;
      for (const phase of phases) {
        await holdAt(phase);
        for (const fraction of fractions) {
          const top = await page.evaluate((f) => Math.round(Math.max(0, document.documentElement.scrollHeight - innerHeight) * f), fraction);
          await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), top);
          await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
          const { boxes, measured } = await visibleFireflies(page);
          problems.push(...fireflySizeProblems(measured));
          const blockers = await collectBlockers(page);
          for (const box of boxes) {
            seenAny++;
            for (const p of overlapProblems(box, blockers)) problems.push(`loop at ${phase * 100}%, page at ${Math.round(fraction * 100)}%: ${p.replace('the cat', 'a firefly')}`);
          }
        }
      }
      expect([...new Set(problems)]).toEqual([]);
      expect(seenAny, 'fireflies seen across the samples').toBeGreaterThan(50);
      await context.close();
    });
  }

  test(`where the gutter is too narrow there are no fireflies to see: /${route} at 1000px wide`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1000, height: 800 } });
    const page = await context.newPage();
    await page.goto(pageUrl(targets.default, route), { waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('data-scenery-ready', '');
    expect(await page.locator('[data-scenery-plane="fireflies"]').evaluate((el) => getComputedStyle(el).opacity)).toBe('0');
    await context.close();
  });

  for (const [mode, options] of [
    ['reduced motion', { reducedMotion: 'reduce' as const }],
    ['a phone', { viewport: { width: 390, height: 800 } }],
  ] as const) {
    test(`no fireflies at all under ${mode}: /${route}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options });
      const page = await context.newPage();
      await page.goto(pageUrl(targets.default, route), { waitUntil: 'networkidle' });
      expect(await page.locator('[data-scenery-plane="fireflies"]').evaluate((el) => el.checkVisibility())).toBe(false);
      expect(await page.evaluate(() => document.getAnimations().filter((a) => (a as CSSAnimation).animationName.startsWith('scenery-firefly')).length)).toBe(0);
      await context.close();
    });
  }
}
