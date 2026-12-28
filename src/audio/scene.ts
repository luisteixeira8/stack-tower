import type { ColorTheme, GameSnapshot } from '../types/game';

/** What the sound needs to know about the game. */
export interface SoundScene {
  height: number;
  theme: ColorTheme;
  mood: 'playing' | 'slow' | 'paused' | 'calm';
}

export function sceneFor(snapshot: Pick<GameSnapshot, 'phase' | 'height' | 'slowRemaining'>, theme: ColorTheme): SoundScene {
  const { phase, height } = snapshot;
  const mood = phase === 'paused' ? 'paused' : phase !== 'playing' ? 'calm' : snapshot.slowRemaining > 0 ? 'slow' : 'playing';
  return { height, theme, mood };
}
