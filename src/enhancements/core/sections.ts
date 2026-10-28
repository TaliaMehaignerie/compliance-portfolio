// The one place that decides which section of the page the reader is in. It reads the neutral
// `data-section` hooks, mirrors the answer to <html data-current-section> and sends
// pf:sections:current-change when it changes. Other modules read the attribute first and then follow
// the event; none of them works the answer out again. With JS off the attribute is simply absent.
//
// It sets the attribute and sends the event once at start (previous is null), whichever of this and a
// listener runs first. A hash naming a section, or an element inside one, sets that section at start, so
// a deep link makes no change event after load: the browser's own jump to the anchor then agrees.
import { sectionChangeEvent } from '../events.ts';
import { pickSection, referenceLine } from './section-line.ts';

const attribute = 'data-current-section';

// The section a hash names, and the element it points at (the section itself, or something inside it).
function sectionOfHash(sections: HTMLElement[]): { id: string; target: HTMLElement } | null {
  if (!location.hash) return null;
  let id: string;
  try {
    id = decodeURIComponent(location.hash.slice(1));
  } catch {
    return null;
  }
  const target = document.getElementById(id);
  const section = target?.closest<HTMLElement>('[data-section]');
  return target && section && sections.includes(section) ? { id: section.getAttribute('data-section') ?? '', target } : null;
}

function init() {
  const html = document.documentElement;
  const sections = [...document.querySelectorAll<HTMLElement>('[data-section]')];
  if (sections.length === 0) return;
  const ids = sections.map((section) => section.getAttribute('data-section') ?? '');

  let current: string | null = null;
  function set(next: string) {
    if (next === current) return;
    const previous = current;
    current = next;
    html.setAttribute(attribute, next);
    document.dispatchEvent(new CustomEvent(sectionChangeEvent, { detail: { current: next, previous } }));
  }

  // The section a hash named, while the browser's jump has left the element it points at on screen and the
  // reader has not scrolled since: a deep link to a section near the page end cannot scroll it to the top,
  // and the sliding line would otherwise pick the footer and send an event right after load. A later jump
  // that takes that element off the screen (an anchor click, a scroll to the top) is the reader going elsewhere.
  let held: { id: string; target: HTMLElement } | null = null;
  const onScreen = (target: HTMLElement) => {
    const top = target.getBoundingClientRect().top;
    // A little above the window is allowed: the browser leaves a section's own top just off the edge
    // when it rounds or applies a scroll margin.
    return top > -80 && top < html.clientHeight;
  };

  function measure() {
    if (held && onScreen(held.target)) return held.id;
    held = null;
    const viewport = html.clientHeight;
    const remaining = html.scrollHeight - viewport - window.scrollY;
    const tops = sections.map((section) => section.getBoundingClientRect().top);
    return ids[pickSection(tops, referenceLine(viewport, remaining, window.scrollY))]!;
  }

  // Until the browser has finished its jump to the anchor, nothing may undo the hash: it jumps after the
  // first layout, and under full motion it glides, passing through the sections on the way. So while the
  // hash is pending a layout change is ignored and each scroll only restarts a short wait for quiet; the
  // wait also ends by itself if the browser never scrolls.
  let hashPending = false;
  let settle = 0;
  const release = () => {
    hashPending = false;
    schedule();
  };
  const fromHash = sectionOfHash(sections);
  if (fromHash) {
    hashPending = true;
    held = fromHash;
    settle = window.setTimeout(release, 1000);
    set(fromHash.id);
  } else {
    set(measure());
  }

  let frame = 0;
  const schedule = () => {
    if (!frame) {
      frame = requestAnimationFrame(() => {
        frame = 0;
        set(measure());
      });
    }
  };
  window.addEventListener(
    'scroll',
    () => {
      if (hashPending) {
        clearTimeout(settle);
        settle = window.setTimeout(release, 150);
      } else {
        // The reader has scrolled since the jump: the hash no longer decides.
        held = null;
        schedule();
      }
    },
    { passive: true },
  );
  const onLayout = () => {
    if (!hashPending) schedule();
  };
  window.addEventListener('resize', onLayout);
  // The page can change height without a scroll or a resize (the AI note opening, fonts arriving).
  if ('ResizeObserver' in window) new ResizeObserver(onLayout).observe(document.body);
}

try {
  init();
} catch {
  // Nothing follows the sections then, and the content is untouched.
  document.documentElement.removeAttribute(attribute);
}
