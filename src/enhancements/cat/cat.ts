// The cats' script. Every cat is server-rendered on its own card in its own pose and stays there, so
// with JS off, under reduced motion and on a phone this file adds one thing only: a "Pet the cat" button
// on each cat. Under full motion above phone width the cats also idle, and nothing else moves: each blinks
// every few seconds on its own timing (CSS, from the custom properties set here) and, on a fine pointer,
// the pupils follow the cursor by at most a drawing unit or so. A hidden tab pauses the blink.
//
// It reads the gate's `data-motion`, `data-width` (`phone` or `wide`) and `data-pointer` and follows
// pf:motion:change, so the media queries are not asked twice. It writes only `data-cat-*` attributes and
// custom properties on the cats and their buttons.
//
// Tab order: every cat has a button, but only the cat nearest the window's middle is in the tab order and
// exposed to assistive technology (the others are `tabindex="-1"` and `aria-hidden`, still clickable); the
// choice follows the scroll and never changes while a cat's button has focus.
//
// A pet makes that cat purr for about two seconds (purr.ts, loaded on the first pet), then it goes back to
// its pose. If anything goes wrong the cats stay as rendered and no button is left.
import { motionChangeEvent } from '../events.ts';

const rootSelector = '[data-cat-root]';
const aliveAttribute = 'data-cat-alive';
const pausedAttribute = 'data-cat-paused';
// How far the pupils may move from the middle of the eye, in drawing units, and how far away the cursor
// has to be for them to reach that.
const lookReach = 1.3;
const lookDistance = 160;

type Cat = {
  root: HTMLElement;
  button: HTMLButtonElement;
};

function init() {
  const roots = [...document.querySelectorAll<HTMLElement>(rootSelector)];
  // No hook, nothing to do.
  if (roots.length === 0) return;
  const html = document.documentElement;
  const cats: Cat[] = [];
  let purrModule: typeof import('./purr.ts') | null = null;
  let gaveUp = false;
  let pointer: { x: number; y: number } | null = null;
  let lookFrame = 0;
  let roveFrame = 0;

  const animated = () => html.getAttribute('data-motion') === 'full' && html.getAttribute('data-width') !== 'phone';

  // ---- idle: blink and pupils ----
  function applyIdle() {
    const on = animated();
    for (const { root } of cats) {
      if (on) {
        if (!root.hasAttribute(aliveAttribute)) {
          // Each cat blinks on its own timing: its own period, and a start somewhere inside it.
          const every = 4.5 + Math.random() * 3.5;
          root.style.setProperty('--cat-blink-every', `${every.toFixed(2)}s`);
          root.style.setProperty('--cat-blink-delay', `${(-Math.random() * every).toFixed(2)}s`);
          root.setAttribute(aliveAttribute, '');
        }
      } else {
        root.removeAttribute(aliveAttribute);
        for (const name of ['--cat-blink-every', '--cat-blink-delay', '--cat-look-x', '--cat-look-y']) root.style.removeProperty(name);
      }
    }
  }

  function setLook(root: HTMLElement, x: number, y: number) {
    root.style.setProperty('--cat-look-x', x.toFixed(2));
    root.style.setProperty('--cat-look-y', y.toFixed(2));
  }

  function look() {
    lookFrame = 0;
    if (!animated() || html.getAttribute('data-pointer') !== 'fine') return;
    for (const { root } of cats) {
      if (root.hasAttribute('data-cat-purring')) continue;
      const eyes = root.querySelector('[data-cat-eyes]');
      if (!eyes) continue;
      if (!pointer) {
        setLook(root, 0, 0);
        continue;
      }
      const box = eyes.getBoundingClientRect();
      const dx = pointer.x - (box.left + box.right) / 2;
      const dy = pointer.y - (box.top + box.bottom) / 2;
      const distance = Math.hypot(dx, dy) || 1;
      const reach = lookReach * Math.min(1, distance / lookDistance);
      setLook(root, (dx / distance) * reach, (dy / distance) * reach);
    }
  }
  const scheduleLook = () => {
    if (!lookFrame) lookFrame = requestAnimationFrame(look);
  };
  const onPointerMove = (event: PointerEvent) => {
    pointer = { x: event.clientX, y: event.clientY };
    scheduleLook();
  };
  const onPointerLeave = () => {
    pointer = null;
    scheduleLook();
  };

  // A hidden tab pauses the blink.
  const onVisibility = () => {
    for (const { root } of cats) root.toggleAttribute(pausedAttribute, document.hidden);
  };

  // ---- the one cat in the tab order ----
  // The cat nearest the window's middle (by the middle of its box).
  const nearest = () => {
    const middle = innerHeight / 2;
    let found: Cat | null = null;
    let best = Infinity;
    for (const cat of cats) {
      const box = cat.root.getBoundingClientRect();
      const distance = Math.abs((box.top + box.bottom) / 2 - middle);
      if (distance < best) {
        best = distance;
        found = cat;
      }
    }
    return found;
  };

  function rove() {
    roveFrame = 0;
    // Never while a cat's button has focus: the choice would move the focus away from under the reader.
    if (cats.some((cat) => document.activeElement === cat.button)) return;
    const chosen = nearest();
    for (const cat of cats) {
      if (cat === chosen) {
        cat.button.removeAttribute('tabindex');
        cat.button.removeAttribute('aria-hidden');
      } else {
        cat.button.tabIndex = -1;
        cat.button.setAttribute('aria-hidden', 'true');
      }
    }
  }
  const scheduleRove = () => {
    if (!roveFrame) roveFrame = requestAnimationFrame(rove);
  };

  // ---- petting ----
  function purr(cat: Cat) {
    if (purrModule) {
      purrModule.pet(cat.root);
      return;
    }
    import('./purr.ts')
      .then((module) => {
        purrModule = module;
        // The pet was a moment ago: if the cats have since been given up, nothing purrs.
        if (!gaveUp && cats.includes(cat)) module.pet(cat.root);
      })
      .catch(() => {
        // The cat just does not purr.
      });
  }

  function addCat(root: HTMLElement) {
    const el = document.createElement('button');
    el.type = 'button';
    el.setAttribute('data-cat-button', '');
    el.setAttribute('aria-label', 'Pet the cat');
    const cat: Cat = { root, button: el };
    el.addEventListener('click', () => purr(cat));
    root.append(el);
    cats.push(cat);
  }

  // ---- giving up ----
  function giveUp() {
    gaveUp = true;
    for (const cat of cats) {
      purrModule?.end(cat.root);
      cat.button.remove();
      for (const attribute of [aliveAttribute, pausedAttribute]) cat.root.removeAttribute(attribute);
      for (const name of ['--cat-blink-every', '--cat-blink-delay', '--cat-look-x', '--cat-look-y']) cat.root.style.removeProperty(name);
    }
    cats.length = 0;
    document.removeEventListener(motionChangeEvent, guarded);
    document.removeEventListener('visibilitychange', onVisibility);
    document.removeEventListener('pointermove', onPointerMove);
    document.documentElement.removeEventListener('pointerleave', onPointerLeave);
    window.removeEventListener('scroll', scheduleRove);
    window.removeEventListener('resize', scheduleRove);
    document.removeEventListener('focusout', scheduleRove);
    if (lookFrame) cancelAnimationFrame(lookFrame);
    if (roveFrame) cancelAnimationFrame(roveFrame);
  }
  function guarded() {
    try {
      applyIdle();
      scheduleLook();
      rove();
    } catch {
      giveUp();
    }
  }

  try {
    for (const root of roots) addCat(root);
    document.addEventListener(motionChangeEvent, guarded);
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('scroll', scheduleRove, { passive: true });
    window.addEventListener('resize', scheduleRove);
    document.addEventListener('focusout', scheduleRove);
    onVisibility();
    applyIdle();
    rove();
  } catch {
    // No dead button: they are taken away, and the still cats stay.
    giveUp();
  }
}

try {
  init();
} catch {
  // The cats stay as they were rendered.
}
