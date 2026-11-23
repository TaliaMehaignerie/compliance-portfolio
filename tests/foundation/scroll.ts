import type { Page } from '@playwright/test';

// Waits until the page has stopped scrolling (the position unchanged for 250ms).
//
// The page scrolls smoothly under full motion. Focusing a link, or Playwright's own scroll-into-view before a
// click, starts one smooth scroll, and the link's own jump to its section starts another. Chromium sometimes drops
// the second when it begins while the first is still running, and the page then stops short of its section. A
// reader's Tab and Enter are never that close together. A test that clicks or presses Enter on a link that jumps
// to a hash lets the first scroll finish before it does, so it tests the jump and not that race.
export async function scrollSettled(page: Page): Promise<void> {
  let last = -1;
  let steady = 0;
  for (let i = 0; i < 100 && steady < 5; i++) {
    const y = await page.evaluate(() => Math.round(window.scrollY));
    steady = y === last ? steady + 1 : 0;
    last = y;
    await page.waitForTimeout(50);
  }
}
