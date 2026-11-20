import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import sharp from 'sharp';
import { contact } from '../../src/config/contact.ts';
import { glossaryEntries } from './shown-text.ts';

const sectionHooks = ['about-intro', 'background', 'why-compliance', 'internship', 'outside-work'];
const sectionHeadings = ['Background', 'Why compliance', 'Internship', 'Outside of work'];
const decisionTitles = [
  'Why BCP and DRP were the critical gaps',
  'What the templates did for the CISO',
  'How the executive briefing went',
];

// Top and bottom of each hooked block, in page pixels.
async function boxes(page: Page) {
  return page.evaluate(
    ({ hooks }) => {
      const rect = (el: Element) => {
        const r = el.getBoundingClientRect();
        return { top: r.top + scrollY, bottom: r.bottom + scrollY, left: r.left, right: r.right, width: r.width, height: r.height };
      };
      const out: Record<string, ReturnType<typeof rect>> = {};
      for (const hook of hooks) out[hook] = rect(document.querySelector(`[data-section="${hook}"]`)!);
      out.header = rect(document.querySelector('header.page-header')!);
      out.photo = rect(document.querySelector('.about-intro__photo')!);
      out.text = rect(document.querySelector('.about-intro__text')!);
      out.footer = rect(document.querySelector('footer#contact')!);
      return out;
    },
    { hooks: sectionHooks },
  );
}

test.describe('about page: wide', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
  });

  test('header, intro row, four sections in order, then the footer', async ({ page }) => {
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText('About me');
    await expect(page.locator('main h2')).toHaveText(sectionHeadings);

    const hooks = await page.locator('main > section').evaluateAll((els) => els.map((el) => el.getAttribute('data-section')));
    expect(hooks).toEqual(sectionHooks);
    await expect(page.locator('footer#contact')).toHaveAttribute('data-section', 'contact');

    const b = await boxes(page);
    expect(b.header!.bottom).toBeLessThanOrEqual(b['about-intro']!.top);
    const order = [...sectionHooks.map((h) => b[h]!.top), b.footer!.top];
    expect(order).toEqual([...order].sort((x, y) => x - y));
  });

  test('header: name links home, Email and LinkedIn only, the Compliance header is unchanged', async ({ page }) => {
    const header = page.locator('header.page-header');
    const name = header.locator('.page-header__name a');
    await expect(name).toHaveText(contact.name);
    await expect(name).toHaveAttribute('href', '/');
    const links = header.getByRole('navigation').getByRole('link');
    await expect(links).toHaveCount(2);
    await expect(links.nth(0)).toHaveText('Email');
    await expect(links.nth(0)).toHaveAttribute('href', `mailto:${contact.email}`);
    await expect(links.nth(1)).toHaveAttribute('href', contact.linkedin);
    await expect(links.nth(1)).toHaveAttribute('target', '_blank');
    await expect(links.nth(1)).toHaveAccessibleName(/LinkedIn.*opens in new tab/);
    await expect(header.getByRole('link', { name: 'About' })).toHaveCount(0);

    await page.goto('/compliance/');
    const compliance = page.locator('header.page-header');
    await expect(compliance.locator('.page-header__name a')).toHaveCount(0);
    await expect(compliance.getByRole('link')).toHaveCount(3);
  });

  test('intro row: 72px below the header, 4:5 photo 220px wide left of the text with a 40px gap', async ({ page }) => {
    const b = await boxes(page);
    expect(b['about-intro']!.top - b.header!.bottom).toBeCloseTo(72, 0);
    expect(b.photo!.width).toBeCloseTo(220, 0);
    expect(b.photo!.height).toBeCloseTo(275, 0);
    expect(b.photo!.right).toBeLessThanOrEqual(b.text!.left);
    expect(b.text!.left - b.photo!.right).toBeCloseTo(40, 0);

    const style = await page.locator('.about-intro__photo').evaluate((el) => {
      const s = getComputedStyle(el);
      const after = getComputedStyle(el, '::after');
      return { top: s.borderTopWidth, edge: s.borderTopColor, radius: s.borderTopLeftRadius, highlight: after.boxShadow };
    });
    const tokens = await page.evaluate(() => {
      const probe = document.createElement('div');
      probe.style.color = 'var(--color-card-edge)';
      probe.style.boxShadow = 'var(--shadow-ledge-highlight)';
      document.body.append(probe);
      const s = getComputedStyle(probe);
      const out = { edge: s.color, highlight: s.boxShadow };
      probe.remove();
      return out;
    });
    expect(style.top).toBe('1px');
    expect(style.edge).toBe(tokens.edge);
    expect(style.radius).toBe('14px');
    expect(style.highlight).toBe(tokens.highlight);
  });

  test('intro text: display-type h1 and a first-person bracketed lede', async ({ page }) => {
    expect(await page.locator('h1').evaluate((el) => getComputedStyle(el).fontSize)).toBe('44px');
    await expect(page.locator('.about-intro__lede')).toHaveText(/^\[TAL: .*\bme\b.*\]$/);
  });

  test('sections: open text 48px apart, muted body about 38em, left-aligned, card 72px below', async ({ page }) => {
    const b = await boxes(page);
    expect(b.background!.top - b['about-intro']!.bottom).toBeCloseTo(48, 0);
    expect(b['why-compliance']!.top - b.background!.bottom).toBeCloseTo(48, 0);
    expect(b.internship!.top - b['why-compliance']!.bottom).toBeCloseTo(72, 0);
    expect(b['outside-work']!.top - b.internship!.bottom).toBeCloseTo(48, 0);

    for (const hook of ['background', 'why-compliance', 'outside-work']) {
      const style = await page.locator(`[data-section="${hook}"] p`).evaluate((el) => {
        const s = getComputedStyle(el);
        const probe = document.createElement('div');
        probe.style.color = 'var(--color-text-muted)';
        document.body.append(probe);
        const muted = getComputedStyle(probe).color;
        probe.remove();
        return {
          color: s.color,
          muted,
          align: s.textAlign,
          maxWidth: parseFloat(s.maxWidth) / parseFloat(s.fontSize),
          box: getComputedStyle(el.parentElement!).boxShadow,
          heading: el.parentElement!.querySelector('h2')!.tagName,
        };
      });
      expect(style.color, hook).toBe(style.muted);
      expect(['left', 'start'], hook).toContain(style.align);
      expect(style.maxWidth, hook).toBeCloseTo(38, 1);
      expect(style.box, hook).toBe('none');
      expect(style.heading, hook).toBe('H2');
    }
  });

  test('the Internship section is the only card in main', async ({ page }) => {
    const cards = await page.locator('main *').evaluateAll((els) =>
      els
        .filter((el) => {
          const s = getComputedStyle(el);
          // The shared card shadow is the only one with a 30px blur.
          return s.boxShadow.includes('30px') && s.borderTopWidth === '1px';
        })
        .map((el) => el.getAttribute('data-section')),
    );
    expect(cards).toEqual(['internship']);
    const style = await page.locator('[data-section="internship"]').evaluate((el) => {
      const s = getComputedStyle(el);
      const probe = document.createElement('div');
      probe.style.background = 'var(--color-surface)';
      document.body.append(probe);
      const surface = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return { background: s.backgroundColor, surface, radius: s.borderTopLeftRadius };
    });
    expect(style.background).toBe(style.surface);
    expect(style.radius).toBe('14px');
  });

  test('Internship: the opening fact, three titled decisions with bracketed rationales, two toggletips', async ({ page }) => {
    const card = page.locator('[data-section="internship"]');
    await expect(card.getByRole('heading', { level: 2 })).toHaveText('Internship');
    await expect(card.locator('.about-card__opening')).toHaveText(
      'I reviewed an existing ISO 27001 gap analysis and found BCP and DRP planning to be the critical gaps.',
      { useInnerText: true },
    );
    await expect(card.getByRole('heading', { level: 3 })).toHaveText(decisionTitles);
    const rationales = card.locator('.about-card__decision p');
    await expect(rationales).toHaveCount(3);
    for (const text of await rationales.allInnerTexts()) expect(text).toMatch(/^\[TAL: [^\]]+\]$/);

    await expect(card.locator('.term__btn')).toHaveText(['ISO 27001', 'BCP', 'DRP']);
    const bcp = glossaryEntries.find((e) => e.id === 'bcp')!;
    await card.getByRole('button', { name: 'BCP' }).click();
    await expect(card.locator('.term__pop:popover-open')).toHaveText(`${bcp.term} — ${bcp.definition}`, { useInnerText: true });
  });

  test('every toggletip has a unique id, and no term repeats within a section', async ({ page }) => {
    const found = await page.evaluate(() => {
      const popIds = [...document.querySelectorAll('.term__pop')].map((el) => el.id);
      const perSection = [...document.querySelectorAll('main [data-section]')].map((section) =>
        [...section.querySelectorAll('.term__btn')].map((b) => b.getAttribute('popovertarget')),
      );
      return { popIds, perSection };
    });
    expect(new Set(found.popIds).size).toBe(found.popIds.length);
    for (const ids of found.perSection) expect(new Set(ids).size).toBe(ids.length);
    // The Internship card has three marked terms; the other sections have none.
    await expect(page.locator('main .term__btn')).toHaveCount(3);
    expect(await page.locator('main').innerText()).not.toMatch(/\[\[|\]\]/);
  });

  test('photo: built through the asset pipeline, with alt text that describes the picture', async ({ page }) => {
    const img = page.locator('.about-intro__photo img');
    await expect(img).toHaveCount(1);
    expect(await img.getAttribute('src')).toMatch(/\/_astro\//);
    const alt = (await img.getAttribute('alt')) ?? '';
    expect(alt.length).toBeGreaterThan(30);
    expect(alt).not.toMatch(/placeholder|stand-in|silhouette/i);
    expect(await img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
  });

  test('copy: every unwritten note is bracketed, first person, no exclamation marks, no Creative projects', async ({ page }) => {
    const text = await page.locator('main').innerText();
    const notes = text.match(/TAL:/g) ?? [];
    const bracketed = text.match(/\[TAL: [^\]]+\]/g) ?? [];
    expect(notes.length).toBeGreaterThan(0);
    expect(bracketed).toHaveLength(notes.length);
    for (const note of bracketed) expect(note).toMatch(/\b(?:I|me|my)\b/);
    expect(text).not.toContain('!');
    expect(text).not.toMatch(/creative projects/i);
  });
});

test.describe('about page: phone', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
  });

  test('photo above text with a 20px gap, spacing tightens, no horizontal scroll', async ({ page }) => {
    const b = await boxes(page);
    expect(b['about-intro']!.top - b.header!.bottom).toBeCloseTo(64, 0);
    expect(b.photo!.bottom).toBeLessThanOrEqual(b.text!.top);
    expect(b.text!.top - b.photo!.bottom).toBeCloseTo(20, 0);
    expect(b.photo!.width).toBeCloseTo(220, 0);
    expect(b.background!.top - b['about-intro']!.bottom).toBeCloseTo(40, 0);
    expect(b['why-compliance']!.top - b.background!.bottom).toBeCloseTo(40, 0);
    expect(b.internship!.top - b['why-compliance']!.bottom).toBeCloseTo(56, 0);
    expect(b['outside-work']!.top - b.internship!.bottom).toBeCloseTo(40, 0);

    const fit = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      h1: getComputedStyle(document.querySelector('h1')!).fontSize,
      h2: getComputedStyle(document.querySelector('main h2')!).fontSize,
    }));
    expect(fit.scroll).toBeLessThanOrEqual(0);
    expect(fit.h1).toBe('36px');
    expect(fit.h2).toBe('23px');
  });
});

test('the photo source is an 880x1100 JPEG with no EXIF or XMP, and the built copy has none either', async () => {
  const meta = await sharp(join(process.cwd(), 'src', 'assets', 'about-photo.jpg')).metadata();
  expect([meta.format, meta.width, meta.height]).toEqual(['jpeg', 880, 1100]);
  expect(meta.exif).toBeUndefined();
  expect(meta.xmp).toBeUndefined();

  const built = join(process.cwd(), 'dist', '_astro');
  const images = readdirSync(built).filter((n) => /\.(png|webp|jpe?g|avif)$/i.test(n));
  expect(images.length).toBeGreaterThan(0);
  for (const name of images) {
    const m = await sharp(join(built, name)).metadata();
    expect(m.exif, name).toBeUndefined();
    expect(m.xmp, name).toBeUndefined();
  }
});

test.describe('about page, JS off', () => {
  test.use({ javaScriptEnabled: false });

  test('all content is present and the toggletips open natively', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.locator('h1')).toHaveText('About me');
    await expect(page.locator('main h2')).toHaveText(sectionHeadings);
    await expect(page.locator('[data-section="internship"] h3')).toHaveText(decisionTitles);
    await expect(page.locator('.about-intro__photo img')).toBeVisible();
    await page.getByRole('button', { name: 'ISO 27001' }).click();
    await expect(page.locator('.term__pop:popover-open')).toContainText('information security management system');
  });
});

test('the visible text is the same with JS on and off', async ({ browser, baseURL }) => {
  const read = async (javaScriptEnabled: boolean) => {
    const context = await browser.newContext({ javaScriptEnabled, viewport: { width: 1280, height: 800 }, baseURL: baseURL! });
    const page = await context.newPage();
    await page.goto('/');
    const text = await page.locator('body').innerText();
    await context.close();
    return text;
  };
  expect(await read(false)).toBe(await read(true));
});
