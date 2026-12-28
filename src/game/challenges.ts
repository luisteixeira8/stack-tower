import type { Challenge, ChallengeMetric } from '../types/game';

export type ChallengeProgress = Record<ChallengeMetric, number>;

export const CHALLENGES_PER_GAME = 3;

const TEMPLATES: ReadonlyArray<{
  metric: ChallengeMetric;
  targets: readonly [number, number, number];
  label: (target: number) => string;
}> = [
  { metric: 'height', targets: [10, 20, 35], label: (n) => `Build ${n} floors` },
  { metric: 'streak', targets: [3, 5, 8], label: (n) => `Get ${n} perfects in a row` },
  { metric: 'perfects', targets: [5, 10, 18], label: (n) => `Land ${n} perfects` },
  { metric: 'powerUpsUsed', targets: [1, 2, 4], label: (n) => `Use ${n} power-up${n === 1 ? '' : 's'}` },
  { metric: 'score', targets: [15, 35, 70], label: (n) => `Score ${n} points` }
];

/** Challenges get harder after every six completed ones. */
export function challengeTier(completed: number): 0 | 1 | 2 {
  if (completed >= 12) return 2;
  return completed >= 6 ? 1 : 0;
}

export function pickChallenges(completed: number, random: () => number = Math.random): Challenge[] {
  const tier = challengeTier(completed);
  const pool = [...TEMPLATES];
  const picked: Challenge[] = [];
  while (picked.length < CHALLENGES_PER_GAME) {
    const [template] = pool.splice(Math.floor(random() * pool.length), 1);
    const target = template.targets[tier];
    picked.push({ metric: template.metric, target, label: template.label(target), progress: 0, done: false });
  }
  return picked;
}

export function updateChallenges(challenges: readonly Challenge[], progress: ChallengeProgress): Challenge[] {
  return challenges.map((challenge) => {
    if (challenge.done) return challenge;
    const value = Math.min(challenge.target, progress[challenge.metric]);
    return { ...challenge, progress: value, done: value >= challenge.target };
  });
}
