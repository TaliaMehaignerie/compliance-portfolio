// Registry of every cross-module event. Unregistered event names are forbidden.
// state events: the emitter also mirrors the current value to <html> attributes it alone writes.

export const motionChangeEvent = 'pf:motion:change';

export type MotionChangeDetail = {
  motion: 'full' | 'reduced';
  width: 'phone' | 'narrow' | 'wide';
  pointer: 'fine' | 'coarse';
};

export const events = {
  [motionChangeEvent]: {
    kind: 'state',
    emitter: 'motion gate',
    mirrors: ['data-motion', 'data-width', 'data-pointer'],
  },
} as const;

declare global {
  interface DocumentEventMap {
    'pf:motion:change': CustomEvent<MotionChangeDetail>;
  }
}
