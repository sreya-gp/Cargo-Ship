import { PALETTE } from './config.js';

export const DECK_GRID = Object.freeze({
  slots: 6,
  maxTiers: 4,
  slotWidth: 30,
  originX: -68, // Left edge of slot 0 on MV G0269 deck
  deckY: -12,   // Baseline Y of tier 0 bottom on ship hull
});

export const CONTAINER_SPECS = Object.freeze({
  1: { span: 1, width: 28, height: 14, weight: 12, label: '20ft' },
  2: { span: 2, width: 58, height: 15, weight: 24, label: '40ft' },
  3: { span: 3, width: 88, height: 17, weight: 36, label: '60ft' },
});

let nextContainerUid = 1;

/**
 * Manages ship cargo deck occupancy, multi-size container rendering,
 * drag-and-drop snapping, overlap prevention, and stacking animations.
 */
export class CargoContainerSystem {
  constructor(soundSystem, particles, onStatusMessage = null) {
    this.sound = soundSystem;
    this.particles = particles;
    this.onStatusMessage = onStatusMessage;

    this.deckContainers = [];
    this.fallingContainers = [];
    this.stagingBay = [];
    this.dragState = null;
    this.hoverPreview = null;
    this.instabilityRatio = 0;

    this.trayRoot = document.getElementById('cargo-staging-items');
    this.trayPanel = document.getElementById('cargo-staging-bar');
    this.onPickup = null;
    this.onPlace = null;

    this.resetForLevel(1);
  }

  resetForLevel(levelId = 1) {
    this.deckContainers = [];
    this.fallingContainers = [];
    this.dragState = null;
    this.hoverPreview = null;
    this.stagingBay = [];

    if (levelId === 1) {
      // Unbalanced starter load (~66% stability) so Mission 4 teaches balancing
      this._placeImmediate(0, 0, 2, PALETTE.containerColors[0]); // 40ft left
      this._placeImmediate(0, 1, 2, PALETTE.containerColors[3]); // 40ft left tier 1
      this._placeImmediate(3, 0, 1, PALETTE.containerColors[1]); // 20ft right
    } else {
      this._placeImmediate(2, 0, 2, PALETTE.containerColors[2]);
      this._placeImmediate(4, 0, 1, PALETTE.containerColors[4]);
    }
    this._refillStagingBay();
  }
    // Starter colorful multi-size cargo manifest on MV G0269
    this._placeImmediate(0, 0, 2, PALETTE.containerColors[0]); // 40ft Crimson
    this._placeImmediate(2, 0, 1, PALETTE.containerColors[1]); // 20ft Blue
    this._placeImmediate(3, 0, 3, PALETTE.containerColors[2]); // 60ft Amber
    this._placeImmediate(0, 1, 2, PALETTE.containerColors[3]); // 40ft Emerald on tier 1
    this._placeImmediate(3, 1, 2, PALETTE.containerColors[4]); // 40ft Violet on tier 1
  }

  _placeImmediate(slot, tier, span, color) {
    const spec = CONTAINER_SPECS[span];
    this.deckContainers.push({
      uid: nextContainerUid++,
      slot,
      tier,
      span,
      width: spec.width,
      height: spec.height,
      weight: spec.weight,
      label: spec.label,
      color,
      animYOffset: 0,
      animVy: 0,
      scalePulse: 0,
      shakeTimer: 0,
    });
  }

  _refillStagingBay() {
    const needed = 5 - this.stagingBay.length;
    const spanChoices = [1, 2, 1, 3, 2];
    for (let i = 0; i < needed; i++) {
      const span = spanChoices[(nextContainerUid + i) % spanChoices.length];
      const spec = CONTAINER_SPECS[span];
      const color = PALETTE.containerColors[(nextContainerUid * 2 + i) % PALETTE.containerColors.length];
      this.stagingBay.push({
        uid: nextContainerUid++,
        span,
        width: spec.width,
        height: spec.height,
        weight: spec.weight,
        label: spec.label,
        color,
      });
    }
    this.renderStagingTray();
  }

  restockBay() {
    this.stagingBay = [];
    this._refillStagingBay();
    this.sound.playPickup();
    this._notify('DOCK STAGING BAY RESTOCKED');
  }

  clearDeck() {
    this.deckContainers = [];
    this.fallingContainers = [];
    this.sound.playInvalid();
    this._notify('CARGO DECK CLEARED');
  }

  /**
   * Detaches the highest/outermost container on the leaning side to slide & fall overboard.
   */
  triggerUnstableSlide(leanSign, ship) {
    if (this.deckContainers.length === 0) return;

    const deckCenter = (DECK_GRID.slots - 1) * 0.5;
    let bestIdx = -1;
    let bestScore = -Infinity;

    for (let i = 0; i < this.deckContainers.length; i++) {
      const c = this.deckContainers[i];
      if (this.hasContainerAbove(c)) continue; // Only exposed top containers break loose first
      const centerSlot = c.slot + (c.span - 1) * 0.5;
      const sideScore = (centerSlot - deckCenter) * leanSign;
      const score = c.tier * 4 + sideScore;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    if (bestIdx === -1) return;

    const [c] = this.deckContainers.splice(bestIdx, 1);
    const rect = this.getContainerLocalRect(c);

    // Emit twist-lock snap sparks
    const breakWorld = this.shipLocalToWorld(rect.x + rect.w * 0.5, rect.y + rect.h, ship);
    this._emitPlaceBurst(breakWorld.x, breakWorld.y, '#fb7185', c.span);

    this.sound.playSlideBreak();
    this._notify(`CRITICAL LIST! ${c.label} BREAKING LOOSE!`, true);

    this.fallingContainers.push({
      uid: c.uid,
      label: c.label,
      color: c.color,
      weight: c.weight,
      span: c.span,
      width: rect.w,
      height: rect.h,
      phase: 'sliding', // 'sliding' -> 'falling' -> 'sinking'
      localX: rect.x,
      localY: rect.y,
      localVx: leanSign * 42,
      worldX: breakWorld.x,
      worldY: breakWorld.y,
      worldVx: 0,
      worldVy: 0,
      angle: ship.getTotalTilt(),
      angularVel: leanSign * 1.4,
      alpha: 1,
      sinkTimer: 0,
      leanSign,
    });
  }

  getTotalWeight() {
    return this.deckContainers.reduce((sum, c) => sum + c.weight, 0);
  }

  getOccupiedSlotsCount() {
    return this.deckContainers.reduce((sum, c) => sum + c.span, 0);
  }

  getMaxSlotsCapacity() {
    return DECK_GRID.slots * DECK_GRID.maxTiers;
  }

  _notify(msg, isError = false) {
    if (this.onStatusMessage) {
      this.onStatusMessage(msg, isError);
    }
  }

  /**
   * Renders the interactive dockside staging container cards in the DOM tray.
   */
  renderStagingTray() {
    if (!this.trayRoot) return;
    this.trayRoot.innerHTML = '';

    for (const item of this.stagingBay) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `staging-container span-${item.span}`;
      card.style.setProperty('--box-color', item.color);
      card.title = `Drag ${item.label} (${item.weight}t) onto MV G0269`;
      card.innerHTML = `
        <span class="staging-ribs"></span>
        <span class="staging-label">${item.label} · ${item.weight}t</span>
      `;

      card.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.sound.unlock();
        this._startDragFromStaging(item, e.clientX, e.clientY);
      });

      this.trayRoot.appendChild(card);
    }
  }

  _startDragFromStaging(item, clientX, clientY) {
    const idx = this.stagingBay.findIndex((c) => c.uid === item.uid);
    if (idx === -1) return;
    this.stagingBay.splice(idx, 1);
    this.renderStagingTray();

    this.dragState = {
      source: 'staging',
      container: { ...item, animYOffset: 0, animVy: 0, scalePulse: 1, shakeTimer: 0 },
      pointerX: clientX,
      pointerY: clientY,
      prevPointerX: clientX,
      tilt: 0,
    };
    this.sound.playPickup();
    if (this.onPickup) this.onPickup(item);
  }

  /**
   * Attempts to pick up a container directly from the ship deck under pointer (px, py).
   * Returns true if a container was picked up (or blocked because another is on top).
   */
  handleCanvasPointerDown(px, py, camera, ship) {
    if (this.dragState) return false;
    this.sound.unlock();

    const local = this.screenToShipLocal(px, py, camera, ship);
    // Check top-to-bottom so upper stacked containers take priority
    for (let i = this.deckContainers.length - 1; i >= 0; i--) {
      const c = this.deckContainers[i];
      const bounds = this.getContainerLocalRect(c);
      if (
        local.x >= bounds.x - 4 &&
        local.x <= bounds.x + bounds.w + 4 &&
        local.y >= bounds.y - 4 &&
        local.y <= bounds.y + bounds.h + 4
      ) {
        if (this.hasContainerAbove(c)) {
          c.shakeTimer = 0.35;
          this.sound.playInvalid();
          this._notify('UNLOAD TOP CONTAINER FIRST', true);
          return true;
        }

        // Lift container off deck
        this.deckContainers.splice(i, 1);
        const worldPos = this.shipLocalToWorld(bounds.x + bounds.w * 0.5, bounds.y + bounds.h * 0.5, ship);
        this._emitLiftBurst(worldPos.x, worldPos.y, c.color);

        this.dragState = {
          source: 'deck',
          originSlot: c.slot,
          originTier: c.tier,
          container: { ...c, animYOffset: 0, animVy: 0, scalePulse: 1, shakeTimer: 0 },
          pointerX: px,
          pointerY: py,
          prevPointerX: px,
          tilt: 0,
        };
        this.sound.playPickup();
        if (this.onPickup) this.onPickup(c);
        return true;
      }
    }
    return false;
  }

  handlePointerMove(px, py) {
    if (!this.dragState) return;
    this.dragState.prevPointerX = this.dragState.pointerX;
    this.dragState.pointerX = px;
    this.dragState.pointerY = py;
  }

  handlePointerUp(px, py, camera, ship) {
    if (!this.dragState) return;
    const { container, source, originSlot, originTier } = this.dragState;

    // Check if dropped back over the staging bay bar
    if (this.trayPanel) {
      const rect = this.trayPanel.getBoundingClientRect();
      if (px >= rect.left && px <= rect.right && py >= rect.top && py <= rect.bottom) {
        this.stagingBay.push({
          uid: container.uid,
          span: container.span,
          width: container.width,
          height: container.height,
          weight: container.weight,
          label: container.label,
          color: container.color,
        });
        if (this.stagingBay.length > 6) this.stagingBay.shift();
        this.renderStagingTray();
        this.dragState = null;
        this.hoverPreview = null;
        this.sound.playPickup();
        this._notify(`${container.label} RETURNED TO DOCK`);
        return;
      }
    }

    const preview = this.computeSnapPreview(px, py, container.span, camera, ship);

    if (preview && preview.valid) {
      // Snap cleanly into target deck slot with stacking drop animation
      const local = this.screenToShipLocal(px, py, camera, ship);
      const targetRect = this.getSlotRect(preview.slot, preview.tier, container.span);
      const dropStartOffset = Math.min(-18, local.y - (targetRect.y + targetRect.h * 0.5));

      this.deckContainers.push({
        ...container,
        slot: preview.slot,
        tier: preview.tier,
        animYOffset: dropStartOffset,
        animVy: 80,
        scalePulse: 0.45,
        shakeTimer: 0,
      });

      this.sound.playSnap(container.span);
      ship.addCargoImpact(container.weight);

      const impactWorld = this.shipLocalToWorld(
        targetRect.x + targetRect.w * 0.5,
        targetRect.y + targetRect.h,
        ship
      );
      this._emitPlaceBurst(impactWorld.x, impactWorld.y, container.color, container.span);
      this._notify(`${container.label} (${container.weight}t) SECURED AT BAY ${preview.slot + 1}`);
      if (this.onPlace) this.onPlace(container);

      if (source === 'staging') {
        this._refillStagingBay();
      }
    } else {
      // Invalid placement: return to origin & warn player
      this.sound.playInvalid();
      if (preview && preview.reason) {
        this._notify(preview.reason, true);
      } else {
        this._notify('DROP OVER SHIP CARGO DECK', true);
      }

      if (source === 'deck') {
        this.deckContainers.push({
          ...container,
          slot: originSlot,
          tier: originTier,
          animYOffset: -14,
          animVy: 40,
          scalePulse: 0,
          shakeTimer: 0.3,
        });
      } else {
        this.stagingBay.unshift({
          uid: container.uid,
          span: container.span,
          width: container.width,
          height: container.height,
          weight: container.weight,
          label: container.label,
          color: container.color,
        });
        this.renderStagingTray();
      }
    }

    this.dragState = null;
    this.hoverPreview = null;
  }

  _emitLiftBurst(worldX, worldY, color) {
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 * i) / 10;
      this.particles.spawn({
        layer: 'front',
        kind: 'circle',
        x: worldX,
        y: worldY,
        vx: Math.cos(a) * 55,
        vy: Math.sin(a) * 35 - 35,
        size: 3.2,
        endSize: 0.8,
        lifetime: 0.45,
        alpha: 0.85,
        color,
      });
    }
    this.particles.spawn({
      layer: 'front',
      kind: 'ring',
      x: worldX,
      y: worldY,
      size: 12,
      endSize: 44,
      lifetime: 0.5,
      alpha: 0.65,
      color: '#fde047',
    });
  }

  _emitPlaceBurst(worldX, worldY, color, span) {
    const count = 8 + span * 4;
    for (let i = 0; i < count; i++) {
      this.particles.spawn({
        layer: 'front',
        kind: 'circle',
        x: worldX + (Math.random() - 0.5) * span * 20,
        y: worldY,
        vx: (Math.random() - 0.5) * 95,
        vy: -25 - Math.random() * 55,
        size: 3.2,
        endSize: 1,
        lifetime: 0.5,
        alpha: 0.88,
        color: i % 2 === 0 ? '#fde68a' : color,
      });
    }
    this.particles.spawn({
      layer: 'front',
      kind: 'ring',
      x: worldX,
      y: worldY,
      size: 14,
      endSize: 48 + span * 12,
      lifetime: 0.55,
      alpha: 0.72,
      color: '#34d399',
    });
  }

  hasContainerAbove(target) {
    return this.deckContainers.some(
      (other) =>
        other.uid !== target.uid &&
        other.tier === target.tier + 1 &&
        other.slot < target.slot + target.span &&
        other.slot + other.span > target.slot
    );
  }

  isCellOccupied(slot, tier) {
    return this.deckContainers.some(
      (c) => c.tier === tier && slot >= c.slot && slot < c.slot + c.span
    );
  }

  /**
   * Computes snap target & validates overlap + structural support below.
   */
  computeSnapPreview(px, py, span, camera, ship) {
    const local = this.screenToShipLocal(px, py, camera, ship);

    // Generous vertical capture zone above the ship cargo deck
    const minDeckX = DECK_GRID.originX - 24;
    const maxDeckX = DECK_GRID.originX + DECK_GRID.slots * DECK_GRID.slotWidth + 24;
    if (local.x < minDeckX || local.x > maxDeckX || local.y > 24 || local.y < -150) {
      return null;
    }

    const rawSlot = Math.round(
      (local.x - DECK_GRID.originX - (span * DECK_GRID.slotWidth) * 0.5) / DECK_GRID.slotWidth
    );
    const slot = Math.max(0, Math.min(DECK_GRID.slots - span, rawSlot));

    // Find lowest unoccupied tier where every slot is free
    let targetTier = 0;
    for (let t = 0; t < DECK_GRID.maxTiers; t++) {
      let anyOccupied = false;
      for (let s = slot; s < slot + span; s++) {
        if (this.isCellOccupied(s, t)) {
          anyOccupied = true;
          break;
        }
      }
      if (!anyOccupied) {
        targetTier = t;
        break;
      }
      targetTier = t + 1;
    }

    if (targetTier >= DECK_GRID.maxTiers) {
      return { slot, tier: DECK_GRID.maxTiers - 1, span, valid: false, reason: 'STACK HEIGHT LIMIT REACHED' };
    }

    // Prevent overlap at targetTier and ensure full support beneath every slot when tier > 0
    for (let s = slot; s < slot + span; s++) {
      if (this.isCellOccupied(s, targetTier)) {
        return { slot, tier: targetTier, span, valid: false, reason: 'CONTAINER OVERLAP BLOCKED' };
      }
      if (targetTier > 0 && !this.isCellOccupied(s, targetTier - 1)) {
        return { slot, tier: targetTier, span, valid: false, reason: 'NEEDS FULL SUPPORT BELOW' };
      }
    }

    return { slot, tier: targetTier, span, valid: true, reason: '' };
  }

  getSlotRect(slot, tier, span) {
    const spec = CONTAINER_SPECS[span];
    // Compute Y from top of containers beneath so mixed heights stack flush!
    let baseY = DECK_GRID.deckY;
    for (let t = 0; t < tier; t++) {
      let maxTierHeight = 14;
      for (let s = slot; s < slot + span; s++) {
        const below = this.deckContainers.find(
          (c) => c.tier === t && s >= c.slot && s < c.slot + c.span
        );
        if (below) maxTierHeight = Math.max(maxTierHeight, below.height);
      }
      baseY -= maxTierHeight + 1;
    }

    const slotCenterX = DECK_GRID.originX + (slot + span * 0.5) * DECK_GRID.slotWidth;
    return {
      x: slotCenterX - spec.width * 0.5,
      y: baseY - spec.height,
      w: spec.width,
      h: spec.height,
    };
  }

  getContainerLocalRect(container) {
    return this.getSlotRect(container.slot, container.tier, container.span);
  }

  screenToShipLocal(px, py, camera, ship) {
    const sx = camera.worldToScreenX(ship.x, 1.0);
    const sy = ship.y + camera.swayY;
    const dir = ship.visualFacing >= 0 ? 1 : -1;
    const flipScaleX = dir * Math.max(0.28, Math.abs(ship.visualFacing));

    const ux = (px - sx) / (flipScaleX * ship.scale);
    const uy = (py - sy) / ship.scale;

    const angle = -ship.getTotalTilt();
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return {
      x: ux * cos - uy * sin,
      y: ux * sin + uy * cos,
    };
  }

  shipLocalToWorld(lx, ly, ship) {
    const angle = ship.getTotalTilt();
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const rx = lx * cos - ly * sin;
    const ry = lx * sin + ly * cos;
    const dir = ship.visualFacing >= 0 ? 1 : -1;
    const flipScaleX = dir * Math.max(0.28, Math.abs(ship.visualFacing));
    return {
      x: ship.x + rx * flipScaleX * ship.scale,
      y: ship.y + ry * ship.scale,
    };
  }

  update(dt, camera, ship, environment, stability = 100) {
    this.instabilityRatio = Math.max(0, (42 - stability) / 42);

    // Update spring stacking drop & shake animations on deck containers
    for (const c of this.deckContainers) {
      if (c.animYOffset < 0 || Math.abs(c.animVy) > 1) {
        c.animVy += 980 * dt; // Gravity pull during stack drop
        c.animYOffset += c.animVy * dt;
        if (c.animYOffset >= 0) {
          c.animYOffset = 0;
          if (Math.abs(c.animVy) > 65) {
            c.animVy = -c.animVy * 0.24; // Subtle metallic bounce
          } else {
            c.animVy = 0;
          }
        }
      }

      if (c.scalePulse > 0) {
        c.scalePulse = Math.max(0, c.scalePulse - dt * 3.5);
      }
      if (c.shakeTimer > 0) {
        c.shakeTimer = Math.max(0, c.shakeTimer - dt);
      }
    }

    // Update sliding, falling & water-impact physics
    this._updateFallingContainers(dt, ship, environment);

    // Update drag tilt & live snap preview
    if (this.dragState) {
      const dx = this.dragState.pointerX - this.dragState.prevPointerX;
      this.dragState.prevPointerX = this.dragState.pointerX;
      const targetTilt = Math.max(-0.22, Math.min(0.22, dx * 0.015));
      this.dragState.tilt += (targetTilt - this.dragState.tilt) * Math.min(1, dt * 12);

      this.hoverPreview = this.computeSnapPreview(
        this.dragState.pointerX,
        this.dragState.pointerY,
        this.dragState.container.span,
        camera,
        ship
      );
    }
  }

  _updateFallingContainers(dt, ship, environment) {
    const horizonY = window.innerHeight * 0.55;

    for (let i = this.fallingContainers.length - 1; i >= 0; i--) {
      const f = this.fallingContainers[i];

      if (f.phase === 'sliding') {
        // Slide along the tilted ship deck slope
        const slideAccel = Math.sin(ship.getTotalTilt()) * 460 + f.leanSign * 65;
        f.localVx += slideAccel * dt;
        f.localX += f.localVx * dt;

        // Collision detection against remaining stacked deck containers
        let hitObstacle = false;
        for (const other of this.deckContainers) {
          const oRect = this.getContainerLocalRect(other);
          const overlapY = f.localY + f.height > oRect.y + 3 && f.localY < oRect.y + oRect.h - 3;
          const overlapX = f.localX + f.width > oRect.x && f.localX < oRect.x + oRect.w;
          if (overlapX && overlapY) {
            hitObstacle = true;
            other.shakeTimer = 0.25;
            this.sound.playSnap(1);
            const hitWorld = this.shipLocalToWorld(f.localX + f.width * 0.5, f.localY + f.height * 0.5, ship);
            this._emitPlaceBurst(hitWorld.x, hitWorld.y, '#fbbf24', 1);

            // Launch off obstacle toward the water
            f.phase = 'falling';
            f.worldX = hitWorld.x;
            f.worldY = hitWorld.y;
            const dirSign = ship.visualFacing >= 0 ? 1 : -1;
            f.worldVx = ship.vx + f.localVx * 0.55 * dirSign;
            f.worldVy = -68;
            f.angle = ship.getTotalTilt();
            f.angularVel = f.leanSign * dirSign * 3.2;
            break;
          }
        }

        if (hitObstacle) continue;

        // Check if container has slid clear of the ship hull or dropped off its stack edge
        const pastStern = f.localX + f.width < -128;
        const pastBow = f.localX > 138;
        const aboveDeck = f.localY + f.height < DECK_GRID.deckY - 2;
        if (pastStern || pastBow || aboveDeck) {
          const worldPt = this.shipLocalToWorld(f.localX + f.width * 0.5, f.localY + f.height * 0.5, ship);
          f.phase = 'falling';
          f.worldX = worldPt.x;
          f.worldY = worldPt.y;
          const dirSign = ship.visualFacing >= 0 ? 1 : -1;
          f.worldVx = ship.vx + f.localVx * dirSign;
          f.worldVy = Math.abs(f.localVx) * 0.25;
          f.angle = ship.getTotalTilt();
          f.angularVel = f.leanSign * dirSign * 2.4;
        }
      } else if (f.phase === 'falling') {
        f.worldVy += 560 * dt;
        f.worldX += f.worldVx * dt;
        f.worldY += f.worldVy * dt;
        f.angle += f.angularVel * dt;

        // Ocean surface collision detection
        const waterY = horizonY + 46 + environment.getWaveHeight(f.worldX);
        if (f.worldY + f.height * 0.5 >= waterY) {
          f.phase = 'sinking';
          f.worldY = waterY;
          f.worldVy = 32;
          f.angularVel *= 0.25;

          this.sound.playSplash(f.weight);
          ship.addCargoImpact(-f.weight * 0.65);
          this._emitWaterSplash(f.worldX, waterY, f.span);
        }
      } else if (f.phase === 'sinking') {
        f.sinkTimer += dt;
        f.worldVx *= Math.pow(0.22, dt);
        f.worldX += f.worldVx * dt;
        f.worldY += f.worldVy * dt;
        f.angle += f.angularVel * dt;
        f.angularVel *= Math.pow(0.35, dt);
        f.alpha = Math.max(0, 1 - f.sinkTimer / 1.7);

        if (f.alpha <= 0.01) {
          this.fallingContainers.splice(i, 1);
        }
      }
    }
  }

  _emitWaterSplash(worldX, waterY, span) {
    const droplets = 14 + span * 4;
    for (let i = 0; i < droplets; i++) {
      this.particles.spawn({
        layer: 'front',
        kind: 'circle',
        x: worldX + (Math.random() - 0.5) * span * 20,
        y: waterY,
        vx: (Math.random() - 0.5) * 140,
        vy: -75 - Math.random() * 115,
        size: 3.5 + Math.random() * 2.5,
        endSize: 1.2,
        lifetime: 0.75 + Math.random() * 0.35,
        alpha: 0.9,
        color: i % 2 === 0 ? '#f0f9ff' : '#bae6fd',
      });
    }
    for (let r = 0; r < 3; r++) {
      this.particles.spawn({
        layer: 'back',
        kind: 'ring',
        x: worldX,
        y: waterY + 4,
        size: 16 + r * 8,
        endSize: 82 + span * 18 + r * 20,
        lifetime: 0.9 + r * 0.2,
        alpha: 0.7 - r * 0.15,
        color: '#e0f2fe',
      });
    }
  }

  /**
   * Renders stacked containers + snap ghost preview in ship-local transform space.
   */
  renderOnShipDeck(ctx, dir) {
    // Subtle bay slot markers when dragging
    if (this.dragState) {
      ctx.save();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
      ctx.lineWidth = 1;
      for (let s = 0; s < DECK_GRID.slots; s++) {
        const bx = DECK_GRID.originX + s * DECK_GRID.slotWidth + 1;
        ctx.strokeRect(bx, DECK_GRID.deckY - 14, DECK_GRID.slotWidth - 2, 14);
      }
      ctx.restore();
    }

    // Render placed containers sorted bottom-to-top
    const sorted = [...this.deckContainers].sort((a, b) => a.tier - b.tier);
    const nowSec = performance.now() * 0.001;
    for (const c of sorted) {
      const rect = this.getContainerLocalRect(c);
      const clickShake = c.shakeTimer > 0 ? Math.sin(c.shakeTimer * 55) * 3 : 0;
      const instabilityTremor =
        this.instabilityRatio > 0 ? Math.sin(nowSec * 38 + c.uid * 2.1) * this.instabilityRatio * (1 + c.tier * 0.45) * 1.4 : 0;
      const shakeX = clickShake + instabilityTremor;
      const pulseScale = 1 + c.scalePulse * 0.08;

      ctx.save();
      ctx.translate(rect.x + rect.w * 0.5 + shakeX, rect.y + rect.h * 0.5 + c.animYOffset);
      ctx.scale(pulseScale, pulseScale);
      this._drawContainerSprite(ctx, -rect.w * 0.5, -rect.h * 0.5, rect.w, rect.h, c.color, c.label, dir);
      ctx.restore();
    }

    // Render containers currently sliding across the ship deck
    for (const f of this.fallingContainers) {
      if (f.phase !== 'sliding') continue;
      this._drawContainerSprite(ctx, f.localX, f.localY, f.width, f.height, f.color, f.label, dir);
    }

    // Render live snap preview ghost on the deck
    if (this.hoverPreview) {
      const ghost = this.getSlotRect(
        this.hoverPreview.slot,
        this.hoverPreview.tier,
        this.hoverPreview.span
      );
      ctx.save();
      ctx.fillStyle = this.hoverPreview.valid
        ? 'rgba(52, 211, 153, 0.34)'
        : 'rgba(244, 63, 94, 0.34)';
      ctx.strokeStyle = this.hoverPreview.valid ? '#34d399' : '#fb7185';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 3]);
      ctx.fillRect(ghost.x, ghost.y, ghost.w, ghost.h);
      ctx.strokeRect(ghost.x, ghost.y, ghost.w, ghost.h);
      ctx.restore();
    }
  }

  /**
   * Renders airborne falling and water-sinking containers in world space.
   */
  renderFallingContainers(renderer, camera, shipScale = 1) {
    const { ctx } = renderer;
    for (const f of this.fallingContainers) {
      if (f.phase === 'sliding') continue;
      const sx = camera.worldToScreenX(f.worldX, 1.0);
      if (sx < -120 || sx > renderer.width + 120) continue;

      ctx.save();
      ctx.globalAlpha = f.alpha;
      ctx.translate(sx, f.worldY + camera.swayY);
      ctx.rotate(f.angle);
      ctx.scale(shipScale, shipScale);
      this._drawContainerSprite(ctx, -f.width * 0.5, -f.height * 0.5, f.width, f.height, f.color, f.label, 1);
      ctx.restore();
      renderer.countDraw();
    }
  }

  /**
   * Renders the actively dragged container following the pointer in screen space.
   */
  renderDraggedContainer(renderer, shipScale = 1) {
    if (!this.dragState) return;
    const { ctx } = renderer;
    const { container, pointerX, pointerY, tilt } = this.dragState;
    const drawScale = 1.28 * shipScale;

    ctx.save();
    ctx.translate(pointerX, pointerY);
    ctx.rotate(tilt);
    ctx.scale(drawScale, drawScale);

    // Magnetic crane cable & glow halo
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -container.height * 0.5);
    ctx.lineTo(0, -48);
    ctx.stroke();

    ctx.shadowColor = this.hoverPreview?.valid ? '#34d399' : '#fbbf24';
    ctx.shadowBlur = 16;

    this._drawContainerSprite(
      ctx,
      -container.width * 0.5,
      -container.height * 0.5,
      container.width,
      container.height,
      container.color,
      container.label,
      1
    );
    ctx.restore();
    renderer.countDraw();
  }

  _drawContainerSprite(ctx, x, y, w, h, color, label, dir) {
    // Main container shell
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);

    // Top sunlight rim
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(x, y, w, 2.5);

    // Bottom shadow edge
    ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
    ctx.fillRect(x, y + h - 2, w, 2);

    // Corrugated steel ribs
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    for (let rx = 5; rx < w - 4; rx += 6) {
      ctx.fillRect(x + rx, y + 3, 1.5, h - 6);
    }

    // Corner castings
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(x, y, 3, 3);
    ctx.fillRect(x + w - 3, y, 3, 3);
    ctx.fillRect(x, y + h - 3, 3, 3);
    ctx.fillRect(x + w - 3, y + h - 3, 3, 3);

    // Crisp size stamp (keep un-mirrored when ship turns west)
    if (w >= 26) {
      ctx.save();
      ctx.translate(x + w * 0.5, y + h * 0.5 + 2.5);
      if (dir < 0) ctx.scale(-1, 1);
      ctx.font = '700 7px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.fillText(label, 0, 0);
      ctx.restore();
    }
  }
}
