// Which beat the reader's scroll position selects. `scrolled` is how far the demo's top has passed
// the stage's sticky line, and `range` is the distance the stage can travel (the demo's height minus
// the stage's). Before the stage sticks `scrolled` is negative (beat 0); past the end it is more than
// `range` (the last beat). No layout, no DOM: this is the whole rule.
export function beatIndex(scrolled: number, range: number, count: number): number {
  if (count < 1 || !(range > 0)) return 0;
  return Math.min(count - 1, Math.max(0, Math.floor((scrolled / range) * count)));
}
