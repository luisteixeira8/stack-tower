import { Ambience } from '../audio/ambience';
import { Music } from '../audio/music';
import type { SoundScene } from '../audio/scene';
import { playNote } from '../audio/synth';
import type { GameEvent } from '../types/game';

/** Semitones above the first note. */
const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const TICK_INTERVAL = 150;
/** Keeps the effects clearly above the music. */
const EFFECTS_BOOST = 1.8;

class AudioService {
  private context: AudioContext | null = null;
  private master: AudioNode | null = null;
  private music: Music | null = null;
  private ambience: Ambience | null = null;
  private timer: number | null = null;
  private scene: SoundScene = { height: 0, theme: 'night', mood: 'calm' };

  async unlock(): Promise<void> {
    if (!this.context) {
      this.context = new AudioContext();
      // Keeps music, ambience, and effects from clipping when they pile up.
      const limiter = this.context.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.004;
      limiter.release.value = 0.2;
      limiter.connect(this.context.destination);
      this.master = limiter;
    }
    if (this.context.state === 'suspended') await this.context.resume();
  }

  setMusicEnabled(enabled: boolean): void {
    if (!enabled) {
      this.music?.stop();
      this.music = null;
    } else if (!this.music && this.context && this.master) {
      this.music = new Music(this.context, this.master);
      this.music.setScene(this.scene);
    }
    this.updateTimer();
  }

  setAmbientEnabled(enabled: boolean): void {
    if (!enabled) {
      this.ambience?.stop();
      this.ambience = null;
    } else if (!this.ambience && this.context && this.master) {
      this.ambience = new Ambience(this.context, this.master);
      this.ambience.setScene(this.scene);
    }
    this.updateTimer();
  }

  setScene(scene: SoundScene): void {
    this.scene = scene;
    this.music?.setScene(scene);
    this.ambience?.setScene(scene);
  }

  /** Silences everything while the page is in the background. */
  setHidden(hidden: boolean): void {
    if (!this.context) return;
    const change = hidden ? this.context.suspend() : this.context.resume();
    change.catch(() => undefined);
  }

  play(event: GameEvent, enabled: boolean, streak = 0): void {
    if (!enabled) return;
    switch (event) {
      case 'perfect': {
        // Each perfect in a row climbs one step of a pentatonic scale.
        const step = Math.min(Math.max(streak, 1) - 1, PENTATONIC.length - 1);
        const frequency = 392 * 2 ** (PENTATONIC[step] / 12);
        this.effectTone(frequency, 0.22, 'sine', 0.13);
        this.effectTone(frequency * 1.5, 0.26, 'triangle', 0.05, 0.05);
        break;
      }
      case 'place':
        this.effectTone(190, 0.1, 'sine', 0.14, 0, 110);
        break;
      case 'cut':
        this.effectTone(155, 0.12, 'triangle', 0.12, 0, 80);
        break;
      case 'gameover':
        this.effectTone(110, 0.45, 'sawtooth', 0.12, 0, 45);
        break;
      case 'powerup-earned':
        this.effectNotes([784, 1046.5], 0.08);
        break;
      case 'powerup-used':
        this.effectTone(330, 0.28, 'triangle', 0.13, 0, 880);
        break;
      case 'rescued':
        this.effectNotes([440, 659.25, 880], 0.07);
        break;
      case 'challenge':
        this.effectNotes([523.25, 659.25, 783.99, 1046.5], 0.09);
        break;
      case 'new-height':
      case 'record':
        this.effectNotes([659.25, 830.61, 987.77, 1318.5], 0.1);
        break;
      case 'zone':
        this.effectNotes([392, 587.33], 0.16);
        break;
    }
  }

  private effectNotes(frequencies: number[], gap: number): void {
    frequencies.forEach((frequency, index) => this.effectTone(frequency, 0.2, 'sine', 0.1, index * gap));
  }

  private effectTone(
    frequency: number,
    duration: number,
    type: OscillatorType,
    level: number,
    delay = 0,
    slideTo?: number
  ): void {
    if (!this.context || !this.master || this.context.state !== 'running') return;
    playNote(this.context, this.master, {
      frequency, slideTo, type, level: level * EFFECTS_BOOST, start: this.context.currentTime + delay, duration: duration * 0.35, release: duration * 0.65
    });
  }

  private updateTimer(): void {
    const needed = this.music !== null || this.ambience !== null;
    if (needed && this.timer === null) {
      const tick = () => {
        this.music?.tick();
        this.ambience?.tick();
      };
      tick();
      this.timer = window.setInterval(tick, TICK_INTERVAL);
    } else if (!needed && this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }
}

export const audioService = new AudioService();
