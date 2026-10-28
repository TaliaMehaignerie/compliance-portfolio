import { readdirSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { cat } from '../../src/config/flags.ts';
import { catPin } from '../../src/config/breakpoints.ts';
import { collectBlockers, overlapProblems, overlaps } from '../verify/lib/overlap.ts';
import { pickSection, referenceLine } from '../../src/enhancements/core/section-line.ts';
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
  // Under full motion the cat loafs and hops (Story 4.3); the static pose is what reduced motion shows.
  test.use({ reducedMotion: 'reduce' });

  const wide = { width: 1280, height: 800 };
  const narrow = { width: 900, height: 800 };
  const phone = { width: 390, height: 800 };

  // The painted cat (not its transparent box), and everything on the page it must not cover.
  const measure = async (page: Page) => {
    const found = await page.evaluate(() => {
      const rect = (r: DOMRect) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
      const root = document.querySelector<HTMLElement>('[data-cat-root]')!;
      return { art: rect(root.querySelector('[data-cat-pose-art]')!.getBoundingClientRect()), host: rect(root.parentElement!.getBoundingClientRect()) };
    });
    return { ...found, ...(await collectBlockers(page)) };
  };

  const pages = [
    { name: 'Landing', path: '/', host: '.summary' },
    { name: 'About', path: '/about/', host: '.about-intro__shelf' },
  ];

  for (const { name, path, host } of pages) {
    test.describe(name, () => {
      test('has one cat with decorative art and one pet button, sitting on the host', async ({ page }) => {
        await page.setViewportSize(wide);
        await page.goto(path);
        await expect(page.locator('[data-cat-root]')).toHaveCount(1);
        const root = page.locator('[data-cat-root]');
        // The artwork is decorative; the one control is the pet button (Story 4.4).
        await expect(root.locator('[data-cat-art]')).toHaveAttribute('aria-hidden', 'true');
        await expect(root.locator('[data-cat-shadow]')).toHaveAttribute('aria-hidden', 'true');
        await expect(root).toHaveAttribute('data-cat-pose', 'static');
        await expect(root.locator('button')).toHaveCount(1);
        await expect(root.locator('button')).toHaveAttribute('aria-label', 'Pet the cat');
        await expect(root.locator('a, [tabindex], [role], input, [data-cat-art] *[tabindex]')).toHaveCount(0);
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
          // With JS off there is no button: the cat is decoration only.
          if (options.javaScriptEnabled === false) await expect(page.locator('[data-cat-button]')).toHaveCount(0);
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

// Story 4.2: the cat follows the section the reader is in.
test.describe('the cat follows the story', () => {
  test.skip(!cat, 'the cat flag is off: there is no cat to test');
  // Placement is the same in every mode; reduced motion keeps the cat still so each position can be read.
  test.use({ reducedMotion: 'reduce' });

  const wide = { width: 1280, height: 800 };
  const narrow = { width: 900, height: 800 };
  const phone = { width: 390, height: 800 };

  // The host each section's cat sits in, as a selector the cat's parent must match.
  const hosts: Record<string, Record<string, string>> = {
    '/': {
      summary: '.summary',
      'gap-analysis': '[data-section="gap-analysis"] .scope',
      'nist-browser': '[data-section="nist-browser"] .project__card',
      azure: '[data-section="azure"] .scope',
      contact: 'footer.footer',
    },
    '/about/': {
      'about-intro': '.about-intro__shelf',
      background: '.about-intro__shelf',
      'why-compliance': '.about-intro__shelf',
      internship: '.about-card',
      'outside-work': '.about-card',
      contact: 'footer.footer',
    },
  };

  type State = {
    section: string | null;
    hostOk: boolean;
    pinned: boolean;
    position: string;
    art: { left: number; top: number; right: number; bottom: number };
    page: { right: number };
    card: { top: number; bottom: number };
  };

  const state = (page: Page, map: Record<string, string>): Promise<State> =>
    page.evaluate((hostSelectors) => {
      const root = document.querySelector<HTMLElement>('[data-cat-root]')!;
      const section = document.documentElement.getAttribute('data-current-section');
      const art = root.querySelector('[data-cat-pose-art]')!.getBoundingClientRect();
      const card = root.parentElement!.getBoundingClientRect();
      return {
        section,
        hostOk: !!section && root.parentElement!.matches(hostSelectors[section]!) && root.getAttribute('data-cat-perch') === section,
        pinned: root.hasAttribute('data-cat-pinned'),
        position: getComputedStyle(root).position,
        art: { left: art.left, top: art.top, right: art.right, bottom: art.bottom },
        page: { right: document.querySelector('.page')!.getBoundingClientRect().right },
        card: { top: card.top, bottom: card.bottom },
      };
    }, map);

  const scrollTo = async (page: Page, fraction: number) => {
    await page.evaluate((f) => window.scrollTo({ top: Math.round((document.documentElement.scrollHeight - innerHeight) * f), behavior: 'instant' }), fraction);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  };
  const walk = async (page: Page, map: Record<string, string>) => {
    const out: State[] = [];
    for (let i = 0; i <= 80; i++) {
      await scrollTo(page, i / 80);
      out.push(await state(page, map));
    }
    return out;
  };

  for (const [path, map] of Object.entries(hosts)) {
    test(`${path}: the cat is on the current section's card at every width, and visits each card in order`, async ({ page }) => {
      for (const viewport of [wide, narrow, phone]) {
        await page.setViewportSize(viewport);
        await page.goto(path);
        const states = await walk(page, map);
        for (const s of states) expect(s.hostOk, `${viewport.width}px, section ${s.section}`).toBe(true);
        const visited = states.map((s) => s.section).filter((s, i, all) => s !== all[i - 1]);
        expect(visited).toEqual(Object.keys(map));
      }
    });
  }

  test('wide: pinned in the gutter, 30px tall, fixed, with no shadow, and it stays pinned after its card has scrolled away', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/');
    const top = await state(page, hosts['/']!);
    expect(top.pinned, 'riding at the top of the page').toBe(false);
    expect(top.position).toBe('absolute');
    await scrollTo(page, 0.3);
    const s = await state(page, hosts['/']!);
    expect(s.pinned).toBe(true);
    expect(s.position).toBe('fixed');
    expect(s.art.bottom - s.art.top, 'painted height').toBeGreaterThan(27.5);
    expect(s.art.bottom - s.art.top, 'painted height').toBeLessThan(32.5);
    expect(Math.abs(s.art.top - 24), 'pin line').toBeLessThan(1.5);
    // Inside the 70px strip just right of the 900px column, and in its middle.
    const gutter = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cat-gutter')));
    expect(gutter).toBe(70);
    expect(s.art.left).toBeGreaterThan(s.page.right);
    expect(s.art.right).toBeLessThan(s.page.right + gutter);
    expect(Math.abs((s.art.left + s.art.right) / 2 - (s.page.right + gutter / 2)), 'centred in the strip').toBeLessThan(2);
    expect(await page.locator('[data-cat-shadow]').evaluate((el) => getComputedStyle(el).display)).toBe('none');
    // Its card may be long gone from the screen, and it is still pinned at the same place.
    const before = s.art.top;
    await scrollTo(page, 0.31);
    expect((await state(page, hosts['/']!)).art.top).toBe(before);
  });

  test('wide: it hands over from pinned to riding the next card, and pins again, as the cards come and go', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/');
    const seen: string[] = [];
    for (const s of await walk(page, hosts['/']!)) {
      // Riding puts the 56px cat's top above the pin line (24px) exactly when the card's top is under 80px.
      expect(s.pinned, `section ${s.section}, card top ${Math.round(s.card.top)}`).toBe(s.card.top - 56 < 24);
      if (!s.pinned) expect(Math.abs(s.art.bottom - s.card.top), 'riding on the edge').toBeLessThan(3);
      seen.push(s.pinned ? 'pinned' : 'riding');
    }
    // It pins, un-pins and pins again down the page, not once and for ever.
    expect(seen.filter((v, i) => v !== seen[i - 1]).length).toBeGreaterThan(4);
  });

  test('if the cat fails after it has moved and pinned, it goes back to the card it was rendered on, unpinned', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/');
    await scrollTo(page, 0.5);
    expect((await state(page, hosts['/']!)).pinned).toBe(true);
    // A section the page does not have: the cat finds no card for it.
    await page.evaluate(() => {
      document.documentElement.setAttribute('data-current-section', 'no-such-section');
      document.dispatchEvent(new CustomEvent('pf:sections:current-change', { detail: { current: 'no-such-section', previous: null } }));
    });
    const found = await page.evaluate(() => {
      const root = document.querySelector('[data-cat-root]')!;
      return { host: root.parentElement!.className, pinned: root.hasAttribute('data-cat-pinned'), perch: root.hasAttribute('data-cat-perch') };
    });
    expect(found).toEqual({ host: 'summary', pinned: false, perch: false });
  });

  test('narrow and phone: never pinned, and the cat scrolls away with its card', async ({ page }) => {
    for (const viewport of [narrow, phone]) {
      await page.setViewportSize(viewport);
      await page.goto('/');
      for (const s of await walk(page, hosts['/']!)) {
        expect(s.pinned).toBe(false);
        expect(s.position).toBe('absolute');
        // Feet on the card's top edge, wherever the card is.
        expect(Math.abs(s.art.bottom - s.card.top), `${viewport.width}px`).toBeLessThan(3);
      }
    }
  });

  test('the first wide width is the pin threshold, and the 70px gutter fits beside the column at it', async ({ page }) => {
    await page.goto('/');
    const tokens = await page.evaluate(() => ({
      gutter: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cat-gutter')),
      column: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--content-max')),
    }));
    // 15px is a classic scrollbar.
    expect(catPin).toBeGreaterThanOrEqual(tokens.column + 2 * tokens.gutter + 15);
    expect(catPin).toBe(1060);
    await page.setViewportSize({ width: catPin - 1, height: 800 });
    await expect(page.locator('html')).toHaveAttribute('data-width', 'narrow');
    await page.setViewportSize({ width: catPin, height: 800 });
    await expect(page.locator('html')).toHaveAttribute('data-width', 'wide');
  });

  test('a width change moves the cat between riding and pinned without a reload', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/');
    await scrollTo(page, 0.3);
    expect((await state(page, hosts['/']!)).pinned).toBe(true);
    await page.setViewportSize(narrow);
    await expect.poll(async () => (await state(page, hosts['/']!)).pinned).toBe(false);
    await page.setViewportSize(wide);
    await expect.poll(async () => (await state(page, hosts['/']!)).pinned).toBe(true);
  });

  test('a deep link finds the cat already on that card, pinned, and it never sat on an earlier project card', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.addInitScript(() => {
      const seen: string[] = [];
      (window as unknown as { hosts: string[] }).hosts = seen;
      new MutationObserver((records) => {
        for (const r of records) for (const n of r.addedNodes) if (n instanceof Element && n.matches('[data-cat-root]')) seen.push(r.target instanceof Element ? r.target.className : '');
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto('/#nist-browser');
    await page.waitForLoadState('networkidle');
    const s = await state(page, hosts['/']!);
    expect(s.hostOk).toBe(true);
    expect(s.section).toBe('nist-browser');
    expect(s.pinned).toBe(true);
    // The cat's element is never put on the Assess card (a scope card) on the way to the linked one.
    const moves = await page.evaluate(() => (window as unknown as { hosts: string[] }).hosts);
    expect(moves.filter((c) => c.includes('scope'))).toEqual([]);
  });

  test('reduced motion: the cat just appears on the new card and nothing of the cat animates', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport: wide, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/');
    for (const s of await walk(page, hosts['/']!)) expect(s.hostOk).toBe(true);
    const running = await page.evaluate(
      () => document.getAnimations().filter((a) => ((a.effect as KeyframeEffect | null)?.target as Element | null)?.closest('[data-cat-root]')).length,
    );
    expect(running).toBe(0);
    await context.close();
  });

  test('if the cat cannot find a card it stays on the one it was rendered on, unpinned', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.addInitScript(() => {
      // Take every card hook away as soon as it is parsed, before the cat's script runs.
      new MutationObserver(() => document.querySelectorAll('[data-card]').forEach((e) => e.removeAttribute('data-card'))).observe(document, {
        childList: true,
        subtree: true,
      });
    });
    await page.goto('/#nist-browser');
    await page.waitForLoadState('networkidle');
    const found = await page.evaluate(() => {
      const root = document.querySelector('[data-cat-root]')!;
      return {
        host: root.parentElement!.className,
        pinned: root.hasAttribute('data-cat-pinned'),
        perch: root.hasAttribute('data-cat-perch'),
        art: root.querySelector('[data-cat-pose-art]') !== null,
      };
    });
    expect(found).toEqual({ host: 'summary', pinned: false, perch: false, art: true });
  });

  test('the cat is still the same static markup, with its one button, after it has moved', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/#nist-browser');
    const root = page.locator('[data-cat-root]');
    await expect(root).toHaveCount(1);
    await expect(root.locator('[data-cat-art]')).toHaveAttribute('aria-hidden', 'true');
    await expect(root).toHaveAttribute('data-cat-pose', 'static');
    await expect(root.locator('button')).toHaveCount(1);
    await expect(root.locator('a, [tabindex], [role], input')).toHaveCount(0);
  });
});

// Story 4.3: transitions and idle life, under full motion above phone width.
test.describe('the cat moves between cards and lives on them', () => {
  test.skip(!cat, 'the cat flag is off: there is no cat to test');

  const wide = { width: 1280, height: 800 };
  const poseOf = (page: Page) => page.locator('[data-cat-root]').getAttribute('data-cat-pose');
  // The cat has been told about the section (the hash hold and the animation frame make that a moment later).
  const arrived = (page: Page, id: string) => expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-perch', id);
  const settled = (page: Page) => expect(page.locator('[data-cat-root]')).not.toHaveAttribute('data-cat-moving', '', { timeout: 6000 });
  const jump = async (page: Page, y: number) => {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  };
  // Scrolls to the first position where the section observer names this section (same arithmetic as the page).
  // `arrive` false for a cat that is held and so will not follow.
  const toSection = async (page: Page, id: string, arrive = true) => {
    const layout = await page.evaluate(() => {
      const sections = [...document.querySelectorAll('[data-section]')];
      return {
        ids: sections.map((s) => s.getAttribute('data-section')),
        tops: sections.map((s) => s.getBoundingClientRect().top + scrollY),
        viewport: document.documentElement.clientHeight,
        max: document.documentElement.scrollHeight - document.documentElement.clientHeight,
      };
    });
    const index = layout.ids.indexOf(id);
    let target = -1;
    for (let y = 0; y <= layout.max && target < 0; y += 5) {
      const line = referenceLine(layout.viewport, layout.max - y, y);
      if (pickSection(layout.tops.map((t) => t - y), line) === index) target = y;
    }
    expect(target, `a scroll position for ${id}`).toBeGreaterThanOrEqual(0);
    await jump(page, target);
    if (arrive) await arrived(page, id);
  };
  // Records every pose the cat shows, from before the page's scripts run.
  const recordPoses = (page: Page) =>
    page.addInitScript(() => {
      const seen: string[] = [];
      (window as unknown as { poses: string[] }).poses = seen;
      new MutationObserver((records) => {
        for (const r of records) {
          const value = (r.target as Element).getAttribute(r.attributeName!);
          if (r.attributeName === 'data-cat-pose' && value && seen.at(-1) !== value) seen.push(value);
        }
      }).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-cat-pose'] });
    });
  const posesSeen = (page: Page) => page.evaluate(() => (window as unknown as { poses: string[] }).poses);
  const catAnimations = (page: Page) =>
    page.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => ((a.effect as KeyframeEffect | null)?.target as Element | null)?.closest('[data-cat-root]'))
        .map((a) => (a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? ''),
    );

  type Frame = { left: number; top: number; right: number; bottom: number; pose: string; flying: boolean; shadow: number };
  // Every animation frame for `ms`: the painted cat's box and pose, whether it is in the air, and its shadow's opacity.
  const flightFrames = (page: Page, ms: number) =>
    page.evaluate(
      (duration) =>
        new Promise<Frame[]>((done) => {
          const out: Frame[] = [];
          const root = document.querySelector<HTMLElement>('[data-cat-root]')!;
          const shadow = root.querySelector('[data-cat-shadow]')!;
          const begin = performance.now();
          const step = () => {
            const r = root.querySelector('[data-cat-pose-art]')!.getBoundingClientRect();
            out.push({
              left: r.left,
              top: r.top,
              right: r.right,
              bottom: r.bottom,
              pose: root.dataset.catPose!,
              flying: root.hasAttribute('data-cat-flying'),
              shadow: Number(getComputedStyle(shadow).opacity),
            });
            if (performance.now() - begin < duration) requestAnimationFrame(step);
            else done(out);
          };
          step();
        }),
      ms,
    );
  // No frame of a flight has the cat over text, a control or an avoided region (the page does not scroll meanwhile).
  const expectClear = async (page: Page, frames: Frame[]) => {
    const blockers = await collectBlockers(page);
    for (const f of frames) expect(overlapProblems(f, blockers), `frame in pose ${f.pose}`).toEqual([]);
  };

  test('Landing starts loafed and breathing, and nothing is playing', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    expect(await poseOf(page)).toBe('loaf');
    await expect(page.locator('[data-cat-root]')).not.toHaveAttribute('data-cat-moving', '');
    await expect.poll(() => catAnimations(page)).toEqual(['cat-breathe']);
  });

  test('summary to Assess: it wakes, stretches, hops onto the card and sits, and the hop covers no text', async ({ page }) => {
    await page.setViewportSize(wide);
    await recordPoses(page);
    await page.goto('/');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await toSection(page, 'gap-analysis');
    const frames = await flightFrames(page, 2200);
    await expectClear(page, frames);
    // In the air there is no contact shadow, and the cat is marked as flying.
    expect(frames.some((f) => f.flying && f.shadow < 0.1), 'a frame in the air with no shadow').toBe(true);
    expect(frames.at(-1)!.flying).toBe(false);
    expect(await posesSeen(page)).toEqual(['loaf', 'stretch', 'hop', 'sitting']);
    expect(await page.locator('[data-cat-root]').evaluate((el) => el.parentElement!.matches('[data-section="gap-analysis"] .scope'))).toBe(true);
    await expect(page.locator('[data-cat-root]')).not.toHaveAttribute('data-cat-flying', '');
    // Its shadow is back.
    expect(await page.locator('[data-cat-shadow]').evaluate((el) => getComputedStyle(el).opacity)).not.toBe('0');
  });

  test('Assess to Manage: a pounce with a moth that is missed and fades, once per visit', async ({ page }) => {
    await page.setViewportSize(wide);
    await recordPoses(page);
    await page.goto('/');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await toSection(page, 'gap-analysis');
    await settled(page);
    await toSection(page, 'nist-browser');
    await expect(page.locator('[data-cat-moth]')).toHaveCount(1);
    await settled(page);
    expect(await posesSeen(page)).toEqual(['loaf', 'stretch', 'hop', 'sitting', 'hop', 'pounce', 'hop', 'sitting']);
    // The moth slips away and is gone.
    await expect(page.locator('[data-cat-moth]')).toHaveCount(0, { timeout: 4000 });
    // Back up and down again: plain hops only.
    await toSection(page, 'gap-analysis');
    await settled(page);
    await toSection(page, 'nist-browser');
    await settled(page);
    expect(await page.locator('[data-cat-moth]').count()).toBe(0);
    expect((await posesSeen(page)).filter((p) => p === 'pounce')).toHaveLength(1);
  });

  test('the pounce hop, the hop onto the footer and the hop back up cover no text either', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await toSection(page, 'gap-analysis');
    await settled(page);
    await toSection(page, 'nist-browser');
    await expectClear(page, await flightFrames(page, 2200));
    await settled(page);
    await jump(page, 99999);
    await arrived(page, 'contact');
    await expectClear(page, await flightFrames(page, 1500));
    await settled(page);
    await toSection(page, 'nist-browser');
    await expectClear(page, await flightFrames(page, 1500));
  });

  test('at the narrow width the hop starts below the old card and covers no text', async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 800 });
    await page.goto('/');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await toSection(page, 'gap-analysis');
    await expectClear(page, await flightFrames(page, 2200));
    await settled(page);
    await toSection(page, 'nist-browser');
    await expectClear(page, await flightFrames(page, 2200));
  });

  test('a mode that ends and comes back does not replay the pounce or the loaf', async ({ page }) => {
    await page.setViewportSize(wide);
    await recordPoses(page);
    await page.goto('/');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await toSection(page, 'gap-analysis');
    await settled(page);
    await toSection(page, 'nist-browser');
    await settled(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('[data-cat-root]')).not.toHaveAttribute('data-cat-alive', '');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await toSection(page, 'gap-analysis');
    await settled(page);
    await toSection(page, 'nist-browser');
    await settled(page);
    const poses = await posesSeen(page);
    expect(poses.filter((p) => p === 'pounce')).toHaveLength(1);
    expect(await page.locator('[data-cat-moth]').count()).toBe(0);
    // Back at the top, the woken cat sits rather than loafing again.
    await toSection(page, 'summary');
    await settled(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    expect(await poseOf(page)).toBe('sitting');
  });

  test('the mode ending while the moth is fading takes the moth away at once', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await toSection(page, 'gap-analysis');
    await settled(page);
    await toSection(page, 'nist-browser');
    await expect(page.locator('[data-cat-moth]')).toHaveAttribute('data-cat-moth-state', 'gone', { timeout: 6000 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('[data-cat-moth]')).toHaveCount(0);
    expect(await catAnimations(page)).toEqual([]);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });

  test('Manage to Enforce is a plain hop; the end of the page is a hop and a sleep; scrolling up wakes it to sit', async ({ page }) => {
    await page.setViewportSize(wide);
    await recordPoses(page);
    await page.goto('/#nist-browser');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    expect(await posesSeen(page)).toEqual(['sitting']);
    await toSection(page, 'azure');
    await settled(page);
    expect(await posesSeen(page)).toEqual(['sitting', 'hop', 'sitting']);
    await jump(page, 99999);
    await arrived(page, 'contact');
    await settled(page);
    expect(await posesSeen(page)).toEqual(['sitting', 'hop', 'sitting', 'hop', 'curled']);
    expect(await poseOf(page)).toBe('curled');
    // The sleeping cat still breathes, and nothing else moves.
    await expect.poll(() => catAnimations(page)).toEqual(['cat-breathe']);
    await toSection(page, 'azure');
    await settled(page);
    expect((await posesSeen(page)).at(-1)).toBe('sitting');
    expect(await page.locator('[data-cat-moth]').count()).toBe(0);
  });

  test('arrival plays nothing: a deep link lands sitting, the footer lands asleep, About starts sitting', async ({ page }) => {
    await page.setViewportSize(wide);
    await recordPoses(page);
    await page.goto('/#contact');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await page.waitForTimeout(1500);
    expect(await posesSeen(page)).toEqual(['curled']);
    const about = await page.context().newPage();
    await about.setViewportSize(wide);
    await recordPoses(about);
    await about.goto('/about/');
    await expect(about.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    expect(await posesSeen(about)).toEqual(['sitting']);
    // About has the plain hops and the footer sleep.
    await toSection(about, 'internship');
    await settled(about);
    await jump(about, 99999);
    await expect(about.locator('[data-cat-root]')).toHaveAttribute('data-cat-perch', 'contact');
    await settled(about);
    expect((await posesSeen(about)).at(-1)).toBe('curled');
    expect(await about.locator('[data-cat-moth]').count()).toBe(0);
  });

  test('a section change during a hop finishes the hop at once and starts the next', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/#nist-browser');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await toSection(page, 'azure');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-moving', '');
    await jump(page, 0);
    await arrived(page, 'summary');
    await settled(page);
    expect(await page.locator('[data-cat-root]').evaluate((el) => el.parentElement!.className)).toBe('summary');
    expect(await page.locator('[data-cat-art]').evaluate((el) => (el as HTMLElement).style.transform)).toBe('');
  });

  test('idle: sitting breathes, flicks its tail and blinks, and its pupils follow a fine pointer', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/#nist-browser');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    expect([...new Set(await catAnimations(page))].sort()).toEqual(['cat-blink', 'cat-breathe', 'cat-flick']);
    expect(await page.locator('html').getAttribute('data-pointer')).toBe('fine');
    await page.mouse.move(5, 790);
    await expect
      .poll(() => page.locator('[data-cat-root]').evaluate((el) => Math.hypot(parseFloat(el.style.getPropertyValue('--cat-look-x')), parseFloat(el.style.getPropertyValue('--cat-look-y')))))
      .toBeGreaterThan(0.5);
    const look = await page.locator('[data-cat-root]').evaluate((el) => ({
      x: parseFloat(el.style.getPropertyValue('--cat-look-x')),
      y: parseFloat(el.style.getPropertyValue('--cat-look-y')),
    }));
    expect(Math.hypot(look.x, look.y)).toBeGreaterThan(0.5);
    expect(Math.hypot(look.x, look.y)).toBeLessThan(1.4);
    // The pupil and its catch-light move together, inside the iris.
    const moved = await page.locator('[data-cat-look]').first().evaluate((el) => getComputedStyle(el).transform);
    expect(moved).not.toBe('none');
    // A coarse pointer never tracks.
    await page.evaluate(() => document.documentElement.setAttribute('data-pointer', 'coarse'));
    await page.mouse.move(1200, 20);
    await page.waitForTimeout(100);
    const after = await page.locator('[data-cat-root]').evaluate((el) => el.style.getPropertyValue('--cat-look-x'));
    expect(parseFloat(after)).toBeLessThan(0);
  });

  test('the demo\'s final beat curls the cat for a moment, then it sits again; not while it hops or sleeps', async ({ page }) => {
    await page.setViewportSize(wide);
    await recordPoses(page);
    await page.goto('/#nist-browser');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    const beat = () => page.evaluate(() => document.dispatchEvent(new CustomEvent('pf:demo:final-beat')));
    await beat();
    expect(await poseOf(page)).toBe('curled');
    await expect.poll(() => poseOf(page), { timeout: 5000 }).toBe('sitting');
    expect(await posesSeen(page)).toEqual(['sitting', 'curled', 'sitting']);
    // While it hops, the beat is ignored.
    await toSection(page, 'azure');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-moving', '');
    await beat();
    await settled(page);
    expect(await poseOf(page)).toBe('sitting');
    // On the footer it is already asleep.
    await jump(page, 99999);
    await arrived(page, 'contact');
    await settled(page);
    await beat();
    expect(await poseOf(page)).toBe('curled');
    await page.waitForTimeout(3000);
    expect(await poseOf(page)).toBe('curled');
  });

  test('a hidden tab pauses every cat animation, and they resume', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    const states = () =>
      page.evaluate(() =>
        document
          .getAnimations()
          .filter((a) => ((a.effect as KeyframeEffect | null)?.target as Element | null)?.closest('[data-cat-root]'))
          .map((a) => a.playState),
      );
    await expect.poll(states).toEqual(['running']);
    const hide = (hidden: boolean) =>
      page.evaluate((h) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    await hide(true);
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-paused', '');
    expect(await states()).toEqual(['paused']);
    await hide(false);
    await expect(page.locator('[data-cat-root]')).not.toHaveAttribute('data-cat-paused', '');
    expect(await states()).toEqual(['running']);
  });

  test('a hidden tab pauses the sitting cat\'s breathing, tail flick and blink, and they resume', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/#nist-browser');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    const states = () =>
      page.evaluate(() =>
        document
          .getAnimations()
          .filter((a) => ((a.effect as KeyframeEffect | null)?.target as Element | null)?.closest('[data-cat-root]'))
          .map((a) => `${(a as CSSAnimation).animationName} ${a.playState}`)
          .sort(),
      );
    await expect.poll(states).toEqual(['cat-blink running', 'cat-breathe running', 'cat-flick running']);
    const hide = (hidden: boolean) =>
      page.evaluate((h) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    await hide(true);
    await expect.poll(states).toEqual(['cat-blink paused', 'cat-breathe paused', 'cat-flick paused']);
    await hide(false);
    await expect.poll(states).toEqual(['cat-blink running', 'cat-breathe running', 'cat-flick running']);
  });

  test('a hop waits out a hidden tab', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/#nist-browser');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await toSection(page, 'azure');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-moving', '');
    // No animation frames reach a hidden tab; the clock stops and a late frame adds at most 50ms.
    await page.evaluate(() => {
      const raf = window.requestAnimationFrame.bind(window);
      (window as unknown as { held: FrameRequestCallback[] }).held = [];
      window.requestAnimationFrame = (cb) => {
        (window as unknown as { held: FrameRequestCallback[] }).held.push(cb);
        return 1;
      };
      (window as unknown as { releaseFrames: () => void }).releaseFrames = () => {
        window.requestAnimationFrame = raf;
        for (const cb of (window as unknown as { held: FrameRequestCallback[] }).held) raf(cb);
      };
    });
    await page.waitForTimeout(1500);
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-moving', '');
    await page.evaluate(() => (window as unknown as { releaseFrames: () => void }).releaseFrames());
    // The first frames after the wait add at most 50ms each, so the cat is not carried off to the end by it.
    expect(await page.locator('[data-cat-root]').evaluate((el) => el.hasAttribute('data-cat-moving'))).toBe(true);
    await settled(page);
    expect(await poseOf(page)).toBe('sitting');
  });

  for (const [label, options, viewport] of [
    ['reduced motion', { reducedMotion: 'reduce' as const }, wide],
    ['a phone width', {}, { width: 390, height: 800 }],
  ] as const) {
    test(`${label}: static pose on every card, no motion code loaded, nothing animating`, async ({ browser, baseURL }) => {
      const context = await browser.newContext({ baseURL, viewport, ...options });
      const page = await context.newPage();
      const scripts: string[] = [];
      page.on('request', (r) => {
        if (/motion[.\w-]*\.js/.test(r.url())) scripts.push(r.url());
      });
      await recordPoses(page);
      await page.goto('/');
      for (const y of [0, 700, 1900, 99999]) {
        await jump(page, y);
        await page.waitForTimeout(150);
        expect(await poseOf(page)).toBe('static');
        await expect(page.locator('[data-cat-root]')).not.toHaveAttribute('data-cat-alive', '');
        await expect(page.locator('[data-cat-root]')).not.toHaveAttribute('data-cat-moving', '');
      }
      expect(scripts).toEqual([]);
      expect(await catAnimations(page)).toEqual([]);
      expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
      await context.close();
    });
  }

  test('a change of mode puts the static pose back at once and brings the motion back', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/#nist-browser');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await toSection(page, 'azure');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-moving', '');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('[data-cat-root]')).not.toHaveAttribute('data-cat-alive', '');
    expect(await poseOf(page)).toBe('static');
    expect(await page.locator('[data-cat-art]').evaluate((el) => (el as HTMLElement).style.transform)).toBe('');
    expect(await catAnimations(page)).toEqual([]);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    expect(await poseOf(page)).toBe('sitting');
    await page.setViewportSize({ width: 390, height: 800 });
    await expect(page.locator('[data-cat-root]')).not.toHaveAttribute('data-cat-alive', '');
    expect(await poseOf(page)).toBe('static');
  });

  // ---- Story 4.4: pet the cat ----
  // A stand-in for the browser's Audio that counts what is made and played, so the page can be asked
  // whether the clip was touched. (The committed clip is an empty placeholder.)
  const stubAudio = (page: Page) =>
    page.addInitScript(() => {
      const log = { made: [] as string[], plays: 0, volumes: [] as number[] };
      (window as unknown as { audioLog: typeof log }).audioLog = log;
      class FakeAudio {
        src: string;
        volume = 1;
        currentTime = 0;
        constructor(src?: string) {
          this.src = src ?? '';
          log.made.push(this.src);
        }
        play() {
          log.plays++;
          log.volumes.push(this.volume);
          return Promise.resolve();
        }
      }
      (window as unknown as { Audio: typeof FakeAudio }).Audio = FakeAudio;
    });
  const audioLog = (page: Page) =>
    page.evaluate(() => (window as unknown as { audioLog: { made: string[]; plays: number; volumes: number[] } }).audioLog);
  const petButton = (page: Page) => page.getByRole('button', { name: 'Pet the cat' });

  test('one button named "Pet the cat", last in its card, reached by Tab after the card\'s own content, with the ring 2px at 4px', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/');
    await expect(petButton(page)).toHaveCount(1);
    await expect(page.locator('[data-cat-button]')).toHaveCount(1);
    // In reading order: after everything else in the card it sits on.
    expect(
      await page.locator('[data-cat-button]').evaluate((el) => {
        const card = el.closest('[data-card]')!;
        const last = [...card.querySelectorAll('*')].filter((e) => !e.closest('[data-cat-root]') && !['SCRIPT', 'STYLE'].includes(e.tagName)).at(-1)!;
        return !!(last.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
      }),
    ).toBe(true);
    await page.locator('header.page-header').getByRole('link', { name: 'About' }).focus();
    await page.keyboard.press('Tab');
    await expect(petButton(page)).toBeFocused();
    const ring = (await page.evaluate(() => {
      const probe = document.createElement('div');
      probe.style.color = 'var(--color-focus-ring)';
      document.body.append(probe);
      const c = getComputedStyle(probe).color;
      probe.remove();
      return c;
    })) as string;
    await expect(petButton(page)).toHaveCSS('outline-width', '2px');
    await expect(petButton(page)).toHaveCSS('outline-style', 'solid');
    await expect(petButton(page)).toHaveCSS('outline-offset', '4px');
    await expect(petButton(page)).toHaveCSS('outline-color', ring);
  });

  for (const [label, viewport, least] of [
    ['wide', wide, 24],
    ['pinned', wide, 24],
    ['narrow', { width: 900, height: 800 }, 24],
    ['phone', { width: 390, height: 800 }, 44],
  ] as const) {
    test(`the button is at least ${least}px each way at ${label} width and sits over the cat, covering no text`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');
      if (label === 'pinned') await jump(page, 900);
      const box = await page.locator('[data-cat-button]').boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(least);
      expect(box!.height).toBeGreaterThanOrEqual(least);
      const { art } = await page.evaluate(() => ({ art: document.querySelector('[data-cat-pose-art]')!.getBoundingClientRect() }));
      // Over the painted cat (within a pixel or two), so wherever it is, it covers what the cat covers.
      expect(box!.x).toBeGreaterThan(art.left - 20);
      expect(box!.x + box!.width).toBeLessThan(art.right + 20);
      const blockers = await collectBlockers(page);
      expect(overlapProblems({ left: box!.x, top: box!.y, right: box!.x + box!.width, bottom: box!.y + box!.height }, blockers)).toEqual([]);
    });
  }

  test('nothing touches the clip on load, scroll, hover or focus', async ({ page }) => {
    await page.setViewportSize(wide);
    await stubAudio(page);
    await page.goto('/');
    await expect(page.locator('[data-cat-button]')).toHaveCount(1);
    for (const y of [700, 1900, 99999, 0]) {
      await jump(page, y);
      await page.waitForTimeout(100);
    }
    await petButton(page).hover();
    await petButton(page).focus();
    await page.mouse.move(10, 10);
    expect(await audioLog(page)).toEqual({ made: [], plays: 0, volumes: [] });
  });

  for (const [how, activate] of [
    ['a click', (page: Page) => petButton(page).click()],
    ['Enter', async (page: Page) => (await petButton(page).focus(), page.keyboard.press('Enter'))],
    ['Space', async (page: Page) => (await petButton(page).focus(), page.keyboard.press('Space'))],
  ] as const) {
    test(`${how} makes the sitting cat purr for about 2s with one quiet clip, then it sits again`, async ({ page }) => {
      await page.setViewportSize(wide);
      await stubAudio(page);
      await recordPoses(page);
      await page.goto('/#nist-browser');
      await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
      await activate(page);
      await expect.poll(() => poseOf(page)).toBe('purring');
      await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-purring', '');
      // The lines drift under full motion.
      await expect.poll(() => catAnimations(page)).toContain('cat-purr');
      const log = await audioLog(page);
      expect(log.plays).toBe(1);
      expect(log.made).toHaveLength(1);
      expect(log.made[0]).toMatch(/purr[^/]*\.mp3$/);
      expect(log.volumes[0]).toBeLessThanOrEqual(0.5);
      await page.waitForTimeout(1500);
      expect(await poseOf(page)).toBe('purring');
      await expect.poll(() => poseOf(page), { timeout: 4000 }).toBe('sitting');
      await expect(page.locator('[data-cat-root]')).not.toHaveAttribute('data-cat-purring', '');
      expect(await posesSeen(page)).toEqual(['sitting', 'purring', 'sitting']);
    });
  }

  test('a tap works too', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport: wide, hasTouch: true });
    const page = await context.newPage();
    await stubAudio(page);
    await page.goto('/#nist-browser');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await petButton(page).tap();
    await expect.poll(() => poseOf(page)).toBe('purring');
    expect((await audioLog(page)).plays).toBe(1);
    await context.close();
  });

  for (const [label, options, viewport] of [
    ['reduced motion', { reducedMotion: 'reduce' as const }, wide],
    ['a phone width', {}, { width: 390, height: 800 }],
  ] as const) {
    test(`${label}: the cat shows the content face with still lines, and the sound still plays`, async ({ browser, baseURL }) => {
      const context = await browser.newContext({ baseURL, viewport, ...options });
      const page = await context.newPage();
      await stubAudio(page);
      await page.goto('/');
      await expect(page.locator('[data-cat-button]')).toHaveCount(1);
      await petButton(page).click();
      await expect.poll(() => poseOf(page)).toBe('purring');
      expect(await page.locator('[data-cat-purr]').count()).toBe(1);
      expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
      expect((await audioLog(page)).plays).toBe(1);
      // It settles back to the static pose.
      await expect.poll(() => poseOf(page), { timeout: 4000 }).toBe('static');
      await context.close();
    });
  }

  test('a pet cuts a hop short and purrs; a second pet restarts the 2s', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/#nist-browser');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await toSection(page, 'azure');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-moving', '');
    await petButton(page).click();
    await expect(page.locator('[data-cat-root]')).not.toHaveAttribute('data-cat-moving', '');
    await expect.poll(() => poseOf(page)).toBe('purring');
    expect(await page.locator('[data-cat-art]').evaluate((el) => (el as HTMLElement).style.transform)).toBe('');
    await page.waitForTimeout(1500);
    await petButton(page).click();
    await page.waitForTimeout(1000);
    expect(await poseOf(page), 'restarted, so still purring 2.5s after the first').toBe('purring');
    await expect.poll(() => poseOf(page), { timeout: 4000 }).toBe('sitting');
  });

  test('a purr ends when the cat changes section, and the hop plays as usual', async ({ page }) => {
    await page.setViewportSize(wide);
    await recordPoses(page);
    await page.goto('/#nist-browser');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await petButton(page).click();
    await expect.poll(() => poseOf(page)).toBe('purring');
    await toSection(page, 'azure');
    await settled(page);
    await expect(page.locator('[data-cat-root]')).not.toHaveAttribute('data-cat-purring', '');
    expect(await poseOf(page)).toBe('sitting');
    // The purr's end and the hop's start happen in one task, so the pose between them is never observed.
    expect(await posesSeen(page)).toEqual(['sitting', 'purring', 'hop', 'sitting']);
  });

  test('a sleeping cat purrs and settles back to sleep', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/#contact');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    expect(await poseOf(page)).toBe('curled');
    await petButton(page).click();
    await expect.poll(() => poseOf(page)).toBe('purring');
    await expect.poll(() => poseOf(page), { timeout: 4000 }).toBe('curled');
  });

  // The controller: its own chunk, so that the easter egg's script and the cat share one instance.
  type Controller = {
    acquire(): { pose(n: string): void; look(x: number, y: number): void; purr(): void; release(): void } | null;
    onPet(l: () => void): () => void;
  };
  const controllerUrl = () => {
    const file = readdirSync('dist/_astro').find((f) => /^cat-controller\..*\.js$/.test(f));
    expect(file, 'the controller chunk in the build').toBeTruthy();
    return `/_astro/${file}`;
  };
  const withController = async (page: Page) => {
    await page.evaluate(async (url) => {
      (window as unknown as { ctl: Controller }).ctl = ((await import(/* @vite-ignore */ url)) as { controller: Controller }).controller;
    }, controllerUrl());
  };

  test('the controller: one holder at a time, pets are announced, the cat drives from its handle, and release puts it back at rest without a hop', async ({ page }) => {
    await page.setViewportSize(wide);
    await recordPoses(page);
    await page.goto('/#nist-browser');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await withController(page);
    await page.evaluate(() => {
      const w = window as unknown as { ctl: Controller; pets: number; handle: ReturnType<Controller['acquire']>; second: unknown };
      w.pets = 0;
      w.ctl.onPet(() => w.pets++);
      w.handle = w.ctl.acquire();
      w.second = w.ctl.acquire();
    });
    expect(await page.evaluate(() => (window as unknown as { handle: unknown }).handle !== null)).toBe(true);
    expect(await page.evaluate(() => (window as unknown as { second: unknown }).second)).toBeNull();
    // The button still announces a pet, but the cat does not purr on its own account.
    await petButton(page).click();
    expect(await page.evaluate(() => (window as unknown as { pets: number }).pets)).toBe(1);
    await page.waitForTimeout(200);
    expect(await poseOf(page)).toBe('sitting');
    // Held: it does not follow the story, curl on the final beat or hop.
    await toSection(page, 'azure', false);
    await page.evaluate(() => document.dispatchEvent(new CustomEvent('pf:demo:final-beat')));
    await page.waitForTimeout(300);
    expect(await page.locator('[data-cat-root]').getAttribute('data-cat-perch')).toBe('nist-browser');
    expect(await poseOf(page)).toBe('sitting');
    // It does what the handle says.
    await page.evaluate(() => (window as unknown as { handle: NonNullable<ReturnType<Controller['acquire']>> }).handle.pose('sits-up'));
    await expect.poll(() => poseOf(page)).toBe('sits-up');
    await page.evaluate(() => (window as unknown as { handle: NonNullable<ReturnType<Controller['acquire']>> }).handle.look(9, 0));
    const look = await page.locator('[data-cat-root]').evaluate((el) => parseFloat(el.style.getPropertyValue('--cat-look-x')));
    expect(look).toBeGreaterThan(0);
    expect(look).toBeLessThanOrEqual(1.3);
    await page.evaluate(() => (window as unknown as { handle: NonNullable<ReturnType<Controller['acquire']>> }).handle.purr());
    await expect.poll(() => poseOf(page)).toBe('purring');
    // Release: on the card of the section it is in now, at rest, and nothing hopped.
    await page.evaluate(() => (window as unknown as { handle: NonNullable<ReturnType<Controller['acquire']>> }).handle.release());
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-perch', 'azure');
    await expect.poll(() => poseOf(page)).toBe('sitting');
    expect((await posesSeen(page)).includes('hop')).toBe(false);
    // And it can be taken again.
    expect(await page.evaluate(() => (window as unknown as { ctl: Controller }).ctl.acquire() !== null)).toBe(true);
  });

  test('a handle that has been released does nothing, and onPet stops when its function is called', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/#nist-browser');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await withController(page);
    const result = await page.evaluate(() => {
      const ctl = (window as unknown as { ctl: Controller }).ctl;
      let pets = 0;
      const off = ctl.onPet(() => pets++);
      const handle = ctl.acquire()!;
      handle.release();
      handle.purr();
      handle.pose('sits-up');
      off();
      return { pets };
    });
    await page.waitForTimeout(300);
    expect(result.pets).toBe(0);
    expect(await poseOf(page)).toBe('sitting');
    await petButton(page).click();
    await expect.poll(() => poseOf(page)).toBe('purring');
  });

  test('if the cat cannot find a card, no dead button is left and the controller has no cat', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.addInitScript(() => {
      new MutationObserver(() => document.querySelectorAll('[data-card]').forEach((e) => e.removeAttribute('data-card'))).observe(document, {
        childList: true,
        subtree: true,
      });
    });
    await page.goto('/#nist-browser');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('[data-cat-button]')).toHaveCount(0);
    expect(await page.locator('[data-cat-root]').getAttribute('data-cat-pose')).toBe('static');
    await withController(page);
    expect(await page.evaluate(() => (window as unknown as { ctl: Controller }).ctl.acquire())).toBeNull();
  });

  test('keyboard focus stays on the button when the cat moves to another card', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/#nist-browser');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await petButton(page).focus();
    await expect(petButton(page)).toBeFocused();
    await toSection(page, 'azure');
    await expect(petButton(page)).toBeFocused();
    expect(await petButton(page).evaluate((el) => el.closest('[data-section]')?.getAttribute('data-section') ?? el.closest('[data-card]')?.id)).not.toBe('nist-browser');
  });

  test('a purr ends on a mode change, and its lines pause with a hidden tab', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/#nist-browser');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await petButton(page).click();
    await expect.poll(() => poseOf(page)).toBe('purring');
    await expect.poll(() => catAnimations(page)).toContain('cat-purr');
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect
      .poll(() =>
        page.evaluate(() =>
          document
            .getAnimations()
            .filter((a) => (a as CSSAnimation).animationName === 'cat-purr')
            .map((a) => a.playState),
        ),
      )
      .toEqual(['paused']);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('[data-cat-root]')).not.toHaveAttribute('data-cat-purring', '');
    expect(await poseOf(page)).toBe('static');
  });

  test('a purr ends when the audio is stopped with it, and the final beat does not curl a purring cat', async ({ page }) => {
    await page.setViewportSize(wide);
    await stubAudio(page);
    await page.addInitScript(() => {
      const log = (window as unknown as { audioLog: { pauses?: number } }).audioLog;
      const Fake = (window as unknown as { Audio: { prototype: Record<string, unknown> } }).Audio;
      log.pauses = 0;
      Fake.prototype.pause = () => {
        log.pauses = (log.pauses ?? 0) + 1;
      };
    });
    await recordPoses(page);
    await page.goto('/#nist-browser');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await petButton(page).click();
    await expect.poll(() => poseOf(page)).toBe('purring');
    await page.evaluate(() => document.dispatchEvent(new CustomEvent('pf:demo:final-beat')));
    await page.waitForTimeout(200);
    expect(await poseOf(page)).toBe('purring');
    await expect.poll(() => poseOf(page), { timeout: 4000 }).toBe('sitting');
    expect(await posesSeen(page)).toEqual(['sitting', 'purring', 'sitting']);
    expect(await page.evaluate(() => (window as unknown as { audioLog: { pauses: number } }).audioLog.pauses)).toBeGreaterThanOrEqual(1);
  });

  test('petting with the real Audio and the empty placeholder clip raises no error', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.setViewportSize(wide);
    await page.goto('/#nist-browser');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await petButton(page).click();
    await expect.poll(() => poseOf(page)).toBe('purring');
    await page.waitForTimeout(500);
    expect(errors).toEqual([]);
  });

  test('while held the pupils stay where the holder put them, and a mode that ends still stills the cat', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/#nist-browser');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await withController(page);
    await page.evaluate(() => {
      const w = window as unknown as { ctl: Controller; handle: ReturnType<Controller['acquire']> };
      w.handle = w.ctl.acquire();
      w.handle!.look(1, 0);
      w.handle!.look(Number.NaN, 4);
    });
    await page.mouse.move(5, 790);
    await page.waitForTimeout(150);
    expect(await page.locator('[data-cat-root]').evaluate((el) => el.style.getPropertyValue('--cat-look-x'))).toBe('1.00');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('[data-cat-root]')).not.toHaveAttribute('data-cat-alive', '');
    expect(await catAnimations(page)).toEqual([]);
  });

  test('a throwing pet listener does not stop the others or the purr, and one function added twice is removed once at a time', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/#nist-browser');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await withController(page);
    await page.evaluate(() => {
      const w = window as unknown as { ctl: Controller; counted: number };
      w.counted = 0;
      w.ctl.onPet(() => {
        throw new Error('a faulty listener');
      });
      const count = () => w.counted++;
      const off = w.ctl.onPet(count);
      w.ctl.onPet(count);
      off();
    });
    await petButton(page).click();
    await expect.poll(() => poseOf(page)).toBe('purring');
    expect(await page.evaluate(() => (window as unknown as { counted: number }).counted)).toBe(1);
  });

  test('if the cat gives up after its button is working, the button goes and the controller has no cat', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/#nist-browser');
    await expect(page.locator('[data-cat-root]')).toHaveAttribute('data-cat-alive', '');
    await expect(page.locator('[data-cat-button]')).toHaveCount(1);
    await withController(page);
    await page.evaluate(() => document.querySelectorAll('[data-card]').forEach((e) => e.removeAttribute('data-card')));
    await jump(page, 99999);
    await expect(page.locator('[data-cat-button]')).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { ctl: Controller }).ctl.acquire())).toBeNull();
    await expect.poll(() => poseOf(page)).toBe('static');
  });

  test('released under reduced motion, the cat goes back to the static pose on the current card', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport: wide, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/#nist-browser');
    await expect(page.locator('[data-cat-button]')).toHaveCount(1);
    await withController(page);
    await page.evaluate(() => {
      const w = window as unknown as { ctl: Controller; handle: ReturnType<Controller['acquire']> };
      w.handle = w.ctl.acquire();
      w.handle!.pose('sits-up');
    });
    await expect.poll(() => poseOf(page)).toBe('sits-up');
    await page.evaluate(() => (window as unknown as { handle: NonNullable<ReturnType<Controller['acquire']>> }).handle.release());
    await expect.poll(() => poseOf(page)).toBe('static');
    expect(await page.locator('[data-cat-root]').getAttribute('data-cat-perch')).toBe('nist-browser');
    await context.close();
  });
});
