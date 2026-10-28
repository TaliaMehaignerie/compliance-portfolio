// The purr: the purring pose for about two seconds, and the clip. cat.ts loads this on the first pet, so
// nothing here (not even the audio) exists on a page nobody has petted. The sound plays only from a
// deliberate activation of the button (or the controller's purr(), which the easter egg calls from its
// own pet), never on load, scroll, hover or focus, and in every motion mode; the lines drift under full
// motion by CSS and are simply drawn under reduced motion and on phones. The cat goes back to the pose it
// had, so a sleeping or loafed cat purrs and then settles again.
//
// The clip is `purr.mp3` beside this file, imported (never from `public/`) so the build drops it with the
// cat flag. The committed file is an empty placeholder: playing it fails, silently, until the real clip is
// put there.
import purrUrl from './purr.mp3?url';
import { showPose } from './pose.ts';
import type { PoseName } from './poses.ts';

const purrMs = 2000;
const volume = 0.35;

let timer = 0;
let restore: PoseName | null = null;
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
  sound();
  if (restore === null) {
    // Whatever it is doing when petted, except purring (a pose a holder set): that settles to the static pose.
    const now = root.getAttribute('data-cat-pose') as PoseName | null;
    restore = now && now !== 'purring' ? now : 'static';
  }
  showPose(root, 'purring');
  root.setAttribute('data-cat-purring', '');
  window.clearTimeout(timer);
  timer = window.setTimeout(() => end(root), purrMs);
}

// Ends the purr, if there is one, and puts the pose it replaced back.
export function end(root: HTMLElement) {
  if (restore === null) return;
  window.clearTimeout(timer);
  root.removeAttribute('data-cat-purring');
  // The clip stops with the purr, whatever ended it (the time, a new section, the holder).
  try {
    audio?.pause();
  } catch {
    // Nothing to stop.
  }
  showPose(root, restore);
  restore = null;
}
