import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import sharp from 'sharp';
import { contact } from '../../src/config/contact.ts';
import { skills } from '../../src/config/skills.ts';
import { glossaryEntries } from './shown-text.ts';

const sectionHooks = ['about-intro', 'background', 'projects', 'outside-work'];
const sectionHeadings = ['Background', 'Technical Skills and Projects', 'Outside of work'];

const introText = `My name is ${contact.name}, I'm a recent computer science graduate specializing in IT Compliance and defensive cybersecurity (SOC Analyst). You can find some of my hands-on projects below.`;
const backgroundText =
  'Security+ certified Computer Science graduate with hands-on experience in incident response, SIEM investigation (Splunk), and penetration testing (Nmap, Metasploit), plus scripting in Python, Bash, and PowerShell. Supported ISO 27001 audit readiness and built business continuity and disaster recovery frameworks during an internship at a European security firm. Experienced presenting risk findings and recommendations to executive leadership, and eager to grow in security engineering and operations. Bilingual in English and French.';
const outsideText = "I like to play video games, I'm a self-taught 3D modeler and texture artist, and the go-to Tech Help for all my friends.";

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

test.describe('about page: petting the cats', () => {
  // The easter egg (a hint after two pets, a window with Feed, Water and Play after five) was removed in Story 8.7.
  test('any number of pets only makes the cat purr: no hint, no window, no scroll lock, no zoomed scenery', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'networkidle' });
    const button = page.locator('[data-cat-button]:not([tabindex="-1"])');
    for (let pets = 1; pets <= 7; pets++) {
      await button.click({ force: true });
    }
    await expect(page.locator('[data-cat-purring]')).toHaveCount(1);
    await page.waitForTimeout(500);
    await expect(page.locator('html')).not.toHaveAttribute('data-egg', /.*/);
    await expect(page.locator('[data-egg-outline], [data-egg-window], [data-egg-object], [data-egg-root]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Feed the cat|Give water|Play|Close window/ })).toHaveCount(0);
    expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
    expect(await page.evaluate(() => document.documentElement.style.getPropertyValue('--view-transform'))).toBe('');
    // The purr ends by itself and the cat goes back to its pose.
    await expect(page.locator('[data-cat-purring]')).toHaveCount(0, { timeout: 5000 });
  });
});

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

  test('intro text: display-type h1 and the first-person lede', async ({ page }) => {
    expect(await page.locator('h1').evaluate((el) => getComputedStyle(el).fontSize)).toBe('44px');
    await expect(page.locator('.about-intro__lede')).toHaveText(introText, { useInnerText: true });
    // The lede points at the projects below it; it carries no link of its own.
    await expect(page.locator('.about-intro__lede a')).toHaveCount(0);
  });

  test('sections: open text 48px apart, muted body about 38em, left-aligned, card 72px below', async ({ page }) => {
    const b = await boxes(page);
    expect(b.background!.top - b['about-intro']!.bottom).toBeCloseTo(48, 0);
    expect(b.projects!.top - b.background!.bottom).toBeCloseTo(72, 0);
    expect(b['outside-work']!.top - b.projects!.bottom).toBeCloseTo(48, 0);

    for (const hook of ['background', 'outside-work']) {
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

  test('the Projects section is the only card in main', async ({ page }) => {
    const cards = await page.locator('main *').evaluateAll((els) =>
      els
        .filter((el) => {
          const s = getComputedStyle(el);
          // The shared card shadow is the only one with a 30px blur.
          return s.boxShadow.includes('30px') && s.borderTopWidth === '1px';
        })
        .map((el) => el.getAttribute('data-section')),
    );
    expect(cards).toEqual(['projects']);
    const style = await page.locator('[data-section="projects"]').evaluate((el) => {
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

  test('Background: the paragraph, with ISO 27001 as its one toggletip', async ({ page }) => {
    const text = page.locator('[data-section="background"] p');
    await expect(text).toHaveText(backgroundText, { useInnerText: true });
    await expect(page.locator('[data-section="background"] .term__btn')).toHaveText(['ISO 27001']);
    const iso = glossaryEntries.find((e) => e.id === 'iso-27001')!;
    await page.getByRole('button', { name: 'ISO 27001' }).click();
    await expect(page.locator('.term__pop:popover-open')).toHaveText(`${iso.term} — ${iso.definition}`, { useInnerText: true });
  });

  test('Technical skills: eight labelled groups in order, each with its line, before the buttons', async ({ page }) => {
    const card = page.locator('[data-section="projects"]');
    // One heading for the card; the list needs no second one saying the same.
    await expect(card.getByRole('heading')).toHaveText('Technical Skills and Projects');
    const labels = card.locator('dl.about-card__skills dt');
    await expect(labels).toHaveText([
      'Certifications',
      'Security Tools',
      'Security Operations',
      'Scripting and Programming',
      'Networking',
      'Cloud and Infrastructure',
      'Frameworks and Standards',
      'Languages',
    ]);
    // Each label is followed by its own line, exactly as written in the skills data.
    const values = card.locator('dl.about-card__skills dd');
    await expect(values).toHaveText(skills.map((s) => s.items));
    await expect(card.locator('dl.about-card__skills dd').nth(0)).toHaveText('CompTIA Security+; Microsoft Certified: Azure Fundamentals');
    await expect(card.locator('dl.about-card__skills dd').nth(7)).toHaveText('English, French (bilingual)');
    // The list comes before the buttons.
    const order = await card.evaluate((el) => {
      const top = (s: string) => el.querySelector(s)!.getBoundingClientRect().top;
      return [top('h2'), top('dl'), top('.about-card__buttons')];
    });
    expect(order).toEqual([...order].sort((a, b) => a - b));
    // Plain text: jargon in the list gets no toggletip (ISO 27001 has its one, in Background).
    await expect(card.locator('.term__btn')).toHaveCount(0);
  });

  test('Technical skills: label and line side by side on a laptop, stacked on a phone', async ({ page }) => {
    const rows = () =>
      page.locator('dl.about-card__skills').evaluate((dl) => {
        const dt = dl.querySelector('dt')!.getBoundingClientRect();
        const dd = dl.querySelector('dd')!.getBoundingClientRect();
        return { sideBySide: dd.left > dt.right - 1, sameRow: Math.abs(dd.top - dt.top) < 8, scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
    expect(await rows()).toMatchObject({ sideBySide: true, sameRow: true });
    await page.setViewportSize({ width: 390, height: 844 });
    const phone = await rows();
    expect(phone.sideBySide).toBe(false);
    expect(phone.scroll).toBeLessThanOrEqual(0);
  });

  test('Projects: a heading and two buttons, each to its own page, with the cat on the card', async ({ page }) => {
    const card = page.locator('[data-section="projects"]');
    await expect(card.getByRole('heading', { level: 2 })).toHaveText('Technical Skills and Projects');
    const buttons = card.getByRole('link');
    await expect(buttons).toHaveText(['IT Compliance Projects', 'SOC Analyst Projects']);
    await expect(buttons.nth(0)).toHaveAttribute('href', '/compliance/');
    await expect(buttons.nth(1)).toHaveAttribute('href', '/soc-analyst/');
    for (const button of await buttons.all()) {
      await expect(button).toHaveClass(/\bbtn\b/);
      await expect(button).not.toHaveAttribute('target', /.*/);
    }
    await expect(card.locator('[data-cat-root]')).toHaveCount(1);
    // The internship is gone: it is in the Background paragraph and nowhere else.
    await expect(page.locator('[data-section="internship"]')).toHaveCount(0);
  });

  test('each Projects button leads to its page', async ({ page }) => {
    await page.getByRole('link', { name: 'IT Compliance Projects' }).click();
    await expect(page).toHaveURL(/localhost:\d+\/compliance\/$/);
    await expect(page.locator('nav.life')).toBeVisible();
    await page.goto('/');
    await page.getByRole('link', { name: 'SOC Analyst Projects' }).click();
    await expect(page).toHaveURL(/localhost:\d+\/soc-analyst\/$/);
    await expect(page.locator('#nessus-lab')).toBeVisible();
  });

  test('Outside of work: the sentences', async ({ page }) => {
    await expect(page.locator('[data-section="outside-work"] p')).toHaveText(outsideText);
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
    // Background has the one marked term (ISO 27001); the other sections have none.
    await expect(page.locator('main .term__btn')).toHaveCount(1);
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

  test('copy: nothing left to write, no exclamation marks, no Creative projects', async ({ page }) => {
    const text = await page.locator('main').innerText();
    expect(text).not.toContain('TAL:');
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
    expect(b.projects!.top - b.background!.bottom).toBeCloseTo(56, 0);
    expect(b['outside-work']!.top - b.projects!.bottom).toBeCloseTo(40, 0);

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
