import { GameState, LEVEL_CONFIGS, WORLD_CONFIG } from './config.js';
import { Camera2D } from './camera.js';
import { CanvasRenderer } from './renderer.js';
import { EnvironmentSystem } from './environment.js';
import { CargoShipEntity, ShipParticleSystem } from './ship.js';
import { SoundSystem } from './audio.js';
import { CargoContainerSystem } from './cargo.js';
import { StabilitySystem } from './stability.js';
import { MissionSystem, ConfettiSystem } from './missions.js';
import { ObstacleAndPlatformSystem } from './obstacles.js';
import { CargoCraneSystem } from './crane.js';
import { HarborNavigationSystem } from './navigation.js';

/**
 * Handles keyboard and responsive touch input for side-scrolling navigation.
 */
export class InputController {
  constructor(touchRoot) {
    this.keys = new Set();
    this.justPressed = new Set();
    this.touchActions = new Set();
    this.justPressedActions = new Set();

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
      this.justPressedActions.clear();
    });

    if (touchRoot) {
      touchRoot.querySelectorAll('[data-action]').forEach((btn) => {
        const action = btn.dataset.action;
        const down = (e) => {
          e.preventDefault();
          if (!this.touchActions.has(action)) {
            this.justPressedActions.add(action);
          }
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

  getControls(craneMode = false) {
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

    // Dedicated crane keys (J/L/I/U + E/Enter) always work; WASD/Arrows/Space also drive crane in Crane Mode
    const craneMoveX =
      (this.keys.has('KeyL') || (craneMode && right) ? 1 : 0) -
      (this.keys.has('KeyJ') || (craneMode && left) ? 1 : 0);
    const craneMoveY =
      (this.keys.has('KeyU') || (craneMode && down) ? 1 : 0) -
      (this.keys.has('KeyI') || (craneMode && up) ? 1 : 0);
    const craneAction =
      this.wasPressed('KeyE') ||
      this.wasPressed('Enter') ||
      (craneMode && (this.wasPressed('Space') || this.justPressedActions.has('brake')));

    return {
      ship: craneMode
        ? { steerX: 0, steerY: 0, brake: false }
        : {
            steerX: (right ? 1 : 0) - (left ? 1 : 0),
            steerY: (down ? 1 : 0) - (up ? 1 : 0),
            brake,
          },
      crane: {
        moveX: craneMoveX,
        moveY: craneMoveY,
        actionPressed: craneAction,
      },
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
    this.justPressedActions.clear();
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
    this.environment.onThunder = (intensity) => this.sound.playThunder(intensity);
    this.particles = new ShipParticleSystem(360);
    this.sound = new SoundSystem();
    this.ship = new CargoShipEntity(620);
    this.cargo = new CargoContainerSystem(this.sound, this.particles, (msg, isErr) =>
      this._showToast(msg, isErr)
    );
    this.stability = new StabilitySystem();
    this.obstacles = new ObstacleAndPlatformSystem();
    this.navigation = new HarborNavigationSystem();
    this.crane = new CargoCraneSystem(this.sound, this.cargo, this.particles);
    this.confetti = new ConfettiSystem();
    this.missions = new MissionSystem(
      this.sound,
      (msg, isErr) => this._showToast(msg, isErr),
      (summary) => this._handleLevelComplete(summary),
      (summary) => this._handleLevelFailed(summary),
      (waveScale) => this.environment.setWaveScale(waveScale)
    );
    this.input = new InputController(document.getElementById('touch-bar'));

    this.state = GameState.PLAYING;
    this.autoCruise = false;
    this.forceTouchBar = false;
    this.showTelemetry = false;
    this.hudHidden = false;
    this._missionState = {
      progress: 0,
      highlight: 'controls',
      dockHint: '',
      portDistance: 4690,
      warningStage: 0,
    };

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
    this.hudHealthCard = document.getElementById('hud-health-card');
    this.hudHealthText = document.getElementById('hud-health-text');
    this.hudHealthBar = document.getElementById('hud-health-bar');
    this.hudTimerCard = document.getElementById('hud-timer-card');
    this.hudTimerText = document.getElementById('hud-timer-text');
    this.hudTimerBar = document.getElementById('hud-timer-bar');
    this.timerVignette = document.getElementById('timer-vignette');
    this.hudScore = document.getElementById('hud-score');
    this.hudMission = document.getElementById('hud-mission');
    this.hudStabilityCard = document.getElementById('hud-stability-card');
    this.hudStabilityText = document.getElementById('hud-stability-text');
    this.hudStabilityBar = document.getElementById('hud-stability-bar');
    this.hudBalanceNeedle = document.getElementById('hud-balance-needle');
    this.hudZone = document.getElementById('hud-zone');
    this.hudDistance = document.getElementById('hud-distance');
    this.hudRouteFill = document.getElementById('hud-route-fill');
    this.cargoToast = document.getElementById('cargo-toast');
    this.cargoStagingBar = document.getElementById('cargo-staging-bar');
    this.controlsPill = document.querySelector('.controls-pill');
    this.routeTrackCard = document.querySelector('.route-track-card');
    this.missionBanner = document.getElementById('mission-banner');
    this.missionLevelTag = document.getElementById('mission-level-tag');
    this.missionDots = document.getElementById('mission-dots');
    this.missionTitle = document.getElementById('mission-title');
    this.missionInstruction = document.getElementById('mission-instruction');
    this.missionProgressFill = document.getElementById('mission-progress-fill');
    this.missionDockHint = document.getElementById('mission-dock-hint');
    this.telemetryPanel = document.getElementById('telemetry-panel');
    this.telemetryFps = document.getElementById('telemetry-fps');
    this.telemetryCamera = document.getElementById('telemetry-camera');
    this.telemetryCulled = document.getElementById('telemetry-culled');
    this.pauseOverlay = document.getElementById('pause-overlay');
    this.gameOverOverlay = document.getElementById('game-over-overlay');
    this.gameoverReason = document.getElementById('gameover-reason');
    this.gameoverStats = document.getElementById('gameover-stats');
    this.btnRetryLevel = document.getElementById('btn-retry-level');
    this.btnRestartCampaign = document.getElementById('btn-restart-campaign');
    this.levelCompleteOverlay = document.getElementById('level-complete-overlay');
    this.completeEyebrow = document.getElementById('complete-eyebrow');
    this.completeTitle = document.getElementById('complete-title');
    this.completeStars = document.getElementById('complete-stars');
    this.completeMedal = document.getElementById('complete-medal');
    this.completeUnlockBadge = document.getElementById('complete-unlock-badge');
    this.completeStats = document.getElementById('complete-stats');
    this.btnNextLevel = document.getElementById('btn-next-level');
    this.btnReplayLevel = document.getElementById('btn-replay-level');
    this.btnLevel = document.getElementById('btn-level');
    this.btnCruise = document.getElementById('btn-cruise');
    this.btnCraneMode = document.getElementById('btn-crane-mode');
    this.btnTouchAction = document.getElementById('btn-touch-action');
    this.btnSound = document.getElementById('btn-sound');
    this.btnTouchToggle = document.getElementById('btn-touch-toggle');
    this.btnPause = document.getElementById('btn-pause');
    this.btnRestart = document.getElementById('btn-restart');
    this.btnTelemetry = document.getElementById('btn-telemetry');
    this._toastTimer = null;
  }

  init() {
    this._handleResize();
    window.addEventListener('resize', () => this._handleResize());

    this.environment.initialize(this.renderer.width, this.renderer.height);

    this.cargo.onPickup = () => this.missions.notifyContainerPickedUp();
    this.cargo.onPlace = () => this.missions.notifyContainerPlaced();

    this.btnLevel.addEventListener('click', () => this._handleLevelSwitch());
    this.btnCruise.addEventListener('click', () => this._toggleCruise());
    this.btnCraneMode.addEventListener('click', () => this._toggleCraneMode());
    this.btnSound.addEventListener('click', () => this._toggleSound());
    this.btnTouchToggle.addEventListener('click', () => this._toggleTouchBar());
    this.btnPause.addEventListener('click', () => this._togglePause());
    this.btnRestart.addEventListener('click', () => this.restartCurrentLevel());
    document.getElementById('btn-resume').addEventListener('click', () => this._togglePause());
    document.getElementById('btn-restart-pause').addEventListener('click', () => this.restartCurrentLevel());
    this.btnTelemetry.addEventListener('click', () => this._toggleTelemetry());
    document.getElementById('btn-restock').addEventListener('click', () => this.cargo.restockBay());
    document.getElementById('btn-clear-deck').addEventListener('click', () => this.cargo.clearDeck());
    this.btnNextLevel.addEventListener('click', () => {
      const next = Math.min(3, this.missions.currentLevel + 1);
      this.startLevel(next, false);
    });
    this.btnReplayLevel.addEventListener('click', () => this.restartCurrentLevel());
    this.btnRetryLevel.addEventListener('click', () => this.restartCurrentLevel());
    this.btnRestartCampaign.addEventListener('click', () => this.startLevel(1, true));

    this._bindCargoPointerEvents();
    this.startLevel(1);

    this._lastTime = performance.now();
    this._rafId = requestAnimationFrame((ts) => this._loop(ts));
  }

  restartCurrentLevel() {
    this.startLevel(this.missions.currentLevel, this.missions.currentLevel === 1);
  }

  startLevel(levelId, resetScore = false) {
    const targetLevel = Math.min(this.missions.unlockedLevel, Math.max(1, levelId));
    const cfg = LEVEL_CONFIGS[targetLevel] || LEVEL_CONFIGS[1];

    this.state = GameState.PLAYING;
    this.autoCruise = false;
    this.btnCruise.textContent = 'AUTO-CRUISE: OFF';
    this.btnCruise.classList.remove('active');
    this.pauseOverlay.classList.add('hidden');
    this.levelCompleteOverlay.classList.add('hidden');
    this.gameOverOverlay.classList.add('hidden');
    this.timerVignette.classList.add('hidden');
    this.timerVignette.classList.remove('critical-5');
    this.btnPause.textContent = 'PAUSE';

    this.confetti.clear();
    this.particles.clear();
    this.ship.x = cfg.startX;
    this.ship.vx = 0;
    this.ship.hullHealth = 100;
    this.ship.damageCooldown = 0;
    this.ship.damageFlashTimer = 0;
    this.ship.recoilTilt = 0;
    this.ship.laneOffset = 0;
    this.ship.targetFacing = 1;
    this.ship.visualFacing = 1;
    this.environment.setWaveScale(cfg.waveScale);
    this.cargo.resetForLevel(targetLevel);
    this.crane.reset();
    this.obstacles.resetForLevel(targetLevel);
    this.navigation.resetForLevel(targetLevel);
    this.environment.setSunsetTheme(targetLevel >= 5);
    this.missions.startLevel(targetLevel, cfg.startX, resetScore);
    this.camera.snapTo(this.ship.x);

    this._updateLevelButton();
    this._updateHUD();
    this._showToast(`LEVEL ${targetLevel}: ${cfg.name} (${cfg.timeLimit}s)`);
  }

  _handleLevelSwitch() {
    if (this.missions.unlockedLevel < 2) {
      this.sound.playInvalid();
      this._showToast('COMPLETE LEVEL 1 TO UNLOCK LEVEL 2', true);
      return;
    }
    const next = (this.missions.currentLevel % this.missions.unlockedLevel) + 1;
    this.startLevel(next, next === 1);
  }

  _updateLevelButton() {
    const cur = this.missions.currentLevel;
    const unl = this.missions.unlockedLevel;
    if (unl >= 3) {
      this.btnLevel.textContent = `LVL ${cur} / 3`;
      this.btnLevel.classList.add('active');
    } else if (unl >= 2) {
      this.btnLevel.textContent = `LVL ${cur} / 2 · L3 🔒`;
      this.btnLevel.classList.add('active');
    } else {
      this.btnLevel.textContent = 'LVL 1 · L2 🔒';
      this.btnLevel.classList.remove('active');
    }
  }

  _handleLevelComplete(summary) {
    this.state = GameState.LEVEL_COMPLETE;
    this.sound.playVictoryFanfare();
    this.confetti.spawnBurst(this.renderer.width, this.renderer.height, 145);
    this._clearAllHighlights();
    this._updateLevelButton();

    this.completeEyebrow.textContent = `${summary.levelName} CLEARED`;
    this.completeTitle.textContent =
      summary.levelId === 1
        ? 'LEVEL 1 COMPLETE!'
        : summary.levelId === 2
          ? 'UNSTABLE WATERS CONQUERED!'
          : 'STORM FLEET MASTER!';

    const starEls = this.completeStars.querySelectorAll('.star');
    starEls.forEach((el, idx) => {
      el.classList.remove('earned');
      // Force reflow so star bounce replays cleanly on repeat runs
      void el.offsetWidth;
      if (idx < summary.stars) {
        el.classList.add('earned');
      }
    });

    if (this.completeMedal && summary.medal) {
      this.completeMedal.textContent = `${summary.medal.label} (+${summary.medalReward} PTS)`;
      this.completeMedal.classList.remove('silver', 'bronze');
      if (summary.medal.tier === 'SILVER') this.completeMedal.classList.add('silver');
      if (summary.medal.tier === 'BRONZE') this.completeMedal.classList.add('bronze');
    }

    if (summary.unlockText) {
      this.completeUnlockBadge.textContent = summary.unlockText;
      this.completeUnlockBadge.classList.remove('hidden');
    } else {
      this.completeUnlockBadge.classList.add('hidden');
    }

    const canAdvance = summary.levelId < 3 && summary.unlockedLevel >= summary.levelId + 1;
    this.btnNextLevel.classList.toggle('hidden', !canAdvance);
    if (canAdvance) {
      this.btnNextLevel.textContent = `START LEVEL ${summary.levelId + 1}`;
    }
    this.timerVignette.classList.add('hidden');

    this.completeStats.innerHTML = [
      ['MISSIONS CLEARED', summary.missionsCleared],
      ['CARGO & AVG STAB', `${summary.cargoCount} BOX · ${summary.avgStability}%`],
      ['HULL & COLLISIONS', `${summary.hullHealth}% · ${summary.collisionsCount} HIT`],
      ['TIME & SPEED BONUS', `${summary.timeRemaining.toFixed(1)}s · +${summary.speedBonus}`],
      ['REWARDS + BONUSES', `+${summary.cargoBonus + summary.stabilityBonus + summary.medalReward}`],
      ['TOTAL SCORE', `${summary.totalScore}`],
    ]
      .map(
        ([label, val]) => `
        <div class="complete-stat">
          <span class="complete-stat-label">${label}</span>
          <span class="complete-stat-val">${val}</span>
        </div>`
      )
      .join('');

    this.levelCompleteOverlay.classList.remove('hidden');
  }

  _handleLevelFailed(summary) {
    this.state = GameState.GAME_OVER;
    this.sound.playGameOver();
    this._clearAllHighlights();
    this.timerVignette.classList.add('hidden');

    this.gameoverReason.textContent = summary.reason;
    this.gameoverStats.innerHTML = [
      ['LEVEL', `${summary.levelId} · ${summary.levelName}`],
      ['MISSIONS', summary.missionProgress],
      ['CARGO ON DECK', `${summary.cargoCount} / ${summary.requiredCargo}`],
      ['SCORE', `${summary.totalScore}`],
    ]
      .map(
        ([label, val]) => `
        <div class="complete-stat">
          <span class="complete-stat-label">${label}</span>
          <span class="complete-stat-val">${val}</span>
        </div>`
      )
      .join('');

    this.gameOverOverlay.classList.remove('hidden');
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

    this.canvas.addEventListener('contextmenu', (e) => {
      if (this.cargo.dragState) {
        e.preventDefault();
        this.cargo.rotateDraggedContainer();
      }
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

  _toggleCraneMode() {
    this.crane.enabled = !this.crane.enabled;
    this.btnCraneMode.textContent = this.crane.enabled ? 'CRANE: ON' : 'CRANE: OFF';
    this.btnCraneMode.classList.toggle('active', this.crane.enabled);
    if (this.btnTouchAction) {
      this.btnTouchAction.textContent = this.crane.enabled ? 'HOOK' : 'BRAKE';
    }
    this._showToast(
      this.crane.enabled
        ? 'CRANE MODE ON: WASD/ARROWS MOVE · SPACE ATTACH/DROP'
        : 'SHIP HELM MODE RESTORED'
    );
  }

  _toggleCruise() {
    this.autoCruise = !this.autoCruise;
    this.btnCruise.textContent = this.autoCruise ? 'AUTO-CRUISE: ON' : 'AUTO-CRUISE: OFF';
    this.btnCruise.classList.toggle('active', this.autoCruise);
  }

  _togglePause() {
    if (this.state === GameState.LEVEL_COMPLETE || this.state === GameState.GAME_OVER) return;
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
    if (this.missionBanner) {
      this.missionBanner.classList.toggle('hidden', this.hudHidden);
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
    } else if (this.state === GameState.LEVEL_COMPLETE || this.state === GameState.GAME_OVER) {
      this.environment.update(dt, this.camera);
    this.ship.vx += this.environment.getWindForce() * dt * 0.45;
      this.obstacles.update(dt, this.environment.time);
      this.particles.update(dt);
      this.confetti.update(dt);
      this.ship.update(
        dt,
        { steerX: 0, steerY: 0, brake: true },
        this.environment,
        this.particles,
        this.cargo.getTotalWeight(),
        this.stability.totalListAngle
      );
      const inNarrow = this.navigation.isInNarrowChannel(this.ship.x);
    this.camera.update(this.ship.x, this.ship.vx, this.ship.visualFacing, dt, inNarrow);
      this._updateHUD();
    }

    this._render();
    this.input.endFrame();
    this._rafId = requestAnimationFrame((ts) => this._loop(ts));
  }

  _processHotkeys() {
    if (this.input.wasPressed('KeyP') || this.input.wasPressed('Escape')) {
      this._togglePause();
    }
    if (this.input.wasPressed('KeyR')) {
      this.restartCurrentLevel();
    }
    if (this.input.wasPressed('KeyC')) {
      this._toggleCruise();
    }
    if (this.input.wasPressed('KeyK')) {
      this._toggleCraneMode();
    }
    if (this.input.wasPressed('KeyQ')) {
      this.cargo.rotateDraggedContainer();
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
    const inputSet = this.input.getControls(this.crane.enabled);
    const shipControls = inputSet.ship;
    const hasManualShip = shipControls.steerX !== 0 || shipControls.steerY !== 0 || shipControls.brake;

    if (hasManualShip && this.autoCruise) {
      // Allow seamless manual takeover when pressing WASD, Arrows, Space, or Touch
      this.autoCruise = false;
      this.btnCruise.textContent = 'AUTO-CRUISE: OFF';
      this.btnCruise.classList.remove('active');
    }

    const activeControls = this.autoCruise
      ? { steerX: 0.62, steerY: 0, brake: false }
      : shipControls;

    this.environment.update(dt, this.camera);
    this.ship.vx += this.environment.getWindForce() * dt * 0.45;
    this.obstacles.update(dt, this.environment.time, this.ship);

    const waveSlope = this.environment.getWaveSlope(this.ship.x);
    const stabilityResult = this.stability.update(
      dt,
      this.environment.time,
      this.cargo.deckContainers,
      this.sound,
      waveSlope,
      this.environment.waveScale,
      this.ship.vx,
      this.ship.isTurning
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
    this.crane.update(dt, inputSet.crane, this.renderer, this.camera, this.ship, this.environment);
    this.cargo.update(dt, this.camera, this.ship, this.environment, this.stability.stability);

    // Check ship collision with moving loading platforms, barrels, buoys & rocks
    const hit = this.obstacles.checkShipCollisions(this.ship, this.environment, this.particles);
    if (hit) {
      this.missions.notifyCollision();
      this.ship.hullHealth = Math.max(0, this.ship.hullHealth - hit.damage);
      this.missions.score = Math.max(0, this.missions.score - hit.scorePenalty);
      this.camera.addTrauma(0.62);
      this.sound.playCollisionImpact();
      this._showToast(`IMPACT: ${hit.label}! -${hit.damage}% HULL`, true);

      if (this.ship.hullHealth <= 0) {
        const cfg = this.missions.getLevelConfig();
        this._handleLevelFailed({
          levelId: cfg.id,
          levelName: cfg.name,
          reason: `Hull breached after colliding with ${hit.label.toLowerCase()}.`,
          cargoCount: this.cargo.deckContainers.length,
          requiredCargo: cfg.requiredCargo,
          stability: this.stability.stability,
          missionProgress: `${this.missions.getMissionDisplayNumber()} / ${this.missions.getTotalMissions()}`,
          totalScore: this.missions.score,
        });
        return;
      }
    }

    // Check narrow harbor dock walls & checkpoint gates
    const navResult = this.navigation.update(this.ship, this.environment, this.particles);
    if (navResult.wallHit) {
      this.missions.notifyCollision();
      this.ship.hullHealth = Math.max(0, this.ship.hullHealth - navResult.wallHit.damage);
      this.missions.score = Math.max(0, this.missions.score - navResult.wallHit.scorePenalty);
      this.camera.addTrauma(0.55);
      this.sound.playCollisionImpact();
      this._showToast(`DOCK WALL IMPACT! -${navResult.wallHit.damage}% HULL`, true);
    }
    if (navResult.clearedCheckpoint) {
      this.missions.score += 150;
      this.sound.playMissionComplete();
      this._showToast(`${navResult.clearedCheckpoint.label} CLEARED! +150 PTS`);
    }

    this._missionState = this.missions.update(dt, {
      ship: this.ship,
      controls: activeControls,
      autoCruise: this.autoCruise,
      cargoCount: this.cargo.deckContainers.length,
      stability: this.stability.stability,
      hullHealth: this.ship.hullHealth,
    });

    // Loop voyage gracefully in auto-cruise when reaching the far horizon
    if (this.autoCruise && this.ship.x > WORLD_CONFIG.width - 380) {
      this.ship.x = 320;
      this.camera.snapTo(this.ship.x);
      this.particles.clear();
    }

    this.particles.update(dt);
    this.confetti.update(dt);
    const inNarrow = this.navigation.isInNarrowChannel(this.ship.x);
    this.camera.update(this.ship.x, this.ship.vx, this.ship.visualFacing, dt, inNarrow);

    this._updateHUD();
  }

  _render() {
    const { renderer, camera, environment, ship, particles } = this;
    const levelCfg = this.missions.getLevelConfig();
    renderer.beginFrame();

    // Layers 1-4 (Sky, Clouds, Seagulls, Mountains, Fog, Distant Ships, Harbor Cranes & Containers)
    environment.renderBackLayers(renderer, camera);

    // Destination Target Delivery Port Terminal (or active waypoint pier in Level 2)
    const activePort = this.missions.getActivePortZone();
    environment.renderTargetPort(
      renderer,
      camera,
      activePort.zone,
      this.missions.dockTimer / 1.0,
      activePort.label
    );

    // Hero G0269 Cargo Ship, 2.5D depth-sorted obstacles/walls, crane rig, reflection & wakes
    environment.renderShipReflection(renderer, camera, ship);
    this.navigation.renderBackStructures(renderer, camera, environment, ship);
    this.obstacles.renderBackObstacles(renderer, camera, environment, ship);
    particles.renderBehindShip(renderer, camera);
    ship.render(renderer, camera, environment.time, this.cargo);
    this.crane.render(renderer, camera, ship, environment);
    this.cargo.renderFallingContainers(renderer, camera, ship.scale);
    this.obstacles.renderFrontObstacles(renderer, camera, environment, ship);
    this.navigation.renderFrontStructures(renderer, camera, environment, ship);
    particles.renderInFrontOfShip(renderer, camera);
    this.environment.renderWeatherOverlay(renderer);

    // Layer 5 (Foreground multi-frequency ocean waves, sunlight reflections, buoys & mist)
    environment.renderForegroundLayer(renderer, camera);

    // Canvas-space tutorial guidance overlays (drop target / port direction arrow)
    this._renderCanvasGuides(renderer);

    // Actively dragged container above the entire scene
    this.cargo.renderDraggedContainer(renderer, ship.scale);

    // Level completion confetti burst
    this.confetti.render(renderer);

    renderer.endFrame();

    if (this.showTelemetry) {
      this.telemetryFps.textContent = `${this.fps} FPS · ${this.frameMs.toFixed(1)} ms`;
      this.telemetryCamera.textContent = `CAM: ${Math.round(camera.x)} / ${WORLD_CONFIG.width}`;
      this.telemetryCulled.textContent = `DRAW OPS: ${renderer.drawCalls}`;
    }
  }

  _renderCanvasGuides(renderer) {
    if (this.state !== GameState.PLAYING) return;
    const { ctx, width } = renderer;
    const highlight = this._missionState.highlight;
    const pulse = 0.55 + 0.45 * Math.sin(this.environment.time * 5.2);

    if (highlight === 'deck') {
      const sx = this.camera.worldToScreenX(this.ship.x, 1.0);
      const sy = this.ship.y - 68 * this.ship.scale;
      ctx.save();
      ctx.globalAlpha = 0.55 + pulse * 0.45;
      ctx.fillStyle = '#34d399';
      ctx.font = '700 12px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('▼ DROP ON SHIP DECK ▼', sx, sy);
      ctx.restore();
    } else if (highlight === 'port' && this._missionState.portDistance > 260) {
      ctx.save();
      ctx.globalAlpha = 0.75 + pulse * 0.25;
      ctx.fillStyle = 'rgba(7, 22, 38, 0.85)';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      const bx = width - 190;
      const by = renderer.getHorizonY() - 18;
      ctx.fillRect(bx, by, 168, 30);
      ctx.strokeRect(bx, by, 168, 30);
      ctx.fillStyle = '#a7f3d0';
      ctx.font = '700 11px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`PORT ${this._missionState.portDistance}m ▶`, bx + 84, by + 19);
      ctx.restore();
    }
  }

  _clearAllHighlights() {
    this.controlsPill?.classList.remove('highlight-pulse');
    this.touchBar?.classList.remove('highlight-pulse');
    this.cargoStagingBar?.classList.remove('highlight-pulse');
    this.hudStabilityCard?.classList.remove('highlight-pulse');
    this.routeTrackCard?.classList.remove('highlight-pulse');
  }

  _updateMissionHUD() {
    const cfg = this.missions.getLevelConfig();
    const mission = this.missions.getCurrentMission();
    const total = this.missions.getTotalMissions();
    const currentNum = this.missions.getMissionDisplayNumber();

    if (this.hudScore) this.hudScore.textContent = String(this.missions.score);
    if (this.hudMission) this.hudMission.textContent = `${currentNum} / ${total}`;

    this.missionLevelTag.textContent = `LEVEL ${cfg.id} · ${cfg.name}`;
    this.missionTitle.textContent = mission.title;
    this.missionInstruction.textContent = mission.instruction;
    this.missionProgressFill.style.width = `${Math.round(this._missionState.progress * 100)}%`;

    if (this._missionState.dockHint) {
      this.missionDockHint.textContent = this._missionState.dockHint;
      this.missionDockHint.classList.remove('hidden');
    } else {
      this.missionDockHint.classList.add('hidden');
    }

    // Step dots (rebuild only when mission step or level changes)
    const dotKey = `${cfg.id}:${currentNum}:${total}:${this.missions.levelFinished}`;
    if (this._lastDotKey !== dotKey) {
      this._lastDotKey = dotKey;
      this.missionDots.innerHTML = '';
      for (let i = 0; i < total; i++) {
        const dot = document.createElement('span');
        dot.className = 'mission-dot';
        if (i < currentNum - 1 || this.missions.levelFinished) dot.classList.add('done');
        else if (i === currentNum - 1) dot.classList.add('active');
        this.missionDots.appendChild(dot);
      }
    }

    // Highlight active control target for the current mission
    this._clearAllHighlights();
    const hl = this._missionState.highlight;
    if (hl === 'controls') {
      this.controlsPill?.classList.add('highlight-pulse');
      this.touchBar?.classList.add('highlight-pulse');
    } else if (hl === 'staging') {
      this.cargoStagingBar?.classList.add('highlight-pulse');
    } else if (hl === 'stability') {
      this.hudStabilityCard?.classList.add('highlight-pulse');
    } else if (hl === 'port') {
      this.routeTrackCard?.classList.add('highlight-pulse');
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

    if (this.hudHealthText) {
      const hp = Math.max(0, Math.round(this.ship.hullHealth));
      this.hudHealthText.textContent = `${hp}%`;
      this.hudHealthBar.style.width = `${hp}%`;
      this.hudHealthBar.classList.toggle('warning', hp <= 60 && hp > 30);
      this.hudHealthBar.classList.toggle('critical', hp <= 30);
      this.hudHealthCard.classList.toggle('hit', this.ship.damageFlashTimer > 0);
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
    this._updateMissionHUD();
    this._updateTimerHUD();
  }

  _updateTimerHUD() {
    const rem = this.missions.timeRemaining;
    const limit = Math.max(1, this.missions.timeLimit);
    const pct = Math.max(0, Math.min(100, (rem / limit) * 100));

    if (this.hudTimerText) {
      if (rem < 10) {
        this.hudTimerText.textContent = `${rem.toFixed(1)} s`;
      } else {
        const whole = Math.ceil(rem);
        const mins = String(Math.floor(whole / 60)).padStart(2, '0');
        const secs = String(whole % 60).padStart(2, '0');
        this.hudTimerText.textContent = `${mins}:${secs}`;
      }
    }

    if (this.hudTimerBar) {
      this.hudTimerBar.style.width = `${pct.toFixed(1)}%`;
    }

    if (this.hudTimerCard) {
      this.hudTimerCard.classList.toggle('warn-30', rem <= 30 && rem > 15);
      this.hudTimerCard.classList.toggle('warn-15', rem <= 15 && rem > 5);
      this.hudTimerCard.classList.toggle('critical-5', rem <= 5);
    }

    if (this.timerVignette) {
      const showVignette = this.state === GameState.PLAYING && rem <= 15;
      this.timerVignette.classList.toggle('hidden', !showVignette);
      this.timerVignette.classList.toggle('critical-5', rem <= 5);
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
