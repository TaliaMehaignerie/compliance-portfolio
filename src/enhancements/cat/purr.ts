// The purr: the purring pose for about two seconds, and the clip. cat.ts loads this on the first pet, so
// nothing here (not even the audio) exists on a page nobody has petted. The sound plays only from a
// deliberate activation of a button (or the controller's purr(), which the easter egg calls from its
// own pet), never on load, scroll, hover or focus, and in every motion mode; the lines drift under full
// motion by CSS and are simply drawn under reduced motion and on phones. Each cat goes back to the pose
// it had, so a loafing or curled cat purrs and then settles again. One cat purrs at a time: petting
// another ends the first one's purr (there is one clip).
//
// The clip is `purr.mp3` beside this file, imported (never from `public/`) so the build drops it with the
// cat flag. The committed file is an empty placeholder: playing it fails, silently, until the real clip is
// put there.
import purrUrl from './purr.mp3?url';
import { showPose } from './pose.ts';
import type { PoseName } from './poses.ts';

const purrMs = 2000;
const volume = 0.35;

// What the cat on each root had before it purred, and its two-second timer.
const purring = new Map<HTMLElement, { restore: PoseName; timer: number }>();
let audio: HTMLAudioElement | null = null;

function sound() {
  try {
    audio ??= new Audio(purrUrl);
    audio.volume = volume;
    audio.currentTime = 0;
    void audio.play().catch(() => {
      // A browser that will not play it, or the placeholder: the cat purrs without a sound.
    });
  } catch {
    // Same.
  }
}

// Purring now. A pet while it is already purring restarts the two seconds.
export function pet(root: HTMLElement) {
  for (const other of [...purring.keys()]) if (other !== root) end(other);
  sound();
  let state = purring.get(root);
  if (!state) {
    // Whatever it is doing when petted, except purring (a pose a holder set): that settles to sitting.
    const now = root.getAttribute('data-cat-pose') as PoseName | null;
    state = { restore: now && now !== 'purring' ? now : 'sitting', timer: 0 };
    purring.set(root, state);
  }
  showPose(root, 'purring');
  root.setAttribute('data-cat-purring', '');
  window.clearTimeout(state.timer);
  state.timer = window.setTimeout(() => end(root), purrMs);
}

// Ends the cat's purr, if there is one, and puts the pose it replaced back.
export function end(root: HTMLElement) {
  const state = purring.get(root);
  if (!state) return;
  window.clearTimeout(state.timer);
  purring.delete(root);
  root.removeAttribute('data-cat-purring');
  // The clip stops with the purr, whatever ended it (the time, another cat, the holder).
  try {
    audio?.pause();
  } catch {
    // Nothing to stop.
  }
  showPose(root, state.restore);
}

export const isPurring = (root: HTMLElement) => purring.has(root);
