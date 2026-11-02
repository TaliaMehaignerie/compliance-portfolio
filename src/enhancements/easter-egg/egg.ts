// The easter egg's script (Epic 5), on About only. It counts the activations of any "Pet the cat" button, in
// memory and for the page (no storage of any kind; the count is gone when the page closes). On the second
// pet it gives the hint: the petted cat glances toward the right edge of the screen and a faint window
// outline flickers once. On the fifth it opens the window: a room round a transparent opening, through which
// the page shows unmoved, with a sleeping cat at the base. It closes with "Close window" or Esc, back to the
// same scroll spot. Inside it the food bowl, the water bowl and the yarn ball are buttons (Story 5.3): each
// gives the window's cat a small reaction through its handle, and the cat's own button makes it purr.
//
// It drives cats only through the cat's controller, and apart from that and the event registry (events.ts)
// it imports nothing. It is the only module that writes <html data-egg>, locks the page's scroll and makes
// the page inert, and it never transforms, filters or clips the page: the room hides what lies outside the
// opening, and the page text is never copied. The scenery shrinks into the opening through two neutral custom
// properties on <html> (`--view-transform`, `--view-duration`) that the scenery's own CSS reads. If anything
// here throws, the cat and the page behave exactly as they would without the egg.
import { controller, type CatHandle } from '../cat/controller.ts';
import { eggChangeEvent, motionChangeEvent } from '../events.ts';

const outlineSelector = '[data-egg-outline]';
const hintAttribute = 'data-egg-hint';
const openValue = 'open';

// The pet that gives the hint, the pet that opens the window, and how long the glance and the outline last.
const hintAtPet = 2;
const openAtPet = 5;
const glanceMs = 1000;
const outlineMotionMs = 1300;
const outlineStillMs = 1000;
// Where the pupils look: well to the right; the cat keeps them inside its iris.
const glance = { x: 9, y: 0 };
// How long the window takes to fade (and, with the zoom, to shrink the scene): the numbers are in Egg.astro,
// and these are how long the script waits before it takes the closed window out of the page.
const zoomMs = 700;
const fadeMs = 250;

// The window: a wall with the opening cut out of it (its shadow), the floor and the sill below, the bowls and
// yarn ball (buttons, each with its label below), the perch the base cat sits on, and the Close window button.
// Built here, not in the page, so with JS off the page has none of it. No text but the buttons'.
// The perch comes after the floor so the tab order is Close window, Feed, Water, Play, Pet the cat.
const kibble = [[14, 5], [20, 3.6], [26, 3.8], [31, 5.2], [17, 2.6], [24, 2.2], [28.5, 3]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.1"/>`).join('');
const bowl = (inside: string) =>
  `<svg data-egg-bowl viewBox="0 0 44 22" width="44" height="22" aria-hidden="true" focusable="false"><path d="M2 6h40c0 9-8 14-20 14S2 15 2 6z" fill="var(--color-surface-sunken)" stroke="var(--color-card-edge)" stroke-width="1.5" stroke-linejoin="round"/><ellipse cx="22" cy="6" rx="20" ry="3" fill="var(--color-border)"/>${inside}</svg>`;
const foodBowl = bowl(`<g data-egg-kibble fill="var(--color-cat-iris)">${kibble}</g>`);
const waterBowl = bowl(
  `<ellipse data-egg-water cx="22" cy="6" rx="18" ry="2.4" fill="var(--color-accent)" fill-opacity=".7"/><ellipse data-egg-ripple cx="22" cy="6" rx="16" ry="2.2" fill="none" stroke="var(--color-accent-hover)" stroke-width="1"/>`,
);
const yarn = `<svg data-egg-yarn viewBox="0 0 28 28" width="28" height="28" aria-hidden="true" focusable="false"><circle cx="14" cy="14" r="12" fill="var(--color-accent)" fill-opacity=".55"/><path d="M5 10c5 3 13 3 18 0M3.5 15c6 3 15 3 21 0M6 20c5 2 11 2 16 0M10 3.5c-3 6-3 15 0 21M18 3.5c3 6 3 15 0 21" fill="none" stroke="var(--color-on-accent)" stroke-opacity=".5" stroke-width="1.2" stroke-linecap="round"/></svg>`;
const objectButton = (kind: string, art: string, label: string) => `<button type="button" data-egg-object="${kind}">${art}<span data-egg-label>${label}</span></button>`;
const windowMarkup = `
<div data-egg-window role="dialog" aria-modal="true" aria-label="Window" hidden>
  <div data-egg-opening></div>
  <button type="button" data-egg-close>Close window<kbd aria-hidden="true">Esc</kbd></button>
  <div data-egg-room>
    <div data-egg-sill>${objectButton('feed', foodBowl, 'Feed the cat')}${objectButton('water', waterBowl, 'Give water')}</div>
    <div data-egg-floor>${objectButton('play', yarn, 'Play')}</div>
    <div data-egg-perch></div>
  </div>
</div>`;

// The reactions: how long one lasts before the cat curls again (under about a second), where the pupils go,
// and the pitch of each click's tick.
const reactMs = 900;
const reactions = {
  feed: { pose: 'sits-up', look: { x: -6, y: 3 }, pitch: 520 },
  water: { pose: 'sits-up', look: { x: -9, y: 1 }, pitch: 680 },
  play: { pose: 'pounce', look: { x: -9, y: 3 }, pitch: 400 },
} as const;
type Reaction = keyof typeof reactions;
// How long after the cat is curled again that a pet waits before it purrs (the pose lands a moment after it is
// asked for, and must not cut the purr off).
const purrAfterMs = 60;

// The egg's click sounds: a very short, quiet tick made with the browser's own synthesiser, so no sound file
// ships. It is made inside the click, one at a time, and a browser that will not play it plays nothing.
let audio: AudioContext | null = null;
let ticking: OscillatorNode | null = null;
function tick(pitch: number) {
  try {
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) return;
    audio ??= new Context();
    audio.resume().catch(() => {
      // The tick is skipped.
    });
    try {
      ticking?.stop();
    } catch {
      // Already over.
    }
    const now = audio.currentTime;
    const tone = audio.createOscillator();
    const level = audio.createGain();
    tone.type = 'sine';
    tone.frequency.setValueAtTime(pitch, now);
    tone.frequency.exponentialRampToValueAtTime(pitch * 0.6, now + 0.06);
    level.gain.setValueAtTime(0.0001, now);
    level.gain.linearRampToValueAtTime(0.08, now + 0.005);
    level.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    tone.connect(level).connect(audio.destination);
    tone.start(now);
    tone.stop(now + 0.08);
    ticking = tone;
  } catch {
    // No tick.
  }
}

let pets = 0;
let hinted = false;
let releaseHint: (() => void) | null = null;

function hint(outline: HTMLElement) {
  hinted = true;
  // Taken now, while the petted cat is the one acquire() finds; null if the cat is held by something else.
  const handle = controller.acquire();
  handle?.look(glance.x, glance.y);
  if (handle) {
    const release = () => {
      if (releaseHint === release) releaseHint = null;
      handle.release();
    };
    releaseHint = release;
    setTimeout(release, glanceMs);
  }
  outline.setAttribute(hintAttribute, '');
  const motion = document.documentElement.getAttribute('data-motion') === 'full';
  setTimeout(() => outline.removeAttribute(hintAttribute), motion ? outlineMotionMs : outlineStillMs);
}

function init() {
  const hook = document.querySelector<HTMLElement>(outlineSelector);
  // No hook, nothing to do.
  if (!hook) return;
  const outline: HTMLElement = hook;
  const html = document.documentElement;
  let overlay: HTMLElement | null = null;
  let opening: HTMLElement | null = null;
  let open = false;
  let handle: CatHandle | null = null;
  let hideTimer = 0;
  let clearTimer = 0;
  let reactTimer = 0;
  let purrTimer = 0;
  let zoom = false;
  // The "Pet the cat" button the reader used last, which gets the focus back.
  let lastButton: HTMLElement | null = null;
  let inerted: HTMLElement[] = [];

  // The button a pet came from, noted before the cat handles the click.
  document.addEventListener(
    'click',
    (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const button = target?.closest<HTMLElement>('[data-cat-button]');
      if (button && !overlay?.contains(button)) lastButton = button;
    },
    true,
  );

  function build(): HTMLElement {
    if (overlay) return overlay;
    const template = document.createElement('template');
    template.innerHTML = windowMarkup.trim();
    const built = template.content.firstElementChild as HTMLElement;
    const hole = built.querySelector<HTMLElement>('[data-egg-opening]')!;
    built.querySelector('[data-egg-close]')!.addEventListener('click', () => close());
    built.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const kind = target?.closest<HTMLElement>('[data-egg-object]')?.getAttribute('data-egg-object');
      if (kind && kind in reactions) react(kind as Reaction);
    });
    document.body.append(built);
    // Kept only once it is in the page, so a failure above leaves nothing half-built to reuse.
    opening = hole;
    overlay = built;
    return built;
  }

  const controls = () => [...overlay!.querySelectorAll<HTMLElement>('button')].filter((el) => !el.hasAttribute('disabled'));

  function onKey(event: KeyboardEvent) {
    if (!open) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === 'Tab') {
      // Tab stays in the window's controls.
      const list = controls();
      if (list.length === 0) return;
      const first = list[0]!;
      const last = list[list.length - 1]!;
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !overlay!.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !overlay!.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  // The cat is curled again, with its pupils back, and the reaction's motion is over.
  function settle() {
    window.clearTimeout(reactTimer);
    reactTimer = 0;
    overlay?.removeAttribute('data-egg-reacting');
    handle?.pose('curled');
    handle?.look(0, 0);
  }

  // Whatever is under way stops: the timers, and the motion they started.
  function stop() {
    window.clearTimeout(reactTimer);
    window.clearTimeout(purrTimer);
    reactTimer = 0;
    purrTimer = 0;
    overlay?.removeAttribute('data-egg-reacting');
  }

  // The bowls empty and the ball is back: the window as it is when it opens. On close this waits until the
  // window is out of sight, so nothing visibly empties or rolls back while it fades.
  function reset() {
    stop();
    overlay?.querySelectorAll('[data-egg-filled]').forEach((el) => el.removeAttribute('data-egg-filled'));
    overlay?.querySelectorAll('[data-egg-rolled]').forEach((el) => el.removeAttribute('data-egg-rolled'));
  }

  // One reaction at a time; a new one starts over. The object changes (and stays changed, which is how it
  // reads under reduced motion), the cat takes its pose, and a moment later it curls again.
  function react(kind: Reaction) {
    if (!open || !overlay) return;
    const { pose, look, pitch } = reactions[kind];
    const button = overlay.querySelector<HTMLElement>(`[data-egg-object="${kind}"]`);
    window.clearTimeout(purrTimer);
    // Restart the motion: the attribute comes off, the page settles, and it goes on again.
    overlay.removeAttribute('data-egg-reacting');
    void overlay.offsetWidth;
    overlay.setAttribute('data-egg-reacting', kind);
    if (kind === 'play') button?.toggleAttribute('data-egg-rolled');
    else button?.setAttribute('data-egg-filled', '');
    tick(pitch);
    handle?.pose(pose);
    handle?.look(look.x, look.y);
    window.clearTimeout(reactTimer);
    reactTimer = window.setTimeout(settle, reactMs);
  }

  // The base cat's own pet: it purrs while curled. A reaction in the middle ends first, so its curl cannot cut
  // the purr short.
  function purr() {
    if (!handle) return;
    const cat = handle;
    window.clearTimeout(purrTimer);
    if (reactTimer) {
      settle();
      purrTimer = window.setTimeout(() => cat.purr(), purrAfterMs);
    } else {
      cat.purr();
    }
  }

  // The scenery shrinks into the opening: the opening's middle becomes the layer's middle and the layer is
  // scaled to just cover it (the room's wall hides the rest).
  function aim() {
    if (!open || !zoom || !opening) return;
    const box = opening.getBoundingClientRect();
    // The layer is as big as the window is (both are fixed and inset by nothing).
    const { width, height } = overlay!.getBoundingClientRect();
    if (!width || !height) return;
    const scale = Math.max(box.width / width, box.height / height);
    const x = box.left + box.width / 2 - width / 2;
    const y = box.top + box.height / 2 - height / 2;
    html.style.setProperty('--view-transform', `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale.toFixed(4)})`);
  }

  function emit() {
    document.dispatchEvent(new CustomEvent(eggChangeEvent, { detail: { open } }));
  }

  function openWindow() {
    if (open) return;
    // The hint is over: the glance ends and the outline goes, whatever is left of their time.
    releaseHint?.();
    outline.removeAttribute(hintAttribute);
    window.clearTimeout(hideTimer);
    window.clearTimeout(clearTimer);
    const room = build();
    reset();
    // The zoom is for full motion above phone width; everything else cross-fades.
    zoom = html.getAttribute('data-motion') === 'full' && html.getAttribute('data-width') !== 'phone';
    room.setAttribute('data-egg-mode', zoom ? 'zoom' : 'fade');
    room.removeAttribute('data-egg-shown');
    room.hidden = false;
    open = true;
    html.setAttribute('data-egg', openValue);
    // The page is out of reach while the window is open; the room is the one thing left.
    inerted = [...document.body.children].filter((el): el is HTMLElement => el instanceof HTMLElement && el !== room && !el.hasAttribute('inert') && el.tagName !== 'SCRIPT');
    for (const el of inerted) el.setAttribute('inert', '');
    handle = controller.acquire({ at: room.querySelector<HTMLElement>('[data-egg-perch]')! });
    // Settle the closed look first, so the transitions run from it.
    void room.offsetWidth;
    if (zoom) {
      html.style.setProperty('--view-duration', `${zoomMs}ms`);
      aim();
    }
    room.setAttribute('data-egg-shown', '');
    room.querySelector<HTMLElement>('[data-egg-close]')!.focus({ preventScroll: true });
    emit();
  }

  // `quiet` is for a failed open, which never told anyone it had opened.
  function close(quiet = false) {
    if (!open) return;
    open = false;
    const room = overlay;
    pets = 0;
    hinted = false;
    html.removeAttribute('data-egg');
    for (const el of inerted) el.removeAttribute('inert');
    inerted = [];
    try {
      handle?.release();
    } catch {
      // The base cat is the cat module's to clean up.
    }
    handle = null;
    stop();
    // Back to the view as the page has it.
    html.style.removeProperty('--view-transform');
    room?.removeAttribute('data-egg-shown');
    const back = lastButton;
    lastButton = null;
    const wait = (zoom ? zoomMs : fadeMs) + 50;
    window.clearTimeout(hideTimer);
    window.clearTimeout(clearTimer);
    hideTimer = window.setTimeout(() => {
      if (room) room.hidden = true;
      reset();
    }, wait);
    clearTimer = window.setTimeout(() => html.style.removeProperty('--view-duration'), wait);
    if (!quiet) emit();
    // Last, because it is the one step that can fail: the page is reachable again, so the focus can go back
    // (to the first cat if the one used has gone).
    try {
      (back?.isConnected ? back : document.querySelector<HTMLElement>('[data-cat-button]'))?.focus({ preventScroll: true });
    } catch {
      // The focus stays where the browser puts it.
    }
  }

  // Anything that goes wrong opening leaves the page as it was.
  function tryOpen() {
    try {
      openWindow();
    } catch {
      // Put everything back, and at once: the window is taken out of the page now, not after a fade.
      open = true;
      close(true);
      window.clearTimeout(hideTimer);
      window.clearTimeout(clearTimer);
      if (overlay) overlay.hidden = true;
      html.style.removeProperty('--view-duration');
      html.style.removeProperty('--view-transform');
    }
  }

  document.addEventListener('keydown', onKey);
  // The mode (zoom or cross-fade) is chosen when it opens, so a change of motion or width closes it.
  document.addEventListener(motionChangeEvent, () => close());
  window.addEventListener('resize', aim);
  controller.onPet(() => {
    // The base cat's own pet is not the page's pet: it purrs.
    if (open) {
      purr();
      return;
    }
    pets += 1;
    if (pets === hintAtPet && !hinted) hint(outline);
    if (pets === openAtPet) tryOpen();
  });
}

try {
  init();
} catch {
  // The cat and the page are untouched.
}
