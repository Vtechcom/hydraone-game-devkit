// Every sound is synthesised here, so there is nothing to load or to license. Browsers allow
// none before the player has touched the page, and the mute button keeps its setting.
import { gameText } from './text.ts';

const SETTING = 'muted';
const LOUDNESS = 0.6;

let muted = readSetting();
let audio: AudioContext | null = null;
let master: GainNode;
let hum: { pitch: AudioParam[]; level: AudioParam } | null = null;
let noiseBuffer: AudioBuffer | null = null;

function readSetting(): boolean {
  try {
    return localStorage.getItem(SETTING) === '1';
  } catch {
    // A browser may refuse storage to a page inside a frame.
    return false;
  }
}

function wake(): void {
  if (!audio) {
    audio = new AudioContext();
    master = audio.createGain();
    master.gain.value = muted ? 0 : LOUDNESS;
    master.connect(audio.destination);
  }
  if (audio.state === 'suspended') void audio.resume();
}
// A touch counts as a gesture only when the finger lifts.
for (const type of ['pointerdown', 'pointerup', 'keydown'] as const) window.addEventListener(type, wake, { capture: true });

const ready = () => (audio && !muted && audio.state === 'running' ? audio : null);

/** A volume that rises at once and dies away over `seconds`. */
function envelope(context: AudioContext, at: number, peak: number, seconds: number): GainNode {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  gain.connect(master);
  return gain;
}

/** One note, sliding from `from` to `to` hertz, `delay` seconds from now. */
function tone(type: OscillatorType, from: number, to: number, seconds: number, peak: number, delay = 0): void {
  const context = ready();
  if (!context) return;
  const at = context.currentTime + delay;
  const note = context.createOscillator();
  note.type = type;
  note.frequency.setValueAtTime(from, at);
  note.frequency.exponentialRampToValueAtTime(to, at + seconds);
  note.connect(envelope(context, at, peak, seconds));
  note.start(at);
  note.stop(at + seconds);
}

/** A burst of noise through a filter that slides from `from` to `to` hertz. */
function rush(filter: BiquadFilterType, from: number, to: number, seconds: number, peak: number): void {
  const context = ready();
  if (!context) return;
  if (!noiseBuffer) {
    noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  const at = context.currentTime;
  const source = context.createBufferSource();
  source.buffer = noiseBuffer;
  const shape = context.createBiquadFilter();
  shape.type = filter;
  shape.frequency.setValueAtTime(from, at);
  shape.frequency.exponentialRampToValueAtTime(to, at + seconds);
  source.connect(shape).connect(envelope(context, at, peak, seconds));
  source.start(at);
  source.stop(at + seconds);
}

export const sounds = {
  coin() {
    tone('square', 988, 988, 0.08, 0.08);
    tone('square', 1319, 1319, 0.16, 0.08, 0.07);
  },
  crash() {
    rush('lowpass', 1400, 120, 0.45, 0.6);
    tone('sine', 120, 40, 0.35, 0.5);
  },
  shield() {
    tone('triangle', 500, 1500, 0.25, 0.25);
  },
  pickup() {
    tone('sine', 660, 660, 0.09, 0.2);
    tone('sine', 990, 990, 0.14, 0.2, 0.08);
  },
  boost() {
    rush('bandpass', 400, 3200, 0.8, 0.45);
    tone('sawtooth', 110, 330, 0.7, 0.12);
  },
  oil() {
    tone('sine', 260, 70, 0.25, 0.3);
  },
  count() {
    tone('square', 440, 440, 0.16, 0.1);
  },
  go() {
    tone('square', 880, 880, 0.4, 0.12);
  },
  finish() {
    for (const [i, note] of [523, 659, 784, 1047].entries()) tone('square', note, note, i === 3 ? 0.5 : 0.14, 0.1, i * 0.12);
  },
};

/** Call on every frame of a race: the engine note follows `speed` (0 to 1) and dies when the calls stop. */
export function engine(speed: number): void {
  const context = ready();
  if (!context) return;
  if (!hum) {
    const gain = context.createGain();
    gain.gain.value = 0;
    const soften = context.createBiquadFilter();
    soften.type = 'lowpass';
    soften.frequency.value = 420;
    soften.connect(gain).connect(master);
    const pitch = [1, 1.51].map((ratio) => {
      const wave = context.createOscillator();
      wave.type = 'sawtooth';
      wave.frequency.value = 45 * ratio;
      wave.detune.value = ratio * 6;
      wave.connect(soften);
      wave.start();
      return wave.frequency;
    });
    hum = { pitch, level: gain.gain };
  }
  const now = context.currentTime;
  hum.pitch.forEach((frequency, i) => frequency.setTargetAtTime((45 + speed * 75) * (i ? 1.51 : 1), now, 0.08));
  hum.level.cancelScheduledValues(now);
  hum.level.setTargetAtTime(0.05 + speed * 0.07, now, 0.08);
  hum.level.setTargetAtTime(0, now + 0.2, 0.06);
}

/** A speaker, with waves when sound is on and a cross when it is off. */
function icon(off: boolean): SVGSVGElement {
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(namespace, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const waves = off ? 'M16 9l6 6M22 9l-6 6' : 'M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11';
  for (const [d, fill, stroke] of [
    ['M3 9h4l6-5v16l-6-5H3z', 'currentColor', 'none'],
    [waves, 'none', 'currentColor'],
  ] as const) {
    const path = document.createElementNS(namespace, 'path');
    for (const [name, value] of Object.entries({ d, fill, stroke, 'stroke-width': '2', 'stroke-linecap': 'round' })) {
      path.setAttribute(name, value);
    }
    svg.append(path);
  }
  return svg;
}

/** The mute button, with the class `sound` for the page to place it. */
export function soundButton(): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'sound';
  const show = () => {
    button.replaceChildren(icon(muted));
    button.setAttribute('aria-label', muted ? gameText.soundOn : gameText.soundOff);
  };
  button.onclick = () => {
    muted = !muted;
    try {
      localStorage.setItem(SETTING, muted ? '1' : '0');
    } catch {
      // The setting then lasts until the page is reloaded.
    }
    wake();
    master.gain.value = muted ? 0 : LOUDNESS;
    show();
  };
  show();
  return button;
}
