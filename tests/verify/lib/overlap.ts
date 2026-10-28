import type { Page } from '@playwright/test';

// What a flourish must not cover: visible text, anything the reader can press or follow, and the regions
// marked `data-avoid`. The collector runs in the page and skips the cat and the scenery themselves.

export type Box = { left: number; top: number; right: number; bottom: number };

// Boxes that only touch along an edge do not overlap.
export const overlaps = (a: Box, b: Box): boolean => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

export type Blockers = { text: Box[]; controls: Box[] };

export async function collectBlockers(page: Page): Promise<Blockers> {
  return page.evaluate(() => {
    const rect = (r: DOMRect) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
    const text: ReturnType<typeof rect>[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const parent = n.parentElement!;
      if (!n.textContent!.trim() || parent.closest('[data-cat-root], [data-scenery-root], script, style, noscript')) continue;
      if (!parent.checkVisibility({ checkVisibilityCSS: true })) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) if (r.width > 0 && r.height > 0) text.push(rect(r));
    }
    const controls = [...document.querySelectorAll('a, button, input, select, textarea, summary, [tabindex], [data-avoid]')]
      .filter((e) => !e.closest('[data-cat-root]') && e.checkVisibility({ checkVisibilityCSS: true }))
      .map((e) => rect(e.getBoundingClientRect()));
    return { text, controls };
  });
}

// One readable line per thing the painted cat covers; an empty array means it covers nothing.
export function overlapProblems(art: Box, blockers: Blockers): string[] {
  const where = (b: Box) => `${Math.round(b.left)},${Math.round(b.top)} to ${Math.round(b.right)},${Math.round(b.bottom)}`;
  return [
    ...blockers.text.filter((t) => overlaps(art, t)).map((t) => `text at ${where(t)} is under the cat at ${where(art)}`),
    ...blockers.controls.filter((c) => overlaps(art, c)).map((c) => `a control or avoided region at ${where(c)} is under the cat at ${where(art)}`),
  ];
}
