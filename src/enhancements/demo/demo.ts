// The sticky, scroll-driven NIST demo. It enhances the static sequence in place: the original bar
// and list stay in the page, hidden but keeping their height, and act as the scroll track. A sticky
// stage is inserted in front of them and the list is pulled up by the stage's height (demo.css), so
// the section's height never changes and deep links do not shift. Beats come only from the static
// DOM; this module imports no content data.
// `data-demo-ready` is set last, once the stage is built; any failure undoes everything.
import { beatIndex } from './progress.ts';

const readyAttribute = 'data-demo-ready';
const barText = 'Demo of the live tool · plays as you scroll';
const hardBlockId = 'hard-block';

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

// Returns a teardown. Throws nothing: on failure it has already undone its own work.
export function enhance(root: HTMLElement): () => void {
  let stage: HTMLElement | null = null;
  let stopListening = () => {};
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

    let frame = 0;
    function update() {
      frame = 0;
      if (!stage) return;
      const rect = root.getBoundingClientRect();
      const stickyLine = parseFloat(getComputedStyle(stage).top) || 0;
      show(beatIndex(stickyLine - rect.top, rect.height - stage.offsetHeight, beats.length));
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    // The first caption goes in before the live region is in the page, so it is not announced.
    show(0);
    const heightBefore = root.offsetHeight;
    stage = built;
    root.prepend(built);
    root.setAttribute(readyAttribute, '');
    // The whole point is that the section does not move. If it did, undo it rather than shift links.
    if (Math.abs(root.offsetHeight - heightBefore) > 1) throw new Error('demo changed the section height');
    update();

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    stopListening = () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  } catch {
    teardown();
  }
  return teardown;
}
