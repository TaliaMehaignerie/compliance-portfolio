// Why a sticky element would stop sticking, or be clipped. `position: sticky` follows the nearest
// ancestor that scrolls, so an ancestor with `overflow` other than visible/clip makes it stick to
// that box instead of the page; `transform`, `filter`, `will-change` and `contain` each start a new
// containing block or stacking context that breaks the same rule for fixed and layered pieces.

import type { Page } from '@playwright/test';

export type AncestorStyle = {
  label: string; // for the message, e.g. "div.page"
  transform: string;
  filter: string;
  willChange: string;
  contain: string;
  overflowX: string;
  overflowY: string;
};

// The overflow values that do not make a box scroll or clip its sticky descendants.
const nonScrolling = new Set(['visible', 'clip']);

// One readable string per problem; an empty array means the chain is clean.
export function ancestorProblems(chain: readonly AncestorStyle[]): string[] {
  const problems: string[] = [];
  for (const a of chain) {
    if (a.transform !== 'none') problems.push(`${a.label} has transform: ${a.transform}`);
    if (a.filter !== 'none') problems.push(`${a.label} has filter: ${a.filter}`);
    if (a.willChange !== 'auto') problems.push(`${a.label} has will-change: ${a.willChange}`);
    if (a.contain !== 'none') problems.push(`${a.label} has contain: ${a.contain}`);
    if (!nonScrolling.has(a.overflowX)) problems.push(`${a.label} has overflow-x: ${a.overflowX}`);
    if (!nonScrolling.has(a.overflowY)) problems.push(`${a.label} has overflow-y: ${a.overflowY}`);
  }
  return problems;
}

// The piece's top edge at each sampled scroll position must stay at the sticky line. `what` names the
// piece in the message (the demo's stage, the pinned cat).
export function stickyShifts(tops: readonly number[], line: number, tolerance = 1, what = 'the stage'): string[] {
  return tops.flatMap((top, i) =>
    Math.abs(top - line) > tolerance ? [`sample ${i + 1}: ${what} is at ${Math.round(top)}px, not at its sticky line of ${line}px`] : [],
  );
}

// Every ancestor of the element `selector` names, up to <html>, with the styles above, read in the page.
export async function ancestorChain(page: Page, selector: string): Promise<AncestorStyle[]> {
  return page.evaluate((target): AncestorStyle[] => {
    const out: AncestorStyle[] = [];
    for (let el = document.querySelector(target)!.parentElement; el; el = el.parentElement) {
      const s = getComputedStyle(el);
      const cls = el.classList[0] ? `.${el.classList[0]}` : '';
      out.push({
        label: `<${el.tagName.toLowerCase()}${cls}>`,
        transform: s.transform,
        filter: s.filter,
        willChange: s.willChange,
        contain: s.contain,
        overflowX: s.overflowX,
        overflowY: s.overflowY,
      });
    }
    return out;
  }, selector);
}
