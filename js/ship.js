import { PALETTE, WORLD_CONFIG } from './config.js';

/**
 * Pooled particle system for ship funnel smoke, bow splash droplets, stern wake foam, and ripple rings.
 */
export class ShipParticleSystem {
  constructor(poolSize = 360) {
    this.pool = Array.from({ length: poolSize }, () => ({
      active: false,
      layer: 'back', // 'back' | 'front'
      kind: 'circle', // 'circle' | 'ring'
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
    p.kind = opts.kind ?? 'circle';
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
      if (p.layer === 'front' && p.kind === 'circle') {
        p.vy += 110 * dt; // Gravity on bow splash droplets
      } else {
        p.vx *= Math.pow(0.45, dt);
        p.vy *= Math.pow(0.55, dt);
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
      if (sx < -60 || sx > renderer.width + 60) continue;

      const t = p.age / p.lifetime;
      const r = p.size + (p.endSize - p.size) * t;
      const alpha = p.alpha * (1 - t);
      if (alpha <= 0.01) continue;

      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(sx, p.y, Math.max(2, r), Math.max(1, r * 0.26), 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(sx, p.y, Math.max(0.8, r), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      renderer.countDraw();
    }
  }
}

/**
 * Illustrated Hero Cargo Vessel MV G0269 with realistic acceleration, deceleration,
 * smooth turning animations, wave bobbing, lane depth steering, and wake effects.
 */
export class CargoShipEntity {
  constructor(startX = 620) {
    this.x = startX;
    this.y = 400;
    this.vx = 55;
    this.vy = 0;

    // 2.5D sea channel depth (-1 = deeper channel, +1 = foreground)
    this.laneOffset = 0;
    this.scale = 1.0;

    // Propulsion & hydrodynamic damping
    this.maxSpeed = 210;
    this.accel = 175;
    this.waterDrag = 1.05;
    this.brakeDrag = 4.2;
    this.throttle = 0;

    // Smooth turning & attitude animation
    this.targetFacing = 1; // +1 eastbound, -1 westbound
    this.visualFacing = 1; // Smoothly eases between -1 and +1
    this.isTurning = false;
    this.pitch = 0;
    this.turnHeel = 0;
    this.listAngle = 0;
    this.draftY = 0;
    this.impactDip = 0;
    this.impactVel = 0;

    this.hullHealth = 100;
    this.engineHealth = 100;
    this.steeringHealth = 100;
    this.cargoIntegrity = 100;
    this.damageCooldown = 0;
    this.damageFlashTimer = 0;
    this.recoilTilt = 0;

    this.smokeTimer = 0;
    this.wakeTimer = 0;
    this.turnSplashTimer = 0;
    this.propellerAngle = 0;
  }

  triggerDamageFlash(pushDir = -1) {
    this.damageCooldown = 0.85;
    this.damageFlashTimer = 0.45;
    this.recoilTilt = -pushDir * 0.085;
    this.impactVel += 38;
  }

  applySubsystemDamage(amount, kind = 'hull') {
    this.hullHealth = Math.max(0, this.hullHealth - amount);
    if (kind === 'engine') {
      this.engineHealth = Math.max(0, this.engineHealth - amount * 1.35);
    } else if (kind === 'steering') {
      this.steeringHealth = Math.max(0, this.steeringHealth - amount * 1.35);
    } else if (kind === 'cargo') {
      this.cargoIntegrity = Math.max(0, this.cargoIntegrity - amount * 1.25);
    } else {
      this.engineHealth = Math.max(0, this.engineHealth - amount * 0.45);
      this.steeringHealth = Math.max(0, this.steeringHealth - amount * 0.4);
    }
  }

  repairAll(amount = 25) {
    this.hullHealth = Math.min(100, this.hullHealth + amount);
    this.engineHealth = Math.min(100, this.engineHealth + amount);
    this.steeringHealth = Math.min(100, this.steeringHealth + amount);
    this.cargoIntegrity = Math.min(100, this.cargoIntegrity + amount);
  }

  getTotalTilt() {
    return this.pitch + this.turnHeel + this.listAngle + this.recoilTilt;
  }

  addCargoImpact(weight = 24) {
    // Heavier containers depress the hull into the water briefly with spring rebound
    this.impactVel += Math.min(72, 22 + weight * 1.15);
  }

  /**
   * @param {number} dt
   * @param {{ steerX: number, steerY: number, brake: boolean }} controls
   * @param {object} environment
   * @param {ShipParticleSystem} particles
   * @param {number} cargoWeight
   */
  update(dt, controls, environment, particles, cargoWeight = 0, listAngle = 0) {
    this.listAngle = listAngle;
    this.damageCooldown = Math.max(0, this.damageCooldown - dt);
    this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt);
    this.recoilTilt *= Math.pow(0.03, dt);
    const { steerX, steerY, brake } = controls;

    // 1. Update heading target & smooth turning interpolation (A/Left = turn left, D/Right = turn right)
    if (steerX !== 0 && !brake) {
      this.targetFacing = steerX > 0 ? 1 : -1;
    }

    const facingDiff = this.targetFacing - this.visualFacing;
    this.isTurning = Math.abs(facingDiff) > 0.06;
    if (Math.abs(facingDiff) > 0.002) {
      // Ship turning limitations: heavier cargo & very low/high speeds limit rudder turn rate
      const speedRatioTurn = Math.min(1, Math.abs(this.vx) / 110);
      const weightPenalty = Math.max(0.58, 1 - cargoWeight * 0.0022);
      const turnRate = (1.55 + speedRatioTurn * 1.95) * weightPenalty;
      const step = Math.sign(facingDiff) * Math.min(Math.abs(facingDiff), turnRate * dt);
      this.visualFacing += step;
    } else {
      this.visualFacing = this.targetFacing;
    }

    // Smooth throttle ramp: W/Up accelerates along facing, S/Down slows/reverses, A/D also gently assists
    const accelInput = steerY !== 0 ? -steerY : steerX * 0.72;
    const targetThrottle = brake ? 0 : accelInput;
    const throttleRate = targetThrottle === 0 ? 2.6 : 3.4;
    this.throttle += (targetThrottle - this.throttle) * Math.min(1, throttleRate * dt);
    if (Math.abs(this.throttle) < 0.01 && targetThrottle === 0) {
      this.throttle = 0;
    }

    // Spin animated stern propeller proportional to engine throttle
    this.propellerAngle += (2.5 + Math.abs(this.throttle) * 20) * dt;

    // 2. Horizontal acceleration & hydrodynamic drag / braking
    const dragFactor = brake ? this.brakeDrag : this.waterDrag;
    const turnSlowdown = this.isTurning ? 0.55 : 1.0;
    const thrustDir = steerY !== 0 ? this.targetFacing : 1;
    const thrust = this.throttle * thrustDir * this.accel * turnSlowdown;
    // Combine linear & quadratic hydrodynamic drag for realistic coasting
    const dragForce = -this.vx * dragFactor - this.vx * Math.abs(this.vx) * 0.0025;
    this.vx += (thrust + dragForce) * dt;

    if (Math.abs(this.vx) < 0.6 && steerX === 0) {
      this.vx = 0;
    }
    if (Math.abs(this.vx) > this.maxSpeed) {
      this.vx = Math.sign(this.vx) * this.maxSpeed;
    }

    this.x += this.vx * dt;
    this.x = Math.max(210, Math.min(WORLD_CONFIG.width - 220, this.x));

    // 3. Smooth vertical sea-lane steering (W/S or Up/Down)
    const targetVy = steerY * 0.95;
    this.vy += (targetVy - this.vy) * Math.min(1, 5.2 * dt);
    this.laneOffset = Math.max(-1, Math.min(1, this.laneOffset + this.vy * dt));
    this.scale = 0.92 + (this.laneOffset + 1) * 0.08; // 0.92 (farther) -> 1.08 (nearer)

    // 4. Wave bobbing, pitch, and turning heel animation
    const waveHeight = environment.getWaveHeight(this.x);
    const waveSlope = environment.getWaveSlope(this.x);
    const speedRatio = Math.min(1, Math.abs(this.vx) / this.maxSpeed);

    const stormAmp = 1 + (environment.stormIntensity || 0) * 0.45;
    const bowLift = -(this.vx / this.maxSpeed) * 0.024;
    const turnBob = this.isTurning ? Math.sin(environment.time * 7) * 0.018 : 0;
    const targetPitch = waveSlope * 0.72 * stormAmp + bowLift + steerY * 0.02 + turnBob;
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 6.5);

    if (particles && Math.abs(waveSlope) > 0.14 && (environment.stormIntensity || 0) > 0.2 && Math.random() < 0.28) {
      particles.emitWaterSplash(this.x + (Math.random() - 0.5) * 90, window.innerHeight * 0.55 + 32, 4);
    }

    const targetHeel = this.isTurning ? Math.sin((1 - Math.abs(this.visualFacing)) * Math.PI) * 0.06 : 0;
    this.turnHeel += (targetHeel - this.turnHeel) * Math.min(1, dt * 7);

    const targetDraft = Math.min(7, cargoWeight * 0.032);
    this.draftY += (targetDraft - this.draftY) * Math.min(1, dt * 3);

    // Damped spring impact dip from container placement
    const springForce = -this.impactDip * 36 - this.impactVel * 5.2;
    this.impactVel += springForce * dt;
    this.impactDip += this.impactVel * dt;

    const horizonY = window.innerHeight * WORLD_CONFIG.horizonRatio;
    const lanePixelOffset = this.laneOffset * 26;
    this.y = horizonY + 42 + lanePixelOffset + waveHeight * 0.9 + this.draftY + this.impactDip;

    // 5. Funnel smoke, propeller wake, bow spray, and turning ripples
    this._emitParticles(dt, speedRatio, brake, environment.time, particles);
  }

  _emitParticles(dt, speedRatio, brake, time, particles) {
    const dir = this.visualFacing >= 0 ? 1 : -1;
    const widthScale = Math.max(0.32, Math.abs(this.visualFacing)) * this.scale;

    // Funnel exhaust smoke
    this.smokeTimer += dt;
    const smokeInterval = 0.16 - speedRatio * 0.07;
    if (this.smokeTimer >= smokeInterval) {
      this.smokeTimer = 0;
      particles.spawn({
        layer: 'back',
        kind: 'circle',
        x: this.x - dir * 102 * widthScale,
        y: this.y - 84 * this.scale,
        vx: -this.vx * 0.25 - dir * 18 + (Math.random() - 0.5) * 10,
        vy: -20 - Math.random() * 14,
        size: 4.5 * this.scale,
        endSize: (16 + speedRatio * 10) * this.scale,
        lifetime: 1.7,
        alpha: 0.34,
        color: '#e2e8f0',
      });
    }

    // Bow splash & stern wake foam
    if (speedRatio > 0.08 || brake) {
      this.wakeTimer += dt;
      const wakeInterval = Math.max(0.032, 0.095 - speedRatio * 0.06);
      if (this.wakeTimer >= wakeInterval) {
        this.wakeTimer = 0;
        const bowX = this.x + dir * 144 * widthScale;
        const sternX = this.x - dir * 136 * widthScale;

        // Bow splash droplets arcing off stem
        if (speedRatio > 0.18 && !brake) {
          particles.spawn({
            layer: 'front',
            kind: 'circle',
            x: bowX,
            y: this.y + 8 * this.scale,
            vx: -this.vx * 0.18 + (Math.random() - 0.5) * 28,
            vy: (-26 - speedRatio * 34) * (0.7 + Math.random() * 0.5),
            size: (2.6 + speedRatio * 2.2) * this.scale,
            endSize: 1.2,
            lifetime: 0.55 + speedRatio * 0.25,
            alpha: 0.78,
            color: '#f0f9ff',
          });
        }

        // Churning stern propeller wake
        particles.spawn({
          layer: 'back',
          kind: 'circle',
          x: sternX,
          y: this.y + (12 + Math.sin(time * 8) * 2) * this.scale,
          vx: -dir * (30 + speedRatio * 48) + (Math.random() - 0.5) * 14,
          vy: (Math.random() - 0.5) * 8,
          size: (5 + speedRatio * 5) * this.scale,
          endSize: (16 + speedRatio * 14) * this.scale,
          lifetime: 0.85 + speedRatio * 0.4,
          alpha: brake ? 0.65 : 0.48,
          color: '#bae6fd',
        });
      }
    }

    // Turning arc foam & expanding water ripples
    if (this.isTurning || brake) {
      this.turnSplashTimer += dt;
      if (this.turnSplashTimer >= 0.12) {
        this.turnSplashTimer = 0;
        particles.spawn({
          layer: 'back',
          kind: 'ring',
          x: this.x + (Math.random() - 0.5) * 60,
          y: this.y + 16 * this.scale,
          vx: 0,
          vy: 0,
          size: 18 * this.scale,
          endSize: 78 * this.scale,
          lifetime: 0.95,
          alpha: 0.5,
          color: '#e0f2fe',
        });
      }
    }
  }

  render(renderer, camera, time, cargoSystem = null) {
    const { ctx } = renderer;
    const sx = camera.worldToScreenX(this.x, 1.0);
    const sy = this.y + camera.swayY;
    const speedRatio = Math.min(1, Math.abs(this.vx) / this.maxSpeed);

    // Smooth horizontal foreshortening during turn animation (never collapses below 0.28)
    const dir = this.visualFacing >= 0 ? 1 : -1;
    const flipScaleX = dir * Math.max(0.28, Math.abs(this.visualFacing));

    ctx.save();
    ctx.translate(sx, sy);

    // Trailing wake ribbon behind stern in world-aligned waterline
    this._drawWaterlineWake(ctx, dir, speedRatio, time);

    ctx.scale(flipScaleX * this.scale, this.scale);
    ctx.rotate(this.getTotalTilt());

    // 1. Interactive Stacked Cargo Containers + Snap Ghost on Main Deck
    if (cargoSystem) {
      cargoSystem.renderOnShipDeck(ctx, dir);
    }

    // 2. Aft Bridge Superstructure & Funnel
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-108, -76, 16, 28);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-109, -82, 18, 7);

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-124, -56, 46, 44);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-128, -48, 54, 11);

    // Bridge windows
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(-122, -46, 42, 6);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-118, -31, 8, 5);
    ctx.fillRect(-104, -31, 8, 5);
    ctx.fillRect(-90, -31, 8, 5);

    // Animated rotating radar dish
    const radarWidth = Math.max(2, Math.abs(Math.cos(time * 3.8)) * 18);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-101, -56);
    ctx.lineTo(-101, -72);
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-101 - radarWidth * 0.5, -75, radarWidth, 3.5);

    // Foremast with blinking strobe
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

    // 3. Main Hull & Bulbous Bow
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(-136, -14);
    ctx.lineTo(128, -16);
    ctx.lineTo(156, -22);
    ctx.lineTo(142, 8);
    ctx.lineTo(-132, 8);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-136, -14);
    ctx.lineTo(128, -16);
    ctx.lineTo(156, -22);
    ctx.stroke();

    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.moveTo(-132, 5);
    ctx.lineTo(144, 5);
    ctx.quadraticCurveTo(158, 12, 146, 20);
    ctx.lineTo(-128, 20);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-130, 3.5, 272, 2);

    // Animated spinning bronze stern propeller & rudder
    ctx.save();
    ctx.translate(-134, 14);
    const bladeScale = Math.cos(this.propellerAngle);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-3, -6 * Math.abs(bladeScale) - 1, 5, 12 * Math.abs(bladeScale) + 2);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Animated dynamic bow wave crest curling against the stem
    if (speedRatio > 0.12) {
      const crestH = 6 + speedRatio * 10 + Math.sin(time * 9) * 2;
      ctx.fillStyle = `rgba(224, 242, 254, ${0.45 + speedRatio * 0.4})`;
      ctx.beginPath();
      ctx.moveTo(120, 12);
      ctx.quadraticCurveTo(146, 10 - crestH, 158, 14);
      ctx.lineTo(132, 18);
      ctx.closePath();
      ctx.fill();
    }

    // Keep G0269 hull lettering un-mirrored even when turned westbound
    ctx.save();
    ctx.translate(94, -3);
    if (dir < 0) ctx.scale(-1, 1);
    ctx.font = '700 10px "Cascadia Code", Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('G0269', 0, 0);
    ctx.restore();

    // Red hull damage impact flash overlay
    if (this.damageFlashTimer > 0) {
      const flashAlpha = (this.damageFlashTimer / 0.45) * 0.55;
      ctx.fillStyle = `rgba(244, 63, 94, ${flashAlpha})`;
      ctx.beginPath();
      ctx.moveTo(-136, -14);
      ctx.lineTo(156, -22);
      ctx.lineTo(146, 20);
      ctx.lineTo(-128, 20);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
    renderer.countDraw(9);
  }

  _drawWaterlineWake(ctx, dir, speedRatio, time) {
    const baseY = 12 * this.scale;
    const shipHalf = 118 * Math.max(0.35, Math.abs(this.visualFacing)) * this.scale;

    // Gentle hull-hugging waterline foam collar even while idling on waves
    ctx.save();
    ctx.strokeStyle = `rgba(224, 242, 254, ${0.22 + speedRatio * 0.35})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-shipHalf, baseY + Math.sin(time * 4) * 1.5);
    ctx.lineTo(shipHalf, baseY + Math.cos(time * 4.4) * 1.5);
    ctx.stroke();

    if (speedRatio < 0.05) {
      ctx.restore();
      return;
    }

    const length = (55 + speedRatio * 195) * this.scale;
    const startX = -dir * shipHalf;
    const endX = startX - dir * length;

    // Center propeller wash ribbon
    const grad = ctx.createLinearGradient(startX, baseY, endX, baseY);
    grad.addColorStop(0, `rgba(224, 242, 254, ${0.52 * speedRatio})`);
    grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 4 + speedRatio * 4.5;
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(startX, baseY);
    const segments = 7;
    for (let i = 1; i <= segments; i++) {
      const t = i / segments;
      const wx = startX + (endX - startX) * t;
      const wy = baseY + Math.sin(time * 8 - i * 1.1) * (2.5 + t * 3.2);
      ctx.lineTo(wx, wy);
    }
    ctx.stroke();

    // Diverging Kelvin V-wake arms trailing from bow and stern
    ctx.strokeStyle = `rgba(240, 249, 255, ${0.28 * speedRatio})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(dir * shipHalf * 0.9, baseY - 2);
    ctx.lineTo(endX * 0.9, baseY - 12 - speedRatio * 10);
    ctx.moveTo(dir * shipHalf * 0.9, baseY + 2);
    ctx.lineTo(endX * 0.9, baseY + 12 + speedRatio * 10);
    ctx.stroke();
    ctx.restore();
  }
}
