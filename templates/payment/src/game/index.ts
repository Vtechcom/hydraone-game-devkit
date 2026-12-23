// The only file the rest of the app imports from src/game/. See README.md for
// the contract.
import { pixelRatio } from './art.ts';
import { listen } from './input.ts';
import { draw } from './render.ts';
import { createSim, scoreOf, stepSim, TICK_RATE, TRACK_LENGTH, type Direction } from './sim.ts';
import { DEFAULT_SKIN_COLOR, SKIN_COLORS, skinColor } from './skins.ts';
import { soundButton } from './sound.ts';
import { gameText, itemText } from './text.ts';

export { gameText };
export { itemArt } from './items.ts';
export { lobbyScene } from './lobby.ts';
export { soundButton };

export interface RunSetup {
  /** Ids of the upgrades the player owns. */
  upgrades: readonly string[];
  /** Id of the equipped skin, or null for the default look. */
  skin: string | null;
}

export interface RunOutcome {
  score: number;
  coins: number;
  /** Where the player came, from 1, and among how many. The result screen shows it when given. */
  place?: number;
  cars?: number;
}

export interface ItemInfo {
  name: string;
  description: string;
  /** Present for skins: the colour to show as a preview. */
  color?: string;
}

/** How the shop and garage describe an item. `default` is the look without a skin. */
export function itemInfo(id: string): ItemInfo {
  const text = itemText[id] ?? { name: id, description: '' };
  const color = id === 'default' ? DEFAULT_SKIN_COLOR : SKIN_COLORS[id];
  return color === undefined ? text : { ...text, color };
}

const COUNTDOWN_MS = 2400;
const FINISH_MS = 2500;
/** A hidden tab pauses the race instead of fast-forwarding it. */
const MAX_FRAME_MS = 100;

/** Plays one run inside `container` and resolves with its result. Rejects if `signal` aborts. */
export function playRun(container: HTMLElement, setup: RunSetup, signal?: AbortSignal): Promise<RunOutcome> {
  const canvas = document.createElement('canvas');
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', gameText.canvasLabel);
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none';
  container.replaceChildren(canvas, soundButton());
  // Nothing shows through the race, which spares the browser some blending.
  const ctx = canvas.getContext('2d', { alpha: false })!;

  const state = createSim({ seed: crypto.getRandomValues(new Uint32Array(1))[0]!, upgrades: setup.upgrades });
  const color = skinColor(setup.skin);
  const queued: Direction[] = [];
  let countdown = COUNTDOWN_MS;
  let finish = FINISH_MS;
  let pending = 0;
  let last: number | null = null;

  return new Promise((resolve, reject) => {
    let request = 0;
    const unlisten = listen(canvas, (direction) => {
      if (countdown <= 0 && !state.over && queued.length < 3) queued.push(direction);
    });
    const stop = () => {
      cancelAnimationFrame(request);
      unlisten();
      signal?.removeEventListener('abort', abort);
    };
    const abort = () => {
      stop();
      reject(new DOMException('Run aborted', 'AbortError'));
    };
    if (signal?.aborted) return abort();
    signal?.addEventListener('abort', abort);

    const frame = (time: number) => {
      const elapsed = last === null ? 0 : Math.min(MAX_FRAME_MS, time - last);
      last = time;
      let banner: string | null = null;

      if (countdown > 0) {
        countdown -= elapsed;
        banner = countdown > 0 ? String(Math.ceil((countdown / COUNTDOWN_MS) * 3)) : gameText.go;
      } else if (!state.over) {
        pending += (elapsed * TICK_RATE) / 1000;
        for (; pending >= 1; pending--) stepSim(state, queued.shift() ?? 0);
        // Stays up for the first half second of driving.
        if (state.tick < TICK_RATE / 2) banner = gameText.go;
      } else {
        finish -= elapsed;
        const crossed = state.car.z >= TRACK_LENGTH;
        banner = `${crossed ? gameText.finished : gameText.timeUp} ${gameText.place(state.place, state.bots.length + 1)}`;
        if (finish <= 0) {
          stop();
          resolve({ score: scoreOf(state), coins: state.collected, place: state.place, cars: state.bots.length + 1 });
          return;
        }
      }

      const ratio = pixelRatio();
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw(ctx, state, { width, height, color, banner });
      request = requestAnimationFrame(frame);
    };
    canvas.focus();
    request = requestAnimationFrame(frame);
  });
}
