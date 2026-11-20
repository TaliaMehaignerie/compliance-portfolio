import { readFileSync, readdirSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { cat } from '../../src/config/flags.ts';
import { collectBlockers, overlapProblems, overlaps, type Box } from '../verify/lib/overlap.ts';
import { eyedPoses, hitBoxes, poseNames, poses, shadows, viewBox } from '../../src/enhancements/cat/poses.ts';

// Story 7.2: one still cat on each card. The artwork tests read poses.ts directly and run whatever the
// flag says; the page tests need the cat to be built in, so they skip when the flag is off.

// Everything a pose may reference. The sleep marks and the stalking cat's mouse use text-muted.
const allowedVars = [
  '--color-cat-body',
  '--color-cat-iris',
  '--color-cat-pupil',
  '--color-cat-catch-light',
  '--color-purr-lines',
  '--color-text-muted',
];

const circles = (art: string, fill: string) =>
  [...art.matchAll(new RegExp(`<circle cx="-?[\\d.]+" cy="[\\d.]+" r="([\\d.]+)" fill="var\\(${fill}\\)"`, 'g'))].map((m) => Number(m[1]));

test.describe('the artwork', () => {
  test('there are ten poses: the five old ones, the four new ones and the egg\'s', () => {
    expect([...poseNames]).toEqual(['loaf', 'sitting', 'lookup', 'stalk', 'back', 'paw', 'pounce', 'curled', 'purring', 'sits-up']);
    expect(viewBox).toBe('0 0 120 100');
    for (const name of poseNames) expect(poses[name].length, name).toBeGreaterThan(1000);
    for (const removed of ['hop', 'stretch', 'static']) expect(poses, removed).not.toHaveProperty(removed);
    expect(readFileSync('src/enhancements/cat/poses.ts', 'utf8')).not.toMatch(/moth/i);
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
      expect(hitBoxes[name].w).toBeGreaterThan(0);
      expect(art).not.toMatch(/cf-shadow/);
    });
  }

  test('open eyes are a round iris, a round pupil at about 68% (wider in the pounce) and a catch-light', () => {
    for (const name of ['sitting', 'lookup'] as const) {
      const iris = circles(poses[name], '--color-cat-iris');
      const pupil = circles(poses[name], '--color-cat-pupil');
      expect(iris.length, name).toBe(2);
      expect(pupil.length, name).toBe(2);
      expect(pupil[0]! / iris[0]!, name).toBeGreaterThan(0.64);
      expect(pupil[0]! / iris[0]!, name).toBeLessThan(0.72);
      expect(circles(poses[name], '--color-cat-catch-light').length, name).toBe(2);
    }
    for (const name of ['pounce', 'stalk'] as const) {
      const [iris] = circles(poses[name], '--color-cat-iris');
      const [pupil] = circles(poses[name], '--color-cat-pupil');
      expect(pupil! / iris!, name).toBeGreaterThan(0.75);
    }
  });

  test('only sitting and lookup have eye groups for the blink and the pupils', () => {
    expect([...eyedPoses]).toEqual(['sitting', 'lookup']);
    for (const name of poseNames) {
      const eyed = (eyedPoses as readonly string[]).includes(name);
      expect(poses[name].includes('data-cat-eyes'), name).toBe(eyed);
      expect(poses[name].match(/data-cat-look/g)?.length ?? 0, name).toBe(eyed ? 2 : 0);
    }
  });

  test('the stalking cat has a plain-shape mouse in the muted text colour, and the paw cat both front paws over the edge', () => {
    const mouse = poses.stalk.match(/<g fill="var\(--color-text-muted\)">([\s\S]*?)<\/g>/);
    expect(mouse, 'the mouse group').not.toBeNull();
    expect(mouse![1]).not.toMatch(/<path|<text|<image/);
    expect(mouse![1]!.match(/<ellipse/g)?.length, 'a body').toBe(1);
    // Its eye is a pupil dot on the mouse, and the cat's own pupils are looking at it.
    expect(poses.stalk).toMatch(/r="0\.7" fill="var\(--color-cat-pupil\)"/);
    // Two paws hang below the feet's line (y 97), one each side.
    const paws = [...poses.paw.matchAll(/<g transform="rotate\((-?3) [\d. ]+\)"><path d="M[\d. ]+ L[\d. ]+ Q/g)];
    expect(paws.length).toBe(2);
    for (const name of poseNames.filter((n) => n !== 'paw')) expect(poses[name], name).not.toMatch(/L15\.7 107|L36\.7 110/);
  });

  test('sleeping poses have closed arcs, the purr has arcs and four lines at 70%, and only the curled cat has sleep marks, drawn as strokes and not text', () => {
    for (const name of ['loaf', 'curled', 'purring'] as const) {
      expect(circles(poses[name], '--color-cat-pupil'), name).toEqual([]);
      expect(poses[name].match(/<path d="M[\d. ]+Q[^"]*" fill="none" stroke="var\(--color-cat-iris\)"/g)?.length, name).toBe(2);
    }
    expect(poses.purring.match(/stroke="var\(--color-purr-lines\)" stroke-opacity="\.7"/g)?.length).toBe(1);
    expect(poses.purring.match(/<path d="M[\d. ]+q[^"]*"\/>/g)?.length).toBe(4);
    for (const name of poseNames) {
      expect(poses[name].includes('data-cat-sleep'), name).toBe(name === 'curled');
      // A cat never adds text to the page.
      expect(poses[name], name).not.toMatch(/<text|font-/);
    }
  });
});

// ---- the pages ----

const wide = { width: 1280, height: 800 };
const phone = { width: 390, height: 800 };

// Cats in reading order, with the card each sits on and the pose the story picked.
const pages = [
  {
    name: 'Compliance',
    path: '/compliance/',
    cats: [
      { host: '.summary', pose: 'loaf' },
      { host: '.scope', pose: 'lookup' },
      { host: '.project__card', pose: 'back' },
      { host: '.scope', pose: 'sitting' },
      { host: '.footer', pose: 'curled' },
    ],
  },
  {
    name: 'SOC Analyst',
    path: '/soc-analyst/',
    cats: [
      { host: '.summary', pose: 'loaf' },
      { host: '.project__card', pose: 'lookup' },
      { host: '.footer', pose: 'curled' },
    ],
  },
  {
    name: 'About',
    path: '/',
    cats: [
      { host: '.about-intro__shelf', pose: 'stalk' },
      { host: '.about-card', pose: 'paw' },
      { host: '.footer', pose: 'curled' },
    ],
  },
];

type Found = { pose: string | null; host: boolean; art: Box; root: Box; hostBox: Box; place: string | null };
const readCats = (page: Page, hosts: string[]) =>
  page.evaluate((selectors) => {
    const rect = (r: DOMRect) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
    return [...document.querySelectorAll<HTMLElement>('[data-cat-root]')].map((root, i) => ({
      pose: root.getAttribute('data-cat-pose'),
      host: !!root.parentElement?.matches(selectors[i]!),
      art: rect(root.querySelector('[data-cat-pose-art]')!.getBoundingClientRect()),
      root: rect(root.getBoundingClientRect()),
      hostBox: rect(root.parentElement!.getBoundingClientRect()),
      place: root.getAttribute('data-cat-place'),
    }));
  }, hosts) as Promise<Found[]>;

test.describe('a still cat on each card', () => {
  test.skip(!cat, 'the cat flag is off: there is no cat to test');
  // Under full motion the cats blink; reduced motion is what shows them exactly.
  test.use({ reducedMotion: 'reduce' });

  for (const { name, path, cats } of pages) {
    const hosts = cats.map((c) => c.host);
    test.describe(name, () => {
      test('every card has its own cat in the picked pose, on its card, and no two share a pose', async ({ page }) => {
        await page.setViewportSize(wide);
        await page.goto(path);
        const found = await readCats(page, hosts);
        expect(found.map((f) => f.pose)).toEqual(cats.map((c) => c.pose));
        expect(found.map((f) => f.host)).toEqual(cats.map(() => true));
        expect(new Set(found.map((f) => f.pose)).size).toBe(cats.length);
        // Each cat is a child of its card, not moved around the page.
        await expect(page.locator('[data-cat-root]')).toHaveCount(cats.length);
      });

      test('the removed hooks are gone: no data-card, no current section', async ({ page }) => {
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        expect(await page.locator('[data-card]').count()).toBe(0);
        await expect(page.locator('html')).not.toHaveAttribute('data-current-section', /.*/);
        for (const attribute of ['data-cat-pinned', 'data-cat-perch', 'data-cat-flying', 'data-cat-moving']) {
          expect(await page.locator(`[${attribute}]`).count(), attribute).toBe(0);
        }
      });

      test('each cat has decorative art and the first one carries the grain filter, once', async ({ page }) => {
        await page.goto(path);
        expect(await page.locator('#cat-grain').count()).toBe(1);
        expect(await page.locator('[data-cat-root]').first().locator('#cat-grain').count()).toBe(1);
        for (const root of await page.locator('[data-cat-root]').all()) {
          await expect(root.locator('[data-cat-art]')).toHaveAttribute('aria-hidden', 'true');
          await expect(root.locator('[data-cat-shadow]')).toHaveAttribute('aria-hidden', 'true');
          expect(await root.getAttribute('aria-hidden')).toBeNull();
        }
      });

      test('they take no layout space and no ancestor clips them', async ({ page }) => {
        await page.setViewportSize(wide);
        await page.goto(path);
        const sizes = () => page.evaluate(() => ({ doc: document.documentElement.scrollHeight, main: document.querySelector('main')!.getBoundingClientRect().height }));
        const before = await sizes();
        const clipped = await page.locator('[data-cat-root]').evaluateAll((els) =>
          els.flatMap((el) => {
            const out: string[] = [];
            for (let e = el.parentElement; e; e = e.parentElement) {
              const s = getComputedStyle(e);
              if (s.overflowX !== 'visible' || s.overflowY !== 'visible') out.push(`${e.tagName}.${e.className}`);
            }
            return out;
          }),
        );
        expect(clipped).toEqual([]);
        await page.locator('[data-cat-root]').evaluateAll((els) => els.forEach((el) => ((el as HTMLElement).style.display = 'none')));
        expect(await sizes()).toEqual(before);
      });

      for (const [label, viewport, size] of [
        ['1280', wide, 56],
        ['900', { width: 900, height: 800 }, 56],
        ['561', { width: 561, height: 800 }, 56],
        ['560', { width: 560, height: 800 }, 44],
        ['390', phone, 44],
      ] as const) {
        test(`at ${label}px each cat is ${size}px, feet on its card's edge, toward the right end, and covers no text, button or avoided region`, async ({ page }) => {
          await page.setViewportSize(viewport);
          await page.goto(path);
          const found = await readCats(page, hosts);
          const unit = size / 71.6;
          const blockers = await collectBlockers(page);
          for (const [i, f] of found.entries()) {
            const where = `${cats[i]!.pose} on ${cats[i]!.host}`;
            expect(f.root.right - f.root.left, `${where}: width`).toBeGreaterThan(120 * unit - 1);
            expect(f.root.right - f.root.left, `${where}: width`).toBeLessThan(120 * unit + 1);
            expect(Math.abs(f.root.bottom - 2.6 * unit - f.hostBox.top), `${where}: feet on the top edge`).toBeLessThan(2);
            const inset = viewport.width <= 560 ? 10 : f.place === 'photo' ? 14 : 26;
            expect(f.hostBox.right - (f.root.right - 10.3 * unit), `${where}: inset from the corner`).toBeGreaterThan(inset - 2);
            expect(f.hostBox.right - (f.root.right - 10.3 * unit), `${where}: inset from the corner`).toBeLessThan(inset + 2);
            expect((f.art.left + f.art.right) / 2, `${where}: toward the right end`).toBeGreaterThan(f.hostBox.left + (f.hostBox.right - f.hostBox.left) * 0.4);
            expect(overlapProblems(f.art, blockers), where).toEqual([]);
            expect(f.art.left, `${where}: inside the window`).toBeGreaterThanOrEqual(0);
            expect(f.art.right, `${where}: inside the window`).toBeLessThanOrEqual(viewport.width);
          }
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        });
      }

      test('the contact shadow sits under each cat where the pose data says', async ({ page }) => {
        for (const viewport of [wide, phone]) {
          await page.setViewportSize(viewport);
          await page.goto(path);
          const found = await page.locator('[data-cat-root]').evaluateAll((roots) =>
            roots.map((root) => {
              const rect = (e: Element) => {
                const r = e.getBoundingClientRect();
                return { left: r.left, top: r.top, width: r.width, height: r.height };
              };
              const shadow = root.querySelector('[data-cat-shadow]')!;
              return { pose: root.getAttribute('data-cat-pose')!, root: rect(root), shadow: rect(shadow), host: rect(root.parentElement!), opacity: getComputedStyle(shadow).opacity };
            }),
          );
          for (const f of found) {
            const unit = f.root.width / 120;
            const { cx, rx, opacity } = shadows[f.pose as keyof typeof shadows];
            expect(f.shadow.left, `${f.pose}: left edge`).toBeGreaterThan(f.root.left + (cx - rx) * unit - 1.5);
            expect(f.shadow.left, `${f.pose}: left edge`).toBeLessThan(f.root.left + (cx - rx) * unit + 1.5);
            expect(f.shadow.width, `${f.pose}: width`).toBeGreaterThan(2 * rx * unit - 1.5);
            expect(f.shadow.width, `${f.pose}: width`).toBeLessThan(2 * rx * unit + 1.5);
            expect(Math.abs(f.shadow.top + f.shadow.height / 2 - f.host.top), `${f.pose}: on the edge`).toBeLessThan(2);
            expect(Number(f.opacity)).toBeCloseTo(opacity, 2);
          }
        }
      });

      test('is the same with JS off, with no button, and with a phone width', async ({ browser, baseURL }) => {
        for (const options of [{ javaScriptEnabled: false }, { viewport: phone }]) {
          const context = await browser.newContext({ baseURL, viewport: wide, reducedMotion: 'reduce', ...options });
          const page = await context.newPage();
          await page.goto(path);
          expect(await readCats(page, hosts).then((f) => f.map((c) => c.pose))).toEqual(cats.map((c) => c.pose));
          if (options.javaScriptEnabled === false) await expect(page.locator('[data-cat-button]')).toHaveCount(0);
          await context.close();
        }
      });
    });
  }

  test('About: the shelf wrapper is exactly the photo, and the mouse cat stays over the photo, clear of the text beside it', async ({ page }) => {
    for (const viewport of [wide, { width: 900, height: 800 }, phone]) {
      await page.setViewportSize(viewport);
      await page.goto('/');
      const boxes = await page.evaluate(() => {
        const rect = (e: Element) => {
          const r = e.getBoundingClientRect();
          return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
        };
        return {
          shelf: rect(document.querySelector('.about-intro__shelf')!),
          photo: rect(document.querySelector('.about-intro__photo')!),
          art: rect(document.querySelector('.about-intro__shelf [data-cat-pose-art]')!),
          text: rect(document.querySelector('.about-intro__text')!),
        };
      });
      expect(boxes.shelf.left).toBeCloseTo(boxes.photo.left, 1);
      expect(boxes.shelf.width).toBeCloseTo(boxes.photo.width, 1);
      expect(boxes.shelf.top).toBeCloseTo(boxes.photo.top, 1);
      // The mouse is the cat's leftmost part; it, and the cat, are over the photo's width.
      expect(boxes.art.left, `${viewport.width}px: the mouse`).toBeGreaterThanOrEqual(boxes.photo.left);
      expect(boxes.art.right).toBeLessThanOrEqual(boxes.photo.right + 1);
      expect(overlaps(boxes.art, boxes.text)).toBe(false);
    }
  });

  test('the contact shadow is the token gradient at full-size 9px, and the grain stays under 10%', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/compliance/');
    const found = await page.evaluate(() => {
      const root = document.querySelector('[data-cat-root]')!;
      const shadow = getComputedStyle(root.querySelector('[data-cat-shadow]')!);
      const matrix = document.querySelector('#cat-grain feColorMatrix')!.getAttribute('values')!.trim().split(/\s+/).map(Number);
      const flood = document.querySelector('#cat-grain feFlood')!.getAttribute('style')!;
      return { shadowImage: shadow.backgroundImage, height: shadow.height, matrix, flood };
    });
    expect(found.shadowImage).toContain('radial-gradient');
    expect(parseFloat(found.height)).toBeCloseTo(9, 0);
    // Alpha out = 0.14 x noise - 0.04, so at most 0.10 even where the noise is at full strength.
    const [a4, a5] = [found.matrix[18]!, found.matrix[19]!];
    expect(a4 + a5).toBeLessThanOrEqual(0.1000001);
    expect(a5).toBeLessThan(0);
    expect(found.flood).toContain('var(--color-cat-grain)');
  });
});

// ---- idle: the blink and the pupils, and nothing else ----

test.describe('idle', () => {
  test.skip(!cat, 'the cat flag is off: there is no cat to test');

  const animationsOfCats = (page: Page) =>
    page.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => ((a.effect as KeyframeEffect | null)?.target as Element | null)?.closest('[data-cat-root]'))
        .map((a) => ({ name: (a as CSSAnimation).animationName, state: a.playState })),
    );

  test('under full motion on a wide screen each eyed cat blinks on its own timing, and nothing else animates', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/compliance/');
    await expect(page.locator('[data-cat-root]').first()).toHaveAttribute('data-cat-alive', '');
    expect(await page.locator('[data-cat-root][data-cat-alive]').count()).toBe(5);
    // Assess (lookup) and Enforce (sitting) are the two cats with eyes to blink (the pupils' own short
    // transitions are not animations of the cat's).
    const animations = (await animationsOfCats(page)).filter((a) => a.name);
    expect(animations).toEqual([
      { name: 'cat-blink', state: 'running' },
      { name: 'cat-blink', state: 'running' },
    ]);
    const timings = await page.locator('[data-cat-root]').evaluateAll((roots) =>
      roots.map((r) => `${(r as HTMLElement).style.getPropertyValue('--cat-blink-every')}/${(r as HTMLElement).style.getPropertyValue('--cat-blink-delay')}`),
    );
    expect(new Set(timings).size, 'each cat on its own timing').toBe(5);
    for (const t of timings) {
      const every = parseFloat(t.split('/')[0]!);
      expect(every).toBeGreaterThanOrEqual(4.5);
      expect(every).toBeLessThanOrEqual(8);
    }
    // No breathing, tail flick, hop, pin or fade: the art, tails and shadows carry no animation or transform.
    expect(await page.locator('[data-cat-art], [data-cat-tail], [data-cat-shadow]').evaluateAll((els) => els.map((e) => getComputedStyle(e).animationName))).toEqual(
      expect.not.arrayContaining(['cat-breathe', 'cat-flick']),
    );
  });

  test('the cats\' art does not move by a pixel, frame by frame, while the pointer moves, a blink plays and the page scrolls', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/compliance/');
    await expect(page.locator('[data-cat-root]').first()).toHaveAttribute('data-cat-alive', '');
    // Start a blink now on every eyed cat, so one is certainly caught.
    await page.evaluate(() => {
      for (const eyes of document.querySelectorAll<SVGElement>('[data-cat-eyes]')) {
        eyes.style.animationDuration = '1s';
        eyes.style.animationDelay = '-0.9s';
      }
    });
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    const recording = page.evaluate(
      () =>
        new Promise<string[]>((done) => {
          const frames: string[] = [];
          const start = performance.now();
          const tick = () => {
            // Positions relative to each card, so the page's own scroll is not counted.
            frames.push(
              [...document.querySelectorAll('[data-cat-root]')]
                .map((root) => {
                  const host = root.parentElement!.getBoundingClientRect();
                  return [root.getBoundingClientRect(), root.querySelector('[data-cat-pose-art]')!.getBoundingClientRect(), root.querySelector('[data-cat-shadow]')!.getBoundingClientRect()]
                    .map((r) => [r.left - host.left, r.top - host.top, r.width, r.height].map((n) => n.toFixed(2)).join(','))
                    .join('|');
                })
                .join('#'),
            );
            if (performance.now() - start < 2500) requestAnimationFrame(tick);
            else done(frames);
          };
          requestAnimationFrame(tick);
        }),
    );
    for (let i = 0; i < 25; i++) {
      await page.mouse.move(100 + ((i * 47) % 1000), 100 + ((i * 83) % 600));
      await page.mouse.wheel(0, i % 2 ? 40 : -40);
      await page.waitForTimeout(90);
    }
    const frames = await recording;
    expect(frames.length, 'frames recorded').toBeGreaterThan(30);
    expect([...new Set(frames)], 'the cats\' boxes relative to their cards in every frame').toHaveLength(1);
  });

  test('on a fine pointer the pupils follow the cursor by at most 1.3 drawing units; the art stays', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/compliance/#nist-browser');
    await expect(page.locator('[data-cat-root]').first()).toHaveAttribute('data-cat-alive', '');
    const sitting = page.locator('[data-cat-root][data-cat-pose="sitting"]');
    await sitting.scrollIntoViewIfNeeded();
    const eyes = await sitting.locator('[data-cat-eyes]').boundingBox();
    const look = () => sitting.evaluate((el) => ({ x: parseFloat(el.style.getPropertyValue('--cat-look-x')), y: parseFloat(el.style.getPropertyValue('--cat-look-y')) }));
    const pupil = () => sitting.locator('[data-cat-look]').first().evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);
    const cx = eyes!.x + eyes!.width / 2;
    const cy = eyes!.y + eyes!.height / 2;
    // To the left, far away: the full reach, and the pupil itself has moved by it.
    await page.mouse.move(cx - 400, cy);
    await expect.poll(async () => (await look()).x).toBeLessThan(-1);
    expect((await look()).x).toBeGreaterThanOrEqual(-1.3);
    await expect.poll(pupil).toBeLessThan(-1);
    expect(await pupil()).toBeGreaterThanOrEqual(-1.31);
    // Below, far away.
    await page.mouse.move(cx, Math.min(cy + 300, 790));
    await expect.poll(async () => (await look()).y).toBeGreaterThan(1);
    expect((await look()).y).toBeLessThanOrEqual(1.3);
    // A pointer near the eyes moves them less than a far one.
    await page.mouse.move(cx - 20, cy);
    await expect.poll(async () => Math.abs((await look()).x)).toBeLessThan(0.5);
  });

  for (const [label, options, viewport] of [
    ['reduced motion', { reducedMotion: 'reduce' as const }, wide],
    ['a phone width', {}, phone],
  ] as const) {
    test(`${label}: nothing animates, the pupils stay put and no cat is alive`, async ({ browser, baseURL }) => {
      const context = await browser.newContext({ baseURL, viewport, ...options });
      const page = await context.newPage();
      await page.goto('/compliance/');
      await expect(page.locator('[data-cat-button]')).toHaveCount(5);
      for (const y of [0, 700, 1900, 99999]) {
        await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
        await page.mouse.move(300, 300 + (y % 200));
        await page.waitForTimeout(150);
        expect(await page.locator('[data-cat-alive]').count()).toBe(0);
      }
      expect(await animationsOfCats(page)).toEqual([]);
      expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
      expect(await page.locator('[data-cat-root]').evaluateAll((roots) => roots.map((r) => (r as HTMLElement).style.getPropertyValue('--cat-look-x')))).toEqual(['', '', '', '', '']);
      await context.close();
    });
  }

  test('a hidden tab pauses the blink, and it resumes', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/compliance/');
    await expect(page.locator('[data-cat-root]').first()).toHaveAttribute('data-cat-alive', '');
    await expect.poll(async () => (await animationsOfCats(page)).map((a) => a.state)).toEqual(['running', 'running']);
    const hide = (hidden: boolean) =>
      page.evaluate((h) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
    await hide(true);
    expect(await page.locator('[data-cat-paused]').count()).toBe(5);
    expect((await animationsOfCats(page)).map((a) => a.state)).toEqual(['paused', 'paused']);
    await hide(false);
    expect(await page.locator('[data-cat-paused]').count()).toBe(0);
    expect((await animationsOfCats(page)).map((a) => a.state)).toEqual(['running', 'running']);
  });

  test('a change of mode stills the cats at once and brings the idle back', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/compliance/');
    await expect(page.locator('[data-cat-root]').first()).toHaveAttribute('data-cat-alive', '');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('[data-cat-alive]')).toHaveCount(0);
    expect(await animationsOfCats(page)).toEqual([]);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('[data-cat-alive]')).toHaveCount(5);
    await page.setViewportSize(phone);
    await expect(page.locator('[data-cat-alive]')).toHaveCount(0);
    expect(await page.locator('[data-cat-root]').evaluateAll((roots) => roots.map((r) => r.getAttribute('data-cat-pose')))).toEqual(['loaf', 'lookup', 'back', 'sitting', 'curled']);
  });
});

// ---- the buttons and the one cat in the tab order ----

test.describe('pet buttons', () => {
  test.skip(!cat, 'the cat flag is off: there is no cat to test');

  const buttons = (page: Page) => page.locator('[data-cat-button]');
  // Which buttons are in the tab order and exposed, by index.
  const reachable = (page: Page) =>
    buttons(page).evaluateAll((els) => els.flatMap((el, i) => (el.getAttribute('tabindex') !== '-1' && el.getAttribute('aria-hidden') !== 'true' ? [i] : [])));
  const nearestToMiddle = (page: Page) =>
    page.evaluate(() => {
      const middle = innerHeight / 2;
      const distances = [...document.querySelectorAll('[data-cat-root]')].map((r) => {
        const b = r.getBoundingClientRect();
        return Math.abs((b.top + b.bottom) / 2 - middle);
      });
      return distances.indexOf(Math.min(...distances));
    });
  const jump = async (page: Page, y: number) => {
    await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  };

  test('every cat has a button named "Pet the cat", last in its card, and exactly one is reachable and exposed', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/compliance/');
    await expect(buttons(page)).toHaveCount(5);
    expect(await buttons(page).evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')))).toEqual(Array(5).fill('Pet the cat'));
    expect(await reachable(page)).toHaveLength(1);
    // Assistive technology sees one: the others are hidden from it.
    await expect(page.getByRole('button', { name: 'Pet the cat' })).toHaveCount(1);
    // In reading order: after everything else in the card it sits on.
    expect(
      await buttons(page).evaluateAll((els) =>
        els.map((el) => {
          const card = el.closest('[data-cat-root]')!.parentElement!;
          const last = [...card.querySelectorAll('*')].filter((e) => !e.closest('[data-cat-root]') && !['SCRIPT', 'STYLE'].includes(e.tagName)).at(-1)!;
          return !!(last.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
        }),
      ),
    ).toEqual(Array(5).fill(true));
  });

  test('the reachable cat is the one nearest the window\'s middle, wherever the page is scrolled', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/compliance/');
    for (const y of [0, 600, 1500, 2300, 3200, 99999]) {
      await jump(page, y);
      await expect.poll(() => reachable(page)).toEqual([await nearestToMiddle(page)]);
    }
  });

  test('Tab reaches that cat\'s button with the ring 2px at 4px, and only one cat is ever in the tab order', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/compliance/');
    await page.locator('header.page-header').getByRole('link', { name: /^LinkedIn/ }).focus();
    const ring = await page.evaluate(() => {
      const probe = document.createElement('div');
      probe.style.color = 'var(--color-focus-ring)';
      document.body.append(probe);
      const c = getComputedStyle(probe).color;
      probe.remove();
      return c;
    });
    let reached = -1;
    for (let i = 0; i < 80 && reached < 0; i++) {
      await page.keyboard.press('Tab');
      expect(await reachable(page)).toHaveLength(1);
      reached = await buttons(page).evaluateAll((els) => els.findIndex((el) => el === document.activeElement));
    }
    expect(reached, 'a cat button was reached by Tab').toBeGreaterThanOrEqual(0);
    const focused = buttons(page).nth(reached);
    await expect(focused).toHaveCSS('outline-width', '2px');
    await expect(focused).toHaveCSS('outline-style', 'solid');
    await expect(focused).toHaveCSS('outline-offset', '4px');
    await expect(focused).toHaveCSS('outline-color', ring);
  });

  test('the choice never changes while a cat\'s button has focus, and moves on once it does not', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/compliance/');
    const [first] = await reachable(page);
    await buttons(page).nth(first!).focus();
    await jump(page, 99999);
    await page.waitForTimeout(150);
    expect(await reachable(page)).toEqual([first]);
    await expect(buttons(page).nth(first!)).toBeFocused();
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await expect.poll(() => reachable(page)).toEqual([await nearestToMiddle(page)]);
    expect(await reachable(page)).not.toEqual([first]);
  });

  test('the buttons that are hidden from the tab order still take a click', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/compliance/');
    const reachableNow = (await reachable(page))[0]!;
    const other = reachableNow === 0 ? 4 : 0;
    await buttons(page).nth(other).scrollIntoViewIfNeeded();
    await buttons(page).nth(other).click({ force: true });
    await expect(page.locator('[data-cat-root]').nth(other)).toHaveAttribute('data-cat-pose', 'purring');
  });

  for (const [label, viewport, least] of [
    ['wide', wide, 24],
    ['phone', phone, 44],
  ] as const) {
    test(`each button is at least ${least}px each way at ${label} width, over its cat, covering no text or control`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/compliance/');
      // The demo builds itself on load and the page shrinks; measure after.
      await page.locator('[data-demo-stage]').waitFor();
      await page.waitForLoadState('networkidle');
      const blockers = await collectBlockers(page);
      for (const [i, button] of (await buttons(page).all()).entries()) {
        const box = (await button.boundingBox())!;
        expect(box.width, `button ${i}`).toBeGreaterThanOrEqual(least - 0.5);
        expect(box.height, `button ${i}`).toBeGreaterThanOrEqual(least - 0.5);
        const art = (await page.locator('[data-cat-pose-art]').nth(i).boundingBox())!;
        expect(box.x, `button ${i} over its cat`).toBeGreaterThan(art.x - 20);
        expect(box.x + box.width, `button ${i} over its cat`).toBeLessThan(art.x + art.width + 20);
        expect(overlapProblems({ left: box.x, top: box.y, right: box.x + box.width, bottom: box.y + box.height }, blockers), `button ${i}`).toEqual([]);
      }
    });
  }
});

// ---- petting ----

test.describe('petting', () => {
  test.skip(!cat, 'the cat flag is off: there is no cat to test');

  // A stand-in for the browser's Audio that counts what is made and played, so the page can be asked
  // whether the clip was touched. (The committed clip is an empty placeholder.)
  const stubAudio = (page: Page) =>
    page.addInitScript(() => {
      const log = { made: [] as string[], plays: 0, pauses: 0, volumes: [] as number[] };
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
        pause() {
          log.pauses++;
        }
      }
      (window as unknown as { Audio: typeof FakeAudio }).Audio = FakeAudio;
    });
  const audioLog = (page: Page) => page.evaluate(() => (window as unknown as { audioLog: { made: string[]; plays: number; pauses: number; volumes: number[] } }).audioLog);
  const poses = (page: Page) => page.locator('[data-cat-root]').evaluateAll((roots) => roots.map((r) => r.getAttribute('data-cat-pose')));
  const pet = (page: Page, i: number) => page.locator('[data-cat-button]').nth(i);
  const order = ['loaf', 'lookup', 'back', 'sitting', 'curled'];

  test('nothing touches the clip on load, scroll, hover or focus', async ({ page }) => {
    await page.setViewportSize(wide);
    await stubAudio(page);
    await page.goto('/compliance/');
    await expect(page.locator('[data-cat-button]')).toHaveCount(5);
    for (const y of [700, 1900, 99999, 0]) {
      await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), y);
      await page.waitForTimeout(100);
    }
    await pet(page, 0).hover();
    await pet(page, 0).focus();
    await page.mouse.move(10, 10);
    expect(await audioLog(page)).toEqual({ made: [], plays: 0, pauses: 0, volumes: [] });
  });

  for (const [how, activate] of [
    ['a click', (page: Page) => pet(page, 0).click()],
    ['Enter', async (page: Page) => (await pet(page, 0).focus(), page.keyboard.press('Enter'))],
    ['Space', async (page: Page) => (await pet(page, 0).focus(), page.keyboard.press('Space'))],
  ] as const) {
    test(`${how} makes that cat purr for about 2s with one quiet clip, then it has its own pose again, and no other cat changes`, async ({ page }) => {
      await page.setViewportSize(wide);
      await stubAudio(page);
      await page.goto('/compliance/');
      await expect(page.locator('[data-cat-root]').first()).toHaveAttribute('data-cat-alive', '');
      await activate(page);
      await expect.poll(() => poses(page)).toEqual(['purring', ...order.slice(1)]);
      await expect(page.locator('[data-cat-root]').first()).toHaveAttribute('data-cat-purring', '');
      // The lines drift under full motion.
      await expect
        .poll(() => page.evaluate(() => document.getAnimations().map((a) => (a as CSSAnimation).animationName)))
        .toContain('cat-purr');
      const log = await audioLog(page);
      expect(log.plays).toBe(1);
      expect(log.made).toHaveLength(1);
      expect(log.made[0]).toMatch(/purr[^/]*\.mp3$/);
      expect(log.volumes[0]).toBeLessThanOrEqual(0.5);
      await page.waitForTimeout(1500);
      expect((await poses(page))[0]).toBe('purring');
      await expect.poll(() => poses(page), { timeout: 4000 }).toEqual(order);
      await expect(page.locator('[data-cat-purring]')).toHaveCount(0);
    });
  }

  test('a tap works too', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport: wide, hasTouch: true });
    const page = await context.newPage();
    await stubAudio(page);
    await page.goto('/compliance/');
    await expect(page.locator('[data-cat-button]')).toHaveCount(5);
    await pet(page, 0).tap();
    await expect.poll(() => poses(page).then((p) => p[0])).toBe('purring');
    expect((await audioLog(page)).plays).toBe(1);
    await context.close();
  });

  for (const [label, options, viewport] of [
    ['reduced motion', { reducedMotion: 'reduce' as const }, wide],
    ['a phone width', {}, phone],
  ] as const) {
    test(`${label}: the cat shows the content face with still lines, the sound still plays, and it settles to its own pose`, async ({ browser, baseURL }) => {
      const context = await browser.newContext({ baseURL, viewport, ...options });
      const page = await context.newPage();
      await stubAudio(page);
      await page.goto('/compliance/');
      await expect(page.locator('[data-cat-button]')).toHaveCount(5);
      await pet(page, 3).click();
      await expect.poll(() => poses(page).then((p) => p[3])).toBe('purring');
      expect(await page.locator('[data-cat-purr]').count()).toBe(1);
      expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
      expect((await audioLog(page)).plays).toBe(1);
      await expect.poll(() => poses(page), { timeout: 4000 }).toEqual(order);
      await context.close();
    });
  }

  test('a second pet restarts the 2s, petting another cat ends the first one\'s purr, and each goes back to its own pose', async ({ page }) => {
    await page.setViewportSize(wide);
    await stubAudio(page);
    await page.goto('/compliance/');
    await expect(page.locator('[data-cat-button]')).toHaveCount(5);
    await pet(page, 2).click();
    await expect.poll(() => poses(page).then((p) => p[2])).toBe('purring');
    await page.waitForTimeout(1500);
    await pet(page, 2).click();
    await page.waitForTimeout(1000);
    expect((await poses(page))[2], 'restarted, so still purring 2.5s after the first').toBe('purring');
    await pet(page, 4).click();
    await expect.poll(() => poses(page)).toEqual(['loaf', 'lookup', 'back', 'sitting', 'purring']);
    expect((await audioLog(page)).pauses, 'the first purr\'s clip was stopped').toBeGreaterThanOrEqual(1);
    await expect.poll(() => poses(page), { timeout: 4000 }).toEqual(order);
  });

  test('a purr ends with its pose put back when the mode changes', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/compliance/');
    await pet(page, 1).click();
    await expect.poll(() => poses(page).then((p) => p[1])).toBe('purring');
    await expect.poll(() => poses(page).then((p) => p[1]), { timeout: 4000 }).toBe('lookup');
  });

  test('petting with the real Audio and the empty placeholder clip raises no error', async ({ page }) => {
    await page.setViewportSize(wide);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/compliance/');
    await pet(page, 0).click();
    await expect.poll(() => poses(page).then((p) => p[0])).toBe('purring');
    await page.waitForTimeout(300);
    expect(errors).toEqual([]);
  });

  test('keyboard focus stays on a button while its cat purrs and changes pose', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.goto('/compliance/');
    await pet(page, 0).focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => poses(page).then((p) => p[0])).toBe('purring');
    await expect(pet(page, 0)).toBeFocused();
    await expect.poll(() => poses(page).then((p) => p[0]), { timeout: 4000 }).toBe('loaf');
    await expect(pet(page, 0)).toBeFocused();
  });
});

// ---- the controller ----

test.describe('the controller', () => {
  test.skip(!cat, 'the cat flag is off: there is no cat to test');

  // The controller is its own chunk, so that the easter egg's script and the cat share one instance.
  type Handle = { pose(n: string): void; look(x: number, y: number): void; purr(): void; release(): void };
  type Controller = {
    acquire(options?: { at: HTMLElement; place?: 'card' | 'photo' }): Handle | null;
    onPet(l: () => void): () => void;
  };
  const controllerUrl = () => {
    const file = readdirSync('dist/_astro').find((f) => /^cat-controller\..*\.js$/.test(f));
    expect(file, 'the controller chunk in the build').toBeTruthy();
    return `/_astro/${file}`;
  };
  type W = { ctl: Controller; pets: number; handle: Handle | null; second: unknown };
  const withController = async (page: Page) => {
    await page.evaluate(async (url) => {
      (window as unknown as W).ctl = ((await import(/* @vite-ignore */ url)) as { controller: Controller }).controller;
    }, controllerUrl());
  };
  const poses = (page: Page) => page.locator('[data-cat-root]').evaluateAll((roots) => roots.map((r) => r.getAttribute('data-cat-pose')));
  const order = ['loaf', 'lookup', 'back', 'sitting', 'curled'];
  const ready = async (page: Page) => {
    await page.setViewportSize(wide);
    await page.goto('/compliance/');
    await expect(page.locator('[data-cat-root]').first()).toHaveAttribute('data-cat-alive', '');
    await withController(page);
  };
  const nearest = (page: Page) =>
    page.evaluate(() => {
      const middle = innerHeight / 2;
      const d = [...document.querySelectorAll('[data-cat-root]')].map((r) => {
        const b = r.getBoundingClientRect();
        return Math.abs((b.top + b.bottom) / 2 - middle);
      });
      return d.indexOf(Math.min(...d));
    });

  test('acquire() takes the cat nearest the middle, or the one petted last; a second acquire() is null until release', async ({ page }) => {
    await ready(page);
    await page.locator('[data-cat-root]').nth(2).scrollIntoViewIfNeeded();
    await page.evaluate(() => scrollBy(0, -200));
    const near = await nearest(page);
    await page.evaluate(() => {
      const w = window as unknown as W;
      w.handle = w.ctl.acquire();
      w.second = w.ctl.acquire();
    });
    expect(await page.evaluate(() => (window as unknown as W).second)).toBeNull();
    await page.evaluate(() => (window as unknown as W).handle!.pose('sits-up'));
    await expect.poll(() => poses(page)).toEqual(order.map((p, i) => (i === near ? 'sits-up' : p)));
    await page.evaluate(() => (window as unknown as W).handle!.release());
    await expect.poll(() => poses(page)).toEqual(order);
    expect(
      await page.evaluate(() => {
        const taken = (window as unknown as W).ctl.acquire();
        taken?.release();
        return taken !== null;
      }),
    ).toBe(true);

    // After a pet, that cat, wherever it is.
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    const other = near === 4 ? 3 : 4;
    await page.locator('[data-cat-button]').nth(other).click({ force: true });
    await expect.poll(() => poses(page).then((p) => p[other])).toBe('purring');
    await expect.poll(() => poses(page), { timeout: 4000 }).toEqual(order);
    await page.evaluate(() => {
      const w = window as unknown as W;
      w.ctl.acquire()!.pose('pounce');
    });
    await expect.poll(() => poses(page)).toEqual(order.map((p, i) => (i === other ? 'pounce' : p)));
  });

  test('onPet fires for every cat; a held cat does not purr on a pet, its holder decides; release puts its pose back', async ({ page }) => {
    await ready(page);
    await page.evaluate(() => {
      const w = window as unknown as W;
      w.pets = 0;
      w.ctl.onPet(() => w.pets++);
    });
    await page.locator('[data-cat-button]').nth(0).click({ force: true });
    await page.locator('[data-cat-button]').nth(3).scrollIntoViewIfNeeded();
    await page.locator('[data-cat-button]').nth(3).click({ force: true });
    expect(await page.evaluate(() => (window as unknown as W).pets)).toBe(2);
    await expect.poll(() => poses(page), { timeout: 4000 }).toEqual(order);
    // Held: the pet is announced, the cat does not purr.
    await page.evaluate(() => ((window as unknown as W).handle = (window as unknown as W).ctl.acquire()));
    await expect(page.locator('[data-cat-held]')).toHaveCount(1);
    await page.locator('[data-cat-button]').nth(3).click({ force: true });
    await page.waitForTimeout(250);
    expect(await page.evaluate(() => (window as unknown as W).pets)).toBe(3);
    expect(await poses(page)).toEqual(order);
    // It does what the handle says.
    await page.evaluate(() => (window as unknown as W).handle!.purr());
    await expect.poll(() => poses(page).then((p) => p[3])).toBe('purring');
    await page.evaluate(() => (window as unknown as W).handle!.pose('sits-up'));
    await expect.poll(() => poses(page).then((p) => p[3])).toBe('sits-up');
    await page.evaluate(() => (window as unknown as W).handle!.release());
    await expect.poll(() => poses(page)).toEqual(order);
    await expect(page.locator('[data-cat-held]')).toHaveCount(0);
  });

  test('while held its idle motion pauses: no blink, and the pupils stay where the holder put them', async ({ page }) => {
    await ready(page);
    await page.locator('[data-cat-root][data-cat-pose="sitting"]').scrollIntoViewIfNeeded();
    await page.locator('[data-cat-button]').nth(3).click({ force: true });
    await expect.poll(() => poses(page), { timeout: 4000 }).toEqual(order);
    await page.evaluate(() => ((window as unknown as W).handle = (window as unknown as W).ctl.acquire()));
    const sitting = page.locator('[data-cat-root][data-cat-pose="sitting"]');
    await expect(sitting).toHaveAttribute('data-cat-held', '');
    expect(await sitting.evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => (a as CSSAnimation).animationName === 'cat-blink').length)).toBe(0);
    await page.evaluate(() => (window as unknown as W).handle!.look(9, 0));
    expect(await sitting.evaluate((el) => parseFloat(el.style.getPropertyValue('--cat-look-x')))).toBeGreaterThan(0);
    expect(await sitting.evaluate((el) => parseFloat(el.style.getPropertyValue('--cat-look-x')))).toBeLessThanOrEqual(1.3);
    await page.mouse.move(5, 5);
    await page.mouse.move(600, 300);
    await page.waitForTimeout(150);
    expect(await sitting.evaluate((el) => parseFloat(el.style.getPropertyValue('--cat-look-x')))).toBeGreaterThan(1.2);
    await page.evaluate(() => (window as unknown as W).handle!.release());
    await expect(sitting).not.toHaveAttribute('data-cat-held', '');
    expect(await sitting.evaluate((el) => el.style.getPropertyValue('--cat-look-y'))).not.toBe('9');
  });

  test('acquire({ at }) renders an extra curled cat in the element, with its own button in the normal tab order, and release removes it', async ({ page }) => {
    await ready(page);
    const result = await page.evaluate(() => {
      const w = window as unknown as W;
      const host = document.createElement('div');
      host.id = 'egg-host';
      host.style.cssText = 'width:200px;height:60px;margin:120px auto';
      document.querySelector('main')!.append(host);
      w.pets = 0;
      w.ctl.onPet(() => w.pets++);
      w.handle = w.ctl.acquire({ at: host, place: 'photo' });
      return { made: w.handle !== null, position: getComputedStyle(host).position };
    });
    expect(result).toEqual({ made: true, position: 'relative' });
    const extra = page.locator('#egg-host [data-cat-root]');
    await expect(extra).toHaveCount(1);
    await expect(extra).toHaveAttribute('data-cat-pose', 'curled');
    await expect(extra).toHaveAttribute('data-cat-place', 'photo');
    await expect(extra.locator('[data-cat-pose-art]')).toHaveCount(1);
    expect(await page.locator('#cat-grain').count(), 'the page\'s one filter is used, not added').toBe(1);
    const button = extra.getByRole('button', { name: 'Pet the cat' });
    await expect(button).toHaveCount(1);
    expect(await button.getAttribute('tabindex')).toBeNull();
    expect(await button.getAttribute('aria-hidden')).toBeNull();
    // The page's own choice of one reachable cat is not touched by it.
    expect(await page.locator('[data-cat-root]:not(#egg-host *) [data-cat-button]:not([tabindex="-1"])').count()).toBe(1);
    // A pet is announced, and the holder decides what it does.
    await button.scrollIntoViewIfNeeded();
    await button.click();
    await page.waitForTimeout(250);
    expect(await page.evaluate(() => (window as unknown as W).pets)).toBe(1);
    await expect(extra).toHaveAttribute('data-cat-pose', 'curled');
    await page.evaluate(() => (window as unknown as W).handle!.purr());
    await expect(extra).toHaveAttribute('data-cat-pose', 'purring');
    await page.evaluate(() => (window as unknown as W).handle!.release());
    await expect(page.locator('#egg-host [data-cat-root]')).toHaveCount(0);
    expect(await page.evaluate(() => (document.querySelector('#egg-host') as HTMLElement).style.position)).toBe('');
    expect(await poses(page)).toEqual(order);
    // Another plain acquire() is still possible: the extra cat did not count as the held one.
    expect(await page.evaluate(() => (window as unknown as W).ctl.acquire() !== null)).toBe(true);
  });

  test('a released handle does nothing, onPet stops when its function is called, and a throwing listener does not stop the others', async ({ page }) => {
    await ready(page);
    await page.evaluate(() => {
      const w = window as unknown as W & { counts: { stopped: number; other: number } };
      w.counts = { stopped: 0, other: 0 };
      const off = w.ctl.onPet(() => w.counts.stopped++);
      w.ctl.onPet(() => {
        throw new Error('listener');
      });
      w.ctl.onPet(() => w.counts.other++);
      const handle = w.ctl.acquire()!;
      handle.release();
      handle.purr();
      handle.pose('sits-up');
      handle.look(1, 1);
      off();
    });
    await page.waitForTimeout(300);
    expect(await poses(page)).toEqual(order);
    await page.locator('[data-cat-button]').first().click({ force: true });
    await expect.poll(() => poses(page).then((p) => p[0])).toBe('purring');
    expect(await page.evaluate(() => (window as unknown as { counts: object }).counts)).toEqual({ stopped: 0, other: 1 });
    expect(await page.evaluate(() => (window as unknown as W).ctl.acquire() !== null)).toBe(true);
  });

  test('if the cats cannot start, no dead button is left, the cats stay as rendered and the controller has no cat', async ({ page }) => {
    await page.setViewportSize(wide);
    await page.addInitScript(() => {
      const set = Element.prototype.setAttribute;
      Element.prototype.setAttribute = function (name: string, value: string) {
        if (name === 'aria-label' && value === 'Pet the cat') throw new Error('no button');
        return set.call(this, name, value);
      };
    });
    await page.goto('/compliance/');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('[data-cat-button]')).toHaveCount(0);
    expect(await poses(page)).toEqual(order);
    await expect(page.locator('[data-cat-alive]')).toHaveCount(0);
    await withController(page);
    expect(await page.evaluate(() => (window as unknown as W).ctl.acquire())).toBeNull();
  });

  test('if the cats give up after the buttons work, the buttons go, an extra cat goes and the controller has no cat', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport: wide, reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/compliance/');
    await expect(page.locator('[data-cat-button]')).toHaveCount(5);
    await withController(page);
    await page.evaluate(() => {
      const host = document.createElement('div');
      host.id = 'egg-host';
      document.querySelector('main')!.append(host);
      (window as unknown as W).handle = (window as unknown as W).ctl.acquire({ at: host });
      const set = Element.prototype.setAttribute;
      Element.prototype.setAttribute = function (name: string, value: string) {
        if (name === 'data-cat-alive') throw new Error('no idle');
        return set.call(this, name, value);
      };
    });
    await expect(page.locator('#egg-host [data-cat-root]')).toHaveCount(1);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('[data-cat-button]')).toHaveCount(0);
    await expect(page.locator('#egg-host [data-cat-root]')).toHaveCount(0);
    expect(await poses(page)).toEqual(order);
    expect(await page.evaluate(() => (window as unknown as W).ctl.acquire())).toBeNull();
    // The dead handle does nothing.
    await page.evaluate(() => (window as unknown as W).handle?.purr());
    await context.close();
  });
});
