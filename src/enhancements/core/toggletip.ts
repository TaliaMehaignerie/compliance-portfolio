// Toggletip enhancement. The native popover already opens on click and Enter, closes on Esc and
// outside click, and keeps one open at a time; this adds three things on top:
//   - opens when a term gets keyboard focus (a mouse click is left to the native toggle),
//   - opens on hover, only when <html data-pointer="fine"> (the motion gate owns that attribute),
//   - closes on blur.
// It is progressive: any failure here leaves the native behavior intact. No custom events.

const wrapperSelector = '.term';
const buttonSelector = '.term__btn';
const popoverSelector = '.term__pop';
const hoverCloseDelay = 150;

// A popover opened by focus or hover is "auto". A click on its term while auto keeps it open
// (and pins it) instead of letting the native toggle shut it again.
const auto = new WeakSet<HTMLElement>();

let closeTimer: number | undefined;
let escapeFrom: HTMLElement | null = null;
let restoringFocus = false;
let pressedWrapper: Element | null = null;

const popoverOf = (wrapper: Element) => wrapper.querySelector<HTMLElement>(popoverSelector);
const buttonOf = (wrapper: Element) => wrapper.querySelector<HTMLElement>(buttonSelector);
const isOpen = (popover: HTMLElement) => popover.matches(':popover-open');

function open(wrapper: Element) {
  const popover = popoverOf(wrapper);
  if (!popover || isOpen(popover)) return;
  try {
    popover.showPopover();
    auto.add(wrapper as HTMLElement);
  } catch {
    // The native popover is still wired to the button.
  }
}

function close(wrapper: Element) {
  const popover = popoverOf(wrapper);
  if (!popover || !isOpen(popover)) return;
  try {
    popover.hidePopover();
  } catch {
    // Already closed.
  }
}

function target(event: Event): Element | null {
  return event.target instanceof Element ? event.target : null;
}

function wrapperOf(event: Event): HTMLElement | null {
  return target(event)?.closest<HTMLElement>(wrapperSelector) ?? null;
}

function init() {
  const root = document.documentElement;

  document.addEventListener('focusin', (event) => {
    const wrapper = wrapperOf(event);
    const button = target(event)?.closest(buttonSelector);
    if (!wrapper || !button || restoringFocus) return;
    // :focus-visible is true for keyboard focus and false for a mouse click.
    if (button.matches(':focus-visible')) open(wrapper);
  });

  document.addEventListener('focusout', (event) => {
    const wrapper = wrapperOf(event);
    if (!wrapper || !target(event)?.closest(buttonSelector)) return;
    const next = (event as FocusEvent).relatedTarget;
    if (next instanceof Node && wrapper.contains(next)) return;
    // Pressing inside the open definition moves focus to the page; that must not close it.
    if (pressedWrapper === wrapper) return;
    close(wrapper);
  });

  document.addEventListener('mousedown', (event) => {
    pressedWrapper = wrapperOf(event);
  });

  document.addEventListener('mouseup', () => {
    pressedWrapper = null;
  });

  document.addEventListener('click', (event) => {
    const wrapper = wrapperOf(event);
    if (!wrapper || !target(event)?.closest(buttonSelector)) return;
    const popover = popoverOf(wrapper);
    if (popover && isOpen(popover) && auto.has(wrapper)) {
      // Opened by focus or hover: the click keeps it open instead of toggling it shut.
      event.preventDefault();
      auto.delete(wrapper);
    }
  });

  document.addEventListener('mouseover', (event) => {
    const wrapper = wrapperOf(event);
    if (!wrapper) return;
    window.clearTimeout(closeTimer);
    if (root.getAttribute('data-pointer') !== 'fine') return;
    if (target(event)?.closest(buttonSelector)) open(wrapper);
  });

  document.addEventListener('mouseout', (event) => {
    const wrapper = wrapperOf(event);
    if (!wrapper || root.getAttribute('data-pointer') !== 'fine') return;
    const next = (event as MouseEvent).relatedTarget;
    if (next instanceof Node && wrapper.contains(next)) return;
    // Only a popover that hover or focus opened closes on leave; a clicked one stays.
    if (!auto.has(wrapper)) return;
    window.clearTimeout(closeTimer);
    closeTimer = window.setTimeout(() => {
      if (wrapper.matches(':hover') || wrapper.contains(document.activeElement)) return;
      close(wrapper);
    }, hoverCloseDelay);
  });

  // Esc closes natively. Put focus back on the term, without letting that focus reopen it.
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const openPopover = document.querySelector<HTMLElement>(`${popoverSelector}:popover-open`);
    escapeFrom = openPopover?.closest<HTMLElement>(wrapperSelector) ?? null;
  });

  document.addEventListener(
    'toggle',
    (event) => {
      const popover = target(event);
      if (!popover?.matches(popoverSelector)) return;
      const wrapper = popover.closest<HTMLElement>(wrapperSelector);
      if (!wrapper || (event as ToggleEvent).newState !== 'closed') return;
      auto.delete(wrapper);
      if (escapeFrom === wrapper) {
        escapeFrom = null;
        restoringFocus = true;
        try {
          buttonOf(wrapper)?.focus();
        } finally {
          restoringFocus = false;
        }
      }
    },
    true,
  );
}

try {
  init();
} catch {
  // Leave the native popover behavior as it is.
}
