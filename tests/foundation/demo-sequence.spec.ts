import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import { demoBeatIds, validateDemoBeats } from '../../src/config/demo-beats.ts';
import { demoBeatSchema } from '../../src/config/demo-beats-schema.ts';

type Beat = { id: string; label: string; caption: string; alt: string };

const seed: Beat[] = JSON.parse(readFileSync(join(process.cwd(), 'src', 'content', 'demo-beats.json'), 'utf8'));
const valid = seed[0]!;

// The dotted paths of every issue (empty when valid); an unknown key is `(unknown key: name)`.
function issues(entry: unknown): string[] {
  const result = demoBeatSchema.safeParse(entry);
  if (result.success) return [];
  return result.error.issues.flatMap((i) =>
    i.code === 'unrecognized_keys' ? i.keys.map((k) => `(unknown key: ${k})`) : [i.path.join('.') || '(entry)'],
  );
}

test.describe('demo beat schema', () => {
  test('every seed entry parses', () => {
    for (const entry of seed) expect(issues(entry), entry.id).toEqual([]);
  });

  test('a caption must be one first-person sentence with no exclamation mark', () => {
    const bad = [
      'I set the value. Then I save it.',
      'The tool refuses to mark it compliant.',
      'I set the value',
      'I set the value!',
      'Why? I set the value.',
      'I set the value.\nThen I save it.',
    ];
    // A caption can break several rules at once; each is reported under the same path.
    for (const caption of bad) expect([...new Set(issues({ ...valid, caption }))], caption).toEqual(['caption']);
    expect(issues({ ...valid, caption: 'I set the value! Done.' }).length).toBeGreaterThan(0);
  });

  test('a caption may carry control ids and counts that contain a full stop or brackets', () => {
    for (const caption of ['I open AC-2(3) and read it.', 'I see 2.5 hours in the text.']) {
      expect(issues({ ...valid, caption }), caption).toEqual([]);
    }
  });

  test('a label is one line of 24 characters or fewer', () => {
    expect(issues({ ...valid, label: 'A label that is far too long' })).toEqual(['label']);
    expect(issues({ ...valid, label: 'Two\nlines' })).toEqual(['label']);
    expect(issues({ ...valid, label: ' ' })).toEqual(['label']);
  });

  test('an unknown id, a missing alt and an extra key are rejected', () => {
    expect(issues({ ...valid, id: 'not-a-beat' })).toEqual(['id']);
    expect(issues({ id: valid.id, label: valid.label, caption: valid.caption })).toEqual(['alt']);
    expect(issues({ ...valid, extra: 'x' })).toEqual(['(unknown key: extra)']);
  });
});

test.describe('validateDemoBeats', () => {
  test('accepts the seed', () => {
    expect(validateDemoBeats(seed)).toEqual([]);
  });

  test('rejects a missing beat', () => {
    expect(validateDemoBeats(seed.slice(0, 6)).join('\n')).toContain('expected 8 beats, found 6');
  });

  test('rejects a duplicate and swapped beats', () => {
    const duplicate = [seed[0]!, ...seed.slice(0, 6)];
    expect(validateDemoBeats(duplicate).join('\n')).toContain('beat 2 must be "odp-decided"');
    const swapped = [...seed];
    [swapped[0], swapped[1]] = [swapped[1]!, swapped[0]!];
    expect(validateDemoBeats(swapped).join('\n')).toContain('beat 1 must be "overview"');
  });

  test('rejects a hard-block label that is not "Hard block"', () => {
    const renamed = seed.map((b) => (b.id === 'hard-block' ? { ...b, label: 'Refused' } : b));
    expect(validateDemoBeats(renamed).join('\n')).toContain('must be "Hard block"');
  });
});

const colorOf = (page: Page, css: string) =>
  page.evaluate((c) => {
    const el = document.createElement('div');
    el.style.color = c;
    document.body.append(el);
    const v = getComputedStyle(el).color;
    el.remove();
    return v;
  }, css);

// The static sequence is the baseline; reduced motion keeps the stepping stage (Stories 2.3 and 7.1) from replacing it.
test.describe('static demo sequence', () => {
  test.use({ reducedMotion: 'reduce' });

  test('sits between the buttons and the AI note, 24px below the buttons, as a data-avoid frame', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/compliance/');
    const frame = page.locator('#nist-browser [data-demo-root]');
    await expect(frame).toHaveCount(1);
    await expect(frame).toHaveAttribute('data-avoid', '');
    const geometry = await page.evaluate(() => {
      const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      const buttons = box('#nist-browser .project__buttons');
      const demo = box('#nist-browser [data-demo-root]');
      const note = box('#nist-browser details');
      return { gapAbove: demo.top - buttons.bottom, gapBelow: note.top - demo.bottom };
    });
    expect(geometry.gapAbove).toBeCloseTo(24, 0);
    expect(geometry.gapBelow).toBeCloseTo(24, 0);
    await expect(page.locator('[data-demo-root]')).toHaveCount(1);
  });

  test('frame styling: sunken, 1px border, radius xl; bar text and a weight-500 skip link', async ({ page }) => {
    await page.goto('/compliance/');
    const frame = page.locator('[data-demo-root]');
    const s = await frame.evaluate((el) => {
      const c = getComputedStyle(el);
      const skip = getComputedStyle(el.querySelector('.demo__skip')!);
      return { bg: c.backgroundColor, border: c.borderTopWidth, radius: c.borderTopLeftRadius, skipWeight: skip.fontWeight };
    });
    const resolved = await page.evaluate(() => {
      const probe = (prop: 'backgroundColor' | 'borderRadius', css: string) => {
        const el = document.createElement('div');
        el.style[prop] = css;
        document.body.append(el);
        const c = getComputedStyle(el);
        const v = prop === 'borderRadius' ? c.borderTopLeftRadius : c.backgroundColor;
        el.remove();
        return v;
      };
      return { bg: probe('backgroundColor', 'var(--color-surface-sunken)'), radius: probe('borderRadius', 'var(--radius-xl)') };
    });
    expect(s).toMatchObject({ bg: resolved.bg, border: '1px', radius: resolved.radius, skipWeight: '500' });
    await expect(frame.locator('.demo__title')).toHaveText('Demo of the live tool · 8 steps');
    await expect(frame.locator('.demo__skip')).toHaveText('Skip demo');
  });

  test('eight steps in beat order, each with a label, a lazy image with alt text and its caption', async ({ page }) => {
    await page.goto('/compliance/');
    const steps = page.locator('[data-demo-root] ol > li');
    await expect(steps).toHaveCount(8);
    for (const [i, id] of demoBeatIds.entries()) {
      const beat = seed.find((b) => b.id === id)!;
      const step = steps.nth(i);
      await expect(step).toHaveAttribute('data-demo-beat', id);
      await expect(step.locator('[data-demo-step-label]')).toHaveText(`● ${i + 1} · ${beat.label}`, { useInnerText: true });
      await expect(step.locator('[data-demo-caption]')).toHaveText(beat.caption);
      const img = step.locator('img');
      // Astro keeps the frame's own file name inside the hashed asset path, so this ties each step to its frame.
      await expect(img).toHaveAttribute('src', new RegExp(`/${String(i + 1).padStart(2, '0')}-${id}\\.`));
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBeGreaterThan(0);
      await expect(img).toHaveAttribute('loading', 'lazy');
      await expect(img).toHaveAttribute('alt', beat.alt);
      await expect(img).toHaveAttribute('width', /^\d+$/);
      await expect(img).toHaveAttribute('height', /^\d+$/);
    }
  });

  test('list metrics: padding, dividers, caption width and spacing', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/compliance/');
    const m = await page.evaluate(() => {
      const ol = getComputedStyle(document.querySelector('[data-demo-root] ol')!);
      const second = getComputedStyle(document.querySelectorAll('[data-demo-root] li')[1]!);
      const caption = document.querySelector('[data-demo-caption]') as HTMLElement;
      const c = getComputedStyle(caption);
      return { padding: ol.padding, divider: second.borderTopWidth, maxWidth: c.maxWidth, marginTop: c.marginTop, fontSize: c.fontSize };
    });
    expect(m).toMatchObject({ padding: '6px 12px 14px', divider: '1px', marginTop: '12px', fontSize: '14.5px' });
    expect(parseFloat(m.maxWidth)).toBeCloseTo(38 * 14.5, 0);
  });

  test('only the hard-block label is coral', async ({ page }) => {
    await page.goto('/compliance/');
    const blocked = await colorOf(page, 'var(--color-status-blocked)');
    const colors = await page.locator('[data-demo-step-label]').evaluateAll((els) => els.map((el) => getComputedStyle(el).color));
    expect(colors.map((c) => c === blocked)).toEqual(demoBeatIds.map((id) => id === 'hard-block'));
    const elsewhere = await page.evaluate((coral) => {
      return [...document.querySelectorAll('body *')].filter(
        (el) => !el.closest('[data-demo-step-label]') && getComputedStyle(el).color === coral,
      ).length;
    }, blocked);
    expect(elsewhere).toBe(0);
  });

  test('Skip demo lands focus and scroll on the AI note summary and leaves it closed', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/compliance/');
    const skip = page.locator('[data-demo-root] a.demo__skip');
    await expect(skip).toHaveAttribute('href', '#nist-browser-ai-note');
    await skip.click();
    const summary = page.locator('#nist-browser-ai-note');
    await expect(summary).toBeFocused();
    await expect(summary).toBeInViewport();
    expect(await page.locator('#nist-browser details').evaluate((el: HTMLDetailsElement) => el.open)).toBe(false);
  });

  test('keyboard order in the card: buttons, Skip demo, AI note', async ({ page }) => {
    await page.goto('/compliance/');
    await page.locator('#nist-browser a.btn--ghost').focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('.demo__skip')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('#nist-browser-ai-note')).toBeFocused();
  });

  test('phone: all steps present, no horizontal scroll, images inside the frame', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/compliance/');
    await expect(page.locator('[data-demo-root] ol > li')).toHaveCount(8);
    const fit = await page.evaluate(() => {
      const frame = document.querySelector('[data-demo-root]')!.getBoundingClientRect();
      const images = [...document.querySelectorAll('[data-demo-root] img')].map((i) => i.getBoundingClientRect());
      return {
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
        inside: images.every((b) => b.left >= frame.left && b.right <= frame.right),
      };
    });
    expect(fit.scroll).toBeLessThanOrEqual(fit.client);
    expect(fit.inside).toBe(true);
  });

  test('no other project carries a demo', async ({ page }) => {
    await page.goto('/compliance/');
    await expect(page.locator('#gap-analysis [data-demo-root], #azure [data-demo-root]')).toHaveCount(0);
  });
});

test.describe('static demo sequence, JS off', () => {
  test.use({ javaScriptEnabled: false });

  test('all eight steps and captions are in the page, and Skip demo still jumps', async ({ page }) => {
    await page.goto('/compliance/');
    await expect(page.locator('[data-demo-root] ol > li')).toHaveCount(8);
    for (const beat of seed) await expect(page.locator(`[data-demo-beat="${beat.id}"] [data-demo-caption]`)).toHaveText(beat.caption);
    await page.locator('a.demo__skip').click();
    await expect(page.locator('#nist-browser-ai-note')).toBeInViewport();
    expect(await page.locator('#nist-browser details').evaluate((el: HTMLDetailsElement) => el.open)).toBe(false);
  });
});

test.describe('static demo sequence, reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('all eight steps and captions are present', async ({ page }) => {
    await page.goto('/compliance/');
    await expect(page.locator('[data-demo-root] ol > li')).toHaveCount(8);
    await expect(page.locator('[data-demo-caption]')).toHaveCount(8);
  });
});
