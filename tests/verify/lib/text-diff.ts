// Visible-text comparison: JS on vs JS off, default build vs all-flags-off build.

export function normalizeText(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

// Longest-common-subsequence diff; returns lines only in `a` and only in `b`, in order.
export function diffLines(a: string[], b: string[]): { onlyA: string[]; onlyB: string[] } {
  const cols = b.length + 1;
  const table = new Uint32Array((a.length + 1) * cols);
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i * cols + j] =
        a[i] === b[j] ? table[(i + 1) * cols + j + 1]! + 1 : Math.max(table[(i + 1) * cols + j]!, table[i * cols + j + 1]!);
    }
  }
  const onlyA: string[] = [];
  const onlyB: string[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
    } else if (table[(i + 1) * cols + j]! >= table[i * cols + j + 1]!) {
      onlyA.push(a[i++]!);
    } else {
      onlyB.push(b[j++]!);
    }
  }
  while (i < a.length) onlyA.push(a[i++]!);
  while (j < b.length) onlyB.push(b[j++]!);
  return { onlyA, onlyB };
}

export function textDifferences(context: string, labelA: string, a: string, labelB: string, b: string): string[] {
  const { onlyA, onlyB } = diffLines(normalizeText(a), normalizeText(b));
  return [
    ...onlyA.map((line) => `${context}: only in ${labelA}: "${line}"`),
    ...onlyB.map((line) => `${context}: only in ${labelB}: "${line}"`),
  ];
}
