import { GameState, WORLD_CONFIG } from './config.js';
import { Camera2D } from './camera.js';
import { CanvasRenderer } from './renderer.js';
import { EnvironmentSystem } from './environment.js';
import { CargoShipEntity, ShipParticleSystem } from './ship.js';
import { SoundSystem } from './audio.js';
import { CargoContainerSystem } from './cargo.js';
import { StabilitySystem } from './stability.js';

/**
 * Handles keyboard and responsive touch input for side-scrolling navigation.
 */
export class InputController {
  constructor(touchRoot) {
    this.keys = new Set();
    this.justPressed = new Set();
    this.touchActions = new Set();

    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!this.keys.has(e.code)) {
        this.justPressed.add(e.code);
      }
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.justPressed.clear();
      this.touchActions.clear();
    });

    if (touchRoot) {
      touchRoot.querySelectorAll('[data-action]').forEach((btn) => {
        const action = btn.dataset.action;
        const down = (e) => {
          e.preventDefault();
          this.touchActions.add(action);
          btn.classList.add('active');
        };
        const up = (e) => {
          e.preventDefault();
          this.touchActions.delete(action);
          btn.classList.remove('active');
        };
        btn.addEventListener('pointerdown', down);
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointercancel', up);
        btn.addEventListener('pointerleave', up);
      });
    }
  }

  getControls() {
    const right =
      this.keys.has('KeyD') ||
      this.keys.has('ArrowRight') ||
      this.touchActions.has('right');
    const left =
      this.keys.has('KeyA') ||
      this.keys.has('ArrowLeft') ||
      this.touchActions.has('left');
    const down =
      this.keys.has('KeyS') ||
      this.keys.has('ArrowDown') ||
      this.touchActions.has('down');
    const up =
      this.keys.has('KeyW') ||
      this.keys.has('ArrowUp') ||
      this.touchActions.has('up');
    const brake = this.keys.has('Space') || this.touchActions.has('brake');

    return {
      steerX: (right ? 1 : 0) - (left ? 1 : 0),
      steerY: (down ? 1 : 0) - (up ? 1 : 0),
      brake,
    };
  }

  wasPressed(code) {
    return this.justPressed.has(code);
  }

  isTouchCapable() {
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 780;
  }

  endFrame() {
    this.justPressed.clear();
  }
}

/**
 * Core game loop and subsystem coordinator for G0269 Cargo Ship.
 */
export class GameEngine {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.renderer = new CanvasRenderer(this.canvas);
    this.camera = new Camera2D();
    this.environment = new EnvironmentSystem();
    this.particles = new ShipParticleSystem(360);
    this.sound = new SoundSystem();
    this.ship = new CargoShipEntity(620);
    this.cargo = new CargoContainerSystem(this.sound, this.particles, (msg, isErr) =>
      this._showToast(msg, isErr)
    );
    this.stability = new StabilitySystem();
    this.input = new InputController(document.getElementById('touch-bar'));

    this.state = GameState.PLAYING;
    this.autoCruise = true;
    this.forceTouchBar = false;
    this.showTelemetry = false;
    this.hudHidden = false;

    this.fps = 60;
    this.frameMs = 16.6;
    this._fpsFrames = 0;
    this._fpsAccum = 0;
    this._lastTime = 0;
    this._rafId = null;

    this._cacheUI();
  }

  _cacheUI() {
    this.hudBar = document.getElementById('hud-bar');
    this.hudFooter = document.getElementById('hud-footer');
    this.touchBar = document.getElementById('touch-bar');
    this.hudSpeed = document.getElementById('hud-speed');
    this.hudHeading = document.getElementById('hud-heading');
    this.hudCargo = document.getElementById('hud-cargo');
    this.hudStabilityCard = document.getElementById('hud-stability-card');
    this.hudStabilityText = document.getElementById('hud-stability-text');
    this.hudStabilityBar = document.getElementById('hud-stability-bar');
    this.hudBalanceNeedle = document.getElementById('hud-balance-needle');
    this.hudZone = document.getElementById('hud-zone');
    this.hudDistance = document.getElementById('hud-distance');
    this.hudRouteFill = document.getElementById('hud-route-fill');
    this.cargoToast = document.getElementById('cargo-toast');
    this.cargoStagingBar = document.getElementById('cargo-staging-bar');
    this.telemetryPanel = document.getElementById('telemetry-panel');
    this.telemetryFps = document.getElementById('telemetry-fps');
    this.telemetryCamera = document.getElementById('telemetry-camera');
    this.telemetryCulled = document.getElementById('telemetry-culled');
    this.pauseOverlay = document.getElementById('pause-overlay');
    this.btnCruise = document.getElementById('btn-cruise');
    this.btnSound = document.getElementById('btn-sound');
    this.btnTouchToggle = document.getElementById('btn-touch-toggle');
    this.btnPause = document.getElementById('btn-pause');
    this.btnTelemetry = document.getElementById('btn-telemetry');
    this._toastTimer = null;
  }

  init() {
    this._handleResize();
    window.addEventListener('resize', () => this._handleResize());

    this.environment.initialize(this.renderer.width, this.renderer.height);
    this.camera.snapTo(this.ship.x);

    this.btnCruise.addEventListener('click', () => this._toggleCruise());
    this.btnSound.addEventListener('click', () => this._toggleSound());
    this.btnTouchToggle.addEventListener('click', () => this._toggleTouchBar());
    this.btnPause.addEventListener('click', () => this._togglePause());
    document.getElementById('btn-resume').addEventListener('click', () => this._togglePause());
    this.btnTelemetry.addEventListener('click', () => this._toggleTelemetry());
    document.getElementById('btn-restock').addEventListener('click', () => this.cargo.restockBay());
    document.getElementById('btn-clear-deck').addEventListener('click', () => this.cargo.clearDeck());

    this._bindCargoPointerEvents();

    this._lastTime = performance.now();
    this._rafId = requestAnimationFrame((ts) => this._loop(ts));
  }

  _bindCargoPointerEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== GameState.PLAYING) return;
      this.cargo.handleCanvasPointerDown(e.clientX, e.clientY, this.camera, this.ship);
    });

    window.addEventListener('pointermove', (e) => {
      this.cargo.handlePointerMove(e.clientX, e.clientY);
    });

    window.addEventListener('pointerup', (e) => {
      this.cargo.handlePointerUp(e.clientX, e.clientY, this.camera, this.ship);
    });

    window.addEventListener('pointercancel', (e) => {
      this.cargo.handlePointerUp(e.clientX, e.clientY, this.camera, this.ship);
    });
  }

  _toggleSound() {
    const muted = this.sound.toggleMute();
    this.btnSound.textContent = muted ? 'SOUND: OFF' : 'SOUND: ON';
    this.btnSound.classList.toggle('active', !muted);
  }

  _showToast(message, isError = false) {
    if (!this.cargoToast) return;
    this.cargoToast.textContent = message;
    this.cargoToast.classList.toggle('error', isError);
    this.cargoToast.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.cargoToast.classList.add('hidden');
    }, 1800);
  }

  _handleResize() {
    const { width, height } = this.renderer.resize();
    this.camera.setViewport(width, height);
    const showTouch = (this.input.isTouchCapable() || this.forceTouchBar) && !this.hudHidden;
    this.touchBar.classList.toggle('hidden', !showTouch);
  }

  _toggleTouchBar() {
    this.forceTouchBar = !this.forceTouchBar;
    this.btnTouchToggle.classList.toggle('active', this.forceTouchBar);
    const showTouch = (this.input.isTouchCapable() || this.forceTouchBar) && !this.hudHidden;
    this.touchBar.classList.toggle('hidden', !showTouch);
  }

  _toggleCruise() {
    this.autoCruise = !this.autoCruise;
    this.btnCruise.textContent = this.autoCruise ? 'AUTO-CRUISE: ON' : 'AUTO-CRUISE: OFF';
    this.btnCruise.classList.toggle('active', this.autoCruise);
  }

  _togglePause() {
    this.state = this.state === GameState.PLAYING ? GameState.PAUSED : GameState.PLAYING;
    this.pauseOverlay.classList.toggle('hidden', this.state !== GameState.PAUSED);
    this.btnPause.textContent = this.state === GameState.PAUSED ? 'RESUME' : 'PAUSE';
  }

  _toggleTelemetry() {
    this.showTelemetry = !this.showTelemetry;
    this.telemetryPanel.classList.toggle('hidden', !this.showTelemetry);
    this.btnTelemetry.classList.toggle('active', this.showTelemetry);
  }

  _toggleHUD() {
    this.hudHidden = !this.hudHidden;
    this.hudBar.classList.toggle('hidden', this.hudHidden);
    this.hudFooter.classList.toggle('hidden', this.hudHidden);
    if (this.cargoStagingBar) {
      this.cargoStagingBar.classList.toggle('hidden', this.hudHidden);
    }
    const showTouch = (this.input.isTouchCapable() || this.forceTouchBar) && !this.hudHidden;
    this.touchBar.classList.toggle('hidden', !showTouch);
  }

  _loop(timestamp) {
    const rawDt = (timestamp - this._lastTime) / 1000;
    this._lastTime = timestamp;
    // Clamp delta time so tab switching never causes large simulation jumps
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    this._updateFPS(rawDt);
    this._processHotkeys();

    if (this.state === GameState.PLAYING) {
      this._update(dt);
    }

    this._render();
    this.input.endFrame();
    this._rafId = requestAnimationFrame((ts) => this._loop(ts));
  }

  _processHotkeys() {
    if (this.input.wasPressed('KeyP') || this.input.wasPressed('Escape')) {
      this._togglePause();
    }
    if (this.input.wasPressed('KeyC')) {
      this._toggleCruise();
    }
    if (this.input.wasPressed('KeyH')) {
      this._toggleHUD();
    }
    if (this.input.wasPressed('KeyT')) {
      this._toggleTouchBar();
    }
    if (this.input.wasPressed('KeyM')) {
      this._toggleSound();
    }
    if (this.input.wasPressed('F3')) {
      this._toggleTelemetry();
    }
  }

  _update(dt) {
    const controls = this.input.getControls();
    const hasManualInput = controls.steerX !== 0 || controls.steerY !== 0 || controls.brake;

    if (hasManualInput && this.autoCruise) {
      // Allow seamless manual takeover when pressing WASD, Arrows, Space, or Touch
      this.autoCruise = false;
      this.btnCruise.textContent = 'AUTO-CRUISE: OFF';
      this.btnCruise.classList.remove('active');
    }

    const activeControls = this.autoCruise
      ? { steerX: 0.62, steerY: 0, brake: false }
      : controls;

    this.environment.update(dt, this.camera);

    const stabilityResult = this.stability.update(
      dt,
      this.environment.time,
      this.cargo.deckContainers,
      this.sound
    );
    if (stabilityResult.shouldDropCargo) {
      this.cargo.triggerUnstableSlide(stabilityResult.leanSign, this.ship);
    }

    this.ship.update(
      dt,
      activeControls,
      this.environment,
      this.particles,
      this.cargo.getTotalWeight(),
      this.stability.totalListAngle
    );
    this.cargo.update(dt, this.camera, this.ship, this.environment, this.stability.stability);

    // Loop voyage gracefully in auto-cruise when reaching the far horizon
    if (this.autoCruise && this.ship.x > WORLD_CONFIG.width - 380) {
      this.ship.x = 320;
      this.camera.snapTo(this.ship.x);
      this.particles.clear();
    }

    this.particles.update(dt);
    this.camera.update(this.ship.x, this.ship.vx, this.ship.visualFacing, dt);

    this._updateHUD();
  }

  _render() {
    const { renderer, camera, environment, ship, particles } = this;
    renderer.beginFrame();

    // Layers 1-4 (Sky, Clouds, Seagulls, Mountains, Fog, Distant Ships, Harbor Cranes & Containers)
    environment.renderBackLayers(renderer, camera);

    // Hero G0269 Cargo Ship & wakes sitting in the active ocean plane
    particles.renderBehindShip(renderer, camera);
    ship.render(renderer, camera, environment.time, this.cargo);
    this.cargo.renderFallingContainers(renderer, camera, ship.scale);
    particles.renderInFrontOfShip(renderer, camera);

    // Layer 5 (Foreground multi-frequency ocean waves, sunlight reflections, buoys & mist)
    environment.renderForegroundLayer(renderer, camera);

    // Actively dragged container above the entire scene
    this.cargo.renderDraggedContainer(renderer, ship.scale);

    renderer.endFrame();

    if (this.showTelemetry) {
      this.telemetryFps.textContent = `${this.fps} FPS · ${this.frameMs.toFixed(1)} ms`;
      this.telemetryCamera.textContent = `CAM: ${Math.round(camera.x)} / ${WORLD_CONFIG.width}`;
      this.telemetryCulled.textContent = `DRAW OPS: ${renderer.drawCalls}`;
    }
  }

  _updateHUD() {
    const knots = Math.abs(this.ship.vx * 0.14).toFixed(1);
    this.hudSpeed.textContent = `${knots} kts`;

    if (this.ship.isTurning) {
      this.hudHeading.textContent = 'TURNING';
    } else {
      this.hudHeading.textContent = this.ship.targetFacing >= 0 ? 'EASTBOUND' : 'WESTBOUND';
    }

    if (this.hudCargo) {
      this.hudCargo.textContent = `${this.cargo.deckContainers.length} BOX · ${this.cargo.getTotalWeight()} t`;
    }

    if (this.hudStabilityText) {
      const pct = this.stability.stability;
      const isWarn = pct < 60 && pct >= 30;
      const isCrit = pct < 30;
      this.hudStabilityText.textContent = `${pct}% · ${this.stability.status}`;
      this.hudStabilityBar.style.width = `${pct}%`;
      this.hudStabilityBar.classList.toggle('warning', isWarn);
      this.hudStabilityBar.classList.toggle('critical', isCrit);
      this.hudStabilityCard.classList.toggle('warning', isWarn);
      this.hudStabilityCard.classList.toggle('critical', isCrit);

      const needlePct = 50 + this.stability.imbalance * 44;
      this.hudBalanceNeedle.style.left = `${needlePct.toFixed(1)}%`;
    }

    const pct = Math.max(0, Math.min(100, (this.ship.x / WORLD_CONFIG.width) * 100));
    this.hudRouteFill.style.width = `${pct.toFixed(1)}%`;
    this.hudDistance.textContent = `${Math.round(this.ship.x)} m / ${WORLD_CONFIG.width} m`;

    if (this.ship.x < 2200) {
      this.hudZone.textContent = 'INDUSTRIAL HARBOR';
    } else if (this.ship.x < 4600) {
      this.hudZone.textContent = 'COASTAL CHANNEL';
    } else {
      this.hudZone.textContent = 'OPEN OCEAN';
    }
  }

  _updateFPS(rawDt) {
    if (rawDt <= 0) return;
    this._fpsFrames += 1;
    this._fpsAccum += rawDt;
    if (this._fpsAccum >= 0.35) {
      this.fps = Math.round(this._fpsFrames / this._fpsAccum);
      this.frameMs = (this._fpsAccum / this._fpsFrames) * 1000;
      this._fpsFrames = 0;
      this._fpsAccum = 0;
    }
  }
}
