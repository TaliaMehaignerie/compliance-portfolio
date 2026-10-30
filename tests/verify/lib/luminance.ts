// The scenery must stay dark enough that `text-muted` keeps 4.5:1 on whatever sits behind it. The
// ceiling is the relative luminance at which that stops being true (see DESIGN.md, "Pink stays very
// faint"). Light effects laid over another tone (the horizon glow, the sun's glow, the dawn rim light on the
// ridge crests, the warmth on the cloud undersides) are checked as the browser composites them: in sRGB,
// channel by channel, and at points between the scroll states too, because there the effect's opacity and
// the tone under it change together.

export type Rgb = readonly [number, number, number];

export const luminanceCeiling = 0.0399;

export function parseHex(hex: string): Rgb {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(`not a 6-digit hex colour: ${hex}`);
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const linear = (channel: number) => {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

export function relativeLuminance([r, g, b]: Rgb): number {
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

// `over` laid on `under` at `alpha` (0 to 1), blended in sRGB the way a browser does.
export function blend(over: Rgb, under: Rgb, alpha: number): Rgb {
  const mix = (o: number, u: number) => Math.round(u * (1 - alpha) + o * alpha);
  return [mix(over[0], under[0]), mix(over[1], under[1]), mix(over[2], under[2])];
}

const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

// `--name: #hex;` declarations, by name (a later declaration wins, as in CSS).
export function parseTokens(css: string): Record<string, string> {
  const tokens: Record<string, string> = {};
  for (const m of stripComments(css).matchAll(/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) tokens[m[1]!] = m[2]!;
  return tokens;
}

export const states = ['top', 'middle', 'end'] as const;
const skyStops = ['1', '2', '3'];
const cloudTones = ['top', 'body', 'underside'];
const ridgeParts = ['far', 'back', 'mid', 'front', 'texture', 'mid-trees', 'front-trees'];

// Every scenery tone the design defines: the full set must be there and checked, so a deleted or
// renamed token is a failure rather than a silently smaller check.
export const expectedTones: string[] = [
  ...states.flatMap((state) => [
    ...skyStops.map((n) => `--color-sky-${state}-${n}`),
    ...cloudTones.map((tone) => `--color-cloud-${state}-${tone}`),
    ...ridgeParts.map((part) => `--color-ridge-${state}-${part}`),
  ]),
  '--color-sun-rim',
  '--color-sun-disk',
  '--color-dawn-fallback-1',
  '--color-dawn-fallback-2',
  '--color-dawn-fallback-3',
];

const isSceneryTone = (name: string) => /^--color-(?:(?:sky|cloud|ridge)-[\w-]+|sun-rim|sun-disk|dawn-fallback-\d)$/.test(name);

// A scenery tone declared twice, or in any form but a 6-digit hex, would be read wrongly or not at all.
export function declarationProblems(css: string): string[] {
  const seen = new Map<string, string[]>();
  for (const m of stripComments(css).matchAll(/(--color-[\w-]+)\s*:\s*([^;]+);/g)) {
    if (!isSceneryTone(m[1]!)) continue;
    seen.set(m[1]!, [...(seen.get(m[1]!) ?? []), m[2]!.trim()]);
  }
  const problems: string[] = [];
  for (const [name, values] of seen) {
    if (values.length > 1) problems.push(`${name} is declared ${values.length} times`);
    for (const value of values) if (!/^#[0-9a-fA-F]{6}$/.test(value)) problems.push(`${name} is "${value}", not a 6-digit hex colour the check can read`);
  }
  return problems;
}

// How strong each light effect is at the start and end of each half of the page, as Scenery.astro sets
// it: the sun's glow is 0, 10% and 14% at night, middle and dawn; the horizon glow is 0, 0 and 6%; the
// ridge rim light is 0, 0 and 8% and the cloud underside warmth 0, 0 and 2.5%. These last two are the caps
// set so every blended tone stays under the ceiling. scenery.spec.ts pins the same numbers against the
// real CSS, so the two cannot drift apart unseen.
export type Strength = readonly [number, number];
export type LightSegment = { from: (typeof states)[number]; to: (typeof states)[number]; sun: Strength; horizon: Strength; rim: Strength; warmth: Strength };
export const lightStrengths: readonly LightSegment[] = [
  { from: 'top', to: 'middle', sun: [0, 0.1], horizon: [0, 0], rim: [0, 0], warmth: [0, 0] },
  { from: 'middle', to: 'end', sun: [0.1, 0.14], horizon: [0, 0.06], rim: [0, 0.08], warmth: [0, 0.025] },
];

const lerp = (a: Rgb, b: Rgb, w: number): Rgb => [Math.round(a[0] + (b[0] - a[0]) * w), Math.round(a[1] + (b[1] - a[1]) * w), Math.round(a[2] + (b[2] - a[2]) * w)];

// The effects, each a light token laid over the tones of one or more families. The horizon glow is the
// same token whether it is the sky's radial, a ridge's rim or a cloud's warmth; the label says which.
const effects = {
  sun: { label: 'sun glow', token: '--color-sun-glow' },
  horizon: { label: 'horizon glow', token: '--color-horizon-glow' },
  rim: { label: 'ridge rim light', token: '--color-horizon-glow' },
  warmth: { label: 'cloud underside warmth', token: '--color-horizon-glow' },
} as const;

// What each effect sits on: the sun's glow over the sky and every cloud tone, the horizon glow over the
// sky, the rim over the far, back and mid ridges (it is clipped to the ridge, so these are the tones under
// it) and the warmth over the cloud undersides.
const under: { names: ((state: string) => string)[]; effects: (keyof typeof effects)[] }[] = [
  { names: skyStops.map((n) => (state: string) => `--color-sky-${state}-${n}`), effects: ['sun', 'horizon'] },
  { names: cloudTones.map((t) => (state: string) => `--color-cloud-${state}-${t}`), effects: ['sun'] },
  { names: ['far', 'back', 'mid'].map((p) => (state: string) => `--color-ridge-${state}-${p}`), effects: ['rim'] },
  { names: [(state: string) => `--color-cloud-${state}-underside`], effects: ['warmth'] },
];

// One readable string per problem; an empty array means every tone and every light blend is under the ceiling.
export function toneProblems(tokens: Record<string, string>, segments: readonly LightSegment[] = lightStrengths): string[] {
  const problems: string[] = [];
  for (const name of expectedTones) {
    if (!tokens[name]) problems.push(`${name} is missing from tokens.css`);
  }
  for (const name of Object.keys(tokens).filter(isSceneryTone)) {
    const l = relativeLuminance(parseHex(tokens[name]!));
    if (l > luminanceCeiling) problems.push(`${name} (${tokens[name]}) has luminance ${l.toFixed(4)}, over ${luminanceCeiling}`);
  }
  const have = (name: string) => (tokens[name] ? parseHex(tokens[name]!) : undefined);
  for (const token of new Set(Object.values(effects).map((e) => e.token))) {
    if (!have(token)) problems.push(`${token} is missing from tokens.css`);
  }

  // Each effect over what it sits on, across each half of the page.
  const reported = new Set<string>();
  for (const segment of segments) {
    for (const family of under) {
      for (const nameOf of family.names) {
        const from = have(nameOf(segment.from));
        const to = have(nameOf(segment.to));
        if (!from || !to) continue;
        for (const w of [0, 0.25, 0.5, 0.75, 1]) {
          const tone = lerp(from, to, w);
          for (const key of family.effects) {
            const light = have(effects[key].token);
            const alpha = segment[key][0] + (segment[key][1] - segment[key][0]) * w;
            if (!light || alpha === 0) continue;
            const l = relativeLuminance(blend(light, tone, alpha));
            if (l > luminanceCeiling) {
              const message = `${effects[key].label} (${effects[key].token}) at ${(alpha * 100).toFixed(1)}% over ${nameOf(segment.from)} to ${nameOf(segment.to)} (${Math.round(w * 100)}% of the way) blends to luminance ${l.toFixed(4)}, over ${luminanceCeiling}`;
              if (!reported.has(message)) {
                reported.add(message);
                problems.push(message);
              }
            }
          }
        }
      }
    }
  }
  return problems;
}

// The one exception to the ceiling: the fireflies. Their two colours are the only scenery tones allowed to be
// brighter than the ceiling, and only because each firefly is a point of at most 4px with a glow of at most
// 12px, at most twelve on screen, always in a side gutter clear of text (DESIGN.md, "Fireflies"). The tokens
// are named so that `isSceneryTone` never reads them as a sky, cloud or ridge tone; this makes sure there are
// exactly these two, warm, and no third bright token under a firefly name.
export const fireflyTokens = ['--color-firefly-core', '--color-firefly-glow'];
export const fireflyLimits = { core: 4, glow: 12, count: 12 };

export function fireflyTokenProblems(tokens: Record<string, string>): string[] {
  const problems: string[] = [];
  for (const name of fireflyTokens) {
    const hex = tokens[name];
    if (!hex) {
      problems.push(`${name} is missing from tokens.css`);
      continue;
    }
    const [r, g, b] = parseHex(hex);
    // Warm: red leads, then green, then blue, with a clear gap between red and blue.
    if (!(r >= g && g >= b && r - b >= 48)) problems.push(`${name} (${hex}) is not a warm colour`);
  }
  for (const name of Object.keys(tokens).filter((n) => /firefly/.test(n) && !fireflyTokens.includes(n))) {
    problems.push(`${name} is a firefly token that is not one of the two the exception allows`);
  }
  return problems;
}

// What the built page measures for each firefly: its core's size and its glow's reach beyond it, in px.
export type FireflyMeasure = { core: number; glow: number };

export function fireflySizeProblems(measured: readonly FireflyMeasure[]): string[] {
  const problems: string[] = [];
  if (measured.length > fireflyLimits.count) problems.push(`${measured.length} fireflies, over the limit of ${fireflyLimits.count}`);
  for (const [i, m] of measured.entries()) {
    if (m.core > fireflyLimits.core) problems.push(`firefly ${i + 1} has a core of ${m.core}px, over ${fireflyLimits.core}px`);
    if (m.glow > fireflyLimits.glow) problems.push(`firefly ${i + 1} has a glow of ${m.glow}px, over ${fireflyLimits.glow}px`);
  }
  return problems;
}
