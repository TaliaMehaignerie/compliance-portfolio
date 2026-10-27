// Eager bootstrap for the NIST demo. It stays small: it decides whether the demo is eligible, loads
// the demo module once the section nears the viewport, and follows the motion gate afterwards,
// reverting the demo when reduced motion or a phone width arrives and building it again when full
// motion returns. Everything else is demo.ts. It only reads the <html> attributes the motion gate
// owns, and any failure leaves the static sequence as it is.
import './demo.css';
import { motionChangeEvent } from '../events.ts';

const rootSelector = '[data-demo-root]';
const readyAttribute = 'data-demo-ready';
const nearViewport = '600px 0px';

let root: HTMLElement | null = null;
let observer: IntersectionObserver | undefined;
// Reverts the built demo; set only while one is built.
let leave: (() => void) | undefined;

function eligible(): boolean {
  const html = document.documentElement;
  return html.getAttribute('data-motion') === 'full' && html.getAttribute('data-width') !== 'phone';
}

function stopWatching() {
  observer?.disconnect();
  observer = undefined;
}

function build() {
  import('./demo.ts')
    .then((demo) => {
      // The mode may have changed while the module loaded, or another load may have won.
      if (!root || !eligible() || leave) return;
      const handle = demo.enhance(root);
      if (root.hasAttribute(readyAttribute)) leave = handle;
    })
    .catch(() => {
      // The static sequence is already complete content.
    });
}

function watch() {
  stopWatching();
  if (!root || !eligible() || !('IntersectionObserver' in window)) return;
  observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      stopWatching();
      build();
    },
    { rootMargin: nearViewport },
  );
  observer.observe(root);
}

// Only a change in eligibility matters: a pointer-only change, or a repeat event, does nothing, so
// a build that fails is not retried on every one.
let wasEligible = eligible();

function follow() {
  const now = eligible();
  if (now === wasEligible) return;
  wasEligible = now;
  if (now) {
    if (!leave && !observer) watch();
  } else {
    stopWatching();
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
    watch();
    document.addEventListener(motionChangeEvent, follow);
  }
} catch {
  // Leave the static sequence as it is.
}
