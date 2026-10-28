// Eager bootstrap for the NIST demo. It stays small: it decides whether the demo is eligible, builds the
// stage as soon as the demo module has loaded, and follows the motion gate afterwards, reverting the demo
// when reduced motion arrives and building it again when full motion returns (at any width: a phone gets the
// stage too, for its swipe). Everything else is demo.ts. It only reads the <html> attributes the motion gate
// owns, and any failure leaves the static sequence as it is.
//
// The stage is built at load, not when the reader nears the demo, because it is much shorter than the static
// list it replaces: building it later would shrink the page under a reader who is scrolling to an anchor
// further down. Its screenshots are not loaded until they are wanted (they are lazy images).
import './demo.css';
import { motionChangeEvent } from '../events.ts';

const rootSelector = '[data-demo-root]';
const readyAttribute = 'data-demo-ready';

let root: HTMLElement | null = null;
// Reverts the built demo; set only while one is built.
let leave: (() => void) | undefined;
// Whether the reader has scrolled or pressed anything themselves since the page loaded.
let touched = false;
// A page opened on an anchor (`/#azure`) glides to it under full motion, and the stage shrinks the page while
// it does, so the glide ends short. After the first build, if the reader has not taken over, the jump is made
// again, at once.
let anchored = false;
const touch = () => {
  touched = true;
};
for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown']) window.addEventListener(type, touch, { once: true, passive: true });

function reapplyAnchor() {
  if (anchored || touched || !location.hash) return;
  anchored = true;
  try {
    document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ behavior: 'instant', block: 'start' });
  } catch {
    // The page stays where it is.
  }
}

function eligible(): boolean {
  return document.documentElement.getAttribute('data-motion') === 'full';
}

function build() {
  import('./demo.ts')
    .then((demo) => {
      // The mode may have changed while the module loaded, or another load may have won.
      if (!root || !eligible() || leave) return;
      const handle = demo.enhance(root);
      if (root.hasAttribute(readyAttribute)) {
        leave = handle;
        reapplyAnchor();
      }
    })
    .catch(() => {
      // The static sequence is already complete content.
    });
}

// Only a change in eligibility matters: a pointer-only change, or a repeat event, does nothing, so
// a build that fails is not retried on every one.
let wasEligible = eligible();

function follow() {
  const now = eligible();
  if (now === wasEligible) return;
  wasEligible = now;
  if (now) {
    if (!leave) build();
  } else {
    try {
      leave?.();
    } catch {
      // Whatever it managed to undo stays undone; a stale handle must not block the next build.
    } finally {
      leave = undefined;
    }
  }
}

try {
  root = document.querySelector<HTMLElement>(rootSelector);
  if (root) {
    if (eligible()) build();
    document.addEventListener(motionChangeEvent, follow);
  }
} catch {
  // Leave the static sequence as it is.
}
