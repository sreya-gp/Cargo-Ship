/**
 * Narrow Harbor Navigation System:
 * Manages dock walls, narrow channel routes, harbor structure collisions,
 * checkpoint gate markers, animated navigation arrows, and steering accuracy rewards.
 */
export class HarborNavigationSystem {
  constructor() {
    this.dockWalls = [];
    this.checkpoints = [];
    this.navArrows = [];
    this.cleanCheckpoints = 0;
  }

  resetForLevel(levelId = 1) {
    this.dockWalls = [];
    this.checkpoints = [];
    this.navArrows = [];
    this.cleanCheckpoints = 0;

    // Define narrow harbor routes: pairs of top/bottom concrete dock walls
    const wallSpecs = [
      // Chicane 1: Upper & lower harbor walls squeezing to center lane
      { x: 1180, width: 340, side: 'top', laneLimit: -0.44 },
      { x: 1180, width: 340, side: 'bottom', laneLimit: 0.44 },

      // Chicane 2: Shift to lower channel (top wall blocks upper half)
      { x: 2220, width: 380, side: 'top', laneLimit: 0.05 },

      // Chicane 3: Shift to upper channel (bottom wall blocks lower half)
      { x: 3260, width: 380, side: 'bottom', laneLimit: -0.05 },

      // Chicane 4: Tight twin-wall harbor entrance
      { x: 4320, width: 360, side: 'top', laneLimit: -0.38 },
      { x: 4320, width: 360, side: 'bottom', laneLimit: 0.38 },

      ...(levelId >= 2
        ? [
            { x: 5480, width: 400, side: 'top', laneLimit: -0.34 },
            { x: 5480, width: 400, side: 'bottom', laneLimit: 0.34 },
          ]
        : []),
    ];

    wallSpecs.forEach((w, idx) => {
      this.dockWalls.push({
        ...w,
        id: idx + 1,
        label: 'HARBOR DOCK WALL',
      });
    });

    // Checkpoint gates positioned at key narrow route exits
    const cpSpecs = [
      { x: 1560, targetLane: 0.0, label: 'CP 01' },
      { x: 2640, targetLane: 0.45, label: 'CP 02' },
      { x: 3680, targetLane: -0.45, label: 'CP 03' },
      { x: 4720, targetLane: 0.0, label: 'CP 04' },
      ...(levelId >= 2 ? [{ x: 5920, targetLane: 0.0, label: 'CP 05' }] : []),
    ];

    cpSpecs.forEach((cp) => {
      this.checkpoints.push({
        ...cp,
        cleared: false,
        pulse: Math.random() * Math.PI * 2,
      });
    });

    // Animated navigation arrows guiding into each narrow route
    const arrowSpecs = [
      { x: 1020, lane: 0.0, angle: 0 },
      { x: 2060, lane: 0.42, angle: 0.28 },
      { x: 3100, lane: -0.42, angle: -0.28 },
      { x: 4160, lane: 0.0, angle: 0 },
      ...(levelId >= 2 ? [{ x: 5320, lane: 0.0, angle: 0 }] : []),
    ];

    arrowSpecs.forEach((a, idx) => {
      this.navArrows.push({ ...a, phase: idx * 0.9 });
    });
  }

  /**
   * Returns true when the ship is inside a narrow harbor channel or approaching port (for cinematic zoom).
   */
  isInNarrowChannel(shipX) {
    return this.dockWalls.some((w) => shipX >= w.x - 160 && shipX <= w.x + w.width + 160);
  }

  /**
   * Checks ship collisions against concrete harbor dock walls and checkpoint gate triggers.
   */
  update(ship, environment, particles) {
    let wallHit = null;
    let clearedCheckpoint = null;

    const shipHalfLen = 110 * Math.max(0.4, Math.abs(ship.visualFacing)) * ship.scale;
    const horizonY = window.innerHeight * 0.55;

    // 1. Check dock wall collisions
    if (ship.damageCooldown <= 0) {
      for (const wall of this.dockWalls) {
        const overlapsX = ship.x + shipHalfLen > wall.x && ship.x - shipHalfLen < wall.x + wall.width;
        if (!overlapsX) continue;

        const hitTop = wall.side === 'top' && ship.laneOffset < wall.laneLimit;
        const hitBottom = wall.side === 'bottom' && ship.laneOffset > wall.laneLimit;

        if (hitTop || hitBottom) {
          // Push ship back into the safe channel
          ship.laneOffset = hitTop ? wall.laneLimit + 0.08 : wall.laneLimit - 0.08;
          ship.vy = hitTop ? 0.4 : -0.4;
          ship.vx *= 0.55;
          ship.triggerDamageFlash(ship.vx >= 0 ? -1 : 1);

          const waterY = horizonY + 46 + wall.laneLimit * 26 + environment.getWaveHeight(ship.x);
          this._emitWallImpact(ship.x, waterY, particles);

          wallHit = {
            damage: 14,
            scorePenalty: 80,
            label: wall.label,
          };
          break;
        }
      }
    }

    // 2. Check checkpoint gate clears
    for (const cp of this.checkpoints) {
      if (cp.cleared) continue;
      if (Math.abs(ship.x - cp.x) < 42 && Math.abs(ship.laneOffset - cp.targetLane) < 0.55) {
        cp.cleared = true;
        this.cleanCheckpoints += 1;
        const waterY = horizonY + 46 + cp.targetLane * 26;
        particles.spawn({
          layer: 'front',
          kind: 'ring',
          x: cp.x,
          y: waterY,
          size: 16,
          endSize: 88,
          lifetime: 0.85,
          alpha: 0.85,
          color: '#34d399',
        });
        clearedCheckpoint = cp;
      }
    }

    return { wallHit, clearedCheckpoint };
  }

  _emitWallImpact(worldX, waterY, particles) {
    for (let i = 0; i < 14; i++) {
      particles.spawn({
        layer: 'front',
        kind: 'circle',
        x: worldX + (Math.random() - 0.5) * 20,
        y: waterY,
        vx: (Math.random() - 0.5) * 160,
        vy: -75 - Math.random() * 95,
        size: 3 + Math.random() * 2,
        endSize: 1,
        lifetime: 0.55,
        alpha: 0.9,
        color: i % 2 === 0 ? '#fb7185' : '#fde047',
      });
    }
  }

  renderBackStructures(renderer, camera, environment, ship) {
    this._renderWalls(renderer, camera, environment, (w) => w.laneLimit <= ship.laneOffset);
    this._renderNavArrows(renderer, camera, environment);
    this._renderCheckpoints(renderer, camera, environment);
  }

  renderFrontStructures(renderer, camera, environment, ship) {
    this._renderWalls(renderer, camera, environment, (w) => w.laneLimit > ship.laneOffset);
  }

  _renderWalls(renderer, camera, environment, predicate) {
    const { ctx } = renderer;
    const horizonY = renderer.getHorizonY() + camera.swayY;

    for (const wall of this.dockWalls) {
      if (!predicate(wall) || !camera.isVisible(wall.x + wall.width * 0.5, wall.width * 0.5 + 40, 1.0)) {
        continue;
      }
      const sx = camera.worldToScreenX(wall.x, 1.0);
      const wy = horizonY + 46 + wall.laneLimit * 26;

      ctx.save();
      // Concrete seawall & hazard bumper
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(sx, wy - 14, wall.width, 18);
      ctx.fillStyle = '#475569';
      ctx.fillRect(sx, wy - 16, wall.width, 4);

      // Yellow/black harbor hazard stripes
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(sx, wy - 12, wall.width, 4);
      ctx.fillStyle = '#0f172a';
      for (let bx = sx + 8; bx < sx + wall.width - 8; bx += 22) {
        ctx.fillRect(bx, wy - 12, 10, 4);
      }

      // Blinking warning beacons at wall ends
      const blink = 0.45 + 0.55 * Math.sin(environment.time * 5 + wall.id);
      ctx.fillStyle = `rgba(244, 63, 94, ${blink})`;
      ctx.beginPath();
      ctx.arc(sx + 6, wy - 19, 3.2, 0, Math.PI * 2);
      ctx.arc(sx + wall.width - 6, wy - 19, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      renderer.countDraw(2);
    }
  }

  _renderNavArrows(renderer, camera, environment) {
    const { ctx } = renderer;
    const horizonY = renderer.getHorizonY() + camera.swayY;

    for (const arrow of this.navArrows) {
      if (!camera.isVisible(arrow.x, 60, 1.0)) continue;
      const sx = camera.worldToScreenX(arrow.x, 1.0);
      const sy = horizonY + 46 + arrow.lane * 26 + environment.getWaveHeight(arrow.x) * 0.5;
      const pulse = 0.45 + 0.55 * Math.sin(environment.time * 4.2 + arrow.phase);

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(arrow.angle);
      ctx.globalAlpha = pulse * 0.85;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.6;

      for (let i = 0; i < 2; i++) {
        const ox = i * 12;
        ctx.beginPath();
        ctx.moveTo(ox - 6, -6);
        ctx.lineTo(ox + 2, 0);
        ctx.lineTo(ox - 6, 6);
        ctx.stroke();
      }
      ctx.restore();
      renderer.countDraw();
    }
  }

  _renderCheckpoints(renderer, camera, environment) {
    const { ctx } = renderer;
    const horizonY = renderer.getHorizonY() + camera.swayY;

    for (const cp of this.checkpoints) {
      if (!camera.isVisible(cp.x, 50, 1.0)) continue;
      const sx = camera.worldToScreenX(cp.x, 1.0);
      const sy = horizonY + 46 + cp.targetLane * 26;
      const pulse = 0.5 + 0.5 * Math.sin(environment.time * 4 + cp.pulse);

      ctx.save();
      ctx.translate(sx, sy);
      ctx.strokeStyle = cp.cleared ? '#34d399' : `rgba(251, 191, 36, ${0.55 + pulse * 0.45})`;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(0, 16);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = cp.cleared ? '#34d399' : '#fbbf24';
      ctx.font = '700 9px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(cp.cleared ? `${cp.label} ✓` : cp.label, 0, -38);
      ctx.restore();
      renderer.countDraw();
    }
  }
}
