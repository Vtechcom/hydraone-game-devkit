import type { Direction } from './sim.ts';

const SWIPE_PIXELS = 24;

/**
 * Calls `steer` for arrow keys, swipes and taps on either half of `target`, and `use` for the
 * space bar and the up arrow. Returns a cleanup function.
 */
export function listen(target: HTMLElement, steer: (direction: Direction) => void, use?: () => void): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  let start: { id: number; x: number } | null = null;

  window.addEventListener(
    'keydown',
    (event) => {
      if (use && (event.code === 'Space' || event.key === 'ArrowUp')) {
        event.preventDefault();
        if (!event.repeat) use();
        return;
      }
      const direction = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
      if (direction === 0) return;
      event.preventDefault();
      if (!event.repeat) steer(direction);
    },
    { signal },
  );
  target.addEventListener(
    'pointerdown',
    (event) => {
      event.preventDefault();
      target.focus();
      start = { id: event.pointerId, x: event.clientX };
    },
    { signal },
  );
  // A swipe steers as soon as it is long enough; a press that never moved is a tap.
  target.addEventListener(
    'pointermove',
    (event) => {
      if (start?.id !== event.pointerId) return;
      const moved = event.clientX - start.x;
      if (Math.abs(moved) < SWIPE_PIXELS) return;
      steer(moved < 0 ? -1 : 1);
      start = null;
    },
    { signal },
  );
  target.addEventListener(
    'pointerup',
    (event) => {
      if (start?.id !== event.pointerId) return;
      const box = target.getBoundingClientRect();
      steer(event.clientX < box.left + box.width / 2 ? -1 : 1);
      start = null;
    },
    { signal },
  );
  target.addEventListener('pointercancel', () => (start = null), { signal });
  return () => controller.abort();
}
