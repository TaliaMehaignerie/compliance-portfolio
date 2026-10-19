// WCAG contrast over sampled screenshot pixels.

export type RGB = readonly [number, number, number];
export type RGBA = readonly [number, number, number, number];
export type Rect = { x: number; y: number; width: number; height: number };
export type RawImage = { data: Uint8Array; width: number; height: number; channels: number };
export type TextSample = { text: string; color: RGBA; rect: Rect };

export const minContrast = 4.5;

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function luminance([r, g, b]: RGB): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: RGB, b: RGB): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

// Straight alpha compositing of a text color over an opaque background.
export function composite([r, g, b, a]: RGBA, bg: RGB): RGB {
  return [r * a + bg[0] * (1 - a), g * a + bg[1] * (1 - a), b * a + bg[2] * (1 - a)];
}

// The lowest contrast between the text color and any pixel under the rect (null: rect is off-image).
export function worstContrast(color: RGBA, image: RawImage, rect: Rect): number | null {
  const x0 = Math.max(0, Math.floor(rect.x));
  const y0 = Math.max(0, Math.floor(rect.y));
  const x1 = Math.min(image.width, Math.ceil(rect.x + rect.width));
  const y1 = Math.min(image.height, Math.ceil(rect.y + rect.height));
  if (x1 <= x0 || y1 <= y0) return null;
  let worst = Infinity;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const at = (y * image.width + x) * image.channels;
      const bg: RGB = [image.data[at]!, image.data[at + 1]!, image.data[at + 2]!];
      worst = Math.min(worst, contrastRatio(composite(color, bg), bg));
    }
  }
  return worst;
}

export function contrastFailures(samples: TextSample[], image: RawImage, context: string): string[] {
  const failures: string[] = [];
  for (const sample of samples) {
    const ratio = worstContrast(sample.color, image, sample.rect);
    // `!(ratio >= min)` also catches NaN, which would otherwise pass a `<` comparison.
    if (ratio !== null && !(ratio >= minContrast)) {
      failures.push(`${context}: "${sample.text}" has contrast ${ratio.toFixed(2)}:1, needs ${minContrast}:1`);
    }
  }
  return failures;
}
