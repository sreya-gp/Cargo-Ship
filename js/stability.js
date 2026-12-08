import { DECK_GRID } from './cargo.js';

/**
 * Computes real-time ship balance from container weights, positions, and stack height,
 * driving smooth tilt physics, instability oscillations, and loose-cargo breakaway triggers.
 */
export class StabilitySystem {
  constructor() {
    this.stability = 100; // 0..100%
    this.imbalance = 0;   // -1 (stern/left heavy) .. +1 (bow/right heavy)
    this.status = 'OPTIMAL';
    this.leanSide = 'LEVEL';

    this.tiltAngle = 0;
    this.tiltVel = 0;
    this.wobbleAngle = 0;
    this.totalListAngle = 0;

    this.criticalTimer = 0;
    this.warningCooldown = 0;
  }

  update(dt, time, deckContainers, soundSystem, waveSlope = 0, waveScale = 1, shipVx = 0, shipTurning = false) {
    this.warningCooldown = Math.max(0, this.warningCooldown - dt);

    // 1. Calculate torque and top-heavy factor from placed containers
    const deckCenter = (DECK_GRID.slots - 1) * 0.5; // 2.5
    let rawTorque = 0;
    let topHeavyLoad = 0;
    let totalWeight = 0;

    for (const c of deckContainers) {
      const slideSlots = (c.slideOffsetX || 0) / DECK_GRID.slotWidth;
      const centerSlot = c.slot + (c.span - 1) * 0.5 + slideSlots;
      const leverArm = centerSlot - deckCenter; // negative = stern/left, positive = bow/right
      const tierAmplifier = 1 + c.tier * 0.35;
      const catMult = c.torqueMult || 1.0;

      rawTorque += c.weight * leverArm * tierAmplifier * catMult;
      topHeavyLoad += c.weight * Math.max(0, c.tier - 1) * 0.38 * catMult;
      totalWeight += c.weight;
    }

    // Dynamic ocean wave movement + ship movement/turning inertia exert torque on vessel balance
    const waveImbalance = Math.sin(waveSlope) * (0.28 + 0.16 * waveScale);
    const movementImbalance = (shipVx / 210) * 0.08 + (shipTurning ? Math.sign(shipVx || 1) * 0.12 : 0);
    const maxSafeTorque = 190;
    const cargoImbalance = totalWeight > 0 ? rawTorque / maxSafeTorque : 0;
    const combinedImbalance =
      cargoImbalance +
      waveImbalance * (deckContainers.length > 0 ? 0.55 : 0.25) +
      movementImbalance * (deckContainers.length > 0 ? 0.6 : 0.2);
    this.imbalance = Math.max(-1, Math.min(1, combinedImbalance));

    const waveStabilityDrag = Math.abs(waveImbalance) * (10 + waveScale * 4);
    const topHeavyPenalty = Math.min(0.24, topHeavyLoad / 170);
    const stabilityFloat =
      (1 - Math.abs(this.imbalance) * 0.9 - topHeavyPenalty * 0.45) * 100 - waveStabilityDrag;
    this.stability = Math.max(0, Math.min(100, Math.round(stabilityFloat)));

    // 2. Update status & lean labels
    if (this.imbalance < -0.1) this.leanSide = 'STERN';
    else if (this.imbalance > 0.1) this.leanSide = 'BOW';
    else this.leanSide = 'LEVEL';

    if (this.stability >= 72) this.status = 'OPTIMAL';
    else if (this.stability >= 45) this.status = 'LISTING';
    else if (this.stability >= 25) this.status = 'UNSTABLE';
    else this.status = 'CRITICAL';

    // 3. Smooth spring-damper ship tilting animation + growing instability wobble
    const targetTilt = this.imbalance * 0.23; // up to ~13 deg list
    const springAccel = (targetTilt - this.tiltAngle) * 20 - this.tiltVel * 4.6;
    this.tiltVel += springAccel * dt;
    this.tiltAngle += this.tiltVel * dt;

    const instabilityFactor = Math.max(0, (68 - this.stability) / 68);
    const wobbleFreq = 2.6 + instabilityFactor * 3.8;
    const wobbleAmp = instabilityFactor * instabilityFactor * 0.048;
    this.wobbleAngle = Math.sin(time * wobbleFreq) * wobbleAmp;

    this.totalListAngle = this.tiltAngle + this.wobbleAngle;

    // 4. Warning audio cue when entering unstable/critical zone
    if (this.stability < 36 && this.warningCooldown <= 0 && deckContainers.length > 0) {
      soundSystem.playWarning(this.stability < 25);
      this.warningCooldown = this.stability < 25 ? 2.1 : 3.4;
    }

    // 5. Extreme imbalance countdown to trigger container breakaway
    if (this.stability <= 24 && deckContainers.length > 0) {
      this.criticalTimer += dt;
      const triggerInterval = this.stability <= 10 ? 0.45 : 0.85;
      if (this.criticalTimer >= triggerInterval) {
        this.criticalTimer = 0;
        return { shouldDropCargo: true, leanSign: Math.sign(this.imbalance || this.totalListAngle || 1) };
      }
    } else {
      this.criticalTimer = Math.max(0, this.criticalTimer - dt * 1.5);
    }

    return { shouldDropCargo: false, leanSign: 0 };
  }
}
