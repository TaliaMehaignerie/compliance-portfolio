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
// its pose, and tells the controller's listeners. The controller (controller.ts) is how another module,
// the easter egg, takes a cat over (`acquire()`) or puts an extra one in an element (`acquire({ at })`).
// If anything goes wrong the cats stay as rendered and no button is left.
import { motionChangeEvent } from '../events.ts';
import { controller, type CatHandle, type CatOptions } from './controller.ts';
import { catMarkup } from './markup.ts';
import type { PoseName } from './poses.ts';

const rootSelector = '[data-cat-root]';
const aliveAttribute = 'data-cat-alive';
const heldAttribute = 'data-cat-held';
const pausedAttribute = 'data-cat-paused';
// How far the pupils may move from the middle of the eye, in drawing units, and how far away the cursor
// has to be for them to reach that.
const lookReach = 1.3;
const lookDistance = 160;

type Cat = {
  root: HTMLElement;
  button: HTMLButtonElement;
  // An extra cat the controller rendered (not in the tab-order choice; removed on release).
  extra: boolean;
  held: CatHandle | null;
  // The pose a holder took the cat from, put back on release.
  rest: PoseName | null;
  // An extra cat's host and the inline position it had, if it was made relative.
  host?: HTMLElement;
  hostPosition?: string;
};

function init() {
  const roots = [...document.querySelectorAll<HTMLElement>(rootSelector)];
  // No hook, nothing to do.
  if (roots.length === 0) return;
  const html = document.documentElement;
  const cats: Cat[] = [];
  let purrModule: typeof import('./purr.ts') | null = null;
  let lastPetted: Cat | null = null;
  let plainHeld: Cat | null = null;
  let gaveUp = false;
  let pointer: { x: number; y: number } | null = null;
  let lookFrame = 0;
  let roveFrame = 0;

  const animated = () => html.getAttribute('data-motion') === 'full' && html.getAttribute('data-width') !== 'phone';
  const alive = (cat: Cat) => cats.includes(cat);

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
    for (const { root, held } of cats) {
      if (held || root.hasAttribute('data-cat-purring')) continue;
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
  // The cat nearest the window's middle (by the middle of its box), leaving out the controller's extra cats.
  const nearestPlain = () => {
    const middle = innerHeight / 2;
    let nearest: Cat | null = null;
    let best = Infinity;
    for (const cat of cats) {
      if (cat.extra) continue;
      const box = cat.root.getBoundingClientRect();
      const distance = Math.abs((box.top + box.bottom) / 2 - middle);
      if (distance < best) {
        best = distance;
        nearest = cat;
      }
    }
    return nearest;
  };

  function rove() {
    roveFrame = 0;
    // Never while a cat's button has focus: the choice would move the focus away from under the reader.
    if (cats.some((cat) => document.activeElement === cat.button)) return;
    const nearest = nearestPlain();
    for (const cat of cats) {
      if (cat.extra) continue;
      const chosen = cat === nearest;
      if (chosen) {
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
  function doPurr(cat: Cat, by: CatHandle | null = null) {
    if (purrModule) {
      purrModule.pet(cat.root);
      return;
    }
    import('./purr.ts')
      .then((module) => {
        purrModule = module;
        // The pet was a moment ago: if the cat has since been taken by another module, or removed, it is not purring.
        if (!gaveUp && alive(cat) && cat.held === by) module.pet(cat.root);
      })
      .catch(() => {
        // The cat just does not purr.
      });
  }

  function onButton(cat: Cat) {
    lastPetted = cat;
    controller.announcePet();
    // Whoever holds a cat decides what a pet does to it.
    if (!cat.held) doPurr(cat);
  }

  function attachButton(cat: Cat) {
    const el = document.createElement('button');
    el.type = 'button';
    el.setAttribute('data-cat-button', '');
    el.setAttribute('aria-label', 'Pet the cat');
    el.addEventListener('click', () => onButton(cat));
    cat.root.append(el);
    cat.button = el;
  }

  function addCat(root: HTMLElement, extra: boolean): Cat {
    const cat = { root, button: null as unknown as HTMLButtonElement, extra, held: null, rest: null } as Cat;
    attachButton(cat);
    cats.push(cat);
    return cat;
  }

  // ---- the controller ----
  function handleFor(cat: Cat, onRelease: () => void): CatHandle {
    const live = () => !gaveUp && alive(cat) && cat.held === handle;
    const handle: CatHandle = {
      pose(name) {
        import('./pose.ts')
          .then((module) => {
            if (!live()) return;
            // The holder's pose replaces a purr, which would otherwise put the old pose back over it.
            purrModule?.end(cat.root);
            module.showPose(cat.root, name);
          })
          .catch(() => {
            // The pose stays as it was.
          });
      },
      look(x, y) {
        if (!live() || !Number.isFinite(x) || !Number.isFinite(y)) return;
        // The pupils stay inside the iris, which is a little over 1.3 drawing units of travel.
        const reach = Math.min(1, lookReach / (Math.hypot(x, y) || 1));
        setLook(cat.root, x * reach, y * reach);
      },
      purr() {
        if (live()) doPurr(cat, handle);
      },
      release() {
        if (!live()) return;
        cat.held = null;
        purrModule?.end(cat.root);
        onRelease();
      },
    };
    return handle;
  }

  function acquirePlain(): CatHandle | null {
    if (plainHeld || gaveUp) return null;
    const cat = lastPetted && !lastPetted.extra && alive(lastPetted) ? lastPetted : nearestPlain();
    if (!cat) return null;
    purrModule?.end(cat.root);
    plainHeld = cat;
    cat.rest = cat.root.getAttribute('data-cat-pose') as PoseName | null;
    cat.root.setAttribute(heldAttribute, '');
    const handle = handleFor(cat, () => {
      plainHeld = null;
      cat.root.removeAttribute(heldAttribute);
      cat.root.style.removeProperty('--cat-look-x');
      cat.root.style.removeProperty('--cat-look-y');
      // Back in the pose it was taken in.
      const rest = cat.rest;
      cat.rest = null;
      if (rest && cat.root.getAttribute('data-cat-pose') !== rest) {
        void import('./pose.ts').then((module) => module.showPose(cat.root, rest)).catch(() => undefined);
      }
    });
    cat.held = handle;
    return handle;
  }

  function acquireAt({ at, place = 'card' }: CatOptions): CatHandle | null {
    if (gaveUp || !(at instanceof HTMLElement)) return null;
    const template = document.createElement('template');
    template.innerHTML = catMarkup('curled', place, !document.getElementById('cat-grain'));
    const root = template.content.firstElementChild as HTMLElement | null;
    if (!root) return null;
    const hostPosition = at.style.position;
    if (getComputedStyle(at).position === 'static') at.style.position = 'relative';
    at.append(root);
    const cat = addCat(root, true);
    cat.host = at;
    cat.hostPosition = hostPosition;
    root.setAttribute(heldAttribute, '');
    root.toggleAttribute(pausedAttribute, document.hidden);
    applyIdle();
    const handle = handleFor(cat, () => {
      cats.splice(cats.indexOf(cat), 1);
      if (lastPetted === cat) lastPetted = null;
      root.remove();
      at.style.position = cat.hostPosition ?? '';
    });
    cat.held = handle;
    return handle;
  }

  function acquire(options?: CatOptions): CatHandle | null {
    return options ? acquireAt(options) : acquirePlain();
  }

  // ---- giving up ----
  function giveUp() {
    gaveUp = true;
    for (const cat of [...cats]) {
      purrModule?.end(cat.root);
      cat.button.remove();
      if (cat.extra) {
        cat.root.remove();
        if (cat.host) cat.host.style.position = cat.hostPosition ?? '';
        continue;
      }
      for (const attribute of [aliveAttribute, heldAttribute, pausedAttribute]) cat.root.removeAttribute(attribute);
      for (const name of ['--cat-blink-every', '--cat-blink-delay', '--cat-look-x', '--cat-look-y']) cat.root.style.removeProperty(name);
      // A holder's pose is put back: the cat is the one it was rendered as.
      const rest = cat.held && cat.rest;
      if (rest) void import('./pose.ts').then((module) => module.showPose(cat.root, rest)).catch(() => undefined);
    }
    cats.length = 0;
    plainHeld = null;
    lastPetted = null;
    controller.registerCat(null);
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
    for (const root of roots) addCat(root, false);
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
    controller.registerCat({ acquire });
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
