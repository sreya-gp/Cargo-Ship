import { PALETTE } from './config.js';
import { CONTAINER_SPECS } from './cargo.js';

let craneSupplyUid = 9000;

/**
 * Interactive Overhead Cargo Crane System with horizontal trolley travel, vertical cable winch,
 * damped pendulum swinging physics, supply feeder platform, and attach/release container placement.
 */
export class CargoCraneSystem {
  constructor(soundSystem, cargoSystem, particles) {
    this.sound = soundSystem;
    this.cargo = cargoSystem;
    this.particles = particles;

    this.enabled = false; // Crane Mode (redirects WASD/Arrows/Space/Touch to crane)

    // Gantry geometry relative to ship center
    this.railLeft = -195;
    this.railRight = 135;
    this.trolleyX = -60;
    this.trolleyVx = 0;
    this.prevTrolleyVx = 0;
    this.maxTrolleySpeed = 195;
    this.trolleyAccel = 640;

    // Cable winch (vertical length from overhead rail)
    this.cableLength = 64;
    this.cableSpeed = 130;
    this.minCable = 34;
    this.maxCable = 166;
    this.winchAngle = 0;

    // Damped pendulum swinging physics
    this.swingAngle = 0;
    this.swingVel = 0;

    // Attached container & supply feeder container
    this.attached = null;
    this.supplyBox = null;
    this.supplyRespawnTimer = 0;
    this._spawnSupplyContainer();
  }

  reset() {
    this.trolleyX = -55;
    this.trolleyVx = 0;
    this.prevTrolleyVx = 0;
    this.cableLength = 64;
    this.swingAngle = 0;
    this.swingVel = 0;
    this.attached = null;
    this.cargo.setCranePreview(null);
    this._spawnSupplyContainer();
  }

  _spawnSupplyContainer() {
    const spans = [1, 2, 1, 3, 2];
    const span = spans[craneSupplyUid % spans.length];
    const spec = CONTAINER_SPECS[span];
    const color = PALETTE.containerColors[(craneSupplyUid * 2) % PALETTE.containerColors.length];
    this.supplyBox = {
      uid: craneSupplyUid++,
      span,
      width: spec.width,
      height: spec.height,
      weight: spec.weight,
      label: spec.label,
      color,
    };
  }

  getRailScreenY(renderer, camera) {
    return renderer.getHorizonY() + camera.swayY - 116;
  }

  getHookScreenPosition(renderer, camera, ship) {
    const pivotX = camera.worldToScreenX(ship.x + this.trolleyX, 1.0);
    const pivotY = this.getRailScreenY(renderer, camera);
    const hookX = pivotX + Math.sin(this.swingAngle) * this.cableLength;
    const hookY = pivotY + Math.cos(this.swingAngle) * this.cableLength;
    return { pivotX, pivotY, hookX, hookY };
  }

  getSupplyScreenPosition(renderer, camera, ship, environment) {
    const supplyWorldX = ship.x - 168;
    const sx = camera.worldToScreenX(supplyWorldX, 1.0);
    const wave = environment.getWaveHeight(supplyWorldX) * 0.45;
    const sy = renderer.getHorizonY() + camera.swayY + 12 + wave;
    return { x: sx, y: sy };
  }

  /**
   * Updates trolley motion, winch length, pendulum swing physics, and live snap preview.
   * @param {number} dt
   * @param {{ moveX: number, moveY: number, actionPressed: boolean }} craneInput
   */
  update(dt, craneInput, renderer, camera, ship, environment) {
    const { moveX, moveY, actionPressed } = craneInput;

    // 1. Smooth horizontal trolley acceleration & deceleration
    this.prevTrolleyVx = this.trolleyVx;
    const targetVx = moveX * this.maxTrolleySpeed;
    const rate = moveX !== 0 ? 5.6 : 7.2;
    this.trolleyVx += (targetVx - this.trolleyVx) * Math.min(1, rate * dt);
    if (Math.abs(this.trolleyVx) < 0.8 && moveX === 0) this.trolleyVx = 0;

    this.trolleyX += this.trolleyVx * dt;
    if (this.trolleyX < this.railLeft) {
      this.trolleyX = this.railLeft;
      this.trolleyVx = 0;
    } else if (this.trolleyX > this.railRight) {
      this.trolleyX = this.railRight;
      this.trolleyVx = 0;
    }

    // 2. Vertical cable hoist movement
    if (moveY !== 0) {
      this.cableLength = Math.max(
        this.minCable,
        Math.min(this.maxCable, this.cableLength + moveY * this.cableSpeed * dt)
      );
      this.winchAngle += moveY * 9 * dt;
    }

    // 3. Realistic damped pendulum swinging physics driven by trolley & ship accelerations
    const trolleyAccel = (this.trolleyVx - this.prevTrolleyVx) / Math.max(dt, 0.004);
    const effectiveLen = Math.max(42, this.cableLength + (this.attached ? this.attached.height * 0.5 : 0));
    const gravity = 780;
    const massDamp = this.attached ? 1.25 : 1.75;
    const waveWind = Math.sin(environment.time * 1.9) * 0.25 * environment.waveScale;

    const angularAccel =
      -(gravity / effectiveLen) * Math.sin(this.swingAngle) -
      (trolleyAccel / effectiveLen) * Math.cos(this.swingAngle) +
      waveWind -
      this.swingVel * massDamp;

    this.swingVel += angularAccel * dt;
    this.swingAngle += this.swingVel * dt;
    this.swingAngle = Math.max(-0.56, Math.min(0.56, this.swingAngle));

    // Respawn supply loader container after pickup
    if (!this.supplyBox) {
      this.supplyRespawnTimer -= dt;
      if (this.supplyRespawnTimer <= 0) {
        this._spawnSupplyContainer();
      }
    }

    // 4. Compute hook position & update live snap preview when carrying
    const { hookX, hookY } = this.getHookScreenPosition(renderer, camera, ship);
    if (this.attached) {
      const preview = this.cargo.computeSnapPreview(
        hookX,
        hookY + 12,
        this.attached.span,
        camera,
        ship
      );
      this.cargo.setCranePreview(preview);
    } else {
      this.cargo.setCranePreview(null);
    }

    // 5. Handle attach / release action
    if (actionPressed) {
      this._handleAttachOrRelease(renderer, camera, ship, environment, hookX, hookY);
    }
  }

  _handleAttachOrRelease(renderer, camera, ship, environment, hookX, hookY) {
    this.sound.unlock();

    if (!this.attached) {
      // Try attaching supply loader container first
      if (this.supplyBox) {
        const sup = this.getSupplyScreenPosition(renderer, camera, ship, environment);
        if (Math.hypot(hookX - sup.x, hookY - (sup.y - 10)) <= 44) {
          this.attached = { ...this.supplyBox };
          this.supplyBox = null;
          this.supplyRespawnTimer = 0.7;
          this.sound.playPickup();
          this.cargo._notify(`CRANE ATTACHED ${this.attached.label}!`);
          if (this.cargo.onPickup) this.cargo.onPickup(this.attached);
          return;
        }
      }

      // Try attaching top container from ship deck or sliding unstable container
      const grabbed = this.cargo.grabNearestToScreenPoint(hookX, hookY + 12, camera, ship, 44);
      if (grabbed && grabbed !== 'BLOCKED') {
        this.attached = grabbed;
        this.cargo._notify(`CRANE LIFTED ${grabbed.label}`);
      } else if (!grabbed) {
        this.sound.playInvalid();
        this.cargo._notify('LOWER HOOK OVER CONTAINER TO ATTACH', true);
      }
      return;
    }

    // Releasing an attached container
    const sup = this.getSupplyScreenPosition(renderer, camera, ship, environment);
    if (Math.hypot(hookX - sup.x, hookY - (sup.y - 10)) <= 52) {
      this.cargo.returnToStaging(this.attached);
      this.attached = null;
      this.cargo.setCranePreview(null);
      return;
    }

    const preview = this.cargo.computeSnapPreview(hookX, hookY + 12, this.attached.span, camera, ship);
    if (preview && preview.valid) {
      const swingVx = Math.cos(this.swingAngle) * this.swingVel * this.cableLength;
      this.cargo.placeFromCrane(this.attached, preview, hookX, hookY + 12, swingVx, camera, ship);
      this.attached = null;
      this.cargo.setCranePreview(null);
    } else if (preview && !preview.valid) {
      this.sound.playInvalid();
      this.cargo._notify(preview.reason || 'INVALID PLACEMENT', true);
    } else {
      // Released over open water away from deck
      const worldX = hookX + camera.x - camera.shakeX;
      const worldY = hookY + 12 - camera.swayY;
      const swingVx = Math.cos(this.swingAngle) * this.swingVel * this.cableLength;
      this.cargo.dropFreefallFromScreen(
        this.attached,
        worldX,
        worldY,
        ship.vx + swingVx * 0.5,
        30,
        -this.swingAngle,
        this.swingVel * 0.8
      );
      this.attached = null;
      this.cargo.setCranePreview(null);
    }
  }

  render(renderer, camera, ship, environment) {
    const { ctx } = renderer;
    const railY = this.getRailScreenY(renderer, camera);
    const leftX = camera.worldToScreenX(ship.x + this.railLeft - 24, 1.0);
    const rightX = camera.worldToScreenX(ship.x + this.railRight + 24, 1.0);
    const { pivotX, pivotY, hookX, hookY } = this.getHookScreenPosition(renderer, camera, ship);

    // 1. Floating Supply Loader Barge beside stern feeding containers to the crane
    const sup = this.getSupplyScreenPosition(renderer, camera, ship, environment);
    ctx.save();
    ctx.translate(sup.x, sup.y);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-48, 0, 96, 14);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-48, 0, 96, 3);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 7px "Cascadia Code", Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CRANE LOADER', 0, 11);

    if (this.supplyBox) {
      this.cargo._drawContainerSprite(
        ctx,
        -this.supplyBox.width * 0.5,
        -this.supplyBox.height,
        this.supplyBox.width,
        this.supplyBox.height,
        this.supplyBox.color,
        this.supplyBox.label,
        1
      );
    }
    ctx.restore();

    // 2. Overhead Gantry Rail Girder & Support Masts
    ctx.save();
    ctx.globalAlpha = this.enabled || this.attached ? 0.96 : 0.72;

    // Support pillars down toward supply barge & rail ends
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(leftX + 12, railY);
    ctx.lineTo(sup.x - 36, sup.y);
    ctx.stroke();

    // Horizontal steel crane girder
    ctx.fillStyle = '#334155';
    ctx.fillRect(leftX, railY - 7, rightX - leftX, 8);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(leftX, railY - 2, rightX - leftX, 2.5);

    // 3. Moving Trolley Carriage + Spinning Winch Drum
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(pivotX - 18, railY - 12, 36, 13);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(pivotX - 12, railY - 9, 24, 7);

    // Spinning winch spool
    ctx.save();
    ctx.translate(pivotX, railY - 5);
    ctx.rotate(this.winchAngle);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(4, 0);
    ctx.moveTo(0, -4);
    ctx.lineTo(0, 4);
    ctx.stroke();
    ctx.restore();

    // 4. Dual Steel Hoisting Cables
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(pivotX - 5, pivotY);
    ctx.lineTo(hookX - 5, hookY);
    ctx.moveTo(pivotX + 5, pivotY);
    ctx.lineTo(hookX + 5, hookY);
    ctx.stroke();

    // 5. Swinging Spreader Frame + Attached Container
    ctx.save();
    ctx.translate(hookX, hookY);
    ctx.rotate(-this.swingAngle * 0.9);

    const preview = this.cargo.cranePreview;
    const ledColor = this.attached
      ? preview?.valid
        ? '#34d399'
        : preview
          ? '#fb7185'
          : '#fbbf24'
      : '#38bdf8';

    // Spreader beam
    const beamW = this.attached ? this.attached.width + 6 : 36;
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = ledColor;
    ctx.lineWidth = 1.8;
    ctx.fillRect(-beamW * 0.5, -4, beamW, 8);
    ctx.strokeRect(-beamW * 0.5, -4, beamW, 8);

    // Status LED
    ctx.fillStyle = ledColor;
    ctx.beginPath();
    ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();

    if (this.attached) {
      this.cargo._drawContainerSprite(
        ctx,
        -this.attached.width * 0.5,
        5,
        this.attached.width,
        this.attached.height,
        this.attached.color,
        this.attached.label,
        1
      );
    }

    ctx.restore();
    ctx.restore();
    renderer.countDraw(6);
  }
}
