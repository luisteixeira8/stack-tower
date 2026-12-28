import type { PowerUpInventory, PowerUpType } from '../types/game';
import { GAME_CONFIG } from './gameConfig';

/** Order in which power-ups are awarded, and the order of their buttons and shortcut keys. */
export const POWER_UPS: ReadonlyArray<{ type: PowerUpType; name: string; detail: string }> = [
  { type: 'slow', name: 'Slow', detail: `Slows the block for ${GAME_CONFIG.slowDuration} seconds` },
  { type: 'widen', name: 'Widen', detail: 'Makes your tower wider again' },
  { type: 'shield', name: 'Shield', detail: 'Saves you from one miss' }
];

export function emptyInventory(): PowerUpInventory {
  return { slow: 0, widen: 0, shield: 0 };
}

export function earnsPowerUp(streak: number): boolean {
  return streak > 0 && streak % GAME_CONFIG.perfectsPerPowerUp === 0;
}

/** Next power-up in rotation that still has room, or null when everything is full. */
export function nextReward(inventory: PowerUpInventory, rewardsGiven: number): PowerUpType | null {
  for (let offset = 0; offset < POWER_UPS.length; offset += 1) {
    const { type } = POWER_UPS[(rewardsGiven + offset) % POWER_UPS.length];
    if (inventory[type] < GAME_CONFIG.maxPerPowerUp) return type;
  }
  return null;
}
