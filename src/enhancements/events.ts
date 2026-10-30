// Registry of every cross-module event. Unregistered event names are forbidden.
// state events: the emitter also mirrors the current value to <html> attributes it alone writes.

export const motionChangeEvent = 'pf:motion:change';

export type MotionChangeDetail = {
  motion: 'full' | 'reduced';
  width: 'phone' | 'wide';
  pointer: 'fine' | 'coarse';
};

// moment event: a one-off signal with no state behind it. The demo emits it each time the reader
// scrolls into its last beat (never on skip). Nothing has to listen.
export const demoFinalBeatEvent = 'pf:demo:final-beat';

// state event: the easter egg emits it when its window opens or closes, and mirrors it to <html data-egg>
// (`open`, or absent). Nothing has to listen: the scroll lock and the freeze are the egg's own CSS.
export const eggChangeEvent = 'pf:egg:change';

export type EggChangeDetail = { open: boolean };

export const events = {
  [motionChangeEvent]: {
    kind: 'state',
    emitter: 'motion gate',
    mirrors: ['data-motion', 'data-width', 'data-pointer'],
  },
  [demoFinalBeatEvent]: {
    kind: 'moment',
    emitter: 'NIST demo',
  },
  [eggChangeEvent]: {
    kind: 'state',
    emitter: 'easter egg',
    mirrors: ['data-egg'],
  },
} as const;

declare global {
  interface DocumentEventMap {
    'pf:motion:change': CustomEvent<MotionChangeDetail>;
    'pf:demo:final-beat': CustomEvent<void>;
    'pf:egg:change': CustomEvent<EggChangeDetail>;
  }
}
