import { test, expect, type Page } from '@playwright/test';
import { scenery } from '../../src/config/flags.ts';
import { lightStrengths } from '../verify/lib/luminance.ts';

// With the scenery flag off there is no scene to test; the all-flags-off build is checked by `npm run verify`.
test.skip(!scenery, 'the scenery flag is off: there is no scene to test');

// The reading column, `--content-max` in tokens.css; the star and sun gutters are the space beside it.
const contentMax = 900;
const planes = ['sky', 'stars', 'clouds', 'sun', 'ridges', 'wind', 'fireflies'];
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
  test('is ready under full motion: a fixed, aria-hidden layer at the scenery z-index with seven planes in order', async ({ page }) => {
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
        // The brightness a star is drawn at; its twinkle only ever dips below that.
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, opacity: Number(getComputedStyle(el).getPropertyValue('--scenery-star-opacity')) };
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
    const frontTrees = await resolveColor(page, 'var(--color-ridge-top-front-trees)');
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
    expectColor(ridges[5]!.fill, frontTrees, 'front-trees');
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
    // Taking the layer away is all that changes (reduced motion would also revert the demo, whose height differs).
    await page.addStyleTag({ content: '[data-scenery-root] { display: none !important; }' });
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
    for (const part of ['far', 'back', 'mid', 'front', 'texture', 'mid-trees', 'front-trees']) {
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
      ['mid-trees', 'mid-trees'],
      ['front', 'front'],
      ['front-trees', 'front-trees'],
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
        for (const part of ['far', 'back', 'mid', 'front', 'texture', 'mid-trees', 'front-trees']) expectColor(await layerColor(page, `ridge-${part}`), await token(`ridge-${state}-${part}`), `${at} ridge ${part}`);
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

// The living details are CSS animations; these read them from the page. The animations are paused
// before they are sampled and moved to a chosen point in their run, so nothing here waits on a clock.
const livingNames = ['scenery-drift', 'scenery-bird', 'scenery-sway', 'scenery-twinkle-a', 'scenery-twinkle-b', 'scenery-streak', 'scenery-gust', 'scenery-firefly-path', 'scenery-firefly-pulse'];
// Six cloud drifts, one bird, two sways, 24 star twinkles, four wind streaks, the gust that makes the trees sway more,
// and for each of twelve fireflies a loop and a pulse.
const livingCount = 6 + 1 + 2 + 24 + 4 + 1 + 12 * 2;
const living = (page: Page) =>
  page.evaluate(
    (names) =>
      document
        .getAnimations()
        .map((a) => ({ name: (a as CSSAnimation).animationName, duration: Number(a.effect!.getTiming().duration), delay: Number(a.effect!.getTiming().delay), state: a.playState }))
        .filter((a) => names.includes(a.name)),
    livingNames,
  );
const sceneryAnimationNames = (page: Page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .map((a) => (a as CSSAnimation).animationName ?? '')
      .filter((n) => n.startsWith('scenery-')),
  );

test.describe('scenery layer: living details', () => {
  test('six cloud drifts of 40 to 70 seconds, one bird and two sways run, each cloud on its own clock', async ({ page }) => {
    await ready(page);
    const all = await living(page);
    const drifts = all.filter((a) => a.name === 'scenery-drift');
    expect(drifts).toHaveLength(6);
    for (const d of drifts) {
      // About three times faster than the first version's 120 to 200 seconds.
      expect(d.duration).toBeGreaterThanOrEqual(40_000);
      expect(d.duration).toBeLessThanOrEqual(70_000);
      expect(d.state).toBe('running');
    }
    expect(new Set(drifts.map((d) => d.duration)).size, 'each cloud has its own duration').toBe(6);
    expect(new Set(drifts.map((d) => d.delay)).size, 'each cloud has its own phase').toBe(6);
    const birds = all.filter((a) => a.name === 'scenery-bird');
    expect(birds).toHaveLength(1);
    expect(birds[0]!.state).toBe('running');
    const sways = all.filter((a) => a.name === 'scenery-sway');
    expect(sways).toHaveLength(2);
    for (const s of sways) {
      expect(s.duration).toBeGreaterThanOrEqual(5000);
      expect(s.duration).toBeLessThanOrEqual(8000);
    }
    expect(all).toHaveLength(livingCount);
    // Each drift moves one cloud, with its body, top, underside and warmth together.
    expect(await page.locator('[data-scenery-cloud] > svg').evaluateAll((els) => els.map((el) => el.children.length))).toEqual([4, 4, 4, 4, 4, 4]);
    expect(await page.locator('[data-scenery-cloud]').evaluateAll((els) => els.map((el) => el.children.length))).toEqual([1, 1, 1, 1, 1, 1]);
  });

  test('each cloud drifts on a layer of its own, by an animation of `translate` alone, which the browser can run off the main thread', async ({ page }) => {
    await ready(page);
    const drifts = await page.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => (a as CSSAnimation).animationName === 'scenery-drift')
        .map((a) => {
          const target = (a.effect as KeyframeEffect).target as Element;
          return {
            html: target instanceof HTMLElement,
            inSvg: !!target.closest('svg') && !(target instanceof HTMLElement),
            properties: [...new Set((a.effect as KeyframeEffect).getKeyframes().flatMap((k) => Object.keys(k).filter((p) => !['offset', 'easing', 'composite', 'computedOffset'].includes(p))))],
            layer: getComputedStyle(target).willChange,
          };
        }),
    );
    expect(drifts).toHaveLength(6);
    for (const d of drifts) expect(d).toEqual({ html: true, inSvg: false, properties: ['translate'], layer: 'translate' });
  });

  // Over ten seconds of real frames, every cloud moves on every frame (no stall, no frame that repeats the one
  // before) and no frame comes late. Each animation is first moved to the middle of its run, where a cloud is at
  // its quickest, so a cloud easing to a stop at the end of its run does not count as a repeated position.
  test('frame pacing: ten seconds of drift with no stalls and no repeated positions between frames', async ({ page }) => {
    test.setTimeout(45_000);
    await ready(page);
    const run = await page.evaluate(
      () =>
        new Promise<{ stamps: number[]; positions: number[][] }>((done) => {
          const clouds = [...document.querySelectorAll<HTMLElement>('[data-scenery-cloud]')];
          for (const anim of document.getAnimations().filter((a) => (a as CSSAnimation).animationName === 'scenery-drift')) {
            anim.effect!.updateTiming({ delay: 0 });
            anim.currentTime = Number(anim.effect!.getTiming().duration) / 2 - 1000;
          }
          const stamps: number[] = [];
          const positions: number[][] = [];
          const frame = (now: number) => {
            stamps.push(now);
            positions.push(clouds.map((el) => parseFloat(getComputedStyle(el).translate)));
            if (now - stamps[0]! < 10_000) requestAnimationFrame(frame);
            else done({ stamps, positions });
          };
          requestAnimationFrame(frame);
        }),
    );
    const gaps = run.stamps.slice(1).map((t, i) => t - run.stamps[i]!);
    expect(run.stamps.length, 'frames in ten seconds').toBeGreaterThan(300);
    expect(Math.max(...gaps), 'longest frame in ms').toBeLessThan(100);
    for (let c = 0; c < 6; c++) {
      let repeats = 0;
      for (let f = 1; f < run.positions.length; f++) if (run.positions[f]![c] === run.positions[f - 1]![c]) repeats++;
      expect(repeats, `cloud ${c}: frames that repeat the position before`).toBe(0);
    }
  });

  for (const size of [wide, { width: 1920, height: 800 }]) {
    test(`a cloud sits 60px either side of its middle at the ends of its animation (${size.width}px wide)`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto('/', { waitUntil: 'networkidle' });
      await expect(page.locator('html')).toHaveAttribute('data-scenery-ready', '');
      const clouds = await page.evaluate(() => {
        const out: { start: number; middle: number; end: number }[] = [];
        for (const anim of document.getAnimations().filter((a) => (a as CSSAnimation).animationName === 'scenery-drift')) {
          anim.pause();
          // Each cloud starts part-way through its run; take that offset out so time 0 is the start of the run.
          anim.effect!.updateTiming({ delay: 0 });
          const { duration } = anim.effect!.getTiming();
          const el = (anim.effect as KeyframeEffect).target as Element;
          // One millisecond short of the end stays in the first run, which has not yet turned back.
          const left = (ms: number) => {
            anim.currentTime = ms;
            return el.getBoundingClientRect().left;
          };
          out.push({ start: left(0), middle: left(Number(duration) / 2), end: left(Number(duration) - 1) });
        }
        return out;
      });
      expect(clouds).toHaveLength(6);
      for (const c of clouds) {
        expect(Math.abs(c.start - c.middle + 60), JSON.stringify(c)).toBeLessThanOrEqual(2);
        expect(Math.abs(c.end - c.middle - 60), JSON.stringify(c)).toBeLessThanOrEqual(2);
      }
    });
  }

  test('the bird stays in the right gutter for its whole loop, clear of the column, and flies about 14 of every 95 seconds', async ({ page }) => {
    await ready(page);
    const run = await page.evaluate(() => {
      const anim = document.getAnimations().find((a) => (a as CSSAnimation).animationName === 'scenery-bird')!;
      anim.pause();
      // The loop starts part-way through; take that offset out so time 0 is the start of the flight.
      anim.effect!.updateTiming({ delay: 0 });
      const { duration } = anim.effect!.getTiming();
      const bird = (anim.effect as KeyframeEffect).target as HTMLElement;
      const shape = bird.querySelector('svg')!;
      const samples = [];
      for (let i = 0; i < 380; i++) {
        anim.currentTime = (Number(duration) * i) / 380;
        const r = shape.getBoundingClientRect();
        samples.push({ left: r.left, right: r.right, top: r.top, opacity: Number(getComputedStyle(bird).opacity) * Number(getComputedStyle(bird.parentElement!).opacity) });
      }
      return { samples, duration: Number(duration), viewport: document.documentElement.clientWidth };
    });
    expect(run.duration).toBe(95_000);
    const column = (run.viewport + contentMax) / 2;
    for (const s of run.samples) {
      expect(s.left, 'never in the reading column').toBeGreaterThanOrEqual(column - 0.5);
      expect(s.right, 'never past the window').toBeLessThanOrEqual(run.viewport + 0.5);
      expect(s.top, 'one height all through').toBeCloseTo(run.samples[0]!.top, 1);
    }
    expect(run.samples[0]!.top).toBeLessThan(wide.height * 0.25);
    const seconds = (run.samples.filter((s) => s.opacity > 0.01).length / run.samples.length) * (run.duration / 1000);
    expect(seconds, 'seconds in the air').toBeGreaterThan(12);
    expect(seconds, 'seconds in the air').toBeLessThan(16);
    // It does cross the gutter, from the column to the window's edge.
    expect(Math.max(...run.samples.map((s) => s.right))).toBeGreaterThan(run.viewport - 5);
    expect(Math.min(...run.samples.map((s) => s.left))).toBeLessThan(column + 5);
  });

  test('the bird is one flat shape in the current front-ridge tone, at night and at dawn', async ({ page }) => {
    await ready(page);
    const shape = page.locator('[data-scenery-bird] path');
    await expect(shape).toHaveCount(1);
    expect(await shape.evaluate((el) => getComputedStyle(el).stroke)).toBe('none');
    expectColor(await shape.evaluate((el) => getComputedStyle(el).fill), await resolveColor(page, 'var(--color-ridge-top-front)'), 'night');
    await scrollToProgress(page, 1);
    expectColor(await shape.evaluate((el) => getComputedStyle(el).fill), await resolveColor(page, 'var(--color-ridge-end-front)'), 'dawn');
  });

  test('where the gutter is too narrow for its flight there is no bird', async ({ page }) => {
    const lane = () =>
      page.locator('[data-scenery-bird-lane]').evaluate((el) => ({
        width: el.getBoundingClientRect().width,
        opacity: getComputedStyle(el).opacity,
        room: (document.querySelector('[data-scenery-root]') as HTMLElement).style.getPropertyValue('--scenery-bird-room'),
      }));
    await page.setViewportSize({ width: 1030, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('data-scenery-ready', '');
    expect(await lane()).toEqual({ width: 0, opacity: '0', room: '0' });
    await page.setViewportSize({ width: 1200, height: 800 });
    await expect.poll(async () => (await lane()).room).toBe('1');
    expect(await lane()).toMatchObject({ width: 150, opacity: '1' });
  });

  // The ridges' SVG is stretched to its plane by different amounts across and down, so the angle that counts is the
  // one on screen: the skew in the SVG's units, scaled by the ratio of the two stretches. At a wide, short window
  // the two differ a lot, which is what the 1920 x 600 case is for.
  // The gust is a share of its period: 0.6 is in the calm after one (the sway is 1.2 degrees), 0.15 is in the
  // middle of one (the sway is 1.2 plus the 0.6 a gust adds).
  for (const [size, gustAt, swing] of [
    [wide, 0.6, 1.2],
    [{ width: 1920, height: 600 }, 0.6, 1.2],
    [wide, 0.15, 1.8],
    [{ width: 1920, height: 600 }, 0.15, 1.8],
  ] as const) {
    test(`the mid-ridge trees and the front-ridge tree line sway about their base, at most 2 degrees on screen (${size.width} x ${size.height}, ${gustAt === 0.6 ? 'calm' : 'in a gust'})`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto('/', { waitUntil: 'networkidle' });
      await expect(page.locator('html')).toHaveAttribute('data-scenery-ready', '');
      // Hold the gust at one point of its cycle, so the sway is measured calm or in a gust, not whichever it happens to be.
      await page.evaluate((at) => {
        const gust = document.getAnimations().find((a) => (a as CSSAnimation).animationName === 'scenery-gust')!;
        gust.pause();
        gust.effect!.updateTiming({ delay: 0 });
        gust.currentTime = Number(gust.effect!.getTiming().duration) * at;
      }, gustAt);
      const swings = await page.evaluate(() => {
        const out: { name: string; angles: number[]; originY: number; height: number; box: string }[] = [];
        for (const anim of document.getAnimations().filter((a) => (a as CSSAnimation).animationName === 'scenery-sway')) {
          anim.pause();
          anim.effect!.updateTiming({ delay: 0 });
          const { duration } = anim.effect!.getTiming();
          const el = (anim.effect as KeyframeEffect).target as unknown as SVGGraphicsElement;
          const svg = el.ownerSVGElement!;
          const rect = svg.getBoundingClientRect();
          // Screen pixels per SVG unit, across and down.
          const across = rect.width / svg.viewBox.baseVal.width;
          const down = rect.height / svg.viewBox.baseVal.height;
          const angles = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875].map((at) => {
            anim.currentTime = Number(duration) * at;
            const shear = new DOMMatrix(getComputedStyle(el).transform).c;
            return (Math.atan((shear * across) / down) * 180) / Math.PI;
          });
          const style = getComputedStyle(el);
          out.push({ name: el.getAttribute('data-scenery-ridge')!, angles, originY: parseFloat(style.transformOrigin.split(' ')[1]!), height: el.getBBox().height, box: style.transformBox });
        }
        return out;
      });
      expect(swings.map((s) => s.name).sort()).toEqual(['front-trees', 'mid-trees']);
      for (const s of swings) {
        // 1.2 degrees by design, 1.8 at the height of a gust, both inside the 2 the story allows.
        expect(Math.max(...s.angles.map(Math.abs)), s.name).toBeCloseTo(swing, 1);
        expect(Math.max(...s.angles) - Math.min(...s.angles), `${s.name} actually moves`).toBeGreaterThan(swing * 1.7);
        expect(s.box, s.name).toBe('fill-box');
        expect(s.originY, `${s.name} sways about its base`).toBeCloseTo(s.height, 0);
      }
    });
  }

  test('the stars twinkle, each on a cycle of its own, never brighter than they are drawn', async ({ page }) => {
    await ready(page);
    const stars = await page.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => (a as CSSAnimation).animationName.startsWith('scenery-twinkle'))
        .map((a) => {
          a.pause();
          const timing = a.effect!.getTiming();
          const el = (a.effect as KeyframeEffect).target as HTMLElement;
          const base = Number(getComputedStyle(el).getPropertyValue('--scenery-star-opacity'));
          // The opacity over one whole cycle, in 100 steps.
          const duration = Number(timing.duration);
          const seen: number[] = [];
          for (let i = 0; i < 100; i++) {
            a.currentTime = Number(timing.delay) * -1 + (duration * i) / 100;
            seen.push(Number(getComputedStyle(el).opacity));
          }
          return { duration, delay: Number(timing.delay), base, max: Math.max(...seen), min: Math.min(...seen), name: (a as CSSAnimation).animationName };
        }),
    );
    expect(stars).toHaveLength(24);
    for (const star of stars) {
      expect(star.duration, 'a slow cycle').toBeGreaterThanOrEqual(3500);
      expect(star.duration, 'a slow cycle').toBeLessThanOrEqual(10_500);
      // Never brighter than drawn (22 to 40%), and it does dip, by at least half.
      expect(star.max, JSON.stringify(star)).toBeLessThanOrEqual(star.base + 0.001);
      expect(star.max, 'a star reaches its own brightness').toBeLessThanOrEqual(0.4);
      expect(star.min, JSON.stringify(star)).toBeLessThan(star.base * 0.5);
    }
    expect(new Set(stars.map((s) => `${s.duration}/${s.delay}`)).size, 'no two stars twinkle in step').toBe(24);
    expect(new Set(stars.map((s) => s.duration)).size, 'each star has a rhythm of its own').toBeGreaterThanOrEqual(20);
    expect(new Set(stars.map((s) => s.name))).toEqual(new Set(['scenery-twinkle-a', 'scenery-twinkle-b']));
  });

  test('a gust crosses now and then: four faint streaks, on screen for about 17 seconds of every minute, the first a few seconds in', async ({ page }) => {
    await ready(page);
    expect(await page.locator('[data-scenery-root] > [data-scenery-plane]').evaluateAll((els) => els.map((el) => el.getAttribute('data-scenery-plane')).slice(-2))).toEqual(['wind', 'fireflies']);
    const run = await page.evaluate(() => {
      const streaks = document.getAnimations().filter((a) => (a as CSSAnimation).animationName === 'scenery-streak');
      return streaks.map((a) => {
        a.pause();
        const timing = a.effect!.getTiming();
        const el = (a.effect as KeyframeEffect).target as SVGElement;
        const duration = Number(timing.duration);
        const delay = Number(timing.delay);
        a.effect!.updateTiming({ delay: 0 });
        const seen: number[] = [];
        for (let i = 0; i < 300; i++) {
          a.currentTime = (duration * i) / 300;
          seen.push(Number(getComputedStyle(el).opacity));
        }
        return { duration, delay, peak: Math.max(...seen), shown: seen.filter((o) => o > 0.01).length / seen.length, stroke: getComputedStyle(el).stroke, base: getComputedStyle(el).fill };
      });
    });
    expect(run).toHaveLength(4);
    const ring = await resolveColor(page, 'var(--color-focus-ring)');
    for (const streak of run) {
      expect(streak.duration, 'a gust once a minute').toBe(60_000);
      expect(streak.peak, 'faint').toBeLessThanOrEqual(0.14 + 0.001);
      expect(streak.peak).toBeGreaterThan(0.1);
      expect((streak.shown * streak.duration) / 1000, 'seconds each streak is on show').toBeGreaterThan(12);
      expect((streak.shown * streak.duration) / 1000, 'seconds each streak is on show').toBeLessThan(20);
      expect(streak.base, 'a line, not a shape').toBe('none');
      expectColor(streak.stroke, ring, 'streak');
    }
    // The first gust is a few seconds in, not at load, and each streak follows the one before.
    const delays = run.map((r) => r.delay);
    expect(delays[0]).toBeGreaterThanOrEqual(5000);
    expect(delays[0]).toBeLessThanOrEqual(15_000);
    for (let i = 1; i < delays.length; i++) expect(delays[i]!).toBeGreaterThan(delays[i - 1]!);
  });

  test('nothing crosses the reading column: with the streaks in the middle of the page the column looks the same with or without them, and the gutters do not', async ({ page }) => {
    await ready(page);
    // Every animation held still, with the four streaks half-way across the window, which is over the column.
    await page.evaluate(() => {
      for (const a of document.getAnimations()) {
        a.pause();
        if ((a as CSSAnimation).animationName === 'scenery-streak') {
          a.effect!.updateTiming({ delay: 0 });
          a.currentTime = 60_000 * 0.14;
        }
      }
    });
    const column = { x: (wide.width - contentMax) / 2, y: 0, width: contentMax, height: wide.height };
    const gutter = { x: 0, y: 0, width: (wide.width - contentMax) / 2 - 60, height: wide.height };
    const wind = (css: string) => page.addStyleTag({ content: css });
    // The fireflies are checked elsewhere; with them painted, taking the wind away shifts the ridges' pixels by a
    // level or two (the browser groups the layers differently), which would hide what this test is for.
    await wind("[data-scenery-plane='fireflies'] { visibility: hidden !important; }");
    const shot = (clip: typeof column) => page.screenshot({ clip });
    const hide = await wind("[data-scenery-plane='wind'] { visibility: hidden !important; }");
    const columnWithout = await shot(column);
    const gutterWithout = await shot(gutter);
    await hide.evaluate((el) => (el as Element).remove());
    const columnWith = await shot(column);
    expect(columnWith.equals(columnWithout), 'the column is untouched by the wind').toBe(true);
    // Without the mask the streaks do cross the column, so the test is looking at something.
    const unmasked = await wind("[data-scenery-plane='wind'] { mask-image: none !important; }");
    expect((await shot(column)).equals(columnWithout), 'unmasked, the streaks show in the column').toBe(false);
    await unmasked.evaluate((el) => (el as Element).remove());
    // And at the other end of a streak's run, where it is in a gutter, the mask lets it show.
    await page.evaluate(() => {
      for (const a of document.getAnimations()) if ((a as CSSAnimation).animationName === 'scenery-streak') a.currentTime = 60_000 * 0.025;
    });
    expect((await shot(gutter)).equals(gutterWithout), 'a streak in the gutter is seen').toBe(false);
  });

  test('twelve fireflies, six in each gutter, each on a slow loop and a soft pulse of its own, fading out toward dawn', async ({ page }) => {
    await ready(page);
    expect(await page.locator('[data-scenery-gutter="left"] [data-scenery-firefly]').count()).toBe(6);
    expect(await page.locator('[data-scenery-gutter="right"] [data-scenery-firefly]').count()).toBe(6);
    const run = await page.evaluate(() => {
      const timing = (name: string) =>
        document
          .getAnimations()
          .filter((a) => (a as CSSAnimation).animationName === name)
          .map((a) => ({ duration: Number(a.effect!.getTiming().duration), delay: Number(a.effect!.getTiming().delay) }));
      return { laps: timing('scenery-firefly-path'), pulses: timing('scenery-firefly-pulse') };
    });
    expect(run.laps).toHaveLength(12);
    expect(run.pulses).toHaveLength(12);
    for (const lap of run.laps) {
      expect(lap.duration).toBeGreaterThanOrEqual(20_000);
      expect(lap.duration).toBeLessThanOrEqual(38_000);
    }
    for (const pulse of run.pulses) {
      expect(pulse.duration).toBeGreaterThanOrEqual(2400);
      expect(pulse.duration).toBeLessThanOrEqual(5400);
    }
    expect(new Set(run.laps.map((l) => `${l.duration}/${l.delay}`)).size, 'no two loops alike').toBe(12);
    // The light is warm and over the ceiling only because it is so small; it fades with the night.
    const core = await page.locator('[data-scenery-firefly-light]').first().evaluate((el) => getComputedStyle(el).backgroundColor);
    expectColor(core, await resolveColor(page, 'var(--color-firefly-core)'), 'firefly core');
    const plane = '[data-scenery-plane="fireflies"]';
    expect(await opacityOf(page, plane)).toBe(1);
    await scrollToProgress(page, 0.5);
    expect(await opacityOf(page, plane)).toBeCloseTo(0.5, 2);
    await scrollToProgress(page, 1);
    expect(await opacityOf(page, plane)).toBeCloseTo(0, 2);
  });

  test('nothing responds to the pointer or the scroll speed: the animations are the same after both', async ({ page }) => {
    await ready(page);
    const same = (list: Awaited<ReturnType<typeof living>>) => list.map(({ name, duration, delay }) => ({ name, duration, delay }));
    const before = same(await living(page));
    for (const [x, y] of [[10, 10], [640, 400], [1270, 790]] as const) await page.mouse.move(x, y);
    await scrollToProgress(page, 0.7);
    expect(same(await living(page))).toEqual(before);
    expect([...new Set(await sceneryAnimationNames(page))].sort()).toEqual(['scenery-bird', 'scenery-drift', 'scenery-firefly-path', 'scenery-firefly-pulse', 'scenery-gust', 'scenery-in', 'scenery-streak', 'scenery-sway', 'scenery-twinkle-a', 'scenery-twinkle-b']);
  });
});

test.describe('scenery layer: dawn light', () => {
  const rims = (page: Page) => page.locator('[data-scenery-rim]').evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).opacity)));
  const warmth = (page: Page) => page.locator('[data-scenery-cloud-warmth]').evaluateAll((els) => els.map((el) => Number(getComputedStyle(el).opacity)));

  test('rim opacity and underside warmth are 0 at the top, 0 in the middle and at their caps (8% and 5%) at the bottom', async ({ page }) => {
    await ready(page);
    expect(await rims(page)).toEqual([0, 0, 0]);
    expect(await warmth(page)).toEqual([0, 0, 0, 0, 0, 0]);
    await scrollToProgress(page, 0.5);
    // Halfway is not exactly halfway when the page's height is not a whole number of pixels: near zero.
    for (const o of [...(await rims(page)), ...(await warmth(page))]) expect(o).toBeCloseTo(0, 3);
    await scrollToProgress(page, 0.75);
    for (const o of await rims(page)) expect(o).toBeCloseTo(0.04, 2);
    for (const o of await warmth(page)) expect(o).toBeCloseTo(0.025, 2);
    await scrollToProgress(page, 1);
    for (const o of await rims(page)) expect(o).toBeCloseTo(0.08, 3);
    for (const o of await warmth(page)) expect(o).toBeCloseTo(0.05, 3);
  });

  test('the rim is a 1.5px line of horizon-glow on the far, back and mid ridge crests, clipped to the ridge', async ({ page }) => {
    await ready(page);
    const rim = await page.locator('[data-scenery-rim]').evaluateAll((els) =>
      els.map((el) => {
        const s = getComputedStyle(el);
        return { name: el.getAttribute('data-scenery-rim'), stroke: s.stroke, width: s.strokeWidth, effect: s.vectorEffect, clip: s.clipPath, fill: s.fill };
      }),
    );
    expect(rim.map((r) => r.name)).toEqual(['far', 'back', 'mid']);
    for (const r of rim) {
      expectColor(r.stroke, await resolveColor(page, 'var(--color-horizon-glow)'), r.name!);
      // 3px along the crest, half of it outside the ridge and clipped away: 1.5px shows.
      expect(r.width).toBe('3px');
      expect(r.effect).toBe('non-scaling-stroke');
      expect(r.clip).toContain(`scenery-clip-${r.name}`);
      expect(r.fill).toBe('none');
    }
    // Each clip is the shape of the ridge it lights.
    for (const name of ['far', 'back', 'mid']) {
      const [clip, ridge] = await page.evaluate((n) => [document.querySelector(`#scenery-clip-${n} path`)!.getAttribute('d'), document.querySelector(`[data-scenery-ridge="${n}"]`)!.getAttribute('d')], name);
      expect(clip, name).toBe(ridge);
    }
  });

  test('each rim follows only the top edge of its ridge: no corner points, not closed', async ({ page }) => {
    await ready(page);
    for (const name of ['far', 'back', 'mid']) {
      const [rim, ridge] = await page.evaluate((n) => [document.querySelector(`[data-scenery-rim="${n}"]`)!.getAttribute('d')!, document.querySelector(`[data-scenery-ridge="${n}"]`)!.getAttribute('d')!], name);
      // The ridge is "M0 300 L<top edge> L1200 300Z"; the rim is exactly the top edge.
      expect(ridge, name).toBe(`M0 300 L${rim.slice(1)} L1200 300Z`);
      expect(rim.endsWith('Z'), name).toBe(false);
      expect(rim.startsWith('M0 '), name).toBe(true);
    }
  });

  // The luminance check lays the sun's glow and the underside warmth over their own tones but not over each other
  // (together they come to about 0.041, over the ceiling), which is safe only while the glow's disc never reaches an
  // underside. Measured at dawn, with each cloud allowed its whole drift either side of where it sits.
  for (const size of [{ width: 1280, height: 800 }, { width: 1920, height: 800 }, { width: 2560, height: 800 }, { width: 1920, height: 600 }, { width: 1280, height: 400 }, { width: 1100, height: 1400 }, { width: 3000, height: 700 }]) {
    test(`the sun's glow never reaches a cloud underside (${size.width} x ${size.height})`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto('/', { waitUntil: 'networkidle' });
      await expect(page.locator('html')).toHaveAttribute('data-scenery-ready', '');
      await scrollToProgress(page, 1);
      const gap = await page.evaluate(() => {
        const glow = document.querySelector('[data-scenery-sun="glow"]')!.getBoundingClientRect();
        const cx = glow.left + glow.width / 2;
        const cy = glow.top + glow.height / 2;
        let nearest = Infinity;
        for (const underside of document.querySelectorAll('[data-scenery-cloud-tone="underside"] > *')) {
          const cloud = underside.closest('[data-scenery-cloud]')! as HTMLElement;
          const distance = parseFloat(getComputedStyle(cloud).getPropertyValue('--scenery-drift-distance'));
          // Where the cloud sits is where it is now, less how far it has drifted; it can reach `distance` either side.
          const sits = -parseFloat(getComputedStyle(cloud).translate);
          const r = underside.getBoundingClientRect();
          const dx = Math.max(r.left + sits - distance - cx, 0, cx - (r.right + sits + distance));
          const dy = Math.max(r.top - cy, 0, cy - r.bottom);
          nearest = Math.min(nearest, Math.hypot(dx, dy) - glow.width / 2);
        }
        return nearest;
      });
      expect(gap, 'px between the glow disc and the nearest underside').toBeGreaterThan(0);
    });
  }

  test('the underside warmth is horizon-glow laid over each cloud underside, and drifts with its cloud', async ({ page }) => {
    await ready(page);
    const glow = await resolveColor(page, 'var(--color-horizon-glow)');
    const items = await page.locator('[data-scenery-cloud-warmth]').evaluateAll((els) =>
      els.map((el) => ({
        fill: getComputedStyle(el).fill,
        inCloud: !!el.closest('[data-scenery-cloud]'),
        same: el.innerHTML === el.parentElement!.querySelector('[data-scenery-cloud-tone="underside"]')!.innerHTML,
      })),
    );
    expect(items).toHaveLength(6);
    for (const i of items) {
      expectColor(i.fill, glow, 'warmth');
      expect(i.inCloud && i.same).toBe(true);
    }
  });

  test('the rim is 0, 0 and 8% and the underside warmth 0, 0 and 5% at night, middle and dawn, as the verify check has them', async ({ page }) => {
    await ready(page);
    const toEnd = lightStrengths.find((s) => s.to === 'end')!;
    const rim = () => opacityOf(page, '[data-scenery-rim="far"]');
    const warm = () => opacityOf(page, '[data-scenery-cloud-warmth]');
    expect(await rim()).toBeCloseTo(0, 3);
    expect(await warm()).toBeCloseTo(0, 3);
    await scrollToProgress(page, 0.5);
    expect(await rim()).toBeCloseTo(toEnd.rim[0], 3);
    expect(await warm()).toBeCloseTo(toEnd.warmth[0], 3);
    await scrollToProgress(page, 1);
    expect(await rim()).toBeCloseTo(toEnd.rim[1], 3);
    expect(await warm()).toBeCloseTo(toEnd.warmth[1], 3);
    // The caps the spec names.
    expect([toEnd.rim[1], toEnd.warmth[1]]).toEqual([0.08, 0.05]);
  });
});

test.describe('scenery layer: hidden tab', () => {
  const hide = (page: Page, hidden: boolean) =>
    page.evaluate((h) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);

  test('a hidden tab pauses every scenery animation and showing it again resumes them', async ({ page }) => {
    await ready(page);
    const root = page.locator('[data-scenery-root]');
    await expect(root).not.toHaveAttribute('data-scenery-paused', /.*/);
    expect((await living(page)).map((a) => a.state)).toEqual(Array(livingCount).fill('running'));
    await hide(page, true);
    await expect(root).toHaveAttribute('data-scenery-paused', '');
    expect((await living(page)).map((a) => a.state)).toEqual(Array(livingCount).fill('paused'));
    await hide(page, false);
    await expect(root).not.toHaveAttribute('data-scenery-paused', /.*/);
    expect((await living(page)).map((a) => a.state)).toEqual(Array(livingCount).fill('running'));
  });

  test('a tab that is hidden when the scene appears starts paused', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }));
    await ready(page);
    await expect(page.locator('[data-scenery-root]')).toHaveAttribute('data-scenery-paused', '');
    expect((await living(page)).map((a) => a.state)).toEqual(Array(livingCount).fill('paused'));
  });
});

test.describe('scenery layer: no living details where the scene is off', () => {
  test('the animations exist only while the scene is shown: reduced motion takes them away, full motion brings them back', async ({ page }) => {
    await ready(page);
    expect(await living(page)).toHaveLength(livingCount);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).not.toHaveAttribute('data-scenery-ready', /.*/);
    expect(await sceneryAnimationNames(page)).toEqual([]);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('html')).toHaveAttribute('data-scenery-ready', '');
    expect(await living(page)).toHaveLength(livingCount);
  });

  test('a layer taken away while the tab is hidden does not stay marked paused', async ({ page }) => {
    await ready(page);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(page.locator('[data-scenery-root]')).toHaveAttribute('data-scenery-paused', '');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('[data-scenery-root]')).not.toHaveAttribute('data-scenery-paused', /.*/);
  });

  test('phone width has no scenery animation', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'networkidle' });
    expect(await sceneryAnimationNames(page)).toEqual([]);
  });

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('has no scenery animation', async ({ page }) => {
      await page.setViewportSize(wide);
      await page.goto('/', { waitUntil: 'networkidle' });
      expect(await sceneryAnimationNames(page)).toEqual([]);
    });
  });

  test.describe('JS off', () => {
    test.use({ javaScriptEnabled: false });
    test('has no scenery animation', async ({ page }) => {
      await page.setViewportSize(wide);
      await page.goto('/');
      expect(await sceneryAnimationNames(page)).toEqual([]);
    });
  });
});
