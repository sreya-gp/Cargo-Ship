import { ShipPhysicsBody, PhysicsSystem, CollisionSystem, Vector2 } from './physics.js';
import { ParticleSystem } from './particles.js';
import { Camera2D } from './camera.js';
import { InputManager } from './controls.js';
import { AudioManager } from './audio.js';
import { LevelManager, AssetLoader } from './levels.js';
import { UIManager } from './ui.js';
import { CinematicLoader } from './loading.js';

export const GameState = Object.freeze({
  LOADING: 'LOADING',
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  GAME_OVER: 'GAME_OVER',
  VICTORY: 'VICTORY',
});

/**
 * Manages procedural animations (bobbing cargos, pulsing beacons, wave phase, patrol mines).
 */
export class AnimationSystem {
  constructor() {
    this.clock = 0;
  }

  update(level, dt) {
    this.clock += dt;
    if (!level) return;

    for (const obs of level.obstacles) {
      if (obs.kind === 'mine' && obs.patrolAmp) {
        const wave = Math.sin(this.clock * obs.patrolSpeed + obs.phase) * obs.patrolAmp;
        if (obs.patrolAxis === 'x') {
          obs.x = obs.baseX + wave;
        } else {
          obs.y = obs.baseY + wave;
        }
      }
    }
  }

  getPulse(speed = 3, offset = 0) {
    return 0.5 + 0.5 * Math.sin(this.clock * speed + offset);
  }
}

/**
 * Layered 2D HTML5 Canvas renderer for ocean, currents, dock, hazards, cargo, particles, and vessel.
 */
export class Renderer {
  constructor(canvas, assets) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.assets = assets;
    this.dpr = 1;
    this.width = 1280;
    this.height = 720;
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    return { width: this.width, height: this.height };
  }

  render(scene) {
    const { ctx } = this;
    const { camera, level, ship, particles, animation, dockProgress, showDebug } = scene;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Deep water base fill
    ctx.fillStyle = '#071d31';
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.save();
    camera.applyTransform(ctx);

    if (level) {
      this._drawOceanGrid(ctx, level.world, animation.clock);
      this._drawWorldBoundary(ctx, level.world);
      this._drawCurrentZones(ctx, level.currents, animation.clock);
      this._drawDock(ctx, level, dockProgress, animation);
      this._drawCargos(ctx, level.cargos, animation);
      this._drawObstacles(ctx, level.obstacles, animation);
    }

    particles.render(ctx);

    if (ship) {
      this._drawShip(ctx, ship, animation);
      if (showDebug && scene.colliders) {
        this._drawDebugColliders(ctx, scene.colliders);
      }
    }

    ctx.restore();
    ctx.restore();
  }

  _drawOceanGrid(ctx, world, time) {
    const tile = 140;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;

    for (let x = 0; x <= world.width; x += tile) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, world.height);
      ctx.stroke();
    }

    for (let y = 0; y <= world.height; y += tile) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(world.width, y);
      ctx.stroke();
    }

    // Subtle animated surface wave lines
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.07)';
    ctx.lineWidth = 2;
    for (let y = 90; y < world.height; y += 180) {
      for (let x = 80; x < world.width; x += 260) {
        const drift = Math.sin(time * 1.4 + x * 0.01 + y * 0.01) * 14;
        ctx.beginPath();
        ctx.moveTo(x + drift, y);
        ctx.quadraticCurveTo(x + 28 + drift, y - 8, x + 56 + drift, y);
        ctx.stroke();
      }
    }
  }

  _drawWorldBoundary(ctx, world) {
    ctx.save();
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
    ctx.lineWidth = 6;
    ctx.setLineDash([20, 14]);
    ctx.strokeRect(10, 10, world.width - 20, world.height - 20);
    ctx.restore();
  }

  _drawCurrentZones(ctx, currents, time) {
    for (const zone of currents) {
      ctx.save();
      ctx.fillStyle = 'rgba(14, 165, 233, 0.11)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = 2;
      ctx.fillRect(zone.x, zone.y, zone.width, zone.height);
      ctx.strokeRect(zone.x, zone.y, zone.width, zone.height);

      // Animated directional chevron arrows
      const angle = Math.atan2(zone.forceY, zone.forceX);
      const step = 110;
      const flowShift = (time * 48) % step;
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.36)';
      ctx.lineWidth = 2.2;

      for (let gx = zone.x + 60; gx < zone.x + zone.width - 40; gx += 120) {
        for (let gy = zone.y + 40; gy < zone.y + zone.height - 40; gy += step) {
          const px = gx + Math.cos(angle) * (flowShift - step * 0.5);
          const py = gy + Math.sin(angle) * (flowShift - step * 0.5);
          if (px < zone.x + 20 || px > zone.x + zone.width - 20) continue;
          if (py < zone.y + 20 || py > zone.y + zone.height - 20) continue;

          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(angle);
          ctx.beginPath();
          ctx.moveTo(-10, -8);
          ctx.lineTo(4, 0);
          ctx.lineTo(-10, 8);
          ctx.stroke();
          ctx.restore();
        }
      }
      ctx.restore();
    }
  }

  _drawDock(ctx, level, dockProgress, animation) {
    const { dock, cargos } = level;
    const allCollected = cargos.every((c) => c.collected);
    const pulse = animation.getPulse(4);

    ctx.save();
    ctx.translate(dock.x, dock.y);
    ctx.rotate(dock.angle);

    // Harbor pier structure behind berth
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.fillRect(-dock.width * 0.5, -dock.height * 0.5 - 24, dock.width, 20);
    ctx.strokeRect(-dock.width * 0.5, -dock.height * 0.5 - 24, dock.width, 20);

    // Mooring zone
    ctx.fillStyle = allCollected
      ? `rgba(52, 211, 153, ${0.16 + pulse * 0.14})`
      : 'rgba(245, 158, 11, 0.1)';
    ctx.strokeStyle = allCollected ? '#34d399' : '#f59e0b';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 8]);
    ctx.fillRect(-dock.width * 0.5, -dock.height * 0.5, dock.width, dock.height);
    ctx.strokeRect(-dock.width * 0.5, -dock.height * 0.5, dock.width, dock.height);
    ctx.setLineDash([]);

    // Docking progress bar when holding inside berth
    if (dockProgress > 0) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(-56, dock.height * 0.5 + 10, 112, 10);
      ctx.fillStyle = '#34d399';
      ctx.fillRect(-54, dock.height * 0.5 + 12, 108 * Math.min(1, dockProgress), 6);
    }

    ctx.fillStyle = allCollected ? '#a7f3d0' : '#fde68a';
    ctx.font = '700 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(allCollected ? 'DOCK BERTH READY' : 'COLLECT CARGO FIRST', 0, 4);
    ctx.restore();
  }

  _drawCargos(ctx, cargos, animation) {
    const cargoSprite = this.assets.get('cargo');

    for (const cargo of cargos) {
      if (cargo.collected) continue;
      const bob = Math.sin(animation.clock * 2.6 + cargo.bobOffset) * 3;
      const pulse = animation.getPulse(3.2, cargo.bobOffset);

      ctx.save();
      ctx.translate(cargo.x, cargo.y + bob);

      // Recovery beacon ring
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.28 + pulse * 0.35})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, cargo.radius + 8 + pulse * 6, 0, Math.PI * 2);
      ctx.stroke();

      ctx.rotate(cargo.angle);
      if (cargoSprite) {
        ctx.drawImage(cargoSprite, -24, -15, 48, 30);
      } else {
        ctx.fillStyle = '#ea580c';
        ctx.strokeStyle = '#fed7aa';
        ctx.lineWidth = 2;
        ctx.fillRect(-22, -14, 44, 28);
        ctx.strokeRect(-22, -14, 44, 28);
      }
      ctx.restore();
    }
  }

  _drawObstacles(ctx, obstacles, animation) {
    for (const obs of obstacles) {
      ctx.save();
      ctx.translate(obs.x, obs.y);

      if (obs.kind === 'buoy') {
        const blink = animation.getPulse(5, obs.phase) > 0.45;
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#fecaca';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, obs.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = blink ? '#fef08a' : '#7f1d1d';
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (obs.kind === 'mine') {
        const pulse = animation.getPulse(6, obs.phase);
        ctx.strokeStyle = `rgba(244, 63, 94, ${0.3 + pulse * 0.4})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, obs.radius + 10, 0, Math.PI * 2);
        ctx.stroke();

        // Spikes
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 3;
        for (let i = 0; i < 8; i++) {
          const a = (Math.PI * 2 * i) / 8 + animation.clock * 0.4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * (obs.radius - 4), Math.sin(a) * (obs.radius - 4));
          ctx.lineTo(Math.cos(a) * (obs.radius + 6), Math.sin(a) * (obs.radius + 6));
          ctx.stroke();
        }

        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, obs.radius - 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = pulse > 0.5 ? '#fb7185' : '#881337';
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Reef / Rock island
        ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
        ctx.beginPath();
        ctx.arc(0, 0, obs.radius + 8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        const points = 9;
        for (let i = 0; i < points; i++) {
          const a = (Math.PI * 2 * i) / points;
          const jag = obs.radius * (0.86 + 0.18 * Math.sin(i * 2.7 + obs.phase));
          const px = Math.cos(a) * jag;
          const py = Math.sin(a) * jag;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawShip(ctx, ship, animation) {
    const shipSprite = this.assets.get('ship');
    ctx.save();
    ctx.translate(ship.position.x, ship.position.y);
    ctx.rotate(ship.angle);

    // Waterline shadow
    ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
    ctx.beginPath();
    ctx.ellipse(3, 5, ship.width * 0.5, ship.height * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    if (shipSprite) {
      ctx.drawImage(shipSprite, -ship.width * 0.54, -ship.height * 0.62, ship.width * 1.08, ship.height * 1.24);
    } else {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.fillRect(-ship.width * 0.5, -ship.height * 0.5, ship.width, ship.height);
      ctx.strokeRect(-ship.width * 0.5, -ship.height * 0.5, ship.width, ship.height);
    }

    // Navigation running lights (port red, starboard green)
    const navPulse = 0.75 + 0.25 * animation.getPulse(4);
    ctx.fillStyle = `rgba(244, 63, 94, ${navPulse})`;
    ctx.beginPath();
    ctx.arc(ship.width * 0.15, -ship.height * 0.46, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(52, 211, 153, ${navPulse})`;
    ctx.beginPath();
    ctx.arc(ship.width * 0.15, ship.height * 0.46, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawDebugColliders(ctx, colliders) {
    ctx.save();
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 1.5;
    for (const c of colliders) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/**
 * Core game orchestrator owning the requestAnimationFrame loop, delta-time, and game states.
 */
export class GameEngine {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.assets = new AssetLoader();
    this.renderer = new Renderer(this.canvas, this.assets);
    this.physics = new PhysicsSystem();
    this.collision = new CollisionSystem();
    this.particles = new ParticleSystem(450);
    this.camera = new Camera2D();
    this.animation = new AnimationSystem();
    this.audio = new AudioManager();
    this.levels = new LevelManager();
    this.ui = new UIManager();
    this.loader = new CinematicLoader(this.audio);
    this.input = new InputManager(document.getElementById('touch-controls'));

    this.state = GameState.LOADING;
    this.level = null;
    this.ship = null;

    this.hull = 100;
    this.score = 0;
    this.elapsedTime = 0;
    this.dockHoldTimer = 0;
    this.dockRequiredHold = 1.25;
    this.damageCooldown = 0;
    this.wakeTimer = 0;
    this.exhaustTimer = 0;

    this.showDebug = false;
    this.fps = 60;
    this._fpsFrames = 0;
    this._fpsAccumulator = 0;

    this._rafId = null;
    this._lastTimestamp = 0;
  }

  async init() {
    this._handleResize();
    window.addEventListener('resize', () => this._handleResize());

    this._setState(GameState.LOADING);
    const loaderFinished = new Promise((resolve) => {
      this.loader.start(resolve);
    });

    await Promise.all([this.assets.loadAll(), this.audio.loadConfig()]);

    this.ui.renderSectorSelector(this.levels.getSectors(), 0, (idx) => {
      this.levels.selectSector(idx);
    });

    this.ui.bindActions({
      onStart: () => this.startSector(this.levels.currentIndex, true),
      onTogglePause: () => this.togglePause(),
      onRestart: () => this.startSector(this.levels.currentIndex, false),
      onMainMenu: () => this.returnToMenu(),
      onNextLevel: () => this.startSector(this.levels.currentIndex + 1, false),
      onNewCampaign: () => this.startSector(0, true),
      onToggleMute: () => {
        const muted = this.audio.toggleMute();
        this.ui.updateMuteState(muted);
      },
    });

    // Load sector 1 preview behind the menu backdrop
    this._loadLevelState(0);
    this._lastTimestamp = performance.now();
    this._rafId = requestAnimationFrame((ts) => this._loop(ts));

    this.loader.markAssetsReady();
    await loaderFinished;
    this._setState(GameState.MENU);
  }

  _handleResize() {
    const { width, height } = this.renderer.resize();
    this.camera.setViewport(width, height);
    if (this.state === GameState.PLAYING || this.state === GameState.PAUSED) {
      this.ui.setState(this.state, this.input.isTouchDevice() || width <= 820);
    }
  }

  _setState(nextState) {
    this.state = nextState;
    const showTouch = this.input.isTouchDevice() || window.innerWidth <= 820;
    this.ui.setState(nextState, showTouch);

    if (nextState !== GameState.PLAYING) {
      this.audio.updateEngineHum(0, false);
    }
  }

  _loadLevelState(index) {
    this.level = this.levels.buildLevelInstance(index);
    this.ship = new ShipPhysicsBody({
      x: this.level.spawn.x,
      y: this.level.spawn.y,
      angle: this.level.spawn.angle,
    });
    this.hull = 100;
    this.elapsedTime = 0;
    this.dockHoldTimer = 0;
    this.damageCooldown = 0;
    this.particles.clear();
    this.camera.snapTo(this.ship.position);
  }

  startSector(index, resetScore = false) {
    this.audio.unlock();
    if (resetScore) {
      this.score = 0;
    }
    this._loadLevelState(index);
    this._setState(GameState.PLAYING);
    this.ui.showToast(`${this.level.code}: ${this.level.name.toUpperCase()}`);
  }

  returnToMenu() {
    this._loadLevelState(this.levels.currentIndex);
    this._setState(GameState.MENU);
  }

  togglePause() {
    if (this.state === GameState.PLAYING) {
      this._setState(GameState.PAUSED);
    } else if (this.state === GameState.PAUSED) {
      this._setState(GameState.PLAYING);
    }
  }

  _loop(timestamp) {
    const rawDt = (timestamp - this._lastTimestamp) / 1000;
    this._lastTimestamp = timestamp;
    // Clamp delta-time to prevent physics tunneling when tab loses focus
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    this._updateFPS(rawDt);
    this._handleGlobalHotkeys();

    if (this.state === GameState.PLAYING) {
      this._updatePlaying(dt);
    } else if (this.state === GameState.MENU) {
      this.animation.update(this.level, dt);
      this.particles.update(dt);
      this.camera.update(this.ship.position, new Vector2(0, 0), this.level.world, dt);
    }

    this.renderer.render({
      camera: this.camera,
      level: this.level,
      ship: this.ship,
      particles: this.particles,
      animation: this.animation,
      dockProgress: this.dockHoldTimer / this.dockRequiredHold,
      showDebug: this.showDebug,
      colliders: this.ship ? this.collision.getShipColliders(this.ship) : null,
    });

    this.input.endFrame();
    this._rafId = requestAnimationFrame((ts) => this._loop(ts));
  }

  _handleGlobalHotkeys() {
    if (this.input.wasKeyJustPressed('Escape') || this.input.wasKeyJustPressed('KeyP')) {
      if (this.state === GameState.PLAYING || this.state === GameState.PAUSED) {
        this.togglePause();
      }
    }

    if (this.input.wasKeyJustPressed('KeyR') && this.state === GameState.PLAYING) {
      this.startSector(this.levels.currentIndex, false);
    }

    if (this.input.wasKeyJustPressed('KeyM')) {
      const muted = this.audio.toggleMute();
      this.ui.updateMuteState(muted);
    }

    if (this.input.wasKeyJustPressed('F3')) {
      this.showDebug = !this.showDebug;
      this.ui.setDebugVisible(this.showDebug);
    }
  }

  _updatePlaying(dt) {
    this.elapsedTime += dt;
    this.damageCooldown = Math.max(0, this.damageCooldown - dt);

    const controls = this.input.getShipControls();
    if (controls.hornPressed) {
      this.audio.playHorn();
      this.particles.emitRipple(this.ship.position.x, this.ship.position.y, '#38bdf8', 70);
    }

    this.animation.update(this.level, dt);
    this.physics.updateShip(this.ship, controls, this.level.currents, this.level.world, dt);
    this.audio.updateEngineHum(Math.abs(this.ship.throttle), true);

    this._emitShipParticles(dt);

    // Obstacles & mines
    const impacts = this.collision.resolveObstacles(this.ship, this.level.obstacles);
    for (const hit of impacts) {
      this.particles.emitBurst(hit.point.x, hit.point.y, '#fb923c', 12, 110);
      if (hit.type === 'mine') {
        if (this.damageCooldown <= 0) {
          this._applyDamage(hit.obstacle.damage ?? 22, 'Detonated a drifting sea mine.');
          this.damageCooldown = 0.55;
        }
      } else if (hit.impactSpeed > 42 && this.damageCooldown <= 0) {
        const dmg = Math.min(24, (hit.impactSpeed - 35) * 0.16);
        this._applyDamage(dmg, 'Critical hull breach against coastal reef.');
        this.damageCooldown = 0.25;
      }
    }

    // Cargo pickup
    const collected = this.collision.checkCargoPickups(this.ship, this.level.cargos);
    if (collected.length > 0) {
      for (const cargo of collected) {
        this.score += 250;
        this.audio.playPickup();
        this.particles.emitBurst(cargo.x, cargo.y, '#fbbf24', 18, 125);
        this.particles.emitRipple(cargo.x, cargo.y, '#fbbf24', 56);
        this.ui.showToast(`CARGO ${cargo.id} SECURED (+250)`);
      }
    }

    // Docking check
    const cargoCollectedCount = this.level.cargos.filter((c) => c.collected).length;
    const allCargoLoaded = cargoCollectedCount === this.level.cargos.length;
    const dockCheck = this.collision.evaluateDocking(this.ship, this.level.dock);

    if (allCargoLoaded && dockCheck.insideZone) {
      if (dockCheck.safeSpeed) {
        this.dockHoldTimer += dt;
        if (this.dockHoldTimer >= this.dockRequiredHold) {
          this._completeLevel();
          return;
        }
      } else {
        this.dockHoldTimer = Math.max(0, this.dockHoldTimer - dt * 2);
        this.ui.showToast('SLOW DOWN TO DOCK SAFELY!', 900);
      }
    } else {
      this.dockHoldTimer = Math.max(0, this.dockHoldTimer - dt * 1.5);
    }

    this.particles.update(dt);
    this.camera.update(this.ship.position, this.ship.velocity, this.level.world, dt);

    // Update HUD & compass target
    const targetPos = this._getCompassTarget(allCargoLoaded);
    const dx = targetPos.x - this.ship.position.x;
    const dy = targetPos.y - this.ship.position.y;

    this.ui.updateHUD({
      hull: this.hull,
      speed: this.ship.getSpeed(),
      throttle: this.ship.throttle,
      sectorCode: this.level.code,
      sectorName: this.level.name,
      objective: allCargoLoaded ? 'PROCEED TO DOCK BERTH' : 'RECOVER FLOATING CARGO',
      cargoCollected: cargoCollectedCount,
      cargoTotal: this.level.cargos.length,
      elapsedTime: this.elapsedTime,
      score: this.score,
      compassTarget: {
        angle: Math.atan2(dy, dx),
        distance: Math.hypot(dx, dy) * 0.25,
      },
    });

    if (this.showDebug) {
      const entCount = this.level.obstacles.length + this.level.cargos.length + 1;
      this.ui.updateDebug(this.fps, entCount, this.ship.getSpeed());
    }
  }

  _emitShipParticles(dt) {
    const speed = this.ship.getSpeed();
    const speedRatio = Math.min(1, speed / 240);
    const forward = this.ship.getForwardVector();

    if (speed > 28 || Math.abs(this.ship.throttle) > 0.15) {
      this.wakeTimer += dt;
      if (this.wakeTimer >= 0.045) {
        this.wakeTimer = 0;
        const sternX = this.ship.position.x - forward.x * (this.ship.width * 0.48);
        const sternY = this.ship.position.y - forward.y * (this.ship.width * 0.48);
        this.particles.emitWake(sternX, sternY, -forward.x * 24, -forward.y * 24, speedRatio);
      }
    }

    if (Math.abs(this.ship.throttle) > 0.2) {
      this.exhaustTimer += dt;
      if (this.exhaustTimer >= 0.12) {
        this.exhaustTimer = 0;
        const funnelX = this.ship.position.x - forward.x * (this.ship.width * 0.34);
        const funnelY = this.ship.position.y - forward.y * (this.ship.width * 0.34);
        this.particles.emitExhaust(funnelX, funnelY);
      }
    }
  }

  _getCompassTarget(allCargoLoaded) {
    if (allCargoLoaded) {
      return this.level.dock;
    }
    let nearest = this.level.dock;
    let bestDist = Infinity;
    for (const cargo of this.level.cargos) {
      if (cargo.collected) continue;
      const d = Vector2.distance(this.ship.position, cargo);
      if (d < bestDist) {
        bestDist = d;
        nearest = cargo;
      }
    }
    return nearest;
  }

  _applyDamage(amount, reason) {
    this.hull = Math.max(0, this.hull - amount);
    this.camera.addTrauma(Math.min(0.85, 0.25 + amount * 0.02));
    this.audio.playImpact(Math.min(1, amount / 20));

    if (this.hull <= 0) {
      const cargoCollected = this.level.cargos.filter((c) => c.collected).length;
      this.ui.showGameOver(reason, {
        sectorName: `${this.level.code}: ${this.level.name}`,
        cargoCollected,
        cargoTotal: this.level.cargos.length,
        elapsedTime: this.elapsedTime,
        totalScore: this.score,
      });
      this._setState(GameState.GAME_OVER);
    }
  }

  _completeLevel() {
    this.audio.playDockSuccess();
    this.particles.emitBurst(this.ship.position.x, this.ship.position.y, '#34d399', 26, 175);

    const timeBonus = Math.max(0, Math.round((this.level.parTime - this.elapsedTime) * 15));
    const hullBonus = Math.round(this.hull * 5);
    const sectorBonus = 400 + timeBonus + hullBonus;
    this.score += sectorBonus;

    let stars = 1;
    if (this.hull >= 65 && this.elapsedTime <= this.level.parTime * 1.25) stars = 2;
    if (this.hull >= 85 && this.elapsedTime <= this.level.parTime) stars = 3;

    if (this.levels.hasNextSector()) {
      this.ui.showLevelComplete({
        stars,
        elapsedTime: this.elapsedTime,
        hull: this.hull,
        sectorBonus,
        totalScore: this.score,
      });
      this._setState(GameState.LEVEL_COMPLETE);
    } else {
      this.ui.showVictory({
        totalScore: this.score,
        sectorsCleared: this.levels.getSectors().length,
      });
      this._setState(GameState.VICTORY);
    }
  }

  _updateFPS(rawDt) {
    if (rawDt <= 0) return;
    this._fpsFrames += 1;
    this._fpsAccumulator += rawDt;
    if (this._fpsAccumulator >= 0.4) {
      this.fps = Math.round(this._fpsFrames / this._fpsAccumulator);
      this._fpsFrames = 0;
      this._fpsAccumulator = 0;
    }
  }
}
