import { describe, expect, it } from 'vitest';
import { detailsFor, mixForHeight } from './ambience';
import { sceneFor } from './scene';

describe('ambience', () => {
  it('troca a cidade pelo vento e depois pelo espaço', () => {
    expect(mixForHeight(0)).toMatchObject({ city: 1, space: 0 });
    const clouds = mixForHeight(22);
    expect(clouds.city).toBe(0);
    expect(clouds.wind).toBeGreaterThan(0.9);
    const space = mixForHeight(50);
    expect(space.space).toBe(1);
    expect(space.wind).toBeLessThan(0.1);
  });

  it('usa pássaros de dia, grilos de noite e nenhum deles no espaço', () => {
    const at = (height: number, theme: 'day' | 'night') => detailsFor({ height, theme, mood: 'playing' });
    expect(at(0, 'day')).toContain('bird');
    expect(at(0, 'day')).not.toContain('cricket');
    expect(at(0, 'night')).toContain('cricket');
    expect(at(50, 'day')).toEqual(['ping']);
  });
});

describe('sceneFor', () => {
  it('traduz o estado do jogo para o ambiente sonoro', () => {
    const mood = (phase: 'menu' | 'playing' | 'paused' | 'gameover', slowRemaining = 0) =>
      sceneFor({ phase, height: 3, slowRemaining }, 'day').mood;
    expect([mood('playing'), mood('playing', 2), mood('paused', 2), mood('gameover'), mood('menu')])
      .toEqual(['playing', 'slow', 'paused', 'calm', 'calm']);
  });
});
