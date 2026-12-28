interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  maxLife: number;
  size: number;
  spin: number;
  color: string;
  shape: 'dot' | 'chip';
}

interface Ring {
  x: number;
  y: number;
  width: number;
  height: number;
  age: number;
  strength: number;
  color: string;
}

interface Popup {
  x: number;
  y: number;
  age: number;
  text: string;
  color: string;
}

const RING_LIFE = 0.55;
const POPUP_LIFE = 0.9;
const MAX_PARTICLES = 160;
const CONFETTI = ['#ffd45e', '#ff5f76', '#27e2a4', '#4d9dff', '#c95dff'];

const spread = (amount: number) => (Math.random() - 0.5) * amount;

/** Short-lived visual feedback. Coordinates are in the tower's space, so effects follow the camera. */
export class Effects {
  private particles: Particle[] = [];
  private rings: Ring[] = [];
  private popups: Popup[] = [];
  private shake = 0;

  constructor(private reducedMotion: boolean) {}

  clear(): void {
    this.particles = [];
    this.rings = [];
    this.popups = [];
    this.shake = 0;
  }

  addShake(amount: number): void {
    if (!this.reducedMotion) this.shake = Math.min(14, Math.max(this.shake, amount));
  }

  shakeOffset(): [number, number] {
    return this.shake < 0.2 ? [0, 0] : [spread(this.shake), spread(this.shake)];
  }

  /** Dust pushed out from both ends of a landing block. */
  dust(x: number, y: number, width: number): void {
    this.emit(12, () => {
      const side = Math.random() < 0.5 ? -1 : 1;
      return {
        x: side < 0 ? x : x + width, y: y - Math.random() * 4,
        vx: side * (20 + Math.random() * 70), vy: -8 - Math.random() * 28,
        gravity: 40, life: 0.35 + Math.random() * 0.3, size: 1.5 + Math.random() * 2.5,
        color: 'rgba(225, 230, 255, 0.55)', shape: 'dot'
      };
    });
  }

  /** Rubble breaking off where a block was cut. */
  debris(x: number, y: number, height: number, direction: number, color: string): void {
    this.emit(16, () => ({
      x, y: y + Math.random() * height,
      vx: direction * Math.random() * 130 + spread(50), vy: -40 - Math.random() * 120,
      gravity: 720, life: 0.5 + Math.random() * 0.5, size: 2 + Math.random() * 4, color, shape: 'chip'
    }));
  }

  perfect(x: number, y: number, width: number, height: number, streak: number, color: string): void {
    const strength = Math.min(1, 0.45 + streak * 0.08);
    this.rings.push({ x, y, width, height, age: 0, strength, color });
    this.emit(16 + Math.min(16, streak * 2), () => ({
      x: x + Math.random() * width, y,
      vx: spread(200), vy: -50 - Math.random() * 150,
      gravity: 300, life: 0.5 + Math.random() * 0.4, size: 1.6 + Math.random() * 2, color, shape: 'dot'
    }));
  }

  confetti(x: number, y: number): void {
    this.emit(46, (index) => ({
      x: x + spread(60), y,
      vx: spread(380), vy: -160 - Math.random() * 260,
      gravity: 420, life: 1 + Math.random() * 0.8, size: 3 + Math.random() * 4,
      color: CONFETTI[index % CONFETTI.length], shape: 'chip'
    }));
  }

  popup(x: number, y: number, text: string, color: string): void {
    this.popups.push({ x, y, age: 0, text, color });
  }

  update(dt: number): void {
    this.shake *= Math.exp(-9 * dt);
    for (const particle of this.particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += particle.gravity * dt;
    }
    for (const ring of this.rings) ring.age += dt;
    for (const popup of this.popups) popup.age += dt;
    this.particles = this.particles.filter((particle) => particle.life > 0).slice(-MAX_PARTICLES);
    this.rings = this.rings.filter((ring) => ring.age < RING_LIFE);
    this.popups = this.popups.filter((popup) => popup.age < POPUP_LIFE);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const ring of this.rings) {
      const progress = ring.age / RING_LIFE;
      const grow = this.reducedMotion ? 3 : (1 - (1 - progress) ** 3) * 46 * ring.strength + 2;
      ctx.globalAlpha = (1 - progress) * ring.strength;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 1 + 4 * (1 - progress);
      ctx.beginPath();
      ctx.roundRect(ring.x - grow, ring.y - grow * 0.5, ring.width + grow * 2, ring.height + grow, 6 + grow * 0.4);
      ctx.stroke();
    }

    for (const particle of this.particles) {
      ctx.globalAlpha = Math.min(1, (particle.life / particle.maxLife) * 1.6);
      ctx.fillStyle = particle.color;
      if (particle.shape === 'dot') {
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(particle.x, particle.y);
        ctx.rotate(particle.spin * particle.life);
        ctx.fillRect(-particle.size / 2, -particle.size / 3, particle.size, particle.size * 0.66);
        ctx.restore();
      }
    }

    ctx.textAlign = 'center';
    ctx.font = '800 19px Inter, ui-sans-serif, -apple-system, "Segoe UI", sans-serif';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(6, 9, 26, 0.6)';
    for (const popup of this.popups) {
      const progress = popup.age / POPUP_LIFE;
      const y = popup.y - (this.reducedMotion ? 0 : 34 * (1 - (1 - progress) ** 2));
      ctx.globalAlpha = Math.min(1, (1 - progress) * 2);
      ctx.strokeText(popup.text, popup.x, y);
      ctx.fillStyle = popup.color;
      ctx.fillText(popup.text, popup.x, y);
    }
    ctx.restore();
  }

  private emit(count: number, create: (index: number) => Omit<Particle, 'maxLife' | 'spin'>): void {
    const total = this.reducedMotion ? Math.min(4, count) : count;
    for (let index = 0; index < total; index += 1) {
      const particle = create(index);
      this.particles.push({ ...particle, maxLife: particle.life, spin: spread(20) });
    }
  }
}
