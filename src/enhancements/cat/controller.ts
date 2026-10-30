// The cat's controller: the only way another module (the easter egg, Epic 5) drives a cat. The cat owns
// its poses and its purr sound; this file imports neither, so a module that imports it pulls in nothing of
// them. cat.ts registers itself here; with no cat (the flag off, or its init failed) `acquire()` is null.
//
// `acquire()` takes the cat on the page that was petted last, or else the one nearest the middle of the
// window. `acquire({ at })` renders an extra cat (curled) in an element of the caller's, with its own
// button, and `release()` removes it. While a handle is held its cat's idle motion (blink, pupils) pauses
// and a pet only tells the listeners: the holder decides what it does.
import type { CatPlace } from './markup.ts';
import type { PoseName } from './poses.ts';

export type CatHandle = {
  pose(name: PoseName): void;
  // Where the pupils look, in drawing units from the middle of the eye; the cat keeps them inside the iris.
  look(x: number, y: number): void;
  purr(): void;
  release(): void;
};
// `at` must be a positioning context (the cat sits on its top edge); a static one is made relative until release.
export type CatOptions = { at: HTMLElement; place?: CatPlace };
export type CatDriver = { acquire(options?: CatOptions): CatHandle | null };

let driver: CatDriver | null = null;
const listeners = new Set<() => void>();

// The cat's own use only.
function registerCat(next: CatDriver | null) {
  driver = next;
}
function announcePet() {
  for (const listener of [...listeners]) {
    try {
      listener();
    } catch {
      // One listener's failure is not another's.
    }
  }
}

// Null when there is no cat, or a plain acquire() finds it already held, and null until the cat has
// registered itself (at its own script's start): ask for it when it is needed (on the first pet, say), not at load.
function acquire(options?: CatOptions): CatHandle | null {
  return driver?.acquire(options) ?? null;
}

// Called on each activation of any "Pet the cat" button. Returns a function that stops listening.
function onPet(listener: () => void): () => void {
  // Each registration is its own entry, so adding the same function twice and removing one leaves one.
  const entry = () => listener();
  listeners.add(entry);
  return () => void listeners.delete(entry);
}

// One object, so a bundler keeps all of it (a lone function nothing imports yet would be dropped from the
// shared chunk): other modules use `controller.acquire()` and `controller.onPet()`; `registerCat` and
// `announcePet` are the cat's own.
export const controller = { acquire, onPet, registerCat, announcePet };
