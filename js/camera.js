import { Vector2 } from './physics.js';

/**
 * 2D Camera with exponential smoothing, velocity look-ahead, dynamic zoom, and trauma shake.
 */
export class Camera2D {
  constructor(viewportWidth = 1280, viewportHeight = 720) {
    this.position = new Vector2(0, 0);
    this.viewportWidth = viewportWidth;
    this.viewportHeight = viewportHeight;
    this.zoom = 1;
    this.baseZoom = 1;
    this.followSmoothing = 6.5;
    this.zoomSmoothing = 3.2;
    this.lookAheadFactor = 0.34;
    this.trauma = 0;
    this.shakeOffset = new Vector2(0, 0);
  }

  setViewport(width, height) {
    this.viewportWidth = Math.max(1, width);
    this.viewportHeight = Math.max(1, height);
    // Keep world framing consistent across desktop and compact screens
    const minDim = Math.min(this.viewportWidth, this.viewportHeight);
    this.baseZoom = Vector2.clamp(minDim / 760, 0.72, 1.18);
  }

  snapTo(targetPos) {
    this.position.set(targetPos.x, targetPos.y);
    this.zoom = this.baseZoom;
  }

  addTrauma(amount) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  update(targetPos, targetVelocity, worldBounds, dt) {
    const desiredX = targetPos.x + targetVelocity.x * this.lookAheadFactor;
    const desiredY = targetPos.y + targetVelocity.y * this.lookAheadFactor;

    const followAlpha = 1 - Math.exp(-this.followSmoothing * dt);
    this.position.x += (desiredX - this.position.x) * followAlpha;
    this.position.y += (desiredY - this.position.y) * followAlpha;

    // Slightly zoom out at high speed for better forward visibility
    const speedRatio = Vector2.clamp(targetVelocity.length() / 260, 0, 1);
    const targetZoom = this.baseZoom * (1.02 - speedRatio * 0.14);
    const zoomAlpha = 1 - Math.exp(-this.zoomSmoothing * dt);
    this.zoom += (targetZoom - this.zoom) * zoomAlpha;

    // Clamp camera to world edges when viewport is smaller than world
    const halfViewW = (this.viewportWidth * 0.5) / this.zoom;
    const halfViewH = (this.viewportHeight * 0.5) / this.zoom;

    if (worldBounds.width > halfViewW * 2) {
      this.position.x = Vector2.clamp(this.position.x, halfViewW, worldBounds.width - halfViewW);
    } else {
      this.position.x = worldBounds.width * 0.5;
    }

    if (worldBounds.height > halfViewH * 2) {
      this.position.y = Vector2.clamp(this.position.y, halfViewH, worldBounds.height - halfViewH);
    } else {
      this.position.y = worldBounds.height * 0.5;
    }

    // Decay trauma-based screen shake
    if (this.trauma > 0.001) {
      const shakePower = this.trauma * this.trauma * 16;
      this.shakeOffset.set(
        (Math.random() * 2 - 1) * shakePower,
        (Math.random() * 2 - 1) * shakePower
      );
      this.trauma = Math.max(0, this.trauma - dt * 1.9);
    } else {
      this.trauma = 0;
      this.shakeOffset.set(0, 0);
    }
  }

  applyTransform(ctx) {
    ctx.translate(
      this.viewportWidth * 0.5 + this.shakeOffset.x,
      this.viewportHeight * 0.5 + this.shakeOffset.y
    );
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.position.x, -this.position.y);
  }
}
