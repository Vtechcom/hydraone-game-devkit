/**
 * The hero plays itself: each step card takes its turn, the screen builds up
 * with it, and going from the last card back to the first the car drives a full
 * lap, collecting the coins on the way. Pointing at or focusing a card holds it. Readers who ask for reduced
 * motion get no autoplay, and everyone else gets a pause button.
 */
import { CHECKPOINTS } from './render/art.ts';

const DWELL = 2600;
const HOP = 800;
const LAP = 3600;

export const startCarousel = (): void => {
  const stage = document.querySelector<HTMLElement>('.stage');
  const screen = document.querySelector<HTMLElement>('.screen');
  const view = document.querySelector<HTMLElement>('.screen-view');
  const track = document.querySelector<SVGElement>('.track');
  const lane = document.querySelector<SVGPathElement>('.lap');
  const car = document.querySelector<SVGGElement>('.hero-car');
  const steps = document.querySelector<HTMLElement>('.steps');
  const toggle = document.querySelector<HTMLButtonElement>('.motion-toggle');
  const boards = [...document.querySelectorAll<HTMLElement>('.board')];
  const coins = [...document.querySelectorAll<SVGGElement>('.track .coin')];
  if (!stage || !screen || !view || !track || !lane || !car || !steps || !toggle) return;

  const animated = matchMedia('(prefers-reduced-motion: no-preference)').matches;
  // The car's position is its distance along the lap, which starts on the bottom straight at x = 150.
  const length = lane.getTotalLength();
  const stop = (step: number): number => (CHECKPOINTS[step - 1] ?? 0) - 150;

  let step = 4;
  let at = stop(step);
  let playing = animated;
  let held = false;
  let onScreen = true;
  let timer = 0;
  let frame = 0;
  /** The move under way, kept so that pausing can resume it. */
  let move: { to: number; duration: number; done?: () => void } | undefined;

  /** Where the car was at the last frame, to tell which coins it has just passed. */
  let was = at;

  /** Coins it drives over are taken; a new lap puts them back. */
  const collect = (distance: number): void => {
    for (const coin of coins) {
      const here = Number(coin.dataset.at);
      if (distance < was - length / 2) coin.classList.remove('taken');
      if (was < here && distance >= here) coin.classList.add('taken');
    }
    was = distance;
  };

  const place = (): void => {
    const distance = ((at % length) + length) % length;
    collect(distance);
    const point = lane.getPointAtLength(distance);
    const ahead = lane.getPointAtLength((distance + 2) % length);
    const angle = (Math.atan2(ahead.y - point.y, ahead.x - point.x) * 180) / Math.PI;
    car.style.transform = `translate(${point.x}px, ${point.y}px) rotate(${angle}deg)`;
  };

  const show = (next: number): void => {
    step = next;
    screen.dataset.step = String(next);
    for (const board of boards) {
      const current = board.dataset.step === String(next);
      if (current) board.setAttribute('aria-current', 'step');
      else board.removeAttribute('aria-current');
      board.querySelector('.board-title')?.setAttribute('aria-pressed', String(current));
    }
  };

  /** The lamps and the flame of a moving car. */
  const throttle = (moving: boolean): void => {
    car.classList.toggle('moving', moving);
    car.classList.toggle('boost', moving && (move?.duration ?? 0) >= LAP / 2);
  };

  const drive = (to: number, duration: number, done?: () => void): void => {
    cancelAnimationFrame(frame);
    move = done ? { to, duration, done } : { to, duration };
    // Below the circuit layout the track is hidden, so there is nothing to wait for.
    if (!animated || getComputedStyle(track).display === 'none') {
      at = to % length;
      place();
      move = undefined;
      done?.();
      return;
    }
    const from = at;
    throttle(true);
    const began = performance.now();
    const tick = (now: number): void => {
      const t = Math.min(1, Math.max(0, (now - began) / duration));
      const eased = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      at = from + (to - from) * eased;
      place();
      if (t < 1) {
        frame = requestAnimationFrame(tick);
        return;
      }
      at = to % length;
      move = undefined;
      throttle(false);
      done?.();
    };
    frame = requestAnimationFrame(tick);
  };

  const running = (): boolean => playing && !held && onScreen;

  const advance = (): void => {
    if (step < boards.length) {
      show(step + 1);
      drive(stop(step), HOP, schedule);
      return;
    }
    // Last card back to the first: once around the circuit, then light card 1.
    drive(length + stop(1), LAP, () => {
      show(1);
      schedule();
    });
  };

  const schedule = (): void => {
    clearTimeout(timer);
    if (running()) timer = window.setTimeout(advance, DWELL);
  };

  /** Finishes an interrupted move, or waits for the next turn. */
  const resume = (): void => {
    if (!running()) return;
    if (move) drive(move.to, move.duration * Math.min(1, Math.abs(move.to - at) / Math.max(1, length)) + HOP, move.done);
    else schedule();
  };

  const suspend = (): void => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    throttle(false);
  };

  /** Stops the sample screen and the coins with the car. */
  const freeze = (): void => {
    stage.classList.toggle('paused', !playing || !onScreen);
  };

  /** The reader's own choice: go straight there, and stay while they look. */
  const choose = (next: number): void => {
    held = true;
    clearTimeout(timer);
    view.setAttribute('aria-live', 'polite');
    show(next);
    drive(stop(next), HOP);
  };

  const release = (): void => {
    held = false;
    view.setAttribute('aria-live', 'off');
    schedule();
  };

  for (const board of boards) {
    for (const type of ['pointerenter', 'focusin', 'click']) {
      board.addEventListener(type, () => choose(Number(board.dataset.step)));
    }
  }
  steps.addEventListener('pointerleave', release);
  steps.addEventListener('focusout', (event) => {
    if (!steps.contains(event.relatedTarget as Node | null)) release();
  });

  const label = (): void => {
    toggle.dataset.state = playing ? 'playing' : 'paused';
    toggle.setAttribute('aria-label', (playing ? toggle.dataset.pause : toggle.dataset.play) ?? '');
    toggle.title = toggle.getAttribute('aria-label') ?? '';
  };
  toggle.addEventListener('click', () => {
    playing = !playing;
    label();
    freeze();
    if (playing) resume();
    else suspend();
  });

  place();
  if (!animated) return;

  view.setAttribute('aria-live', 'off');
  label();
  toggle.hidden = false;
  new IntersectionObserver((entries) => {
    const visible = entries.some((entry) => entry.isIntersecting);
    if (visible === onScreen) return;
    onScreen = visible;
    freeze();
    if (visible) resume();
    else suspend();
  }).observe(stage);
  schedule();
};
