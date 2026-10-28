// The sticky, scroll-driven NIST demo. It enhances the static sequence in place: the original bar
// and list stay in the page, hidden but keeping their height, and act as the scroll track. A sticky
// stage is inserted in front of them and the list is pulled up by the stage's height (demo.css), so
// the section's height never changes and deep links do not shift. Beats come only from the static
// DOM; this module imports no content data.
// `data-demo-ready` is set last, once the stage is built; any failure undoes everything.
import { demoFinalBeatEvent } from '../events.ts';
import { beatIndex } from './progress.ts';

const readyAttribute = 'data-demo-ready';
const barText = 'Demo of the live tool · plays as you scroll';
const hardBlockId = 'hard-block';
// After "Skip demo" the final beat is held until scrolling has been quiet for skipHoldMs; the first
// wait is longer, to give the smooth scroll time to start.
const skipHoldMs = 150;
const skipStartMs = 400;
// The final-beat event is sent only once the reader has stayed on the last beat this long, so a fast
// scroll or an anchor jump that merely passes it does not make the cat curl up.
const finalDwellMs = 600;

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

// Returns `leave`, which reverts the section to the static sequence and keeps the reader on the
// beat they were on. Throws nothing: if building fails it has already undone its own work, and
// `leave` is then a no-op.
export function enhance(root: HTMLElement): () => void {
  let stage: HTMLElement | null = null;
  let stopListening = () => {};
  let placeOf: () => { line: number; index: number } | null = () => null;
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

    const stageBar = bar.cloneNode(true) as HTMLElement;
    const title = stageBar.querySelector('[data-demo-title]');
    if (!title) throw new Error('demo bar has no title');
    title.textContent = barText;
    // The copy must not answer to the original's hook, or a second enhance() would read it as the source.
    stageBar.removeAttribute('data-demo-bar');

    // Every frame is present and only the current one is shown, so a beat change swaps no source.
    const shot = element('div', 'demo__stage-shot');
    const images = beats.map(({ image }) => {
      const copy = image.cloneNode(true) as HTMLImageElement;
      copy.loading = 'eager';
      shot.append(copy);
      return copy;
    });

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
    function show(index: number) {
      if (index === current) return;
      current = index;
      images.forEach((image, i) => (image.hidden = i !== index));
      caption.textContent = beats[index]!.caption;
      items.forEach(({ item, dot }, i) => {
        const state = i < index ? 'done' : i === index ? 'current' : 'pending';
        item.setAttribute('data-state', state);
        dot.textContent = state === 'pending' ? '○' : '●';
        if (state === 'current') item.setAttribute('aria-current', 'step');
        else item.removeAttribute('aria-current');
      });
    }

    // Where the reader is in the demo: which beat the scroll position selects, and whether they are
    // inside the stage's track at all.
    function position(live: HTMLElement) {
      const rect = root.getBoundingClientRect();
      const line = parseFloat(getComputedStyle(live).top) || 0;
      const scrolled = line - rect.top;
      const range = rect.height - live.offsetHeight;
      return { line, index: beatIndex(scrolled, range, beats.length), inside: scrolled >= 0 && scrolled <= range };
    }

    // "Skip demo" shows the final beat at once and holds it, silently, while the page scrolls past
    // every beat on its way to the AI note; scrolling that has gone quiet ends the hold.
    let holding = false;
    let holdTimer = 0;
    const rearm = (ms = skipHoldMs) => {
      window.clearTimeout(holdTimer);
      holdTimer = window.setTimeout(() => {
        holding = false;
        caption.setAttribute('aria-live', 'polite');
        schedule();
      }, ms);
    };

    let frame = 0;
    let dwellTimer = 0;
    // `announce` is false for the first look after building, so a reader already past the end when the
    // demo arrives is not told they just reached it.
    function update(announce: boolean) {
      frame = 0;
      if (!stage) return;
      if (holding) {
        show(last);
        return;
      }
      const previous = current;
      show(position(stage).index);
      if (current !== last) {
        window.clearTimeout(dwellTimer);
      } else if (announce && previous !== last) {
        window.clearTimeout(dwellTimer);
        dwellTimer = window.setTimeout(() => {
          // Still on the last beat and still in the demo's track: a reader who has scrolled on past the demo
          // is also "on" the last beat by the arithmetic, and has not stayed.
          if (current === last && !holding && stage && position(stage).inside) document.dispatchEvent(new CustomEvent(demoFinalBeatEvent));
        }, finalDwellMs);
      }
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(() => update(true));
    }
    const onScroll = () => {
      if (holding) rearm();
      schedule();
    };
    // A resize can change the beat but is not the reader scrolling, so it never sends the event.
    const onResize = () => {
      if (!frame) frame = requestAnimationFrame(() => update(false));
    };
    const onSkip = (event: MouseEvent) => {
      // A new-tab or middle click leaves this page where it is, so there is nothing to hold for.
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      holding = true;
      // The live region is off while the hold lasts, so the final caption is not read out as focus
      // moves to the AI note.
      caption.setAttribute('aria-live', 'off');
      show(last);
      rearm(skipStartMs);
    };
    const skip = stageBar.querySelector<HTMLElement>('[data-demo-skip]');

    // The first caption goes in before the live region is in the page, so it is not announced.
    show(0);
    const heightBefore = root.offsetHeight;
    stage = built;
    root.prepend(built);
    root.setAttribute(readyAttribute, '');
    // The whole point is that the section does not move. If it did, undo it rather than shift links.
    if (Math.abs(root.offsetHeight - heightBefore) > 1) throw new Error('demo changed the section height');
    update(false);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    skip?.addEventListener('click', onSkip);
    stopListening = () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      skip?.removeEventListener('click', onSkip);
      window.clearTimeout(holdTimer);
      window.clearTimeout(dwellTimer);
      if (frame) cancelAnimationFrame(frame);
    };
    placeOf = () => {
      // Mid-skip the page is already on its way to the AI note; do not scroll over that.
      if (!stage || holding) return null;
      const { line, index, inside } = position(stage);
      return inside ? { line, index } : null;
    };
  } catch {
    teardown();
  }

  return () => {
    const place = placeOf();
    const hadFocus = stage?.contains(document.activeElement) ?? false;
    teardown();
    // A keyboard reader on the stage's Skip demo link keeps their place on the static one.
    if (hadFocus) root.querySelector<HTMLElement>('[data-demo-bar] [data-demo-skip]')?.focus({ preventScroll: true });
    // The static list sits where it did with the stage in place, so the page has not moved; only a
    // reader who was mid-demo needs the step for their beat brought to where the stage held it.
    if (!place) return;
    const step = root.querySelectorAll<HTMLElement>('[data-demo-beat]')[place.index];
    if (step) scrollBy({ top: step.getBoundingClientRect().top - place.line, behavior: 'instant' });
  };
}
