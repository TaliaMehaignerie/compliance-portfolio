// Nothing animates where motion is not allowed. (This file used to hold the demo's sticky-stage check, which
// went when the demo stopped holding the scroll in Story 7.1.)
import { test, expect } from '@playwright/test';
import { listPages } from './lib/files.ts';
import { pageUrl, targets } from './lib/targets.ts';

const wide = { width: 1280, height: 800 };

// Nothing animates where motion is not allowed: reduced motion at a laptop and a phone width, and a phone
// width under full motion (phones get no scenery or cat motion; the demo's stage has no animation at all). Every animation and transition on the
// page counts, with no filter, at several scroll positions, so a new flourish cannot slip one in.
const stillModes = [
  { name: 'reduced motion at 1280px', viewport: wide, options: { reducedMotion: 'reduce' as const } },
  { name: 'reduced motion at 390px', viewport: { width: 390, height: 800 }, options: { reducedMotion: 'reduce' as const } },
  { name: 'full motion at 390px (phone)', viewport: { width: 390, height: 800 }, options: {} },
];

for (const { route } of listPages(targets.default.dir)) {
  for (const { name, viewport, options } of stillModes) {
    test(`no animation runs under ${name}: /${route}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport, ...options });
      const page = await context.newPage();
      await page.goto(pageUrl(targets.default, route), { waitUntil: 'networkidle' });
      const running: string[] = [];
      const maxScroll = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
      for (const fraction of [0, 0.1, 0.25, 0.4, 0.5, 0.65, 0.75, 0.9, 1]) {
        await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), Math.round(Math.max(0, maxScroll) * fraction));
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        // Long enough for a hop, a stretch or a fade that a scroll might have started.
        await page.waitForTimeout(120);
        running.push(
          ...(await page.evaluate(() =>
            document.getAnimations().map((a) => `${a.constructor.name} ${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? ''}`.trim()),
          )),
        );
      }
      expect([...new Set(running)], `animations running under ${name} on /${route}`).toEqual([]);
      await context.close();
    });
  }
}

