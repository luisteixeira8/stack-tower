import { describe, expect, it, vi } from 'vitest';
import { DEMO_FLOORS, DemoTower } from './demoTower';

describe('DemoTower', () => {
  it('constrói a torre sozinha, sem perder, e recomeça', () => {
    for (const value of [0.1, 0.3, 0.9]) {
      const onEvent = vi.fn();
      const demo = new DemoTower(onEvent, false, () => value);
      let highest = 0;
      let restarted = false;
      for (let frame = 0; frame < 60 * 40; frame += 1) {
        demo.update(1 / 60);
        const { height } = demo.getSnapshot();
        if (height < highest) restarted = true;
        highest = Math.max(highest, height);
      }
      expect(highest).toBe(DEMO_FLOORS);
      expect(restarted).toBe(true);
      expect(onEvent.mock.calls.some(([event]) => event === 'gameover')).toBe(false);
    }
  });

  it('mostra uma torre pronta e parada com movimento reduzido', () => {
    const demo = new DemoTower(vi.fn(), true);
    demo.update(10);
    expect(demo.getSnapshot()).toMatchObject({ height: DEMO_FLOORS, movingBlock: null });
    expect(demo.opacity()).toBe(1);
  });
});
