import { useEffect, useRef, type ReactNode } from 'react';
import { GAME_CONFIG } from '../../game/gameConfig';
import { POWER_UPS } from '../../game/powerUps';
import { Button } from '../Button/Button';
import { PowerUpIcon } from '../PowerUpBar/PowerUpBar';

const STEPS: Array<{ title: string; text: ReactNode; picture: ReactNode }> = [
  {
    title: 'Drop the block',
    text: (
      <>
        <span className="for-touch">Tap when the moving block is right above the tower.</span>
        <span className="for-keys">Click or press <kbd>Space</kbd> when the moving block is right above the tower.</span>
      </>
    ),
    picture: (
      <>
        <path className="line" d="M46 0v9M46 9l-9 6M46 9l9 6" />
        <rect className="block block--new" x="29" y="15" width="34" height="11" rx="1.5" />
        <rect className="block" x="15" y="39" width="34" height="11" rx="1.5" />
      </>
    )
  },
  {
    title: 'Mind the overhang',
    text: 'Any part that sticks out is cut off, so the next block is narrower. Miss the tower and the game ends.',
    picture: (
      <>
        <rect className="block block--new" x="23" y="25" width="26" height="11" rx="1.5" />
        <rect className="block block--cut" x="52" y="29" width="9" height="11" rx="1.5" transform="rotate(20 56 34)" />
        <rect className="block" x="15" y="39" width="34" height="11" rx="1.5" />
      </>
    )
  },
  {
    title: 'Go for perfects',
    text: `Line a block up exactly and nothing is cut. ${GAME_CONFIG.perfectsPerPowerUp} perfects in a row earn a power-up, and long streaks score more points.`,
    picture: (
      <>
        <rect className="glow" x="8" y="20" width="48" height="21" rx="5" />
        <rect className="block block--new" x="15" y="25" width="34" height="11" rx="1.5" />
        <rect className="block" x="15" y="39" width="34" height="11" rx="1.5" />
      </>
    )
  }
];

/** Uses a native dialog, which keeps focus inside and hands it back when it closes. */
export function HowToPlay({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    // By default focus goes to the button at the end, which scrolls past the instructions on small screens.
    titleRef.current?.focus();
  }, []);

  const close = () => dialogRef.current?.close();

  return (
    <dialog
      ref={dialogRef}
      className="help"
      aria-labelledby="help-title"
      onClose={onClose}
      // Keys pressed here must not reach the game, where Escape would also resume it.
      onKeyDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="help-content">
        <h2 id="help-title" ref={titleRef} tabIndex={-1}>How to play</h2>
        <ol className="help-steps">
          {STEPS.map(({ title, text, picture }) => (
            <li key={title}>
              <svg viewBox="0 0 64 54" aria-hidden="true">{picture}</svg>
              <div><h3>{title}</h3><p>{text}</p></div>
            </li>
          ))}
        </ol>
        <h3>Power-ups</h3>
        <ul className="help-powers">
          {POWER_UPS.map(({ type, name, detail }, index) => (
            <li key={type} className={`power-button--${type}`}>
              <PowerUpIcon type={type} />
              <span><b>{name}</b> {detail}</span>
              <kbd className="for-keys">{index + 1}</kbd>
            </li>
          ))}
        </ul>
        <h3>Challenges</h3>
        <p>Each game has three. Every one you complete adds {GAME_CONFIG.challengeBonus} points.</p>
        <Button onClick={close}>Got it</Button>
      </div>
    </dialog>
  );
}
