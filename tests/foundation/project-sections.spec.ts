import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';
import { isComplianceProject, type ComplianceProject, type Project } from '../../src/config/projects-schema.ts';
import { demoBeatIds } from '../../src/config/demo-beats.ts';
import { shown } from './shown-text.ts';

type Scope = Extract<ComplianceProject, { status: 'in-progress' }>;
type Live = Extract<ComplianceProject, { status: 'live' }>;

// The Compliance page's projects. The SOC page's are in soc-page.spec.ts.
const projects: ComplianceProject[] = (JSON.parse(readFileSync(join(process.cwd(), 'src', 'content', 'projects.json'), 'utf8')) as Project[]).filter(isComplianceProject);
const byId = (id: string) => projects.find((p) => p.id === id)!;
const order = ['gap-analysis', 'nist-browser', 'azure'];
const scopeIds = ['gap-analysis', 'azure'];

test.describe('project sections', () => {
  test('order: gap analysis, NIST browser, Azure, 64px apart, h2 titles', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/compliance/');
    const sections = page.locator('main section.project');
    await expect(sections).toHaveCount(3);
    expect(await sections.evaluateAll((els) => els.map((el) => el.id))).toEqual(order);
    expect(await sections.evaluateAll((els) => els.map((el) => el.getAttribute('data-section')))).toEqual(order);

    const boxes = await sections.evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom };
      }),
    );
    expect(boxes[1].top - boxes[0].bottom).toBeCloseTo(64, 0);
    expect(boxes[2].top - boxes[1].bottom).toBeCloseTo(64, 0);

    for (const id of order) {
      await expect(page.locator(`#${id} h2`)).toHaveText(byId(id).title);
    }
  });

  test('scope card: stage, title, badge, dl, deliverables, note; no AI note or image', async ({ page }) => {
    await page.goto('/compliance/');
    for (const id of scopeIds) {
      const data = byId(id) as Scope;
      const section = page.locator(`#${id}`);
      await expect(section.locator('.project__stage')).toHaveText(data.stage);
      await expect(section.locator('h2')).toHaveText(data.title);
      await expect(section.locator('.badge')).toHaveText('In progress');
      await expect(section.locator('dt')).toHaveText(['Stage', 'Goal', 'Planned']);
      const dd = section.locator('dd');
      await expect(dd.nth(0)).toHaveText(data.stage);
      await expect(dd.nth(1)).toHaveText(shown(data.goal), { useInnerText: true });
      // innerText: a closed toggletip's definition is in the DOM but not on screen.
      await expect(dd.nth(2).locator('li')).toHaveText(data.planned.map(shown), { useInnerText: true });
      await expect(section.locator('.scope__note')).toHaveText(
        "Not built yet. I'll replace this card with the finished project when it is done.",
      );
      await expect(section.locator('img, picture, svg:not([data-cat-art]), details, a')).toHaveCount(0);
      // The only controls are toggletips for marked jargon, each a plain button, and the cat's own button.
      // A term repeated in one section is a toggletip only the first time, so count distinct ids.
      const ids = [...[data.goal, ...data.planned].join(' ').matchAll(/\[\[(?:[^\]|]*\|)?([^\]|]+)\]\]/g)].map((m) => m[1]!.trim());
      await expect(section.locator('button:not([data-cat-button])')).toHaveCount(new Set(ids).size);
      await expect(section.locator('button:not([popovertarget]):not([data-cat-button])')).toHaveCount(0);
      await expect(section).not.toContainText(/\bAI\b/);
    }
  });

  test('scope cards make no completion claims', async ({ page }) => {
    await page.goto('/compliance/');
    for (const id of scopeIds) {
      const text = await page.locator(`#${id}`).innerText();
      expect(text).not.toMatch(/\b(completed?|shipped|now live|is live|available now)\b/i);
      expect(text).toContain('Not built yet.');
    }
  });

  test('live shell: stage, title, Live badge and description', async ({ page }) => {
    await page.goto('/compliance/');
    const data = byId('nist-browser') as Live;
    const section = page.locator('#nist-browser');
    await expect(section.locator('.project__stage')).toHaveText(data.stage);
    await expect(section.locator('h2')).toHaveText(data.title);
    await expect(section.locator('.badge')).toHaveText('Live');
    await expect(section.locator('.project__description')).toHaveText(shown(data.description), { useInnerText: true });
    // The only images in the shell are the demo's eight frames (Story 2.2); the built stage holds copies of them.
    await expect(section.locator('dl')).toHaveCount(0);
    await expect(section.locator('[data-demo-root] > [data-demo-steps] img')).toHaveCount(demoBeatIds.length);
  });

  test('badge: dot, label, 1px border at 40% of the status color, sunken fill at 75%', async ({ page }) => {
    await page.goto('/compliance/');
    const styles = await page.evaluate(() => {
      const probe = (css: string, prop: 'color' | 'backgroundColor') => {
        const el = document.createElement('div');
        el.style[prop] = css;
        document.body.append(el);
        const value = getComputedStyle(el)[prop];
        el.remove();
        return value;
      };
      const read = (selector: string, token: string) => {
        const badge = document.querySelector(selector)!;
        const s = getComputedStyle(badge);
        const dot = getComputedStyle(badge, '::before');
        return {
          color: s.color,
          expectedColor: probe(`var(${token})`, 'color'),
          border: s.borderTopWidth,
          borderColor: s.borderTopColor,
          expectedBorder: probe(`color-mix(in srgb, var(${token}) 40%, transparent)`, 'color'),
          background: s.backgroundColor,
          expectedBackground: probe('color-mix(in srgb, var(--color-surface-sunken) 75%, transparent)', 'backgroundColor'),
          dotSize: `${dot.width} ${dot.height}`,
          dotColor: dot.backgroundColor,
          padding: s.padding,
        };
      };
      return {
        live: read('#nist-browser .badge', '--color-status-live'),
        progress: read('#gap-analysis .badge', '--color-status-in-progress'),
      };
    });
    for (const s of [styles.live, styles.progress]) {
      expect(s.color).toBe(s.expectedColor);
      expect(s.dotColor).toBe(s.color);
      expect(s.dotSize).toBe('6px 6px');
      expect(s.border).toBe('1px');
      expect(s.borderColor).toBe(s.expectedBorder);
      expect(s.background).toBe(s.expectedBackground);
      expect(s.padding).toBe('5px 9px');
    }
  });

  test('scope card list: 100px term column, 12px row and 20px column gaps, shelf edge', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/compliance/');
    const grid = await page.locator('#gap-analysis dl').evaluate((el) => {
      const s = getComputedStyle(el);
      return { cols: s.gridTemplateColumns.split(' ')[0], row: s.rowGap, col: s.columnGap };
    });
    expect(grid).toEqual({ cols: '100px', row: '12px', col: '20px' });
    const card = await page.locator('#gap-analysis .scope').evaluate((el) => {
      const s = getComputedStyle(el);
      return { top: s.borderTopWidth, shadow: s.boxShadow };
    });
    expect(card.top).toBe('1px');
    expect(card.shadow).not.toBe('none');
  });

  test('bridges: after Assess and Manage, in the section, 28px below the card, muted, left-aligned', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/compliance/');
    await expect(page.locator('p.bridge')).toHaveCount(2);
    await expect(page.locator('#gap-analysis p.bridge')).toHaveText(
      'An assessment leaves a list of decisions to make and track. The next project is the tool I built for that.',
    );
    await expect(page.locator('#nist-browser p.bridge')).toHaveText(
      'A tool can record those decisions, but it cannot stop a noncompliant deployment. The last project turns the controls into rules the cloud enforces.',
    );
    await expect(page.locator('#azure p.bridge')).toHaveCount(0);

    for (const id of ['gap-analysis', 'nist-browser']) {
      const style = await page.locator(`#${id} p.bridge`).evaluate((el) => {
        const s = getComputedStyle(el);
        const probe = document.createElement('div');
        probe.style.color = 'var(--color-text-muted)';
        document.body.append(probe);
        const muted = getComputedStyle(probe).color;
        probe.remove();
        // The bridge sits in the block that follows the card (the NIST browser's is the Skip demo target).
        const card = el.closest('.project__after')!.previousElementSibling!.getBoundingClientRect();
        return {
          color: s.color,
          muted,
          align: s.textAlign,
          gap: el.getBoundingClientRect().top - card.bottom,
          maxWidth: parseFloat(s.maxWidth) / parseFloat(s.fontSize),
        };
      });
      expect(style.color).toBe(style.muted);
      expect(['left', 'start']).toContain(style.align);
      expect(style.gap).toBeCloseTo(28, 0);
      expect(style.maxWidth).toBeCloseTo(38, 1);
    }
  });

  test('phone: dl stacks and nothing scrolls horizontally', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/compliance/');
    for (const id of scopeIds) {
      const cols = await page.locator(`#${id} dl`).evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
      expect(cols).toBe(1);
    }
    const fit = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
      h2: getComputedStyle(document.querySelector('#gap-analysis h2')!).fontSize,
    }));
    expect(fit.scroll).toBeLessThanOrEqual(fit.client);
    expect(fit.h2).toBe('23px');
  });

  test('deep link: /#azure opens on that section', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/compliance/#azure');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    // The page is short enough that Azure may not reach the very top, so it only has to be on screen.
    await expect(page.locator('#azure h2')).toBeInViewport();
    await expect(page.locator('h1')).not.toBeInViewport();
  });

  test('unknown hash: /#nope loads the top of the Compliance page', async ({ page }) => {
    await page.goto('/compliance/#nope');
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.locator('h1')).toBeInViewport();
  });
});

test.describe('project sections, JS off', () => {
  test.use({ javaScriptEnabled: false });

  test('every section renders its content without JS', async ({ page }) => {
    await page.goto('/compliance/');
    for (const id of order) {
      await expect(page.locator(`#${id} h2`)).toBeVisible();
      await expect(page.locator(`#${id} .badge`)).toBeVisible();
    }
    await expect(page.locator('#gap-analysis dl')).toBeVisible();
    await expect(page.locator('#nist-browser .project__description')).toHaveText(shown((byId('nist-browser') as Live).description), {
      useInnerText: true,
    });
    await expect(page.locator('p.bridge')).toHaveCount(2);
  });
});
