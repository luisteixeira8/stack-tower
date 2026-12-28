import { describe, expect, it } from 'vitest';
import { challengeTier, pickChallenges, updateChallenges } from './challenges';
import { nextReward } from './powerUps';
import { zoneIndexForHeight } from './zones';

describe('challenges', () => {
  it('escolhe três desafios diferentes', () => {
    for (const value of [0, 0.5, 0.999]) {
      const metrics = pickChallenges(0, () => value).map((challenge) => challenge.metric);
      expect(new Set(metrics).size).toBe(3);
    }
  });

  it('sobe a dificuldade com os desafios completados', () => {
    expect([0, 5, 6, 11, 12].map(challengeTier)).toEqual([0, 0, 1, 1, 2]);
  });

  it('limita o progresso ao objetivo e não desfaz desafios completos', () => {
    const none = { height: 0, streak: 0, perfects: 0, powerUpsUsed: 0, score: 0 };
    const [first] = updateChallenges(pickChallenges(0, () => 0), { ...none, height: 99 });
    expect(first).toMatchObject({ metric: 'height', progress: 10, done: true });
    expect(updateChallenges([first], none)[0].done).toBe(true);
  });
});

describe('powerUps', () => {
  it('salta os power-ups cheios', () => {
    expect(nextReward({ slow: 2, widen: 0, shield: 0 }, 0)).toBe('widen');
    expect(nextReward({ slow: 2, widen: 2, shield: 2 }, 0)).toBeNull();
  });
});

describe('zones', () => {
  it('muda de zona na altura certa', () => {
    expect([0, 11, 12, 26, 44, 200].map(zoneIndexForHeight)).toEqual([0, 0, 1, 2, 3, 3]);
  });
});
