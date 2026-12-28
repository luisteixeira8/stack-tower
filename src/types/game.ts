export type GamePhase = 'menu' | 'playing' | 'paused' | 'gameover';
export type PowerUpType = 'slow' | 'widen' | 'shield';
export type PowerUpInventory = Record<PowerUpType, number>;
export type GameEvent =
  | 'place'
  | 'cut'
  | 'perfect'
  | 'gameover'
  | 'record'
  | 'powerup-earned'
  | 'powerup-used'
  | 'rescued'
  | 'challenge'
  | 'zone'
  | 'new-height';

export interface GameEventDetail {
  powerUp?: PowerUpType;
  challenge?: Challenge;
  points?: number;
  slice?: FallingSlice;
}

export type ChallengeMetric = 'height' | 'streak' | 'perfects' | 'powerUpsUsed' | 'score';

export interface Challenge {
  metric: ChallengeMetric;
  target: number;
  label: string;
  progress: number;
  done: boolean;
}
export type ColorTheme = 'day' | 'night';

export interface SoundPreferences {
  musicEnabled: boolean;
  ambientEnabled: boolean;
  effectsEnabled: boolean;
  hapticsEnabled: boolean;
}

export interface Block {
  id: number;
  level: number;
  x: number;
  width: number;
  colorIndex: number;
  perfect?: boolean;
}

export interface MovingBlock extends Block {
  direction: -1 | 1;
  speed: number;
}

export interface FallingSlice {
  id: number;
  level: number;
  x: number;
  width: number;
  colorIndex: number;
  velocityX: number;
  velocityY: number;
  rotation: number;
  age: number;
}

export interface GameSnapshot {
  phase: GamePhase;
  blocks: readonly Block[];
  movingBlock: MovingBlock | null;
  slices: readonly FallingSlice[];
  score: number;
  streak: number;
  bestStreak: number;
  speed: number;
  perfectFlash: number;
  cameraLevel: number;
  worldWidth: number;
  /** Floors placed on top of the foundation. */
  height: number;
  /** Best height before this game, or 0 when there is none yet. */
  recordHeight: number;
  powerUps: PowerUpInventory;
  /** Seconds of slow motion left. */
  slowRemaining: number;
  shieldActive: boolean;
  challenges: readonly Challenge[];
}

export interface PlacementResult {
  overlap: number;
  x: number;
  width: number;
  cutX: number | null;
  cutWidth: number;
  perfect: boolean;
  gameOver: boolean;
}

export interface PersistedStats extends SoundPreferences {
  bestScore: number;
  bestHeight: number;
  challengesCompleted: number;
  theme: ColorTheme;
  totalGames: number;
  bestStreak: number;
  lastPlayedAt: number | null;
}
