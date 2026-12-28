import type { GameSnapshot } from '../types/game';
import { GameEngine } from './GameEngine';

export const DEMO_WIDTH = 330;
/** Low enough for the camera to stay still. */
export const DEMO_FLOORS = 5;

const FIRST_WAIT = 0.7;
const HOLD = 1.8;
const FADE = 0.5;

/** Plays the real game by itself on the menu, to show how it works. */
export class DemoTower {
  private engine: GameEngine;
  private target = 0;
  private waited = 0;
  private finished = 0;
  private age = 0;

  constructor(
    onEvent: ConstructorParameters<typeof GameEngine>[1],
    private still: boolean,
    private random: () => number = Math.random
  ) {
    this.engine = new GameEngine(() => undefined, onEvent);
    this.engine.resize(DEMO_WIDTH);
    this.restart();
  }

  getSnapshot(): GameSnapshot {
    const snapshot = this.engine.getSnapshot();
    return snapshot.height >= DEMO_FLOORS ? { ...snapshot, movingBlock: null } : snapshot;
  }

  /** From 0 to 1, so each tower can fade in and out. */
  opacity(): number {
    if (this.still) return 1;
    return Math.max(0, Math.min(1, this.age / FADE, (HOLD + FADE - this.finished) / FADE));
  }

  restart(): void {
    this.engine.start();
    this.age = 0;
    this.finished = 0;
    this.aim();
    if (this.still) while (this.engine.getSnapshot().height < DEMO_FLOORS) this.drop();
  }

  update(dt: number): void {
    if (this.still) return;
    this.age += dt;
    this.waited += dt;
    this.engine.update(dt);
    const { height, movingBlock, blocks } = this.engine.getSnapshot();
    if (height >= DEMO_FLOORS) {
      this.finished += dt;
      if (this.finished > HOLD + FADE) this.restart();
      return;
    }
    if (!movingBlock || this.waited < FIRST_WAIT) return;
    const distance = Math.abs(movingBlock.x - (blocks[blocks.length - 1].x + this.target));
    if (distance <= movingBlock.speed * Math.max(dt, 0.016)) this.drop();
  }

  private drop(): void {
    const { movingBlock, blocks } = this.engine.getSnapshot();
    if (!movingBlock) return;
    movingBlock.x = blocks[blocks.length - 1].x + this.target;
    this.engine.place();
    this.aim();
  }

  /** Mostly perfect, with a cut now and then to show what happens. */
  private aim(): void {
    this.waited = 0;
    const miss = 12 + this.random() * 14;
    this.target = this.random() < 0.35 ? (this.random() < 0.5 ? -miss : miss) : 0;
  }
}
