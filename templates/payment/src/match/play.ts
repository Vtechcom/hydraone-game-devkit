// The running race on screen: draws what client.ts predicts and takes the presses of the driver.
import { FONT, pixelRatio } from '../game/art.ts';
import { listen } from '../game/input.ts';
import { draw, type BoardRow, type Scene } from '../game/render.ts';
import { MAX_TICKS, TICK_RATE } from '../game/sim.ts';
import { raceColors } from '../game/skins.ts';
import { soundButton } from '../game/sound.ts';
import { gameText } from '../game/text.ts';
import { cruiseAt, holds, itemsOf, standingsOf, VERSUS_TOP_SPEED, type CarInput } from '../game/versus.ts';
import { button, h } from '../platform/ui/dom.ts';
import { text } from '../text.ts';
import { createRaceClient } from './client.ts';
import type { Command, Race } from './protocol.ts';

/** An input the server has not answered for this long means the connection is dead. */
const NO_ACK_MS = 3000;
/** The server ends every race by MAX_TICKS; a result this much later has been lost. */
const NO_RESULT_TICKS = 10 * TICK_RATE;

export interface RaceScreen {
  ack(seq: number, tick: number | null): void;
  input(slot: number, tick: number, input: CarInput): void;
  time(id: number, tick: number): void;
  setOnline(online: boolean): void;
  destroy(): void;
}

export function showRace(
  container: HTMLElement,
  race: Race,
  send: (command: Command) => void,
  leave: () => void,
  stalled: () => void,
): RaceScreen {
  const canvas = h('canvas', { tabIndex: 0 });
  canvas.setAttribute('aria-label', gameText.canvasLabel);
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline:none';
  let confirming = false;
  const useButton = button(gameText.noOil, () => use(), 'use-item', true);
  const leaveButton = button(
    text.versus.leaveRace,
    () => {
      if (confirming) return leave();
      confirming = true;
      leaveButton.textContent = text.versus.confirmLeave;
      window.setTimeout(() => {
        confirming = false;
        leaveButton.textContent = text.versus.leaveRace;
      }, 3000);
    },
    'leave-race',
  );
  container.replaceChildren(canvas, leaveButton, useButton, soundButton());
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const short = window.matchMedia('(max-height: 420px)');

  const me = race.you;
  const colors = raceColors(race.cars.map((car) => (car.bot ? undefined : car.skin)));
  let bots = 0;
  const names = race.cars.map((car) => car.name ?? text.versus.botName(++bots));
  // A name may hold letters whose part of the font is not loaded yet.
  void document.fonts?.load(`800 14px ${FONT}`, names.join(''));
  const client = createRaceClient(race, send, () => performance.now());
  let online = true;

  function press(input: CarInput): void {
    if (online) client.press(input);
  }

  function use(): void {
    if (holds(client.state.cars[me]!, 'oil')) press({ direction: 0, use: true });
    canvas.focus();
  }

  const unlisten = listen(canvas, (direction) => direction !== 0 && press({ direction }), use);
  let request = 0;

  function frame(): void {
    const oldest = client.unanswered();
    if (online && ((oldest !== undefined && performance.now() - oldest > NO_ACK_MS) || client.clock() > MAX_TICKS + NO_RESULT_TICKS)) {
      // Keeps drawing, with the "Reconnecting" banner, until a new connection brings the race again.
      online = false;
      stalled();
    }
    const { places, pickups, lostTo } = client.frame();
    const state = client.state;
    const car = state.cars[me]!;
    // The cars as they are drawn: everything else is read off the race itself.
    const at = (slot: number) => ({ ...state.cars[slot]!, ...places[slot]! });
    const others = state.cars.map((other, slot) => ({ other, slot })).filter(({ other, slot }) => slot !== me && !other.out);
    // The order as it stands now: cars that gave up are no longer in it.
    const board = standingsOf(state).flatMap(({ slot, place, finishTick }): BoardRow[] =>
      place === null
        ? []
        : [
            {
              place,
              name: names[slot]!,
              color: colors[slot]!,
              you: slot === me,
              gap: finishTick === null ? Math.round(state.cars[slot]!.z - car.z) : null,
            },
          ],
    );
    const placeOf = new Map(standingsOf(state).map(({ slot, place }) => [slot, place]));
    const scene: Scene = {
      car: at(me),
      bots: others.map(({ slot }) => at(slot)),
      obstacles: state.obstacles.map((obstacle, i) => ({ ...obstacle, hit: car.hit.has(i) })),
      coins: state.coins.map((coin, i) => ({ ...coin, taken: car.taken.has(i) })),
      shields: holds(car, 'shield') ? 1 : 0,
      collected: car.collected,
      over: car.finishTick !== null,
      place: placeOf.get(me) ?? 0,
    };

    const holdsOil = holds(car, 'oil') && car.finishTick === null;
    useButton.disabled = !holdsOil;
    const label = holdsOil ? gameText.dropOil : gameText.noOil;
    if (useButton.textContent !== label) useButton.textContent = label;
    leaveButton.hidden = car.finishTick !== null;

    const ratio = pixelRatio();
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw(ctx, scene, {
      width,
      height,
      color: colors[me]!,
      banner: !online
        ? text.versus.reconnecting
        : car.finishTick !== null
          ? text.versus.finished
          : state.tick < TICK_RATE
            ? gameText.go
            : null,
      label: gameText.tag(placeOf.get(me) ?? 0, gameText.you),
      others: others.map(({ slot }) => ({ color: colors[slot]!, label: gameText.tag(placeOf.get(slot) ?? 0, names[slot]!) })),
      board,
      // In a short frame the buttons stand beside the road (styles.css), and cover none of it.
      buttons: short.matches ? 0 : useButton.offsetHeight + 20,
      pickups,
      oils: state.oils,
      held: car.finishTick === null ? itemsOf(car) : [],
      notice: lostTo === null ? null : gameText.lostItem(names[lostTo]!),
      topSpeed: VERSUS_TOP_SPEED,
      speed: car.finishTick === null ? Math.round(car.speed) : null,
      level: Math.floor(cruiseAt(state.tick) / 10) * 10,
    });
    request = requestAnimationFrame(frame);
  }

  canvas.focus();
  request = requestAnimationFrame(frame);

  return {
    ack: (seq, tick) => client.ack(seq, tick),
    input: (slot, tick, input) => client.input(slot, tick, input),
    time: (id, tick) => client.time(id, tick),
    setOnline(value) {
      online = value;
    },
    destroy() {
      cancelAnimationFrame(request);
      unlisten();
      container.replaceChildren();
    },
  };
}
