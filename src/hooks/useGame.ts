import { useCallback, useEffect, useRef, useState } from 'react';
import { sceneFor } from '../audio/scene';
import { GameEngine, type StartOptions } from '../game/GameEngine';
import { DemoTower } from '../game/demoTower';
import { emptyInventory, POWER_UPS } from '../game/powerUps';
import { GAME_CONFIG } from '../game/gameConfig';
import { GameRenderer } from '../game/renderer';
import { ZONES, zoneIndexForHeight } from '../game/zones';
import { audioService } from '../services/audioService';
import { vibrateFor } from '../services/hapticsService';
import type { ColorTheme, GameEvent, GameEventDetail, GameSnapshot, PowerUpType, SoundPreferences } from '../types/game';

export interface Toast {
  id: number;
  text: string;
  tone: 'reward' | 'info';
}

const TOAST_DURATION = 2200;
const MAX_TOASTS = 3;

const INITIAL_SNAPSHOT: GameSnapshot = {
  phase: 'menu',
  blocks: [],
  movingBlock: null,
  slices: [],
  score: 0,
  streak: 0,
  bestStreak: 0,
  speed: 0,
  perfectFlash: 0,
  cameraLevel: 0,
  worldWidth: 390,
  height: 0,
  recordHeight: 0,
  powerUps: emptyInventory(),
  slowRemaining: 0,
  shieldActive: false,
  challenges: []
};

function toastFor(event: GameEvent, detail: GameEventDetail, height: number): Omit<Toast, 'id'> | null {
  switch (event) {
    case 'powerup-earned': {
      const name = POWER_UPS.find(({ type }) => type === detail.powerUp)?.name;
      return { text: `${name} power-up earned`, tone: 'reward' };
    }
    case 'challenge':
      return { text: `Challenge done: ${detail.challenge?.label} +${GAME_CONFIG.challengeBonus}`, tone: 'reward' };
    case 'new-height':
      return { text: 'Your tallest tower yet!', tone: 'reward' };
    case 'rescued':
      return { text: 'Shield saved you', tone: 'info' };
    case 'zone':
      return { text: `Now entering: ${ZONES[zoneIndexForHeight(height)].name}`, tone: 'info' };
    default:
      return null;
  }
}

export function useGame(soundPreferences: SoundPreferences, theme: ColorTheme) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const soundRef = useRef(soundPreferences);
  const themeRef = useRef(theme);
  const [snapshot, setSnapshot] = useState<GameSnapshot>(INITIAL_SNAPSHOT);
  const [perfectVisible, setPerfectVisible] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    soundRef.current = soundPreferences;
  }, [soundPreferences]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  const { phase, height } = snapshot;
  const slowRemaining = snapshot.slowRemaining > 0 ? 1 : 0;
  useEffect(() => {
    audioService.setScene(sceneFor({ phase, height, slowRemaining }, theme));
  }, [phase, height, slowRemaining, theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let animationFrame = 0;
    let previousTime = performance.now();
    let perfectTimer = 0;
    let toastId = 0;
    const toastTimers = new Set<number>();
    const renderer = new GameRenderer(canvas);
    const engine = new GameEngine(setSnapshot, (event, detail = {}) => {
      const current = engine.getSnapshot();
      audioService.play(event, soundRef.current.effectsEnabled, current.streak);
      vibrateFor(event, soundRef.current.hapticsEnabled);
      renderer.handleEvent(event, detail, current);

      if (event === 'perfect' || event === 'cut' || event === 'gameover') {
        window.clearTimeout(perfectTimer);
        setPerfectVisible(event === 'perfect');
        if (event === 'perfect') perfectTimer = window.setTimeout(() => setPerfectVisible(false), 850);
      }

      const toast = toastFor(event, detail, current.height);
      if (toast) {
        const id = toastId++;
        setToasts((visible) => [...visible, { ...toast, id }].slice(-MAX_TOASTS));
        const timer = window.setTimeout(() => {
          toastTimers.delete(timer);
          setToasts((visible) => visible.filter((item) => item.id !== id));
        }, TOAST_DURATION);
        toastTimers.add(timer);
      }
    });
    engineRef.current = engine;
    const demo = new DemoTower((event, detail = {}) => {
      if (event === 'place' || event === 'perfect' || event === 'cut') renderer.handleEvent(event, detail, demo.getSnapshot());
    }, window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      renderer.resize(width, height);
      engine.resize(width);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    const frame = (time: number) => {
      const dt = Math.min((time - previousTime) / 1000, 0.05);
      previousTime = time;
      engine.update(dt);
      const current = engine.getSnapshot();
      const stage = stageRef.current;
      if (current.phase === 'menu' && stage) {
        demo.update(dt);
        const { left, top, width, height } = stage.getBoundingClientRect();
        renderer.render(demo.getSnapshot(), dt, themeRef.current, { left, top, width, height, opacity: demo.opacity() });
      } else {
        renderer.render(current, dt, themeRef.current);
      }
      animationFrame = requestAnimationFrame(frame);
    };
    animationFrame = requestAnimationFrame(frame);

    const handleVisibility = () => {
      if (document.hidden) engine.pause();
      audioService.setHidden(document.hidden);
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelAnimationFrame(animationFrame);
      observer.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearTimeout(perfectTimer);
      toastTimers.forEach((timer) => window.clearTimeout(timer));
      engineRef.current = null;
    };
  }, []);

  const start = useCallback(async (options: StartOptions) => {
    await audioService.unlock().catch(() => undefined);
    audioService.setMusicEnabled(soundRef.current.musicEnabled);
    audioService.setAmbientEnabled(soundRef.current.ambientEnabled);
    setToasts([]);
    engineRef.current?.start(options);
  }, []);

  const place = useCallback(() => engineRef.current?.place(), []);
  const activatePowerUp = useCallback((type: PowerUpType) => engineRef.current?.usePowerUp(type), []);
  const togglePause = useCallback(() => engineRef.current?.togglePause(), []);
  const showMenu = useCallback(() => engineRef.current?.showMenu(), []);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if ((event.code === 'Space' || event.code === 'Enter') && snapshot.phase === 'playing') {
        event.preventDefault();
        if (!event.repeat) place();
      } else if (/^(Digit|Numpad)[1-3]$/.test(event.code) && snapshot.phase === 'playing') {
        if (!event.repeat) activatePowerUp(POWER_UPS[Number(event.code.slice(-1)) - 1].type);
      } else if (event.code === 'Escape' && (snapshot.phase === 'playing' || snapshot.phase === 'paused')) {
        event.preventDefault();
        togglePause();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activatePowerUp, place, snapshot.phase, togglePause]);

  return { canvasRef, stageRef, snapshot, perfectVisible, toasts, start, place, activatePowerUp, togglePause, showMenu };
}
