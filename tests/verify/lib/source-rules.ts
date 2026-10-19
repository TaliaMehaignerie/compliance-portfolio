// Source scans. Each check takes a file's name and text and returns "file:line: problem" strings.

function lineOf(text: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index; i++) if (text.charCodeAt(i) === 10) line++;
  return line;
}

function scan(file: string, text: string, pattern: RegExp, describe: (match: string) => string): string[] {
  return [...text.matchAll(pattern)].map((m) => `${file}:${lineOf(text, m.index)}: ${describe(m[0])}`);
}

// Keeps only the contents of <style> blocks, blanking everything else but keeping line numbers.
function styleBlocksOnly(text: string): string {
  const blank = (s: string) => s.replace(/[^\n]/g, ' ');
  let out = '';
  let last = 0;
  for (const m of text.matchAll(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi)) {
    out += blank(text.slice(last, m.index + m[1]!.length)) + m[2]!;
    last = m.index + m[1]!.length + m[2]!.length;
  }
  return out + blank(text.slice(last));
}

// A root-relative link starts with a single `/`: it ignores `base` and breaks under a subpath.
export function findRootRelative(file: string, text: string): string[] {
  const attribute = /\b(?:href|src|action|poster)\s*[:=]\s*["'`]\/(?!\/)/g;
  const cssUrl = /(?<![\w$.-])url\(\s*["']?\/(?!\/)/g;
  const found = scan(file, text, attribute, (m) => `root-relative link \`${m}\`; build it with url() from src/config/url.ts`);
  if (file.endsWith('.css')) {
    found.push(...scan(file, text, cssUrl, (m) => `root-relative \`${m}\`; it ignores base`));
  } else if (file.endsWith('.astro')) {
    found.push(...scan(file, styleBlocksOnly(text), cssUrl, (m) => `root-relative \`${m}\`; it ignores base`));
  }
  return found;
}

export function findRawColor(file: string, text: string): string[] {
  const hex = /(?<![\w&/])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi;
  const fn = /\b(?:rgba?|hsla?)\(/gi;
  return [
    ...scan(file, text, hex, (m) => `raw color \`${m}\`; use a token from tokens.css`),
    ...scan(file, text, fn, (m) => `raw color \`${m}\`; use a token from tokens.css`),
  ];
}

export function findRawZIndex(file: string, text: string): string[] {
  return scan(file, text, /z-index\s*:(?!\s*var\()/gi, () => 'raw z-index; use a --z-* token from tokens.css');
}

export function findBadMedia(file: string, text: string, allowed: readonly number[]): string[] {
  const found: string[] = [];
  for (const query of text.matchAll(/@media([^{]*)\{/g)) {
    for (const px of query[1]!.matchAll(/(\d+(?:\.\d+)?)px/g)) {
      if (!allowed.includes(Number(px[1]))) {
        found.push(`${file}:${lineOf(text, query.index)}: @media ${px[1]}px is not in breakpoints.ts (${allowed.join(', ')})`);
      }
    }
  }
  return found;
}
