export interface NoteOptions {
  frequency: number;
  start: number;
  duration: number;
  level: number;
  type?: OscillatorType;
  attack?: number;
  /** Seconds the note takes to fade out after `duration`. */
  release?: number;
  detune?: number;
  slideTo?: number;
}

const SILENCE = 0.0001;

export function midiToFrequency(note: number): number {
  return 440 * 2 ** ((note - 69) / 12);
}

export function playNote(context: BaseAudioContext, output: AudioNode, options: NoteOptions): void {
  const { frequency, start, duration, level, type = 'sine', attack = 0.01, release = 0.08, detune = 0, slideTo } = options;
  const end = start + Math.max(duration, attack);
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, end);
  oscillator.detune.setValueAtTime(detune, start);
  gain.gain.setValueAtTime(SILENCE, start);
  gain.gain.exponentialRampToValueAtTime(level, start + attack);
  gain.gain.setValueAtTime(level, end);
  gain.gain.exponentialRampToValueAtTime(SILENCE, end + release);
  oscillator.connect(gain).connect(output);
  oscillator.start(start);
  oscillator.stop(end + release + 0.02);
}

export interface NoiseOptions {
  start: number;
  duration: number;
  level: number;
  filter: BiquadFilterType;
  frequency: number;
  q?: number;
  attack?: number;
  /** Stereo position at the start and end, from -1 to 1. */
  pan?: readonly [number, number];
}

export function playNoise(context: BaseAudioContext, output: AudioNode, noise: AudioBuffer, options: NoiseOptions): void {
  const { start, duration, level, filter: type, frequency, q = 0.7, attack = 0.002, pan = [0, 0] } = options;
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  const panner = context.createStereoPanner();
  source.buffer = noise;
  source.loop = true;
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  gain.gain.setValueAtTime(SILENCE, start);
  gain.gain.exponentialRampToValueAtTime(level, start + attack);
  gain.gain.exponentialRampToValueAtTime(SILENCE, start + duration);
  panner.pan.setValueAtTime(pan[0], start);
  panner.pan.linearRampToValueAtTime(pan[1], start + duration);
  source.connect(filter).connect(gain).connect(panner).connect(output);
  source.start(start);
  source.stop(start + duration + 0.02);
}

/** Stereo noise. Brown noise has far less treble, which suits rumble and wind. */
export function createNoise(context: BaseAudioContext, seconds: number, color: 'white' | 'brown'): AudioBuffer {
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  // The first samples are blended with the ones past the end, so the loop has no click.
  const blend = Math.floor(context.sampleRate * 0.1);
  for (let channel = 0; channel < 2; channel += 1) {
    const raw = new Float32Array(length + blend);
    let previous = 0;
    for (let index = 0; index < raw.length; index += 1) {
      const white = Math.random() * 2 - 1;
      previous = previous * 0.985 + white * 0.015;
      raw[index] = color === 'white' ? white * 0.6 : previous * 5;
    }
    const samples = buffer.getChannelData(channel);
    for (let index = 0; index < length; index += 1) {
      const amount = index < blend ? index / blend : 1;
      samples[index] = raw[index] * Math.sqrt(amount) + (index < blend ? raw[length + index] * Math.sqrt(1 - amount) : 0);
    }
  }
  return buffer;
}

/** A soft room made of decaying noise. */
export function createReverb(context: BaseAudioContext, seconds: number): ConvolverNode {
  const length = Math.floor(context.sampleRate * seconds);
  const impulse = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const samples = impulse.getChannelData(channel);
    let smooth = 0;
    for (let index = 0; index < length; index += 1) {
      smooth += (Math.random() * 2 - 1 - smooth) * 0.45;
      samples[index] = smooth * (1 - index / length) ** 2.6;
    }
  }
  const convolver = context.createConvolver();
  convolver.buffer = impulse;
  return convolver;
}
