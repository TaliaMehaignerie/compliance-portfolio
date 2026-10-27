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

// Browsers report a `color-mix()` result as `color(srgb r g b)` and a plain colour as `rgb(r, g, b)`;
// this reads either as three 0 to 255 numbers so the two can be compared.
function toRgb(value: string): number[] {
  const plain = value.match(/^rgba?\(([^)]+)\)/);
  if (plain) return plain[1]!.split(/[,\s/]+/).filter(Boolean).slice(0, 3).map(Number);
  const mixed = value.match(/^color\(srgb ([^)]+)\)/);
  if (mixed) return mixed[1]!.split(/\s+/).slice(0, 3).map((n) => Number(n) * 255);
  throw new Error(`cannot read colour: ${value}`);
}
function expectColor(actual: string, expected: string, label = '') {
  const a = toRgb(actual);
  const e = toRgb(expected);
  for (let i = 0; i < 3; i++) expect(Math.abs(a[i]! - e[i]!), `${label} channel ${i}: ${actual} vs ${expected}`).toBeLessThanOrEqual(1.5);
}
// A `--scenery-*` colour as it resolves on the layer right now.
const layerColor = (page: Page, name: string) =>
  page.evaluate((n) => {
    const root = document.querySelector('[data-scenery-root]')!;
    const el = document.createElement('div');
    el.style.color = `var(--scenery-${n})`;
    root.append(el);
    const v = getComputedStyle(el).color;
    el.remove();
    return v;
  }, name);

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
    // At night every sun layer is hidden, though the plane itself has room in the gutter.
    for (const layer of ['glow', 'rim', 'disk']) {
      expect(await page.locator(`[data-scenery-sun="${layer}"]`).evaluate((el) => getComputedStyle(el).opacity), layer).toBe('0');
    }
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
      expect(() => toRgb(r.fill), r.name!).not.toThrow();
    }
    expectColor(ridges[0]!.fill, far, 'far');
    expectColor(ridges[5]!.fill, front, 'front-trees');
    const contours = await page.locator('[data-scenery-contour]').evaluateAll((els) => els.map((el) => ({ fill: getComputedStyle(el).fill, stroke: getComputedStyle(el).stroke })));
    expect(contours).toHaveLength(2);
    for (const c of contours) {
      expect(c.fill).toBe('none');
      expectColor(c.stroke, await resolveColor(page, 'var(--color-ridge-top-texture)'), 'contour');
    }
    // The sky is the Top-state gradient from the tokens.
    for (const n of [1, 2, 3]) expectColor(await layerColor(page, `sky-${n}`), await resolveColor(page, `var(--color-sky-top-${n})`), `sky ${n}`);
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
  test('at night every plane is painted from its Top-state token', async ({ page }) => {
    await ready(page);
    const background = (selector: string) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).backgroundColor);
    const token = (name: string) => resolveColor(page, `var(--color-${name})`);

    for (const tone of ['top', 'body', 'underside']) {
      expectColor(await layerColor(page, `cloud-${tone}`), await token(`cloud-top-${tone}`), `cloud ${tone}`);
    }
    for (const part of ['far', 'back', 'mid', 'front', 'texture']) {
      expectColor(await layerColor(page, `ridge-${part}`), await token(`ridge-top-${part}`), `ridge ${part}`);
    }
    for (const n of [1, 2, 3]) expectColor(await layerColor(page, `sky-${n}`), await token(`sky-top-${n}`), `sky ${n}`);
    // The shapes use those colours: each tone and ridge group is painted from its own variable.
    const fills = await page.evaluate(() =>
      Object.fromEntries(
        [...document.querySelectorAll('[data-scenery-cloud-tone], [data-scenery-ridge]')].map((el) => [
          el.getAttribute('data-scenery-cloud-tone') ?? `ridge-${el.getAttribute('data-scenery-ridge')}`,
          getComputedStyle(el).fill,
        ]),
      ),
    );
    expectColor(fills['body']!, await token('cloud-top-body'), 'body fill');
    expectColor(fills['top']!, await token('cloud-top-top'), 'top fill');
    expectColor(fills['underside']!, await token('cloud-top-underside'), 'underside fill');
    for (const [hook, name] of [
      ['far', 'far'],
      ['back', 'back'],
      ['mid', 'mid'],
      ['mid-trees', 'mid'],
      ['front', 'front'],
      ['front-trees', 'front'],
    ] as const) {
      expectColor(fills[`ridge-${hook}`]!, await token(`ridge-top-${name}`), hook);
    }
    expect(await background('[data-scenery-sun="glow"]')).toBe(await token('sun-glow'));
    expect(await background('[data-scenery-sun="rim"]')).toBe(await token('sun-rim'));
    expect(await background('[data-scenery-sun="disk"]')).toBe(await token('sun-disk'));
    expect(await background('[data-scenery-star]')).toBe(await token('focus-ring'));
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

// Scrolls to a share of the page's own length and waits for the layer to catch up.
async function scrollToProgress(page: Page, progress: number) {
  await page.evaluate((p) => {
    const room = document.documentElement.scrollHeight - window.innerHeight;
    scrollTo({ top: p * room, behavior: 'instant' });
  }, progress);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
}

const weights = (page: Page) =>
  page.evaluate(() => {
    const style = (document.querySelector('[data-scenery-root]') as HTMLElement).style;
    return { w1: Number(style.getPropertyValue('--scenery-w1')), w2: Number(style.getPropertyValue('--scenery-w2')), progress: Number(style.getPropertyValue('--scenery-progress')) };
  });

// Scroll positions are whole pixels and the weights are shares of the page height, so compare with a margin.
function expectWeights(actual: { w1: number; w2: number; progress: number }, w1: number, w2: number) {
  expect(actual.w1, `w1 ${JSON.stringify(actual)}`).toBeCloseTo(w1, 1);
  expect(actual.w2, `w2 ${JSON.stringify(actual)}`).toBeCloseTo(w2, 1);
}

const opacityOf = (page: Page, selector: string) => page.locator(selector).first().evaluate((el) => Number(getComputedStyle(el).opacity));

test.describe('scenery layer: night to dawn', () => {
  for (const path of ['/', '/about/']) {
    test(`${path}: sky, clouds and ridges are the Top, Middle and End tokens at the top, middle and bottom, and reverse`, async ({ page }) => {
      await ready(page, path);
      expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight), 'page must scroll').toBeGreaterThan(400);
      const token = (name: string) => resolveColor(page, `var(--color-${name})`);
      const check = async (state: 'top' | 'middle' | 'end', at: string) => {
        for (const n of [1, 2, 3]) expectColor(await layerColor(page, `sky-${n}`), await token(`sky-${state}-${n}`), `${at} sky ${n}`);
        for (const tone of ['top', 'body', 'underside']) expectColor(await layerColor(page, `cloud-${tone}`), await token(`cloud-${state}-${tone}`), `${at} cloud ${tone}`);
        for (const part of ['far', 'back', 'mid', 'front', 'texture']) expectColor(await layerColor(page, `ridge-${part}`), await token(`ridge-${state}-${part}`), `${at} ridge ${part}`);
      };
      await check('top', 'top');
      await scrollToProgress(page, 0.5);
      await check('middle', 'middle');
      await scrollToProgress(page, 1);
      await check('end', 'bottom');
      // And back up.
      await scrollToProgress(page, 0.5);
      await check('middle', 'middle again');
      await scrollToProgress(page, 0);
      await check('top', 'top again');
    });
  }

  test('the weights follow the scroll: (0,0) at the top, (1,0) at the middle, (1,1) at the bottom', async ({ page }) => {
    await ready(page);
    expectWeights(await weights(page), 0, 0);
    await scrollToProgress(page, 0.25);
    expectWeights(await weights(page), 0.5, 0);
    await scrollToProgress(page, 0.5);
    expectWeights(await weights(page), 1, 0);
    await scrollToProgress(page, 0.75);
    expectWeights(await weights(page), 1, 0.5);
    await scrollToProgress(page, 1);
    expectWeights(await weights(page), 1, 1);
    expect((await weights(page)).progress).toBeCloseTo(1, 2);
  });

  test('stars fade, the sun rises (rim by the middle, disk by dawn) and the sky stops move toward the horizon', async ({ page }) => {
    await ready(page);
    const stars = '[data-scenery-plane="stars"]';
    const glow = '[data-scenery-sun="glow"]';
    const rim = '[data-scenery-sun="rim"]';
    const disk = '[data-scenery-sun="disk"]';
    const sunBottom = () => page.locator(disk).evaluate((el) => el.getBoundingClientRect().bottom);

    const layers = async () => [await opacityOf(page, stars), await opacityOf(page, glow), await opacityOf(page, rim), await opacityOf(page, disk)];
    const [starsNight, glowNight, rimNight, diskNight] = await layers();
    expect([starsNight, glowNight, rimNight, diskNight]).toEqual([1, 0, 0, 0]);
    const night = await sunBottom();
    await scrollToProgress(page, 0.5);
    expect(await opacityOf(page, stars)).toBeCloseTo(0.5, 2);
    expect(await opacityOf(page, glow)).toBeCloseTo(0.1, 2);
    expect(await opacityOf(page, rim)).toBeCloseTo(1, 2);
    expect(await opacityOf(page, disk)).toBeCloseTo(0, 2);
    const middle = await sunBottom();
    await scrollToProgress(page, 1);
    expect(await opacityOf(page, stars)).toBeCloseTo(0, 2);
    expect(await opacityOf(page, glow)).toBeCloseTo(0.14, 2);
    expect(await opacityOf(page, disk)).toBeCloseTo(1, 2);
    const dawn = await sunBottom();
    expect(middle).toBeLessThan(night);
    expect(dawn).toBeLessThan(middle);

    const stops = () => page.locator('[data-scenery-plane="sky"]').evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(await stops()).toContain('85%');
    expect(await stops()).toContain('45%');
    await scrollToProgress(page, 0);
    expect(await stops()).not.toContain('85%');
  });

  test('stars, clouds and ridges move by different amounts over a full scroll', async ({ page }) => {
    await ready(page);
    const tops = () =>
      page.evaluate(() => Object.fromEntries(['stars', 'clouds', 'ridges'].map((p) => [p, document.querySelector(`[data-scenery-plane="${p}"]`)!.getBoundingClientRect().top])));
    const start = await tops();
    await scrollToProgress(page, 1);
    const end = await tops();
    const moved = { stars: end.stars! - start.stars!, clouds: end.clouds! - start.clouds!, ridges: end.ridges! - start.ridges! };
    expect(moved.stars).toBeCloseTo(-0.03 * wide.height, 0);
    expect(moved.clouds).toBeCloseTo(-0.06 * wide.height, 0);
    expect(moved.ridges).toBeCloseTo(0.03 * wide.height, 0);
  });

  test('a mouse moving over the page changes nothing', async ({ page }) => {
    await ready(page);
    await scrollToProgress(page, 0.4);
    const read = () => page.evaluate(() => (document.querySelector('[data-scenery-root]') as HTMLElement).getAttribute('style'));
    const before = await read();
    const transforms = () => page.evaluate(() => ['stars', 'clouds', 'ridges', 'sun'].map((p) => getComputedStyle(document.querySelector(`[data-scenery-plane="${p}"]`)!).translate));
    const beforeTranslate = await transforms();
    for (const [x, y] of [[10, 10], [640, 400], [1270, 790], [300, 700]] as const) await page.mouse.move(x, y);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    expect(await read()).toBe(before);
    expect(await transforms()).toEqual(beforeTranslate);
  });

  test('a page that does not scroll stays at night', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 20000 });
    await page.goto('/about/', { waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('data-scenery-ready', '');
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
    expect(await weights(page)).toMatchObject({ w1: 0, w2: 0, progress: 0 });
  });

  test('the progress is recomputed when the page changes height', async ({ page }) => {
    await ready(page);
    await scrollToProgress(page, 1);
    const before = await page.evaluate(() => document.documentElement.scrollHeight);
    // The page grows at its end without a scroll or a resize event (as when a section opens or fonts arrive), so
    // the same scroll position is now less far down. Only the size observer can notice.
    await page.evaluate(() => {
      const filler = document.createElement('div');
      filler.style.height = '3000px';
      document.querySelector('.page')!.append(filler);
    });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(before);
    await expect.poll(async () => (await weights(page)).progress).toBeLessThan(1);
  });

  test('a narrow gutter fades the sun and keeps it clear of the reading column', async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('data-scenery-ready', '');
    await scrollToProgress(page, 1);
    const room = await opacityOf(page, '[data-scenery-plane="sun"]');
    expect(room).toBeGreaterThan(0.3);
    expect(room).toBeLessThan(0.8);
    const disk = await page.locator('[data-scenery-sun="disk"]').evaluate((el) => el.getBoundingClientRect().toJSON());
    expect(disk.left).toBeGreaterThanOrEqual((1000 + contentMax) / 2 - 1);
    await page.setViewportSize({ width: 880, height: 800 });
    await expect.poll(() => opacityOf(page, '[data-scenery-plane="sun"]')).toBe(0);
  });

  test('with the layer not shown nothing is written on scroll, and a layer taken away stops following', async ({ page }) => {
    await ready(page);
    await scrollToProgress(page, 0.5);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).not.toHaveAttribute('data-scenery-ready', /.*/);
    const frozen = await weights(page);
    await scrollToProgress(page, 1);
    expect(await weights(page)).toEqual(frozen);
    // And it picks up again at the new position when motion returns.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('html')).toHaveAttribute('data-scenery-ready', '');
    await expect.poll(async () => (await weights(page)).w2).toBeGreaterThan(0.99);
  });

  test('the layer fades in when first shown, with an animation that exists only while it is shown', async ({ page }) => {
    await ready(page);
    expect(await page.locator('[data-scenery-root]').evaluate((el) => getComputedStyle(el).animationName)).toBe('scenery-in');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).not.toHaveAttribute('data-scenery-ready', /.*/);
    // The scenery's own animation is gone with the layer (other pieces of the page may have their own).
    expect(await page.evaluate(() => document.getAnimations().filter((a) => (a as CSSAnimation).animationName === 'scenery-in').length)).toBe(0);
  });
});

test.describe('scenery layer: glow strengths the luminance check assumes', () => {
  test('the sun glow is 0, 10% and 14%, and the horizon glow 0, 0 and 6%, at night, middle and dawn', async ({ page }) => {
    await ready(page);
    const glow = () => opacityOf(page, '[data-scenery-sun="glow"]');
    // The horizon glow is the first gradient on the sky plane; its colour's alpha is the strength.
    const horizon = async () => {
      const image = await page.locator('[data-scenery-plane="sky"]').evaluate((el) => getComputedStyle(el).backgroundImage);
      const first = image.slice(0, image.indexOf('linear-gradient'));
      const alpha = first.match(/\/ ([\d.]+)\)/);
      return alpha ? Number(alpha[1]) : 0;
    };
    expect(await glow()).toBeCloseTo(0, 3);
    expect(await horizon()).toBeCloseTo(0, 3);
    await scrollToProgress(page, 0.5);
    expect(await glow()).toBeCloseTo(0.1, 2);
    expect(await horizon()).toBeCloseTo(0, 3);
    await scrollToProgress(page, 1);
    expect(await glow()).toBeCloseTo(0.14, 2);
    expect(await horizon()).toBeCloseTo(0.06, 2);
  });
});
