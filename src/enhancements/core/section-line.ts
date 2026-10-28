// The arithmetic behind the section observer, kept free of the DOM so tests can import it.

const clamp = (value: number) => Math.min(1, Math.max(0, value));

// How far down the viewport the "current section" line sits. It is 40% of the way down, and over the
// last viewport of scrolling it slides to the bottom edge, so a short last section (the footer) is
// reached before the page runs out and no section is ever skipped. `remaining` is how many pixels of
// scrolling are left and `scrolled` how many are behind; the slide also waits for the first scroll, so a
// short page starts on its first section. Both measures only grow the line as the reader goes down, so
// the line's place on the page never moves backwards.
export function referenceLine(viewportHeight: number, remaining: number, scrolled: number): number {
  const base = viewportHeight * 0.4;
  if (viewportHeight <= 0) return base;
  const total = scrolled + remaining;
  const progress = total > 0 ? clamp(scrolled / total) : 0;
  return base + (viewportHeight - base) * Math.min(clamp(1 - remaining / viewportHeight), progress);
}

// The index of the last section whose top is at or above the line; the first one when none is.
export function pickSection(tops: readonly number[], line: number): number {
  let picked = 0;
  for (let i = 0; i < tops.length; i++) if (tops[i]! <= line) picked = i;
  return picked;
}
