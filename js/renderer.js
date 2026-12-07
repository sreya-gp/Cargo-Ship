import { WORLD_CONFIG } from './config.js';

/**
 * Optimized 2D HTML5 Canvas renderer with DPR capping, resize-cached backdrops, and draw-call telemetry.
 */
export class CanvasRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.width = 1280;
    this.height = 720;
    this.dpr = 1;
    this.drawCalls = 0;

    // Offscreen cache for static multi-stop sky base gradient (rebuilt only on resize)
    this.skyCache = document.createElement('canvas');
    this.skyCacheCtx = this.skyCache.getContext('2d');
    this.skyCacheDirty = true;
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, WORLD_CONFIG.maxDpr);
    this.width = Math.max(1, window.innerWidth);
    this.height = Math.max(1, window.innerHeight);

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);

    this.skyCache.width = Math.max(1, Math.floor(this.width));
    this.skyCache.height = Math.max(1, Math.floor(this.height * WORLD_CONFIG.horizonRatio + 8));
    this.skyCacheDirty = true;

    return { width: this.width, height: this.height };
  }

  getHorizonY() {
    return this.height * WORLD_CONFIG.horizonRatio;
  }

  beginFrame() {
    this.drawCalls = 0;
    this.ctx.save();
    this.ctx.scale(this.dpr, this.dpr);
  }

  endFrame() {
    this.ctx.restore();
  }

  countDraw(n = 1) {
    this.drawCalls += n;
  }
}
