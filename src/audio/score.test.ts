import { describe, expect, it } from 'vitest';
import { layersForHeight, leadPhrase, LEAD_SCALE, STEPS_PER_BAR } from './score';

describe('score', () => {
  it('acrescenta camadas à medida que a torre sobe', () => {
    const count = (height: number) => Object.values(layersForHeight(height)).filter(Boolean).length;
    expect([0, 4, 8, 26].map(count)).toEqual([0, 1, 2, 3]);
  });

  it('cria frases dentro da escala e do compasso', () => {
    for (const value of [0, 0.3, 0.6, 0.999]) {
      const phrase = leadPhrase(0, () => value);
      expect(phrase.length).toBeGreaterThan(0);
      for (const { step, note } of phrase) {
        expect(LEAD_SCALE).toContain(note);
        expect(step).toBeLessThan(STEPS_PER_BAR);
      }
    }
  });

  it('faz uma pausa a cada quatro compassos', () => {
    expect(leadPhrase(3, Math.random)).toEqual([]);
    expect(leadPhrase(7, Math.random)).toEqual([]);
  });
});
