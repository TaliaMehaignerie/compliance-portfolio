// Eager bootstrap for the NIST demo. It stays tiny: when the demo is eligible and its section nears
// the viewport, it loads the demo module once. Everything else is demo.ts. It only reads the
// <html> attributes the motion gate owns, and any failure leaves the static sequence as it is.
import './demo.css';

const rootSelector = '[data-demo-root]';
const nearViewport = '600px 0px';

function eligible(): boolean {
  const html = document.documentElement;
  return html.getAttribute('data-motion') === 'full' && html.getAttribute('data-width') !== 'phone';
}

function init() {
  const root = document.querySelector<HTMLElement>(rootSelector);
  if (!root || !eligible() || !('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      import('./demo.ts')
        .then((demo) => demo.enhance(root))
        .catch(() => {
          // The static sequence is already complete content.
        });
    },
    { rootMargin: nearViewport },
  );
  observer.observe(root);
}

try {
  init();
} catch {
  // Leave the static sequence as it is.
}
