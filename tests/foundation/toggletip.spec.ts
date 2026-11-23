import { test, expect, type Page } from '@playwright/test';
import { glossaryEntries } from './shown-text.ts';

const entry = (id: string) => glossaryEntries.find((e) => e.id === id)!;
const odp = entry('odp');
const open = (page: Page) => page.locator('.term__pop:popover-open');
const odpButton = (page: Page) => page.getByRole('button', { name: 'organization-defined parameter' });
const isoButton = (page: Page) => page.getByRole('button', { name: 'ISO 27001' });
const focusedIsOdp = (page: Page) =>
  page.evaluate(
    () =>
      document.activeElement?.matches('#nist-browser .term__btn') === true &&
      document.activeElement.textContent === 'organization-defined parameter',
  );

// Tab from the top of the page until the given button has focus.
async function tabTo(page: Page, name: string) {
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab');
    const text = await page.evaluate(() => (document.activeElement?.matches('.term__btn') ? document.activeElement.textContent : null));
    if (text === name) return;
  }
  throw new Error(`Tab never reached "${name}"`);
}

test.describe('toggletips: markup', () => {
  test('only marked jargon is a toggletip, one per term per section, and no marker text leaks', async ({ page }) => {
    await page.goto('/compliance/');
    const buttons = page.locator('.term__btn');
    await expect(buttons).toHaveText(['ISO 27001', 'OSCAL', 'organization-defined parameter', 'Deny mode']);
    // Plain words are not wrapped: the buttons are exactly the marked terms, each with a popover.
    expect(await page.locator('.term__pop[popover="auto"]').count()).toBe(4);
    const ids = await page.locator('.term__pop').evaluateAll((els) => els.map((el) => el.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const button of await buttons.all()) {
      const target = await button.getAttribute('popovertarget');
      expect(await page.locator(`#${target}`).count()).toBe(1);
    }
    expect(await page.locator('main').innerText()).not.toMatch(/\[\[|\]\]/);
  });

  test('a popover starts with the term, an em dash and the definition', async ({ page }) => {
    await page.goto('/compliance/');
    await odpButton(page).click();
    await expect(open(page)).toHaveText(`${odp.term} — ${odp.definition}`, { useInnerText: true });
    await expect(open(page).locator('.term__name')).toHaveText(odp.term);
  });

  test('the open definition is in the accessibility tree and the closed one is not', async ({ page }) => {
    await page.goto('/compliance/');
    const section = page.locator('#nist-browser');
    const probe = odp.definition.slice(0, 30);
    expect(await section.ariaSnapshot()).not.toContain(probe);
    await odpButton(page).click();
    expect(await section.ariaSnapshot()).toContain(probe);
  });
});

test.describe('toggletips: style (UX-DR15)', () => {
  test('term and popover use the tokens', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/compliance/');
    const probe = (css: string, prop: 'color' | 'backgroundColor') =>
      page.evaluate(
        ([c, p]) => {
          const el = document.createElement('div');
          el.style[p as 'color'] = c;
          document.body.append(el);
          const v = getComputedStyle(el)[p as 'color'];
          el.remove();
          return v;
        },
        [css, prop] as const,
      );
    const button = odpButton(page);
    const closed = await button.evaluate((el) => {
      const s = getComputedStyle(el);
      return {
        deco: s.textDecorationLine,
        style: s.textDecorationStyle,
        thickness: s.textDecorationThickness,
        color: s.textDecorationColor,
        text: s.color,
        parent: getComputedStyle(el.parentElement!.parentElement!).color,
      };
    });
    expect(closed.deco).toBe('underline');
    expect(closed.style).toBe('dotted');
    expect(closed.thickness).toBe('1.5px');
    expect(closed.color).toBe(await probe('var(--color-text-muted)', 'color'));
    expect(closed.text).toBe(closed.parent);

    await button.click();
    await expect(open(page)).toHaveCount(1);
    const opened = await button.evaluate((el) => ({ color: getComputedStyle(el).color, line: getComputedStyle(el).textDecorationColor }));
    expect(opened.color).toBe(await probe('var(--color-accent-hover)', 'color'));
    expect(opened.line).toBe(await probe('var(--color-accent)', 'color'));

    const pop = await open(page).evaluate((el) => {
      const s = getComputedStyle(el);
      const probeShadow = document.createElement('div');
      probeShadow.style.boxShadow = 'var(--shadow-popover)';
      document.body.append(probeShadow);
      const expectedShadow = getComputedStyle(probeShadow).boxShadow;
      probeShadow.remove();
      const name = getComputedStyle(el.querySelector('.term__name')!);
      return {
        bg: s.backgroundColor,
        border: `${s.borderTopWidth} ${s.borderTopColor}`,
        radius: s.borderTopLeftRadius,
        maxWidth: parseFloat(s.maxWidth) / parseFloat(s.fontSize),
        width: el.getBoundingClientRect().width,
        fontSize: s.fontSize,
        shadow: s.boxShadow,
        expectedShadow,
        z: s.zIndex,
        name: name.color,
        nameWeight: name.fontWeight,
      };
    });
    expect(pop.bg).toBe(await probe('var(--color-surface-sunken)', 'backgroundColor'));
    expect(pop.border).toBe(`1px ${await probe('var(--color-border)', 'color')}`);
    expect(pop.radius).toBe('8px');
    expect(pop.maxWidth).toBeCloseTo(30, 1);
    expect(pop.width).toBeLessThanOrEqual(30 * 14.5 + 1);
    expect(pop.fontSize).toBe('14.5px');
    expect(pop.shadow).toBe(pop.expectedShadow);
    expect(pop.z).toBe('30');
    expect(pop.name).toBe(await probe('var(--color-accent)', 'color'));
    expect(pop.nameWeight).toBe('600');
  });

  test('opening floats over the page and moves nothing', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/compliance/');
    const tops = () =>
      // The demo is left out: its stage holds paragraphs of its own.
      page.evaluate(() =>
        [...document.querySelectorAll('#nist-browser p, #nist-browser details, #azure h2')]
          .filter((el) => !el.closest('[data-demo-root]'))
          .map((el) => el.getBoundingClientRect().top),
      );
    await odpButton(page).scrollIntoViewIfNeeded();
    const before = await tops();
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await odpButton(page).click();
    await expect(open(page)).toHaveCount(1);
    expect(await tops()).toEqual(before);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height);
  });

  test('at 390px every popover stays inside the viewport and the page does not scroll sideways', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/compliance/');
    const buttons = page.locator('.term__btn');
    const count = await buttons.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      await buttons.nth(i).scrollIntoViewIfNeeded();
      await buttons.nth(i).click();
      await expect(open(page)).toHaveCount(1);
      const fit = await page.evaluate(() => {
        const r = document.querySelector('.term__pop:popover-open')!.getBoundingClientRect();
        return {
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
          vw: innerWidth,
          vh: innerHeight,
          scroll: document.documentElement.scrollWidth,
          client: document.documentElement.clientWidth,
        };
      });
      expect(fit.left, `term ${i} left`).toBeGreaterThanOrEqual(0);
      expect(fit.right, `term ${i} right`).toBeLessThanOrEqual(fit.vw);
      expect(fit.top, `term ${i} top`).toBeGreaterThanOrEqual(0);
      expect(fit.bottom, `term ${i} bottom`).toBeLessThanOrEqual(fit.vh);
      expect(fit.scroll).toBeLessThanOrEqual(fit.client);
    }
  });
});

test.describe('toggletips: JS on', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('a click opens it and it stays open, including after the pointer leaves', async ({ page }) => {
    await page.goto('/compliance/');
    await expect(page.locator('html')).toHaveAttribute('data-pointer', 'fine');
    await odpButton(page).click();
    await expect(open(page)).toHaveCount(1);
    await page.mouse.move(5, 5);
    await page.waitForTimeout(400);
    await expect(open(page)).toHaveCount(1);
  });

  test('Tab to a term opens it; Tab away closes it', async ({ page }) => {
    await page.goto('/compliance/');
    // ISO 27001 is the first term on the page, so Shift+Tab from it leaves every term behind.
    await tabTo(page, 'ISO 27001');
    await expect(open(page)).toHaveCount(1);
    await expect(open(page)).toContainText(entry('iso-27001').definition);
    await page.keyboard.press('Shift+Tab');
    await expect(open(page)).toHaveCount(0);
    // Tabbing forward moves to the next term (OSCAL, in the same sentence), which opens in its place: still only one.
    await tabTo(page, 'ISO 27001');
    await page.keyboard.press('Tab');
    await expect(open(page)).toHaveCount(1);
    await expect(open(page)).toContainText(entry('oscal').definition);
  });

  test('a term opened by focus stays open when Enter is pressed on it', async ({ page }) => {
    await page.goto('/compliance/');
    await tabTo(page, 'organization-defined parameter');
    await page.keyboard.press('Enter');
    await expect(open(page)).toHaveCount(1);
  });

  test('hover with a fine pointer opens it and leaving closes it', async ({ page }) => {
    await page.goto('/compliance/');
    await odpButton(page).hover();
    await expect(open(page)).toHaveCount(1);
    await page.mouse.move(5, 5);
    await expect(open(page)).toHaveCount(0);
  });

  test('a click while hover has it open keeps it open', async ({ page }) => {
    await page.goto('/compliance/');
    await odpButton(page).hover();
    await expect(open(page)).toHaveCount(1);
    await odpButton(page).click();
    await expect(open(page)).toHaveCount(1);
    await page.mouse.move(5, 5);
    await page.waitForTimeout(400);
    await expect(open(page)).toHaveCount(1);
  });

  test('the pointer can cross the gap from the term onto its definition without closing it', async ({ page }) => {
    await page.goto('/compliance/');
    await odpButton(page).hover();
    await expect(open(page)).toHaveCount(1);
    const { gapX, gapY, popX, popY } = await page.evaluate(() => {
      // The ODP term, wherever it is in the reading order.
      const btn = [...document.querySelectorAll<HTMLElement>('button[popovertarget]')].find((b) => b.textContent!.includes('organization-defined parameter'))!;
      const pop = document.getElementById(btn.getAttribute('popovertarget')!)!;
      const b = btn.getBoundingClientRect();
      const p = pop.getBoundingClientRect();
      const gapY = p.top > b.top ? (b.bottom + p.top) / 2 : (p.bottom + b.top) / 2;
      return { gapX: b.left + b.width / 2, gapY, popX: p.left + p.width / 2, popY: p.top + p.height / 2 };
    });
    // Leave the term into the gap, then reach the popover well inside the close delay.
    await page.mouse.move(gapX, gapY, { steps: 2 });
    await page.mouse.move(popX, popY, { steps: 2 });
    await page.waitForTimeout(400);
    await expect(open(page)).toHaveCount(1);
  });

  test('resting in the gap, away from both, closes it after the short delay', async ({ page }) => {
    await page.goto('/compliance/');
    await odpButton(page).hover();
    await expect(open(page)).toHaveCount(1);
    const { gapX, gapY } = await page.evaluate(() => {
      // The ODP term, wherever it is in the reading order.
      const btn = [...document.querySelectorAll<HTMLElement>('button[popovertarget]')].find((b) => b.textContent!.includes('organization-defined parameter'))!;
      const pop = document.getElementById(btn.getAttribute('popovertarget')!)!;
      const b = btn.getBoundingClientRect();
      const p = pop.getBoundingClientRect();
      return { gapX: b.left + b.width / 2, gapY: p.top > b.top ? (b.bottom + p.top) / 2 : (p.bottom + b.top) / 2 };
    });
    await page.mouse.move(gapX, gapY, { steps: 2 });
    await expect(open(page)).toHaveCount(0);
  });

  test('only one is open at a time', async ({ page }) => {
    await page.goto('/compliance/');
    await odpButton(page).click();
    await expect(open(page)).toHaveCount(1);
    await isoButton(page).click();
    await expect(open(page)).toHaveCount(1);
    await expect(open(page)).toContainText(entry('iso-27001').definition);
  });

  test('Esc closes it and focus is on the term, which does not reopen it', async ({ page }) => {
    await page.goto('/compliance/');
    await odpButton(page).click();
    await expect(open(page)).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(open(page)).toHaveCount(0);
    expect(await focusedIsOdp(page)).toBe(true);
    await page.waitForTimeout(200);
    await expect(open(page)).toHaveCount(0);
  });

  test('Esc after Tab-opening closes it and keeps focus on the term', async ({ page }) => {
    await page.goto('/compliance/');
    await tabTo(page, 'organization-defined parameter');
    await page.keyboard.press('Escape');
    await expect(open(page)).toHaveCount(0);
    expect(await focusedIsOdp(page)).toBe(true);
  });

  test('Esc after a hover-open returns focus to the term without reopening it', async ({ page }) => {
    await page.goto('/compliance/');
    await odpButton(page).hover();
    await expect(open(page)).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(open(page)).toHaveCount(0);
    // The toggle event that restores focus is queued after the popover closes.
    await expect.poll(() => focusedIsOdp(page)).toBe(true);
    await page.waitForTimeout(200);
    await expect(open(page)).toHaveCount(0);
  });

  test('an outside click closes it', async ({ page }) => {
    await page.goto('/compliance/');
    await odpButton(page).click();
    await expect(open(page)).toHaveCount(1);
    await page.mouse.click(5, 5);
    await expect(open(page)).toHaveCount(0);
  });

  test('clicking inside the open definition does not close it', async ({ page }) => {
    await page.goto('/compliance/');
    await odpButton(page).click();
    await open(page).click();
    await expect(open(page)).toHaveCount(1);
  });
});

test.describe('toggletips: coarse pointer', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a tap opens it and hover does not', async ({ page }) => {
    await page.goto('/compliance/');
    await expect(page.locator('html')).toHaveAttribute('data-pointer', 'coarse');
    await odpButton(page).scrollIntoViewIfNeeded();
    await odpButton(page).hover();
    await page.waitForTimeout(200);
    await expect(open(page)).toHaveCount(0);
    await odpButton(page).tap();
    await expect(open(page)).toHaveCount(1);
  });
});

test.describe('toggletips: JS off', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 1280, height: 800 } });

  test('a click opens the definition and Esc closes it', async ({ page }) => {
    await page.goto('/compliance/');
    await odpButton(page).click();
    await expect(open(page)).toBeVisible();
    await expect(open(page)).toContainText(odp.definition);
    await page.keyboard.press('Escape');
    await expect(open(page)).toHaveCount(0);
  });

  test('Enter on a focused term opens it', async ({ page }) => {
    await page.goto('/compliance/');
    await odpButton(page).focus();
    await page.keyboard.press('Enter');
    await expect(open(page)).toBeVisible();
  });

  test('a second term closes the first', async ({ page }) => {
    await page.goto('/compliance/');
    await odpButton(page).click();
    await isoButton(page).click();
    await expect(open(page)).toHaveCount(1);
    await expect(open(page)).toContainText(entry('iso-27001').definition);
  });
});

test.describe('toggletips: script blocked', () => {
  test('native popover still works when the module does not load', async ({ page }) => {
    await page.route('**/*.js', (route) => route.abort());
    await page.goto('/compliance/');
    await odpButton(page).click();
    await expect(open(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(open(page)).toHaveCount(0);
  });
});
