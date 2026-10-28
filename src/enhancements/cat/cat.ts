// Moves the cat to the card of the section the reader is in, and, at wide width, pins it in the right
// gutter once its card has scrolled up to the top. It reads the gate's `data-width` (the one gate value
// that changes where the cat goes; motion mode only decides whether motion.ts runs) and the
// section observer's `data-current-section` first, then follows pf:motion:change and
// pf:sections:current-change, so neither the media queries nor the section decision is made twice. It writes only `data-cat-*`
// attributes on the cat itself. Placement never animates. Under full motion above phone width it also
// loads motion.ts (poses, hops, the moth, the curl, the idle cat) and hands it each move between cards;
// under reduced motion or on a phone the cat simply appears on the new card in the static pose.
//
// Placement (the sizes and offsets are CSS, in Cat.astro; this reads the two it needs):
//   wide    rides its card's top edge; pinned (data-cat-pinned) once riding would put it above the pin line
//   narrow  rides each card's top edge and scrolls away with it
//   phone   the same, smaller, tucked in at the card's top-right corner
// If anything goes wrong the cat goes back to the card it was rendered on, unpinned.
import { motionChangeEvent, sectionChangeEvent } from '../events.ts';
import type { Motion } from './motion.ts';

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
  let lastId: string | null = null;
  let motion: Motion | null = null;
  let loading = false;
  // Once the module has failed to load, or the cat has given up, motion is not tried again.
  let failed = false;
  let gaveUp = false;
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
    const previous = card;
    const from = lastId === null ? -1 : indexOf(lastId);
    // A hop is only for a move to another card, and the cat's start has to be read before it is moved.
    const hops = motion && previous && previous !== next && from >= 0;
    const snapshot = hops ? motion!.snapshot(previous) : null;
    card = next;
    lastId = id;
    if (root!.parentElement !== next) next.append(root!);
    root!.setAttribute(perchAttribute, id);
    updatePin();
    if (hops) motion!.transition({ from, to: indexOf(id), count: sections.length, landing: isLanding, snapshot: snapshot! });
  }

  const indexOf = (id: string) => sections.findIndex((s) => s.getAttribute('data-section') === id);
  // Landing is the page whose first section is the summary card.
  const isLanding = sections[0]?.getAttribute('data-section') === 'summary';

  // Full motion above phone width is the only mode with motion; the module is loaded then and put away
  // (static pose back) the moment the mode ends.
  const animated = () => html.getAttribute('data-motion') === 'full' && html.getAttribute('data-width') !== 'phone';
  function engage() {
    if (!animated()) {
      motion?.stop();
      motion = null;
      return;
    }
    if (motion || loading || failed || gaveUp) return;
    loading = true;
    import('./motion.ts')
      .then((module) => {
        loading = false;
        const id = html.getAttribute('data-current-section');
        if (gaveUp || !animated() || motion || !id) return;
        const next = module.createMotion(root!);
        motion = next;
        try {
          next.start(indexOf(id), isLanding, sections.length);
        } catch {
          next.stop();
          motion = null;
          failed = true;
        }
      })
      .catch(() => {
        // The static pose stays.
        loading = false;
        failed = true;
      });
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
    engage();
  }

  function giveUp() {
    gaveUp = true;
    unfollow();
    motion?.stop();
    motion = null;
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
