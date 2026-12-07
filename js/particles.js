/**
 * Pooled particle representation for wake foam, smoke, sparks, and water ripples.
 */
class Particle {
  constructor() {
    this.active = false;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.size = 4;
    this.endSize = 8;
    this.age = 0;
    this.lifetime = 1;
    this.color = '#ffffff';
    this.alpha = 1;
    this.kind = 'circle'; // 'circle' | 'ring' | 'spark'
  }

  reset(config) {
    this.active = true;
    this.x = config.x;
    this.y = config.y;
    this.vx = config.vx ?? 0;
    this.vy = config.vy ?? 0;
    this.size = config.size ?? 4;
    this.endSize = config.endSize ?? this.size * 1.8;
    this.age = 0;
    this.lifetime = config.lifetime ?? 0.8;
    this.color = config.color ?? '#e0f2fe';
    this.alpha = config.alpha ?? 0.7;
    this.kind = config.kind ?? 'circle';
  }
}

/**
 * Object-pooled particle emitter and renderer.
 */
export class ParticleSystem {
  constructor(poolSize = 420) {
    this.pool = Array.from({ length: poolSize }, () => new Particle());
    this.cursor = 0;
  }

  clear() {
    for (const p of this.pool) {
      p.active = false;
    }
  }

  spawn(config) {
    const len = this.pool.length;
    for (let i = 0; i < len; i++) {
      const idx = (this.cursor + i) % len;
      const p = this.pool[idx];
      if (!p.active) {
        p.reset(config);
        this.cursor = (idx + 1) % len;
        return p;
      }
    }
    // Overwrite oldest slot if pool is saturated
    const p = this.pool[this.cursor];
    p.reset(config);
    this.cursor = (this.cursor + 1) % len;
    return p;
  }

  emitWake(x, y, vx, vy, speedRatio) {
    const spread = 16 + speedRatio * 18;
    this.spawn({
      x: x + (Math.random() - 0.5) * 10,
      y: y + (Math.random() - 0.5) * 10,
      vx: vx + (Math.random() - 0.5) * spread,
      vy: vy + (Math.random() - 0.5) * spread,
      size: 4 + speedRatio * 5,
      endSize: 16 + speedRatio * 14,
      lifetime: 0.75 + Math.random() * 0.45,
      color: '#bae6fd',
      alpha: 0.34 + speedRatio * 0.22,
      kind: 'circle',
    });
  }

  emitExhaust(x, y, windX = 8, windY = -6) {
    this.spawn({
      x: x + (Math.random() - 0.5) * 4,
      y: y + (Math.random() - 0.5) * 4,
      vx: windX + (Math.random() - 0.5) * 10,
      vy: windY + (Math.random() - 0.5) * 10,
      size: 4,
      endSize: 18,
      lifetime: 1.0 + Math.random() * 0.5,
      color: '#94a3b8',
      alpha: 0.28,
      kind: 'circle',
    });
  }

  emitRipple(x, y, color = '#7dd3fc', endSize = 46) {
    this.spawn({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 10,
      endSize,
      lifetime: 0.9,
      color,
      alpha: 0.65,
      kind: 'ring',
    });
  }

  emitBurst(x, y, color = '#fbbf24', count = 16, speed = 130) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const mag = speed * (0.4 + Math.random() * 0.7);
      this.spawn({
        x,
        y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag,
        size: 3 + Math.random() * 3,
        endSize: 1,
        lifetime: 0.38 + Math.random() * 0.35,
        color,
        alpha: 0.95,
        kind: 'spark',
      });
    }
  }

  update(dt) {
    for (const p of this.pool) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.lifetime) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.25, dt);
      p.vy *= Math.pow(0.25, dt);
    }
  }

  render(ctx) {
    for (const p of this.pool) {
      if (!p.active) continue;
      const t = p.age / p.lifetime;
      const radius = p.size + (p.endSize - p.size) * t;
      const alpha = p.alpha * (1 - t);
      if (alpha <= 0.01) continue;

      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.5, radius), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
