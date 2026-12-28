import { pickChallenges, updateChallenges } from './challenges';
import { calculatePlacement } from './collision';
import { speedForLevel } from './difficulty';
import { GAME_CONFIG, getInitialBlockWidth } from './gameConfig';
import { earnsPowerUp, emptyInventory, nextReward } from './powerUps';
import { nextStreak, pointsForPlacement } from './scoring';
import { zoneIndexForHeight } from './zones';
import type {
  Block,
  Challenge,
  FallingSlice,
  GameEvent,
  GameEventDetail,
  GamePhase,
  GameSnapshot,
  MovingBlock,
  PowerUpType
} from '../types/game';

type SnapshotListener = (snapshot: GameSnapshot) => void;
type EventListener = (event: GameEvent, detail?: GameEventDetail) => void;

export interface StartOptions {
  recordHeight?: number;
  challengesCompleted?: number;
}

export class GameEngine {
  private phase: GamePhase = 'menu';
  private blocks: Block[] = [];
  private movingBlock: MovingBlock | null = null;
  private slices: FallingSlice[] = [];
  private score = 0;
  private streak = 0;
  private bestStreak = 0;
  private perfectFlash = 0;
  private worldWidth = 390;
  private initialWidth = getInitialBlockWidth(this.worldWidth);
  private id = 0;
  private placementLocked = false;
  private recordHeight = 0;
  private powerUps = emptyInventory();
  private rewardsGiven = 0;
  private powerUpsUsed = 0;
  private perfects = 0;
  private slowRemaining = 0;
  private shieldActive = false;
  private challenges: Challenge[] = [];
  private snapshotListener: SnapshotListener;
  private eventListener: EventListener;

  constructor(onSnapshot: SnapshotListener, onEvent: EventListener) {
    this.snapshotListener = onSnapshot;
    this.eventListener = onEvent;
  }

  start({ recordHeight = 0, challengesCompleted = 0 }: StartOptions = {}): void {
    this.resetRun();
    this.id = 0;
    this.recordHeight = recordHeight;
    this.challenges = pickChallenges(challengesCompleted);
    this.initialWidth = getInitialBlockWidth(this.worldWidth);
    const x = (this.worldWidth - this.initialWidth) / 2;
    this.blocks = [{ id: this.id++, level: 0, x, width: this.initialWidth, colorIndex: 0 }];
    this.phase = 'playing';
    this.spawnMovingBlock();
    this.emitSnapshot();
  }

  showMenu(): void {
    this.phase = 'menu';
    this.resetRun();
    this.emitSnapshot();
  }

  /** Spends a stored power-up. Returns false when it is unavailable or would have no effect. */
  usePowerUp(type: PowerUpType): boolean {
    if (this.phase !== 'playing' || !this.movingBlock || this.powerUps[type] === 0) return false;

    if (type === 'slow') {
      if (this.slowRemaining > 0) return false;
      this.slowRemaining = GAME_CONFIG.slowDuration;
    } else if (type === 'shield') {
      if (this.shieldActive) return false;
      this.shieldActive = true;
    } else if (!this.widenTower()) {
      return false;
    }

    this.powerUps = { ...this.powerUps, [type]: this.powerUps[type] - 1 };
    this.powerUpsUsed += 1;
    this.eventListener('powerup-used', { powerUp: type });
    this.checkChallenges();
    this.emitSnapshot();
    return true;
  }

  togglePause(): void {
    if (this.phase === 'playing') this.phase = 'paused';
    else if (this.phase === 'paused') this.phase = 'playing';
    else return;
    this.emitSnapshot();
  }

  pause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.emitSnapshot();
    }
  }

  update(deltaSeconds: number): void {
    if (this.phase === 'menu' || this.phase === 'paused') return;
    const dt = Math.min(deltaSeconds, 0.034);

    if (this.phase === 'playing' && this.movingBlock) {
      this.movingBlock.x += this.movingBlock.direction * this.movingBlock.speed * this.speedFactor() * dt;
      const maxX = Math.max(0, this.worldWidth - this.movingBlock.width);
      if (this.movingBlock.x <= 0) {
        this.movingBlock.x = 0;
        this.movingBlock.direction = 1;
      } else if (this.movingBlock.x >= maxX) {
        this.movingBlock.x = maxX;
        this.movingBlock.direction = -1;
      }
    }

    if (this.phase === 'playing' && this.slowRemaining > 0) {
      this.slowRemaining = Math.max(0, this.slowRemaining - dt);
      if (this.slowRemaining === 0) this.emitSnapshot();
    }

    this.perfectFlash = Math.max(0, this.perfectFlash - dt * 2.5);
    this.updateSlices(dt);
  }

  place(): void {
    if (this.phase !== 'playing' || !this.movingBlock || this.placementLocked) return;
    this.placementLocked = true;

    const moving = this.movingBlock;
    const base = this.blocks[this.blocks.length - 1];
    const result = calculatePlacement(
      moving.x,
      moving.width,
      base.x,
      base.width,
      GAME_CONFIG.perfectTolerance,
      Math.min(this.initialWidth, base.width + GAME_CONFIG.perfectGrowth)
    );

    if (result.gameOver) {
      this.addSlice(moving.x, moving.width, moving.level, moving.colorIndex, moving.direction);
      if (this.shieldActive) {
        this.shieldActive = false;
        this.streak = 0;
        this.eventListener('rescued');
        this.spawnMovingBlock();
        this.emitSnapshot();
        this.placementLocked = false;
        return;
      }
      this.movingBlock = null;
      this.phase = 'gameover';
      this.eventListener('gameover');
      this.emitSnapshot();
      this.placementLocked = false;
      return;
    }

    if (result.cutX !== null && result.cutWidth > 0.01) {
      const side = result.cutX > result.x ? 1 : -1;
      const slice = this.addSlice(result.cutX, result.cutWidth, moving.level, moving.colorIndex, side);
      this.eventListener('cut', { slice });
    }

    this.streak = nextStreak(this.streak, result.perfect);
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    const points = pointsForPlacement(this.streak);
    this.score += points;
    this.blocks.push({
      id: this.id++,
      level: moving.level,
      x: result.x,
      width: result.width,
      colorIndex: moving.colorIndex,
      perfect: result.perfect
    });

    if (result.perfect) {
      this.perfectFlash = 1;
      this.perfects += 1;
      this.eventListener('perfect', { points });
      if (earnsPowerUp(this.streak)) this.awardPowerUp();
    } else {
      this.eventListener('place', { points });
    }

    this.checkMilestones();
    this.checkChallenges();
    this.spawnMovingBlock();
    this.emitSnapshot();
    this.placementLocked = false;
  }

  resize(worldWidth: number): void {
    const nextWidth = Math.max(280, worldWidth);
    if (Math.abs(nextWidth - this.worldWidth) < 0.5) return;
    const ratio = nextWidth / this.worldWidth;
    this.blocks.forEach((block) => {
      block.x *= ratio;
      block.width *= ratio;
    });
    this.slices.forEach((slice) => {
      slice.x *= ratio;
      slice.width *= ratio;
    });
    if (this.movingBlock) {
      this.movingBlock.x *= ratio;
      this.movingBlock.width *= ratio;
    }
    this.initialWidth *= ratio;
    this.worldWidth = nextWidth;
    this.emitSnapshot();
  }

  getSnapshot(): GameSnapshot {
    const level = this.blocks.length - 1;
    return {
      phase: this.phase,
      blocks: this.blocks,
      movingBlock: this.movingBlock,
      slices: this.slices,
      score: this.score,
      streak: this.streak,
      bestStreak: this.bestStreak,
      speed: this.movingBlock?.speed ?? speedForLevel(Math.max(0, level)),
      perfectFlash: this.perfectFlash,
      cameraLevel: Math.max(0, level - GAME_CONFIG.cameraStartLevel),
      worldWidth: this.worldWidth,
      height: Math.max(0, level),
      recordHeight: this.recordHeight,
      powerUps: this.powerUps,
      slowRemaining: this.slowRemaining,
      shieldActive: this.shieldActive,
      challenges: this.challenges
    };
  }

  private resetRun(): void {
    this.blocks = [];
    this.movingBlock = null;
    this.slices = [];
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.perfectFlash = 0;
    this.powerUps = emptyInventory();
    this.rewardsGiven = 0;
    this.powerUpsUsed = 0;
    this.perfects = 0;
    this.slowRemaining = 0;
    this.shieldActive = false;
    this.challenges = [];
  }

  private speedFactor(): number {
    return this.slowRemaining > 0 ? GAME_CONFIG.slowFactor : 1;
  }

  private widenTower(): boolean {
    const top = this.blocks[this.blocks.length - 1];
    const width = Math.min(this.initialWidth, top.width + this.initialWidth * GAME_CONFIG.widenRatio);
    if (!this.movingBlock || width - top.width < 1) return false;
    for (const block of [top, this.movingBlock]) {
      const centered = block.x - (width - block.width) / 2;
      block.x = Math.max(0, Math.min(this.worldWidth - width, centered));
      block.width = width;
    }
    return true;
  }

  private awardPowerUp(): void {
    const type = nextReward(this.powerUps, this.rewardsGiven);
    if (!type) return;
    this.rewardsGiven += 1;
    this.powerUps = { ...this.powerUps, [type]: this.powerUps[type] + 1 };
    this.eventListener('powerup-earned', { powerUp: type });
  }

  private checkMilestones(): void {
    const height = this.blocks.length - 1;
    if (zoneIndexForHeight(height) > zoneIndexForHeight(height - 1)) this.eventListener('zone');
    if (this.recordHeight > 0 && height === this.recordHeight + 1) this.eventListener('new-height');
  }

  private checkChallenges(): void {
    const before = this.challenges;
    this.challenges = updateChallenges(before, {
      height: this.blocks.length - 1,
      streak: this.bestStreak,
      perfects: this.perfects,
      powerUpsUsed: this.powerUpsUsed,
      score: this.score
    });
    this.challenges.forEach((challenge, index) => {
      if (!challenge.done || before[index].done) return;
      this.score += GAME_CONFIG.challengeBonus;
      this.eventListener('challenge', { challenge });
    });
  }

  private spawnMovingBlock(): void {
    const base = this.blocks[this.blocks.length - 1];
    const level = base.level + 1;
    const direction: -1 | 1 = level % 2 === 0 ? -1 : 1;
    this.movingBlock = {
      id: this.id++,
      level,
      x: direction === 1 ? 0 : Math.max(0, this.worldWidth - base.width),
      width: base.width,
      colorIndex: level,
      direction,
      speed: speedForLevel(level)
    };
  }

  private addSlice(x: number, width: number, level: number, colorIndex: number, direction: -1 | 1): FallingSlice {
    const slice: FallingSlice = {
      id: this.id++,
      level,
      x,
      width,
      colorIndex,
      velocityX: direction * 38,
      velocityY: -25,
      rotation: 0,
      age: 0
    };
    this.slices.push(slice);
    return slice;
  }

  private updateSlices(dt: number): void {
    for (const slice of this.slices) {
      slice.age += dt;
      slice.x += slice.velocityX * dt;
      slice.velocityY += GAME_CONFIG.sliceGravity * dt;
      slice.rotation += slice.velocityX * 0.0018;
    }
    this.slices = this.slices.filter((slice) => slice.age < GAME_CONFIG.sliceLifetime);
  }

  private emitSnapshot(): void {
    this.snapshotListener(this.getSnapshot());
  }
}
