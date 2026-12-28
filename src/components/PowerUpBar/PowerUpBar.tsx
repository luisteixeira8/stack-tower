import type { ReactNode } from 'react';
import { GAME_CONFIG } from '../../game/gameConfig';
import { POWER_UPS } from '../../game/powerUps';
import type { PowerUpInventory, PowerUpType } from '../../types/game';

interface PowerUpBarProps {
  powerUps: PowerUpInventory;
  active: Record<PowerUpType, boolean>;
  streak: number;
  disabled: boolean;
  onUse: (type: PowerUpType) => void;
}

const ICONS: Record<PowerUpType, ReactNode> = {
  slow: <path d="M7 3h10v3.5L13.5 12l3.5 5.5V21H7v-3.5l3.5-5.5L7 6.5Z" />,
  widen: <path d="m7 7-5 5 5 5v-3.5h10V17l5-5-5-5v3.5H7Z" />,
  shield: <path d="M12 2 4 5.5V11c0 5 3.4 9.2 8 11 4.6-1.8 8-6 8-11V5.5Z" />
};

export function PowerUpIcon({ type }: { type: PowerUpType }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[type]}</svg>;
}

export function PowerUpBar({ powerUps, active, streak, disabled, onUse }: PowerUpBarProps) {
  const goal = GAME_CONFIG.perfectsPerPowerUp;
  const filled = streak % goal;

  return (
    <div className="power-bar" role="group" aria-label="Power-ups">
      <div className="power-status">
        <div className="power-pips" aria-label={`${filled} of ${goal} perfects for the next power-up`} role="img">
          {Array.from({ length: goal }, (_, index) => <i key={index} className={index < filled ? 'is-on' : ''} />)}
        </div>
        {streak > 1 && <span key={streak} className="streak-count">×{streak} perfect</span>}
      </div>
      <div className="power-buttons">
        {POWER_UPS.map(({ type, name, detail }, index) => {
          const count = powerUps[type];
          return (
            <button
              key={type}
              type="button"
              className={`power-button power-button--${type} ${active[type] ? 'is-active' : ''}`}
              disabled={disabled || count === 0 || active[type]}
              aria-label={`${name}, ${count} available${active[type] ? ', active' : ''}. ${detail}. Key ${index + 1}`}
              title={detail}
              onClick={(event) => {
                // Give the keyboard back to the game, so Space drops the next block.
                event.currentTarget.blur();
                onUse(type);
              }}
            >
              <PowerUpIcon type={type} />
              <span>{name}</span>
              {count > 0 && <b key={count}>{count}</b>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
