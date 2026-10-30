// One cat's HTML, built here for both its users: Cat.astro (the server-rendered cat on every card) and
// cat.ts (the extra cat the controller renders on request), so the two cannot drift apart. It is plain
// markup with no script, so JS off, reduced motion and phones all get the same still cat. The artwork is
// aria-hidden; the root is not, because with JS on cat.ts adds the one "Pet the cat" button to it.
// Every hook is a `data-cat-*` attribute, so a build with the flag off can be checked for any trace of
// it; the one exception is the grain filter's id (`cat-grain`), which verify also looks for. That id is
// page-global, so exactly one cat on a page carries the filter (`defs`) and the others use it.
import { hitBoxes, poses, shadows, viewBox, type PoseName } from './poses.ts';

// `card`: on a card's top edge. `photo`: on the About photo's top edge, a little further in.
export type CatPlace = 'card' | 'photo';

// Grain: noise tinted with the grain token, at most 10% alpha, kept inside the silhouette.
const grainFilter = `
      <filter id="cat-grain" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="11" result="noise"></feTurbulence>
        <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.14 -0.04" result="alpha"></feColorMatrix>
        <feFlood style="flood-color: var(--color-cat-grain)" result="tint"></feFlood>
        <feComposite in="tint" in2="alpha" operator="in" result="grain"></feComposite>
        <feComposite in="grain" in2="SourceGraphic" operator="in" result="texture"></feComposite>
        <feMerge>
          <feMergeNode in="SourceGraphic"></feMergeNode>
          <feMergeNode in="texture"></feMergeNode>
        </feMerge>
      </filter>`;

// The custom properties a pose sets on the root: its contact shadow and the box the button covers.
export function poseVars(name: PoseName): Record<string, string> {
  const shadow = shadows[name];
  const hit = hitBoxes[name];
  return {
    '--cat-shadow-left': String(shadow.cx - shadow.rx),
    '--cat-shadow-width': String(shadow.rx * 2),
    '--cat-shadow-strength': String(shadow.opacity),
    '--cat-hit-x': String(hit.x),
    '--cat-hit-y': String(hit.y),
    '--cat-hit-w': String(hit.w),
    '--cat-hit-h': String(hit.h),
  };
}

export function catMarkup(pose: PoseName, place: CatPlace, defs: boolean): string {
  const style = Object.entries(poseVars(pose))
    .map(([name, value]) => `${name}:${value}`)
    .join(';');
  return (
    `<div data-cat-root data-cat-place="${place}" data-cat-pose="${pose}" style="${style}">` +
    `<span data-cat-shadow aria-hidden="true"></span>` +
    `<svg data-cat-art viewBox="${viewBox}" focusable="false" aria-hidden="true">` +
    (defs ? `<defs>${grainFilter}</defs>` : '') +
    `<g data-cat-pose-art>${poses[pose]}</g></svg></div>`
  );
}
