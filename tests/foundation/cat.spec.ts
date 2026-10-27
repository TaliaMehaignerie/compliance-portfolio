import { test, expect, type Page } from '@playwright/test';
import { cat } from '../../src/config/flags.ts';
import { poseNames, poses, shadows, viewBox } from '../../src/enhancements/cat/poses.ts';

// Story 4.1: the cat's artwork and its static presence. The artwork tests read poses.ts directly and run
// whatever the flag says; the page tests need the cat to be built in, so they skip when the flag is off.

// Everything a pose may reference. The sleep marks use text-muted, as the approved mockup does.
const allowedVars = [
  '--color-cat-body',
  '--color-cat-iris',
  '--color-cat-pupil',
  '--color-cat-catch-light',
  '--color-purr-lines',
  '--color-text-muted',
  '--type-family-mono',
];

const circles = (art: string, fill: string) =>
  [...art.matchAll(new RegExp(`<circle cx="[\\d.]+" cy="[\\d.]+" r="([\\d.]+)" fill="var\\(${fill}\\)"`, 'g'))].map((m) => Number(m[1]));

test.describe('the artwork', () => {
  test('there are nine poses, and the static one is the idle sitting art', () => {
    expect([...poseNames]).toEqual(['loaf', 'sitting', 'stretch', 'hop', 'pounce', 'curled', 'purring', 'sits-up', 'static']);
    expect(viewBox).toBe('0 0 120 100');
    expect(poses.static).toBe(poses.sitting);
    expect(poses.sitting).toContain('rotate(-10 ');
    for (const name of poseNames) expect(poses[name].length, name).toBeGreaterThan(1000);
  });

  for (const name of poseNames) {
    test(`${name} uses only cat tokens and has no rim, glow or shadow of its own`, () => {
      const art = poses[name];
      expect(art, 'raw hex colour').not.toMatch(/#[0-9a-f]{3,8}\b/i);
      expect(art, 'raw rgb colour').not.toMatch(/rgba?\(|hsla?\(/i);
      const vars = new Set([...art.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]));
      for (const v of vars) expect(allowedVars, `${name} uses ${v}`).toContain(v);
      const urls = new Set([...art.matchAll(/url\(([^)]*)\)/g)].map((m) => m[1]));
      expect([...urls]).toEqual(['#cat-grain']);
      expect(art).not.toMatch(/<filter|feGaussianBlur|drop-shadow|<radialGradient|<linearGradient|<svg|<style|<script/);
      // The contact shadow is its own element in the page, not part of the pose.
      expect(shadows[name].rx).toBeGreaterThan(0);
      expect(art).not.toMatch(/cf-shadow/);
    });
  }

  test('open eyes are a round iris, a round pupil at about 68% (wider in the pounce) and a catch-light', () => {
    for (const name of ['sitting', 'stretch', 'hop'] as const) {
      const iris = circles(poses[name], '--color-cat-iris');
      const pupil = circles(poses[name], '--color-cat-pupil');
      expect(iris.length, name).toBe(2);
      expect(pupil.length, name).toBe(2);
      expect(pupil[0]! / iris[0]!, name).toBeGreaterThan(0.64);
      expect(pupil[0]! / iris[0]!, name).toBeLessThan(0.72);
      expect(circles(poses[name], '--color-cat-catch-light').length, name).toBe(2);
    }
    const [pounceIris] = circles(poses.pounce, '--color-cat-iris');
    const [pouncePupil] = circles(poses.pounce, '--color-cat-pupil');
    expect(pouncePupil! / pounceIris!).toBeGreaterThan(0.75);
  });

  test('the half-lidded stretch has two arched lids in the body colour', () => {
    const lids = [...poses.stretch.matchAll(/<path d="(M[\d. ]+Q[^"]*)" fill="var\(--color-cat-body\)"\/>/g)];
    expect(lids.length).toBe(2);
    // An arched lid is a curve (Q); a flat one would be straight lines only.
    for (const lid of lids) expect(lid[1]).toContain('Q');
  });

  test('sleeping poses have closed arcs, the purr has arcs and four lines at 70%, and only the curled cat has z marks', () => {
    for (const name of ['loaf', 'curled', 'purring'] as const) {
      expect(circles(poses[name], '--color-cat-pupil'), name).toEqual([]);
      expect(poses[name].match(/<path d="M[\d. ]+Q[^"]*" fill="none" stroke="var\(--color-cat-iris\)"/g)?.length, name).toBe(2);
    }
    expect(poses.purring.match(/stroke="var\(--color-purr-lines\)" stroke-opacity="\.7"/g)?.length).toBe(1);
    expect(poses.purring.match(/<path d="M[\d. ]+q[^"]*"\/>/g)?.length).toBe(4);
    for (const name of poseNames) {
      expect(poses[name].includes('<text'), name).toBe(name === 'curled');
    }
  });

  test('props that belong to other stories are not in the poses', () => {
    for (const name of poseNames) expect(poses[name], name).not.toMatch(/moth|kibble|bowl/i);
    expect(poses['sits-up']).not.toContain('var(--color-moth)');
  });
});

test.describe('the static cat on the pages', () => {
  test.skip(!cat, 'the cat flag is off: there is no cat to test');

  const wide = { width: 1280, height: 800 };
  const narrow = { width: 900, height: 800 };
  const phone = { width: 390, height: 800 };

  // The painted cat (not its transparent box), and everything on the page it must not cover.
  const measure = (page: Page) =>
    page.evaluate(() => {
      const rect = (r: DOMRect) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
      const root = document.querySelector<HTMLElement>('[data-cat-root]')!;
      const art = root.querySelector('[data-cat-pose-art]')!.getBoundingClientRect();
      const host = root.parentElement!.getBoundingClientRect();
      const text: ReturnType<typeof rect>[] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const parent = n.parentElement!;
        if (!n.textContent!.trim() || parent.closest('[data-cat-root], [data-scenery-root], script, style, noscript')) continue;
        if (!parent.checkVisibility({ checkVisibilityCSS: true })) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        for (const r of range.getClientRects()) if (r.width > 0 && r.height > 0) text.push(rect(r));
      }
      const controls = [...document.querySelectorAll('a, button, input, select, textarea, summary, [tabindex], [data-avoid]')]
        .filter((e) => !e.closest('[data-cat-root]') && e.checkVisibility({ checkVisibilityCSS: true }))
        .map((e) => rect(e.getBoundingClientRect()));
      return { art: rect(art), host: rect(host), text, controls };
    });

  type Box = { left: number; top: number; right: number; bottom: number };
  const overlaps = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

  const pages = [
    { name: 'Landing', path: '/', host: '.summary' },
    { name: 'About', path: '/about/', host: '.about-intro__shelf' },
  ];

  for (const { name, path, host } of pages) {
    test.describe(name, () => {
      test('has one aria-hidden cat that is plain markup, not a button, sitting on the host', async ({ page }) => {
        await page.setViewportSize(wide);
        await page.goto(path);
        await expect(page.locator('[data-cat-root]')).toHaveCount(1);
        const root = page.locator('[data-cat-root]');
        await expect(root).toHaveAttribute('aria-hidden', 'true');
        await expect(root).toHaveAttribute('data-cat-pose', 'static');
        await expect(root.locator('button, a, [tabindex], [role], input')).toHaveCount(0);
        expect(await root.evaluate((el, selector) => el.parentElement!.matches(selector), host)).toBe(true);
        const style = await root.evaluate((el) => {
          const s = getComputedStyle(el);
          return { position: s.position, pointer: s.pointerEvents, z: s.zIndex };
        });
        expect(style.position).toBe('absolute');
        expect(style.pointer).toBe('none');
        const zToken = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--z-cat').trim());
        expect(zToken).not.toBe('');
        expect(style.z).toBe(zToken);
      });

      test('takes no layout space', async ({ page }) => {
        await page.setViewportSize(wide);
        await page.goto(path);
        const sizes = () =>
          page.evaluate(() => ({
            doc: document.documentElement.scrollHeight,
            host: document.querySelector('[data-cat-root]')!.parentElement!.getBoundingClientRect().height,
            main: document.querySelector('main')!.getBoundingClientRect().height,
          }));
        const before = await sizes();
        await page.locator('[data-cat-root]').evaluate((el) => ((el as HTMLElement).style.display = 'none'));
        expect(await sizes()).toEqual(before);
      });

      test('no ancestor clips it', async ({ page }) => {
        await page.setViewportSize(wide);
        await page.goto(path);
        const clipped = await page.locator('[data-cat-root]').evaluate((el) => {
          const out: string[] = [];
          for (let e = el.parentElement; e; e = e.parentElement) {
            const s = getComputedStyle(e);
            if (s.overflowX !== 'visible' || s.overflowY !== 'visible') out.push(`${e.tagName}.${e.className}`);
          }
          return out;
        });
        expect(clipped).toEqual([]);
      });

      for (const [label, viewport, height] of [
        ['1280', wide, 56],
        ['900', narrow, 56],
        ['561', { width: 561, height: 800 }, 56],
        ['560', { width: 560, height: 800 }, 44],
        ['390', phone, 44],
      ] as const) {
        test(`at ${label}px it is about ${height}px tall and covers no text, button or avoided region`, async ({ page }) => {
          await page.setViewportSize(viewport);
          await page.goto(path);
          const { art, text, controls } = await measure(page);
          expect(art.bottom - art.top, 'painted height').toBeGreaterThan(height - 2.5);
          expect(art.bottom - art.top, 'painted height').toBeLessThan(height + 2.5);
          for (const t of text) expect(overlaps(art, t), `text at ${JSON.stringify(t)} under the cat ${JSON.stringify(art)}`).toBe(false);
          for (const c of controls) expect(overlaps(art, c), `control at ${JSON.stringify(c)} under the cat`).toBe(false);
          expect(art.right, 'inside the viewport').toBeLessThanOrEqual(viewport.width);
          expect(art.left).toBeGreaterThanOrEqual(0);
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        });
      }

      test('sits with its feet on the host edge, toward its right end, inset from the corner', async ({ page }) => {
        for (const [viewport, inset] of [
          [wide, name === 'Landing' ? 26 : 14],
          [phone, 10],
        ] as const) {
          await page.setViewportSize(viewport);
          await page.goto(path);
          const { art, host: box } = await measure(page);
          expect(Math.abs(art.bottom - box.top), 'feet on the top edge').toBeLessThan(3);
          expect(box.right - art.right, 'inset from the corner').toBeGreaterThan(inset - 2);
          expect(box.right - art.right, 'inset from the corner').toBeLessThan(inset + 2);
          expect((art.left + art.right) / 2, 'toward the right end').toBeGreaterThan(box.left + (box.right - box.left) * 0.5);
        }
      });

      test('is the same with JS off and with reduced motion', async ({ browser, baseURL }) => {
        for (const options of [{ javaScriptEnabled: false }, { reducedMotion: 'reduce' as const }]) {
          const context = await browser.newContext({ baseURL, viewport: wide, ...options });
          const page = await context.newPage();
          await page.goto(path);
          await expect(page.locator('[data-cat-root]')).toHaveCount(1);
          await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-pose', 'static');
          const { art } = await measure(page);
          expect(art.bottom - art.top).toBeGreaterThan(53);
          await context.close();
        }
      });
    });
  }

  for (const { name, path } of pages) {
    test(`${name}: the contact shadow sits under the cat where the pose data says`, async ({ page }) => {
      for (const viewport of [wide, phone]) {
        await page.setViewportSize(viewport);
        await page.goto(path);
        const found = await page.evaluate(() => {
          const rect = (e: Element) => {
            const r = e.getBoundingClientRect();
            return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
          };
          const root = document.querySelector('[data-cat-root]')!;
          const shadow = root.querySelector('[data-cat-shadow]')!;
          return { root: rect(root), shadow: rect(shadow), host: rect(root.parentElement!), opacity: getComputedStyle(shadow).opacity };
        });
        const unit = found.root.width / 120; // one viewBox unit in pixels
        const { cx, rx, opacity } = shadows.static;
        expect(found.shadow.left, 'left edge').toBeGreaterThan(found.root.left + (cx - rx) * unit - 1.5);
        expect(found.shadow.left, 'left edge').toBeLessThan(found.root.left + (cx - rx) * unit + 1.5);
        expect(found.shadow.width, 'width').toBeGreaterThan(2 * rx * unit - 1.5);
        expect(found.shadow.width, 'width').toBeLessThan(2 * rx * unit + 1.5);
        // Centred on the line the feet stand on, which is the host's top edge.
        expect(Math.abs(found.shadow.top + found.shadow.height / 2 - found.host.top), 'on the edge').toBeLessThan(2);
        expect(Number(found.opacity)).toBeCloseTo(opacity, 2);
      }
    });
  }

  test('About: the shelf wrapper is exactly the photo, so the cat is on the photo and not beside it', async ({ page }) => {
    for (const viewport of [wide, narrow, phone]) {
      await page.setViewportSize(viewport);
      await page.goto('/about/');
      const boxes = await page.evaluate(() => {
        const rect = (e: Element) => {
          const r = e.getBoundingClientRect();
          return { left: r.left, top: r.top, width: r.width, height: r.height };
        };
        return { shelf: rect(document.querySelector('.about-intro__shelf')!), photo: rect(document.querySelector('.about-intro__photo')!) };
      });
      expect(boxes.shelf.left).toBeCloseTo(boxes.photo.left, 1);
      expect(boxes.shelf.width).toBeCloseTo(boxes.photo.width, 1);
      expect(boxes.shelf.top).toBeCloseTo(boxes.photo.top, 1);
    }
  });

  test('the contact shadow is the token gradient at full-size 9px, and the grain stays under 10%', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/');
    const found = await page.evaluate(() => {
      const root = document.querySelector('[data-cat-root]')!;
      const shadow = getComputedStyle(root.querySelector('[data-cat-shadow]')!);
      const matrix = root.querySelector('#cat-grain feColorMatrix')!.getAttribute('values')!.trim().split(/\s+/).map(Number);
      const flood = root.querySelector('#cat-grain feFlood')!.getAttribute('style')!;
      return { shadowImage: shadow.backgroundImage, height: shadow.height, matrix, flood };
    });
    // The token is a radial gradient from 60% black to transparent; the shadow is 9px tall at full size.
    expect(found.shadowImage).toContain('radial-gradient');
    expect(parseFloat(found.height)).toBeCloseTo(9, 0);
    // Alpha out = 0.14 x noise - 0.04, so at most 0.10 even where the noise is at full strength.
    const [a4, a5] = [found.matrix[18]!, found.matrix[19]!];
    expect(a4 + a5).toBeLessThanOrEqual(0.1000001);
    expect(a5).toBeLessThan(0);
    expect(found.flood).toContain('var(--color-cat-grain)');
  });
});
