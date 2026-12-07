import { GameState, WORLD_CONFIG } from './config.js';
import { Camera2D } from './camera.js';
import { CanvasRenderer } from './renderer.js';
import { EnvironmentSystem } from './environment.js';
import { CargoShipEntity, ShipParticleSystem } from './ship.js';

/**
 * Handles keyboard and responsive touch input for side-scrolling navigation.
 */
export class InputController {
  constructor(touchRoot) {
    this.keys = new Set();
    this.justPressed = new Set();
    this.touchDir = 0;

    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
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
      this.touchDir = 0;
    });

    if (touchRoot) {
      touchRoot.querySelectorAll('[data-dir]').forEach((btn) => {
        const dir = Number(btn.dataset.dir);
        const down = (e) => {
          e.preventDefault();
          this.touchDir = dir;
          btn.classList.add('active');
        };
        const up = (e) => {
          e.preventDefault();
          if (this.touchDir === dir) this.touchDir = 0;
          btn.classList.remove('active');
        };
        btn.addEventListener('pointerdown', down);
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointercancel', up);
        btn.addEventListener('pointerleave', up);
      });
    }
  }

  getSailAxis() {
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const keyAxis = (right ? 1 : 0) - (left ? 1 : 0);
    return keyAxis !== 0 ? keyAxis : this.touchDir;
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
    this.particles = new ShipParticleSystem(280);
    this.ship = new CargoShipEntity(620);
    this.input = new InputController(document.getElementById('touch-bar'));

    this.state = GameState.PLAYING;
    this.autoCruise = true;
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
    this.hudZone = document.getElementById('hud-zone');
    this.hudDistance = document.getElementById('hud-distance');
    this.hudRouteFill = document.getElementById('hud-route-fill');
    this.telemetryPanel = document.getElementById('telemetry-panel');
    this.telemetryFps = document.getElementById('telemetry-fps');
    this.telemetryCamera = document.getElementById('telemetry-camera');
    this.telemetryCulled = document.getElementById('telemetry-culled');
    this.pauseOverlay = document.getElementById('pause-overlay');
    this.btnCruise = document.getElementById('btn-cruise');
    this.btnPause = document.getElementById('btn-pause');
    this.btnTelemetry = document.getElementById('btn-telemetry');
  }

  init() {
    this._handleResize();
    window.addEventListener('resize', () => this._handleResize());

    this.environment.initialize(this.renderer.width, this.renderer.height);
    this.camera.snapTo(this.ship.x);

    this.btnCruise.addEventListener('click', () => this._toggleCruise());
    this.btnPause.addEventListener('click', () => this._togglePause());
    document.getElementById('btn-resume').addEventListener('click', () => this._togglePause());
    this.btnTelemetry.addEventListener('click', () => this._toggleTelemetry());

    this._lastTime = performance.now();
    this._rafId = requestAnimationFrame((ts) => this._loop(ts));
  }

  _handleResize() {
    const { width, height } = this.renderer.resize();
    this.camera.setViewport(width, height);
    this.touchBar.classList.toggle('hidden', !this.input.isTouchCapable() || this.hudHidden);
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
    this.touchBar.classList.toggle('hidden', this.hudHidden || !this.input.isTouchCapable());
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
    if (this.input.wasPressed('F3')) {
      this._toggleTelemetry();
    }
  }

  _update(dt) {
    const manualAxis = this.input.getSailAxis();
    if (manualAxis !== 0 && this.autoCruise) {
      // Allow seamless manual takeover when pressing sail keys
      this.autoCruise = false;
      this.btnCruise.textContent = 'AUTO-CRUISE: OFF';
      this.btnCruise.classList.remove('active');
    }

    const throttle = this.autoCruise ? 0.62 : manualAxis;

    this.environment.update(dt, this.camera);
    this.ship.update(dt, throttle, this.environment, this.particles);

    // Loop voyage gracefully in auto-cruise when reaching the far horizon
    if (this.autoCruise && this.ship.x > WORLD_CONFIG.width - 380) {
      this.ship.x = 320;
      this.camera.snapTo(this.ship.x);
      this.particles.clear();
    }

    this.particles.update(dt);
    this.camera.update(this.ship.x, this.ship.vx, dt);

    this._updateHUD();
  }

  _render() {
    const { renderer, camera, environment, ship, particles } = this;
    renderer.beginFrame();

    // Layers 1-4 (Sky, Clouds, Seagulls, Mountains, Fog, Distant Ships, Harbor Cranes & Containers)
    environment.renderBackLayers(renderer, camera);

    // Hero G0269 Cargo Ship & wakes sitting in the active ocean plane
    particles.renderBehindShip(renderer, camera);
    ship.render(renderer, camera, environment.time);
    particles.renderInFrontOfShip(renderer, camera);

    // Layer 5 (Foreground multi-frequency ocean waves, sunlight reflections, buoys & mist)
    environment.renderForegroundLayer(renderer, camera);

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
