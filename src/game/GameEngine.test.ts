import { describe, expect, it, vi } from 'vitest';
import { GameEngine } from './GameEngine';

describe('GameEngine', () => {
  it('inicia com uma base e um bloco em movimento', () => {
    const engine = new GameEngine(vi.fn(), vi.fn());
    engine.start();
    const snapshot = engine.getSnapshot();
    expect(snapshot.phase).toBe('playing');
    expect(snapshot.blocks).toHaveLength(1);
    expect(snapshot.movingBlock?.level).toBe(1);
  });

  it('pausa e retoma sem alterar a posição', () => {
    const engine = new GameEngine(vi.fn(), vi.fn());
    engine.start();
    engine.togglePause();
    const x = engine.getSnapshot().movingBlock?.x;
    engine.update(1);
    expect(engine.getSnapshot().movingBlock?.x).toBe(x);
    engine.togglePause();
    expect(engine.getSnapshot().phase).toBe('playing');
  });

  it('redimensiona proporcionalmente os blocos existentes', () => {
    const engine = new GameEngine(vi.fn(), vi.fn());
    engine.start();
    const before = engine.getSnapshot().blocks[0].width;
    engine.resize(780);
    expect(engine.getSnapshot().blocks[0].width).toBeCloseTo(before * 2);
  });

  it('remove completamente a torre ao voltar ao menu', () => {
    const engine = new GameEngine(vi.fn(), vi.fn());
    engine.start();
    engine.showMenu();
    const snapshot = engine.getSnapshot();
    expect(snapshot.phase).toBe('menu');
    expect(snapshot.blocks).toHaveLength(0);
    expect(snapshot.movingBlock).toBeNull();
    expect(snapshot.score).toBe(0);
  });

  // O bloco móvel do snapshot é mutável, o que permite escolher onde cai.
  const placeAt = (engine: GameEngine, offset: number) => {
    const { blocks, movingBlock } = engine.getSnapshot();
    movingBlock!.x = blocks[blocks.length - 1].x + offset;
    engine.place();
  };
  const miss = (engine: GameEngine) => placeAt(engine, 1000);

  it('dá um power-up a cada três perfeitos seguidos, em rotação', () => {
    const engine = new GameEngine(vi.fn(), vi.fn());
    engine.start();
    for (let i = 0; i < 3; i += 1) placeAt(engine, 0);
    expect(engine.getSnapshot().powerUps).toEqual({ slow: 1, widen: 0, shield: 0 });
    for (let i = 0; i < 6; i += 1) placeAt(engine, 0);
    expect(engine.getSnapshot().powerUps).toEqual({ slow: 1, widen: 1, shield: 1 });
  });

  it('recusa power-ups que o jogador não tem', () => {
    const engine = new GameEngine(vi.fn(), vi.fn());
    engine.start();
    expect(engine.usePowerUp('slow')).toBe(false);
  });

  it('abranda o bloco e volta à velocidade normal', () => {
    const engine = new GameEngine(vi.fn(), vi.fn());
    engine.start();
    for (let i = 0; i < 3; i += 1) placeAt(engine, 0);
    const step = () => {
      const block = engine.getSnapshot().movingBlock!;
      block.x = 10;
      block.direction = 1;
      engine.update(0.02);
      return block.x - 10;
    };
    const normal = step();
    expect(engine.usePowerUp('slow')).toBe(true);
    expect(step()).toBeCloseTo(normal * 0.45);
    for (let i = 0; i < 200; i += 1) engine.update(0.034);
    expect(engine.getSnapshot().slowRemaining).toBe(0);
    expect(step()).toBeCloseTo(normal);
  });

  it('não gasta o alargamento quando a torre já tem a largura máxima', () => {
    const engine = new GameEngine(vi.fn(), vi.fn());
    engine.start();
    for (let i = 0; i < 6; i += 1) placeAt(engine, 0);
    expect(engine.usePowerUp('widen')).toBe(false);
    expect(engine.getSnapshot().powerUps.widen).toBe(1);
    placeAt(engine, 80);
    const { blocks } = engine.getSnapshot();
    const before = blocks[blocks.length - 1].width;
    expect(engine.usePowerUp('widen')).toBe(true);
    const after = engine.getSnapshot();
    expect(after.blocks[after.blocks.length - 1].width).toBeGreaterThan(before);
    expect(after.movingBlock!.width).toBe(after.blocks[after.blocks.length - 1].width);
  });

  it('o escudo salva de uma falha, mas não da seguinte', () => {
    const engine = new GameEngine(vi.fn(), vi.fn());
    engine.start();
    for (let i = 0; i < 9; i += 1) placeAt(engine, 0);
    engine.usePowerUp('shield');
    miss(engine);
    expect(engine.getSnapshot()).toMatchObject({ phase: 'playing', height: 9, streak: 0, shieldActive: false });
    expect(engine.getSnapshot().movingBlock?.level).toBe(10);
    miss(engine);
    expect(engine.getSnapshot().phase).toBe('gameover');
  });

  it('avisa uma só vez ao passar o recorde e ao mudar de zona', () => {
    const onEvent = vi.fn();
    const engine = new GameEngine(vi.fn(), onEvent);
    engine.start({ recordHeight: 4 });
    for (let i = 0; i < 13; i += 1) placeAt(engine, 0);
    const events = onEvent.mock.calls.map(([event]) => event);
    expect(events.filter((event) => event === 'new-height')).toHaveLength(1);
    expect(events.filter((event) => event === 'zone')).toHaveLength(1);
  });

  it('completa cada desafio uma vez, com bónus', () => {
    const onEvent = vi.fn();
    const engine = new GameEngine(vi.fn(), onEvent);
    engine.start();
    let points = 0;
    for (let i = 0; i < 20; i += 1) placeAt(engine, 0);
    engine.usePowerUp('slow');
    for (const [event, detail] of onEvent.mock.calls) if (event === 'perfect') points += detail.points;
    expect(engine.getSnapshot().challenges.every((challenge) => challenge.done)).toBe(true);
    expect(onEvent.mock.calls.filter(([event]) => event === 'challenge')).toHaveLength(3);
    expect(engine.getSnapshot().score).toBe(points + 15);
  });
});
