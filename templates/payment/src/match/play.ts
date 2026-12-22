// The running race on screen: predicts it from the inputs known so far and draws it.
import { FONT, pixelRatio } from '../game/art.ts';
import { listen } from '../game/input.ts';
import { draw, type BoardRow, type Scene } from '../game/render.ts';
import { MAX_TICKS, TICK_RATE } from '../game/sim.ts';
import { raceColors } from '../game/skins.ts';
import { soundButton } from '../game/sound.ts';
import { gameText } from '../game/text.ts';
import { standingsOf, type CarInput } from '../game/versus.ts';
import { button, h } from '../platform/ui/dom.ts';
import { text } from '../text.ts';
import type { Command, Race } from './protocol.ts';
import { createReplay } from './replay.ts';

/** How far ahead of the simulation presses may queue up. */
const MAX_QUEUED = 3;
/** An input the server has not answered for this long means the connection is dead. */
const NO_ACK_MS = 3000;
/** The server ends every race by MAX_TICKS; a result this much later has been lost. */
const NO_RESULT_TICKS = 10 * TICK_RATE;

export interface RaceScreen {
  ack(seq: number, tick: number | null): void;
  input(slot: number, tick: number, input: CarInput): void;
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
  const drivers = race.cars.filter((car) => !car.bot).map((car) => car.slot);
  const colors = raceColors(race.cars.map((car) => (car.bot ? undefined : car.skin)));
  let bots = 0;
  const names = race.cars.map((car) => car.name ?? text.versus.botName(++bots));
  // A name may hold letters whose part of the font is not loaded yet.
  void document.fonts?.load(`800 14px ${FONT}`, names.join(''));
  const replay = createReplay(race.seed, drivers);
  /** Own inputs that were sent from this screen or confirmed before it, in order. */
  const sent = new Map<number, { tick: number; input: CarInput }>();
  let seq = 0;
  let lastTick = 0;
  let online = true;
  /** When each input that still waits for its answer was sent. */
  const waiting = new Map<number, number>()

  for (const [slot, tick, direction, used] of race.inputs) {
    if (slot !== me) replay.set(slot, tick, { direction, use: used });
    else {
      sent.set(--seq, { tick, input: { direction, use: used } });
      lastTick = Math.max(lastTick, tick);
    }
  }
  replay.replace(me, ownInputs(), 0);
  seq = 0;
  for (const [slot, tick] of race.left) replay.set(slot, tick, { direction: 0, leave: true });

  const startedAt = performance.now() - (race.tick * 1000) / TICK_RATE;
  const clock = () => Math.floor(((performance.now() - startedAt) * TICK_RATE) / 1000);

  function ownInputs(): Map<number, CarInput> {
    return new Map([...sent.values()].map(({ tick, input }) => [tick, input]));
  }

  function press(input: CarInput): void {
    const state = replay.state;
    const car = state.cars[me]!;
    if (!online || car.finishTick !== null || car.out) return;
    const tick = Math.max(state.tick, lastTick) + 1;
    if (tick > state.tick + MAX_QUEUED) return;
    lastTick = tick;
    sent.set(++seq, { tick, input });
    replay.set(me, tick, input);
    waiting.set(seq, performance.now());
    send({ type: 'input', seq, tick, direction: input.direction, use: input.use === true });
  }

  function use(): void {
    if (replay.state.cars[me]!.item === 'oil') press({ direction: 0, use: true });
    canvas.focus();
  }

  const unlisten = listen(canvas, (direction) => direction !== 0 && press({ direction }), use);
  let request = 0;

  function frame(): void {
    const oldest = waiting.values().next().value;
    if (online && ((oldest !== undefined && performance.now() - oldest > NO_ACK_MS) || clock() > MAX_TICKS + NO_RESULT_TICKS)) {
      // Keeps drawing, with the "Reconnecting" banner, until a new connection brings the race again.
      online = false;
      stalled();
    }
    replay.advance(clock());
    const state = replay.state;
    const car = state.cars[me]!;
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
      car,
      bots: others.map(({ other }) => other),
      obstacles: state.obstacles.map((obstacle, i) => ({ ...obstacle, hit: car.hit.has(i) })),
      coins: state.coins.map((coin, i) => ({ ...coin, taken: car.taken.has(i) })),
      shields: car.item === 'shield' ? 1 : 0,
      collected: car.collected,
      over: car.finishTick !== null,
      place: placeOf.get(me) ?? 0,
    };

    const holdsOil = car.item === 'oil' && car.finishTick === null;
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
      pickups: state.pickups.filter((pickup) => !pickup.taken),
      oils: state.oils,
      item: car.item,
    });
    request = requestAnimationFrame(frame);
  }

  canvas.focus();
  request = requestAnimationFrame(frame);

  return {
    ack(number, tick) {
      waiting.delete(number);
      const entry = sent.get(number);
      if (!entry || tick === entry.tick) return;
      const from = Math.min(entry.tick, tick ?? entry.tick);
      if (tick === null) sent.delete(number);
      else {
        entry.tick = tick;
        lastTick = Math.max(lastTick, tick);
      }
      replay.replace(me, ownInputs(), from);
    },
    input: (slot, tick, input) => replay.set(slot, tick, input),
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
