import type { Challenge } from '../../types/game';

export function ChallengeList({ challenges }: { challenges: readonly Challenge[] }) {
  return (
    <ul className="challenge-list" aria-label="Challenges">
      {challenges.map((challenge) => (
        <li key={challenge.metric} className={challenge.done ? 'is-done' : ''}>
          <i aria-hidden="true">{challenge.done ? '✓' : ''}</i>
          <span>{challenge.label}</span>
          <b>{challenge.done ? 'Done' : `${challenge.progress}/${challenge.target}`}</b>
        </li>
      ))}
    </ul>
  );
}
