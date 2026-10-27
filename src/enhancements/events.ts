// Registry of every cross-module event. Unregistered event names are forbidden.
// state events: the emitter also mirrors the current value to <html> attributes it alone writes.

export const motionChangeEvent = 'pf:motion:change';

export type MotionChangeDetail = {
  motion: 'full' | 'reduced';
  width: 'phone' | 'narrow' | 'wide';
  pointer: 'fine' | 'coarse';
};

// moment event: a one-off signal with no state behind it. The demo emits it each time the reader
// scrolls into its last beat (never on skip). Nothing has to listen.
export const demoFinalBeatEvent = 'pf:demo:final-beat';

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
} as const;

declare global {
  interface DocumentEventMap {
    'pf:motion:change': CustomEvent<MotionChangeDetail>;
    'pf:demo:final-beat': CustomEvent<void>;
  }
}
