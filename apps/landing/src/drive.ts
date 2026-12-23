/**
 * Everything that follows the reader's scrolling: the car down the left side
 * faces the way they go and makes a U-turn when they turn back, it celebrates
 * when the finish line passes under it, and the cars of the game picture pull
 * ahead. Readers who ask for reduced motion get the headings and the finish
 * without the movement.
 */
import { celebrate } from './celebrate.ts';

const TURN = 700;
const SPIN = 900;
/** Scrolling back this many pixels turns the car round; less is a wobble of the finger. */
const SLACK = 24;

export const startDrive = (): void => {
  const holder = document.querySelector<HTMLElement>('.lane-car');
  const car = document.querySelector<SVGElement>('.lane-car-svg');
  const finish = document.querySelector<HTMLElement>('#finish');
  const race = document.querySelector<SVGElement>('.race-art');
  if (!holder || !car || !finish) return;

  const animated = matchMedia('(prefers-reduced-motion: no-preference)').matches;
  /** Without the bounce past either end that some phones add: that is not the reader turning back. */
  const position = (): number => Math.max(0, Math.min(scrollY, document.documentElement.scrollHeight - innerHeight));
  let last = position();
  /** Pixels scrolled against the way the car faces. */
  let back = 0;
  /** Degrees; 90 points down the page. It only grows, so every turn goes the same way round. */
  let angle = 90;
  let down = true;
  let won = false;
  let queued = false;
  let rest = 0;

  const pose = (degrees: number, swing = 0): string =>
    `translate(-50%, -50%) translateX(${swing}px) rotate(${degrees}deg)`;

  const turnRound = (): void => {
    const from = angle;
    angle += 180;
    down = !down;
    car.style.setProperty('--turn', `${angle}deg`);
    if (!animated) return;
    // Out to one side and back, as a U-turn goes.
    const swing = (down ? -1 : 1) * Math.min(18, holder.clientWidth * 0.3);
    car.animate([{ transform: pose(from) }, { transform: pose(from + 90, swing) }, { transform: pose(angle) }], {
      duration: TURN,
      easing: 'cubic-bezier(0.45, 0, 0.25, 1)',
    });
    holder.classList.remove('skid');
    // Reading the layout restarts the animation of the skid mark.
    void holder.offsetWidth;
    holder.classList.add('skid');
  };

  const arrive = (): void => {
    finish.classList.add('won');
    if (!animated) return;
    car.animate([{ transform: pose(angle) }, { transform: pose(angle + 360) }], {
      duration: SPIN,
      easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    });
    celebrate();
  };

  const update = (): void => {
    queued = false;
    const moved = position() - last;
    last += moved;

    if (moved !== 0) {
      if (down === moved > 0) back = 0;
      else back += Math.abs(moved);
      if (back > SLACK) {
        back = 0;
        turnRound();
      }
      // The tail lamps stretch with the speed of the scroll.
      car.style.setProperty('--trail', String(Math.min(1.1, 0.35 + Math.abs(moved) / 40)));
      clearTimeout(rest);
      rest = window.setTimeout(() => car.style.setProperty('--trail', '0.15'), 160);
    }

    const line = finish.getBoundingClientRect().top;
    const nose = holder.getBoundingClientRect().top;
    if (!won && down && line < nose - 24) {
      won = true;
      arrive();
    } else if (won && line > nose + 160) {
      won = false;
      finish.classList.remove('won');
    }

    if (race && animated) {
      const box = race.getBoundingClientRect();
      const passed = (innerHeight - box.top) / (innerHeight + box.height);
      race.style.setProperty('--p', String(Math.min(1, Math.max(0, passed))));
    }
  };

  const queue = (): void => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  queue();
};
