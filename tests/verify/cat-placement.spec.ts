import { test, expect, type Page } from '@playwright/test';
import { cat } from '../../src/config/flags.ts';
import { listPages } from './lib/files.ts';
import { collectBlockers, overlapProblems, type Box } from './lib/overlap.ts';
import { ancestorChain, ancestorProblems } from './lib/sticky.ts';
import { pageUrl, targets } from './lib/targets.ts';

// Every card has its own still cat. At each sampled scroll position every cat's painted box must cover no
// text, button, link or `data-avoid` region and stay inside the window; each stands with its feet on its
// card's top edge, and none of them moves as the page scrolls. It is checked under reduced motion, where
// the art is exactly the static one, and under full motion, where the blink and the pupils are the only
// things that move and the art must still never leave its card edge.
test.skip(!cat, 'the cat flag is off: there is no cat to check');

const widths = [
  { name: 'wide', width: 1280, height: 800 },
  { name: 'narrow', width: 900, height: 800 },
  { name: 'phone', width: 390, height: 800 },
];
// Evenly spaced from the top to the very end.
const fractions = Array.from({ length: 21 }, (_, i) => i / 20);

type Sample = { fraction: number; cats: { art: Box; hostTop: number; pose: string | null }[]; viewport: number };

async function sample(page: Page, fraction: number): Promise<Sample> {
  const top = await page.evaluate((f) => Math.round(Math.max(0, document.documentElement.scrollHeight - innerHeight) * f), fraction);
  await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), top);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  return page.evaluate((f) => {
    return {
      fraction: f,
      cats: [...document.querySelectorAll<HTMLElement>('[data-cat-root]')].map((root) => {
        const r = root.querySelector('[data-cat-pose-art]')!.getBoundingClientRect();
        return {
          art: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
          hostTop: root.parentElement!.getBoundingClientRect().top,
          pose: root.getAttribute('data-cat-pose'),
        };
      }),
      viewport: document.documentElement.clientWidth,
    };
  }, fraction);
}

const modes = [
  { mode: 'reduced motion', options: { reducedMotion: 'reduce' as const } },
  { mode: 'full motion', options: {} },
];

for (const { route } of listPages(targets.default.dir)) {
  for (const { mode, options } of modes) {
    for (const { name, width, height } of widths) {
      test(`the cats cover nothing and keep their cards' edges: /${route} at ${name} width, ${mode}`, async ({ browser }) => {
        const context = await browser.newContext({ viewport: { width, height }, ...options });
        const page = await context.newPage();
        await page.goto(pageUrl(targets.default, route), { waitUntil: 'networkidle' });
        expect(await page.evaluate(() => document.documentElement.getAttribute('data-width'))).toBe(width <= 560 ? 'phone' : 'wide');

        const problems: string[] = [];
        let poses: (string | null)[] = [];
        for (const fraction of fractions) {
          const s = await sample(page, fraction);
          const where = `at ${Math.round(fraction * 100)}% of the page`;
          const blockers = await collectBlockers(page);
          poses = s.cats.map((c) => c.pose);
          for (const [i, c] of s.cats.entries()) {
            for (const p of overlapProblems(c.art, blockers)) problems.push(`${where}: cat ${i + 1} (${c.pose}): ${p}`);
            if (c.art.left < 0 || c.art.right > s.viewport) problems.push(`${where}: cat ${i + 1} (${c.pose}) is outside the window`);
            if (Math.abs(c.art.bottom - c.hostTop) > 3 && c.pose !== 'paw') problems.push(`${where}: cat ${i + 1} (${c.pose}) has its feet off its card's top edge`);
          }
        }
        for (const p of ancestorProblems(await ancestorChain(page, '[data-cat-root]'))) problems.push(p);
        expect(problems).toEqual([]);
        // One cat to a card, none sharing a pose.
        expect(poses.length, 'cats on the page').toBeGreaterThanOrEqual(3);
        expect(new Set(poses).size, 'distinct poses').toBe(poses.length);
        // Nothing is pinned or following any more.
        expect(await page.locator('[data-cat-pinned], [data-cat-perch], [data-cat-moving]').count()).toBe(0);
        await context.close();
      });
    }
  }
}
