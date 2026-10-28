// Moves the cat to the card of the section the reader is in, and, at wide width, pins it in the right
// gutter once its card has scrolled up to the top. It reads the gate's `data-width` (the one gate value
// that changes where the cat goes; reduced motion changes nothing yet, as nothing animates) and the
// section observer's `data-current-section` first, then follows pf:motion:change and
// pf:sections:current-change, so neither the media queries nor the section decision is made twice. It writes only `data-cat-*`
// attributes on the cat itself. Nothing here animates: the cat simply appears on the new card, so
// reduced motion needs no separate path. The pose stays the static one.
//
// Placement (the sizes and offsets are CSS, in Cat.astro; this reads the two it needs):
//   wide    rides its card's top edge; pinned (data-cat-pinned) once riding would put it above the pin line
//   narrow  rides each card's top edge and scrolls away with it
//   phone   the same, smaller, tucked in at the card's top-right corner
// If anything goes wrong the cat goes back to the card it was rendered on, unpinned.
import { motionChangeEvent, sectionChangeEvent } from '../events.ts';

const rootSelector = '[data-cat-root]';
const pinnedAttribute = 'data-cat-pinned';
const perchAttribute = 'data-cat-perch';

function init() {
  const root = document.querySelector<HTMLElement>(rootSelector);
  // No hook, nothing to do.
  if (!root) return;
  const html = document.documentElement;
  const home = root.parentElement;
  if (!home) return;
  const sections = [...document.querySelectorAll<HTMLElement>('[data-section]')];

  // A section's card is the section itself or the element inside it that carries `data-card`; a section
  // with none (open text) shares the nearest earlier card.
  const cardOf = (section: HTMLElement) => (section.matches('[data-card]') ? section : section.querySelector<HTMLElement>('[data-card]'));
  function perchFor(id: string): HTMLElement | null {
    for (let i = sections.findIndex((s) => s.getAttribute('data-section') === id); i >= 0; i--) {
      const card = cardOf(sections[i]!);
      if (card) return card;
    }
    return null;
  }

  let card: HTMLElement | null = null;
  let frame = 0;
  let following = false;
  let observer: ResizeObserver | undefined;

  // The two numbers the CSS owns: the riding cat's height and the pin line below the viewport top.
  const px = (name: string) => parseFloat(getComputedStyle(root!).getPropertyValue(name)) || 0;

  function updatePin() {
    frame = 0;
    if (!card) return;
    // Judged by the card, not the cat, so the switch cannot flicker: the cat is pinned once riding on
    // this card would put its top above the pin line.
    const pinned = html.getAttribute('data-width') === 'wide' && card.getBoundingClientRect().top - px('--cat-ride-size') < px('--cat-pin-top');
    root!.toggleAttribute(pinnedAttribute, pinned);
  }
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(updatePin);
  };

  function place() {
    const id = html.getAttribute('data-current-section');
    // The section observer has not answered yet; the cat stays where it was rendered.
    if (!id) return;
    const next = perchFor(id);
    if (!next) throw new Error(`no card for section "${id}"`);
    card = next;
    if (root!.parentElement !== next) next.append(root!);
    root!.setAttribute(perchAttribute, id);
    updatePin();
  }

  function follow() {
    if (following) return;
    following = true;
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    // The page can change height without a scroll or a resize (the AI note opening, fonts arriving).
    if ('ResizeObserver' in window) {
      observer = new ResizeObserver(schedule);
      observer.observe(document.body);
    }
  }

  function unfollow() {
    if (!following) return;
    following = false;
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    observer?.disconnect();
    observer = undefined;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }

  function sync() {
    // Only the wide width pins, so only it needs to watch the scroll.
    if (html.getAttribute('data-width') === 'wide') follow();
    else unfollow();
    place();
  }

  function giveUp() {
    unfollow();
    document.removeEventListener(motionChangeEvent, guarded);
    document.removeEventListener(sectionChangeEvent, guarded);
    root!.removeAttribute(pinnedAttribute);
    root!.removeAttribute(perchAttribute);
    home!.append(root!);
  }
  function guarded() {
    try {
      sync();
    } catch {
      giveUp();
    }
  }

  document.addEventListener(motionChangeEvent, guarded);
  document.addEventListener(sectionChangeEvent, guarded);
  guarded();
}

try {
  init();
} catch {
  // The static cat stays on the card it was rendered on.
}
