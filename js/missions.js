import { LEVEL_CONFIGS } from './config.js';

export const CARGO_ORDERS = Object.freeze([
  {
    id: 'order_standard',
    title: 'Standard Harbor Freight',
    cargoTypes: ['LIGHT', 'MEDIUM'],
    requiredCargo: 4,
    maxWeight: 180,
    restriction: 'Balanced deck load',
    deliveryDock: 'Pier A — East Terminal',
    timeLimit: 120,
    minStability: 75,
    reward: 350,
  },
  {
    id: 'order_heavy',
    title: 'Heavy Industrial Machinery',
    cargoTypes: ['MEDIUM', 'HEAVY'],
    requiredCargo: 6,
    maxWeight: 290,
    restriction: 'HEAVY max tier 2',
    deliveryDock: 'Pier B — Foundry Dock',
    timeLimit: 135,
    minStability: 72,
    reward: 650,
  },
  {
    id: 'order_fragile',
    title: 'Priority Fragile Electronics',
    cargoTypes: ['LIGHT', 'FRAGILE'],
    requiredCargo: 5,
    maxWeight: 150,
    restriction: 'Do not stack on FRAGILE',
    deliveryDock: 'Pier C — Logistics Hub',
    timeLimit: 105,
    minStability: 80,
    reward: 850,
  },
]);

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

const UNSTABLE_WATERS_MISSIONS = [
  {
    id: 'L2_DELIVERY_1',
    title: '1. HARBOR RELAY DELIVERY',
    instruction: 'Load 4+ containers (70%+ stability) & dock at Pier Alpha (2130m).',
    highlight: 'port',
    reward: 400,
    timeBonusAdd: 25,
    requiredCargo: 4,
    minStability: 70,
    waveScale: 1.32,
    portLabel: 'PIER ALPHA',
    portZone: { startX: 1960, endX: 2300, dockX: 2130 },
  },
  {
    id: 'L2_DELIVERY_2',
    title: '2. CROSS-SWELL HAUL',
    instruction: 'Stack 5+ containers (72%+ stability) through swells to Pier Bravo (3850m).',
    highlight: 'port',
    reward: 650,
    timeBonusAdd: 30,
    requiredCargo: 5,
    minStability: 72,
    waveScale: 1.62,
    portLabel: 'PIER BRAVO',
    portZone: { startX: 3680, endX: 4020, dockX: 3850 },
  },
  {
    id: 'L2_DELIVERY_3',
    title: '3. HIGH-STACK STORM RUN',
    instruction: 'Balance 6+ stacked containers (74%+ stability) to Breakwater (5310m).',
    highlight: 'port',
    reward: 900,
    timeBonusAdd: 28,
    requiredCargo: 6,
    minStability: 74,
    waveScale: 1.88,
    portLabel: 'BREAKWATER',
    portZone: { startX: 5140, endX: 5480, dockX: 5310 },
  },
  {
    id: 'L2_FINAL_HARBOR',
    title: '4. FINAL HARBOR NAVIGATION',
    instruction: 'Thread the moving platform gauntlet & dock cleanly at Grand Terminal (6610m)!',
    highlight: 'port',
    reward: 1200,
    timeBonusAdd: 0,
    requiredCargo: 6,
    minStability: 68,
    waveScale: 2.08,
    portLabel: 'GRAND TERMINAL',
    portZone: { startX: 6380, endX: 6840, dockX: 6610 },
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
 * Manages missions across Level 1 (Training Harbor), Level 2 (Unstable Waters Challenge),
 * and Level 3 (Storm Fleet Horizon), plus medals, statistics, and level unlocks.
 */
export class MissionSystem {
  constructor(soundSystem, onToast, onLevelComplete, onLevelFailed = null, onWaveScaleChange = null) {
    this.sound = soundSystem;
    this.onToast = onToast;
    this.onLevelComplete = onLevelComplete;
    this.onLevelFailed = onLevelFailed;
    this.onWaveScaleChange = onWaveScaleChange;

    this.currentLevel = 1;
    this.activeOrder = CARGO_ORDERS[0];
    this.unlockedLevel = this._loadUnlockedLevel();
    this.score = 0;

    this.timeLimit = 120;
    this.timeRemaining = 120;
    this.elapsedTime = 0;
    this.warn30Fired = false;
    this.warn15Fired = false;
    this.warn5Fired = false;
    this.lastTickSecond = 6;

    this.missionIndex = 0;
    this.manualDistance = 0;
    this.prevShipX = 0;
    this.pickedUpCount = 0;
    this.placedCount = 0;
    this.collisionsCount = 0;
    this.stabilitySum = 0;
    this.stabilitySamples = 0;
    this.holdTimer = 0;
    this.dockTimer = 0;
    this.levelFinished = false;
  }

  _loadUnlockedLevel() {
    try {
      const raw = Number(localStorage.getItem(STORAGE_KEY));
      if (raw >= 5) return 5;
      if (raw >= 4) return 4;
      if (raw >= 3) return 3;
      if (raw >= 2) return 2;
      return 1;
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

  selectCargoOrder(orderId) {
    const found = CARGO_ORDERS.find((o) => o.id === orderId);
    if (found) this.activeOrder = found;
    return this.activeOrder;
  }

  getActiveOrder() {
    return this.activeOrder;
  }

  getLevelConfig() {
    return LEVEL_CONFIGS[this.currentLevel] || LEVEL_CONFIGS[1];
  }

  startLevel(levelId, shipStartX, resetScore = false) {
    this.currentLevel = Math.min(this.unlockedLevel, Math.max(1, levelId));
    const cfg = this.getLevelConfig();
    if (resetScore) {
      this.score = 0;
    }

    this.timeLimit = cfg.timeLimit;
    this.timeRemaining = cfg.timeLimit;
    this.elapsedTime = 0;
    this._syncWarningFlags();

    this.missionIndex = 0;
    this.manualDistance = 0;
    this.prevShipX = shipStartX;
    this.pickedUpCount = 0;
    this.placedCount = 0;
    this.collisionsCount = 0;
    this.stabilitySum = 0;
    this.stabilitySamples = 0;
    this.holdTimer = 0;
    this.dockTimer = 0;
    this.levelFinished = false;
  }

  _syncWarningFlags() {
    this.warn30Fired = this.timeRemaining <= 30;
    this.warn15Fired = this.timeRemaining <= 15;
    this.warn5Fired = this.timeRemaining <= 5;
    this.lastTickSecond = Math.min(11, Math.ceil(this.timeRemaining) + 1);
  }

  getCurrentMission() {
    if (this.currentLevel === 1) {
      return TUTORIAL_MISSIONS[Math.min(this.missionIndex, TUTORIAL_MISSIONS.length - 1)];
    }
    if (this.currentLevel === 2) {
      return UNSTABLE_WATERS_MISSIONS[Math.min(this.missionIndex, UNSTABLE_WATERS_MISSIONS.length - 1)];
    }
    return {
      id: 'L3_STORM_DELIVERY',
      title: 'STORM FLEET DELIVERY',
      instruction: 'Deliver 6+ balanced containers (70%+ stability) to Storm Terminal (6600m)!',
      highlight: 'port',
      reward: 1800,
      requiredCargo: 6,
      minStability: 70,
      portLabel: 'STORM TERMINAL',
      portZone: LEVEL_CONFIGS[3].portZone,
    };
  }

  getActivePortZone() {
    const m = this.getCurrentMission();
    if (m.portZone) {
      return { zone: m.portZone, label: m.portLabel || 'TARGET PORT' };
    }
    const cfg = this.getLevelConfig();
    return { zone: cfg.portZone, label: 'TARGET PORT' };
  }

  getTotalMissions() {
    if (this.currentLevel === 1) return TUTORIAL_MISSIONS.length;
    if (this.currentLevel === 2) return UNSTABLE_WATERS_MISSIONS.length;
    return 1;
  }

  getMissionDisplayNumber() {
    return Math.min(this.missionIndex + 1, this.getTotalMissions());
  }

  notifyCollision() {
    this.collisionsCount += 1;
  }

  notifyContainerPickedUp() {
    this.pickedUpCount += 1;
    if (this.currentLevel === 1 && this.getCurrentMission().id === 'PICKUP_CONTAINER') {
      this._advanceMission();
    }
  }

  notifyContainerPlaced() {
    this.placedCount += 1;
    this.score += 75;
    if (this.currentLevel === 1 && this.getCurrentMission().id === 'PLACE_CONTAINER') {
      this._advanceMission();
    }
  }

  _advanceMission() {
    const list = this.currentLevel === 1 ? TUTORIAL_MISSIONS : UNSTABLE_WATERS_MISSIONS;
    const completed = list[this.missionIndex];
    this.score += completed.reward;
    this.holdTimer = 0;
    this.dockTimer = 0;

    if (completed.timeBonusAdd) {
      this.timeRemaining += completed.timeBonusAdd;
      this.timeLimit = Math.max(this.timeLimit, this.timeRemaining);
      this._syncWarningFlags();
      this.onToast(`${completed.portLabel} CLEARED! +${completed.reward} PTS · +${completed.timeBonusAdd}s`);
    } else {
      this.onToast(`MISSION COMPLETE: +${completed.reward} PTS`);
    }

    this.sound.playMissionComplete();

    if (this.missionIndex + 1 < list.length) {
      this.missionIndex += 1;
      const next = list[this.missionIndex];
      if (next.waveScale && this.onWaveScaleChange) {
        this.onWaveScaleChange(next.waveScale);
      }
    }
  }

  /**
   * Evaluates live mission progression, countdown warnings, docking checks, and returns UI state.
   */
  update(dt, { ship, controls, autoCruise, cargoCount, stability, hullHealth }) {
    if (this.levelFinished) {
      return { progress: 1, highlight: null, dockHint: '', warningStage: 0 };
    }

    const cfg = this.getLevelConfig();
    this.elapsedTime += dt;
    this.stabilitySum += stability;
    this.stabilitySamples += 1;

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
    if (this.timeRemaining <= 10 && this.timeRemaining > 0) {
      const wholeSec = Math.ceil(this.timeRemaining);
      if (wholeSec < this.lastTickSecond) {
        this.lastTickSecond = wholeSec;
        this.sound.playCountdownTick();
      }
    }

    if (this.timeRemaining <= 0) {
      this._failLevel(cargoCount, stability, hullHealth);
      return { progress: 0, highlight: null, dockHint: '', warningStage: 3 };
    }

    const mission = this.getCurrentMission();
    let progress = 0;
    let dockHint = '';

    const dx = Math.abs(ship.x - this.prevShipX);
    this.prevShipX = ship.x;

    if (mission.id === 'MOVE_SHIP') {
      const movingManually = !autoCruise && (controls.steerX !== 0 || controls.steerY !== 0 || Math.abs(ship.vx) > 20);
      if (movingManually) {
        this.manualDistance += dx;
      }
      progress = Math.min(1, this.manualDistance / 220);
      if (this.manualDistance >= 220) {
        this._advanceMission();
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
          this._advanceMission();
        }
      } else {
        this.holdTimer = Math.max(0, this.holdTimer - dt);
        progress = Math.min(0.85, (stability / 80) * 0.7 + Math.min(cargoCount, 4) * 0.05);
      }
    } else {
      // Delivery / Final Harbor Navigation mission
      const portInfo = this.getActivePortZone();
      const { startX, endX, dockX } = portInfo.zone;
      const prevDockX =
        this.currentLevel === 2 && this.missionIndex > 0
          ? UNSTABLE_WATERS_MISSIONS[this.missionIndex - 1].portZone.dockX
          : cfg.startX;

      const dist = Math.max(0, dockX - ship.x);
      const totalSpan = Math.max(1, dockX - prevDockX);
      progress = Math.max(0, Math.min(1, 1 - dist / totalSpan));

      const inPortZone = ship.x >= startX && ship.x <= endX;
      const safeSpeed = Math.abs(ship.vx) <= (mission.id === 'L2_FINAL_HARBOR' ? 52 : 58);
      const minCargo = mission.requiredCargo ?? cfg.requiredCargo;
      const minStab = mission.minStability ?? cfg.minStability;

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
            if (this.currentLevel === 2 && this.missionIndex + 1 < UNSTABLE_WATERS_MISSIONS.length) {
              this._advanceMission();
            } else {
              this._finishLevel(cargoCount, stability, hullHealth);
            }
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

    const activePort = this.getActivePortZone();
    return {
      progress,
      highlight: mission.highlight,
      dockHint,
      portDistance: Math.max(0, Math.round(activePort.zone.dockX - ship.x)),
      warningStage,
    };
  }

  _failLevel(cargoCount, stability, hullHealth) {
    this.levelFinished = true;
    const cfg = this.getLevelConfig();
    const mission = this.getCurrentMission();
    if (this.onLevelFailed) {
      this.onLevelFailed({
        levelId: this.currentLevel,
        levelName: cfg.name,
        reason: 'Countdown expired before all balanced containers reached port.',
        cargoCount,
        requiredCargo: mission.requiredCargo ?? cfg.requiredCargo,
        stability,
        hullHealth,
        missionProgress: `${this.getMissionDisplayNumber()} / ${this.getTotalMissions()}`,
        totalScore: this.score,
      });
    }
  }

  _finishLevel(cargoCount, stability, hullHealth) {
    this.levelFinished = true;
    const mission = this.getCurrentMission();
    const avgStability = this.stabilitySamples > 0 ? Math.round(this.stabilitySum / this.stabilitySamples) : stability;

    const cargoBonus = cargoCount * 90;
    const stabilityBonus = Math.round(avgStability * 4);
    const speedBonus =
      Math.round(this.timeRemaining * 14) +
      (this.timeRemaining >= this.timeLimit * 0.35
        ? 300
        : this.timeRemaining >= this.timeLimit * 0.18
          ? 150
          : 0);

    let stars = 1;
    if (avgStability >= 68 && hullHealth >= 60 && this.timeRemaining >= 10) stars = 2;
    if (avgStability >= 78 && hullHealth >= 80 && cargoCount >= 4 && this.timeRemaining >= 18) stars = 3;

    // Medal & Reward tier
    let medal = { tier: 'BRONZE', label: '🥉 BRONZE HELMSMAN MEDAL', reward: 150 };
    if (stars === 3 && this.collisionsCount <= 1 && hullHealth >= 85) {
      medal = { tier: 'GOLD', label: '🥇 GOLD ADMIRAL MEDAL', reward: 500 };
    } else if (stars >= 2 && hullHealth >= 60) {
      medal = { tier: 'SILVER', label: '🥈 SILVER CAPTAIN MEDAL', reward: 300 };
    }

    const noDamageBonus = this.collisionsCount === 0 && hullHealth >= 100 ? 250 : 0;
    this.score += mission.reward + cargoBonus + stabilityBonus + speedBonus + medal.reward + noDamageBonus;

    let unlockedLevel = this.unlockedLevel;
    let unlockText = '';
    if (this.currentLevel === 1 && this.unlockedLevel < 2) {
      this.unlockedLevel = 2;
      this._saveUnlockedLevel(2);
      unlockedLevel = 2;
      unlockText = '🔓 LEVEL 2 UNLOCKED: UNSTABLE WATERS CHALLENGE';
    } else if (this.currentLevel === 2 && this.unlockedLevel < 3) {
      this.unlockedLevel = 3;
      this._saveUnlockedLevel(3);
      unlockedLevel = 3;
      unlockText = '🔓 LEVEL 3 UNLOCKED: INDUSTRIAL CARGO HARBOR';
    } else if (this.currentLevel === 3 && this.unlockedLevel < 4) {
      this.unlockedLevel = 4;
      this._saveUnlockedLevel(4);
      unlockedLevel = 4;
      unlockText = '🔓 LEVEL 4 UNLOCKED: FINAL STORM SURVIVAL';
    } else if (this.currentLevel === 4 && this.unlockedLevel < 5) {
      this.unlockedLevel = 5;
      this._saveUnlockedLevel(5);
      unlockedLevel = 5;
      unlockText = '🔓 LEVEL 5 UNLOCKED: LEGENDARY FLEET COMMAND';
    }

    const accuracy = Math.max(0, Math.min(100, Math.round(100 - this.collisionsCount * 12)));
    const cargoSafety = Math.max(0, Math.min(100, Math.round((avgStability * 0.55) + (hullHealth * 0.45))));

    if (this.onLevelComplete) {
      this.onLevelComplete({
        levelId: this.currentLevel,
        levelName: this.getLevelConfig().name,
        stars,
        medal,
        missionsCleared: `${this.getTotalMissions()} / ${this.getTotalMissions()}`,
        cargoCount,
        stability,
        avgStability,
        accuracy,
        cargoSafety,
        hullHealth: Math.round(hullHealth),
        collisionsCount: this.collisionsCount,
        elapsedTime: this.elapsedTime,
        timeRemaining: this.timeRemaining,
        speedBonus,
        cargoBonus,
        stabilityBonus,
        medalReward: medal.reward,
        totalScore: this.score,
        unlockedLevel,
        unlockText,
      });
    }
  }
}
