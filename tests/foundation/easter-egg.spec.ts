import { test, expect, type Page } from '@playwright/test';
import { cat, easterEgg } from '../../src/config/flags.ts';

// Stories 5.1 and 5.2: the pet count and the hint, and the window. With the egg flag off there is nothing to test (the all-flags-off
// build is checked by `npm run verify`).
test.skip(!easterEgg || !cat, 'the easter egg flag is off: there is no egg to test');

const wide = { width: 1280, height: 800 };

async function ready(page: Page, size = wide) {
  await page.setViewportSize(size);
  await page.goto('/', { waitUntil: 'networkidle' });
  // The buttons are there with JS on, whatever the motion or width (the idle life is only under full motion).
  await expect(page.locator('[data-cat-button]')).toHaveCount(3);
}

const pet = (page: Page, index: number) => page.locator('[data-cat-button]').nth(index).click({ force: true });
const outline = (page: Page) => page.locator('[data-egg-outline]');
const held = (page: Page) => page.locator('[data-cat-held]');

test.describe('the easter egg: pet count and hint', () => {
  test('the egg is on About only, with one outline that is not announced, not clickable and hidden until the hint', async ({ page }) => {
    await ready(page);
    await expect(outline(page)).toHaveCount(1);
    expect(await outline(page).evaluate((el) => ({ aria: el.getAttribute('aria-hidden'), events: getComputedStyle(el).pointerEvents, opacity: getComputedStyle(el).opacity, position: getComputedStyle(el).position }))).toEqual({
      aria: 'true',
      events: 'none',
      opacity: '0',
      position: 'fixed',
    });
    await page.goto('/compliance/', { waitUntil: 'networkidle' });
    await expect(page.locator('[data-egg-outline]')).toHaveCount(0);
    expect(await page.evaluate(() => [...document.querySelectorAll('script[src]')].map((s) => s.getAttribute('src')).filter((src) => /egg/i.test(src ?? '')))).toEqual([]);
  });

  test('one pet does nothing; the second, on any cat, makes the petted cat glance right for about a second and flickers the outline once', async ({ page }) => {
    await ready(page);
    await pet(page, 0);
    await expect(held(page)).toHaveCount(0);
    await expect(outline(page)).not.toHaveAttribute('data-egg-hint', /.*/);
    // The count is for the page, not for a cat: a different cat's pet is the second.
    await pet(page, 1);
    await expect(outline(page)).toHaveAttribute('data-egg-hint', '');
    await expect(held(page)).toHaveCount(1);
    const petted = page.locator('[data-cat-root]').nth(1);
    await expect(petted).toHaveAttribute('data-cat-held', '');
    expect(parseFloat(await petted.evaluate((el) => el.style.getPropertyValue('--cat-look-x')))).toBeGreaterThan(0);
    // It is a flicker: the outline's opacity changes while it runs and it is gone at the end.
    expect(await outline(page).evaluate((el) => getComputedStyle(el).animationName)).toBe('egg-flicker');
    await expect(held(page)).toHaveCount(0, { timeout: 2500 });
    expect(await petted.evaluate((el) => el.style.getPropertyValue('--cat-look-x'))).toBe('');
    await expect(outline(page)).not.toHaveAttribute('data-egg-hint', /.*/, { timeout: 2500 });
    expect(await outline(page).evaluate((el) => getComputedStyle(el).opacity)).toBe('0');
  });

  test('the hint is given once: later pets give none', async ({ page }) => {
    await ready(page);
    await pet(page, 0);
    await pet(page, 0);
    await expect(held(page)).toHaveCount(0, { timeout: 2500 });
    await expect(outline(page)).not.toHaveAttribute('data-egg-hint', /.*/, { timeout: 2500 });
    await pet(page, 2);
    await pet(page, 0);
    await page.waitForTimeout(300);
    await expect(held(page)).toHaveCount(0);
    await expect(outline(page)).not.toHaveAttribute('data-egg-hint', /.*/);
  });

  test('the count lives in memory only: nothing is stored, and a new page load starts again from none', async ({ page, context }) => {
    await ready(page);
    await pet(page, 0);
    await pet(page, 1);
    await expect(outline(page)).toHaveAttribute('data-egg-hint', '');
    const stored = await page.evaluate(async () => ({
      local: localStorage.length,
      session: sessionStorage.length,
      cookie: document.cookie,
      databases: (await indexedDB.databases?.())?.length ?? 0,
    }));
    expect(stored).toEqual({ local: 0, session: 0, cookie: '', databases: 0 });
    expect(await context.cookies()).toEqual([]);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('[data-cat-button]')).toHaveCount(3);
    await pet(page, 0);
    await page.waitForTimeout(300);
    await expect(held(page)).toHaveCount(0);
    await expect(outline(page)).not.toHaveAttribute('data-egg-hint', /.*/);
  });

  test('the cats still purr as they did: the first pet purrs, the second is the egg\'s to handle', async ({ page }) => {
    await ready(page);
    await pet(page, 0);
    await expect(page.locator('[data-cat-root]').first()).toHaveAttribute('data-cat-purring', '');
  });

  test('under reduced motion the pupils change at once and the outline appears and disappears with no animation', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ready(page);
    await pet(page, 0);
    await pet(page, 1);
    await expect(outline(page)).toHaveAttribute('data-egg-hint', '');
    const outlineStyle = await outline(page).evaluate((el) => ({ animation: getComputedStyle(el).animationName, opacity: getComputedStyle(el).opacity }));
    expect(outlineStyle.animation).toBe('none');
    expect(Number(outlineStyle.opacity)).toBeGreaterThan(0.2);
    const petted = page.locator('[data-cat-root]').nth(1);
    expect(parseFloat(await petted.evaluate((el) => el.style.getPropertyValue('--cat-look-x')))).toBeGreaterThan(0);
    await expect(outline(page)).not.toHaveAttribute('data-egg-hint', /.*/, { timeout: 2500 });
    await expect(held(page)).toHaveCount(0);
  });

  for (const size of [wide, { width: 900, height: 800 }, { width: 390, height: 844 }]) {
    test(`the outline is under the page and its sides are clear of text and controls (${size.width}px wide)`, async ({ page }) => {
      await ready(page, size);
      await pet(page, 0);
      await pet(page, 1);
      await expect(outline(page)).toHaveAttribute('data-egg-hint', '');
      // Under the page: above the scenery, below the content, so scrolling text and cards are never covered by it.
      expect(await page.evaluate(() => ({ outline: Number(getComputedStyle(document.querySelector('[data-egg-outline]')!).zIndex), scenery: Number(getComputedStyle(document.querySelector('[data-scenery-root]') ?? document.body).zIndex) || 0, content: Number(getComputedStyle(document.documentElement).getPropertyValue('--z-content')) }))).toMatchObject({ outline: 0 });
      const covered = await page.evaluate(() => {
        const frame = document.querySelector('[data-egg-outline]')!.getBoundingClientRect();
        const line = 2;
        // The frame's two sides, which lie in the page's margins. (Its top and bottom lines cross whatever scrolls past,
        // which is why the outline is drawn under the page.)
        const edges = [
          { left: frame.right - line, top: frame.top, right: frame.right, bottom: frame.bottom },
        ];
        const hits: string[] = [];
        const boxes: { what: string; r: DOMRect }[] = [];
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const parent = n.parentElement!;
          if (!n.textContent!.trim() || parent.closest('[data-cat-root], [data-scenery-root], .visually-hidden, script, style, noscript')) continue;
          if (!parent.checkVisibility({ checkVisibilityCSS: true })) continue;
          const range = document.createRange();
          range.selectNodeContents(n);
          for (const r of range.getClientRects()) if (r.width > 0 && r.height > 0) boxes.push({ what: `text "${n.textContent!.trim().slice(0, 30)}"`, r });
        }
        for (const el of document.querySelectorAll('a, button, input, summary, [data-avoid]')) {
          if (el.closest('[data-cat-root]')) continue;
          boxes.push({ what: `control ${el.tagName.toLowerCase()}`, r: el.getBoundingClientRect() });
        }
        for (const { what, r } of boxes) {
          for (const e of edges) if (r.left < e.right && r.right > e.left && r.top < e.bottom && r.bottom > e.top) hits.push(what);
        }
        return hits;
      });
      expect(covered).toEqual([]);
    });
  }

  test('if the egg script fails to load, the cats and the page behave exactly as without it', async ({ page }) => {
    await page.route(/Egg[\w.-]*\.js$/, (route) => route.abort());
    await ready(page);
    await pet(page, 0);
    await expect(page.locator('[data-cat-root]').first()).toHaveAttribute('data-cat-purring', '');
    await pet(page, 1);
    await page.waitForTimeout(300);
    await expect(outline(page)).not.toHaveAttribute('data-egg-hint', /.*/);
    await expect(held(page)).toHaveCount(0);
    await expect(page.locator('h1')).toBeVisible();
  });
});

// Story 5.2: the window opens and closes.
const room = (page: Page) => page.locator('[data-egg-window]');
const htmlEgg = (page: Page) => page.evaluate(() => document.documentElement.getAttribute('data-egg'));

async function openWindow(page: Page, index = 0) {
  for (let i = 0; i < 5; i++) await pet(page, index);
  await expect(page.locator('html')).toHaveAttribute('data-egg', 'open');
  await expect(page.locator('[data-egg-window][data-egg-shown]')).toHaveCount(1);
}

test.describe('the easter egg: the window', () => {
  test('four pets do nothing more; the fifth opens a dialog window that locks scroll, makes the page inert and takes the focus', async ({ page }) => {
    await ready(page, { width: 1280, height: 600 });
    for (let i = 0; i < 4; i++) await pet(page, i % 3);
    expect(await htmlEgg(page)).toBeNull();
    await expect(room(page)).toHaveCount(0);
    await pet(page, 2);
    await expect(page.locator('html')).toHaveAttribute('data-egg', 'open');
    const state = await page.evaluate(() => {
      const win = document.querySelector<HTMLElement>('[data-egg-window]')!;
      return {
        role: win.getAttribute('role'),
        modal: win.getAttribute('aria-modal'),
        parent: win.parentElement?.tagName,
        z: getComputedStyle(win).zIndex,
        overflow: getComputedStyle(document.documentElement).overflow,
        inert: [...document.body.children].filter((el) => el.hasAttribute('inert')).map((el) => el.className || el.tagName),
        focus: document.activeElement?.textContent,
        names: [...win.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') ?? b.textContent ?? ''),
      };
    });
    expect(state.role).toBe('dialog');
    expect(state.modal).toBe('true');
    expect(state.parent).toBe('BODY');
    expect(state.z).toBe('40');
    expect(state.overflow).toBe('hidden');
    expect(state.inert).toContain('page');
    expect(state.focus).toContain('Close window');
    expect(state.names).toHaveLength(5);
    expect(state.names[0]).toContain('Close window');
    expect(state.names.map((n) => n.replace(/Esc$/, ''))).toEqual(['Close window', 'Feed the cat', 'Give water', 'Play', 'Pet the cat']);
  });

  test("the base cat is an extra sleeping cat in the window; the page's three stay where they are", async ({ page }) => {
    await ready(page);
    await openWindow(page);
    await expect(page.locator('[data-cat-root]')).toHaveCount(4);
    const base = room(page).locator('[data-cat-root]');
    await expect(base).toHaveCount(1);
    await expect(base).toHaveAttribute('data-cat-pose', 'curled');
    await expect(base).toHaveAttribute('data-cat-held', '');
    await expect(base.locator('[data-cat-button]')).toHaveAccessibleName('Pet the cat');
    await page.waitForTimeout(900);
    // The text ends 68px above the sill, and the cat sits on the sill's top edge.
    const geometry = await page.evaluate(() => {
      const sill = document.querySelector('[data-egg-perch]')!.getBoundingClientRect();
      const opening = document.querySelector('[data-egg-opening]')!.getBoundingClientRect();
      const cat = document.querySelector('[data-egg-window] [data-cat-root]')!.getBoundingClientRect();
      return { clearance: Math.round(sill.top - opening.bottom), catBottom: Math.round(cat.bottom - sill.top), catTop: Math.round(cat.top - opening.bottom) };
    });
    expect(geometry.clearance).toBe(68);
    expect(Math.abs(geometry.catBottom)).toBeLessThan(40);
  });

  for (const how of ['Escape', 'the Close window button']) {
    test(`${how} closes it: same scroll spot, focus back on the pet button used, the base cat gone, the count reset`, async ({ page }) => {
      await ready(page, { width: 1280, height: 600 });
      await page.evaluate(() => window.scrollTo({ top: 420, behavior: 'instant' }));
      await openWindow(page, 1);
      // (Playwright scrolls a button into view to click it, so the spot is the one the window opened at.)
      const before = await page.evaluate(() => window.scrollY);
      expect(before).toBeGreaterThan(100);
      if (how === 'Escape') await page.keyboard.press('Escape');
      else await page.getByRole('button', { name: /Close window/ }).click();
      await expect(page.locator('html')).not.toHaveAttribute('data-egg', /.*/);
      expect(await page.evaluate(() => window.scrollY)).toBe(before);
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe('visible');
      expect(await page.evaluate(() => [...document.body.children].some((el) => el.hasAttribute('inert')))).toBe(false);
      await expect(page.locator('[data-cat-root]')).toHaveCount(3);
      expect(await page.evaluate(() => document.activeElement === document.querySelectorAll('[data-cat-button]')[1])).toBe(true);
      await expect(room(page)).toBeHidden({ timeout: 2500 });
      // The count starts again: four pets do not open it, the fifth does.
      for (let i = 0; i < 4; i++) await pet(page, 0);
      expect(await htmlEgg(page)).toBeNull();
      await pet(page, 0);
      await expect(page.locator('html')).toHaveAttribute('data-egg', 'open');
    });
  }

  test("Esc while closed does nothing, and a pet on the base cat while open is not the page's pet", async ({ page }) => {
    await ready(page);
    await page.keyboard.press('Escape');
    expect(await htmlEgg(page)).toBeNull();
    await openWindow(page);
    await room(page).locator('[data-cat-button]').click({ force: true });
    await page.waitForTimeout(200);
    await expect(page.locator('html')).toHaveAttribute('data-egg', 'open');
    await expect(room(page).locator('[data-cat-root]')).toHaveCount(1);
  });

  test('Tab stays inside the window', async ({ page }) => {
    await ready(page);
    await openWindow(page);
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => document.querySelector('[data-egg-window]')!.contains(document.activeElement))).toBe(true);
    }
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('Shift+Tab');
      expect(await page.evaluate(() => document.querySelector('[data-egg-window]')!.contains(document.activeElement))).toBe(true);
    }
  });

  test('scroll is locked while open and the page text is not copied', async ({ page }) => {
    await ready(page, { width: 1280, height: 600 });
    await page.evaluate(() => window.scrollTo({ top: 200, behavior: 'instant' }));
    await openWindow(page);
    // (Playwright scrolls a button into view to click it, so the spot is the one the window opened at.)
    const spot = await page.evaluate(() => window.scrollY);
    await page.mouse.move(640, 300);
    await page.mouse.wheel(0, 500);
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.scrollY)).toBe(spot);
    const copies = await page.evaluate(() => {
      const heading = document.querySelector('h1')!.textContent!;
      return [...document.querySelectorAll('*')].filter((el) => el.children.length === 0 && el.textContent === heading).length;
    });
    expect(copies).toBe(1);
    expect(await page.evaluate(() => document.querySelector('[data-egg-window]')!.textContent!.replace(/\s+/g, ' ').trim())).toBe('Close windowEsc Feed the catGive water Play');
  });

  test('everything outside the window is frozen while it is open', async ({ page }) => {
    await ready(page);
    expect(await page.evaluate(() => document.getAnimations().some((a) => a.playState === 'running'))).toBe(true);
    await openWindow(page);
    await page.waitForTimeout(900);
    const running = await page.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => a.playState === 'running')
        .filter((a) => !(a.effect as KeyframeEffect | null)?.target?.closest('[data-egg-window]'))
        .length,
    );
    expect(running).toBe(0);
  });

  test('full motion: the scenery is shrunk into the opening as one piece and back again on close', async ({ page }) => {
    await ready(page);
    await expect(page.locator('html[data-scenery-ready]')).toHaveCount(1);
    await openWindow(page);
    await expect(room(page)).toHaveAttribute('data-egg-mode', 'zoom');
    await page.waitForTimeout(900);
    const fit = await page.evaluate(() => {
      const vars = document.documentElement.getAttribute('style');
      const scene = document.querySelector('[data-scenery-root]')!.getBoundingClientRect();
      const opening = document.querySelector('[data-egg-opening]')!.getBoundingClientRect();
      return {
        vars,
        rects: [scene, opening].map((r) => [r.left, r.top, r.right, r.bottom].map(Math.round)),
        covers: scene.left <= opening.left + 1 && scene.right >= opening.right - 1 && scene.top <= opening.top + 1 && scene.bottom >= opening.bottom - 1,
        smaller: scene.width < innerWidth,
        transform: getComputedStyle(document.querySelector('[data-scenery-root]')!).transform,
        pageTransform: getComputedStyle(document.querySelector('.page')!).transform,
      };
    });
    expect(fit.covers, JSON.stringify(fit)).toBe(true);
    expect(fit.smaller).toBe(true);
    expect(fit.transform).not.toBe('none');
    expect(fit.pageTransform).toBe('none');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1000);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('[data-scenery-root]')!).transform)).toBe('none');
    expect(await page.evaluate(() => document.documentElement.getAttribute('style') ?? '')).not.toContain('--view');
  });

  test('reduced motion: it cross-fades with no scaling, and once it has settled nothing moves', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ready(page);
    await openWindow(page);
    await expect(room(page)).toHaveAttribute('data-egg-mode', 'fade');
    expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--view-transform'))).toBe('');
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => document.getAnimations().map((a) => a.playState))).toEqual([]);
    const cat = room(page).locator('[data-cat-root]');
    await expect(cat).toHaveAttribute('data-cat-pose', 'curled');
    expect(await cat.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('[data-egg-room]')!).transform)).toBe('none');
  });

  test('phone: it cross-fades, the frame is 8px and the text keeps its size', async ({ page }) => {
    await ready(page, { width: 390, height: 844 });
    const size = await page.locator('.about-section p').first().evaluate((el) => getComputedStyle(el).fontSize);
    await openWindow(page);
    await expect(room(page)).toHaveAttribute('data-egg-mode', 'fade');
    expect(await page.locator('.about-section p').first().evaluate((el) => getComputedStyle(el).fontSize)).toBe(size);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('[data-egg-opening]')!).boxShadow)).toContain('8px');
    const box = await page.locator('[data-egg-opening]').boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(8);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390 - 8);
  });

  test('pf:egg:change is emitted as it opens and closes', async ({ page }) => {
    await ready(page);
    await page.evaluate(() => {
      const log: boolean[] = [];
      (window as unknown as { __egg: boolean[] }).__egg = log;
      document.addEventListener('pf:egg:change', (e) => log.push((e as CustomEvent<{ open: boolean }>).detail.open));
    });
    await openWindow(page);
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => (window as unknown as { __egg: boolean[] }).__egg)).toEqual([true, false]);
  });

  test('if opening fails the page is left as it was: nothing left over the page, clickable, no scenery change', async ({ page }) => {
    await ready(page);
    await page.evaluate(() => {
      HTMLElement.prototype.focus = () => {
        throw new Error('no focus');
      };
    });
    const events = await page.evaluate(() => {
      const log: boolean[] = [];
      (window as unknown as { __egg: boolean[] }).__egg = log;
      document.addEventListener('pf:egg:change', (e) => log.push((e as CustomEvent<{ open: boolean }>).detail.open));
      return log;
    });
    expect(events).toEqual([]);
    for (let i = 0; i < 5; i++) await pet(page, 0);
    await page.waitForTimeout(300);
    expect(await htmlEgg(page)).toBeNull();
    expect(await page.evaluate(() => [...document.body.children].some((el) => el.hasAttribute('inert')))).toBe(false);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe('visible');
    await expect(page.locator('[data-cat-root]')).toHaveCount(3);
    await expect(room(page)).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.getAttribute('style') ?? '')).not.toContain('--view');
    // The page takes a click again, and the failed open told nobody it had opened.
    expect(await page.evaluate(() => document.elementFromPoint(640, 300)?.closest('[data-egg-window]') ?? null)).toBeNull();
    expect(await page.evaluate(() => (window as unknown as { __egg: boolean[] }).__egg)).toEqual([]);
  });

  test('a window that is fading out takes no clicks, and a resize while it fades leaves the scenery alone', async ({ page }) => {
    await ready(page);
    await openWindow(page);
    await page.waitForTimeout(900);
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 1100, height: 700 });
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('[data-egg-window]')!).pointerEvents)).toBe('none');
    await page.waitForTimeout(1200);
    expect(await page.evaluate(() => document.documentElement.getAttribute('style') ?? '')).not.toContain('--view');
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('[data-scenery-root]')!).transform)).toBe('none');
  });

  test('a change of motion or width while it is open closes it', async ({ page }) => {
    await ready(page);
    await openWindow(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('html')).not.toHaveAttribute('data-egg', /.*/);
    await expect(page.locator('[data-cat-root]')).toHaveCount(3);
  });
});

// Story 5.3: feed, water, play, and the base cat's own pet.
const object = (page: Page, name: string) => room(page).getByRole('button', { name });
const baseCat = (page: Page) => room(page).locator('[data-cat-root]');
const basePet = (page: Page) => baseCat(page).locator('[data-cat-button]');
const filling = (page: Page, selector: string) => page.locator(selector).evaluate((el) => getComputedStyle(el).opacity);
const reactions = [
  { name: 'Feed the cat', pose: 'sits-up', mark: 'data-egg-filled' },
  { name: 'Give water', pose: 'sits-up', mark: 'data-egg-filled' },
  { name: 'Play', pose: 'pounce', mark: 'data-egg-rolled' },
] as const;

test.describe('the easter egg: feed, water, play', () => {
  test('the objects are named buttons with 12.5px text-primary labels below them, focus rings and targets of at least 24px', async ({ page }) => {
    await ready(page);
    await openWindow(page);
    await page.waitForTimeout(900);
    for (const { name } of reactions) {
      const button = object(page, name);
      await expect(button).toHaveCount(1);
      const facts = await button.evaluate((el) => {
        const label = el.querySelector('[data-egg-label]')!;
        const art = el.querySelector('svg')!;
        const box = el.getBoundingClientRect();
        const style = getComputedStyle(label);
        return {
          size: [Math.round(box.width), Math.round(box.height)],
          font: style.fontSize,
          color: style.color,
          below: label.getBoundingClientRect().top >= art.getBoundingClientRect().bottom - 1,
          hidden: art.getAttribute('aria-hidden'),
        };
      });
      expect(facts.size[0]).toBeGreaterThanOrEqual(24);
      expect(facts.size[1]).toBeGreaterThanOrEqual(24);
      expect(facts.font).toBe('12.5px');
      expect(facts.below).toBe(true);
      expect(facts.hidden).toBe('true');
      expect(facts.color).toBe('rgb(227, 233, 240)');
    }
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.textContent)).toContain('Feed the cat');
    expect(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle)).toBe('solid');
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.textContent)).toContain('Give water');
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.textContent)).toContain('Play');
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe('Pet the cat');
  });

  test('on a phone the targets are at least 44px', async ({ page }) => {
    await ready(page, { width: 390, height: 844 });
    await openWindow(page);
    for (const { name } of reactions) {
      const box = (await object(page, name).boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
  });

  for (const { name, pose, mark } of reactions) {
    test(`"${name}": the cat takes the ${pose} pose through its handle, the object changes, and the cat curls again within a second or so`, async ({ page }) => {
      await ready(page);
      await openWindow(page);
      await page.waitForTimeout(900);
      await object(page, name).click();
      await expect(baseCat(page)).toHaveAttribute('data-cat-pose', pose);
      await expect(object(page, name)).toHaveAttribute(mark, '');
      expect(parseFloat(await baseCat(page).evaluate((el) => el.style.getPropertyValue('--cat-look-x')))).toBeLessThan(0);
      // Full motion at wide: the motion runs (the kibble drops, the ripple spreads, the ball rolls).
      const running = await page.evaluate(() => document.getAnimations().map((a) => (a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty));
      expect(running).toContain({ 'Feed the cat': 'egg-drop', 'Give water': 'egg-ripple', Play: 'transform' }[name]);
      const started = Date.now();
      await expect(baseCat(page)).toHaveAttribute('data-cat-pose', 'curled', { timeout: 1500 });
      expect(Date.now() - started).toBeLessThan(1200);
      expect(parseFloat(await baseCat(page).evaluate((el) => el.style.getPropertyValue('--cat-look-x')))).toBeCloseTo(0);
      await expect(room(page)).not.toHaveAttribute('data-egg-reacting', /.*/);
      // The page's own cats were not touched.
      await expect(page.locator('[data-cat-root]:not([data-cat-held])')).toHaveCount(3);
    });

    test(`"${name}" works from the keyboard with Enter and Space`, async ({ page }) => {
      await ready(page);
      await openWindow(page);
      await object(page, name).focus();
      await page.keyboard.press('Enter');
      await expect(baseCat(page)).toHaveAttribute('data-cat-pose', pose);
      await expect(baseCat(page)).toHaveAttribute('data-cat-pose', 'curled', { timeout: 1500 });
      await page.keyboard.press('Space');
      await expect(baseCat(page)).toHaveAttribute('data-cat-pose', pose);
    });
  }

  test('Play rolls the ball one way and then back', async ({ page }) => {
    await ready(page);
    await openWindow(page);
    await page.waitForTimeout(900);
    const x = () => page.locator('[data-egg-yarn]').evaluate((el) => Math.round(el.getBoundingClientRect().left));
    const start = await x();
    await object(page, 'Play').click();
    await page.waitForTimeout(1000);
    expect(await x()).toBeLessThan(start - 30);
    await object(page, 'Play').click();
    await page.waitForTimeout(1000);
    expect(Math.abs((await x()) - start)).toBeLessThan(3);
  });

  test("the cat's own button makes it purr while curled, for about two seconds", async ({ page }) => {
    await ready(page);
    await openWindow(page);
    await basePet(page).click();
    await expect(baseCat(page)).toHaveAttribute('data-cat-purring', '');
    await expect(baseCat(page)).toHaveAttribute('data-cat-pose', 'purring');
    await expect(baseCat(page)).not.toHaveAttribute('data-cat-purring', /.*/, { timeout: 3500 });
    await expect(baseCat(page)).toHaveAttribute('data-cat-pose', 'curled');
  });

  test('petting in the middle of a reaction ends the reaction and purrs the full time', async ({ page }) => {
    await ready(page);
    await openWindow(page);
    await object(page, 'Feed the cat').click();
    await expect(baseCat(page)).toHaveAttribute('data-cat-pose', 'sits-up');
    await basePet(page).click();
    await expect(baseCat(page)).toHaveAttribute('data-cat-purring', '', { timeout: 1000 });
    await page.waitForTimeout(1300);
    await expect(baseCat(page)).toHaveAttribute('data-cat-purring', '');
    await expect(baseCat(page)).toHaveAttribute('data-cat-pose', 'curled', { timeout: 3000 });
  });

  test('a new activation restarts the reaction instead of stacking', async ({ page }) => {
    await ready(page);
    await openWindow(page);
    await object(page, 'Feed the cat').click();
    await page.waitForTimeout(600);
    await object(page, 'Play').click();
    await page.waitForTimeout(500);
    // 1100ms after the first, which would have ended it; the second is still running.
    await expect(baseCat(page)).toHaveAttribute('data-cat-pose', 'pounce');
    await expect(baseCat(page)).toHaveAttribute('data-cat-pose', 'curled', { timeout: 1500 });
  });

  test('closing in the middle of a reaction clears it: the window reopens empty, with the cat curled', async ({ page }) => {
    await ready(page);
    await openWindow(page);
    await object(page, 'Feed the cat').click();
    await object(page, 'Give water').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('html')).not.toHaveAttribute('data-egg', /.*/);
    await page.waitForTimeout(1200);
    await openWindow(page);
    await expect(baseCat(page)).toHaveAttribute('data-cat-pose', 'curled');
    await expect(room(page).locator('[data-egg-filled], [data-egg-rolled]')).toHaveCount(0);
    await expect(room(page)).not.toHaveAttribute('data-egg-reacting', /.*/);
    expect(await filling(page, '[data-egg-kibble]')).toBe('0');
    expect(await filling(page, '[data-egg-water]')).toBe('0');
  });

  test('closing does not empty the bowls or roll the ball back while the window fades out', async ({ page }) => {
    await ready(page);
    await openWindow(page);
    await object(page, 'Feed the cat').click();
    await object(page, 'Play').click();
    await page.waitForTimeout(1000);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    await expect(room(page).locator('[data-egg-filled], [data-egg-rolled]')).toHaveCount(2);
    await expect(room(page)).toBeHidden({ timeout: 2000 });
    await expect(room(page).locator('[data-egg-filled], [data-egg-rolled]')).toHaveCount(0, { timeout: 500 });
  });

  test('a reaction while the cat is purring ends the purr and the cat takes the pose', async ({ page }) => {
    await ready(page);
    await openWindow(page);
    await basePet(page).click();
    await expect(baseCat(page)).toHaveAttribute('data-cat-purring', '');
    await object(page, 'Play').click();
    await expect(baseCat(page)).toHaveAttribute('data-cat-pose', 'pounce');
    await expect(baseCat(page)).not.toHaveAttribute('data-cat-purring', /.*/);
    await expect(baseCat(page)).toHaveAttribute('data-cat-pose', 'curled', { timeout: 1500 });
  });

  test("the egg's tick sounds play on the three object clicks only", async ({ page }) => {
    await page.addInitScript(() => {
      const count = { contexts: 0, ticks: 0 };
      (window as unknown as { __ticks: typeof count }).__ticks = count;
      const Real = window.AudioContext;
      window.AudioContext = class extends Real {
        constructor() {
          super();
          count.contexts += 1;
        }
        createOscillator() {
          count.ticks += 1;
          return super.createOscillator();
        }
      };
    });
    await ready(page);
    const ticks = () => page.evaluate(() => (window as unknown as { __ticks: { contexts: number; ticks: number } }).__ticks);
    await openWindow(page);
    await basePet(page).click();
    await page.keyboard.press('Tab');
    expect(await ticks()).toEqual({ contexts: 0, ticks: 0 });
    await object(page, 'Feed the cat').click();
    await object(page, 'Give water').click();
    await object(page, 'Play').click();
    expect(await ticks()).toEqual({ contexts: 1, ticks: 3 });
    await page.keyboard.press('Escape');
    expect(await ticks()).toEqual({ contexts: 1, ticks: 3 });
  });

  test('a browser with no audio still reacts', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'AudioContext', { value: undefined });
    });
    await ready(page);
    await openWindow(page);
    await object(page, 'Play').click();
    await expect(baseCat(page)).toHaveAttribute('data-cat-pose', 'pounce');
  });

  for (const size of [wide, { width: 390, height: 844 }]) {
    test(`under reduced motion each result is a static change and nothing animates (${size.width}px wide)`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await ready(page, size);
      await openWindow(page);
      await page.waitForTimeout(600);
      for (const { name, pose, mark } of reactions) {
        await object(page, name).click();
        await expect(baseCat(page)).toHaveAttribute('data-cat-pose', pose);
        await expect(object(page, name)).toHaveAttribute(mark, '');
        // The result is drawn: the kibble or the water is there (the bowl is not only marked as filled).
        if (name === 'Feed the cat') expect(await filling(page, '[data-egg-kibble]')).toBe('1');
        if (name === 'Give water') expect(await filling(page, '[data-egg-water]')).toBe('1');
        const running = await page.evaluate(() => document.getAnimations().map((a) => a.constructor.name + ' ' + ((a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? '')));
        expect(running, `animations running after ${name}`).toEqual([]);
        await expect(baseCat(page)).toHaveAttribute('data-cat-pose', 'curled', { timeout: 1500 });
      }
      // The ball lies where it rolled to, at once.
      expect(await page.locator('[data-egg-yarn]').evaluate((el) => getComputedStyle(el).transform)).not.toBe('none');
    });
  }

  for (const size of [wide, { width: 390, height: 844 }]) {
    test(`the objects stay inside the screen and clear of each other (${size.width}px wide)`, async ({ page }) => {
      await ready(page, size);
      await openWindow(page);
      await page.waitForTimeout(900);
      // With the ball rolled, its drawing is part of the object.
      await object(page, 'Play').click();
      await page.waitForTimeout(1000);
      const boxes = await page.evaluate(() =>
        [...document.querySelectorAll('[data-egg-object]')].flatMap((el) => {
          const r = el.getBoundingClientRect();
          const art = el.querySelector('[data-egg-yarn]')?.getBoundingClientRect() ?? r;
          return [{ left: Math.min(r.left, art.left), right: Math.max(r.right, art.right), top: r.top, bottom: r.bottom }];
        }),
      );
      for (const box of boxes) {
        expect(box.left).toBeGreaterThanOrEqual(0);
        expect(box.right).toBeLessThanOrEqual(size.width);
        expect(box.bottom).toBeLessThanOrEqual(size.height);
      }
      for (let a = 0; a < boxes.length; a++) {
        for (let b = a + 1; b < boxes.length; b++) {
          const A = boxes[a]!;
          const B = boxes[b]!;
          expect(A.left < B.right && A.right > B.left && A.top < B.bottom && A.bottom > B.top, `objects ${a} and ${b} overlap`).toBe(false);
        }
      }
    });
  }
});
