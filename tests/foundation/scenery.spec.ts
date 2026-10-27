import { test, expect, type Page } from '@playwright/test';
// The reading column, `--content-max` in tokens.css; the star and sun gutters are the space beside it.
const contentMax = 900;
const planes = ['sky', 'stars', 'clouds', 'sun', 'ridges'];
const wide = { width: 1280, height: 800 };

const resolveColor = (page: Page, css: string) =>
  page.evaluate((c) => {
    const el = document.createElement('div');
    el.style.color = c;
    document.body.append(el);
    const v = getComputedStyle(el).color;
    el.remove();
    return v;
  }, css);

async function ready(page: Page, path = '/') {
  await page.setViewportSize(wide);
  await page.goto(path, { waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('data-scenery-ready', '');
}

test.describe('scenery layer', () => {
  test('is ready under full motion: a fixed, aria-hidden layer at the scenery z-index with five planes in order', async ({ page }) => {
    await ready(page);
    const root = page.locator('[data-scenery-root]');
    await expect(root).toHaveCount(1);
    await expect(root).toHaveAttribute('aria-hidden', 'true');
    const style = await root.evaluate((el) => {
      const s = getComputedStyle(el);
      return { display: s.display, position: s.position, z: s.zIndex, events: s.pointerEvents };
    });
    expect(style).toEqual({ display: 'block', position: 'fixed', z: await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--z-scenery').trim()), events: 'none' });
    expect(await root.locator('> [data-scenery-plane]').evaluateAll((els) => els.map((el) => el.getAttribute('data-scenery-plane')))).toEqual(planes);
  });

  test('stars sit only in the side gutters, in the top 60% of the sky', async ({ page }) => {
    await ready(page);
    const stars = await page.locator('[data-scenery-star]').evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, opacity: Number(getComputedStyle(el).opacity) };
      }),
    );
    expect(stars.length).toBeGreaterThanOrEqual(20);
    const column = { left: (wide.width - contentMax) / 2, right: (wide.width + contentMax) / 2 };
    for (const s of stars) {
      expect(s.right <= column.left + 0.5 || s.left >= column.right - 0.5, `star at ${s.left},${s.top}`).toBe(true);
      expect(s.bottom).toBeLessThanOrEqual(wide.height * 0.6);
      expect(s.opacity).toBeGreaterThanOrEqual(0.22);
      expect(s.opacity).toBeLessThanOrEqual(0.4);
    }
  });

  test('clouds fill the top 62%, ridges the bottom 40%', async ({ page }) => {
    await ready(page);
    const box = (plane: string) => page.locator(`[data-scenery-plane="${plane}"]`).evaluate((el) => el.getBoundingClientRect().toJSON());
    const clouds = await box('clouds');
    expect(clouds.top).toBeCloseTo(0, 0);
    expect(clouds.height).toBeCloseTo(wide.height * 0.62, 0);
    const ridges = await box('ridges');
    expect(ridges.bottom).toBeCloseTo(wide.height, 0);
    expect(ridges.height).toBeCloseTo(wide.height * 0.4, 0);
  });

  test('the sun is its own plane in the right gutter, centred at 95% of the width, hidden at night', async ({ page }) => {
    await ready(page);
    const disk = await page.locator('[data-scenery-sun="disk"]').evaluate((el) => el.getBoundingClientRect().toJSON());
    expect(disk.width).toBeCloseTo(wide.height * 0.4 * 0.267, 0);
    expect(disk.left + disk.width / 2).toBeCloseTo(wide.width * 0.95, 0);
    expect(disk.left).toBeGreaterThanOrEqual((wide.width + contentMax) / 2);
    expect(await page.locator('[data-scenery-plane="sun"]').evaluate((el) => getComputedStyle(el).opacity)).toBe('0');
  });

  test('ridges are flat fills with no stroke or gradient; only the contour lines are strokes', async ({ page }) => {
    await ready(page);
    const far = await resolveColor(page, 'var(--color-ridge-top-far)');
    const front = await resolveColor(page, 'var(--color-ridge-top-front)');
    const ridges = await page.locator('[data-scenery-ridge]').evaluateAll((els) =>
      els.map((el) => {
        const s = getComputedStyle(el);
        return { name: el.getAttribute('data-scenery-ridge'), fill: s.fill, stroke: s.stroke };
      }),
    );
    expect(ridges.map((r) => r.name)).toEqual(['far', 'back', 'mid', 'mid-trees', 'front', 'front-trees']);
    for (const r of ridges) {
      expect(r.stroke, r.name!).toBe('none');
      expect(r.fill, r.name!).not.toContain('url(');
      expect(r.fill, r.name!).toMatch(/^rgb\(/);
    }
    expect(ridges[0]!.fill).toBe(far);
    expect(ridges[5]!.fill).toBe(front);
    const contours = await page.locator('[data-scenery-contour]').evaluateAll((els) => els.map((el) => ({ fill: getComputedStyle(el).fill, stroke: getComputedStyle(el).stroke })));
    expect(contours).toHaveLength(2);
    for (const c of contours) expect(c).toEqual({ fill: 'none', stroke: await resolveColor(page, 'var(--color-ridge-top-texture)') });
    // The sky is the Top-state gradient from the tokens.
    const sky = await page.locator('[data-scenery-plane="sky"]').evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(sky).toContain(await resolveColor(page, 'var(--color-sky-top-1)'));
    expect(sky).toContain(await resolveColor(page, 'var(--color-sky-top-3)'));
  });

  test('the layer has no text and nothing focusable, and takes no layout space', async ({ page }) => {
    await ready(page);
    const root = page.locator('[data-scenery-root]');
    expect(((await root.textContent()) ?? '').trim()).toBe('');
    await expect(root.locator('a, button, input, select, textarea, [tabindex]')).toHaveCount(0);
    const withLayer = await page.evaluate(() => ({ height: document.documentElement.scrollHeight, page: document.querySelector('.page')!.getBoundingClientRect().toJSON() }));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).not.toHaveAttribute('data-scenery-ready', /.*/);
    const without = await page.evaluate(() => ({ height: document.documentElement.scrollHeight, page: document.querySelector('.page')!.getBoundingClientRect().toJSON() }));
    expect(without).toEqual(withLayer);
  });

  test('the same layer is on the About page', async ({ page }) => {
    await ready(page, '/about/');
    await expect(page.locator('[data-scenery-root] > [data-scenery-plane]')).toHaveCount(planes.length);
  });

  test('following the motion gate: reduced motion takes it away and full motion brings it back', async ({ page }) => {
    await ready(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).not.toHaveAttribute('data-scenery-ready', /.*/);
    expect(await page.locator('[data-scenery-root]').evaluate((el) => getComputedStyle(el).display)).toBe('none');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('html')).toHaveAttribute('data-scenery-ready', '');
  });
});

test.describe('scenery layer: static gradient fallbacks', () => {
  const gradient = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundImage);

  async function expectStatic(page: Page) {
    await page.waitForTimeout(400);
    await expect(page.locator('html')).not.toHaveAttribute('data-scenery-ready', /.*/);
    expect(await page.locator('[data-scenery-root]').evaluate((el) => getComputedStyle(el).display)).toBe('none');
    const bg = await gradient(page);
    expect(bg).toContain('linear-gradient');
    expect(bg).toContain(await resolveColor(page, 'var(--color-dawn-fallback-1)'));
  }

  test('phone width', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'networkidle' });
    await expectStatic(page);
  });

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('static gradient', async ({ page }) => {
      await page.setViewportSize(wide);
      await page.goto('/', { waitUntil: 'networkidle' });
      await expectStatic(page);
    });
  });

  test.describe('JS off', () => {
    test.use({ javaScriptEnabled: false });
    test('static gradient', async ({ page }) => {
      await page.setViewportSize(wide);
      await page.goto('/');
      expect(await page.locator('[data-scenery-root]').evaluate((el) => getComputedStyle(el).display)).toBe('none');
      expect(await gradient(page)).toContain('linear-gradient');
    });
  });

  test('the script fails to load', async ({ page }) => {
    await page.route(/Scenery[\w.-]*\.js$/, (route) => route.abort());
    await page.setViewportSize(wide);
    await page.goto('/', { waitUntil: 'networkidle' });
    await expectStatic(page);
  });

  test('init throws because a plane is missing, and the content is untouched', async ({ page }) => {
    // Takes the stars plane out as soon as the parser adds it, before the module runs.
    await page.addInitScript(() => {
      new MutationObserver((_records, observer) => {
        const stars = document.querySelector('[data-scenery-plane="stars"]');
        if (stars) {
          stars.remove();
          observer.disconnect();
        }
      }).observe(document, { childList: true, subtree: true });
    });
    await page.setViewportSize(wide);
    await page.goto('/', { waitUntil: 'networkidle' });
    await expectStatic(page);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('#nist-browser')).toBeVisible();
  });
});

test.describe('scenery layer: palette and modes', () => {
  test('every plane is painted from its own token', async ({ page }) => {
    await ready(page);
    const fill = (selector: string) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).fill);
    const background = (selector: string) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).backgroundColor);
    const token = (name: string) => resolveColor(page, `var(--color-${name})`);

    expect(await fill('[data-scenery-cloud-tone="body"]')).toBe(await token('cloud-top-body'));
    expect(await fill('[data-scenery-cloud-tone="top"]')).toBe(await token('cloud-top-top'));
    expect(await fill('[data-scenery-cloud-tone="underside"]')).toBe(await token('cloud-top-underside'));
    for (const [hook, name] of [
      ['far', 'far'],
      ['back', 'back'],
      ['mid', 'mid'],
      ['mid-trees', 'mid'],
      ['front', 'front'],
      ['front-trees', 'front'],
    ] as const) {
      expect(await fill(`[data-scenery-ridge="${hook}"]`), hook).toBe(await token(`ridge-top-${name}`));
    }
    expect(await background('[data-scenery-sun="glow"]')).toBe(await token('sun-glow'));
    expect(await background('[data-scenery-sun="rim"]')).toBe(await token('sun-rim'));
    expect(await background('[data-scenery-sun="disk"]')).toBe(await token('sun-disk'));
    expect(await page.locator('[data-scenery-sun="glow"]').evaluate((el) => getComputedStyle(el).opacity)).toBe('0.1');
    expect(await background('[data-scenery-star]')).toBe(await token('focus-ring'));
    const sky = await page.locator('[data-scenery-plane="sky"]').evaluate((el) => getComputedStyle(el).backgroundImage);
    for (const stop of ['sky-top-1', 'sky-top-2', 'sky-top-3']) expect(sky, stop).toContain(await token(stop));
  });

  test('a width change while the page is open adds and removes the layer', async ({ page }) => {
    await ready(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('html')).not.toHaveAttribute('data-scenery-ready', /.*/);
    expect(await page.locator('[data-scenery-root]').evaluate((el) => getComputedStyle(el).display)).toBe('none');
    await page.setViewportSize(wide);
    await expect(page.locator('html')).toHaveAttribute('data-scenery-ready', '');
  });

  test('the layer is not printed', async ({ page }) => {
    await ready(page);
    await page.emulateMedia({ media: 'print' });
    expect(await page.locator('[data-scenery-root]').evaluate((el) => getComputedStyle(el).display)).toBe('none');
  });

  test('the contour lines keep one width however the window is shaped', async ({ page }) => {
    await ready(page);
    expect(await page.locator('[data-scenery-contour]').first().evaluate((el) => getComputedStyle(el).vectorEffect)).toBe('non-scaling-stroke');
  });
});
