import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, type Locator, type Page } from '@playwright/test';
import { isComplianceProject, type ComplianceProject, type Project } from '../../src/config/projects-schema.ts';
import { shown } from './shown-text.ts';

type Live = Extract<ComplianceProject, { status: 'live' }>;

// The Compliance page's projects. The SOC page's are in soc-page.spec.ts.
const projects: ComplianceProject[] = (JSON.parse(readFileSync(join(process.cwd(), 'src', 'content', 'projects.json'), 'utf8')) as Project[]).filter(isComplianceProject);
const data = projects.find((p) => p.id === 'nist-browser') as Live;
const urlOf = (kind: string) => data.evidence.find((e) => e.kind === kind)!.url;

// Resolves a CSS expression to the browser's computed value of `prop`.
const resolve = (page: Page, css: string, prop: 'color' | 'backgroundColor' | 'borderRadius') =>
  page.evaluate(
    ([c, p]) => {
      const el = document.createElement('div');
      el.style[p as 'color'] = c;
      document.body.append(el);
      const s = getComputedStyle(el);
      const v = p === 'borderRadius' ? s.borderTopLeftRadius : s[p as 'color'];
      el.remove();
      return v;
    },
    [css, prop] as const,
  );

const readButton = (loc: Locator) =>
  loc.evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      bg: s.backgroundColor,
      color: s.color,
      border: s.borderTopColor,
      borderWidth: s.borderTopWidth,
      weight: s.fontWeight,
      radius: s.borderTopLeftRadius,
      deco: s.textDecorationLine,
    };
  });

test.describe('manage project card', () => {
  test('live card: head, description, decision, stack, buttons, closed AI note, in that order', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/compliance/');
    const section = page.locator('#nist-browser');
    await expect(section.locator('.project__stage')).toHaveText(data.stage);
    await expect(section.locator('h2')).toHaveText(data.title);
    await expect(section.locator('.badge')).toHaveText('Live');
    await expect(section.locator('.project__description')).toHaveText(shown(data.description), { useInnerText: true });
    await expect(section.locator('.project__decision')).toContainText(shown(data.decision.point), { useInnerText: true });
    await expect(section.locator('.project__decision')).toContainText(shown(data.decision.why), { useInnerText: true });
    // The decision is plain paragraph text: no label above it.
    await expect(section.locator('.project__decision')).not.toContainText(/decision I.d point to/i);
    await expect(section.locator('.project__decision-label')).toHaveCount(0);
    await expect(section.locator('.project__stack')).toHaveText(shown(data.stack!), { useInnerText: true });

    const tops = await section.evaluate((el) => {
      const top = (s: string) => el.querySelector(s)!.getBoundingClientRect().top;
      return ['.project__stage', 'h2', '.project__description', '.project__decision', '.project__stack', '.project__buttons', 'details'].map(top);
    });
    expect(tops.slice(1)).toEqual([...tops.slice(1)].sort((a, b) => a - b));
    expect(tops[0]).toBeLessThan(tops[1]);

    const details = section.locator('details');
    await expect(details).toHaveCount(1);
    await expect(details.locator('summary')).toHaveText('How I used AI');
    expect(await details.evaluate((el: HTMLDetailsElement) => el.open)).toBe(false);
    await expect(details).not.toHaveAttribute('open', /.*/);
  });

  test('stack line uses meta type', async ({ page }) => {
    await page.goto('/compliance/');
    const s = await page.locator('#nist-browser .project__stack').evaluate((el) => {
      const c = getComputedStyle(el);
      return { family: c.fontFamily, size: c.fontSize };
    });
    expect(s.size).toBe('12.5px');
    expect(s.family.toLowerCase()).toMatch(/mono|code/);
  });

  test('buttons: primary to the live tool, ghost to the repo, new tab, glyph, accessible name', async ({ page }) => {
    await page.goto('/compliance/');
    const primary = page.locator('#nist-browser a.btn--primary');
    const ghost = page.locator('#nist-browser a.btn--ghost');
    await expect(page.locator('#nist-browser .project__buttons a')).toHaveCount(2);
    await expect(primary).toHaveAttribute('href', urlOf('live-tool'));
    await expect(ghost).toHaveAttribute('href', urlOf('repo'));
    for (const [link, name] of [
      [primary, 'Open live tool'],
      [ghost, 'View repo'],
    ] as const) {
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      await expect(link).toContainText('↗');
      await expect(link).toHaveAccessibleName(new RegExp(`^${name}.*opens in new tab`));
      const box = await link.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(24);
    }
  });

  test('button styles and hover colors beat the global link hover', async ({ page }) => {
    await page.goto('/compliance/');
    const primary = page.locator('#nist-browser a.btn--primary');
    const ghost = page.locator('#nist-browser a.btn--ghost');

    const accent = await resolve(page, 'var(--color-accent)', 'color');
    const hover = await resolve(page, 'var(--color-accent-hover)', 'color');
    const onAccent = await resolve(page, 'var(--color-on-accent)', 'color');
    const sunken55 = await resolve(page, 'color-mix(in srgb, var(--color-surface-sunken) 55%, transparent)', 'backgroundColor');
    const radius = await resolve(page, 'var(--radius-lg)', 'borderRadius');

    expect(await readButton(primary)).toMatchObject({ bg: accent, color: onAccent, weight: '600', radius, deco: 'none' });
    expect(await readButton(ghost)).toMatchObject({
      bg: sunken55,
      color: accent,
      border: accent,
      borderWidth: '1px',
      weight: '600',
      radius,
    });

    await primary.hover();
    expect(await readButton(primary)).toMatchObject({ bg: hover, color: onAccent });
    await ghost.hover();
    expect(await readButton(ghost)).toMatchObject({ color: hover });
  });

  test('keyboard focus shows the 2px focus ring on both buttons', async ({ page }) => {
    await page.goto('/compliance/');
    const ring = await resolve(page, 'var(--color-focus-ring)', 'color');
    for (const sel of ['a.btn--primary', 'a.btn--ghost']) {
      const link = page.locator(`#nist-browser ${sel}`);
      await link.focus();
      // Shift+Tab then Tab lands on the link through the keyboard, so :focus-visible applies.
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      await expect(link).toBeFocused();
      const o = await link.evaluate((el) => {
        const s = getComputedStyle(el);
        return { width: s.outlineWidth, style: s.outlineStyle, color: s.outlineColor };
      });
      expect(o).toEqual({ width: '2px', style: 'solid', color: ring });
    }
  });

  test('AI note styling: sunken, radius xl, paddings, 15px body, three labelled parts', async ({ page }) => {
    await page.goto('/compliance/');
    const details = page.locator('#nist-browser details');
    const s = await details.evaluate((el) => {
      const c = getComputedStyle(el);
      const sum = getComputedStyle(el.querySelector('summary')!);
      const body = getComputedStyle(el.querySelector('.ai-note__body')!);
      return {
        bg: c.backgroundColor,
        radius: c.borderTopLeftRadius,
        sumPad: sum.padding,
        sumWeight: sum.fontWeight,
        sumColor: sum.color,
        bodyPad: body.padding,
        bodySize: body.fontSize,
      };
    });
    expect(s.bg).toBe(await resolve(page, 'var(--color-surface-sunken)', 'backgroundColor'));
    expect(s.radius).toBe(await resolve(page, 'var(--radius-xl)', 'borderRadius'));
    expect(s.sumPad).toBe('16px 20px');
    expect(s.sumWeight).toBe('500');
    expect(s.sumColor).toBe(await resolve(page, 'var(--color-text-primary)', 'color'));
    expect(s.bodyPad).toBe('0px 20px 16px');
    expect(s.bodySize).toBe('15px');

    await details.locator('summary').click();
    const parts = details.locator('.ai-note__body p');
    await expect(parts).toHaveCount(3);
    await expect(parts.nth(0)).toContainText('What I used it for.');
    await expect(parts.nth(0)).toContainText(data.aiNote.usedFor!);
    await expect(parts.nth(1)).toContainText('What it got wrong.');
    await expect(parts.nth(1)).toContainText(data.aiNote.gotWrong!);
    await expect(parts.nth(2)).toContainText('What I corrected, and why.');
    await expect(parts.nth(2)).toContainText(data.aiNote.corrected!);
  });

  test('AI note chevron is text-muted and turns 90 degrees when open', async ({ page }) => {
    await page.goto('/compliance/');
    const details = page.locator('#nist-browser details');
    const chevron = () =>
      details.locator('summary').evaluate((el) => {
        const s = getComputedStyle(el, '::before');
        return { transform: s.transform, color: s.borderTopColor };
      });
    const angle = (m: string) => {
      const [a, b] = m.replace(/matrix\(|\)/g, '').split(',').map(Number);
      return (Math.atan2(b, a) * 180) / Math.PI;
    };
    const closed = await chevron();
    expect(closed.color).toBe(await resolve(page, 'var(--color-text-muted)', 'color'));
    await details.locator('summary').click();
    const open = await chevron();
    expect(angle(open.transform) - angle(closed.transform)).toBeCloseTo(90, 0);
  });

  test('phone: card fits at 390px with no horizontal scroll, buttons inside the card', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/compliance/');
    await page.locator('#nist-browser summary').click();
    const fit = await page.evaluate(() => {
      const card = document.querySelector('#nist-browser .project__card')!.getBoundingClientRect();
      const buttons = [...document.querySelectorAll('#nist-browser .btn')].map((b) => b.getBoundingClientRect());
      return {
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
        inside: buttons.every((b) => b.left >= card.left && b.right <= card.right),
      };
    });
    expect(fit.scroll).toBeLessThanOrEqual(fit.client);
    expect(fit.inside).toBe(true);
  });

  test('scope cards carry no AI note or buttons', async ({ page }) => {
    await page.goto('/compliance/');
    for (const id of ['gap-analysis', 'azure']) {
      await expect(page.locator(`#${id} details, #${id} .btn`)).toHaveCount(0);
    }
  });
});

test.describe('manage project card, JS off', () => {
  test.use({ javaScriptEnabled: false });

  test('AI note toggles natively by click, Enter and Space; closed again on reload', async ({ page }) => {
    await page.goto('/compliance/');
    const details = page.locator('#nist-browser details');
    const summary = details.locator('summary');
    const isOpen = () => details.evaluate((el: HTMLDetailsElement) => el.open);

    expect(await isOpen()).toBe(false);
    await summary.click();
    expect(await isOpen()).toBe(true);
    await summary.click();
    expect(await isOpen()).toBe(false);

    await summary.focus();
    await page.keyboard.press('Enter');
    expect(await isOpen()).toBe(true);
    await page.keyboard.press('Enter');
    expect(await isOpen()).toBe(false);
    await page.keyboard.press('Space');
    expect(await isOpen()).toBe(true);
    await page.keyboard.press('Space');
    expect(await isOpen()).toBe(false);

    await summary.click();
    expect(await isOpen()).toBe(true);
    await page.reload();
    expect(await isOpen()).toBe(false);
  });

  test('decision and buttons render without JS', async ({ page }) => {
    await page.goto('/compliance/');
    await expect(page.locator('#nist-browser .btn')).toHaveCount(2);
    await expect(page.locator('#nist-browser .project__decision')).toContainText(data.decision.point);
  });
});
