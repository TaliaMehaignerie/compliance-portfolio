import { mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';
import { listPages, pageSlug } from './lib/files.ts';
import { pageUrl, targets } from './lib/targets.ts';

// Written for a human to look at before any deploy; the folder is gitignored.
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
      const path = join(outDir, `${pageSlug(route)}-${name}.png`);
      await page.screenshot({ path, fullPage: true });
      await context.close();
      expect(statSync(path).size, path).toBeGreaterThan(0);
    }
  });
}
