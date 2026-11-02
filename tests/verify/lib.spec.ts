// Unit tests for the pure checks in lib/: a failing fixture and a passing fixture for each
// I/O matrix row of Story 1.3.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';
import sharp from 'sharp';
import { resolveFlags } from '../../src/config/flags.ts';
import { contrastFailures, contrastRatio, type RawImage } from './lib/contrast.ts';
import { findGitleaks, runGitleaks } from './lib/gitleaks.ts';
import { metadataFailures, scanImages } from './lib/images.ts';
import { checklistItems, checklistPath, checklistProblems, emptyAudioProblems, launchProblems, launchRequested, placeholderFileProblems, placeholderProblems } from './lib/launch.ts';
import { checkExternalLink, checkInternalLinks, externalLinks, extractLinks, type SiteFiles } from './lib/links.ts';
import { listPages } from './lib/files.ts';
import { collectOutcomes, type PlaywrightSuite } from './lib/report.ts';
import { findResidue } from './lib/residue.ts';
import { flagFileProblems } from './lib/flag-files.ts';
import { blend, declarationProblems, expectedTones, fireflySizeProblems, fireflyTokenProblems, lightStrengths, luminanceCeiling, parseHex, parseTokens, relativeLuminance, toneProblems } from './lib/luminance.ts';
import { overlapProblems, overlaps } from './lib/overlap.ts';
import { ancestorProblems, stickyShifts, type AncestorStyle } from './lib/sticky.ts';
import { findBadMedia, findRawColor, findRawZIndex, findRootRelative } from './lib/source-rules.ts';
import { diffLines, normalizeText, textDifferences } from './lib/text-diff.ts';

function site(pages: Record<string, string>): SiteFiles {
  return { exists: (p) => p in pages, read: (p) => pages[p] };
}

test.describe('broken link', () => {
  const files = site({ 'index.html': '<h1 id="top-of-page">Home</h1>', 'about/index.html': '<h2 id="team">Team</h2>' });

  test('an internal href with no file fails, naming page and URL', () => {
    const html = '<a href="/missing/">x</a>';
    const failures = checkInternalLinks({ route: '', html, base: '/', files });
    expect(failures).toHaveLength(1);
    expect(failures[0]).toContain('page /:');
    expect(failures[0]).toContain('"/missing/"');
  });

  test('a hash with no matching id fails', () => {
    const failures = checkInternalLinks({ route: '', html: '<a href="/about/#nope">x</a>', base: '/', files });
    expect(failures).toHaveLength(1);
    expect(failures[0]).toContain('#nope');
  });

  test('working links, hashes, #top and external links pass', () => {
    const html = [
      '<a href="/about/#team">a</a>',
      '<a href="#top-of-page">b</a>',
      '<a href="#">c</a>',
      '<a href="#top">d</a>',
      '<a href="https://example.com/">e</a>',
      '<a href="mailto:a@example.com">f</a>',
    ].join('');
    expect(checkInternalLinks({ route: '', html: `${html}<h1 id="top-of-page"></h1>`, base: '/', files })).toEqual([]);
  });

  test('a malformed percent-escape fails that link instead of throwing', () => {
    const failures = checkInternalLinks({ route: '', html: '<a href="/100%/">x</a><a href="/missing/">y</a>', base: '/', files });
    expect(failures).toHaveLength(2);
    expect(failures[0]).toContain('malformed percent-escape');
  });

  test('srcset candidates and entity-encoded attributes are extracted', () => {
    const links = extractLinks('<img src="/a.png" srcset="/a.png 1x, /b.png 2x"><a href="/x/?a=1&amp;b=2">x</a>');
    expect(links.map((l) => l.value)).toEqual(['/a.png', '/a.png', '/b.png', '/x/?a=1&b=2']);
  });

  test('external links are collected from anchors only', () => {
    const html = '<a href="https://a.example/">a</a><link href="https://b.example/"><a href="/x/">x</a>';
    expect(externalLinks(html)).toEqual(['https://a.example/']);
  });
});

test.describe('external links', () => {
  const answer = (status: number): typeof fetch => (async () => new Response(null, { status })) as unknown as typeof fetch;

  test('a 2xx answer passes', async () => {
    expect(await checkExternalLink('https://example.com/', answer(200))).toBeNull();
  });

  test('a non-2xx answer fails with the status', async () => {
    expect(await checkExternalLink('https://example.com/gone', answer(404))).toContain('HTTP 404');
  });

  test('HEAD refused but GET fine passes', async () => {
    const fetchImpl = (async (_url: string, init?: RequestInit) => new Response(null, { status: init?.method === 'HEAD' ? 405 : 200 })) as unknown as typeof fetch;
    expect(await checkExternalLink('https://example.com/', fetchImpl)).toBeNull();
  });

  // Response cannot carry status 999, so the stub returns the few fields checkExternalLink reads.
  const rawAnswer = (status: number): typeof fetch => (async () => ({ ok: status >= 200 && status < 300, status, body: null })) as unknown as typeof fetch;

  test('linkedin.com answering 999 or 403 passes; other statuses and other hosts still fail', async () => {
    const profile = 'https://www.linkedin.com/in/someone/';
    expect(await checkExternalLink(profile, rawAnswer(999))).toBeNull();
    expect(await checkExternalLink(profile, rawAnswer(403))).toBeNull();
    expect(await checkExternalLink(profile, rawAnswer(404))).toContain('HTTP 404');
    expect(await checkExternalLink('https://example.com/', rawAnswer(999))).toContain('HTTP 999');
    expect(await checkExternalLink('https://example.com/', rawAnswer(403))).toContain('HTTP 403');
    expect(await checkExternalLink('https://notlinkedin.com/', rawAnswer(999))).toContain('HTTP 999');
    expect(await checkExternalLink('https://linkedin.com.evil.example/', rawAnswer(999))).toContain('HTTP 999');

    // HEAD answers 999, then GET fails outright: the network error counts, not the earlier status.
    let calls = 0;
    const headThenError = (async () => {
      if (calls++ === 0) return { ok: false, status: 999, body: null };
      throw new Error('connection reset');
    }) as unknown as typeof fetch;
    expect(await checkExternalLink(profile, headThenError)).toContain('connection reset');
  });

  test('a network error or timeout fails', async () => {
    const fetchImpl = (async () => {
      throw new Error('timed out');
    }) as unknown as typeof fetch;
    expect(await checkExternalLink('https://example.com/', fetchImpl)).toContain('timed out');
  });
});

test.describe('root-relative source', () => {
  test('href="/about/" in .astro fails with file:line', () => {
    const failures = findRootRelative('src/pages/x.astro', '<main>\n  <a href="/about/">About</a>\n</main>');
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatch(/^src\/pages\/x\.astro:2:/);
  });

  test('src, action, poster and CSS url() are caught; helper calls and // are not', () => {
    expect(findRootRelative('a.astro', '<img src="/a.png"><form action="/f"><video poster="/p.png">')).toHaveLength(3);
    expect(findRootRelative('a.css', 'a { background: url(/bg.png); }')).toHaveLength(1);
    expect(findRootRelative('a.astro', '<style>\na { background: url("/bg.png"); }\n</style>')[0]).toContain('a.astro:2:');
    expect(findRootRelative('a.ts', "const href = '/about/';")).toHaveLength(1);
    expect(findRootRelative('a.astro', "<a href={url('/about/')}>x</a><a href=\"//cdn.example/x\">y</a><a href=\"#hash\">z</a>")).toEqual([]);
    expect(findRootRelative('url.ts', "// url('/about/') -> `${base}about/`\nexport const x = url('/');")).toEqual([]);
  });
});

test.describe('base leak', () => {
  test('a dist-base link without /portfolio/ fails, naming the link', () => {
    const files = site({ 'index.html': '', 'about/index.html': '' });
    const failures = checkInternalLinks({ route: '', html: '<a href="/about/">x</a>', base: '/portfolio/', files });
    expect(failures).toHaveLength(1);
    expect(failures[0]).toContain('"/about/"');
    expect(failures[0]).toContain('"/portfolio/"');
  });

  test('links that carry the base pass', () => {
    const files = site({ 'index.html': '', 'about/index.html': '' });
    expect(checkInternalLinks({ route: '', html: '<a href="/portfolio/about/">x</a><a href="about/">y</a>', base: '/portfolio/', files })).toEqual([]);
  });
});

test.describe('text differs', () => {
  test('differing lines are reported', () => {
    const failures = textDifferences('/', 'JS on', 'Hello\nWorld\nExtra', 'JS off', 'Hello\nWorld');
    expect(failures).toEqual(['/: only in JS on: "Extra"']);
  });

  test('whitespace noise is ignored and identical text passes', () => {
    expect(normalizeText('  A   b \n\n c ')).toEqual(['A b', 'c']);
    expect(textDifferences('/', 'a', 'One\n  Two', 'b', 'One\nTwo')).toEqual([]);
  });

  test('a changed line shows both sides', () => {
    expect(diffLines(['a', 'b', 'c'], ['a', 'x', 'c'])).toEqual({ onlyA: ['b'], onlyB: ['x'] });
  });
});

test.describe('low contrast', () => {
  const white = [255, 255, 255] as const;
  const solid = (width: number, height: number, rgb: readonly number[]): RawImage => {
    const data = new Uint8Array(width * height * 3);
    for (let i = 0; i < data.length; i += 3) data.set(rgb, i);
    return { data, width, height, channels: 3 };
  };
  const gray = (level: number) => [level, level, level, 1] as const;

  // Finds a gray whose contrast against white is about the requested ratio.
  function grayFor(target: number): number {
    for (let level = 0; level < 256; level++) if (contrastRatio([level, level, level], white) <= target) return level;
    throw new Error('no gray found');
  }

  test('text at about 4.4:1 fails with element text and ratio', () => {
    const level = grayFor(4.4);
    const ratio = contrastRatio([level, level, level], white);
    expect(ratio).toBeGreaterThan(4.3);
    expect(ratio).toBeLessThan(4.5);
    const failures = contrastFailures(
      [{ text: 'Faint words', color: gray(level), rect: { x: 2, y: 2, width: 20, height: 8 } }],
      solid(40, 20, white),
      '/',
    );
    expect(failures).toHaveLength(1);
    expect(failures[0]).toContain('"Faint words"');
    expect(failures[0]).toContain(`${ratio.toFixed(2)}:1`);
  });

  test('text at 4.5:1 or better passes', () => {
    const level = grayFor(4.6);
    expect(contrastFailures([{ text: 'Fine', color: gray(level), rect: { x: 0, y: 0, width: 10, height: 10 } }], solid(20, 20, white), '/')).toEqual([]);
  });

  test('the worst pixel under the rect decides', () => {
    const image = solid(20, 10, white);
    image.data.set([40, 40, 40], 3 * 5); // one dark pixel under black text
    const failures = contrastFailures([{ text: 'Mixed', color: [20, 20, 20, 1], rect: { x: 0, y: 0, width: 20, height: 10 } }], image, '/');
    expect(failures).toHaveLength(1);
  });

  test('a translucent color is composited over the background first', () => {
    const half = [0, 0, 0, 0.5] as const; // black at 50% over white is mid-gray, about 3.9:1
    expect(contrastFailures([{ text: 'Ghost', color: half, rect: { x: 0, y: 0, width: 10, height: 10 } }], solid(20, 20, white), '/')).toHaveLength(1);
  });
});

test.describe('sticky pieces (the pinned cat)', () => {
  const clean: AncestorStyle = { label: '<main>', transform: 'none', filter: 'none', willChange: 'auto', contain: 'none', overflowX: 'visible', overflowY: 'visible' };

  test('a clean chain, or one that only clips, passes', () => {
    expect(ancestorProblems([clean, { ...clean, overflowX: 'clip', overflowY: 'clip' }])).toEqual([]);
  });

  test('each forbidden style is named with its ancestor', () => {
    const problems = ancestorProblems([
      { ...clean, label: '<div.a>', overflowY: 'hidden' },
      { ...clean, label: '<div.b>', transform: 'matrix(1, 0, 0, 1, 0, 0)' },
      { ...clean, label: '<div.c>', filter: 'blur(1px)' },
      { ...clean, label: '<div.d>', willChange: 'transform' },
      { ...clean, label: '<div.e>', contain: 'paint' },
      { ...clean, label: '<div.f>', overflowX: 'auto' },
    ]);
    expect(problems).toEqual([
      '<div.a> has overflow-y: hidden',
      '<div.b> has transform: matrix(1, 0, 0, 1, 0, 0)',
      '<div.c> has filter: blur(1px)',
      '<div.d> has will-change: transform',
      '<div.e> has contain: paint',
      '<div.f> has overflow-x: auto',
    ]);
  });

  test('a stage that drifts from its sticky line is reported', () => {
    expect(stickyShifts([24, 24.4, 23.6], 24)).toEqual([]);
    expect(stickyShifts([24, 90, 24], 24)).toEqual(['sample 2: the stage is at 90px, not at its sticky line of 24px']);
  });
});

test.describe('scenery luminance', () => {
  // A complete, passing set: every scenery token a dark slate, plus the two glows and the sun.
  const full = (): Record<string, string> => {
    const tokens: Record<string, string> = {
      '--color-horizon-glow': '#E8AAB4',
      '--color-sun-glow': '#6A4250',
      '--color-sun-rim': '#2E2630',
      '--color-sun-disk': '#4A3039',
      '--color-dawn-fallback-1': '#161B22',
      '--color-dawn-fallback-2': '#211F2A',
      '--color-dawn-fallback-3': '#34252F',
    };
    for (const state of ['top', 'middle', 'end']) {
      for (const n of [1, 2, 3]) tokens[`--color-sky-${state}-${n}`] = '#1A1F28';
      for (const tone of ['top', 'body', 'underside']) tokens[`--color-cloud-${state}-${tone}`] = '#1A1F28';
      for (const part of ['far', 'back', 'mid', 'front', 'texture', 'mid-trees', 'front-trees']) tokens[`--color-ridge-${state}-${part}`] = '#1A1F28';
    }
    return tokens;
  };

  test('black is 0, white is 1, and the ceiling sits between the sun disk and the horizon glow', () => {
    expect(relativeLuminance([0, 0, 0])).toBe(0);
    expect(relativeLuminance([255, 255, 255])).toBeCloseTo(1, 5);
    expect(relativeLuminance(parseHex('#1A1F28'))).toBeLessThan(luminanceCeiling);
    expect(relativeLuminance(parseHex('#4A3039'))).toBeLessThan(luminanceCeiling);
    expect(relativeLuminance(parseHex('#E8AAB4'))).toBeGreaterThan(luminanceCeiling);
  });

  test('a blend is taken in sRGB, channel by channel, as a browser composites', () => {
    expect(blend([200, 100, 0], [0, 0, 100], 0.5)).toEqual([100, 50, 50]);
    expect(blend([255, 255, 255], [10, 20, 30], 0)).toEqual([10, 20, 30]);
  });

  test('tokens are read from the stylesheet text', () => {
    expect(parseTokens('  --color-a: #aabbcc;\n  --z-a: 3;\n  --color-b:#001122;')).toEqual({ '--color-a': '#aabbcc', '--color-b': '#001122' });
  });

  test('a complete, dark set passes', () => {
    expect(toneProblems(full())).toEqual([]);
  });

  test('a token above the ceiling is named', () => {
    const problems = toneProblems({ ...full(), '--color-ridge-end-front': '#6A4250' });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('--color-ridge-end-front');
  });

  test('a glow that blends over the ceiling is named, even when every tone is dark', () => {
    const problems = toneProblems({ ...full(), '--color-sun-glow': '#FFFFFF' });
    expect(problems.length).toBeGreaterThan(0);
    expect(problems.join('\n')).toContain('--color-sun-glow');
  });

  test('every token the design defines is expected, and one deleted among many is named', () => {
    expect(expectedTones).toHaveLength(44);
    const tokens = full();
    delete tokens['--color-cloud-middle-underside'];
    expect(toneProblems(tokens)).toEqual(['--color-cloud-middle-underside is missing from tokens.css']);
    expect(toneProblems({}).length).toBeGreaterThan(44);
  });

  test('a bright horizon glow, sun rim or sun disk is named', () => {
    // White at 6% over the usual dark slate stays under the ceiling, which is why the design works; over a
    // dawn sky as bright as the ceiling allows, it does not.
    expect(toneProblems({ ...full(), '--color-horizon-glow': '#FFFFFF' })).toEqual([]);
    expect(toneProblems({ ...full(), '--color-sky-end-1': '#3A2A35', '--color-horizon-glow': '#FFFFFF' }).join('\n')).toContain('--color-horizon-glow');
    expect(toneProblems({ ...full(), '--color-sun-rim': '#FFFFFF' }).join('\n')).toContain('--color-sun-rim');
    expect(toneProblems({ ...full(), '--color-sun-disk': '#FFFFFF' }).join('\n')).toContain('--color-sun-disk');
  });

  test('a glow is also checked between the states, not only at their ends', () => {
    // Fine at night and at dawn, but a bright middle sky with the middle glow on top is over the ceiling.
    const tokens = { ...full(), '--color-sky-middle-1': '#5A3A48', '--color-sun-glow': '#C08A98' };
    expect(toneProblems(tokens).some((p) => p.includes('--color-sun-glow') && p.includes('% of the way'))).toBe(true);
  });

  test('the dawn rim light and the cloud underside warmth are held to their caps, and a strong one is named', () => {
    // As dark as the real dawn tones, so the caps (8% rim, 2.5% warmth) are what is under test.
    const dawn = { ...full(), '--color-ridge-end-far': '#31242E', '--color-ridge-end-back': '#2A2230', '--color-ridge-end-mid': '#211D28', '--color-cloud-end-underside': '#3A2A35' };
    expect(toneProblems(dawn)).toEqual([]);
    const stronger = (key: 'rim' | 'warmth', cap: number) => lightStrengths.map((s) => (s.to === 'end' ? { ...s, [key]: [0, cap] as const } : s));
    const rim = toneProblems(dawn, stronger('rim', 0.3)).join('\n');
    expect(rim).toContain('ridge rim light (--color-horizon-glow) at 30.0% over');
    expect(rim).not.toContain('warmth');
    const warmth = toneProblems(dawn, stronger('warmth', 0.3)).join('\n');
    expect(warmth).toContain('cloud underside warmth (--color-horizon-glow) at 30.0% over');
    expect(warmth).not.toContain('rim');
    // Between the states as well as at dawn: a cap that is too strong is already over the ceiling three quarters of the way.
    expect(rim).toContain('(75% of the way)');
  });

  test('the rim and the warmth are checked only over the tones they sit on', () => {
    // White light over a dawn tone as bright as the ceiling allows: named when it is a ridge with a rim or a cloud underside.
    const bright = (name: string) => toneProblems({ ...full(), [name]: '#46323D', '--color-horizon-glow': '#FFFFFF' }).join('\n');
    expect(bright('--color-ridge-end-mid')).toContain('ridge rim light');
    expect(bright('--color-ridge-end-front')).not.toContain('ridge rim light');
    expect(bright('--color-cloud-end-underside')).toContain('cloud underside warmth');
    expect(bright('--color-cloud-end-body')).not.toContain('cloud underside warmth');
  });

  test('a tone declared twice, or in a form the check cannot read, is reported; comments are ignored', () => {
    const css = '/* --color-sky-top-1: #ffffff; */\n--color-sky-top-1: #10141a;\n--color-sky-top-1: #181d25;\n--color-ridge-end-far: rgb(40 30 30);\n--color-ui: #fff;';
    expect(declarationProblems(css)).toEqual([
      '--color-sky-top-1 is declared 2 times',
      '--color-ridge-end-far is "rgb(40 30 30)", not a 6-digit hex colour the check can read',
    ]);
    expect(parseTokens(css)['--color-sky-top-1']).toBe('#181d25');
  });
});

test.describe('bad flags', () => {
  test('easterEgg true with cat false fails and names both flags', () => {
    expect(() => resolveFlags({ scenery: false, cat: false, easterEgg: true })).toThrow(/easterEgg.*cat|cat.*easterEgg/);
  });

  test('valid combinations pass and VERIFY_FLAGS_OFF forces everything off', () => {
    expect(resolveFlags({ scenery: true, cat: true, easterEgg: true })).toEqual({ scenery: true, cat: true, easterEgg: true });
    expect(resolveFlags({ scenery: false, cat: true, easterEgg: false })).toEqual({ scenery: false, cat: true, easterEgg: false });
    expect(resolveFlags({ scenery: true, cat: true, easterEgg: true }, true)).toEqual({ scenery: false, cat: false, easterEgg: false });
  });
});

test.describe('residue', () => {
  const off = { scenery: false, cat: false, easterEgg: false };

  test('data-cat-x in dist while cat is off fails, naming the file', () => {
    const failures = findResidue([{ path: 'dist/index.html', text: '<div data-cat-x="1"></div>' }], off);
    expect(failures).toHaveLength(1);
    expect(failures[0]).toContain('dist/index.html');
    expect(failures[0]).toContain('data-cat-x');
  });

  test('scenery and egg hooks are caught in CSS and JS too', () => {
    const files = [
      { path: 'dist/a.css', text: '[data-scenery-layer]{}' },
      { path: 'dist/b.js', text: 'el.dataset; "data-egg-room"' },
    ];
    expect(findResidue(files, off)).toHaveLength(2);
  });

  test('the cat grain filter id counts as cat residue', () => {
    const failures = findResidue([{ path: 'dist/index.html', text: '<filter id="cat-grain"></filter>' }], off);
    expect(failures).toHaveLength(1);
    expect(failures[0]).toContain('cat-grain');
    expect(findResidue([{ path: 'dist/index.html', text: 'cat-grain' }], { scenery: false, cat: true, easterEgg: false })).toEqual([]);
    // The shared colour token stays in the build with the flag off.
    expect(findResidue([{ path: 'dist/a.css', text: ':root{--color-cat-grain:#262a33}' }], off)).toEqual([]);
    expect(findResidue([{ path: 'dist/a.html', text: '<g filter="url(#cat-grain)">' }], off)).toHaveLength(1);
  });

  test('a flag that is on may keep its hooks; clean output passes', () => {
    expect(findResidue([{ path: 'x.html', text: 'data-cat-x' }], { scenery: false, cat: true, easterEgg: false })).toEqual([]);
    expect(findResidue([{ path: 'x.html', text: '<p data-motion="full">hi</p>' }], off)).toEqual([]);
  });
});

test.describe('files a flag leaves behind', () => {
  const none = { scenery: false, cat: false, easterEgg: false };

  test('a file named for a flag that is off fails, a flag that is on may keep it', () => {
    const files = ['dist/_astro/Cat.D8x3.css', 'dist/_astro/cat.abc123.js', 'dist/_astro/scenery.xyz.js', 'dist/_astro/EasterEgg.q1.css'];
    expect(flagFileProblems(files, none)).toHaveLength(4);
    expect(flagFileProblems(files, { scenery: true, cat: true, easterEgg: true })).toEqual([]);
    expect(flagFileProblems(files, { scenery: true, cat: true, easterEgg: false })).toHaveLength(1);
  });

  test('a hash or a word that merely contains "cat" is not the cat, but a camel-case name is', () => {
    const files = ['index.AbCatXyz.js', 'category.js', 'Catalog.css', 'locate.css', 'glossary/index.html', 'CATALOG.js'];
    expect(flagFileProblems(files, none)).toEqual([]);
    expect(flagFileProblems(['_astro/CatPurr.abc.js', '_astro/catSprite.svg', 'img/cat-moth.png'], none)).toHaveLength(3);
  });

  test('an audio file fails unless the cat or the egg is on', () => {
    const sound = ['dist/_astro/purr.D41.mp3', 'dist/audio/purr.OGG', 'dist/x.weba'];
    expect(flagFileProblems(sound, none)).toHaveLength(3);
    expect(flagFileProblems(sound, { ...none, cat: true })).toEqual([]);
    expect(flagFileProblems(sound, { ...none, easterEgg: true })).toEqual([]);
    // A .webm is usually video, so it is not treated as sound.
    expect(flagFileProblems(['dist/photo.png', 'dist/a.html', 'dist/clip.webm'], none)).toEqual([]);
  });
});

test.describe('source rules', () => {
  test('raw colors, z-index and stray @media widths fail with file:line', () => {
    expect(findRawColor('a.css', 'a {\n color: #fff;\n}')[0]).toContain('a.css:2:');
    expect(findRawColor('a.css', 'a { color: rgba(0,0,0,.5); }')).toHaveLength(1);
    expect(findRawZIndex('a.css', 'a { z-index: 5; }')).toHaveLength(1);
    expect(findBadMedia('a.css', '@media (max-width: 700px) { a {} }', [560, 1030])[0]).toContain('700px');
  });

  test('tokens, var(--z-*) and breakpoint widths pass', () => {
    expect(findRawColor('a.css', 'a { color: var(--color-text-primary); } a[href="#top"] {}')).toEqual([]);
    expect(findRawZIndex('a.css', 'a { z-index: var(--z-content); }')).toEqual([]);
    expect(findBadMedia('a.css', '@media (max-width: 560px) { a {} } @media (min-width: 1030px) { a {} }', [560, 1030])).toEqual([]);
  });
});

test.describe('image metadata', () => {
  test('a PNG with EXIF fails, naming the file; a clean PNG passes', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'verify-images-'));
    try {
      const blank = { create: { width: 8, height: 8, channels: 3 as const, background: '#336699' } };
      const dirty = join(dir, 'dirty.png');
      const clean = join(dir, 'clean.png');
      writeFileSync(dirty, await sharp(blank).withExif({ IFD0: { Copyright: 'someone' } }).png().toBuffer());
      writeFileSync(clean, await sharp(blank).png().toBuffer());
      const failures = await scanImages([dirty, clean]);
      expect(failures).toHaveLength(1);
      expect(failures[0]).toContain('dirty.png');
      expect(failures[0]).toContain('EXIF');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('XMP and EXIF are both reported', () => {
    expect(metadataFailures('x.png', { exif: new Uint8Array([1]), xmp: new Uint8Array([1]) })).toHaveLength(2);
    expect(metadataFailures('x.png', {})).toEqual([]);
  });
});

test.describe('no gitleaks', () => {
  test('a missing binary fails with the README pointer', () => {
    expect(findGitleaks('anywhere', () => false)).toBeNull();
    const failures = runGitleaks(join(tmpdir(), 'no-such-project-root'), ['src']);
    expect(failures).toHaveLength(1);
    expect(failures[0]).toContain('docs/DEVELOPMENT.md');
  });

  test('a secret in a scanned folder is reported; a clean folder passes', () => {
    const root = process.cwd();
    test.skip(!findGitleaks(root), 'gitleaks is not installed');
    const fixture = join('test-results', 'gitleaks-fixture');
    rmSync(join(root, fixture), { recursive: true, force: true });
    mkdirSync(join(root, fixture, 'leaky'), { recursive: true });
    mkdirSync(join(root, fixture, 'clean'), { recursive: true });
    // Built at run time so this file itself holds no secret-shaped string.
    const token = ['ghp', 'R8x2KqLmN4pTv7ZcW1yB9dFh3JgSa6UeO0Xi'].join('_');
    writeFileSync(join(root, fixture, 'leaky', 'config.txt'), `github_token = "${token}"\n`);
    writeFileSync(join(root, fixture, 'clean', 'notes.txt'), 'nothing secret here\n');
    try {
      const leaky = runGitleaks(root, [join(fixture, 'leaky')]);
      expect(leaky).toHaveLength(1);
      expect(leaky[0]).toContain('found secrets');
      expect(runGitleaks(root, [join(fixture, 'clean')])).toEqual([]);
    } finally {
      rmSync(join(root, fixture), { recursive: true, force: true });
    }
  });

  test('a present binary is found', () => {
    expect(findGitleaks('root', (p) => p.endsWith('gitleaks.exe'))).toMatch(/gitleaks\.exe$/);
  });
});

test.describe('verify report', () => {
  const suite = (statuses: string[]): PlaywrightSuite => ({
    suites: [
      {
        file: 'a.spec.ts',
        specs: statuses.map((status, i) => ({
          title: `t${i}`,
          tests: [{ results: status === 'none' ? [] : [{ status, error: status === 'passed' ? undefined : { message: `\u001b[31mbroke ${status}\u001b[39m` } }] }],
        })),
      },
    ],
  });

  test('only passed results are passes; failed, timedOut, interrupted, skipped and unrun fail', () => {
    const outcomes = collectOutcomes(suite(['passed', 'failed', 'timedOut', 'interrupted', 'skipped', 'none']));
    expect(outcomes.map((o) => Boolean(o.failure))).toEqual([false, true, true, true, true, true]);
    expect(outcomes[1]!.failure).toBe('broke failed');
    expect(outcomes[1]!.file).toBe('a.spec.ts');
  });

  test('a build with no pages is an error, not a vacuous pass', () => {
    const dir = mkdtempSync(join(tmpdir(), 'verify-empty-'));
    try {
      expect(() => listPages(dir)).toThrow(/no index\.html/);
      expect(() => listPages(join(dir, 'missing'))).toThrow(/does not exist/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('a NaN contrast cannot pass', () => {
    const image = { data: new Uint8Array([255, 255, 255]), width: 1, height: 1, channels: 3 };
    const failures = contrastFailures([{ text: 'Odd', color: [Number.NaN, 0, 0, 1], rect: { x: 0, y: 0, width: 1, height: 1 } }], image, '/');
    expect(failures).toHaveLength(1);
  });
});

test.describe('cat overlap', () => {
  const art = { left: 100, top: 100, right: 150, bottom: 150 };

  test('boxes that share only an edge do not overlap; a shared corner pixel does', () => {
    expect(overlaps(art, { left: 150, top: 100, right: 200, bottom: 150 })).toBe(false);
    expect(overlaps(art, { left: 100, top: 150, right: 150, bottom: 200 })).toBe(false);
    expect(overlaps(art, { left: 149, top: 149, right: 200, bottom: 200 })).toBe(true);
    expect(overlaps(art, { left: 0, top: 0, right: 99, bottom: 99 })).toBe(false);
  });

  test('a box inside the cat, around it, or crossing it overlaps', () => {
    expect(overlaps(art, { left: 110, top: 110, right: 120, bottom: 120 })).toBe(true);
    expect(overlaps(art, { left: 0, top: 0, right: 500, bottom: 500 })).toBe(true);
    expect(overlaps(art, { left: 140, top: 0, right: 160, bottom: 500 })).toBe(true);
  });

  test('text, a control and an avoided region under the cat are each named; clear ones are not', () => {
    const clear = { left: 300, top: 300, right: 400, bottom: 320 };
    expect(overlapProblems(art, { text: [clear], controls: [clear] })).toEqual([]);
    const found = overlapProblems(art, {
      text: [{ left: 120, top: 120, right: 200, bottom: 140 }, clear],
      controls: [{ left: 90, top: 90, right: 110, bottom: 110 }],
    });
    expect(found).toHaveLength(2);
    expect(found[0]).toMatch(/^text at 120,120 to 200,140 is under the cat at 100,100 to 150,150$/);
    expect(found[1]).toMatch(/control or avoided region at 90,90/);
  });
});

test.describe('the firefly exception', () => {
  const tokens = { '--color-firefly-core': '#FFE9A8', '--color-firefly-glow': '#FFC15E' };

  test('two warm bright tokens pass, and they are bright enough to need the exception', () => {
    expect(fireflyTokenProblems(tokens)).toEqual([]);
    for (const hex of Object.values(tokens)) expect(relativeLuminance(parseHex(hex))).toBeGreaterThan(luminanceCeiling);
  });

  test('a missing, cold or third firefly token is named', () => {
    expect(fireflyTokenProblems({ '--color-firefly-core': '#FFE9A8' })).toEqual(['--color-firefly-glow is missing from tokens.css']);
    expect(fireflyTokenProblems({ ...tokens, '--color-firefly-glow': '#5EC1FF' })).toEqual(['--color-firefly-glow (#5EC1FF) is not a warm colour']);
    expect(fireflyTokenProblems({ ...tokens, '--color-firefly-trail': '#FFFFFF' })).toEqual(['--color-firefly-trail is a firefly token that is not one of the two the exception allows']);
  });

  test('the exception covers nothing else: a bright sky, cloud or ridge tone still fails the ceiling', () => {
    const base: Record<string, string> = {};
    for (const state of ['top', 'middle', 'end']) {
      for (const n of [1, 2, 3]) base[`--color-sky-${state}-${n}`] = '#1A1F28';
      for (const tone of ['top', 'body', 'underside']) base[`--color-cloud-${state}-${tone}`] = '#1A1F28';
      for (const part of ['far', 'back', 'mid', 'front', 'texture', 'mid-trees', 'front-trees']) base[`--color-ridge-${state}-${part}`] = '#1A1F28';
    }
    Object.assign(base, { '--color-horizon-glow': '#E8AAB4', '--color-sun-glow': '#6A4250', '--color-sun-rim': '#2E2630', '--color-sun-disk': '#4A3039', '--color-dawn-fallback-1': '#161B22', '--color-dawn-fallback-2': '#211F2A', '--color-dawn-fallback-3': '#34252F' });
    expect(toneProblems({ ...base, ...tokens })).toEqual([]);
    for (const name of ['--color-sky-top-1', '--color-cloud-end-top', '--color-ridge-middle-front-trees']) {
      expect(toneProblems({ ...base, ...tokens, [name]: '#FFE9A8' }).join('\n'), name).toContain(name);
    }
  });

  test('more than twelve fireflies, a core over 4px or a glow over 12px is named', () => {
    const ok = { core: 4, glow: 11 };
    expect(fireflySizeProblems(Array(12).fill(ok))).toEqual([]);
    expect(fireflySizeProblems(Array(13).fill(ok))).toEqual(['13 fireflies, over the limit of 12']);
    expect(fireflySizeProblems([ok, { core: 5, glow: 11 }])).toEqual(['firefly 2 has a core of 5px, over 4px']);
    expect(fireflySizeProblems([{ core: 4, glow: 13 }])).toEqual(['firefly 1 has a glow of 13px, over 12px']);
  });
});

test.describe('the launch run', () => {
  test('a [TAL: …] placeholder in a page fails, naming the page and how it starts; clean pages pass', () => {
    const long = `[TAL: ${'a long instruction '.repeat(6)}]`;
    const problems = placeholderProblems([
      { path: 'dist/about/index.html', text: `<p>${long}</p><p>[TAL: short]</p>` },
      { path: 'dist/index.html', text: '<p>All three projects are about one fictional company.</p>' },
    ]);
    expect(problems).toHaveLength(2);
    expect(problems[0]).toContain('dist/about/index.html');
    expect(problems[0]).toContain('…');
    expect(problems[1]).toContain('[TAL: short]');
    expect(placeholderProblems([{ path: 'dist/index.html', text: '<p>[not a placeholder] and TAL: nor this</p>' }])).toEqual([]);
  });

  test('a placeholder in another case or spacing, or over several lines, is still found, and its excerpt is one line', () => {
    const problems = placeholderProblems([{ path: 'dist/a.html', text: '[tal: lower] [ TAL : spaced ] [TAL:\n  split\n  over lines]' }]);
    expect(problems).toHaveLength(3);
    expect(problems[2]).toContain('[TAL: split over lines]');
    expect(problems.every((p) => !p.includes('\n'))).toBe(true);
  });

  test('the option is --launch and nothing else: a mistyped one is an error, not a plain run', () => {
    expect(launchRequested([])).toBe(false);
    expect(launchRequested(['--launch'])).toBe(true);
    expect(() => launchRequested(['--lauch'])).toThrow(/--lauch/);
    expect(() => launchRequested(['--launch', 'extra'])).toThrow(/extra/);
  });

  test('a file named for a placeholder fails; the real photo and other names do not', () => {
    expect(placeholderFileProblems(['_astro/about-photo-placeholder.DkE2.webp', 'og.png'])).toHaveLength(1);
    expect(placeholderFileProblems(['_astro/about-photo.DkE2.webp', 'placeholders/photo.webp'])).toEqual([]);
    // Only images count: a script or style that happens to have the word in its name does not.
    expect(placeholderFileProblems(['_astro/Placeholder.abc.js', '_astro/input-placeholder.css'])).toEqual([]);
  });

  test('an empty audio file fails; a real clip, an empty non-audio file and no audio at all pass', () => {
    expect(emptyAudioProblems([{ path: '_astro/purr.B_SY.mp3', size: 0 }])).toHaveLength(1);
    expect(emptyAudioProblems([{ path: '_astro/purr.B_SY.mp3', size: 48_000 }])).toEqual([]);
    expect(emptyAudioProblems([{ path: '_astro/empty.txt', size: 0 }])).toEqual([]);
    expect(emptyAudioProblems([])).toEqual([]);
  });

  const row = (item: string, date: string, notes: string) => `| ${item} | how | ${date} | ${notes} |`;
  const filled = checklistItems.map(({ name }) => row(name, '2026-11-20', 'iPhone 15, Pixel 8')).join('\n');
  const header = '| Launch-bar item | How it is checked | Date | Devices / notes |\n| --- | --- | --- | --- |\n';

  test('a missing checklist fails', () => {
    expect(checklistProblems(null)).toHaveLength(1);
  });

  test('a filled checklist passes, whatever the case of the item names and the line endings', () => {
    expect(checklistProblems(`${header}${filled}\n`)).toEqual([]);
    expect(checklistProblems(`# Launch\n\n${header}${filled.toUpperCase()}\n`.replaceAll('\n', '\r\n'))).toEqual([]);
  });

  test('an impossible date, filler notes, a duplicate row and a row in bold are each handled', () => {
    const base = checklistItems.map(({ name }) => row(name, '2026-11-20', 'iPhone 15')).join('\n');
    const withRow = (find: string, replace: string) => `${header}${base.replace(find, replace)}\n`;
    expect(checklistProblems(withRow('| verify passes | how | 2026-11-20 |', '| verify passes | how | 2026-13-45 |'))).toHaveLength(1);
    expect(checklistProblems(withRow('| verify passes | how | 2026-11-20 |', '| verify passes | how | 2026-02-30 |'))).toHaveLength(1);
    for (const notes of ['-', 'TBD', 'todo', '...']) {
      expect(checklistProblems(withRow('| text contrast | how | 2026-11-20 | iPhone 15 |', `| text contrast | how | 2026-11-20 | ${notes} |`)), notes).toHaveLength(1);
    }
    expect(checklistProblems(`${header}${base}\n${row('Verify passes', '2026-11-21', 'laptop')}\n`)).toEqual([expect.stringContaining('more than one row for "verify passes"')]);
    expect(checklistProblems(withRow('| verify passes |', '| **Verify passes** |'))).toEqual([]);
    expect(checklistProblems(withRow('| real phones |', '| `Real phones` |'))).toEqual([]);
    // Every failure says what to do.
    expect(checklistProblems(`${header}${base.split('\n').slice(1).join('\n')}\n`)[0]).toContain('add it to the table');
  });

  test('a blank date, a malformed date, blank notes and a missing row each fail, naming the row', () => {
    const rows = checklistItems.map(({ name }, i) => row(name, i === 0 ? '' : i === 1 ? '20 Nov' : '2026-11-20', i === 2 ? '' : 'iPhone'));
    const problems = checklistProblems(`${header}${rows.slice(0, 8).join('\n')}\n`);
    expect(problems).toHaveLength(4);
    expect(problems.some((p) => p.includes('projects confirmed') && p.includes('no date'))).toBe(true);
    expect(problems.some((p) => p.includes('NIST repo ready') && p.includes('no date'))).toBe(true);
    expect(problems.some((p) => p.includes('verify passes') && p.includes('no devices'))).toBe(true);
    expect(problems.some((p) => p.includes('demo matches the live tool') && p.includes('no row'))).toBe(true);
  });

  test('launchProblems reads a build and a checklist: a bad build and a blank checklist fail, a clean pair passes, an empty build cannot be checked', () => {
    const dir = mkdtempSync(join(tmpdir(), 'launch-'));
    const make = (name: string, files: Record<string, string | Buffer>) => {
      const dist = join(dir, name);
      mkdirSync(dist, { recursive: true });
      for (const [path, body] of Object.entries(files)) {
        mkdirSync(join(dist, path, '..'), { recursive: true });
        writeFileSync(join(dist, path), body);
      }
      return dist;
    };
    try {
      const checklist = join(dir, 'checklist.md');
      const header = '| Launch-bar item | How | Date | Devices / notes |\n| --- | --- | --- | --- |\n';
      const blank = checklistItems.map(({ name }) => `| ${name} | how | | |`).join('\n');
      const full = checklistItems.map(({ name }) => `| ${name} | how | 2026-11-20 | Pixel 8 |`).join('\n');
      const bad = make('bad', { 'index.html': '<p>[TAL: company name]</p>', '_astro/about-photo-placeholder.abc.webp': 'x', '_astro/purr.abc.mp3': Buffer.alloc(0) });
      writeFileSync(checklist, header + blank);
      const failing = launchProblems({ dist: bad, checklist });
      expect(failing.content).toHaveLength(3);
      expect(failing.checklist.length).toBeGreaterThan(0);
      const clean = make('clean', { 'index.html': '<p>Hello</p>', '_astro/about-photo.abc.webp': 'x', '_astro/purr.abc.mp3': Buffer.from('audio') });
      writeFileSync(checklist, header + full);
      expect(launchProblems({ dist: clean, checklist })).toEqual({ content: [], checklist: [] });
      expect(launchProblems({ dist: make('empty', {}), checklist }).content).toEqual([expect.stringContaining('no .html page')]);
      expect(launchProblems({ dist: clean, checklist: join(dir, 'missing.md') }).checklist).toEqual([expect.stringContaining('is missing')]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('the checklist file in the repo lists every required item (blank until Tal fills it in)', () => {
    const text = readFileSync(checklistPath(process.cwd()), 'utf8');
    const problems = checklistProblems(text);
    expect(problems.some((p) => p.includes('no row'))).toBe(false);
    // Blank today; once Tal has filled it in this stops holding, and that is the point.
    expect(problems.length === 0 || problems.every((p) => /no date|no devices/.test(p))).toBe(true);
  });
});
