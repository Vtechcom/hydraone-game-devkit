/**
 * Progressive enhancement only. The page is complete without this file: it
 * shows the finished game and every command for the default agent.
 */
import { startCarousel } from './carousel.ts';
import { startDrive } from './drive.ts';

startCarousel();
startDrive();

// Step 1 and the "open your agent" guide are two views of one choice. It
// survives a language switch, for this tab only.
const AGENT_KEY = 'agent';
const choices = [...document.querySelectorAll<HTMLInputElement>('input[name="agent"], input[name="guide"]')];
const pick = (agent: string): void => {
  for (const radio of choices) {
    if (radio.value === agent) radio.checked = true;
  }
  sessionStorage.setItem(AGENT_KEY, agent);
};
const saved = sessionStorage.getItem(AGENT_KEY);
if (saved) pick(saved);
for (const radio of choices) radio.addEventListener('change', () => pick(radio.value));

// The copy buttons only exist for readers with JavaScript.
for (const button of document.querySelectorAll<HTMLButtonElement>('.copy')) {
  const source = document.getElementById(button.dataset.copy ?? '');
  if (!source) continue;
  const text = button.querySelector('span');
  if (!text) continue;
  const label = text.textContent;
  let reset = 0;
  const say = (message: string): void => {
    text.textContent = message;
    clearTimeout(reset);
    reset = window.setTimeout(() => (text.textContent = label), 2500);
  };
  button.hidden = false;
  button.addEventListener('click', () => {
    navigator.clipboard.writeText(source.textContent).then(
      () => say(button.dataset.done ?? ''),
      () => {
        getSelection()?.selectAllChildren(source);
        say(button.dataset.selected ?? '');
      },
    );
  });
}

// The header shows which section is on screen.
const links = new Map(
  [...document.querySelectorAll<HTMLAnchorElement>('.top nav a[href^="#"]')].map((link) => [link.hash.slice(1), link]),
);
const spy = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      const link = links.get(entry.target.id);
      if (!link) continue;
      if (entry.isIntersecting) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  },
  // A thin band a third of the way down decides which section counts.
  { rootMargin: '-33% 0px -66% 0px' },
);
for (const id of links.keys()) {
  const target = document.getElementById(id);
  if (target) spy.observe(target);
}

// Switching language keeps the reader on the same section.
for (const link of document.querySelectorAll<HTMLAnchorElement>('.lang a')) {
  link.addEventListener('click', () => {
    link.hash = location.hash;
  });
}
