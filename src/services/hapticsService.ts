import type { GameEvent } from '../types/game';

const PATTERNS: Partial<Record<GameEvent, number | number[]>> = {
  place: 12,
  cut: 28,
  perfect: [14, 30, 22],
  'powerup-used': 30,
  rescued: [40, 40, 40],
  challenge: [20, 40, 20, 40, 40],
  gameover: [90, 50, 140]
};

/** iOS browsers do not offer the Vibration API, so the setting is hidden there. */
export function supportsHaptics(): boolean {
  return typeof navigator.vibrate === 'function' && navigator.maxTouchPoints > 0;
}

export function vibrateFor(event: GameEvent, enabled: boolean): void {
  const pattern = PATTERNS[event];
  if (enabled && pattern !== undefined && supportsHaptics()) navigator.vibrate(pattern);
}
