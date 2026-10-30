// The easter egg's script (Epic 5), on About only. It counts the activations of any "Pet the cat" button, in
// memory and for the page (no storage of any kind; the count is gone when the page closes), and on the second
// pet gives the hint: the petted cat glances toward the right edge of the screen for about a second and a faint
// window outline flickers once. It imports nothing but the cat's controller and drives the cat only through
// the handle. If anything here throws, the cat and the page behave exactly as they would without the egg.
import { controller } from '../cat/controller.ts';

const outlineSelector = '[data-egg-outline]';
const hintAttribute = 'data-egg-hint';

// The pet that gives the hint, and how long the glance and the outline last.
const hintAtPet = 2;
const glanceMs = 1000;
const outlineMotionMs = 1300;
const outlineStillMs = 1000;
// Where the pupils look: well to the right; the cat keeps them inside its iris.
const glance = { x: 9, y: 0 };

let pets = 0;
let hinted = false;

function hint(outline: HTMLElement) {
  hinted = true;
  // Taken now, while the petted cat is the one acquire() finds; null if the cat is held by something else.
  const handle = controller.acquire();
  handle?.look(glance.x, glance.y);
  if (handle) setTimeout(() => handle.release(), glanceMs);
  outline.setAttribute(hintAttribute, '');
  const motion = document.documentElement.getAttribute('data-motion') === 'full';
  setTimeout(() => outline.removeAttribute(hintAttribute), motion ? outlineMotionMs : outlineStillMs);
}

function init() {
  const outline = document.querySelector<HTMLElement>(outlineSelector);
  // No hook, nothing to do.
  if (!outline) return;
  controller.onPet(() => {
    pets += 1;
    if (pets === hintAtPet && !hinted) hint(outline);
  });
}

try {
  init();
} catch {
  // The cat and the page are untouched.
}
