import { WORLD_CONFIG } from './config.js';

/**
 * Smooth side-scrolling 2D camera with exponential damping, look-ahead, and culling helpers.
 */
export class Camera2D {
  constructor(viewportWidth = 1280, viewportHeight = 720) {
    this.x = 0;
    this.y = 0;
    this.viewportWidth = viewportWidth;
    this.viewportHeight = viewportHeight;
    this.smoothing = 4.2;
    this.lookAheadFactor = 0.95;
    this.swayClock = 0;
    this.swayY = 0;
  }

  setViewport(width, height) {
    this.viewportWidth = Math.max(1, width);
    this.viewportHeight = Math.max(1, height);
    this.clampToWorld();
  }

  snapTo(targetX) {
    const desired = targetX - this.viewportWidth * 0.36;
    this.x = Math.max(0, Math.min(WORLD_CONFIG.width - this.viewportWidth, desired));
  }

  update(targetX, targetVx, visualFacing = 1, dt = 0.016) {
    this.swayClock += dt;
    // Place ship comfortably off-center toward the direction it is facing + velocity look-ahead
    const framingOffset = visualFacing >= 0 ? 0.34 : 0.66;
    const desiredX = targetX - this.viewportWidth * framingOffset + targetVx * this.lookAheadFactor;
    const alpha = 1 - Math.exp(-this.smoothing * dt);
    this.x += (desiredX - this.x) * alpha;
    this.clampToWorld();

    // Gentle ocean swell camera breathing
    this.swayY = Math.sin(this.swayClock * 1.1) * 1.8;
  }

  clampToWorld() {
    const maxX = Math.max(0, WORLD_CONFIG.width - this.viewportWidth);
    if (this.x < 0) this.x = 0;
    if (this.x > maxX) this.x = maxX;
  }

  /**
   * Computes screen X for a world coordinate under a given parallax multiplier.
   */
  worldToScreenX(worldX, parallax = 1.0) {
    return worldX - this.x * parallax;
  }

  /**
   * Viewport frustum culling check to skip off-screen environmental props.
   */
  isVisible(worldX, marginWidth, parallax = 1.0) {
    const sx = this.worldToScreenX(worldX, parallax);
    return sx + marginWidth >= -80 && sx - marginWidth <= this.viewportWidth + 80;
  }
}
