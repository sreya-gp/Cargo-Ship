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

export const CARGO_CATEGORIES = Object.freeze([
  { id: 'LIGHT', tag: 'L', mult: 0.7, torqueMult: 0.85 },
  { id: 'MEDIUM', tag: 'M', mult: 1.0, torqueMult: 1.0 },
  { id: 'HEAVY', tag: 'H', mult: 1.45, torqueMult: 1.45 },
  { id: 'FRAGILE', tag: 'F', mult: 0.8, torqueMult: 0.9 },
]);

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
    this.cranePreview = null;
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

  _placeImmediate(slot, tier, span, color, categoryId = 'MEDIUM') {
    const spec = CONTAINER_SPECS[span];
    const cat = CARGO_CATEGORIES.find((c) => c.id === categoryId) || CARGO_CATEGORIES[1];
    this.deckContainers.push({
      uid: nextContainerUid++,
      slot,
      tier,
      span,
      width: spec.width,
      height: spec.height,
      weight: Math.round(spec.weight * cat.mult),
      category: cat.id,
      categoryTag: cat.tag,
      torqueMult: cat.torqueMult,
      label: spec.label,
      color,
      slideOffsetX: 0,
      slideVx: 0,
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
      const cat = CARGO_CATEGORIES[(nextContainerUid + i) % CARGO_CATEGORIES.length];
      const color = PALETTE.containerColors[(nextContainerUid * 2 + i) % PALETTE.containerColors.length];
      this.stagingBay.push({
        uid: nextContainerUid++,
        span,
        width: spec.width,
        height: spec.height,
        weight: Math.round(spec.weight * cat.mult),
        category: cat.id,
        categoryTag: cat.tag,
        torqueMult: cat.torqueMult,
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
      localX: rect.x + (c.slideOffsetX || 0),
      localY: rect.y + (c.animYOffset || 0),
      localVx: (c.slideVx || 0) + leanSign * 42,
      localVy: 0,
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

    // 1. Allow grabbing & rescuing actively sliding unstable containers on deck!
    for (let i = this.fallingContainers.length - 1; i >= 0; i--) {
      const f = this.fallingContainers[i];
      if (f.phase !== 'sliding') continue;
      if (
        local.x >= f.localX - 8 &&
        local.x <= f.localX + f.width + 8 &&
        local.y >= f.localY - 8 &&
        local.y <= f.localY + f.height + 8
      ) {
        this.fallingContainers.splice(i, 1);
        const worldPos = this.shipLocalToWorld(f.localX + f.width * 0.5, f.localY + f.height * 0.5, ship);
        this._emitLiftBurst(worldPos.x, worldPos.y, '#34d399');

        this.dragState = {
          source: 'rescue',
          container: {
            uid: f.uid,
            span: f.span,
            width: f.width,
            height: f.height,
            weight: f.weight,
            label: f.label,
            color: f.color,
            slideOffsetX: 0,
            slideVx: 0,
            animYOffset: 0,
            animVy: 0,
            scalePulse: 1,
            shakeTimer: 0,
          },
          pointerX: px,
          pointerY: py,
          prevPointerX: px,
          tilt: 0,
        };
        this.sound.playPickup();
        this._notify(`RESCUING UNSTABLE ${f.label}!`);
        if (this.onPickup) this.onPickup(f);
        return true;
      }
    }

    // 2. Check stacked deck containers top-to-bottom (including sliding/shifting offset)
    for (let i = this.deckContainers.length - 1; i >= 0; i--) {
      const c = this.deckContainers[i];
      const bounds = this.getContainerLocalRect(c);
      const cx = bounds.x + (c.slideOffsetX || 0);
      const cy = bounds.y + (c.animYOffset || 0);
      if (
        local.x >= cx - 5 &&
        local.x <= cx + bounds.w + 5 &&
        local.y >= cy - 5 &&
        local.y <= cy + bounds.h + 5
      ) {
        if (this.hasContainerAbove(c)) {
          c.shakeTimer = 0.35;
          this.sound.playInvalid();
          this._notify('UNLOAD TOP CONTAINER FIRST', true);
          return true;
        }

        // Lift container off deck
        this.deckContainers.splice(i, 1);
        const worldPos = this.shipLocalToWorld(cx + bounds.w * 0.5, cy + bounds.h * 0.5, ship);
        this._emitLiftBurst(worldPos.x, worldPos.y, c.color);

        this.dragState = {
          source: 'deck',
          originSlot: c.slot,
          originTier: c.tier,
          container: { ...c, slideOffsetX: 0, slideVx: 0, animYOffset: 0, animVy: 0, scalePulse: 1, shakeTimer: 0 },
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

  /**
   * Used by the overhead CargoCraneSystem to attach the nearest exposed deck or sliding container.
   */
  grabNearestToScreenPoint(px, py, camera, ship, maxRadius = 46) {
    const local = this.screenToShipLocal(px, py, camera, ship);

    // Check sliding unstable containers first
    for (let i = this.fallingContainers.length - 1; i >= 0; i--) {
      const f = this.fallingContainers[i];
      if (f.phase !== 'sliding') continue;
      const cx = f.localX + f.width * 0.5;
      const cy = f.localY + f.height * 0.5;
      if (Math.hypot(local.x - cx, local.y - cy) <= maxRadius) {
        this.fallingContainers.splice(i, 1);
        const worldPos = this.shipLocalToWorld(cx, cy, ship);
        this._emitLiftBurst(worldPos.x, worldPos.y, '#34d399');
        this.sound.playPickup();
        if (this.onPickup) this.onPickup(f);
        return {
          uid: f.uid,
          span: f.span,
          width: f.width,
          height: f.height,
          weight: f.weight,
          label: f.label,
          color: f.color,
        };
      }
    }

    // Check stacked deck containers top-to-bottom
    for (let i = this.deckContainers.length - 1; i >= 0; i--) {
      const c = this.deckContainers[i];
      const bounds = this.getContainerLocalRect(c);
      const cx = bounds.x + (c.slideOffsetX || 0) + bounds.w * 0.5;
      const cy = bounds.y + (c.animYOffset || 0) + bounds.h * 0.5;
      if (Math.hypot(local.x - cx, local.y - cy) <= maxRadius) {
        if (this.hasContainerAbove(c)) {
          c.shakeTimer = 0.35;
          this.sound.playInvalid();
          this._notify('UNLOAD TOP CONTAINER FIRST', true);
          return 'BLOCKED';
        }
        this.deckContainers.splice(i, 1);
        const worldPos = this.shipLocalToWorld(cx, cy, ship);
        this._emitLiftBurst(worldPos.x, worldPos.y, c.color);
        this.sound.playPickup();
        if (this.onPickup) this.onPickup(c);
        return {
          uid: c.uid,
          span: c.span,
          width: c.width,
          height: c.height,
          weight: c.weight,
          label: c.label,
          color: c.color,
        };
      }
    }

    return null;
  }

  setCranePreview(preview) {
    this.cranePreview = preview;
  }

  placeFromCrane(container, preview, hookScreenX, hookScreenY, swingVx, camera, ship) {
    const local = this.screenToShipLocal(hookScreenX, hookScreenY, camera, ship);
    const targetRect = this.getSlotRect(preview.slot, preview.tier, container.span);
    const dropStartOffset = Math.min(-10, local.y - (targetRect.y + targetRect.h * 0.5));

    this.deckContainers.push({
      ...container,
      slot: preview.slot,
      tier: preview.tier,
      slideOffsetX: 0,
      slideVx: Math.max(-18, Math.min(18, swingVx * 0.14)),
      animYOffset: dropStartOffset,
      animVy: 85,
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
    this._notify(`CRANE LOCKED ${container.label} AT BAY ${preview.slot + 1}`);
    if (this.onPlace) this.onPlace(container);
  }

  returnToStaging(container) {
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
    this.sound.playPickup();
    this._notify(`${container.label} RETURNED TO LOADER`);
  }

  dropFreefallFromScreen(container, worldX, worldY, worldVx, worldVy, angle, angularVel) {
    this.sound.playSlideBreak();
    this._notify(`${container.label} RELEASED OVERBOARD!`, true);
    this.fallingContainers.push({
      uid: container.uid,
      label: container.label,
      color: container.color,
      weight: container.weight,
      span: container.span,
      width: container.width,
      height: container.height,
      phase: 'falling',
      localX: 0,
      localY: 0,
      localVx: 0,
      worldX,
      worldY,
      worldVx,
      worldVy,
      angle,
      angularVel,
      alpha: 1,
      sinkTimer: 0,
      leanSign: worldVx >= 0 ? 1 : -1,
    });
  }

  handlePointerMove(px, py) {
    if (!this.dragState) return;
    this.dragState.prevPointerX = this.dragState.pointerX;
    this.dragState.pointerX = px;
    this.dragState.pointerY = py;
  }

  rotateDraggedContainer() {
    if (!this.dragState) return false;
    const c = this.dragState.container;
    if (!c.baseSpan) {
      c.baseSpan = c.span;
      c.baseWidth = c.width;
      c.baseHeight = c.height;
    }
    c.rotated = !c.rotated;
    if (c.rotated && c.baseSpan > 1) {
      c.span = 1;
      c.width = 28;
      c.height = c.baseSpan === 3 ? 24 : 20;
    } else {
      c.span = c.baseSpan;
      c.width = c.baseWidth;
      c.height = c.baseHeight;
    }
    this.sound.playPickup();
    this._notify(`ROTATED ${c.label} (${c.rotated ? '90°' : '0°'})`);
    return true;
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
        slideOffsetX: 0,
        slideVx: 0,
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
      const msgPrefix = source === 'rescue' ? 'RESCUED ' : '';
      this._notify(`${msgPrefix}${container.label} (${container.weight}t) SECURED AT BAY ${preview.slot + 1}`);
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
          slideOffsetX: 0,
          slideVx: 0,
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
    const draggingCat = this.dragState?.container?.category;
    if (draggingCat === 'HEAVY' && targetTier >= 2) {
      return { slot, tier: targetTier, span, valid: false, reason: 'HEAVY CARGO: MAX TIER 2' };
    }
    for (let s = slot; s < slot + span; s++) {
      if (this.isCellOccupied(s, targetTier)) {
        return { slot, tier: targetTier, span, valid: false, reason: 'CONTAINER OVERLAP BLOCKED' };
      }
      if (targetTier > 0) {
        const below = this.deckContainers.find(
          (c) => c.tier === targetTier - 1 && s >= c.slot && s < c.slot + c.span
        );
        if (!below) {
          return { slot, tier: targetTier, span, valid: false, reason: 'NEEDS FULL SUPPORT BELOW' };
        }
        if (below.category === 'FRAGILE') {
          return { slot, tier: targetTier, span, valid: false, reason: 'FRAGILE: DO NOT STACK ON TOP' };
        }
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
    this.instabilityRatio = Math.max(0, (48 - stability) / 48);
    const tilt = ship.getTotalTilt();
    const waveSlope = environment ? environment.getWaveSlope(ship.x) : 0;

    // 1. Update deck container vertical bounce + dynamic tilt/wave lateral reaction
    for (let i = this.deckContainers.length - 1; i >= 0; i--) {
      const c = this.deckContainers[i];
      c.isEmergencyUnstable = Math.abs(c.slideOffsetX || 0) > 2.2 || (stability < 56 && c.tier >= 1);
      if (c.animYOffset < 0 || Math.abs(c.animVy) > 1) {
        c.animVy += 980 * dt; // Gravity pull during stack drop
        c.animYOffset += c.animVy * dt;
        if (c.animYOffset >= 0) {
          c.animYOffset = 0;
          if (Math.abs(c.animVy) > 65) {
            c.animVy = -c.animVy * 0.3; // Metallic deck bounce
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

      // Dynamic tilt & wave sliding reaction on top-exposed containers
      const exposed = !this.hasContainerAbove(c);
      if (exposed && (Math.abs(tilt) > 0.085 || stability < 58)) {
        const lateralForce = Math.sin(tilt) * 145 + Math.sin(waveSlope) * 38;
        const lockFriction = 14 + (stability / 100) * 18;
        if (Math.abs(lateralForce) > lockFriction) {
          const netAccel = lateralForce - Math.sign(lateralForce) * lockFriction;
          c.slideVx = (c.slideVx || 0) + netAccel * dt;
        } else {
          c.slideVx = (c.slideVx || 0) * Math.pow(0.05, dt);
        }
        c.slideOffsetX = (c.slideOffsetX || 0) + (c.slideVx || 0) * dt;

        // Check horizontal collision against adjacent containers on the same tier
        const myRect = this.getContainerLocalRect(c);
        const myLeft = myRect.x + c.slideOffsetX;
        const myRight = myLeft + myRect.w;
        for (const other of this.deckContainers) {
          if (other.uid === c.uid || other.tier !== c.tier) continue;
          const oRect = this.getContainerLocalRect(other);
          const oLeft = oRect.x + (other.slideOffsetX || 0);
          const oRight = oLeft + oRect.w;
          if (myRight > oLeft && myLeft < oRight) {
            const pushDir = myLeft < oLeft ? -1 : 1;
            const overlap = pushDir < 0 ? myRight - oLeft : oRight - myLeft;
            c.slideOffsetX += pushDir * overlap;
            if (Math.abs(c.slideVx) > 12) {
              other.slideVx = (other.slideVx || 0) - pushDir * Math.abs(c.slideVx) * 0.4;
              other.shakeTimer = 0.2;
              c.slideVx = pushDir * Math.abs(c.slideVx) * 0.35;
            } else {
              c.slideVx = 0;
            }
          }
        }

        // Break loose completely into free sliding physics if shifted past twist-lock tolerance
        if (Math.abs(c.slideOffsetX) >= 16) {
          const leanSign = Math.sign(c.slideOffsetX) || Math.sign(tilt) || 1;
          this._detachContainerToSlide(i, leanSign, ship);
          continue;
        }
      } else {
        // Settle gently back to locked slot center when balanced
        c.slideVx = (c.slideVx || 0) * Math.pow(0.02, dt);
        c.slideOffsetX = (c.slideOffsetX || 0) * Math.pow(0.04, dt);
        if (Math.abs(c.slideOffsetX) < 0.05) c.slideOffsetX = 0;
      }
    }

    // 2. Update sliding, bouncing, falling & water-impact physics
    this._updateFallingContainers(dt, ship, environment);

    // 3. Update drag tilt & live snap preview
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

  _detachContainerToSlide(index, leanSign, ship) {
    const [c] = this.deckContainers.splice(index, 1);
    const rect = this.getContainerLocalRect(c);
    const lx = rect.x + (c.slideOffsetX || 0);
    const ly = rect.y + (c.animYOffset || 0);

    const breakWorld = this.shipLocalToWorld(lx + rect.w * 0.5, ly + rect.h, ship);
    this._emitPlaceBurst(breakWorld.x, breakWorld.y, '#fb7185', c.span);

    this.sound.playSlideBreak();
    this._notify(`UNSTABLE ${c.label} SLIDING! CLICK TO RESCUE!`, true);

    this.fallingContainers.push({
      uid: c.uid,
      label: c.label,
      color: c.color,
      weight: c.weight,
      span: c.span,
      width: rect.w,
      height: rect.h,
      phase: 'sliding',
      localX: lx,
      localY: ly,
      localVx: (c.slideVx || 0) + leanSign * 36,
      localVy: 0,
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

  _updateFallingContainers(dt, ship, environment) {
    const horizonY = window.innerHeight * 0.55;
    const deckLeftEdge = -126;
    const deckRightEdge = 134;

    for (let i = this.fallingContainers.length - 1; i >= 0; i--) {
      const f = this.fallingContainers[i];

      if (f.phase === 'sliding') {
        // Slide along tilted deck slope + vertical gravity
        const slideAccel = Math.sin(ship.getTotalTilt()) * 420 + f.leanSign * 38;
        f.localVx += slideAccel * dt;
        f.localVy = (f.localVy || 0) + 520 * dt;
        f.localX += f.localVx * dt;
        f.localY += f.localVy * dt;

        // Find supporting surface Y underneath container (deck floor or lower stacked containers)
        const onDeckSpan = f.localX + f.width > deckLeftEdge && f.localX < deckRightEdge;
        if (onDeckSpan) {
          let supportY = DECK_GRID.deckY;
          for (const other of this.deckContainers) {
            const oRect = this.getContainerLocalRect(other);
            const ox = oRect.x + (other.slideOffsetX || 0);
            const overlapX = f.localX + f.width > ox + 3 && f.localX < ox + oRect.w - 3;
            // Only collide as floor support if sliding container is above or near top of 'other'
            if (overlapX && f.localY + f.height - f.localVy * dt <= oRect.y + 5) {
              supportY = Math.min(supportY, oRect.y);
            }
          }

          // Ship deck / lower-container vertical bounce collision
          if (f.localY + f.height >= supportY && f.localVy >= 0) {
            f.localY = supportY - f.height;
            if (f.localVy > 65) {
              f.localVy = -f.localVy * 0.34;
              f.localVx *= 0.88;
              this.sound.playSnap(1);
              const hitPt = this.shipLocalToWorld(f.localX + f.width * 0.5, supportY, ship);
              this._emitPlaceBurst(hitPt.x, hitPt.y, '#fbbf24', 1);
            } else {
              f.localVy = 0;
              f.localVx *= Math.pow(0.68, dt); // Deck friction
            }
          }
        }

        // Horizontal container-to-container collision & bounce on the same level
        for (const other of this.deckContainers) {
          const oRect = this.getContainerLocalRect(other);
          const ox = oRect.x + (other.slideOffsetX || 0);
          const oy = oRect.y + (other.animYOffset || 0);
          const overlapY = f.localY + f.height > oy + 4 && f.localY < oy + oRect.h - 4;
          const overlapX = f.localX + f.width > ox && f.localX < ox + oRect.w;
          if (overlapX && overlapY) {
            const pushLeft = f.localX + f.width * 0.5 < ox + oRect.w * 0.5;
            if (pushLeft) {
              f.localX = ox - f.width;
            } else {
              f.localX = ox + oRect.w;
            }
            const impactVx = f.localVx;
            f.localVx = -impactVx * 0.46;
            f.localVy = -58;
            other.shakeTimer = 0.3;
            other.slideVx = (other.slideVx || 0) + impactVx * 0.32;
            this.sound.playSnap(1);
            const hitWorld = this.shipLocalToWorld(f.localX + f.width * 0.5, f.localY + f.height * 0.5, ship);
            this._emitPlaceBurst(hitWorld.x, hitWorld.y, '#fbbf24', 1);
            break;
          }
        }

        // Transition to airborne falling once clear of ship deck edges
        const pastStern = f.localX + f.width < deckLeftEdge;
        const pastBow = f.localX > deckRightEdge;
        if (pastStern || pastBow || f.localY > DECK_GRID.deckY + 12) {
          const worldPt = this.shipLocalToWorld(f.localX + f.width * 0.5, f.localY + f.height * 0.5, ship);
          f.phase = 'falling';
          f.worldX = worldPt.x;
          f.worldY = worldPt.y;
          const dirSign = ship.visualFacing >= 0 ? 1 : -1;
          f.worldVx = ship.vx + f.localVx * dirSign;
          f.worldVy = f.localVy + Math.abs(f.localVx) * 0.25;
          f.angle = ship.getTotalTilt();
          f.angularVel = (f.localVx >= 0 ? 1 : -1) * dirSign * 2.6;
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
  getCargoSafetyPercent() {
    if (this.deckContainers.length === 0) return 100;
    const unstableCount = this.deckContainers.filter((c) => c.isEmergencyUnstable).length;
    const ratio = (this.deckContainers.length - unstableCount) / this.deckContainers.length;
    return Math.max(0, Math.min(100, Math.round(ratio * 100)));
  }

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
      const drawX = rect.x + (c.slideOffsetX || 0) + shakeX;
      const drawY = rect.y + c.animYOffset;
      const pulseScale = 1 + c.scalePulse * 0.08;

      ctx.save();
      ctx.translate(drawX + rect.w * 0.5, drawY + rect.h * 0.5);
      ctx.scale(pulseScale, pulseScale);
      this._drawContainerSprite(ctx, -rect.w * 0.5, -rect.h * 0.5, rect.w, rect.h, c.color, c.label, dir);

      // Edge & instability warning aura on shifting/outer-bay containers
      if (c.isEmergencyUnstable) {
        const pulse = 0.55 + 0.45 * Math.sin(nowSec * 12 + c.uid);
        ctx.fillStyle = `rgba(239, 68, 68, ${(pulse * 0.9).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(0, -rect.h * 0.5 - 5, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(251, 191, 36, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(-rect.w * 0.5 - 1, -rect.h * 0.5 - 1, rect.w + 2, rect.h + 2);
      }
      const atOuterBay = c.slot === 0 || c.slot + c.span >= DECK_GRID.slots;
      const shifting = Math.abs(c.slideOffsetX || 0) > 3.5;
      if ((shifting || (atOuterBay && this.instabilityRatio > 0.35)) && !this.hasContainerAbove(c)) {
        const pulse = 0.5 + 0.5 * Math.sin(nowSec * 12);
        ctx.strokeStyle = `rgba(251, 191, 36, ${0.45 + pulse * 0.5})`;
        ctx.lineWidth = 1.8;
        ctx.strokeRect(-rect.w * 0.5 - 2, -rect.h * 0.5 - 2, rect.w + 4, rect.h + 4);
      }
      ctx.restore();
    }

    // Render containers currently sliding across the ship deck with strong EDGE DANGER visuals
    for (const f of this.fallingContainers) {
      if (f.phase !== 'sliding') continue;
      const pulse = 0.5 + 0.5 * Math.sin(nowSec * 16);
      const nearSternEdge = f.localX < -72;
      const nearBowEdge = f.localX + f.width > 82;

      ctx.save();
      this._drawContainerSprite(ctx, f.localX, f.localY, f.width, f.height, f.color, f.label, dir);

      // Pulsing hazard danger border
      ctx.strokeStyle = nearSternEdge || nearBowEdge ? `rgba(244, 63, 94, ${0.65 + pulse * 0.35})` : '#fbbf24';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(f.localX - 2, f.localY - 2, f.width + 4, f.height + 4);

      // Flashing EDGE / RESCUE warning label above sliding container
      ctx.translate(f.localX + f.width * 0.5, f.localY - 7);
      if (dir < 0) ctx.scale(-1, 1);
      ctx.fillStyle = nearSternEdge || nearBowEdge ? `rgba(251, 113, 133, ${0.7 + pulse * 0.3})` : '#fde047';
      ctx.font = '700 8px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(nearSternEdge || nearBowEdge ? '⚠ EDGE! GRAB!' : '⚠ SLIDING!', 0, 0);
      ctx.restore();
    }

    // Render live Center of Gravity (CoG) balance crosshair on deck
    if (this.deckContainers.length > 0) {
      let massSum = 120;
      let mx = 120 * 2.5;
      let my = 120 * -0.4;
      for (const c of this.deckContainers) {
        const cx = c.slot + (c.span - 1) * 0.5 + (c.slideOffsetX || 0) / DECK_GRID.slotWidth;
        massSum += c.weight;
        mx += c.weight * cx;
        my += c.weight * (c.tier + 0.5);
      }
      const cogX = DECK_GRID.originX + (mx / massSum + 0.5) * DECK_GRID.slotWidth;
      const cogY = DECK_GRID.deckY - Math.max(4, (my / massSum) * 14);
      ctx.save();
      ctx.strokeStyle = this.instabilityRatio > 0.35 ? '#fb7185' : '#34d399';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cogX, cogY, 5, 0, Math.PI * 2);
      ctx.moveTo(cogX - 8, cogY);
      ctx.lineTo(cogX + 8, cogY);
      ctx.moveTo(cogX, cogY - 8);
      ctx.lineTo(cogX, cogY + 8);
      ctx.stroke();
      ctx.restore();
    }

    // Render live snap preview ghost on the deck (from mouse/touch drag or overhead crane)
    const activePreview = this.hoverPreview || this.cranePreview;
    if (activePreview) {
      const ghost = this.getSlotRect(
        activePreview.slot,
        activePreview.tier,
        activePreview.span
      );
      ctx.save();
      ctx.fillStyle = activePreview.valid
        ? 'rgba(52, 211, 153, 0.34)'
        : 'rgba(244, 63, 94, 0.34)';
      ctx.strokeStyle = activePreview.valid ? '#34d399' : '#fb7185';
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
