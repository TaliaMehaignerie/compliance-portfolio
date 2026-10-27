// The scenery must stay dark enough that `text-muted` keeps 4.5:1 on whatever sits behind it. The
// ceiling is the relative luminance at which that stops being true (see DESIGN.md, "Pink stays very
// faint"). Light effects laid over another tone (the horizon glow, the sun's glow) are checked as the
// browser composites them: in sRGB, channel by channel, and at points between the scroll states too,
// because there the glow's opacity and the tone under it change together.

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
const ridgeParts = ['far', 'back', 'mid', 'front', 'texture'];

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
// it: the sun's glow is 0, 10% and 14% at night, middle and dawn; the horizon glow is 0, 0 and 6%.
// scenery.spec.ts pins the same numbers against the real CSS, so the two cannot drift apart unseen.
const segments = [
  { from: 'top', to: 'middle', sun: [0, 0.1], horizon: [0, 0] },
  { from: 'middle', to: 'end', sun: [0.1, 0.14], horizon: [0, 0.06] },
] as const;

const lerp = (a: Rgb, b: Rgb, w: number): Rgb => [Math.round(a[0] + (b[0] - a[0]) * w), Math.round(a[1] + (b[1] - a[1]) * w), Math.round(a[2] + (b[2] - a[2]) * w)];

// One readable string per problem; an empty array means every tone and every glow blend is under the ceiling.
export function toneProblems(tokens: Record<string, string>): string[] {
  const problems: string[] = [];
  for (const name of expectedTones) {
    if (!tokens[name]) problems.push(`${name} is missing from tokens.css`);
  }
  for (const name of Object.keys(tokens).filter(isSceneryTone)) {
    const l = relativeLuminance(parseHex(tokens[name]!));
    if (l > luminanceCeiling) problems.push(`${name} (${tokens[name]}) has luminance ${l.toFixed(4)}, over ${luminanceCeiling}`);
  }
  const have = (name: string) => (tokens[name] ? parseHex(tokens[name]!) : undefined);
  const sunGlow = have('--color-sun-glow');
  const horizonGlow = have('--color-horizon-glow');
  if (!sunGlow) problems.push('--color-sun-glow is missing from tokens.css');
  if (!horizonGlow) problems.push('--color-horizon-glow is missing from tokens.css');

  // The glows over what they sit on, across each half of the page: the sun's over sky and clouds, the
  // horizon's over the sky.
  const under = [
    { label: 'sky', names: skyStops.map((n) => (state: string) => `--color-sky-${state}-${n}`), horizon: true },
    { label: 'cloud', names: cloudTones.map((t) => (state: string) => `--color-cloud-${state}-${t}`), horizon: false },
  ];
  const reported = new Set<string>();
  for (const segment of segments) {
    for (const family of under) {
      for (const nameOf of family.names) {
        const from = have(nameOf(segment.from));
        const to = have(nameOf(segment.to));
        if (!from || !to) continue;
        for (const w of [0, 0.25, 0.5, 0.75, 1]) {
          const tone = lerp(from, to, w);
          const effects = [
            sunGlow && { name: '--color-sun-glow', light: sunGlow, alpha: segment.sun[0] + (segment.sun[1] - segment.sun[0]) * w },
            family.horizon && horizonGlow && { name: '--color-horizon-glow', light: horizonGlow, alpha: segment.horizon[0] + (segment.horizon[1] - segment.horizon[0]) * w },
          ];
          for (const effect of effects) {
            if (!effect || effect.alpha === 0) continue;
            const l = relativeLuminance(blend(effect.light, tone, effect.alpha));
            if (l > luminanceCeiling) {
              const message = `${effect.name} at ${(effect.alpha * 100).toFixed(1)}% over ${nameOf(segment.from)} to ${nameOf(segment.to)} (${Math.round(w * 100)}% of the way) blends to luminance ${l.toFixed(4)}, over ${luminanceCeiling}`;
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
