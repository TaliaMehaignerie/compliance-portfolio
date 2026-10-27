// Shows the Ridgeline scene, or leaves the static dawn gradient. The planes are already in the page,
// hidden; this module only sets <html data-scenery-ready> when motion is full and the width is not
// phone, takes it away when that stops being true, and never sets it if anything is wrong. It reads
// the gate's attributes and follows pf:motion:change, so the motion gate stays the one place that
// queries the browser's media settings.
import { motionChangeEvent } from '../events.ts';

const rootSelector = '[data-scenery-root]';
const readyAttribute = 'data-scenery-ready';
const planes = ['sky', 'stars', 'clouds', 'sun', 'ridges'];

function eligible(): boolean {
  const html = document.documentElement;
  return html.getAttribute('data-motion') === 'full' && html.getAttribute('data-width') !== 'phone';
}

function init() {
  const root = document.querySelector(rootSelector);
  // No hook, nothing to do.
  if (!root) return;
  for (const plane of planes) {
    if (!root.querySelector(`[data-scenery-plane="${plane}"]`)) throw new Error(`scenery plane "${plane}" is missing`);
  }
  const html = document.documentElement;
  const sync = () => {
    if (eligible()) html.setAttribute(readyAttribute, '');
    else html.removeAttribute(readyAttribute);
  };
  sync();
  document.addEventListener(motionChangeEvent, sync);
}

try {
  init();
} catch {
  // The content is untouched and the static gradient stays.
  document.documentElement.removeAttribute(readyAttribute);
}
