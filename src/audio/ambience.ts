import { smoothstep } from '../game/sky';
import type { SoundScene } from './scene';
import { createNoise, midiToFrequency, playNoise, playNote } from './synth';

export interface AmbienceMix {
  city: number;
  wind: number;
  space: number;
}

export type AmbienceDetail = 'bird' | 'car' | 'cricket' | 'horn' | 'gust' | 'ping';

/** The street fades below, the wind takes over among the clouds, and space is almost still. */
export function mixForHeight(height: number): AmbienceMix {
  const space = smoothstep(34, 48, height);
  return {
    city: 1 - smoothstep(6, 22, height),
    wind: (0.12 + 0.88 * smoothstep(5, 20, height)) * (1 - 0.92 * space),
    space
  };
}

export function detailsFor(scene: SoundScene): AmbienceDetail[] {
  const mix = mixForHeight(scene.height);
  const details: AmbienceDetail[] = [];
  if (mix.city > 0.25) details.push(...(scene.theme === 'day' ? ['bird', 'bird', 'car'] as const : ['cricket', 'cricket', 'car', 'horn'] as const));
  if (mix.wind > 0.4) details.push('gust');
  if (mix.space > 0.5) details.push('ping');
  return details;
}

const LEVEL = 0.8;

/** Continuous beds that crossfade with height, plus small sounds at irregular moments. */
export class Ambience {
  private output: GainNode;
  private white: AudioBuffer;
  private beds: Record<keyof AmbienceMix, GainNode>;
  private sources: AudioScheduledSourceNode[] = [];
  private scene: SoundScene = { height: 0, theme: 'night', mood: 'calm' };
  private nextDetail: number;

  constructor(private context: BaseAudioContext, destination: AudioNode, private random: () => number = Math.random) {
    const now = context.currentTime;
    this.white = createNoise(context, 2, 'white');
    this.nextDetail = now + 1.5;
    this.output = context.createGain();
    this.output.gain.setValueAtTime(0, now);
    this.output.gain.linearRampToValueAtTime(LEVEL, now + 1.5);
    this.output.connect(destination);
    this.beds = { city: this.createBed(), wind: this.createBed(), space: this.createBed() };

    const brown = createNoise(context, 7, 'brown');
    this.noiseBed(this.beds.city, brown, 'lowpass', 420, 0.5, 0.075, { rate: 0.07, depth: 110 });
    this.noiseBed(this.beds.wind, brown, 'bandpass', 520, 1.1, 0.2, { rate: 0.11, depth: 240 });
    this.noiseBed(this.beds.wind, this.white, 'bandpass', 1500, 2.2, 0.012, { rate: 0.17, depth: 600 });
    for (const [note, detune] of [[43, 0], [50, 5], [55, -5]]) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = midiToFrequency(note);
      oscillator.detune.value = detune;
      gain.gain.value = 0.014;
      this.modulate(gain.gain, 0.05 + note * 0.001, 0.008);
      oscillator.connect(gain).connect(this.beds.space);
      this.run(oscillator);
    }
    this.applyMix(0.01);
  }

  setScene(scene: SoundScene): void {
    this.scene = scene;
    this.applyMix(0.9);
  }

  tick(until = this.context.currentTime + 0.5): void {
    const now = this.context.currentTime;
    if (this.nextDetail < now) this.nextDetail = now + 0.1;
    while (this.nextDetail < until) {
      const options = detailsFor(this.scene);
      if (options.length > 0) this.play(options[Math.floor(this.random() * options.length)], this.nextDetail);
      this.nextDetail += 1.8 + this.random() * 4;
    }
  }

  play(detail: AmbienceDetail, time: number): void {
    const side = this.random() < 0.5 ? -1 : 1;
    const mix = mixForHeight(this.scene.height);
    const panner = this.context.createStereoPanner();
    panner.pan.value = side * (0.2 + this.random() * 0.6);
    panner.connect(this.output);

    switch (detail) {
      case 'bird': {
        const base = 2300 + this.random() * 1300;
        const chirps = 2 + Math.floor(this.random() * 4);
        for (let index = 0; index < chirps; index += 1) {
          const frequency = base * (0.92 + this.random() * 0.16);
          playNote(this.context, panner, {
            frequency, slideTo: frequency * (this.random() < 0.5 ? 1.28 : 0.8),
            start: time + index * (0.11 + this.random() * 0.05), duration: 0.05, level: 0.02 * mix.city, release: 0.04
          });
        }
        break;
      }
      case 'cricket':
        for (let index = 0; index < 9; index += 1) {
          playNote(this.context, panner, {
            frequency: 4300, start: time + Math.floor(index / 3) * 0.34 + (index % 3) * 0.045,
            duration: 0.016, level: 0.007 * mix.city, attack: 0.006, release: 0.014
          });
        }
        break;
      case 'car':
        playNoise(this.context, this.output, this.white, {
          start: time, duration: 3.6, attack: 1.5, level: 0.03 * mix.city, filter: 'bandpass', frequency: 480, q: 0.6, pan: [-side * 0.9, side * 0.9]
        });
        break;
      case 'horn':
        for (const frequency of [349, 440]) {
          playNote(this.context, panner, { frequency, start: time, duration: 0.3, level: 0.006 * mix.city, type: 'triangle', attack: 0.04, release: 0.25 });
        }
        break;
      case 'gust':
        playNoise(this.context, this.output, this.white, {
          start: time, duration: 3.2, attack: 1.3, level: 0.035 * mix.wind, filter: 'bandpass', frequency: 620 + this.random() * 380, q: 1.6, pan: [side * 0.8, -side * 0.5]
        });
        break;
      case 'ping': {
        const note = [72, 76, 79, 83, 86][Math.floor(this.random() * 5)];
        playNote(this.context, panner, { frequency: midiToFrequency(note), start: time, duration: 0.1, level: 0.016 * mix.space, attack: 0.05, release: 2.4 });
        break;
      }
    }
  }

  stop(): void {
    const now = this.context.currentTime;
    this.output.gain.cancelScheduledValues(now);
    this.output.gain.setTargetAtTime(0, now, 0.12);
    for (const source of this.sources) source.stop(now + 0.9);
    window.setTimeout(() => this.output.disconnect(), 900);
  }

  private applyMix(timeConstant: number): void {
    const mix = mixForHeight(this.scene.height);
    // Day traffic is busier than night traffic.
    const targets: AmbienceMix = { ...mix, city: mix.city * (this.scene.theme === 'day' ? 1 : 0.7) };
    for (const bed of ['city', 'wind', 'space'] as const) {
      this.beds[bed].gain.setTargetAtTime(targets[bed], this.context.currentTime, timeConstant);
    }
  }

  private createBed(): GainNode {
    const gain = this.context.createGain();
    gain.gain.value = 0;
    gain.connect(this.output);
    return gain;
  }

  private noiseBed(
    output: AudioNode, noise: AudioBuffer, type: BiquadFilterType, frequency: number, q: number, level: number,
    sway: { rate: number; depth: number }
  ): void {
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = noise;
    source.loop = true;
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    gain.gain.value = level;
    this.modulate(filter.frequency, sway.rate, sway.depth);
    this.modulate(gain.gain, sway.rate * 1.7, level * 0.35);
    source.connect(filter).connect(gain).connect(output);
    this.run(source);
  }

  private modulate(target: AudioParam, rate: number, depth: number): void {
    const oscillator = this.context.createOscillator();
    const amount = this.context.createGain();
    oscillator.frequency.value = rate;
    amount.gain.value = depth;
    oscillator.connect(amount).connect(target);
    this.run(oscillator);
  }

  private run(source: AudioScheduledSourceNode): void {
    source.start();
    this.sources.push(source);
  }
}
