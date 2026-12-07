import { PALETTE, WORLD_CONFIG } from './config.js';

/**
 * Pooled particle system for ship funnel smoke, bow spray, and stern propeller wake.
 */
export class ShipParticleSystem {
  constructor(poolSize = 260) {
    this.pool = Array.from({ length: poolSize }, () => ({
      active: false,
      layer: 'back', // 'back' | 'front'
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      endSize: 12,
      age: 0,
      lifetime: 1,
      alpha: 0.5,
      color: '#ffffff',
    }));
    this.cursor = 0;
  }

  clear() {
    for (const p of this.pool) p.active = false;
  }

  spawn(opts) {
    const len = this.pool.length;
    for (let i = 0; i < len; i++) {
      const idx = (this.cursor + i) % len;
      const p = this.pool[idx];
      if (!p.active) {
        this._initSlot(p, opts);
        this.cursor = (idx + 1) % len;
        return;
      }
    }
    this._initSlot(this.pool[this.cursor], opts);
    this.cursor = (this.cursor + 1) % len;
  }

  _initSlot(p, opts) {
    p.active = true;
    p.layer = opts.layer ?? 'back';
    p.x = opts.x;
    p.y = opts.y;
    p.vx = opts.vx ?? 0;
    p.vy = opts.vy ?? 0;
    p.size = opts.size ?? 4;
    p.endSize = opts.endSize ?? 14;
    p.age = 0;
    p.lifetime = opts.lifetime ?? 1.2;
    p.alpha = opts.alpha ?? 0.5;
    p.color = opts.color ?? '#ffffff';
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
      if (p.layer === 'front') {
        p.vy += 95 * dt; // Gravity on water spray droplets
      } else {
        p.vx *= Math.pow(0.55, dt);
      }
    }
  }

  renderBehindShip(renderer, camera) {
    this._renderLayer(renderer, camera, 'back');
  }

  renderInFrontOfShip(renderer, camera) {
    this._renderLayer(renderer, camera, 'front');
  }

  _renderLayer(renderer, camera, targetLayer) {
    const { ctx } = renderer;
    for (const p of this.pool) {
      if (!p.active || p.layer !== targetLayer) continue;
      const sx = camera.worldToScreenX(p.x, 1.0);
      if (sx < -40 || sx > renderer.width + 40) continue;

      const t = p.age / p.lifetime;
      const r = p.size + (p.endSize - p.size) * t;
      const alpha = p.alpha * (1 - t);
      if (alpha <= 0.01) continue;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, p.y, Math.max(0.8, r), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      renderer.countDraw();
    }
  }
}

/**
 * Illustrated Hero Cargo Vessel MV G0269 with wave buoyancy, container stack, and animated machinery.
 */
export class CargoShipEntity {
  constructor(startX = 620) {
    this.x = startX;
    this.y = 400;
    this.vx = 68;
    this.maxSpeed = 165;
    this.accel = 135;
    this.drag = 1.4;
    this.pitch = 0;
    this.smokeTimer = 0;
    this.wakeTimer = 0;

    this.deckContainers = this._buildDeckManifest();
  }

  _buildDeckManifest() {
    // 5 columns x up to 3 tiers of colorful containers on the main deck
    const manifest = [];
    for (let col = 0; col < 5; col++) {
      const tiers = col === 2 ? 3 : col % 2 === 0 ? 3 : 2;
      for (let tier = 0; tier < tiers; tier++) {
        manifest.push({
          col,
          tier,
          color: PALETTE.containerColors[(col * 2 + tier) % PALETTE.containerColors.length],
        });
      }
    }
    return manifest;
  }

  update(dt, throttle, environment, particles) {
    // Smooth horizontal propulsion with water resistance
    const targetAccel = throttle * this.accel;
    this.vx += (targetAccel - this.vx * this.drag * 0.65) * dt;
    if (Math.abs(this.vx) > this.maxSpeed) {
      this.vx = Math.sign(this.vx) * this.maxSpeed;
    }

    this.x += this.vx * dt;
    this.x = Math.max(220, Math.min(WORLD_CONFIG.width - 240, this.x));

    // Match wave buoyancy & pitch smoothly
    const targetPitch = environment.getWaveSlope(this.x) * 0.65 - (this.vx / this.maxSpeed) * 0.018;
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 6);

    const horizonY = window.innerHeight * WORLD_CONFIG.horizonRatio;
    this.y = horizonY + 42 + environment.getWaveHeight(this.x) * 0.85;

    // Emit funnel smoke & stern/bow spray
    this.smokeTimer += dt;
    if (this.smokeTimer >= 0.14) {
      this.smokeTimer = 0;
      particles.spawn({
        layer: 'back',
        x: this.x - 102,
        y: this.y - 84,
        vx: -26 - Math.abs(this.vx) * 0.25 + (Math.random() - 0.5) * 10,
        vy: -20 - Math.random() * 14,
        size: 5,
        endSize: 20,
        lifetime: 1.9,
        alpha: 0.36,
        color: '#e2e8f0',
      });
    }

    if (Math.abs(this.vx) > 22) {
      this.wakeTimer += dt;
      if (this.wakeTimer >= 0.06) {
        this.wakeTimer = 0;
        const bowX = this.x + (this.vx >= 0 ? 142 : -142);
        particles.spawn({
          layer: 'front',
          x: bowX,
          y: this.y + 8,
          vx: -this.vx * 0.2 + (Math.random() - 0.5) * 24,
          vy: -32 - Math.random() * 28,
          size: 3.5,
          endSize: 1.5,
          lifetime: 0.65,
          alpha: 0.72,
          color: '#e0f2fe',
        });

        particles.spawn({
          layer: 'back',
          x: this.x - 138,
          y: this.y + 12,
          vx: -38 + (Math.random() - 0.5) * 14,
          vy: (Math.random() - 0.5) * 6,
          size: 6,
          endSize: 18,
          lifetime: 0.9,
          alpha: 0.48,
          color: '#bae6fd',
        });
      }
    }
  }

  render(renderer, camera, time) {
    const { ctx } = renderer;
    const sx = camera.worldToScreenX(this.x, 1.0);
    const sy = this.y + camera.swayY;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(this.pitch);

    // 1. Stacked shipping containers on main deck
    const deckY = -12;
    for (const box of this.deckContainers) {
      const bx = -56 + box.col * 34;
      const by = deckY - (box.tier + 1) * 14;
      ctx.fillStyle = box.color;
      ctx.fillRect(bx, by, 32, 13);

      // Sunlit top highlight & vertical container ribs
      ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
      ctx.fillRect(bx, by, 32, 2.5);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      for (let r = 5; r < 30; r += 6) {
        ctx.fillRect(bx + r, by + 3, 1.5, 8);
      }
    }

    // 2. Aft White Bridge Superstructure & Funnel
    // Funnel
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-108, -76, 16, 28);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-109, -82, 18, 7);

    // Main accommodation tower
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-124, -56, 46, 44);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-128, -48, 54, 11);

    // Bridge windows glowing in golden sunlight
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(-122, -46, 42, 6);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-118, -31, 8, 5);
    ctx.fillRect(-104, -31, 8, 5);
    ctx.fillRect(-90, -31, 8, 5);

    // Animated rotating radar dish on bridge roof
    const radarWidth = Math.max(2, Math.abs(Math.cos(time * 3.8)) * 18);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-101, -56);
    ctx.lineTo(-101, -72);
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-101 - radarWidth * 0.5, -75, radarWidth, 3.5);

    // Foremast with blinking navigation strobe
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(118, -16);
    ctx.lineTo(118, -48);
    ctx.stroke();

    const beacon = 0.4 + 0.6 * Math.sin(time * 4.8);
    ctx.fillStyle = `rgba(253, 224, 71, ${beacon})`;
    ctx.beginPath();
    ctx.arc(118, -50, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // 3. Main Cargo Ship Hull (steel upper hull + red anti-fouling lower hull + bulbous bow)
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(-136, -14);
    ctx.lineTo(128, -16);
    ctx.lineTo(156, -22); // Flared bow
    ctx.lineTo(142, 8);
    ctx.lineTo(-132, 8);
    ctx.closePath();
    ctx.fill();

    // Warm sunlit gunwale trim
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-136, -14);
    ctx.lineTo(128, -16);
    ctx.lineTo(156, -22);
    ctx.stroke();

    // Anti-fouling crimson waterline + bulbous bow
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.moveTo(-132, 5);
    ctx.lineTo(144, 5);
    ctx.quadraticCurveTo(158, 12, 146, 20);
    ctx.lineTo(-128, 20);
    ctx.closePath();
    ctx.fill();

    // Crisp white waterline stripe & MV G0269 hull lettering
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-130, 3.5, 272, 2);

    ctx.font = '700 10px "Cascadia Code", Consolas, monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('G0269', 76, -3);

    ctx.restore();
    renderer.countDraw(8);
  }
}
