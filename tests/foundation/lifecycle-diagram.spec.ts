import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';
import { scrollSettled } from './scroll.ts';
import { isComplianceProject, type ComplianceProject, type Project } from '../../src/config/projects-schema.ts';

// The Compliance page's projects. The SOC page's are in soc-page.spec.ts.
const projects: ComplianceProject[] = (JSON.parse(readFileSync(join(process.cwd(), 'src', 'content', 'projects.json'), 'utf8')) as Project[]).filter(isComplianceProject);
const order = ['gap-analysis', 'nist-browser', 'azure'];
const byId = (id: string) => projects.find((p) => p.id === id)!;
const badgeText = (p: Project) => (p.status === 'live' ? 'Live' : 'In progress');

// Resolves a CSS color expression to the browser's computed rgb string.
const resolveColor = (css: string) =>
  `(() => { const el = document.createElement('div'); el.style.color = ${JSON.stringify(css)}; document.body.append(el); const c = getComputedStyle(el).color; el.remove(); return c; })()`;

test.describe('lifecycle diagram', () => {
  test('sits 28px below the summary card, above the first project, with no heading', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/compliance/');
    const nav = page.getByRole('navigation', { name: 'Project lifecycle' });
    await expect(nav).toHaveCount(1);
    await expect(nav.getByRole('heading')).toHaveCount(0);
    const gaps = await page.evaluate(() => {
      const card = document.querySelector('[data-section="summary"]')!.getBoundingClientRect();
      const diagram = document.querySelector('nav.life')!.getBoundingClientRect();
      const next = document.querySelector('nav.life')!.nextElementSibling!.getBoundingClientRect();
      return { below: diagram.top - card.bottom, projectAfter: next.top - diagram.bottom };
    });
    expect(gaps.below).toBeCloseTo(28, 0);
    // The same gap as between two project sections (--section-gap, 64px).
    expect(gaps.projectAfter).toBeCloseTo(64, 0);
  });

  test('three nodes in order, each with stage, title and a badge that matches its section', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/compliance/');
    const nodes = page.locator('nav.life a.node');
    await expect(nodes).toHaveCount(3);
    for (const [i, id] of order.entries()) {
      const data = byId(id);
      const node = nodes.nth(i);
      await expect(node).toHaveAttribute('href', new RegExp(`#${id}$`));
      await expect(node.locator('.node__stage')).toHaveText(data.stage);
      await expect(node.locator('.node__name')).toHaveText(data.title);
      await expect(node.locator('.badge')).toHaveText(badgeText(data));
      await expect(node.locator('.badge')).toHaveText(await page.locator(`#${id} .badge`).innerText());
    }
    // Two decorative arrows between three nodes, hidden from assistive tech.
    await expect(page.locator('nav.life li.life__arrow[aria-hidden="true"]')).toHaveCount(2);
  });

  test('nodes are equal width in one row at 1280px, 10px apart', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/compliance/');
    const boxes = await page.locator('nav.life li.life__item').evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, width: r.width, top: r.top };
      }),
    );
    expect(boxes[0].top).toBeCloseTo(boxes[2].top, 0);
    expect(boxes[0].width).toBeCloseTo(boxes[1].width, 0);
    expect(boxes[1].width).toBeCloseTo(boxes[2].width, 0);
    const gap = await page.locator('nav.life ol').evaluate((el) => getComputedStyle(el).columnGap);
    expect(gap).toBe('10px');
  });

  for (const width of [561, 600, 700]) {
    test(`${width}px: three across, badges stay inside their nodes, no horizontal scroll`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/compliance/');
      const fit = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        outside: [...document.querySelectorAll('nav.life a.node')].map((node) => {
          const n = node.getBoundingClientRect();
          const b = node.querySelector('.badge')!.getBoundingClientRect();
          return b.right > n.right || b.left < n.left;
        }),
        tops: [...document.querySelectorAll('nav.life li.life__item')].map((el) => Math.round(el.getBoundingClientRect().top)),
      }));
      expect(fit.scroll).toBeLessThanOrEqual(0);
      expect(fit.outside).toEqual([false, false, false]);
      expect(new Set(fit.tops).size).toBe(1);
    });
  }

  test('node styling: surface, 1px border, xl radius, 12px 14px padding, mono accent stage', async ({ page }) => {
    await page.goto('/compliance/');
    const style = await page.locator('nav.life a.node').first().evaluate((el) => {
      const s = getComputedStyle(el);
      const stage = getComputedStyle(el.querySelector('.node__stage')!);
      return { border: s.borderTopWidth, radius: s.borderTopLeftRadius, padding: s.padding, font: stage.fontFamily, upper: stage.textTransform };
    });
    expect(style.border).toBe('1px');
    expect(style.radius).toBe('12px');
    expect(style.padding).toBe('12px 14px');
    expect(style.font).toMatch(/Source Code Pro/);
    expect(style.upper).toBe('uppercase');
  });

  test('hover gives an accent border; keyboard focus adds the 2px focus ring at offset 2px', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/compliance/');
    const accent = (await page.evaluate(resolveColor('var(--color-accent)'))) as string;
    const ring = (await page.evaluate(resolveColor('var(--color-focus-ring)'))) as string;
    const node = page.locator('nav.life a.node').nth(1);

    await expect(node).not.toHaveCSS('border-top-color', accent);
    await node.hover();
    await expect(node).toHaveCSS('border-top-color', accent);

    await page.mouse.move(0, 0);
    // Tab from the last header link lands on the first node, as a keyboard reader would.
    await page.locator('header.page-header').getByRole('link', { name: /^LinkedIn/ }).focus();
    await page.keyboard.press('Tab');
    const first = page.locator('nav.life a.node').first();
    // The summary card's "Pet the cat" button comes first in reading order when it is the cat in the tab order.
    if (await page.evaluate(() => !!document.activeElement?.matches('[data-cat-button]'))) await page.keyboard.press('Tab');
    await expect(first).toBeFocused();
    await expect(first).toHaveCSS('border-top-color', accent);
    await expect(first).toHaveCSS('outline-width', '2px');
    await expect(first).toHaveCSS('outline-style', 'solid');
    await expect(first).toHaveCSS('outline-offset', '2px');
    await expect(first).toHaveCSS('outline-color', ring);
  });

  test('phone: nodes stack full width 6px apart with downward arrows, no horizontal scroll', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/compliance/');
    const layout = await page.evaluate(() => {
      const items = [...document.querySelectorAll('nav.life li.life__item')].map((el) => el.getBoundingClientRect());
      const arrows = [...document.querySelectorAll('nav.life li.life__arrow')].map((el) => getComputedStyle(el).transform);
      return {
        lefts: items.map((r) => r.left),
        widths: items.map((r) => r.width),
        tops: items.map((r) => r.top),
        arrows,
        gap: getComputedStyle(document.querySelector('nav.life ol')!).rowGap,
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      };
    });
    expect(layout.widths[0]).toBeCloseTo(layout.widths[1], 0);
    expect(layout.widths[1]).toBeCloseTo(layout.widths[2], 0);
    expect(layout.widths[0]).toBe(layout.client - 32);
    expect(layout.gap).toBe('6px');
    expect(layout.lefts[0]).toBeCloseTo(layout.lefts[2], 0);
    expect(layout.tops[0]).toBeLessThan(layout.tops[1]);
    expect(layout.tops[1]).toBeLessThan(layout.tops[2]);
    // A 90 degree rotation: matrix(a, b, c, d, ...) with a and d near 0 and b = 1, so arrows point down.
    for (const t of layout.arrows) {
      const [a, b, c, d] = t.replace(/^matrix\(|\)$/g, '').split(',').map(Number);
      expect([Math.round(a), Math.round(b), Math.round(c), Math.round(d)]).toEqual([0, 1, -1, 0]);
    }
    expect(layout.scroll).toBeLessThanOrEqual(layout.client);
  });

  test('click moves the hash and scrolls; smooth under full motion, instant under reduced', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 500 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/compliance/');
    await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'smooth');
    const node = page.locator('nav.life a.node').nth(2);
    await node.scrollIntoViewIfNeeded();
    await scrollSettled(page);
    await node.click();
    await expect(page).toHaveURL(/#azure$/);
    await expect(page.locator('#azure h2')).toBeInViewport();

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
    await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
  });

  test('keyboard: Tab reaches each node and Enter jumps to its section', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 500 });
    await page.goto('/compliance/');
    const first = page.locator('nav.life a.node').first();
    await first.focus();
    await scrollSettled(page);
    await page.keyboard.press('Tab');
    await expect(page.locator('nav.life a.node').nth(1)).toBeFocused();
    await scrollSettled(page);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#nist-browser$/);
    await expect(page.locator('#nist-browser h2')).toBeInViewport();
  });
});

test.describe('lifecycle diagram, JS off', () => {
  test.use({ javaScriptEnabled: false });

  test('nodes are plain anchors that still jump', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 500 });
    await page.goto('/compliance/');
    await expect(page.locator('html')).not.toHaveAttribute('data-motion', /.*/);
    await expect(page.locator('nav.life a.node')).toHaveCount(3);
    await page.locator('nav.life a.node').nth(2).click();
    await expect(page).toHaveURL(/#azure$/);
    await expect(page.locator('#azure h2')).toBeInViewport();
  });
});
