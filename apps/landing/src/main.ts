/**
 * Progressive enhancement only. The page is complete without this file: it
 * shows the finished game and every command for the default agent.
 */
import { CHECKPOINTS } from './render/art.ts';

const car = document.querySelector<SVGGElement>('.hero-car');
const screen = document.querySelector<HTMLElement>('.screen');
const boards = [...document.querySelectorAll<HTMLElement>('.board')];

const go = (step: number): void => {
  const x = CHECKPOINTS[step - 1];
  if (!car || !screen || x === undefined) return;
  car.style.transform = `translate(${x}px, 790px)`;
  screen.dataset.step = String(step);
  for (const board of boards) {
    const current = board.dataset.step === String(step);
    board.toggleAttribute('aria-current', current);
    if (current) board.setAttribute('aria-current', 'step');
    board.querySelector('.board-title')?.setAttribute('aria-pressed', String(current));
  }
};

for (const board of boards) {
  for (const type of ['pointerenter', 'focusin', 'click']) {
    board.addEventListener(type, () => go(Number(board.dataset.step)));
  }
}

// The one authored moment: on load the car drives from the start line to the
// last checkpoint. CSS turns the transition off for reduced motion.
if (car && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  car.style.transition = 'none';
  car.style.transform = 'translate(190px, 790px)';
  car.getBoundingClientRect();
  requestAnimationFrame(() => {
    car.style.transition = '';
    car.style.transform = `translate(${CHECKPOINTS[3]}px, 790px)`;
  });
}

// The picked agent survives a language switch, for this tab only.
const AGENT_KEY = 'agent';
for (const radio of document.querySelectorAll<HTMLInputElement>('input[name="agent"]')) {
  if (radio.value === sessionStorage.getItem(AGENT_KEY)) radio.checked = true;
  radio.addEventListener('change', () => sessionStorage.setItem(AGENT_KEY, radio.value));
}

// Switching language keeps the reader on the same section.
for (const link of document.querySelectorAll<HTMLAnchorElement>('.lang a')) {
  link.addEventListener('click', () => {
    link.hash = location.hash;
  });
}
