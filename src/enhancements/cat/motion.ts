// The cat's motion: pose changes, hops between cards, the moth beat, the curl on the demo's final beat, and
// the idle cat's eyes. cat.ts loads this only under full motion above phone width and calls `stop()` the
// moment that stops being true, which puts the static sitting pose back. Nothing here runs otherwise.
//
// Placement is cat.ts's job and has already happened when `transition` is called: the cat's element is on
// its new card (pinned or not, as Story 4.2 decides). A hop only offsets the cat's art, relative to where
// the cat will end up, and brings that offset to nothing frame by frame, so a card that scrolls during the
// hop never makes the cat drift. The offset is kept on the art (`[data-cat-art]`) and never on the root,
// so the contact shadow stays on the card.
//
// Everything that takes time runs on one clock that only advances in animation frames (at most 50ms each),
// so a hidden tab stops it and it carries on where it was. The CSS animations of the idle cat (breathing, tail
// flick, blink) are paused for a hidden tab with `data-cat-paused`, as the scenery pauses its own.
//
// Attributes on the cat's root, all its own: data-cat-alive (idle CSS on), data-cat-moving (a sequence is
// playing), data-cat-flying (in the air: no contact shadow), data-cat-paused (hidden tab), data-cat-pose.
import { demoFinalBeatEvent } from '../events.ts';
import { mothArt, mothViewBox, type PoseName } from './poses.ts';
import { showPose } from './pose.ts';

const hopMs = 900;
const stretchMs = 450;
const curlMs = 2500;
// How high the arc rises above the straight line, in px, and how far a pupil may travel, in drawing units.
const arcHeight = 16;
const lookLimit = 1.3;
// The feet's height in the 120 x 100 drawing is 97.4 of 100; offsets and scaling are about that point.
const feet = 0.974;

export type Snapshot = { x: number; y: number; width: number; pinned: boolean; gapTop: number };
export type Transition = { from: number; to: number; count: number; landing: boolean; snapshot: Snapshot };
export type Motion = {
  start(index: number, landing: boolean, count: number): void;
  stop(): void;
  // Cuts a hop, a stretch or a curl short, at its end state.
  interrupt(): void;
  // While held (the controller has the cat) the cat does not curl on the final beat or follow the cursor.
  hold(on: boolean): void;
  // Puts the cat at rest for the section it is in: the arrival pose, with no hop.
  rest(index: number, landing: boolean, count: number): void;
  snapshot(fromCard: HTMLElement | null): Snapshot;
  transition(t: Transition): void;
};

type Step = { ms: number; frame?: (p: number) => void; done?: () => void };
type Sequence = { steps: Iterator<Step>; final: () => void };

// Kept at module level, not per createMotion: cat.ts makes a new motion each time the mode comes back
// (reduced motion off, a window widened past the phone width), and the pounce is once per page load and a
// cat that has woken stays woken.
let mothPlayed = false;
let woken = false;

export function createMotion(root: HTMLElement): Motion {
  const art = root.querySelector<SVGElement>('[data-cat-art]')!;
  // Without the pose group nothing here can work, and cat.ts takes that as a failure and keeps the static cat.
  if (!root.querySelector('[data-cat-pose-art]')) throw new Error('the cat has no pose group');
  const html = document.documentElement;

  let running = false;
  let held = false;
  let moth: HTMLElement | null = null;
  // The moth after it has landed with the cat: fading out, and still the cat's to remove.
  let fading: { el: HTMLElement; timer: number } | null = null;

  // ---- poses ----
  function setPose(name: PoseName) {
    showPose(root, name);
    look(0, 0);
  }
  const pose = () => root.getAttribute('data-cat-pose');

  // ---- the clock and the sequence player ----
  let sequence: Sequence | null = null;
  let step: Step | null = null;
  let elapsed = 0;
  let last = 0;
  let frame = 0;

  function tick(now: number) {
    frame = 0;
    if (!sequence || !step) return;
    elapsed += last ? Math.min(now - last, 50) : 0;
    last = now;
    try {
      const p = step.ms > 0 ? Math.min(1, elapsed / step.ms) : 1;
      step.frame?.(p);
      if (p >= 1) {
        step.done?.();
        const next = sequence.steps.next();
        if (next.done) {
          finish();
          return;
        }
        step = next.value;
        elapsed = 0;
      }
    } catch {
      finish();
      return;
    }
    frame = requestAnimationFrame(tick);
  }

  function play(steps: Iterator<Step>, final: () => void) {
    settle();
    sequence = { steps, final };
    const first = steps.next();
    if (first.done) {
      finish();
      return;
    }
    step = first.value;
    elapsed = 0;
    last = 0;
    root.setAttribute('data-cat-moving', '');
    // The first offset goes on now, not a frame later: the cat is already on its new card, so a painted
    // frame without it would show the hop pose at the destination.
    try {
      step.frame?.(0);
    } catch {
      finish();
      return;
    }
    frame = requestAnimationFrame(tick);
  }

  // The sequence ends: its end state is the same whether it ran out or was cut short.
  function finish() {
    const done = sequence;
    sequence = null;
    step = null;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    root.removeAttribute('data-cat-moving');
    done?.final();
    // A still pointer is looked at again once the cat is back to sitting.
    if (running && pointer && !looking) looking = requestAnimationFrame(aim);
  }
  // Cuts a running sequence short, if there is one.
  function settle() {
    if (sequence) finish();
  }

  // ---- the art's offset ----
  function point() {
    const r = root.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height * feet, width: r.width };
  }
  function offsetArt(dx: number, dy: number, scale: number) {
    art.style.transformOrigin = `50% ${feet * 100}%`;
    art.style.transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${scale.toFixed(4)})`;
  }
  function clearArt() {
    art.style.transform = '';
    art.style.transformOrigin = '';
  }

  // ---- the moth ----
  // It lives in the cat's root, in the empty top-left of its box, which is the gap above the card's edge,
  // so it goes wherever the cat goes and the hidden-tab pause reaches it.
  function addMoth() {
    removeMoth();
    const el = document.createElement('span');
    el.setAttribute('data-cat-moth', '');
    el.innerHTML = `<svg viewBox="${mothViewBox}" focusable="false" aria-hidden="true">${mothArt}</svg>`;
    root.append(el);
    moth = el;
  }
  function removeMoth() {
    moth?.remove();
    moth = null;
    clearFading();
  }
  function clearFading() {
    if (!fading) return;
    window.clearTimeout(fading.timer);
    fading.el.remove();
    fading = null;
  }

  // ---- sequences ----
  function* hop(kind: 'plain' | 'wake' | 'pounce' | 'sleep', t: Transition): Generator<Step> {
    const start = t.snapshot;
    const s0 = start.width > 0 ? start.width / (point().width || start.width) : 1;
    root.setAttribute('data-cat-flying', '');
    if (kind === 'wake') {
      setPose('stretch');
      // Before it takes off the cat stays where it was on the screen, not where its new card is.
      yield {
        ms: stretchMs,
        frame: () => {
          const to = point();
          offsetArt(start.x - to.x, start.y - to.y, s0);
        },
      };
    }
    setPose('hop');
    yield {
      ms: hopMs,
      frame: (p) => {
        const to = point();
        const fx = 1 - p * p * p;
        const fy = (1 - p) * (1 - p);
        const arc = -arcHeight * 4 * p * (1 - p);
        offsetArt((start.x - to.x) * fx, (start.y - to.y) * fy + arc, s0 + (1 - s0) * p);
        if (kind === 'pounce') {
          // A frame after it was added, so it fades in.
          if (moth && p > 0.05 && !moth.hasAttribute('data-cat-moth-state')) moth.setAttribute('data-cat-moth-state', 'in');
          const wanted: PoseName = p > 0.3 && p < 0.7 ? 'pounce' : 'hop';
          if (pose() !== wanted) setPose(wanted);
          if (p >= 0.5 && moth && moth.getAttribute('data-cat-moth-state') === 'in') moth.setAttribute('data-cat-moth-state', 'away');
        }
      },
    };
  }

  function land(kind: 'plain' | 'wake' | 'pounce' | 'sleep') {
    clearArt();
    root.removeAttribute('data-cat-flying');
    setPose(kind === 'sleep' ? 'curled' : 'sitting');
    if (moth) {
      // It slips away over the gap and is gone; stop() takes it away at once if the mode ends meanwhile.
      clearFading();
      moth.setAttribute('data-cat-moth-state', 'gone');
      fading = { el: moth, timer: window.setTimeout(clearFading, 900) };
      moth = null;
    }
  }

  function* curl(): Generator<Step> {
    setPose('curled');
    yield { ms: curlMs };
  }

  // ---- the eyes ----
  function look(x: number, y: number) {
    root.style.setProperty('--cat-look-x', x.toFixed(2));
    root.style.setProperty('--cat-look-y', y.toFixed(2));
  }
  let pointer: { x: number; y: number } | null = null;
  let looking = 0;
  function aim() {
    looking = 0;
    const eyes = root.querySelector('[data-cat-eyes]');
    // Held: the holder aims the pupils (handle.look), not the cursor.
    if (held) return;
    if (!running || !pointer || !eyes || pose() !== 'sitting' || root.hasAttribute('data-cat-moving')) {
      if (running) look(0, 0);
      return;
    }
    const box = eyes.getBoundingClientRect();
    const dx = pointer.x - (box.left + box.width / 2);
    const dy = pointer.y - (box.top + box.height / 2);
    const distance = Math.hypot(dx, dy);
    if (distance < 1) return look(0, 0);
    const reach = lookLimit * Math.min(distance / 250, 1);
    look((dx / distance) * reach, (dy / distance) * reach);
  }
  const onPointer = (event: PointerEvent) => {
    if (html.getAttribute('data-pointer') !== 'fine' || event.pointerType === 'touch') return;
    pointer = { x: event.clientX, y: event.clientY };
    if (!looking) looking = requestAnimationFrame(aim);
  };

  // Arrival: nothing hops. The top of Landing is loafed, the footer asleep, everywhere else sitting.
  function rest(index: number, landing: boolean, count: number) {
    const asleep = index === count - 1 && count > 1;
    const loafed = landing && index === 0 && !woken;
    if (loafed) setPose('loaf');
    else if (asleep) setPose('curled');
    else setPose('sitting');
    if (!loafed) woken = true;
  }

  // ---- the demo's final beat ----
  const onFinalBeat = () => {
    // Not while hopping, and not on top of the footer's sleep.
    // Not while hopping, held, asleep, or purring: a curl on top of a purr would leave them fighting.
    if (!running || held || sequence || pose() === 'curled' || root.hasAttribute('data-cat-purring')) return;
    play(curl(), () => setPose('sitting'));
  };

  const onVisibility = () => root.toggleAttribute('data-cat-paused', document.hidden);

  return {
    start(index, landing, count) {
      if (running) return;
      running = true;
      rest(index, landing, count);
      root.setAttribute('data-cat-alive', '');
      onVisibility();
      document.addEventListener('visibilitychange', onVisibility);
      document.addEventListener('pointermove', onPointer, { passive: true });
      document.addEventListener(demoFinalBeatEvent, onFinalBeat);
    },

    stop() {
      if (!running) return;
      running = false;
      sequence = null;
      step = null;
      if (frame) cancelAnimationFrame(frame);
      if (looking) cancelAnimationFrame(looking);
      frame = looking = 0;
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('pointermove', onPointer);
      document.removeEventListener(demoFinalBeatEvent, onFinalBeat);
      removeMoth();
      clearArt();
      for (const name of ['data-cat-alive', 'data-cat-moving', 'data-cat-flying', 'data-cat-paused']) root.removeAttribute(name);
      for (const name of ['--cat-look-x', '--cat-look-y']) root.style.removeProperty(name);
      // The static pose, as Cat.astro renders it.
      showPose(root, 'static');
    },

    interrupt: settle,

    hold(on) {
      held = on;
      if (on) {
        settle();
        look(0, 0);
      }
    },

    rest(index, landing, count) {
      if (!running) return;
      settle();
      rest(index, landing, count);
    },

    // Taken before cat.ts moves the cat: where its feet are on the screen now.
    snapshot(fromCard) {
      settle();
      const p = point();
      const gapTop = fromCard ? fromCard.getBoundingClientRect().bottom : p.y;
      return { ...p, pinned: root.hasAttribute('data-cat-pinned'), gapTop };
    },

    transition(t) {
      if (!running) return;
      const down = t.to > t.from;
      const kind =
        t.to === t.count - 1 && t.count > 1
          ? 'sleep'
          : down && t.from === 0 && !woken && pose() === 'loaf'
            ? 'wake'
            : down && t.landing && !mothPlayed && t.from === 1 && t.to === 2
              ? 'pounce'
              : 'plain';
      woken = true;
      settle();
      // A cat riding a card (not pinned in the gutter) starts its hop at the top of the gap below that
      // card, so it never crosses the card's text on the way down.
      const snapshot = t.snapshot.pinned ? t.snapshot : { ...t.snapshot, y: Math.max(t.snapshot.y, t.snapshot.gapTop) };
      // A jump (an anchor, a scroll to the top) leaves the cat's start off the screen: it just arrives.
      if (snapshot.y < 0 || snapshot.y > html.clientHeight) {
        land(kind);
        return;
      }
      if (kind === 'pounce') {
        mothPlayed = true;
        addMoth();
      }
      play(hop(kind, { ...t, snapshot }), () => land(kind));
    },
  };
}
