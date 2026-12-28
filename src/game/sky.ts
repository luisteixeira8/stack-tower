import type { ColorTheme } from '../types/game';
import { GAME_CONFIG } from './gameConfig';
import { ZONES } from './zones';

export interface SkyView {
  width: number;
  height: number;
  /** Levels the camera has climbed. */
  altitude: number;
  time: number;
  theme: ColorTheme;
  reducedMotion: boolean;
}

type Rgb = readonly [number, number, number];

/** Top and bottom sky colors for each zone. */
const SKY: Record<ColorTheme, ReadonlyArray<readonly [Rgb, Rgb]>> = {
  night: [
    [[10, 13, 32], [43, 34, 94]],
    [[13, 22, 58], [66, 62, 140]],
    [[6, 10, 34], [28, 74, 112]],
    [[2, 3, 12], [22, 14, 48]]
  ],
  day: [
    [[88, 176, 224], [233, 245, 242]],
    [[58, 146, 214], [190, 226, 244]],
    [[20, 62, 134], [116, 184, 232]],
    [[4, 8, 30], [30, 58, 130]]
  ]
};

export function seeded(value: number, seed: number): number {
  const result = Math.sin(value * 12.9898 + seed * 78.233) * 43758.5453;
  return result - Math.floor(result);
}

export function smoothstep(from: number, to: number, value: number): number {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

function mix(a: Rgb, b: Rgb, amount: number): string {
  const channel = (index: 0 | 1 | 2) => Math.round(a[index] + (b[index] - a[index]) * amount);
  return `rgb(${channel(0)}, ${channel(1)}, ${channel(2)})`;
}

export function drawSky(ctx: CanvasRenderingContext2D, view: SkyView): void {
  const height = view.altitude + GAME_CONFIG.cameraStartLevel;
  let zone = 0;
  while (zone + 1 < ZONES.length && height >= ZONES[zone + 1].from) zone += 1;
  const next = Math.min(zone + 1, ZONES.length - 1);
  const amount = next === zone ? 0 : smoothstep(Math.max(GAME_CONFIG.cameraStartLevel, ZONES[zone].from), ZONES[next].from, height);
  const colors = SKY[view.theme];

  const gradient = ctx.createLinearGradient(0, 0, 0, view.height);
  gradient.addColorStop(0, mix(colors[zone][0], colors[next][0], amount));
  gradient.addColorStop(1, mix(colors[zone][1], colors[next][1], amount));
  ctx.save();
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, view.width, view.height);

  drawStars(ctx, view);
  drawAurora(ctx, view);
  drawPlanet(ctx, view);
  drawSunOrMoon(ctx, view);
  drawShootingStar(ctx, view);
  drawClouds(ctx, view);
  if (view.theme === 'day') drawBirds(ctx, view);
  ctx.restore();
}

function drawStars(ctx: CanvasRenderingContext2D, view: SkyView): void {
  const { width, height, altitude, time } = view;
  const strength = view.theme === 'night' ? 0.55 + 0.45 * smoothstep(8, 36, altitude) : smoothstep(18, 38, altitude);
  if (strength <= 0) return;
  const count = view.theme === 'night' ? 44 + Math.round(smoothstep(10, 40, altitude) * 66) : 110;
  for (let index = 0; index < count; index += 1) {
    const x = seeded(index * 5, 11) * width;
    const depth = 1.2 + seeded(index, 43) * 2.4;
    const y = (seeded(index * 9, 17) * height + altitude * depth) % height;
    const twinkle = view.reducedMotion ? 0 : Math.sin(time * (0.8 + (index % 4)) + index) * 0.2;
    ctx.globalAlpha = strength * Math.max(0.12, 0.4 + seeded(index, 29) * 0.45 + twinkle);
    ctx.fillStyle = index % 6 === 0 ? '#b7eaff' : index % 11 === 0 ? '#ffd9b0' : '#e2e6ff';
    ctx.beginPath();
    ctx.arc(x, y, 0.55 + seeded(index, 23) * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSunOrMoon(ctx: CanvasRenderingContext2D, view: SkyView): void {
  const night = view.theme === 'night';
  const x = view.width * 0.78;
  const y = Math.max(104, view.height * 0.17) + view.altitude * 1.5;
  const radius = night ? 21 : 26;

  const glow = ctx.createRadialGradient(x, y, radius * 0.6, x, y, radius * 7);
  glow.addColorStop(0, night ? 'rgba(150, 168, 255, 0.34)' : 'rgba(255, 240, 170, 0.62)');
  glow.addColorStop(1, night ? 'rgba(150, 168, 255, 0)' : 'rgba(255, 240, 170, 0)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius * 7, y - radius * 7, radius * 14, radius * 14);

  ctx.fillStyle = night ? '#cdd7ff' : '#fff3b4';
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  if (night) {
    ctx.fillStyle = 'rgba(128, 143, 205, 0.5)';
    for (const [dx, dy, r] of [[-7, -5, 4.5], [7, 5, 3.2], [-2, 9, 2.4]]) {
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Clouds hang at fixed altitudes, so the tower climbs through them. */
function drawClouds(ctx: CanvasRenderingContext2D, view: SkyView): void {
  const { width, height, altitude, time, theme } = view;
  const visible = 1 - smoothstep(28, 42, altitude);
  if (visible <= 0) return;
  const travel = width + 240;
  for (let index = 0; index < 20; index += 1) {
    const level = index < 5 ? index * 0.8 : 5 + (index - 5) * 1.5;
    const depth = 0.45 + seeded(index, 41) * 0.5;
    const y = height * (0.1 + seeded(index * 7, 37) * 0.3) - (level - altitude) * GAME_CONFIG.blockHeight * depth;
    if (y < -50 || y > height + 50) continue;
    const drift = view.reducedMotion ? 0 : time * (4 + seeded(index, 59) * 9);
    const x = ((seeded(index * 3, 31) * travel + drift) % travel) - 120;
    const scale = 0.7 + depth * (index < 5 ? 0.6 : 1.2);
    ctx.globalAlpha = visible * (theme === 'night' ? 0.13 + depth * 0.1 : 0.4 + depth * 0.28);
    ctx.fillStyle = theme === 'night' ? '#a5aef0' : '#ffffff';
    ctx.beginPath();
    for (const [dx, dy, rx, ry] of [[0, 0, 40, 9], [-10, -7, 18, 12], [12, -5, 15, 9], [-26, 2, 20, 6], [28, 2, 24, 6]]) {
      ctx.moveTo(x + (dx + rx) * scale, y + dy * scale);
      ctx.ellipse(x + dx * scale, y + dy * scale, rx * scale, ry * scale, 0, 0, Math.PI * 2);
    }
    ctx.fill();
  }
}

function drawBirds(ctx: CanvasRenderingContext2D, view: SkyView): void {
  const { width, height, altitude, time, reducedMotion } = view;
  const visible = 1 - smoothstep(8, 18, altitude);
  if (visible <= 0) return;
  ctx.globalAlpha = 0.36 * visible;
  ctx.strokeStyle = '#315c75';
  ctx.lineWidth = 1.2;
  const travel = width + 80;
  for (let index = 0; index < 4; index += 1) {
    const x = reducedMotion
      ? width * (0.12 + index * 0.18)
      : ((seeded(index, 67) * travel + time * (17 + seeded(index, 61) * 15)) % travel) - 40;
    const y = height * (0.22 + seeded(index, 53) * 0.14) + altitude * 9 + (reducedMotion ? 0 : Math.sin(time * 1.3 + index) * 3);
    const wing = reducedMotion ? 4 : 3 + Math.sin(time * 5.5 + index * 1.7) * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 5, y - wing, x + 10, y);
    ctx.quadraticCurveTo(x + 15, y - wing, x + 20, y);
    ctx.stroke();
  }
}

function drawAurora(ctx: CanvasRenderingContext2D, view: SkyView): void {
  const { width, height, altitude } = view;
  const strength = smoothstep(18, 28, altitude) * (1 - smoothstep(44, 60, altitude));
  if (strength <= 0) return;
  const time = view.reducedMotion ? 0 : view.time;
  const colors = ['86, 255, 196', '92, 190, 255', '186, 120, 255'];
  ctx.globalAlpha = strength;
  colors.forEach((color, band) => {
    const base = height * (0.24 + band * 0.1);
    const depth = height * 0.2;
    const wave = (x: number) => base + Math.sin(x * 0.011 + time * 0.35 + band * 2) * 26 + Math.sin(x * 0.023 - time * 0.22) * 12;
    const gradient = ctx.createLinearGradient(0, 0, 0, depth);
    gradient.addColorStop(0, `rgba(${color}, 0)`);
    gradient.addColorStop(0.35, `rgba(${color}, 0.24)`);
    gradient.addColorStop(1, `rgba(${color}, 0)`);
    ctx.fillStyle = gradient;
    // Thin columns let the soft edge of the gradient follow the wave.
    const column = 4;
    for (let x = 0; x < width; x += column) {
      const y = wave(x);
      ctx.translate(0, y);
      ctx.fillRect(x, 0, column, depth);
      ctx.translate(0, -y);
    }
  });
}

function drawPlanet(ctx: CanvasRenderingContext2D, view: SkyView): void {
  const visible = smoothstep(32, 46, view.altitude);
  if (visible <= 0) return;
  const radius = Math.min(58, view.width * 0.13);
  const x = view.width * 0.2;
  const y = view.height * 0.24 + Math.min(60, (view.altitude - 32) * 1.2);

  ctx.globalAlpha = visible;
  const body = ctx.createRadialGradient(x - radius * 0.4, y - radius * 0.5, radius * 0.1, x, y, radius);
  body.addColorStop(0, '#ffd6a6');
  body.addColorStop(0.55, '#e0787c');
  body.addColorStop(1, '#54255f');
  const ring = (start: number, end: number) => {
    ctx.strokeStyle = 'rgba(255, 220, 190, 0.6)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(x, y, radius * 1.75, radius * 0.42, -0.35, start, end);
    ctx.stroke();
  };
  ring(Math.PI, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ring(0, Math.PI);
}

function drawShootingStar(ctx: CanvasRenderingContext2D, view: SkyView): void {
  const dark = view.theme === 'night' || view.altitude > 34;
  if (view.reducedMotion || !dark) return;
  const interval = 6;
  const progress = (view.time % interval) / 0.8;
  if (progress > 1) return;
  const round = Math.floor(view.time / interval);
  const x = view.width * (0.1 + seeded(round, 83) * 0.6) + progress * 150;
  const y = view.height * (0.06 + seeded(round, 89) * 0.24) + progress * 62;
  const trail = ctx.createLinearGradient(x, y, x - 64, y - 26);
  trail.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
  trail.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.globalAlpha = Math.sin(progress * Math.PI);
  ctx.strokeStyle = trail;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - 64, y - 26);
  ctx.stroke();
}
