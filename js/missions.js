import { LEVEL_CONFIGS } from './config.js';

const STORAGE_KEY = 'g0269_unlocked_level';

const TUTORIAL_MISSIONS = [
  {
    id: 'MOVE_SHIP',
    title: '1. LEARN SHIP MOVEMENT',
    instruction: 'Steer MV G0269 using WASD or Arrow Keys along the channel.',
    highlight: 'controls',
    reward: 200,
  },
  {
    id: 'PICKUP_CONTAINER',
    title: '2. PICK UP A CONTAINER',
    instruction: 'Drag a colorful container from the Crane Staging Bay below.',
    highlight: 'staging',
    reward: 250,
  },
  {
    id: 'PLACE_CONTAINER',
    title: '3. PLACE A CONTAINER',
    instruction: 'Drop & snap the container onto an open green deck slot.',
    highlight: 'deck',
    reward: 250,
  },
  {
    id: 'BALANCE_CARGO',
    title: '4. BALANCE THE CARGO',
    instruction: 'Reach 80%+ Stability with at least 4 containers loaded.',
    highlight: 'stability',
    reward: 350,
  },
  {
    id: 'DELIVER_CARGO',
    title: '5. DELIVER TO TARGET PORT',
    instruction: 'Deliver 4+ balanced containers to Target Port (5310m) before time expires!',
    highlight: 'port',
    reward: 500,
  },
];

/**
 * Full-screen canvas confetti celebration emitter for level completion.
 */
export class ConfettiSystem {
  constructor() {
    this.pieces = [];
    this.colors = ['#fbbf24', '#38bdf8', '#34d399', '#f43f5e', '#a78bfa', '#fb923c', '#f8fafc'];
  }

  clear() {
    this.pieces = [];
  }

  spawnBurst(width, height, count = 130) {
    for (let i = 0; i < count; i++) {
      const fromLeft = i % 2 === 0;
      const originX = fromLeft ? width * (0.15 + Math.random() * 0.25) : width * (0.6 + Math.random() * 0.25);
      const originY = height * (0.55 + Math.random() * 0.2);
      const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.3;
      const speed = 260 + Math.random() * 440;

      this.pieces.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        w: 6 + Math.random() * 7,
        h: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 11,
        flutterPhase: Math.random() * Math.PI * 2,
        color: this.colors[i % this.colors.length],
        life: 0,
        maxLife: 3.4 + Math.random() * 1.4,
      });
    }
  }

  update(dt) {
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const p = this.pieces[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.pieces.splice(i, 1);
        continue;
      }
      p.vy += 320 * dt;
      p.vx *= Math.pow(0.45, dt);
      p.x += p.vx * dt + Math.sin(p.life * 5 + p.flutterPhase) * 28 * dt;
      p.y += p.vy * dt;
      p.rot += p.rotSpeed * dt;
    }
  }

  render(renderer) {
    if (this.pieces.length === 0) return;
    const { ctx } = renderer;

    for (const p of this.pieces) {
      const alpha = Math.max(0, 1 - Math.max(0, p.life - (p.maxLife - 0.8)) / 0.8);
      const scaleY = 0.35 + 0.65 * Math.abs(Math.cos(p.life * 7 + p.flutterPhase));

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, scaleY);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
      ctx.restore();
      renderer.countDraw();
    }
  }
}

/**
 * Manages Level 1 Training Harbor's 5 tutorial missions, score, UI highlights, and Level 2 unlock.
 */
export class MissionSystem {
  constructor(soundSystem, onToast, onLevelComplete, onLevelFailed = null) {
    this.sound = soundSystem;
    this.onToast = onToast;
    this.onLevelComplete = onLevelComplete;
    this.onLevelFailed = onLevelFailed;

    this.currentLevel = 1;
    this.unlockedLevel = this._loadUnlockedLevel();
    this.score = 0;

    this.timeLimit = 120;
    this.timeRemaining = 120;
    this.warn30Fired = false;
    this.warn15Fired = false;
    this.warn5Fired = false;
    this.lastTickSecond = 6;

    this.missionIndex = 0;
    this.manualDistance = 0;
    this.prevShipX = 0;
    this.pickedUpCount = 0;
    this.placedCount = 0;
    this.holdTimer = 0;
    this.dockTimer = 0;
    this.levelFinished = false;
  }

  _loadUnlockedLevel() {
    try {
      const raw = Number(localStorage.getItem(STORAGE_KEY));
      return raw >= 2 ? 2 : 1;
    } catch {
      return 1;
    }
  }

  _saveUnlockedLevel(level) {
    try {
      localStorage.setItem(STORAGE_KEY, String(level));
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }

  getLevelConfig() {
    return LEVEL_CONFIGS[this.currentLevel] || LEVEL_CONFIGS[1];
  }

  startLevel(levelId, shipStartX, resetScore = false) {
    this.currentLevel = levelId === 2 && this.unlockedLevel >= 2 ? 2 : 1;
    const cfg = this.getLevelConfig();
    if (resetScore) {
      this.score = 0;
    }

    this.timeLimit = cfg.timeLimit;
    this.timeRemaining = cfg.timeLimit;
    this.warn30Fired = false;
    this.warn15Fired = false;
    this.warn5Fired = false;
    this.lastTickSecond = 6;

    this.missionIndex = 0;
    this.manualDistance = 0;
    this.prevShipX = shipStartX;
    this.pickedUpCount = 0;
    this.placedCount = 0;
    this.holdTimer = 0;
    this.dockTimer = 0;
    this.levelFinished = false;
  }

  getCurrentMission() {
    if (this.currentLevel === 1) {
      return TUTORIAL_MISSIONS[Math.min(this.missionIndex, TUTORIAL_MISSIONS.length - 1)];
    }
    return {
      id: 'OPEN_SEA_DELIVERY',
      title: 'OPEN SEA HAUL',
      instruction: 'Deliver 5+ containers safely to East Terminal (6400m) with 65%+ stability.',
      highlight: 'port',
      reward: 1200,
    };
  }

  getTotalMissions() {
    return this.currentLevel === 1 ? TUTORIAL_MISSIONS.length : 1;
  }

  getMissionDisplayNumber() {
    return this.currentLevel === 1 ? Math.min(this.missionIndex + 1, TUTORIAL_MISSIONS.length) : 1;
  }

  notifyContainerPickedUp() {
    this.pickedUpCount += 1;
    if (this.currentLevel === 1 && this.getCurrentMission().id === 'PICKUP_CONTAINER') {
      this._advanceTutorialMission();
    }
  }

  notifyContainerPlaced() {
    this.placedCount += 1;
    this.score += 75;
    if (this.currentLevel === 1 && this.getCurrentMission().id === 'PLACE_CONTAINER') {
      this._advanceTutorialMission();
    }
  }

  _advanceTutorialMission() {
    const completed = TUTORIAL_MISSIONS[this.missionIndex];
    this.score += completed.reward;
    this.holdTimer = 0;
    this.dockTimer = 0;
    this.sound.playMissionComplete();
    this.onToast(`MISSION COMPLETE: +${completed.reward} PTS`);

    if (this.missionIndex + 1 < TUTORIAL_MISSIONS.length) {
      this.missionIndex += 1;
    }
  }

  /**
   * Evaluates live mission progression, docking checks, and returns UI state.
   */
  update(dt, { ship, controls, autoCruise, cargoCount, stability }) {
    if (this.levelFinished) {
      return { progress: 1, highlight: null, dockHint: '', warningStage: 0 };
    }

    const cfg = this.getLevelConfig();

    // Update countdown clock & 30s / 15s / 5s warning thresholds
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining <= 30 && !this.warn30Fired) {
      this.warn30Fired = true;
      this.sound.playTimeWarning(30);
      this.onToast('⚠ 30 SECONDS REMAINING!', true);
    }
    if (this.timeRemaining <= 15 && !this.warn15Fired) {
      this.warn15Fired = true;
      this.sound.playTimeWarning(15);
      this.onToast('⚠ 15 SECONDS LEFT! HEAD TO PORT!', true);
    }
    if (this.timeRemaining <= 5 && !this.warn5Fired) {
      this.warn5Fired = true;
      this.onToast('🚨 FINAL 5 SECONDS!', true);
    }
    if (this.timeRemaining <= 5 && this.timeRemaining > 0) {
      const wholeSec = Math.ceil(this.timeRemaining);
      if (wholeSec < this.lastTickSecond) {
        this.lastTickSecond = wholeSec;
        this.sound.playCountdownTick();
      }
    }

    if (this.timeRemaining <= 0) {
      this._failLevel(cargoCount, stability);
      return { progress: 0, highlight: null, dockHint: '', warningStage: 3 };
    }

    const mission = this.getCurrentMission();
    let progress = 0;
    let dockHint = '';

    // Track manual movement distance for Mission 1
    const dx = Math.abs(ship.x - this.prevShipX);
    this.prevShipX = ship.x;

    if (mission.id === 'MOVE_SHIP') {
      const movingManually = !autoCruise && (controls.steerX !== 0 || controls.steerY !== 0 || Math.abs(ship.vx) > 20);
      if (movingManually) {
        this.manualDistance += dx;
      }
      progress = Math.min(1, this.manualDistance / 220);
      if (this.manualDistance >= 220) {
        this._advanceTutorialMission();
      }
    } else if (mission.id === 'PICKUP_CONTAINER') {
      progress = 0.1;
    } else if (mission.id === 'PLACE_CONTAINER') {
      progress = 0.35;
    } else if (mission.id === 'BALANCE_CARGO') {
      const ok = stability >= 80 && cargoCount >= 4;
      if (ok) {
        this.holdTimer += dt;
        progress = Math.min(1, this.holdTimer / 1.35);
        if (this.holdTimer >= 1.35) {
          this._advanceTutorialMission();
        }
      } else {
        this.holdTimer = Math.max(0, this.holdTimer - dt);
        progress = Math.min(0.85, (stability / 80) * 0.7 + Math.min(cargoCount, 4) * 0.05);
      }
    } else if (mission.id === 'DELIVER_CARGO' || mission.id === 'OPEN_SEA_DELIVERY') {
      const { startX, endX, dockX } = cfg.portZone;
      const dist = Math.max(0, dockX - ship.x);
      const totalSpan = Math.max(1, dockX - cfg.startX);
      progress = Math.max(0, Math.min(1, 1 - dist / totalSpan));

      const inPortZone = ship.x >= startX && ship.x <= endX;
      const safeSpeed = Math.abs(ship.vx) <= 58;
      const minCargo = cfg.requiredCargo;
      const minStab = cfg.minStability;

      if (inPortZone) {
        if (cargoCount < minCargo) {
          dockHint = `NEED ${minCargo}+ CONTAINERS TO DELIVER`;
        } else if (stability < minStab) {
          dockHint = `STABILIZE CARGO ABOVE ${minStab}%!`;
        } else if (!safeSpeed) {
          dockHint = 'SLOW DOWN TO DOCK! (HOLD SPACE)';
        } else {
          this.dockTimer += dt;
          progress = 1;
          dockHint = `SECURING MOORING LINES... ${Math.round((this.dockTimer / 1.0) * 100)}%`;
          if (this.dockTimer >= 1.0) {
            this._finishLevel(cargoCount, stability);
          }
        }
      } else {
        this.dockTimer = Math.max(0, this.dockTimer - dt * 1.5);
      }
    }

    let warningStage = 0;
    if (this.timeRemaining <= 5) warningStage = 3;
    else if (this.timeRemaining <= 15) warningStage = 2;
    else if (this.timeRemaining <= 30) warningStage = 1;

    return {
      progress,
      highlight: mission.highlight,
      dockHint,
      portDistance: Math.max(0, Math.round(cfg.portZone.dockX - ship.x)),
      warningStage,
    };
  }

  _failLevel(cargoCount, stability) {
    this.levelFinished = true;
    const cfg = this.getLevelConfig();
    if (this.onLevelFailed) {
      this.onLevelFailed({
        levelId: this.currentLevel,
        levelName: cfg.name,
        reason: 'Countdown expired before all balanced containers reached port.',
        cargoCount,
        requiredCargo: cfg.requiredCargo,
        stability,
        missionProgress: `${this.getMissionDisplayNumber()} / ${this.getTotalMissions()}`,
        totalScore: this.score,
      });
    }
  }

  _finishLevel(cargoCount, stability) {
    this.levelFinished = true;
    const mission = this.getCurrentMission();
    const cargoBonus = cargoCount * 90;
    const stabilityBonus = Math.round(stability * 4);
    const speedBonus =
      Math.round(this.timeRemaining * 14) +
      (this.timeRemaining >= this.timeLimit * 0.4
        ? 300
        : this.timeRemaining >= this.timeLimit * 0.2
          ? 150
          : 0);

    this.score += mission.reward + cargoBonus + stabilityBonus + speedBonus;

    let stars = 1;
    if (stability >= 65 && this.timeRemaining >= 10) stars = 2;
    if (stability >= 80 && cargoCount >= 4 && this.timeRemaining >= this.timeLimit * 0.22) stars = 3;

    let unlockedNew = false;
    if (this.currentLevel === 1 && this.unlockedLevel < 2) {
      this.unlockedLevel = 2;
      this._saveUnlockedLevel(2);
      unlockedNew = true;
    }

    if (this.onLevelComplete) {
      this.onLevelComplete({
        levelId: this.currentLevel,
        levelName: this.getLevelConfig().name,
        stars,
        cargoCount,
        stability,
        timeRemaining: this.timeRemaining,
        speedBonus,
        cargoBonus,
        stabilityBonus,
        totalScore: this.score,
        unlockedLevel2: unlockedNew || this.unlockedLevel >= 2,
      });
    }
  }
}
