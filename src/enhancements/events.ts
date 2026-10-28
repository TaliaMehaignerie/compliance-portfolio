// Registry of every cross-module event. Unregistered event names are forbidden.
// state events: the emitter also mirrors the current value to <html> attributes it alone writes.

export const motionChangeEvent = 'pf:motion:change';

export type MotionChangeDetail = {
  motion: 'full' | 'reduced';
  width: 'phone' | 'narrow' | 'wide';
  pointer: 'fine' | 'coarse';
};

// The section observer sends this when the section the reader is in changes, and once at start
// (previous is null). `current` and `previous` are `data-section` values.
export const sectionChangeEvent = 'pf:sections:current-change';

export type SectionChangeDetail = { current: string; previous: string | null };

// moment event: a one-off signal with no state behind it. The demo emits it each time the reader
// scrolls into its last beat (never on skip). Nothing has to listen.
export const demoFinalBeatEvent = 'pf:demo:final-beat';

export const events = {
  [motionChangeEvent]: {
    kind: 'state',
    emitter: 'motion gate',
    mirrors: ['data-motion', 'data-width', 'data-pointer'],
  },
  [sectionChangeEvent]: {
    kind: 'state',
    emitter: 'section observer',
    mirrors: ['data-current-section'],
  },
  [demoFinalBeatEvent]: {
    kind: 'moment',
    emitter: 'NIST demo',
  },
} as const;

declare global {
  interface DocumentEventMap {
    'pf:motion:change': CustomEvent<MotionChangeDetail>;
    'pf:sections:current-change': CustomEvent<SectionChangeDetail>;
    'pf:demo:final-beat': CustomEvent<void>;
  }
}
