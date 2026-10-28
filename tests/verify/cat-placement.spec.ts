import { test, expect, type Page } from '@playwright/test';
import { cat } from '../../src/config/flags.ts';
import { listPages } from './lib/files.ts';
import { collectBlockers, overlapProblems, type Box } from './lib/overlap.ts';
import { ancestorChain, ancestorProblems, stickyShifts } from './lib/sticky.ts';
import { pageUrl, targets } from './lib/targets.ts';

// The cat follows the reader down both pages. At each sampled scroll position its painted box must cover
// no text, button, link or `data-avoid` region, and at wide width it must stay put while it is pinned.
test.skip(!cat, 'the cat flag is off: there is no cat to check');

const widths = [
  { name: 'wide', width: 1280, height: 800 },
  { name: 'narrow', width: 900, height: 800 },
  { name: 'phone', width: 390, height: 800 },
];
// Evenly spaced from the top to the very end, which is where the cat reaches the footer.
const fractions = Array.from({ length: 21 }, (_, i) => i / 20);

type Sample = { fraction: number; art: Box; hostTop: number; pinned: boolean; section: string | null; pinTop: number; rideSize: number; viewport: number };

async function sample(page: Page, fraction: number): Promise<Sample> {
  const top = await page.evaluate((f) => Math.round(Math.max(0, document.documentElement.scrollHeight - innerHeight) * f), fraction);
  await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), top);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  return page.evaluate((f) => {
    const root = document.querySelector<HTMLElement>('[data-cat-root]')!;
    const r = root.querySelector('[data-cat-pose-art]')!.getBoundingClientRect();
    return {
      fraction: f,
      art: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
      hostTop: root.parentElement!.getBoundingClientRect().top,
      pinned: root.hasAttribute('data-cat-pinned'),
      section: document.documentElement.getAttribute('data-current-section'),
      pinTop: parseFloat(getComputedStyle(root).getPropertyValue('--cat-pin-top')),
      rideSize: parseFloat(getComputedStyle(root).getPropertyValue('--cat-ride-size')),
      viewport: document.documentElement.clientWidth,
    };
  }, fraction);
}

for (const { route } of listPages(targets.default.dir)) {
  for (const { name, width, height } of widths) {
    test(`the cat covers nothing and stays put while pinned: /${route} at ${name} width`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width, height } });
      const page = await context.newPage();
      await page.goto(pageUrl(targets.default, route), { waitUntil: 'networkidle' });
      expect(await page.evaluate(() => document.documentElement.getAttribute('data-width'))).toBe(name);

      const problems: string[] = [];
      const pinned: Sample[] = [];
      const sections: string[] = [];
      for (const fraction of fractions) {
        const s = await sample(page, fraction);
        const where = `at ${Math.round(fraction * 100)}% of the page`;
        for (const p of overlapProblems(s.art, await collectBlockers(page))) problems.push(`${where}: ${p}`);
        if (s.art.left < 0 || s.art.right > s.viewport) problems.push(`${where}: the cat is outside the window`);
        for (const p of ancestorProblems(await ancestorChain(page, '[data-cat-root]'))) problems.push(`${where}: ${p}`);
        if (s.pinned) pinned.push(s);
        else if (Math.abs(s.art.bottom - s.hostTop) > 3) problems.push(`${where}: riding, but its feet are not on the card's top edge`);
        // At wide width it pins exactly when riding would put it above the pin line, and not otherwise.
        if (name === 'wide' && s.pinned !== s.hostTop - s.rideSize < s.pinTop) problems.push(`${where}: pinned is ${s.pinned} with its card's top at ${Math.round(s.hostTop)}px`);
        if (s.section && sections.at(-1) !== s.section) sections.push(s.section);
      }
      expect(problems).toEqual([]);
      expect(sections.length, 'the cat visits more than one section').toBeGreaterThan(2);

      if (name === 'wide') {
        // It pins on both pages, and while pinned its top does not move as the page does.
        expect(pinned.length, 'samples with the cat pinned').toBeGreaterThan(1);
        expect(stickyShifts(
            pinned.map((s) => s.art.top),
            pinned[0]!.pinTop,
            1,
            'the pinned cat',
          )).toEqual([]);
      } else {
        expect(pinned, 'no pinning below the wide width').toEqual([]);
      }
      await context.close();
    });
  }
}
