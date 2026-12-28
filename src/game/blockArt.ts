import type { ColorTheme } from '../types/game';

interface BlockColors {
  light: string;
  base: string;
  dark: string;
}

const PALETTE: readonly BlockColors[] = [
  { light: '#9a86ff', base: '#7357ee', dark: '#43309c' },
  { light: '#7f9bff', base: '#5276ea', dark: '#2c469f' },
  { light: '#67c4f5', base: '#3599dc', dark: '#1c5f97' },
  { light: '#5fdccb', base: '#2bb3a5', dark: '#14706c' },
  { light: '#93dc86', base: '#58b766', dark: '#2d7645' },
  { light: '#ffd879', base: '#edab3c', dark: '#a56a1b' },
  { light: '#ffab86', base: '#ee7658', dark: '#a43f33' },
  { light: '#f78fc0', base: '#d95a9b', dark: '#8d2f66' }
];

/** How far the roof and the side recede. The front face alone is what counts for the game. */
const DEPTH = 7;
const CELL = 24;
const CORNICE = 5;

export interface FloorShape {
  x: number;
  y: number;
  width: number;
  height: number;
  colorIndex: number;
  moving: boolean;
  theme: ColorTheme;
  /** Seconds, used to switch the odd light on or off. */
  time: number;
}

export function blockColor(colorIndex: number): string {
  return PALETTE[colorIndex % PALETTE.length].light;
}

export function drawFloor(ctx: CanvasRenderingContext2D, shape: FloorShape): void {
  const { x, y, width, height, colorIndex, moving } = shape;
  if (width <= 0) return;
  const colors = PALETTE[colorIndex % PALETTE.length];
  const right = x + width;

  ctx.save();
  if (moving) {
    ctx.shadowColor = colors.light;
    ctx.shadowBlur = 16;
  }

  // Side and roof, which give the floor its volume.
  ctx.fillStyle = colors.dark;
  ctx.beginPath();
  ctx.moveTo(right, y);
  ctx.lineTo(right + DEPTH, y - DEPTH);
  ctx.lineTo(right + DEPTH, y + height - DEPTH);
  ctx.lineTo(right, y + height);
  ctx.fill();
  ctx.fillStyle = colors.light;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + DEPTH, y - DEPTH);
  ctx.lineTo(right + DEPTH, y - DEPTH);
  ctx.lineTo(right, y);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fill();

  const front = ctx.createLinearGradient(0, y, 0, y + height);
  front.addColorStop(0, colors.light);
  front.addColorStop(0.3, colors.base);
  front.addColorStop(1, colors.dark);
  ctx.fillStyle = front;
  ctx.fillRect(x, y, width, height);

  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  drawFacade(ctx, shape, colors);

  // Ledge along the top and shade under the floor above.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.fillRect(x, y, width, CORNICE - 1);
  ctx.fillStyle = 'rgba(8, 10, 34, 0.24)';
  ctx.fillRect(x, y + CORNICE - 1, width, 2);
  ctx.fillRect(x, y + height - 3, width, 3);
  ctx.restore();
}

function drawFacade(ctx: CanvasRenderingContext2D, shape: FloorShape, colors: BlockColors): void {
  const { x, y, width, height, colorIndex } = shape;
  const columns = Math.floor((width - 8) / CELL);
  if (columns < 1) return;
  const left = x + (width - columns * CELL) / 2;
  const top = y + CORNICE + 4;
  const bottom = y + height - 5;
  const style = colorIndex % 4;

  if (style === 1) {
    drawGlassBand(ctx, shape, left, top, columns, bottom - top);
    return;
  }

  for (let column = 0; column < columns; column += 1) {
    const cell = left + column * CELL;
    const windowWidth = style === 3 ? 12 : 14;
    const windowX = cell + (CELL - windowWidth) / 2;
    const windowHeight = style === 0 ? bottom - top : bottom - top - 4;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    windowPath(ctx, windowX - 1.5, top - 1.5, windowWidth + 3, windowHeight + 3, style === 3);
    ctx.fill();
    ctx.fillStyle = glass(ctx, shape, column, top, windowHeight);
    windowPath(ctx, windowX, top, windowWidth, windowHeight, style === 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(20, 24, 58, 0.4)';
    ctx.fillRect(windowX + windowWidth / 2 - 0.6, top, 1.2, windowHeight);

    if (style === 0 && column % 2 === 0) drawBalcony(ctx, cell + 2, bottom - 10, CELL - 4, 12, colors);
    if (style === 2) drawPlanter(ctx, cell + 3, bottom - 3, CELL - 6);
  }
}

function windowPath(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, arched: boolean): void {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, arched ? [width / 2, width / 2, 1, 1] : 1.5);
}

/** Warm light at night, a reflection of the sky by day. */
function glass(ctx: CanvasRenderingContext2D, shape: FloorShape, column: number, y: number, height: number): CanvasGradient {
  const gradient = ctx.createLinearGradient(0, y, 0, y + height);
  const seed = shape.colorIndex * 7 + column * 5;
  if (shape.theme === 'day') {
    gradient.addColorStop(0, seed % 3 === 0 ? '#e8f8ff' : '#c4e8fa');
    gradient.addColorStop(1, '#5c9fc6');
    return gradient;
  }
  const switched = Math.floor(shape.time / 5 + seed * 0.37) % 6 === 0;
  if ((seed % 4 === 0) !== switched) {
    gradient.addColorStop(0, '#2c3565');
    gradient.addColorStop(1, '#171c42');
  } else {
    gradient.addColorStop(0, '#fff3c4');
    gradient.addColorStop(1, seed % 5 === 0 ? '#ff9d5c' : '#ffc766');
  }
  return gradient;
}

function drawGlassBand(
  ctx: CanvasRenderingContext2D, shape: FloorShape, left: number, top: number, columns: number, height: number
): void {
  const width = columns * CELL;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.fillRect(left - 1.5, top - 1.5, width + 3, height + 3);
  for (let column = 0; column < columns; column += 1) {
    ctx.fillStyle = glass(ctx, shape, column, top, height);
    ctx.fillRect(left + column * CELL + (column === 0 ? 0 : 0.8), top, CELL - (column === 0 ? 0.8 : 1.6), height);
  }
  ctx.fillStyle = 'rgba(20, 24, 58, 0.28)';
  ctx.fillRect(left, top + height * 0.6, width, 1.4);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  for (let shine = left + 10; shine < left + width - 14; shine += CELL * 3) {
    ctx.beginPath();
    ctx.moveTo(shine + 9, top);
    ctx.lineTo(shine + 16, top);
    ctx.lineTo(shine + 7, top + height);
    ctx.lineTo(shine, top + height);
    ctx.fill();
  }
}

function drawBalcony(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, colors: BlockColors): void {
  ctx.fillStyle = colors.dark;
  ctx.fillRect(x, y + height - 3, width, 3);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillRect(x, y, width, 1.5);
  for (let rail = x; rail <= x + width - 1; rail += 4) ctx.fillRect(rail, y, 1, height - 3);
}

function drawPlanter(ctx: CanvasRenderingContext2D, x: number, y: number, width: number): void {
  ctx.fillStyle = '#2f8f57';
  ctx.beginPath();
  for (let leaf = 3; leaf < width; leaf += 4) {
    ctx.moveTo(x + leaf + 3, y - 1);
    ctx.arc(x + leaf, y - 1, 3, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.fillStyle = '#7ddc8f';
  for (let leaf = 4; leaf < width; leaf += 8) ctx.fillRect(x + leaf - 1, y - 3, 2, 2);
  ctx.fillStyle = '#7a4a34';
  ctx.fillRect(x, y + 1, width, 4);
}
