import {
  layersForHeight, leadPhrase, PROGRESSION, STEP_DURATION, STEPS_PER_BAR, type Chord, type LeadNote
} from './score';
import { createNoise, createReverb, midiToFrequency, playNoise, playNote } from './synth';
import type { SoundScene } from './scene';

const LEVEL = 0.7;
const LOOKAHEAD = 0.5;
const OPEN_FILTER = 9000;
const ARPEGGIO = [0, 2, 1, 3, 2, 1, 3, 2];

/** A generative lo-fi track. Notes are scheduled just ahead of time, so it can follow the game. */
export class Music {
  private output: GainNode;
  private filter: BiquadFilterNode;
  private dry: GainNode;
  private echo: GainNode;
  private room: GainNode;
  /** Pads and plucks each play once into a bus, which feeds the room and the echo. */
  private pads: GainNode;
  private plucks: GainNode;
  private noise: AudioBuffer;
  private scene: SoundScene = { height: 0, theme: 'night', mood: 'calm' };
  private lead: LeadNote[] = [];
  private step = 0;
  private nextTime: number;

  constructor(private context: BaseAudioContext, destination: AudioNode, private random: () => number = Math.random) {
    this.noise = createNoise(context, 1, 'white');
    this.nextTime = context.currentTime + 0.06;
    this.output = context.createGain();
    this.filter = context.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = OPEN_FILTER;
    this.dry = context.createGain();
    this.dry.connect(this.filter).connect(this.output).connect(destination);

    this.room = context.createGain();
    this.room.gain.value = 0.5;
    this.room.connect(createReverb(context, 2.4)).connect(this.filter);

    const delay = context.createDelay(1);
    const feedback = context.createGain();
    this.echo = context.createGain();
    this.echo.gain.value = 0.32;
    delay.delayTime.value = STEP_DURATION * 3;
    feedback.gain.value = 0.36;
    this.echo.connect(delay).connect(this.dry);
    delay.connect(feedback).connect(delay);

    this.pads = context.createGain();
    // Chords leave the low end to the bass, otherwise they bury the melody.
    const padFilter = context.createBiquadFilter();
    padFilter.type = 'highpass';
    padFilter.frequency.value = 280;
    this.pads.connect(padFilter);
    padFilter.connect(this.dry);
    padFilter.connect(this.room);
    this.plucks = context.createGain();
    for (const target of [this.dry, this.echo, this.room]) this.plucks.connect(target);

    this.output.gain.setValueAtTime(0.0001, context.currentTime);
    this.output.gain.exponentialRampToValueAtTime(LEVEL, context.currentTime + 1.2);
  }

  setScene(scene: SoundScene): void {
    if (scene.mood !== this.scene.mood) {
      const now = this.context.currentTime;
      const cutoff = { playing: OPEN_FILTER, calm: 2600, paused: 520, slow: 750 }[scene.mood];
      this.filter.frequency.setTargetAtTime(cutoff, now, 0.14);
      this.output.gain.cancelScheduledValues(now);
      this.output.gain.setTargetAtTime(scene.mood === 'paused' ? LEVEL * 0.55 : LEVEL, now, 0.2);
    }
    this.scene = scene;
  }

  /** Schedules everything due soon. Call it several times per second. */
  tick(until = this.context.currentTime + LOOKAHEAD): void {
    // After a stall, carry on from now instead of rushing through the missed notes.
    if (this.nextTime < this.context.currentTime) this.nextTime = this.context.currentTime + 0.05;
    while (this.nextTime < until) {
      const swing = this.step % 2 === 1 ? STEP_DURATION * 0.16 : 0;
      this.scheduleStep(this.step, this.nextTime + swing);
      this.nextTime += STEP_DURATION;
      this.step += 1;
    }
  }

  stop(): void {
    const now = this.context.currentTime;
    this.output.gain.cancelScheduledValues(now);
    this.output.gain.setTargetAtTime(0, now, 0.12);
    window.setTimeout(() => this.output.disconnect(), 900);
  }

  private scheduleStep(step: number, time: number): void {
    const position = step % STEPS_PER_BAR;
    const bar = Math.floor(step / STEPS_PER_BAR);
    const chord = PROGRESSION[bar % PROGRESSION.length];
    const active = this.scene.mood === 'playing' || this.scene.mood === 'slow';
    const layers = active ? layersForHeight(this.scene.height) : layersForHeight(0);

    if (position === 0) {
      this.pad(chord, time);
      this.lead = layers.lead ? leadPhrase(bar, this.random) : [];
    }
    this.bass(chord, position, time);
    if (position % 2 === 0) this.pluck(chord, position / 2, time);
    if (layers.drums) this.drums(position, time);
    for (const { step: at, note } of this.lead) if (at === position) this.bell(note, time);
    if (layers.sparkle && this.random() < 0.14) this.sparkle(chord, time);
  }

  private pad(chord: Chord, time: number): void {
    const duration = STEP_DURATION * STEPS_PER_BAR * 0.86;
    for (const note of chord.notes) {
      const frequency = midiToFrequency(note);
      for (const detune of [-6, 6]) {
        playNote(this.context, this.pads, {
          frequency, start: time, duration, detune, level: 0.03, type: 'triangle', attack: 0.5, release: 0.9
        });
      }
    }
  }

  private bass(chord: Chord, position: number, time: number): void {
    const pattern: Record<number, [offset: number, steps: number]> = { 0: [0, 5], 7: [0, 2], 10: [12, 3] };
    const hit = pattern[position];
    if (!hit) return;
    const frequency = midiToFrequency(chord.bass + hit[0]);
    const duration = STEP_DURATION * hit[1];
    playNote(this.context, this.dry, { frequency, start: time, duration, level: 0.085, attack: 0.012, release: 0.12 });
    // Phone speakers drop the lowest octave, so a quiet one above keeps the line audible.
    playNote(this.context, this.dry, { frequency: frequency * 2, start: time, duration, level: 0.05, type: 'triangle', attack: 0.012 });
  }

  private pluck(chord: Chord, index: number, time: number): void {
    if (index % 2 === 1 && this.random() < 0.3) return;
    const frequency = midiToFrequency(chord.notes[ARPEGGIO[index]] + 12);
    const level = 0.1 + this.random() * 0.04;
    playNote(this.context, this.plucks, { frequency, start: time, duration: 0.03, level, type: 'triangle', attack: 0.005, release: 0.3 });
  }

  private drums(position: number, time: number): void {
    if (position === 0 || position === 8 || position === 11) {
      const level = position === 11 ? 0.08 : 0.17;
      playNote(this.context, this.dry, { frequency: 118, slideTo: 44, start: time, duration: 0.09, level, attack: 0.003, release: 0.1 });
    }
    if (position === 4 || position === 12) {
      playNoise(this.context, this.dry, this.noise, { start: time, duration: 0.17, level: 0.16, filter: 'bandpass', frequency: 1900 });
      playNoise(this.context, this.room, this.noise, { start: time, duration: 0.12, level: 0.07, filter: 'bandpass', frequency: 2400 });
    }
    if (position % 2 === 0) {
      const level = position % 4 === 2 ? 0.15 : 0.08;
      playNoise(this.context, this.dry, this.noise, { start: time, duration: 0.05, level, filter: 'highpass', frequency: 7200 });
    }
  }

  private bell(note: number, time: number): void {
    const frequency = midiToFrequency(note);
    playNote(this.context, this.plucks, { frequency, start: time, duration: 0.05, level: 0.18, attack: 0.006, release: 0.65 });
    playNote(this.context, this.plucks, { frequency: frequency * 3, start: time, duration: 0.02, level: 0.03, attack: 0.004, release: 0.2 });
  }

  private sparkle(chord: Chord, time: number): void {
    const note = chord.notes[Math.floor(this.random() * chord.notes.length)] + 36;
    playNote(this.context, this.room, { frequency: midiToFrequency(note), start: time, duration: 0.05, level: 0.05, attack: 0.01, release: 0.9 });
  }
}
