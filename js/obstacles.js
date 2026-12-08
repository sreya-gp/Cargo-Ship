/**
 * Manages moving harbor loading platforms, floating barrels, buoys, rocks with debris,
 * 2.5D sea-lane collision detection, and floating impact damage popups.
 */
export class ObstacleAndPlatformSystem {
  constructor() {
    this.obstacles = [];
    this.popups = [];
    this.aiShips = [];
  }

  resetForLevel(levelId = 1) {
    this.obstacles = [];
    this.popups = [];
    this.aiShips = [
      { id: 'ai_tug_1', size: 'tug', x: 960, minX: 620, maxX: 2100, lane: -0.35, speed: 46, dir: 1, dockPause: 0, length: 76 },
      { id: 'ai_feeder_1', size: 'feeder', x: 2850, minX: 1950, maxX: 4150, lane: 0.38, speed: 58 * (levelId >= 2 ? 1.15 : 1), dir: -1, dockPause: 0, length: 118 },
      { id: 'ai_freighter_1', size: 'freighter', x: 4720, minX: 3800, maxX: 6150, lane: -0.25, speed: 42 * (levelId >= 2 ? 1.15 : 1), dir: 1, dockPause: 0, length: 152 },
    ];
    const speedMult = levelId === 3 ? 1.48 : levelId === 2 ? 1.24 : 1.0;

    // 1. Floating Barrels (bobbing & drifting across sea lanes)
    const barrelSpecs = [
      { x: 1120, lane: -0.65, drift: 12 },
      { x: 1740, lane: 0.55, drift: -14 },
      { x: 2680, lane: -0.25, drift: 10 },
      { x: 3420, lane: 0.7, drift: -15 },
      { x: 4380, lane: -0.55, drift: 13 },
      ...(levelId >= 2
        ? [
            { x: 4860, lane: 0.4, drift: -18 },
            { x: 5680, lane: -0.55, drift: 18 },
            { x: 6040, lane: 0.45, drift: -20 },
          ]
        : []),
    ];

    barrelSpecs.forEach((b, idx) => {
      this.obstacles.push({
        kind: 'barrel',
        label: 'FLOATING BARREL',
        x: b.x,
        baseX: b.x,
        laneOffset: b.lane,
        baseLane: b.lane,
        radiusX: 16,
        laneBand: 0.42,
        damage: 10,
        scorePenalty: 50,
        driftSpeed: b.drift * speedMult,
        patrolRange: 75,
        phase: idx * 1.1,
        color: idx % 2 === 0 ? '#ea580c' : '#dc2626',
      });
    });

    // 2. Harbor Navigation Buoys
    const buoySpecs = [
      { x: 1460, lane: 0.68, color: '#ef4444' },
      { x: 2420, lane: -0.72, color: '#10b981' },
      { x: 3120, lane: 0.62, color: '#ef4444' },
      { x: 4160, lane: -0.68, color: '#10b981' },
      { x: 4650, lane: 0.65, color: '#ef4444' },
      ...(levelId >= 2
        ? [
            { x: 5820, lane: -0.72, color: '#10b981' },
            { x: 6220, lane: 0.72, color: '#ef4444' },
          ]
        : []),
    ];

    buoySpecs.forEach((b, idx) => {
      this.obstacles.push({
        kind: 'buoy',
        label: 'CHANNEL BUOY',
        x: b.x,
        baseX: b.x,
        laneOffset: b.lane,
        baseLane: b.lane,
        radiusX: 14,
        laneBand: 0.4,
        damage: 12,
        scorePenalty: 75,
        color: b.color,
        phase: idx * 1.4,
      });
    });

    // 3. Coastal Rocks with Floating Debris (kept clear of Level 2 waypoint piers)
    const rockSpecs = [
      { x: 1620, lane: -0.58, radiusX: 34 },
      { x: 2560, lane: 0.62, radiusX: 38 },
      { x: 3480, lane: -0.55, radiusX: 36 },
      { x: 4460, lane: 0.58, radiusX: 40 },
      ...(levelId >= 2
        ? [
            { x: 4920, lane: -0.52, radiusX: 38 },
            { x: 5940, lane: -0.56, radiusX: 38 },
            { x: 6160, lane: 0.56, radiusX: 36 },
          ]
        : []),
    ];

    rockSpecs.forEach((r, idx) => {
      const debris = Array.from({ length: 5 }, (_, d) => ({
        offsetX: (d - 2) * 20 + (Math.random() - 0.5) * 10,
        offsetY: 6 + (d % 2) * 5,
        width: 10 + (d % 3) * 4,
        phase: idx * 2 + d * 1.3,
      }));
      this.obstacles.push({
        kind: 'rock',
        label: 'REEF ROCK & DEBRIS',
        x: r.x,
        baseX: r.x,
        laneOffset: r.lane,
        baseLane: r.lane,
        radiusX: r.radiusX,
        laneBand: 0.48,
        damage: 20,
        scorePenalty: 125,
        phase: idx * 1.7,
        debris,
      });
    });

    // 4. Moving Harbor Loading Platforms + Final Harbor Navigation Gauntlet
    const platformSpecs = [
      { x: 1320, lane: 0.0, axis: 'lane', range: 0.72, speed: 0.95, width: 100 },
      { x: 2940, lane: 0.0, axis: 'lane', range: 0.78, speed: 1.15, width: 102 },
      { x: 4280, lane: -0.1, axis: 'x', range: 175, speed: 78, width: 112 },
      { x: 4720, lane: 0.05, axis: 'lane', range: 0.82, speed: 1.48, width: 108 },
      ...(levelId >= 2
        ? [
            { x: 5660, lane: 0.0, axis: 'lane', range: 0.85, speed: 1.55, width: 110 },
            { x: 5980, lane: 0.15, axis: 'x', range: 185, speed: 98, width: 114 },
            { x: 6250, lane: -0.05, axis: 'lane', range: 0.86, speed: 1.82, width: 108 },
          ]
        : []),
    ];

    platformSpecs.forEach((p, idx) => {
      this.obstacles.push({
        kind: 'platform',
        label: 'MOVING LOADING PLATFORM',
        x: p.x,
        baseX: p.x,
        laneOffset: p.lane,
        baseLane: p.lane,
        axis: p.axis,
        range: p.range,
        speed: p.speed * speedMult,
        width: p.width,
        radiusX: p.width * 0.46,
        laneBand: 0.52,
        damage: 18,
        scorePenalty: 100,
        phase: idx * 1.5,
        vx: 0,
      });
    });
    // 5. Small Patrol & Fishing Boats with intelligent lane-avoidance & patrol patterns
    const boatSpecs = [
      { x: 1920, lane: -0.45, speed: 62, range: 260, color: '#0284c7' },
      { x: 3560, lane: 0.45, speed: -74, range: 300, color: '#059669' },
      ...(levelId >= 2 ? [{ x: 5120, lane: 0.0, speed: 88, range: 280, color: '#7c3aed' }] : []),
    ];

    boatSpecs.forEach((b, idx) => {
      this.obstacles.push({
        kind: 'boat',
        label: 'SMALL HARBOR BOAT',
        x: b.x,
        baseX: b.x,
        laneOffset: b.lane,
        baseLane: b.lane,
        speed: b.speed * speedMult,
        range: b.range,
        radiusX: 28,
        laneBand: 0.44,
        damage: 15,
        scorePenalty: 90,
        phase: idx * 1.6,
        color: b.color,
        vx: b.speed,
      });
    });
  }

  update(dt, time, ship = null) {
    for (const obs of this.obstacles) {
      if (obs.kind === 'barrel') {
        const prevX = obs.x;
        obs.x = obs.baseX + Math.sin(time * (Math.abs(obs.driftSpeed) / obs.patrolRange) + obs.phase) * obs.patrolRange;
        obs.vx = (obs.x - prevX) / Math.max(dt, 0.001);
      } else if (obs.kind === 'platform') {
        const prevX = obs.x;
        if (obs.axis === 'x') {
          const omega = obs.speed / Math.max(1, obs.range);
          obs.x = obs.baseX + Math.sin(time * omega + obs.phase) * obs.range;
        } else {
          obs.laneOffset = Math.max(-0.92, Math.min(0.92, Math.sin(time * obs.speed + obs.phase) * obs.range));
        }
        obs.vx = (obs.x - prevX) / Math.max(dt, 0.001);
      } else if (obs.kind === 'boat') {
        const prevX = obs.x;
        const omega = Math.abs(obs.speed) / Math.max(1, obs.range);
        obs.x = obs.baseX + Math.sin(time * omega + obs.phase) * obs.range;
        obs.vx = (obs.x - prevX) / Math.max(dt, 0.001);

        // Intelligent pattern: weave gently and steer slightly away when MV G0269 approaches
        let targetLane = obs.baseLane + Math.sin(time * 1.2 + obs.phase) * 0.25;
        if (ship && Math.abs(ship.x - obs.x) < 340) {
          targetLane += obs.laneOffset >= ship.laneOffset ? 0.28 : -0.28;
        }
        targetLane = Math.max(-0.88, Math.min(0.88, targetLane));
        obs.laneOffset += (targetLane - obs.laneOffset) * Math.min(1, 2.2 * dt);
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.age += dt;
      pop.y -= 36 * dt;
      if (pop.age >= pop.life) {
        this.popups.splice(i, 1);
      }
    }
  }

  /**
   * Checks 2.5D hull & sea-lane collisions against moving platforms and harbor obstacles.
   */
  checkShipCollisions(ship, environment, particles) {
    if (ship.damageCooldown > 0) return null;

    const shipHalfLen = 112 * Math.max(0.4, Math.abs(ship.visualFacing)) * ship.scale;
    const horizonY = window.innerHeight * 0.55;

    for (const obs of this.obstacles) {
      const dx = ship.x - obs.x;
      const minX = shipHalfLen + obs.radiusX;
      const laneDiff = Math.abs(ship.laneOffset - obs.laneOffset);

      if (Math.abs(dx) < minX && laneDiff < obs.laneBand) {
        const pushDir = dx >= 0 ? 1 : -1;
        const overlapX = minX - Math.abs(dx);

        // Separate ship smoothly from obstacle and apply rebound impulse
        ship.x += pushDir * Math.min(34, overlapX * 0.65);
        ship.vx = -ship.vx * 0.45 + pushDir * 64;
        ship.triggerDamageFlash(pushDir);

        const impactX = ship.x - pushDir * (shipHalfLen * 0.72);
        const waterY = horizonY + 46 + obs.laneOffset * 26 + environment.getWaveHeight(impactX);

        this._emitCollisionEffects(impactX, waterY, particles);
        this.popups.push({
          x: impactX,
          y: waterY - 28,
          text: `-${obs.damage} HP · -${obs.scorePenalty} PTS`,
          age: 0,
          life: 1.45,
        });

        return {
          damage: obs.damage,
          scorePenalty: obs.scorePenalty,
          label: obs.label,
          impactX,
          impactY: waterY,
        };
      }
    }
    return null;
  }

  _emitCollisionEffects(worldX, waterY, particles) {
    // Water splash plume
    for (let i = 0; i < 18; i++) {
      particles.spawn({
        layer: 'front',
        kind: 'circle',
        x: worldX + (Math.random() - 0.5) * 24,
        y: waterY,
        vx: (Math.random() - 0.5) * 180,
        vy: -90 - Math.random() * 130,
        size: 3.2 + Math.random() * 2.8,
        endSize: 1.2,
        lifetime: 0.65 + Math.random() * 0.35,
        alpha: 0.92,
        color: i % 3 === 0 ? '#fbbf24' : i % 2 === 0 ? '#f0f9ff' : '#bae6fd',
      });
    }

    // Impact sparks & expanding shockwave rings
    for (let i = 0; i < 10; i++) {
      particles.spawn({
        layer: 'front',
        kind: 'circle',
        x: worldX,
        y: waterY - 8,
        vx: (Math.random() - 0.5) * 210,
        vy: -55 - Math.random() * 90,
        size: 3.5,
        endSize: 0.8,
        lifetime: 0.45,
        alpha: 0.95,
        color: i % 2 === 0 ? '#fb7185' : '#fde047',
      });
    }

    for (let r = 0; r < 3; r++) {
      particles.spawn({
        layer: 'back',
        kind: 'ring',
        x: worldX,
        y: waterY + 4,
        size: 16 + r * 10,
        endSize: 90 + r * 26,
        lifetime: 0.8 + r * 0.2,
        alpha: 0.75 - r * 0.16,
        color: r === 0 ? '#fda4af' : '#e0f2fe',
      });
    }
  }

  renderBackObstacles(renderer, camera, environment, ship) {
    this._renderDepthFiltered(renderer, camera, environment, (obs) => obs.laneOffset <= ship.laneOffset);
  }

  renderFrontObstacles(renderer, camera, environment, ship) {
    this._renderDepthFiltered(renderer, camera, environment, (obs) => obs.laneOffset > ship.laneOffset);
    this._renderPopups(renderer, camera);
  }

  _renderDepthFiltered(renderer, camera, environment, predicate) {
    const horizonY = renderer.getHorizonY() + camera.swayY;
    const list = this.obstacles
      .filter((obs) => predicate(obs) && camera.isVisible(obs.x, 120, 1.0))
      .sort((a, b) => a.laneOffset - b.laneOffset);

    for (const obs of list) {
      const sx = camera.worldToScreenX(obs.x, 1.0);
      const scale = 0.92 + (obs.laneOffset + 1) * 0.08;
      const waveY = environment.getWaveHeight(obs.x);
      const slope = environment.getWaveSlope(obs.x);
      const sy = horizonY + 46 + obs.laneOffset * 26 + waveY;

      if (obs.kind === 'barrel') {
        this._drawBarrel(renderer.ctx, sx, sy, scale, slope, obs, environment.time);
      } else if (obs.kind === 'buoy') {
        this._drawBuoy(renderer.ctx, sx, sy, scale, slope, obs, environment.time);
      } else if (obs.kind === 'rock') {
        this._drawRockAndDebris(renderer.ctx, sx, sy, scale, obs, environment.time);
      } else if (obs.kind === 'platform') {
        this._drawMovingPlatform(renderer.ctx, sx, sy, scale, slope, obs, environment.time);
      } else if (obs.kind === 'boat') {
        this._drawSmallBoat(renderer.ctx, sx, sy, scale, slope, obs, environment.time);
      }
      renderer.countDraw(2);
    }
  }

  _drawSmallBoat(ctx, x, y, scale, slope, obs, time) {
    const dir = obs.vx >= 0 ? 1 : -1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir * scale, scale);
    ctx.rotate(slope * 0.6);

    // Hull & cabin
    ctx.fillStyle = obs.color;
    ctx.beginPath();
    ctx.moveTo(-26, 6);
    ctx.lineTo(24, 6);
    ctx.lineTo(30, -4);
    ctx.lineTo(-24, -4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-10, -14, 18, 10);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(0, -12, 6, 4);

    // Bow wake
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-26, 4);
    ctx.lineTo(-42 - Math.sin(time * 7) * 4, 7);
    ctx.stroke();

    ctx.restore();
  }

  _drawBarrel(ctx, x, y, scale, slope, obs, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(slope * 0.9 + Math.sin(time * 2.8 + obs.phase) * 0.14);

    // Water foam collar
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 6, 15, 4, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Steel drum body
    ctx.fillStyle = obs.color;
    ctx.fillRect(-10, -11, 20, 18);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-10, -4, 20, 4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(-8, -10, 4, 16);

    ctx.restore();
  }

  _drawBuoy(ctx, x, y, scale, slope, obs, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(slope * 0.7 + Math.sin(time * 2.4 + obs.phase) * 0.18);

    ctx.fillStyle = obs.color;
    ctx.beginPath();
    ctx.moveTo(-11, 8);
    ctx.lineTo(-6, -20);
    ctx.lineTo(6, -20);
    ctx.lineTo(11, 8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-6, -12, 12, 4);

    const flash = 0.35 + 0.65 * Math.sin(time * 4.8 + obs.phase);
    ctx.fillStyle = `rgba(254, 240, 138, ${flash})`;
    ctx.beginPath();
    ctx.arc(0, -24, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawRockAndDebris(ctx, x, y, scale, obs, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Crashing surf collar
    const surf = 3 + Math.sin(time * 3.5 + obs.phase) * 2;
    ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 8, obs.radiusX + surf, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Jagged coastal rock stack
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-obs.radiusX, 10);
    ctx.lineTo(-obs.radiusX * 0.65, -24);
    ctx.lineTo(-obs.radiusX * 0.15, -34);
    ctx.lineTo(obs.radiusX * 0.35, -26);
    ctx.lineTo(obs.radiusX, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Warm sunlit ridge highlight
    ctx.fillStyle = 'rgba(253, 186, 116, 0.25)';
    ctx.beginPath();
    ctx.moveTo(-obs.radiusX * 0.15, -34);
    ctx.lineTo(obs.radiusX * 0.35, -26);
    ctx.lineTo(obs.radiusX * 0.65, 6);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();

    // Floating wooden planks & crate debris bobbing around the rock
    for (const d of obs.debris) {
      const bobY = d.offsetY + Math.sin(time * 3.1 + d.phase) * 2.8;
      const tilt = Math.sin(time * 2.2 + d.phase) * 0.22;
      ctx.save();
      ctx.translate(d.offsetX, bobY);
      ctx.rotate(tilt);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(-d.width * 0.5, -2.5, d.width, 5);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-d.width * 0.5, -2.5, d.width, 1.5);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawMovingPlatform(ctx, x, y, scale, slope, obs, time) {
    const halfW = obs.width * 0.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(slope * 0.35);

    // Wake foam beneath moving pontoon
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.5)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-halfW - 14, 10);
    ctx.lineTo(halfW + 14, 10);
    ctx.stroke();

    // Pontoon hull
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-halfW, -8, obs.width, 18);

    // Hazard stripe bumper band
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-halfW, -8, obs.width, 5);
    ctx.fillStyle = '#0f172a';
    for (let sx = -halfW + 6; sx < halfW - 6; sx += 14) {
      ctx.fillRect(sx, -8, 6, 5);
    }

    // Platform loading frame & small gantry arm
    ctx.fillStyle = '#475569';
    ctx.fillRect(-halfW + 12, -30, 8, 22);
    ctx.fillRect(halfW - 20, -30, 8, 22);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(-halfW + 8, -35, obs.width - 16, 6);

    // Blinking amber warning lights on both platform corners
    const blink = 0.4 + 0.6 * Math.sin(time * 6 + obs.phase);
    ctx.fillStyle = `rgba(251, 191, 36, ${blink})`;
    ctx.beginPath();
    ctx.arc(-halfW + 4, -12, 3.2, 0, Math.PI * 2);
    ctx.arc(halfW - 4, -12, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _renderPopups(renderer, camera) {
    const { ctx } = renderer;
    for (const pop of this.popups) {
      const sx = camera.worldToScreenX(pop.x, 1.0);
      const alpha = Math.max(0, 1 - pop.age / pop.life);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 12px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(pop.text, sx + 1, pop.y + 1);
      ctx.fillStyle = '#fda4af';
      ctx.fillText(pop.text, sx, pop.y);
      ctx.restore();
      renderer.countDraw();
    }
  }
}
