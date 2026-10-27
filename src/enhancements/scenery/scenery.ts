// Shows the Ridgeline scene, or leaves the static dawn gradient, and while it is shown moves it from
// night to dawn with the scroll. The planes are already in the page, hidden; this module sets
// <html data-scenery-ready> when motion is full and the width is not phone, takes it away when that
// stops being true, and never sets it if anything is wrong. It reads the gate's attributes and follows
// pf:motion:change, so the motion gate stays the one place that queries the browser's media settings.
//
// While ready it writes a few numbers on the layer and nothing else; every colour and movement is CSS
// built on them (see Scenery.astro):
//   --scenery-progress   how far down the page, 0 to 1 (so About runs the same mapping over its own length)
//   --scenery-w1, -w2    night to middle over the first half, middle to dawn over the second
//   --scenery-sun-room   0 to 1: how much of its rim fits in the gutter beside the reading column
//   --scenery-bird-room  1 when the gutter is wide enough for the bird's flight, else 0 (no bird)
//   --scenery-cloud-scale  screen pixels per SVG unit in the clouds, so a drift of 60px is 60px
//   --scenery-ridge-aspect  how much taller than wide the ridges are stretched, so the trees' sway is the same angle on screen
// The living details are CSS animation. This module only marks the layer `data-scenery-paused` while the
// tab is hidden, which pauses them all.
import { motionChangeEvent } from '../events.ts';

const rootSelector = '[data-scenery-root]';
const readyAttribute = 'data-scenery-ready';
const pausedAttribute = 'data-scenery-paused';
const planes = ['sky', 'stars', 'clouds', 'sun', 'ridges'];
// The narrowest gutter the bird flies in: its 40px width and room to cross (the width is in Scenery.astro).
const birdGutter = 96;
// How wide a gutter the sun needs, as a share of the viewport height: its centre can sit 0.62 disks from
// the column and its rim is 0.56 disks from the centre, and the disk is 26.7% of the ridge band, which is
// 40% of the height (the same numbers are in Scenery.astro).
const sunGutterShare = 0.4 * 0.267 * (0.62 + 0.56);

const clamp = (value: number) => Math.min(1, Math.max(0, value));

// The scene's colours are all `color-mix()` and its movement is the `translate` property; a browser
// without them keeps the static gradient rather than showing a scene that paints wrong.
const canMix = () =>
  typeof CSS !== 'undefined' && CSS.supports('color', 'color-mix(in srgb, red 50%, blue)') && CSS.supports('translate', '0 1px');

function eligible(): boolean {
  const html = document.documentElement;
  return html.getAttribute('data-motion') === 'full' && html.getAttribute('data-width') !== 'phone' && canMix();
}

function init() {
  const root = document.querySelector<HTMLElement>(rootSelector);
  // No hook, nothing to do.
  if (!root) return;
  for (const plane of planes) {
    if (!root.querySelector(`[data-scenery-plane="${plane}"]`)) throw new Error(`scenery plane "${plane}" is missing`);
  }
  const cloudPlane = root.querySelector<HTMLElement>('[data-scenery-plane="clouds"]')!;
  const cloudBox = cloudPlane.querySelector<SVGSVGElement>(':scope > svg')?.viewBox.baseVal;
  if (!cloudBox) throw new Error('scenery clouds are missing');
  const ridgePlane = root.querySelector<HTMLElement>('[data-scenery-plane="ridges"]')!;
  const ridgeBox = ridgePlane.querySelector<SVGSVGElement>(':scope > svg')?.viewBox.baseVal;
  if (!ridgeBox) throw new Error('scenery ridges are missing');
  const html = document.documentElement;

  let frame = 0;
  let observer: ResizeObserver | undefined;
  let following = false;

  // Writes the numbers for the current scroll position. A page that does not scroll stays at night.
  function update() {
    frame = 0;
    // The furthest the page can scroll (a horizontal scrollbar would make innerHeight too tall).
    const room = html.scrollHeight - html.clientHeight;
    const progress = room > 0 ? clamp(window.scrollY / room) : 0;
    root!.style.setProperty('--scenery-progress', progress.toFixed(4));
    root!.style.setProperty('--scenery-w1', clamp(progress * 2).toFixed(4));
    root!.style.setProperty('--scenery-w2', clamp(progress * 2 - 1).toFixed(4));
    // The reading column's width is a px token; anything else means this arithmetic no longer applies.
    const declared = getComputedStyle(root!).getPropertyValue('--content-max').trim();
    const column = declared.endsWith('px') ? parseFloat(declared) : 900;
    const gutter = (html.clientWidth - column) / 2;
    const needed = window.innerHeight * sunGutterShare;
    root!.style.setProperty('--scenery-sun-room', (needed > 0 ? clamp(gutter / needed) : 0).toFixed(3));
    root!.style.setProperty('--scenery-bird-room', gutter >= birdGutter ? '1' : '0');
    // The clouds' SVG fills the plane and is cropped to it, so its scale is the larger of the two ratios.
    const scale = Math.max(cloudPlane.offsetWidth / cloudBox!.width, cloudPlane.offsetHeight / cloudBox!.height);
    root!.style.setProperty('--scenery-cloud-scale', (scale > 0 ? scale : 1).toFixed(4));
    // The ridges' SVG is stretched to the plane, a different amount across and down; a sideways skew drawn in
    // its units leans on screen by the ratio of the two, so the sway is scaled by it to stay the same angle.
    const aspect = ridgePlane.offsetWidth > 0 && ridgePlane.offsetHeight > 0 ? ridgePlane.offsetHeight / ridgeBox!.height / (ridgePlane.offsetWidth / ridgeBox!.width) : 1;
    root!.style.setProperty('--scenery-ridge-aspect', aspect.toFixed(4));
  }
  // Batched per animation frame; a burst of scroll events costs one update.
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  // A hidden tab pauses every animation; the CSS does the pausing once the layer carries the attribute.
  const syncPaused = () => root!.toggleAttribute(pausedAttribute, document.hidden);

  function follow() {
    if (following) return;
    following = true;
    update();
    syncPaused();
    document.addEventListener('visibilitychange', syncPaused);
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
    document.removeEventListener('visibilitychange', syncPaused);
    root!.removeAttribute(pausedAttribute);
    observer?.disconnect();
    observer = undefined;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }

  const sync = () => {
    if (eligible()) {
      html.setAttribute(readyAttribute, '');
      follow();
    } else {
      html.removeAttribute(readyAttribute);
      unfollow();
    }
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
