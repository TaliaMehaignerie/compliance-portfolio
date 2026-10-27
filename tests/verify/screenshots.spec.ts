import { mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';
import { scenery } from '../../src/config/flags.ts';
import { listPages, pageSlug } from './lib/files.ts';
import { pageUrl, targets } from './lib/targets.ts';

// Written for a human to look at before any deploy; the folder is gitignored. Phone, reduced motion and JS
// off are the three static variants: with the scenery on, each must show the static dawn gradient, so the
// scene is asserted not displayed and to have no animation, rather than left for the eye to catch.
const outDir = join(process.cwd(), 'verify-screenshots');
const variants = [
  { name: 'phone-390', options: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  { name: 'reduced-motion', options: { viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' as const } },
  { name: 'js-off', options: { viewport: { width: 1280, height: 800 }, javaScriptEnabled: false } },
];

for (const { route } of listPages(targets.default.dir)) {
  test(`screenshots: /${route}`, async ({ browser }) => {
    mkdirSync(outDir, { recursive: true });
    for (const { name, options } of variants) {
      const context = await browser.newContext(options);
      const page = await context.newPage();
      await page.goto(pageUrl(targets.default, route), { waitUntil: 'networkidle' });
      if (scenery) {
        await expect(page.locator('[data-scenery-root]'), `${route} ${name}: the scene is in the page`).toHaveCount(1);
        expect(await page.locator('[data-scenery-root]').evaluate((el) => getComputedStyle(el).display), `${route} ${name}: the scene is not displayed`).toBe('none');
        await expect(page.locator('html'), `${route} ${name}`).not.toHaveAttribute('data-scenery-ready', /.*/);
        const running = await page.evaluate(() => document.getAnimations().map((a) => (a as CSSAnimation).animationName ?? '').filter((n) => n.startsWith('scenery-')));
        expect(running, `${route} ${name}: scenery animations`).toEqual([]);
      }
      const path = join(outDir, `${pageSlug(route)}-${name}.png`);
      await page.screenshot({ path, fullPage: true });
      await context.close();
      expect(statSync(path).size, path).toBeGreaterThan(0);
    }
  });
}
