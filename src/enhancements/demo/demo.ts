// The NIST demo as a stage the reader steps through. It enhances the static sequence in place: the
// original bar and list stay in the page, not displayed (demo.css), and a stage with one frame, its
// caption and a tracker is put in front of them. The reader moves it on when they choose to: the
// "Previous step" and "Next step" buttons, ArrowLeft and ArrowRight while focus is in the stage, the wheel
// while the pointer is over it, and a sideways swipe on touch. Scrolling the page never changes the beat,
// and the page scrolls past the stage like any other block. Beats come only from the static DOM; this
// module imports no content data. `data-demo-ready` is set last, once the stage is built; any failure
// undoes everything.
import { demoFinalBeatEvent } from '../events.ts';

const readyAttribute = 'data-demo-ready';
const barText = 'Demo of the live tool · step through it';
const hardBlockId = 'hard-block';
// The final-beat event is sent only once the reader has stayed on the last beat this long.
const finalDwellMs = 600;
// One flick of the wheel is one beat: about this much movement steps, and the stage then ignores the wheel
// until it has been quiet this long, so the tail of the flick (a trackpad keeps sending for a while) does not
// step again or scroll the page.
const wheelStepPx = 60;
const wheelQuietMs = 150;
// A swipe: at least this far, and mostly sideways.
const swipePx = 40;
const swipeRatio = 1.5;
// After "Skip demo" the caption's live region is off for this long, so the final caption is not read out as
// focus moves to the AI note.
const skipQuietMs = 400;

type Beat = { id: string; label: string; caption: string; image: HTMLImageElement };

function readBeats(root: HTMLElement): Beat[] {
  return [...root.querySelectorAll<HTMLElement>('[data-demo-beat]')].map((step) => {
    const label = step.querySelector('[data-demo-label]')?.textContent?.trim();
    const caption = step.querySelector('[data-demo-caption]')?.textContent?.trim();
    const image = step.querySelector('img');
    if (!label || !caption || !image) throw new Error('demo step is incomplete');
    return { id: step.dataset.demoBeat!, label, caption, image };
  });
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.className = className;
  return el;
}

// Building or reverting the stage changes the demo's height (the static list is much taller), so the reader's
// place on the page is kept, judged by what is at the middle of the window. A reader below the demo (its bottom
// is above the middle) has the scroll shifted by the change, so what they were reading stays put; a reader
// inside it gets the `anchor` element (the stage, or the static step for their beat) where the demo's top was,
// but not above 24px from the window's top; a reader above the demo cannot tell.
function keepPlace(root: HTMLElement, change: () => void, anchor: () => Element | null) {
  const middle = window.innerHeight / 2;
  const before = root.getBoundingClientRect();
  change();
  if (before.top > middle) return;
  if (before.bottom < middle) {
    scrollBy({ top: root.getBoundingClientRect().bottom - before.bottom, behavior: 'instant' });
  } else {
    const target = anchor();
    if (target) scrollBy({ top: target.getBoundingClientRect().top - Math.max(before.top, 24), behavior: 'instant' });
  }
}

// Returns `leave`, which reverts the section to the static sequence and keeps the reader on the beat they were
// on. Throws nothing: if building fails it has already undone its own work, and `leave` is then a no-op.
export function enhance(root: HTMLElement): () => void {
  let stage: HTMLElement | null = null;
  let stopListening = () => {};
  let beatNow = () => 0;
  const teardown = () => {
    stopListening();
    stage?.remove();
    stage = null;
    root.removeAttribute(readyAttribute);
  };

  try {
    const beats = readBeats(root);
    const bar = root.querySelector<HTMLElement>('[data-demo-bar]');
    if (beats.length === 0 || !bar) throw new Error('demo markup is missing');

    const built = element('div', 'demo__stage');
    built.setAttribute('data-demo-stage', '');
    // A click anywhere in the stage puts focus in it, so the arrow keys work after it.
    built.tabIndex = -1;

    const stageBar = bar.cloneNode(true) as HTMLElement;
    const title = stageBar.querySelector('[data-demo-title]');
    const skip = stageBar.querySelector<HTMLElement>('[data-demo-skip]');
    if (!title || !skip) throw new Error('demo bar is incomplete');
    title.textContent = barText;
    // The copy must not answer to the original's hook, or a second enhance() would read it as the source.
    stageBar.removeAttribute('data-demo-bar');

    const nav = element('div', 'demo__nav');
    const button = (name: string, text: string, hook: string) => {
      const el = element('button', 'demo__nav-button');
      el.type = 'button';
      el.setAttribute('aria-label', name);
      el.setAttribute(hook, '');
      el.textContent = text;
      return el;
    };
    const previous = button('Previous step', 'Previous', 'data-demo-prev');
    const next = button('Next step', 'Next', 'data-demo-next');
    nav.append(previous, next);
    stageBar.insertBefore(nav, skip);

    // Every frame is present and only the current one is shown, so a beat change swaps no source.
    const shot = element('div', 'demo__stage-shot');
    // The copies stay lazy images: the stage is built at load, and a reader who never reaches the demo should
    // not pay for seven large screenshots. Once the reader steps, the beats on either side of the one shown (and
    // the one after) are fetched, so Previous, Next and Skip demo do not show an empty frame.
    const images = beats.map(({ image }) => {
      const copy = image.cloneNode(true) as HTMLImageElement;
      shot.append(copy);
      return copy;
    });
    // The tallest frame sets the shot's height (a custom property, from the images' own width and height), so on a
    // phone, where the stage is as tall as its content, stepping to a frame of another shape does not move
    // everything below the demo.
    const ratio = Math.max(...images.map((image) => (Number(image.getAttribute('height')) || 1) / (Number(image.getAttribute('width')) || 1)));
    shot.style.setProperty('--demo-shot-ratio', ratio.toFixed(4));

    const caption = element('p', 'demo__stage-caption');
    caption.setAttribute('aria-live', 'polite');

    const tracker = element('ol', 'demo__tracker');
    tracker.setAttribute('role', 'list');
    tracker.setAttribute('aria-label', 'Demo steps');
    const items = beats.map((beat) => {
      const item = element('li', 'demo__tracker-item');
      const dot = element('span', 'demo__tracker-dot');
      dot.setAttribute('aria-hidden', 'true');
      const label = element('span', beat.id === hardBlockId ? 'demo__tracker-label demo__tracker-label--blocked' : 'demo__tracker-label');
      label.setAttribute('data-demo-tracker-label', '');
      label.textContent = beat.label;
      item.append(dot, label);
      tracker.append(item);
      return { item, dot };
    });

    built.append(stageBar, shot, caption, tracker);

    const last = beats.length - 1;
    let current = -1;
    let dwellTimer = 0;
    let liveTimer = 0;
    // `quiet` shows a beat without the final-beat event (building, and "Skip demo"); `prefetch` is off for the first
    // beat, shown at build, so a page nobody steps through fetches nothing extra.
    function show(index: number, quiet = false, prefetch = true) {
      if (index === current) return;
      const before = current;
      current = index;
      images.forEach((image, i) => (image.hidden = i !== index));
      if (prefetch) for (const near of [index - 1, index, index + 1, index + 2]) if (images[near]) images[near]!.loading = 'eager';
      caption.textContent = beats[index]!.caption;
      items.forEach(({ item, dot }, i) => {
        const state = i < index ? 'done' : i === index ? 'current' : 'pending';
        item.setAttribute('data-state', state);
        dot.textContent = state === 'pending' ? '○' : '●';
        if (state === 'current') item.setAttribute('aria-current', 'step');
        else item.removeAttribute('aria-current');
      });
      // At either end the button that cannot go further says so and does nothing, but stays focusable, so
      // focus is never dropped from it.
      previous.setAttribute('aria-disabled', String(index === 0));
      next.setAttribute('aria-disabled', String(index === last));
      window.clearTimeout(dwellTimer);
      if (index === last && before !== last && !quiet) {
        dwellTimer = window.setTimeout(() => {
          // Still on the last beat, and the stage still on the screen: a reader who has stepped there and scrolled
          // away has not stayed.
          const box = built.getBoundingClientRect();
          if (current === last && box.bottom > 0 && box.top < window.innerHeight) document.dispatchEvent(new CustomEvent(demoFinalBeatEvent));
        }, finalDwellMs);
      }
    }
    // Moves by one beat; false when there is nowhere to go.
    function go(delta: number): boolean {
      const to = current + delta;
      if (to < 0 || to > last) return false;
      show(to);
      return true;
    }

    const onPrevious = () => void go(-1);
    const onNext = () => void go(1);
    const onKey = (event: KeyboardEvent) => {
      // A held key steps once, not through every beat.
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key === 'ArrowLeft' && go(-1)) event.preventDefault();
      else if (event.key === 'ArrowRight' && go(1)) event.preventDefault();
    };

    // The wheel, only while the pointer is over the stage (the event is the stage's own). At the first beat
    // scrolling up, and at the last beat scrolling down, nothing is prevented and the page scrolls: the stage
    // is never a trap. A flick that has just stepped is swallowed to its end.
    let wheelSum = 0;
    let wheelLocked = false;
    let wheelTimer = 0;
    const settleWheel = () => {
      window.clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(() => {
        wheelLocked = false;
        wheelSum = 0;
      }, wheelQuietMs);
    };
    const onWheel = (event: WheelEvent) => {
      // A pinch to zoom arrives as a wheel with Ctrl held.
      if (event.ctrlKey) return;
      // A mouse in line mode (Firefox) sends about 3 lines a notch; 40px a line makes a notch a step, as 100px is in pixel mode.
      const scale = event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? built.clientHeight : 1;
      const delta = (Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY) * scale;
      if (delta === 0) return;
      if (wheelLocked) {
        event.preventDefault();
        settleWheel();
        return;
      }
      const direction = delta > 0 ? 1 : -1;
      if ((direction > 0 && current === last) || (direction < 0 && current === 0)) return;
      event.preventDefault();
      if (Math.sign(wheelSum) !== direction) wheelSum = 0;
      wheelSum += delta;
      if (Math.abs(wheelSum) >= wheelStepPx) {
        wheelSum = 0;
        go(direction);
        wheelLocked = true;
      }
      settleWheel();
    };

    // A swipe, from touch or a pen (not a mouse drag). `touch-action: pan-y` in demo.css leaves vertical
    // scrolling to the browser.
    let swipe: { id: number; x: number; y: number } | null = null;
    const onPointerDown = (event: PointerEvent) => {
      // Only the first finger; a second one landing is a pinch, not a swipe.
      if (event.pointerType === 'mouse' || !event.isPrimary) return;
      swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
    };
    const onPointerUp = (event: PointerEvent) => {
      if (!swipe || swipe.id !== event.pointerId) return;
      const dx = event.clientX - swipe.x;
      const dy = event.clientY - swipe.y;
      swipe = null;
      if (Math.abs(dx) >= swipePx && Math.abs(dx) > Math.abs(dy) * swipeRatio) go(dx < 0 ? 1 : -1);
    };
    const onPointerCancel = () => {
      swipe = null;
    };

    // "Skip demo" leaves the final beat showing, without the event, and keeps the live region quiet while focus
    // moves to the AI note.
    const onSkip = (event: MouseEvent) => {
      // A new-tab or middle click leaves this page where it is, so there is nothing to do.
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      caption.setAttribute('aria-live', 'off');
      // Skipping is not staying: a pending final-beat event does not go out.
      window.clearTimeout(dwellTimer);
      show(last, true);
      window.clearTimeout(liveTimer);
      liveTimer = window.setTimeout(() => caption.setAttribute('aria-live', 'polite'), skipQuietMs);
    };

    // The first caption goes in before the live region is in the page, so it is not announced.
    show(0, true, false);
    keepPlace(
      root,
      () => {
        stage = built;
        root.prepend(built);
        root.setAttribute(readyAttribute, '');
      },
      () => built,
    );

    previous.addEventListener('click', onPrevious);
    next.addEventListener('click', onNext);
    built.addEventListener('keydown', onKey);
    built.addEventListener('wheel', onWheel, { passive: false });
    built.addEventListener('pointerdown', onPointerDown);
    built.addEventListener('pointerup', onPointerUp);
    built.addEventListener('pointercancel', onPointerCancel);
    skip.addEventListener('click', onSkip);
    stopListening = () => {
      window.clearTimeout(dwellTimer);
      window.clearTimeout(liveTimer);
      window.clearTimeout(wheelTimer);
    };
    beatNow = () => current;
  } catch {
    // A failure after the stage went in changes the page's height again: the reader's place is kept for that too.
    keepPlace(root, teardown, () => null);
  }

  return () => {
    const beat = beatNow();
    const hadFocus = stage?.contains(document.activeElement) ?? false;
    keepPlace(root, teardown, () => root.querySelectorAll<HTMLElement>('[data-demo-beat]')[beat] ?? null);
    // A keyboard reader on the stage's Skip demo link keeps their place on the static one.
    if (hadFocus) root.querySelector<HTMLElement>('[data-demo-bar] [data-demo-skip]')?.focus({ preventScroll: true });
  };
}
