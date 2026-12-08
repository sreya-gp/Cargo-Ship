/**
 * Procedural Offscreen Sprite & Glow Atlas for crisp 60 FPS animated 2D game-art rendering.
 */
export class SpriteAtlas {
  constructor() {
    this.glowSprites = new Map();
    this._buildGlowSprite('gold', 'rgba(253, 224, 71, 0.85)', 'rgba(251, 146, 60, 0)');
    this._buildGlowSprite('cyan', 'rgba(56, 189, 248, 0.85)', 'rgba(14, 165, 233, 0)');
    this._buildGlowSprite('emerald', 'rgba(52, 211, 153, 0.85)', 'rgba(16, 185, 129, 0)');
    this._buildGlowSprite('crimson', 'rgba(244, 63, 94, 0.85)', 'rgba(225, 29, 72, 0)');
  }

  _buildGlowSprite(key, innerColor, outerColor) {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    g.addColorStop(0, innerColor);
    g.addColorStop(0.35, innerColor.replace('0.85', '0.32'));
    g.addColorStop(1, outerColor);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    this.glowSprites.set(key, c);
  }

  drawGlow(ctx, key, x, y, radius, alpha = 1) {
    const sprite = this.glowSprites.get(key);
    if (!sprite) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
  }
}
