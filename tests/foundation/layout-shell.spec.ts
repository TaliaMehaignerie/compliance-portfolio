import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test, expect } from '@playwright/test';
import { phone, catPin } from '../../src/config/breakpoints.ts';

const root = process.cwd();
const motionEvent = 'pf:motion:change';

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) sourceFiles(full, out);
    else if (/\.(css|astro|ts)$/.test(name)) out.push(full);
  }
  return out;
}

const tokensFile = join(root, 'src', 'styles', 'tokens.css');
const nonTokenSources = sourceFiles(join(root, 'src')).filter((f) => f !== tokensFile);

test.describe('static source and output', () => {
  test('no raw color or z-index outside tokens.css', () => {
    for (const file of nonTokenSources) {
      const text = readFileSync(file, 'utf8');
      const where = relative(root, file);
      expect(text, `${where}: raw hex`).not.toMatch(/(?<![\w&/])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/i);
      expect(text, `${where}: rgb/hsl`).not.toMatch(/\b(?:rgba?|hsla?)\(/i);
      expect(text, `${where}: raw z-index`).not.toMatch(/z-index\s*:(?!\s*var\()/i);
    }
  });

  test('every @media pixel value is a breakpoint', () => {
    for (const file of nonTokenSources) {
      const text = readFileSync(file, 'utf8');
      for (const [, query] of text.matchAll(/@media([^{]*)\{/g)) {
        for (const [, px] of query.matchAll(/(\d+(?:\.\d+)?)px/g)) {
          expect([phone, catPin], `${relative(root, file)}: @media ${px}px`).toContain(Number(px));
        }
      }
    }
  });

  test('the motion gate is the only inline script and the only matchMedia caller', () => {
    const layout = join(root, 'src', 'layouts', 'BaseLayout.astro');
    for (const file of nonTokenSources) {
      const text = readFileSync(file, 'utf8');
      if (file === layout) continue;
      expect(text, relative(root, file)).not.toMatch(/is:inline|matchMedia/);
    }
    const html = readFileSync(join(root, 'dist', 'index.html'), 'utf8');
    const inlineScripts = html.match(/<script(?![^>]*\ssrc=)[^>]*>/g) ?? [];
    expect(inlineScripts).toHaveLength(1);
  });

  test('head metadata is emitted with absolute URLs and fonts are self-hosted', () => {
    const html = readFileSync(join(root, 'dist', 'index.html'), 'utf8');
    expect(html).toMatch(/<title>[^<]+<\/title>/);
    expect(html).toMatch(/<meta name="description" content="[^"]+"/);
    expect(html).toMatch(/<meta property="og:url" content="https?:\/\//);
    expect(html).toMatch(/<meta property="og:image" content="https?:\/\/[^"]+\/og\.png"/);
    expect(html).toMatch(/<link rel="icon" href="[^"]*favicon\.svg"/);
    expect(readdirSync(join(root, 'dist', '_astro', 'fonts')).length).toBeGreaterThanOrEqual(5);
  });
});

test.describe('motion gate and layout', () => {
  test('desktop sets all three attributes before first paint', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-motion', 'full');
    await expect(html).toHaveAttribute('data-width', 'wide');
    await expect(html).toHaveAttribute('data-pointer', 'fine');
    // The gate sits in <head>, so it runs before the body can paint.
    expect(await page.locator('head > script:not([src])').count()).toBe(1);
    // Synchronous: async, defer and module scripts all run after first paint.
    const gate = page.locator('head > script:not([src])');
    for (const attr of ['async', 'defer', 'type']) {
      await expect(gate).not.toHaveAttribute(attr, /.*/);
    }
  });

  test('reduced motion flips at runtime and fires one event', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    await page.evaluate((name) => {
      (window as unknown as { seen: unknown[] }).seen = [];
      document.addEventListener(name, (e) => (window as unknown as { seen: unknown[] }).seen.push((e as CustomEvent).detail));
    }, motionEvent);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced');
    const seen = await page.evaluate(() => (window as unknown as { seen: unknown[] }).seen);
    expect(seen).toEqual([{ motion: 'reduced', width: 'wide', pointer: 'fine' }]);
  });

  test('width bands follow the breakpoints', async ({ page }) => {
    await page.goto('/');
    const cases: [number, string][] = [
      [390, 'phone'],
      [phone, 'phone'],
      [phone + 1, 'narrow'],
      [catPin - 1, 'narrow'],
      [catPin, 'wide'],
    ];
    for (const [width, expected] of cases) {
      await page.setViewportSize({ width, height: 800 });
      await expect(page.locator('html'), `${width}px`).toHaveAttribute('data-width', expected);
    }
  });

  test('phone: no horizontal scroll and 16px side margins', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/');
    const fit = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
      left: document.querySelector('.page')!.getBoundingClientRect().left,
      pad: getComputedStyle(document.querySelector('.page')!).paddingLeft,
    }));
    expect(fit.scroll).toBeLessThanOrEqual(fit.client);
    expect(fit.left).toBe(0);
    expect(fit.pad).toBe('16px');
  });

  test('desktop: a centered 900px border-box column with 56px padding', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    const column = await page.evaluate(() => {
      const el = document.querySelector('.page')!;
      return { width: el.getBoundingClientRect().width, pad: getComputedStyle(el).paddingLeft };
    });
    expect(column).toEqual({ width: 900, pad: '56px' });
  });

  test('keyboard focus shows a 2px focus-ring outline', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const ring = await page.evaluate(() => {
      const el = document.activeElement!;
      const style = getComputedStyle(el);
      return { tag: el.tagName, width: style.outlineWidth, style: style.outlineStyle };
    });
    expect(ring).toEqual({ tag: 'A', width: '2px', style: 'solid' });
  });

  test('every request is same-origin and fonts load from _astro', async ({ page, baseURL }) => {
    const urls: string[] = [];
    page.on('request', (r) => urls.push(r.url()));
    await page.goto('/', { waitUntil: 'networkidle' });
    const foreign = urls.filter((u) => !u.startsWith(baseURL!) && !u.startsWith('data:'));
    expect(foreign).toEqual([]);
    expect(urls.some((u) => u.includes('/_astro/fonts/'))).toBe(true);
    // The body really uses the self-hosted family, not just a preload of it.
    const family = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    expect(family).toMatch(/^"?Source Sans 3/);
  });
});

test.describe('touch phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('loads as a coarse-pointer phone', async ({ page }) => {
    await page.goto('/');
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-width', 'phone');
    await expect(html).toHaveAttribute('data-pointer', 'coarse');
  });
});

test.describe('JS off', () => {
  test.use({ javaScriptEnabled: false });

  test('no gate attributes; the dawn gradient is the page background', async ({ page }) => {
    await page.goto('/');
    const html = page.locator('html');
    for (const attr of ['data-motion', 'data-width', 'data-pointer']) {
      await expect(html).not.toHaveAttribute(attr, /.*/);
    }
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundImage);
    expect(bg).toContain('linear-gradient');
  });
});
