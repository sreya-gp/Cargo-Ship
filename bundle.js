(() => {

// === js/config.js ===
/**
 * Global world, parallax, lighting, and rendering constants for G0269 Cargo Ship.
 */
const WORLD_CONFIG = Object.freeze({
  width: 7200,
  horizonRatio: 0.55,
  maxDpr: 2,
  waterlineOffset: 16,
});
const PARALLAX_SPEEDS = Object.freeze({
  skyAndClouds: 0.08,
  mountainsAndFog: 0.18,
  distantShips: 0.34,
  harborAndCranes: 0.62,
  waterMid: 1.0,
  waterForeground: 1.18,
});
const PALETTE = Object.freeze({
  skyTop: '#0d3b66',
  skyMid: '#2a6f97',
  skyWarm: '#f4a261',
  skyHorizon: '#ffd166',
  sunCore: '#fffbeb',
  sunGlow: '#f59e0b',
  mountainFar: '#3d5a80',
  mountainMid: '#294364',
  mountainNear: '#1d3557',
  oceanDeep: '#052942',
  oceanMid: '#0b4f78',
  oceanBright: '#157aa8',
  oceanFore: '#073553',
  containerColors: ['#e63946', '#0ea5e9', '#f59e0b', '#10b981', '#8b5cf6', '#f97316'],
});
const GameState = Object.freeze({
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  GAME_OVER: 'GAME_OVER',
});
const LEVEL_CONFIGS = Object.freeze({
  1: {
    id: 1,
    name: 'TRAINING HARBOR',
    subtitle: 'Complete 5 harbor cadet missions to earn Open Sea clearance.',
    startX: 620,
    waveScale: 1.0,
    timeLimit: 120,
    requiredCargo: 4,
    minStability: 60,
    portZone: { startX: 5060, endX: 5560, dockX: 5310 },
  },
  2: {
    id: 2,
    name: 'UNSTABLE WATERS',
    subtitle: '3 progressive cargo deliveries + final harbor navigation gauntlet.',
    startX: 500,
    waveScale: 1.32,
    timeLimit: 95,
    requiredCargo: 4,
    minStability: 70,
    portZone: { startX: 6380, endX: 6840, dockX: 6610 },
  },
  3: {
    id: 3,
    name: 'INDUSTRIAL CARGO HARBOR',
    subtitle: 'Operate cranes, balance heavy cargo, and navigate the industrial harbor to dock.',
    startX: 480,
    waveScale: 1.55,
    timeLimit: 135,
    requiredCargo: 6,
    minStability: 75,
    portZone: { startX: 6350, endX: 6850, dockX: 6600 },
  },
  4: {
    id: 4,
    name: 'FINAL STORM SURVIVAL',
    subtitle: 'Survive extreme storm swells, balance unstable cargo, and reach the emergency harbor.',
    startX: 480,
    waveScale: 2.2,
    timeLimit: 140,
    requiredCargo: 7,
    minStability: 70,
    portZone: { startX: 6350, endX: 6850, dockX: 6600 },
  },
  5: {
    id: 5,
    name: 'ULTIMATE CARGO CHAMPIONSHIP',
    subtitle: 'Final multi-stage championship: crane loading, heavy cargo balance, storm waves, AI traffic & timed docking.',
    startX: 480,
    waveScale: 2.35,
    timeLimit: 130,
    requiredCargo: 8,
    minStability: 74,
    portZone: { startX: 6350, endX: 6850, dockX: 6600 },
  },
});


// === js/audio.js ===
/**
 * Procedural Web Audio sound effects for cargo crane pickup, snapping placement, and alerts.
 */
class SoundSystem {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.55;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.55, this.ctx.currentTime, 0.03);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  playPickup() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.11);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /**
   * Plays a metallic container latch + weighted deck thud scaled by container span (1..3).
   */
  playSnap(span = 1) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;

    // Low steel thud
    const thud = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    const baseFreq = span === 3 ? 88 : span === 2 ? 108 : 132;
    thud.type = 'sine';
    thud.frequency.setValueAtTime(baseFreq, now);
    thud.frequency.exponentialRampToValueAtTime(36, now + 0.18);

    thudGain.gain.setValueAtTime(0.001, now);
    thudGain.gain.linearRampToValueAtTime(0.28, now + 0.015);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    thud.connect(thudGain);
    thudGain.connect(this.masterGain);
    thud.start(now);
    thud.stop(now + 0.22);

    // Metallic twist-lock chime
    const lock = this.ctx.createOscillator();
    const lockGain = this.ctx.createGain();
    lock.type = 'triangle';
    lock.frequency.setValueAtTime(520 + (3 - span) * 80, now + 0.03);
    lock.frequency.setValueAtTime(780 + (3 - span) * 90, now + 0.08);

    lockGain.gain.setValueAtTime(0.001, now + 0.03);
    lockGain.gain.linearRampToValueAtTime(0.12, now + 0.045);
    lockGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    lock.connect(lockGain);
    lockGain.connect(this.masterGain);
    lock.start(now + 0.03);
    lock.stop(now + 0.24);
  }

  playInvalid() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.linearRampToValueAtTime(115, now + 0.16);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playWarning(critical = false) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const pulses = critical ? 2 : 1;
    for (let i = 0; i < pulses; i++) {
      const start = now + i * 0.18;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(critical ? 440 : 330, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.08, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.13);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.14);
    }
  }

  playSlideBreak() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.22);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.15, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playSplash(weight = 24) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const duration = 0.52;
    const sampleRate = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, Math.floor(sampleRate * duration), sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleRate * 0.18));
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + duration);
    filter.Q.value = 0.8;

    const gain = this.ctx.createGain();
    const vol = Math.min(0.32, 0.14 + weight * 0.004);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  playMissionComplete() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const start = now + i * 0.06;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  }

  playVictoryFanfare() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((freq, i) => {
      const start = now + i * 0.09;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.16, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.65);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.68);
    });
  }

  playTimeWarning(seconds) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const pulses = seconds <= 15 ? 2 : 1;
    for (let i = 0; i < pulses; i++) {
      const start = now + i * 0.16;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(seconds <= 15 ? 580 : 460, start);
      osc.frequency.exponentialRampToValueAtTime(seconds <= 15 ? 410 : 370, start + 0.13);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.13, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.15);
    }
  }

  playCountdownTick() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(780, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playGameOver() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = [240, 185, 130];
    notes.forEach((freq, i) => {
      const start = now + i * 0.16;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.linearRampToValueAtTime(freq * 0.85, start + 0.24);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  playCollisionImpact() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;

    // Low metallic hull crunch
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.28);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.32);

    // Concurrent water splash burst
    this.playSplash(32);
  }

  playThunder(intensity = 1.0) {
    if (!this.enabled) return;
    this._ensureContext();
    const now = this.ctx.currentTime;
    const duration = 1.6 + Math.random() * 0.8;

    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.pow(1 - i / bufferSize, 1.4);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(160, now);
    filter.frequency.exponentialRampToValueAtTime(48, now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.32 * Math.min(1.2, intensity), now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
  }
}


// === js/sprites.js ===
/**
 * Procedural Offscreen Sprite & Glow Atlas for crisp 60 FPS animated 2D game-art rendering.
 */
class SpriteAtlas {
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


// === js/renderer.js ===

/**
 * Optimized 2D HTML5 Canvas renderer with DPR capping, resize-cached backdrops, and draw-call telemetry.
 */
class CanvasRenderer {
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


// === js/camera.js ===

/**
 * Smooth side-scrolling 2D camera with exponential damping, look-ahead, and culling helpers.
 */
class Camera2D {
  constructor(viewportWidth = 1280, viewportHeight = 720) {
    this.x = 0;
    this.y = 0;
    this.viewportWidth = viewportWidth;
    this.viewportHeight = viewportHeight;
    this.smoothing = 4.2;
    this.lookAheadFactor = 0.95;
    this.swayClock = 0;
    this.swayY = 0;
    this.trauma = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.zoom = 1.0;
  }

  addTrauma(amount) {
    this.trauma = Math.min(1, this.trauma + amount);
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

  update(targetX, targetVx, visualFacing = 1, dt = 0.016, inNarrowChannel = false) {
    this.swayClock += dt;
    // Place ship comfortably off-center toward the direction it is facing + velocity look-ahead
    const framingOffset = visualFacing >= 0 ? 0.34 : 0.66;
    const desiredX = targetX - this.viewportWidth * framingOffset + targetVx * this.lookAheadFactor;
    const alpha = 1 - Math.exp(-this.smoothing * dt);
    this.x += (desiredX - this.x) * alpha;
    this.clampToWorld();

    // Cinematic zoom: tighten framing in narrow harbor channels, widen at high speed
    const speedRatio = Math.min(1, Math.abs(targetVx) / 210);
    const targetZoom = inNarrowChannel ? 1.1 : 1.0 - speedRatio * 0.05;
    this.zoom += (targetZoom - this.zoom) * Math.min(1, 2.4 * dt);

    // Decay trauma-based impact screen shake
    if (this.trauma > 0.002) {
      const power = this.trauma * this.trauma * 18;
      this.shakeX = (Math.random() * 2 - 1) * power;
      this.shakeY = (Math.random() * 2 - 1) * power;
      this.trauma = Math.max(0, this.trauma - dt * 2.2);
    } else {
      this.trauma = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }

    // Gentle ocean swell camera breathing + impact shake
    this.swayY = Math.sin(this.swayClock * 1.1) * 1.8 + this.shakeY;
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
    return worldX - this.x * parallax + this.shakeX * parallax;
  }

  /**
   * Viewport frustum culling check to skip off-screen environmental props.
   */
  isVisible(worldX, marginWidth, parallax = 1.0) {
    const sx = this.worldToScreenX(worldX, parallax);
    return sx + marginWidth >= -80 && sx - marginWidth <= this.viewportWidth + 80;
  }
}


// === js/environment.js ===


/**
 * 5-Layer Parallax Ocean & Industrial Harbor Environment.
 * Every environmental element is continuously animated using delta-time.
 */
class EnvironmentSystem {
  constructor() {
    this.time = 0;
    this.sprites = new SpriteAtlas();
    this.clouds = [];
    this.seagulls = [];
    this.farMountains = [];
    this.nearMountains = [];
    this.fogBands = [];
    this.distantShips = [];
    this.cranes = [];
    this.containerStacks = [];
    this.backWarehouses = [];
    this.warehouses = [];
    this.loadingPlatforms = [];
    this.cargoTrucks = [];
    this.portWorkers = [];
    this.forklifts = [];
    this.buoys = [];
    this.waveSplashes = [];
    this.windTurbines = [];
    this.harborTug = { x: 840, speed: 34, minX: 280, maxX: 2250, phase: 0 };
    this.nearSeagulls = [];
    this.sunScreenRatioX = 0.66;
    this.waveScale = 1.0;
    this.targetWaveScale = 1.0;
    this.waveDirection = 1;

    // Dynamic weather state (0 = clear, 0.45 = rain, 1.0 = severe storm)
    this.stormIntensity = 0;
    this.targetStormIntensity = 0;
    this.windForce = 0;
    this.windGustPhase = 0;
    this.lightningFlash = 0;
    this.lightningTimer = 5.0;
    this.lightningBolt = null;
    this.onThunder = null;
    this.rainDrops = Array.from({ length: 130 }, () => ({
      x: Math.random() * 1800,
      y: Math.random() * 900,
      len: 14 + Math.random() * 18,
      speed: 520 + Math.random() * 260,
    }));
  }

  setWaveScale(scale) {
    this.targetWaveScale = scale;
    this.targetStormIntensity = scale <= 1.05 ? 0 : Math.min(1, (scale - 1.0) / 1.05);
  }

  setSunsetTheme(enabled) {
    this.sunsetTheme = Boolean(enabled);
  }

  getWindForce() {
    return this.windForce;
  }

  initialize() {
    this._initClouds();
    this._initSeagulls();
    this._initMountains();
    this._initFogBands();
    this._initDistantShips();
    this._initHarborProps();
    this._initBuoys();
    this._initAmbientSplashes();
  }

  _initAmbientSplashes() {
    this.waveSplashes = Array.from({ length: 28 }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 2.5,
      age: 0,
      life: 0.6,
    }));
    this._splashSpawnTimer = 0;

    this.windTurbines = [
      { x: 480, height: 52, speed: 1.8, phase: 0.4 },
      { x: 760, height: 58, speed: 2.1, phase: 1.9 },
      { x: 1680, height: 54, speed: 1.9, phase: 3.1 },
      { x: 2340, height: 60, speed: 2.2, phase: 0.8 },
    ];

    this.nearSeagulls = Array.from({ length: 6 }, (_, i) => ({
      x: i * 420 + Math.random() * 140,
      yRatio: 0.41 + (i % 3) * 0.045,
      speed: 58 + Math.random() * 24,
      scale: 0.95 + (i % 2) * 0.25,
      flapSpeed: 6.2 + Math.random() * 1.8,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  _initClouds() {
    this.clouds = [];
    const tiers = [
      { count: 7, scaleMin: 0.55, scaleMax: 0.8, yMin: 0.08, yMax: 0.2, speed: 6, alpha: 0.55 },
      { count: 8, scaleMin: 0.85, scaleMax: 1.25, yMin: 0.14, yMax: 0.31, speed: 12, alpha: 0.8 },
      { count: 6, scaleMin: 1.15, scaleMax: 1.55, yMin: 0.22, yMax: 0.38, speed: 19, alpha: 0.92 },
    ];

    tiers.forEach((tier, tierIdx) => {
      for (let i = 0; i < tier.count; i++) {
        this.clouds.push({
          x: (i / tier.count) * 2600 + Math.random() * 240,
          yRatio: tier.yMin + Math.random() * (tier.yMax - tier.yMin),
          scale: tier.scaleMin + Math.random() * (tier.scaleMax - tier.scaleMin),
          speed: tier.speed * (0.85 + Math.random() * 0.3),
          alpha: tier.alpha,
          tier: tierIdx,
          puffs: 4 + Math.floor(Math.random() * 3),
          seed: Math.random() * 100,
        });
      }
    });
  }

  _initSeagulls() {
    this.seagulls = Array.from({ length: 14 }, (_, i) => ({
      x: Math.random() * 2200,
      yRatio: 0.12 + (i % 5) * 0.055 + Math.random() * 0.04,
      speed: 36 + Math.random() * 28,
      scale: 0.58 + (i % 3) * 0.24,
      flapSpeed: 5.5 + Math.random() * 2.4,
      phase: Math.random() * Math.PI * 2,
      bobAmp: 6 + Math.random() * 6,
    }));
  }

  _initMountains() {
    // Procedural multi-ridge mountain silhouettes spanning parallax layer 2
    this.farMountains = [];
    this.nearMountains = [];
    const span = 3200;

    for (let x = -200; x <= span; x += 140) {
      this.farMountains.push({
        x,
        height: 90 + Math.sin(x * 0.0045) * 55 + Math.cos(x * 0.011) * 32,
      });
    }

    for (let x = -200; x <= span; x += 110) {
      this.nearMountains.push({
        x,
        height: 62 + Math.cos(x * 0.006 + 1.1) * 38 + Math.sin(x * 0.015) * 24,
      });
    }
  }

  _initFogBands() {
    this.fogBands = Array.from({ length: 8 }, (_, i) => ({
      x: i * 380 + Math.random() * 120,
      yOffset: -18 + (i % 3) * 14,
      width: 340 + Math.random() * 220,
      height: 28 + Math.random() * 18,
      speed: (i % 2 === 0 ? 1 : -1) * (10 + Math.random() * 8),
      alpha: 0.14 + Math.random() * 0.1,
    }));
  }

  _initDistantShips() {
    this.distantShips = [
      { x: 420, speed: 16, scale: 0.68, kind: 'tanker', phase: 0.4, smokeTimer: 0 },
      { x: 1450, speed: -14, scale: 0.54, kind: 'freighter', phase: 1.9, smokeTimer: 0 },
      { x: 2380, speed: 20, scale: 0.78, kind: 'container', phase: 3.1, smokeTimer: 0 },
      { x: 3250, speed: -12, scale: 0.5, kind: 'tanker', phase: 4.5, smokeTimer: 0 },
    ];
  }

  _initHarborProps() {
    // Deep industrial port skyline (0.42x parallax)
    this.backWarehouses = [
      { x: 140, width: 170, height: 68, hasStacks: true },
      { x: 460, width: 210, height: 82, hasSilos: true },
      { x: 860, width: 185, height: 74, hasStacks: true },
      { x: 1240, width: 230, height: 88, hasSilos: true },
      { x: 1680, width: 195, height: 76, hasStacks: true },
    ];

    // Giant ship-to-shore gantry cranes & container yards span x = 80..3200 in Layer 4 (0.62x parallax)
    this.cranes = [
      { x: 260, height: 245, boomLen: 180, color: '#dc2626', trolleyPhase: 0.2, trolleySpeed: 0.55 },
      { x: 660, height: 270, boomLen: 198, color: '#ea580c', trolleyPhase: 1.8, trolleySpeed: 0.48 },
      { x: 1120, height: 238, boomLen: 174, color: '#d97706', trolleyPhase: 3.1, trolleySpeed: 0.62 },
      { x: 1660, height: 280, boomLen: 205, color: '#dc2626', trolleyPhase: 0.9, trolleySpeed: 0.52 },
      { x: 2220, height: 252, boomLen: 185, color: '#ea580c', trolleyPhase: 2.5, trolleySpeed: 0.58 },
      { x: 2740, height: 264, boomLen: 192, color: '#d97706', trolleyPhase: 4.1, trolleySpeed: 0.5 },
    ];

    // Foreground harbor warehouses & loading platforms
    this.warehouses = [
      { x: 60, width: 155, height: 74, label: 'BERTH 01 DEPOT', roofColor: '#334155' },
      { x: 960, width: 165, height: 78, label: 'COLD STORAGE', roofColor: '#1e3a5f' },
      { x: 1940, width: 175, height: 80, label: 'G0269 LOGISTICS', roofColor: '#334155' },
      { x: 2560, width: 150, height: 70, label: 'CARGO SHED 04', roofColor: '#1e3a5f' },
    ];

    this.loadingPlatforms = [
      { x: 430, width: 115, armPhase: 0.4 },
      { x: 1410, width: 120, armPhase: 2.1 },
      { x: 2420, width: 115, armPhase: 3.7 },
    ];

    // Moving cargo semi-trucks along the harbor quay roadway
    this.cargoTrucks = [
      { x: 180, minX: 40, maxX: 1350, speed: 58, color: '#e63946', cabColor: '#f8fafc', hasCargo: true },
      { x: 1180, minX: 200, maxX: 1920, speed: -72, color: '#0ea5e9', cabColor: '#fde047', hasCargo: true },
      { x: 1640, minX: 900, maxX: 2850, speed: 64, color: '#10b981', cabColor: '#f8fafc', hasCargo: true },
      { x: 2640, minX: 1450, maxX: 3020, speed: -54, color: '#f59e0b', cabColor: '#e2e8f0', hasCargo: false },
    ];

    // Dockside forklifts shuttling pallets
    this.forklifts = [
      { x: 320, minX: 240, maxX: 520, speed: 26 },
      { x: 1320, minX: 1220, maxX: 1540, speed: -28 },
      { x: 2140, minX: 2040, maxX: 2360, speed: 24 },
    ];

    // Animated port workers in high-vis vests walking & marshaling along the dock
    this.portWorkers = Array.from({ length: 12 }, (_, i) => ({
      x: 160 + i * 245,
      minX: 110 + i * 245,
      maxX: 250 + i * 245,
      speed: (i % 2 === 0 ? 1 : -1) * (12 + (i % 3) * 4),
      vestColor: i % 2 === 0 ? '#facc15' : '#fb923c',
      phase: i * 1.3,
      marshaling: i % 3 === 0,
    }));

    this.containerStacks = [];
    const yardSpots = [230, 560, 780, 855, 1180, 1255, 1550, 1780, 1855, 2140, 2295, 2860, 2940];
    yardSpots.forEach((sx, idx) => {
      const tiers = 2 + (idx % 3);
      const colors = [];
      for (let t = 0; t < tiers; t++) {
        colors.push(PALETTE.containerColors[(idx + t * 2) % PALETTE.containerColors.length]);
      }
      this.containerStacks.push({ x: sx, width: 64, height: 22, tiers, colors });
    });
  }

  _initBuoys() {
    this.buoys = [];
    for (let x = 900; x < WORLD_CONFIG.width - 300; x += 780) {
      this.buoys.push({
        x,
        color: (x / 780) % 2 === 0 ? '#ef4444' : '#10b981',
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  /**
   * Multi-frequency wave height at world X used both for rendering and hero ship buoyancy.
   */
  getWaveDirection() {
    return this.waveDirection;
  }

  getWaveHeight(worldX, time = this.time) {
    const dir = this.waveDirection || 1;
    const stormSwell =
      this.stormIntensity > 0.05
        ? Math.sin(worldX * 0.0065 - time * 2.3 * dir) * 11.5 * this.stormIntensity
        : 0;
    return (
      (Math.sin(worldX * 0.011 + time * 1.9 * dir) * 8.5 +
        Math.cos(worldX * 0.023 - time * 1.35 * dir) * 4.2 +
        Math.sin(worldX * 0.041 + time * 2.7) * 2.1) *
        this.waveScale +
      stormSwell
    );
  }

  getWaveSlope(worldX, time = this.time) {
    const eps = 12;
    const y1 = this.getWaveHeight(worldX - eps, time);
    const y2 = this.getWaveHeight(worldX + eps, time);
    return Math.atan2(y2 - y1, eps * 2);
  }

  update(dt) {
    this.time += dt;
    this.waveScale += (this.targetWaveScale - this.waveScale) * Math.min(1, dt * 1.4);

    // Clouds drift continuously
    for (const cloud of this.clouds) {
      cloud.x += cloud.speed * dt;
      if (cloud.x > 2600) cloud.x = -260;
    }

    // Seagulls glide across the sky
    for (const gull of this.seagulls) {
      gull.x += gull.speed * dt;
      if (gull.x > 2350) {
        gull.x = -120;
      }
    }

    // Atmospheric fog bands drift gently
    for (const fog of this.fogBands) {
      fog.x += fog.speed * dt;
      if (fog.x > 3100) fog.x = -420;
      if (fog.x < -450) fog.x = 3050;
    }

    // Smooth weather transitions, wind gusts, rain, and lightning
    this.stormIntensity += (this.targetStormIntensity - this.stormIntensity) * Math.min(1, 0.45 * dt);
    this.windGustPhase += dt * 1.15;
    this.windForce = -(22 + 28 * Math.sin(this.windGustPhase)) * this.stormIntensity;
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.8);

    if (this.stormIntensity > 0.15) {
      const w = typeof window !== 'undefined' ? window.innerWidth : 1400;
      const h = typeof window !== 'undefined' ? window.innerHeight : 800;
      for (const drop of this.rainDrops) {
        drop.x += this.windForce * 2.6 * dt;
        drop.y += drop.speed * (0.7 + this.stormIntensity * 0.5) * dt;
        if (drop.y > h) {
          drop.y = -25;
          drop.x = Math.random() * (w + 300);
        }
        if (drop.x < -80) drop.x = w + 60;
      }

      if (this.stormIntensity > 0.45) {
        this.lightningTimer -= dt;
        if (this.lightningTimer <= 0) {
          this.lightningTimer = 3.5 + Math.random() * 5.5;
          this.lightningFlash = 0.95;
          const bx = 120 + Math.random() * (w - 240);
          this.lightningBolt = [
            { x: bx, y: 0 },
            { x: bx + (Math.random() - 0.5) * 60, y: h * 0.18 },
            { x: bx + (Math.random() - 0.5) * 80, y: h * 0.34 },
            { x: bx + (Math.random() - 0.5) * 70, y: h * 0.52 },
          ];
          if (this.onThunder) this.onThunder(this.stormIntensity);
        }
      }
    }

    // Distant horizon ships steam independently
    for (const dShip of this.distantShips) {
      dShip.x += dShip.speed * dt;
      if (dShip.x > 3600) dShip.x = -240;
      if (dShip.x < -260) dShip.x = 3550;
    }

    // Harbor tugboat patrolling the terminal channel
    this.harborTug.x += this.harborTug.speed * dt;
    if (this.harborTug.x > this.harborTug.maxX) {
      this.harborTug.x = this.harborTug.maxX;
      this.harborTug.speed = -Math.abs(this.harborTug.speed);
    } else if (this.harborTug.x < this.harborTug.minX) {
      this.harborTug.x = this.harborTug.minX;
      this.harborTug.speed = Math.abs(this.harborTug.speed);
    }

    // Moving cargo trucks along the dock road
    for (const truck of this.cargoTrucks) {
      truck.x += truck.speed * dt;
      if (truck.x > truck.maxX) {
        truck.x = truck.maxX;
        truck.speed = -Math.abs(truck.speed);
      } else if (truck.x < truck.minX) {
        truck.x = truck.minX;
        truck.speed = Math.abs(truck.speed);
      }
    }

    // Dockside forklifts & port workers
    for (const fl of this.forklifts) {
      fl.x += fl.speed * dt;
      if (fl.x > fl.maxX) {
        fl.x = fl.maxX;
        fl.speed = -Math.abs(fl.speed);
      } else if (fl.x < fl.minX) {
        fl.x = fl.minX;
        fl.speed = Math.abs(fl.speed);
      }
    }

    for (const w of this.portWorkers) {
      if (w.marshaling) continue;
      w.x += w.speed * dt;
      if (w.x > w.maxX) {
        w.x = w.maxX;
        w.speed = -Math.abs(w.speed);
      } else if (w.x < w.minX) {
        w.x = w.minX;
        w.speed = Math.abs(w.speed);
      }
    }

    // Near low-flying seagulls
    for (const ng of this.nearSeagulls) {
      ng.x += ng.speed * dt;
      if (ng.x > 2600) ng.x = -140;
    }

    // Ambient ocean crest splashes
    this._splashSpawnTimer += dt;
    if (this._splashSpawnTimer >= 0.14 / Math.max(0.8, this.waveScale)) {
      this._splashSpawnTimer = 0;
      const slot = this.waveSplashes.find((s) => !s.active);
      if (slot) {
        slot.active = true;
        slot.x = Math.random(); // Normalized screen X 0..1
        slot.y = 0;
        slot.vx = (Math.random() - 0.5) * 42;
        slot.vy = -34 - Math.random() * 38 * this.waveScale;
        slot.size = 2 + Math.random() * 2.4;
        slot.age = 0;
        slot.life = 0.5 + Math.random() * 0.25;
      }
    }

    for (const s of this.waveSplashes) {
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        continue;
      }
      s.vy += 125 * dt;
      s.y += s.vy * dt;
    }
  }

  renderBackLayers(renderer, camera) {
    const { ctx, width, height } = renderer;
    const horizonY = renderer.getHorizonY() + camera.swayY;

    // LAYER 1 (0.08x): Sky, Sun, Volumetric Sunlight Rays, Clouds & Seagulls
    this._renderLayer1SkyAndAtmosphere(renderer, camera, horizonY);

    // LAYER 2 (0.18x): Coastal Mountains & Atmospheric Sunlight Fog
    this._renderLayer2MountainsAndFog(renderer, camera, horizonY);

    // Distant Ocean Plane + Water Reflections + LAYER 3 (0.34x): Distant Ship Silhouettes
    this._renderOceanBackdropAndReflections(renderer, horizonY);
    this._renderLayer3DistantShips(renderer, camera, horizonY);

    // Distant Port Skyline (0.42x): Back Warehouses, Silos & Factory Smokestacks
    this._renderBackHarborSkyline(renderer, camera, horizonY);

    // LAYER 4 (0.62x): Industrial Harbor, Quay, Cranes, Trucks, Workers & Shipping Containers
    this._renderLayer4IndustrialHarbor(renderer, camera, horizonY);

    // Multi-layer Ocean Swell Bands behind the hero G0269 ship
    this._renderWaveBand(ctx, renderer, camera, horizonY + 14, {
      parallax: PARALLAX_SPEEDS.waterMid * 0.52,
      fillTop: '#116d9c',
      fillBottom: '#0b4f78',
      crestColor: 'rgba(224, 242, 254, 0.25)',
      ampScale: 0.44 * this.waveScale,
      freqScale: 1.15,
      speedScale: 0.65,
      phaseOffset: 0.6,
      bottomY: height,
      whitecaps: false,
    });

    this._renderWaveBand(ctx, renderer, camera, horizonY + 26, {
      parallax: PARALLAX_SPEEDS.waterMid * 0.78,
      fillTop: '#0d5b86',
      fillBottom: '#073c5c',
      crestColor: 'rgba(186, 230, 253, 0.38)',
      ampScale: 0.72 * this.waveScale,
      freqScale: 0.92,
      speedScale: 0.85,
      phaseOffset: 1.4,
      bottomY: height,
      whitecaps: true,
    });

    this._renderWaveBand(ctx, renderer, camera, horizonY + 36, {
      parallax: PARALLAX_SPEEDS.waterMid * 0.92,
      fillTop: 'rgba(10, 74, 110, 0.9)',
      fillBottom: '#063350',
      crestColor: 'rgba(224, 242, 254, 0.44)',
      ampScale: 0.86 * this.waveScale,
      freqScale: 0.98,
      speedScale: 0.94,
      phaseOffset: 2.1,
      bottomY: height,
      whitecaps: true,
    });
  }

  /**
   * Renders a soft, wave-rippled water reflection beneath the hero G0269 ship.
   */
  renderShipReflection(renderer, camera, ship) {
    const { ctx } = renderer;
    const sx = camera.worldToScreenX(ship.x, 1.0);
    const sy = ship.y + camera.swayY + 24 * ship.scale;
    const dir = ship.visualFacing >= 0 ? 1 : -1;
    const flipScaleX = dir * Math.max(0.28, Math.abs(ship.visualFacing));

    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(flipScaleX * ship.scale, -ship.scale * 0.46);
    ctx.rotate(-ship.getTotalTilt() * 0.6);
    ctx.globalAlpha = 0.2;

    // Reflected hull & crimson waterline
    ctx.fillStyle = '#031322';
    ctx.fillRect(-132, -8, 276, 24);
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(-130, 6, 270, 10);

    // Reflected bridge silhouette
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-124, -52, 46, 40);

    // Horizontal water ripple shimmer slices across the reflection
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = '#7dd3fc';
    for (let i = 0; i < 4; i++) {
      const rx = Math.sin(this.time * 4 + i * 1.6) * 14;
      ctx.fillRect(-120 + rx, -12 - i * 11, 240, 2.5);
    }

    ctx.restore();
    renderer.countDraw(2);
  }

  renderForegroundLayer(renderer, camera) {
    const { ctx, height } = renderer;
    const horizonY = renderer.getHorizonY() + camera.swayY;

    // Active waterline wave band overlapping bottom keel of ship
    this._renderWaveBand(ctx, renderer, camera, horizonY + 46, {
      parallax: PARALLAX_SPEEDS.waterMid,
      fillTop: 'rgba(12, 86, 126, 0.86)',
      fillBottom: PALETTE.oceanDeep,
      crestColor: 'rgba(224, 242, 254, 0.62)',
      ampScale: 1.0 * this.waveScale,
      freqScale: 1.0,
      speedScale: 1.0,
      phaseOffset: 0,
      bottomY: height,
      whitecaps: true,
    });

    // Bobbing channel buoys
    this._renderBuoys(renderer, camera, horizonY + 54);

    // LAYER 5 (1.18x): Foreground wave crests & surface mist for rich depth
    this._renderWaveBand(ctx, renderer, camera, horizonY + 108, {
      parallax: PARALLAX_SPEEDS.waterForeground,
      fillTop: 'rgba(7, 53, 83, 0.92)',
      fillBottom: '#031d30',
      crestColor: 'rgba(255, 237, 213, 0.36)',
      ampScale: 1.32 * this.waveScale,
      freqScale: 0.76,
      speedScale: 1.25,
      phaseOffset: 2.8,
      bottomY: height,
      whitecaps: true,
    });

    // Ambient ocean crest splashes & low-skimming seagulls
    this._renderAmbientSplashes(renderer, horizonY);
    this._renderNearSeagulls(renderer, camera);

    // Subtle foreground sunlight haze wash
    this._renderSunHazeOverlay(renderer, horizonY);
  }

  /**
   * Renders the destination Delivery Port Terminal in active 1.0x world space.
   */
  renderTargetPort(renderer, camera, portZone, dockProgress = 0, label = 'TARGET PORT') {
    if (!portZone) return;
    if (!camera.isVisible(portZone.dockX, 460, 1.0)) return;

    const { ctx } = renderer;
    const horizonY = renderer.getHorizonY() + camera.swayY;
    const sx = camera.worldToScreenX(portZone.dockX, 1.0);
    const pierY = horizonY + 18;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 4.2);

    ctx.save();

    // Concrete terminal pier
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(sx - 230, pierY - 12, 460, 26);
    ctx.fillStyle = '#475569';
    ctx.fillRect(sx - 230, pierY - 14, 460, 4);

    // Mooring pilings
    ctx.fillStyle = '#0f172a';
    for (let ox = -210; ox <= 210; ox += 70) {
      ctx.fillRect(sx + ox - 5, pierY + 14, 10, 34);
    }

    // Delivery port crane + waiting stack
    this._drawPortCrane(ctx, sx + 95, pierY - 14, {
      height: 210,
      boomLen: 145,
      color: '#059669',
      trolleyPhase: 1.2,
      trolleySpeed: 0.55,
    });

    // Illuminated TARGET PORT gantry sign
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2;
    ctx.fillRect(sx - 130, pierY - 78, 170, 34);
    ctx.strokeRect(sx - 130, pierY - 78, 170, 34);

    ctx.fillStyle = '#34d399';
    ctx.font = '700 13px "Cascadia Code", Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, sx - 45, pierY - 56);

    // Glowing emerald mooring berth zone on the water
    const berthWidth = portZone.endX - portZone.startX;
    const berthX = camera.worldToScreenX(portZone.startX, 1.0);
    ctx.fillStyle = `rgba(52, 211, 153, ${0.12 + pulse * 0.12})`;
    ctx.strokeStyle = `rgba(52, 211, 153, ${0.55 + pulse * 0.35})`;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 6]);
    ctx.fillRect(berthX, pierY + 22, berthWidth, 44);
    ctx.strokeRect(berthX, pierY + 22, berthWidth, 44);
    ctx.setLineDash([]);

    // Docking completion bar above berth
    if (dockProgress > 0.01) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(sx - 70, pierY - 30, 140, 10);
      ctx.fillStyle = '#34d399';
      ctx.fillRect(sx - 68, pierY - 28, 136 * Math.min(1, dockProgress), 6);
    }

    ctx.restore();
    renderer.countDraw(6);
  }

  _renderLayer1SkyAndAtmosphere(renderer, camera, horizonY) {
    const { ctx, width } = renderer;

    // Rebuild cached sky gradient only when resized
    if (renderer.skyCacheDirty) {
      const sctx = renderer.skyCacheCtx;
      const sh = renderer.skyCache.height;
      const grad = sctx.createLinearGradient(0, 0, 0, sh);
      grad.addColorStop(0, PALETTE.skyTop);
      grad.addColorStop(0.46, PALETTE.skyMid);
      grad.addColorStop(0.78, PALETTE.skyWarm);
      grad.addColorStop(1, PALETTE.skyHorizon);
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, renderer.skyCache.width, sh);
      renderer.skyCacheDirty = false;
    }

    ctx.drawImage(renderer.skyCache, 0, 0);
    renderer.countDraw();

    // Sun & volumetric rotating rays (subtle parallax shift)
    const sunX = width * this.sunScreenRatioX - camera.x * 0.02;
    const sunY = horizonY - 82 + Math.sin(this.time * 0.25) * 4;
    const sunR = Math.min(width, renderer.height) * 0.065;

    ctx.save();
    const bloom = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 5.2);
    bloom.addColorStop(0, 'rgba(255, 251, 235, 0.92)');
    bloom.addColorStop(0.25, 'rgba(253, 224, 71, 0.45)');
    bloom.addColorStop(0.6, 'rgba(249, 115, 22, 0.16)');
    bloom.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, width, horizonY + 12);

    // Animated sunlight beams
    ctx.beginPath();
    ctx.rect(0, 0, width, horizonY + 2);
    ctx.clip();

    ctx.fillStyle = 'rgba(254, 240, 138, 0.075)';
    for (let i = 0; i < 7; i++) {
      const angle = -Math.PI * 0.9 + i * 0.28 + Math.sin(this.time * 0.22 + i) * 0.04;
      ctx.beginPath();
      ctx.moveTo(sunX, sunY);
      ctx.lineTo(sunX + Math.cos(angle - 0.055) * width, sunY + Math.sin(angle - 0.055) * width);
      ctx.lineTo(sunX + Math.cos(angle + 0.055) * width, sunY + Math.sin(angle + 0.055) * width);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = PALETTE.sunCore;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    renderer.countDraw(3);

    // Moving clouds with realistic depth (Layer 1 parallax)
    const cloudWrap = 2600;
    for (const cloud of this.clouds) {
      let sx = (cloud.x - camera.x * (PARALLAX_SPEEDS.skyAndClouds + cloud.tier * 0.02)) % cloudWrap;
      if (sx < -260) sx += cloudWrap;
      if (sx > width + 260) continue;

      const sy = renderer.height * cloud.yRatio;
      this._drawStylizedCloud(ctx, sx, sy, cloud);
      renderer.countDraw();
    }

    // Animated flying seagulls
    const gullWrap = 2400;
    ctx.save();
    ctx.strokeStyle = '#1e293b';
    ctx.lineCap = 'round';
    for (const gull of this.seagulls) {
      let gx = (gull.x - camera.x * 0.14) % gullWrap;
      if (gx < -100) gx += gullWrap;
      if (gx > width + 100) continue;

      const gy = renderer.height * gull.yRatio + Math.sin(this.time * 1.8 + gull.phase) * gull.bobAmp;
      const span = 14 * gull.scale;
      const flap = Math.sin(this.time * gull.flapSpeed + gull.phase) * 6.5 * gull.scale;

      ctx.lineWidth = Math.max(1.4, 2.0 * gull.scale);
      ctx.beginPath();
      ctx.moveTo(gx - span, gy - flap);
      ctx.quadraticCurveTo(gx - span * 0.45, gy - Math.abs(flap) * 0.5 - 2.5, gx, gy);
      ctx.quadraticCurveTo(gx + span * 0.45, gy - Math.abs(flap) * 0.5 - 2.5, gx + span, gy - flap);
      ctx.stroke();
      renderer.countDraw();
    }
    ctx.restore();
  }

  _drawStylizedCloud(ctx, x, y, cloud) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(cloud.scale, cloud.scale);
    ctx.globalAlpha = cloud.alpha;

    // Warm sunlit bottom shadow + bright cream top
    const grad = ctx.createLinearGradient(0, -32, 0, 22);
    grad.addColorStop(0, '#fff7ed');
    grad.addColorStop(0.65, '#fed7aa');
    grad.addColorStop(1, '#fdba74');
    ctx.fillStyle = grad;

    ctx.beginPath();
    ctx.arc(0, 0, 28, Math.PI * 0.5, Math.PI * 1.5);
    for (let i = 0; i < cloud.puffs; i++) {
      const px = 22 + i * 26;
      const py = -12 - Math.sin(i * 1.4 + cloud.seed) * 10;
      const pr = 24 + Math.cos(i * 1.9 + cloud.seed) * 6;
      ctx.arc(px, py, pr, Math.PI * 1.05, Math.PI * 1.95);
    }
    ctx.arc(22 + cloud.puffs * 26, 2, 24, Math.PI * 1.5, Math.PI * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _renderLayer2MountainsAndFog(renderer, camera, horizonY) {
    const { ctx, width } = renderer;
    const parallax = PARALLAX_SPEEDS.mountainsAndFog;

    // Far ridge
    ctx.save();
    ctx.fillStyle = PALETTE.mountainFar;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 4);
    for (const pt of this.farMountains) {
      const sx = pt.x - camera.x * (parallax * 0.72);
      ctx.lineTo(sx, horizonY - pt.height);
    }
    ctx.lineTo(width + 300, horizonY + 4);
    ctx.closePath();
    ctx.fill();

    // Near coastal ridge with warm sunlit rim
    ctx.fillStyle = PALETTE.mountainNear;
    ctx.beginPath();
    ctx.moveTo(0, horizonY + 4);
    for (const pt of this.nearMountains) {
      const sx = pt.x - camera.x * parallax;
      ctx.lineTo(sx, horizonY - pt.height);
    }
    ctx.lineTo(width + 300, horizonY + 4);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(253, 186, 116, 0.32)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    renderer.countDraw(2);

    // Spinning wind turbines along the coastal ridge
    for (const turb of this.windTurbines) {
      if (!camera.isVisible(turb.x, 40, parallax)) continue;
      const tx = camera.worldToScreenX(turb.x, parallax);
      const baseTY = horizonY - 38;
      const hubY = baseTY - turb.height;

      ctx.save();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(tx, baseTY);
      ctx.lineTo(tx, hubY);
      ctx.stroke();

      ctx.translate(tx, hubY);
      ctx.rotate(this.time * turb.speed + turb.phase);
      ctx.lineWidth = 2;
      for (let b = 0; b < 3; b++) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -18);
        ctx.stroke();
      }
      ctx.restore();
      renderer.countDraw();
    }

    // Animated sunlight atmospheric fog wisps drifting along the mountain base
    const fogWrap = 3200;
    for (const fog of this.fogBands) {
      let fx = (fog.x - camera.x * (parallax + 0.04)) % fogWrap;
      if (fx < -fog.width) fx += fogWrap;
      if (fx > width + fog.width) continue;

      const fy = horizonY + fog.yOffset;
      const fGrad = ctx.createLinearGradient(fx, fy, fx + fog.width, fy);
      fGrad.addColorStop(0, 'rgba(254, 215, 170, 0)');
      fGrad.addColorStop(0.5, `rgba(254, 240, 199, ${fog.alpha})`);
      fGrad.addColorStop(1, 'rgba(254, 215, 170, 0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.ellipse(fx + fog.width * 0.5, fy, fog.width * 0.5, fog.height * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      renderer.countDraw();
    }
  }

  _renderOceanBackdropAndReflections(renderer, horizonY) {
    const { ctx, width, height } = renderer;

    const oceanGrad = ctx.createLinearGradient(0, horizonY, 0, height);
    oceanGrad.addColorStop(0, '#186a96');
    oceanGrad.addColorStop(0.28, PALETTE.oceanBright);
    oceanGrad.addColorStop(0.7, PALETTE.oceanMid);
    oceanGrad.addColorStop(1, PALETTE.oceanDeep);
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, horizonY, width, height - horizonY);

    // Horizon atmospheric glow strip
    ctx.fillStyle = 'rgba(255, 224, 150, 0.45)';
    ctx.fillRect(0, horizonY - 1, width, 3);
    renderer.countDraw(2);

    // Shimmering sunlight water reflections below the sun
    const sunX = width * this.sunScreenRatioX;
    const seaH = height - horizonY;
    ctx.save();
    for (let i = 0; i < 24; i++) {
      const t = i / 24;
      const ry = horizonY + 5 + Math.pow(t, 1.35) * (seaH * 0.72);
      const sway = Math.sin(this.time * 2.5 + i * 1.1) * (8 + t * 18);
      const rw = (22 + t * 72) * (0.65 + 0.35 * Math.sin(this.time * 3.2 + i * 1.7));
      const rx = sunX + sway - rw * 0.5 + Math.cos(i * 2.3) * (12 + t * 44);
      const alpha = (1 - t * 0.65) * 0.44;
      ctx.fillStyle = `rgba(254, 240, 138, ${alpha})`;
      ctx.fillRect(rx, ry, rw, 2.2 + t * 2);
    }
    ctx.restore();
    renderer.countDraw(24);
  }

  _renderLayer3DistantShips(renderer, camera, horizonY) {
    const { ctx, width } = renderer;
    const wrap = 3600;

    for (const dShip of this.distantShips) {
      let sx = (dShip.x - camera.x * PARALLAX_SPEEDS.distantShips) % wrap;
      if (sx < -220) sx += wrap;
      if (sx > width + 220) continue;

      const bob = Math.sin(this.time * 1.6 + dShip.phase) * 1.5;
      const sy = horizonY + 6 + bob;
      const dir = dShip.speed >= 0 ? 1 : -1;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(dir * dShip.scale, dShip.scale);

      // Silhouette hull
      ctx.fillStyle = '#1e3a5f';
      ctx.beginPath();
      ctx.moveTo(-66, 0);
      ctx.lineTo(54, 0);
      ctx.lineTo(68, -10);
      ctx.lineTo(-60, -10);
      ctx.closePath();
      ctx.fill();

      // Distant containers / deck tanks
      if (dShip.kind === 'container') {
        ctx.fillStyle = '#334e68';
        ctx.fillRect(-26, -21, 52, 11);
      } else {
        ctx.fillStyle = '#2b4764';
        ctx.fillRect(-18, -16, 46, 6);
      }

      // Bridge & funnel
      ctx.fillStyle = '#243b53';
      ctx.fillRect(-50, -30, 16, 20);
      ctx.fillRect(-46, -37, 6, 7);

      // Tiny navigation beacon light
      ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
      ctx.fillRect(-47, -26, 9, 2.5);

      // Animated distant exhaust smoke puffs
      for (let p = 0; p < 3; p++) {
        const puffAge = (this.time * 0.6 + p * 0.33 + dShip.phase) % 1;
        ctx.fillStyle = `rgba(226, 232, 240, ${(1 - puffAge) * 0.25})`;
        ctx.beginPath();
        ctx.arc(-44 - puffAge * 36, -40 - puffAge * 16, 3 + puffAge * 7, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      renderer.countDraw();
    }
  }

  _renderBackHarborSkyline(renderer, camera, horizonY) {
    const { ctx } = renderer;
    const p = 0.42;
    const baseY = horizonY + 8;

    for (const bw of this.backWarehouses) {
      if (!camera.isVisible(bw.x, bw.width + 60, p)) continue;
      const sx = camera.worldToScreenX(bw.x, p);

      ctx.save();
      // Distant industrial factory/warehouse silhouette
      ctx.fillStyle = '#1e3550';
      ctx.fillRect(sx, baseY - bw.height, bw.width, bw.height);

      // Saw-tooth roof peaks
      ctx.beginPath();
      const teeth = 3;
      const toothW = bw.width / teeth;
      for (let t = 0; t < teeth; t++) {
        ctx.moveTo(sx + t * toothW, baseY - bw.height);
        ctx.lineTo(sx + t * toothW + toothW * 0.5, baseY - bw.height - 14);
        ctx.lineTo(sx + (t + 1) * toothW, baseY - bw.height);
      }
      ctx.fill();

      // Warm lit factory windows
      ctx.fillStyle = 'rgba(253, 224, 71, 0.32)';
      for (let wx = 14; wx < bw.width - 18; wx += 26) {
        ctx.fillRect(sx + wx, baseY - bw.height + 16, 12, 8);
      }

      if (bw.hasSilos) {
        ctx.fillStyle = '#29486a';
        ctx.fillRect(sx + bw.width + 8, baseY - 64, 18, 64);
        ctx.fillRect(sx + bw.width + 30, baseY - 56, 18, 56);
      }

      if (bw.hasStacks) {
        const stackX = sx + bw.width - 26;
        ctx.fillStyle = '#172a40';
        ctx.fillRect(stackX, baseY - bw.height - 42, 9, 42);
        // Drifting steam plumes
        for (let s = 0; s < 3; s++) {
          const age = (this.time * 0.45 + s * 0.33) % 1;
          ctx.fillStyle = `rgba(241, 245, 249, ${(1 - age) * 0.18})`;
          ctx.beginPath();
          ctx.arc(stackX + 4 + age * 28, baseY - bw.height - 44 - age * 26, 4 + age * 10, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      renderer.countDraw(2);
    }
  }

  _renderLayer4IndustrialHarbor(renderer, camera, horizonY) {
    const { ctx } = renderer;
    const p = PARALLAX_SPEEDS.harborAndCranes;
    const dockBaseY = horizonY + 18;
    const dockWidth = 3150;
    const dockStartX = camera.worldToScreenX(0, p);
    const dockEndX = camera.worldToScreenX(dockWidth, p);

    // Harbor concrete pier, safety striping, bollards & pilings
    if (dockEndX >= -120 && dockStartX <= renderer.width + 120) {
      ctx.save();
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(dockStartX, dockBaseY - 12, dockWidth, 22);
      ctx.fillStyle = '#334155';
      ctx.fillRect(dockStartX, dockBaseY - 16, dockWidth, 6);

      // Yellow harbor edge safety strip & mooring bollards
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(dockStartX, dockBaseY - 11, dockWidth, 2);

      ctx.fillStyle = '#0f172a';
      for (let px = 40; px < dockWidth - 20; px += 95) {
        const sx = camera.worldToScreenX(px, p);
        if (sx < -20 || sx > renderer.width + 20) continue;
        ctx.fillRect(sx, dockBaseY + 8, 10, 26);
        // Rubber fender & dock bollard
        ctx.fillStyle = '#475569';
        ctx.fillRect(sx + 20, dockBaseY - 19, 6, 5);
        ctx.fillStyle = '#0f172a';
      }

      // Harbor lighthouse at pier tip with sweeping animated light beam
      const lhX = camera.worldToScreenX(3100, p);
      if (lhX > -120 && lhX < renderer.width + 120) {
        const lhY = dockBaseY - 16;
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(lhX - 12, lhY);
        ctx.lineTo(lhX - 7, lhY - 76);
        ctx.lineTo(lhX + 7, lhY - 76);
        ctx.lineTo(lhX + 12, lhY);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#dc2626';
        ctx.fillRect(lhX - 9, lhY - 52, 18, 14);
        ctx.fillRect(lhX - 10, lhY - 82, 20, 8);

        const beamDir = Math.sin(this.time * 1.1);
        const beamGrad = ctx.createLinearGradient(lhX, lhY - 76, lhX + beamDir * 240, lhY - 40);
        beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
        beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(lhX, lhY - 76);
        ctx.lineTo(lhX + beamDir * 240, lhY - 110);
        ctx.lineTo(lhX + beamDir * 240, lhY - 35);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      renderer.countDraw(4);
    }

    // Shoreline industrial warehouses
    for (const wh of this.warehouses) {
      if (!camera.isVisible(wh.x, wh.width, p)) continue;
      const wx = camera.worldToScreenX(wh.x, p);
      const wy = dockBaseY - 16;

      ctx.save();
      ctx.fillStyle = '#27384c';
      ctx.fillRect(wx, wy - wh.height, wh.width, wh.height);

      // Pitched industrial roof
      ctx.fillStyle = wh.roofColor;
      ctx.beginPath();
      ctx.moveTo(wx - 4, wy - wh.height);
      ctx.lineTo(wx + wh.width * 0.5, wy - wh.height - 16);
      ctx.lineTo(wx + wh.width + 4, wy - wh.height);
      ctx.closePath();
      ctx.fill();

      // Rolling loading bay shutter doors
      ctx.fillStyle = '#0f172a';
      for (let dx = 14; dx < wh.width - 36; dx += 38) {
        ctx.fillRect(wx + dx, wy - 28, 26, 28);
        ctx.fillStyle = '#475569';
        for (let r = 4; r < 26; r += 5) {
          ctx.fillRect(wx + dx + 2, wy - 28 + r, 22, 2);
        }
        ctx.fillStyle = '#0f172a';
      }

      // Illuminated warehouse sign & office windows
      ctx.fillStyle = 'rgba(253, 224, 71, 0.55)';
      ctx.fillRect(wx + 14, wy - wh.height + 12, 24, 9);
      ctx.fillRect(wx + wh.width - 38, wy - wh.height + 12, 24, 9);

      ctx.fillStyle = '#fbbf24';
      ctx.font = '700 8px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(wh.label, wx + wh.width * 0.5, wy - wh.height + 20);
      ctx.restore();
      renderer.countDraw(2);
    }

    // Elevated shore loading platforms with animated conveyor loaders
    for (const plat of this.loadingPlatforms) {
      if (!camera.isVisible(plat.x, plat.width, p)) continue;
      const px = camera.worldToScreenX(plat.x, p);
      const py = dockBaseY - 16;

      ctx.save();
      ctx.fillStyle = '#334155';
      ctx.fillRect(px, py - 24, plat.width, 8);
      ctx.fillStyle = '#475569';
      ctx.fillRect(px + 8, py - 16, 8, 16);
      ctx.fillRect(px + plat.width - 16, py - 16, 8, 16);

      // Animated bobbing conveyor chute arm
      const lift = Math.sin(this.time * 1.4 + plat.armPhase) * 6;
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(px + plat.width * 0.65, py - 24);
      ctx.lineTo(px + plat.width + 26, py - 32 + lift);
      ctx.stroke();

      // Blinking platform work beacon
      const on = Math.sin(this.time * 5 + plat.armPhase) > 0;
      ctx.fillStyle = on ? '#fde047' : '#78350f';
      ctx.beginPath();
      ctx.arc(px + 10, py - 27, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      renderer.countDraw();
    }

    // Shipping container stacks in the terminal yard
    for (const stack of this.containerStacks) {
      if (!camera.isVisible(stack.x, stack.width, p)) continue;
      const sx = camera.worldToScreenX(stack.x, p);

      for (let t = 0; t < stack.tiers; t++) {
        const cy = dockBaseY - 16 - (t + 1) * stack.height;
        ctx.fillStyle = stack.colors[t];
        ctx.fillRect(sx, cy, stack.width, stack.height - 1);

        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.fillRect(sx, cy, stack.width, 3);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        for (let r = 8; r < stack.width - 4; r += 9) {
          ctx.fillRect(sx + r, cy + 4, 2, stack.height - 7);
        }
        renderer.countDraw();
      }
    }

    // Moving cargo semi-trucks on the dock roadway
    for (const truck of this.cargoTrucks) {
      if (!camera.isVisible(truck.x, 80, p)) continue;
      const tx = camera.worldToScreenX(truck.x, p);
      const ty = dockBaseY - 16;
      const dir = truck.speed >= 0 ? 1 : -1;
      const bounce = Math.sin(this.time * 18 + truck.x * 0.05) * 0.7;

      ctx.save();
      ctx.translate(tx, ty + bounce);
      ctx.scale(dir, 1);

      // Chassis flatbed
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-34, -7, 64, 4);

      // Hauled shipping container
      if (truck.hasCargo) {
        ctx.fillStyle = truck.color;
        ctx.fillRect(-32, -21, 44, 14);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(-32, -21, 44, 2.5);
      }

      // Truck cab & windshield
      ctx.fillStyle = truck.cabColor;
      ctx.fillRect(14, -20, 16, 13);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(22, -18, 7, 6);

      // Headlight beam
      const beam = ctx.createLinearGradient(30, -10, 62, -6);
      beam.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
      beam.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(30, -11);
      ctx.lineTo(62, -16);
      ctx.lineTo(62, -2);
      ctx.lineTo(30, -7);
      ctx.closePath();
      ctx.fill();

      // Wheels
      ctx.fillStyle = '#1e293b';
      for (const wx of [-26, -16, 18, 26]) {
        ctx.beginPath();
        ctx.arc(wx, -3, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      renderer.countDraw();
    }

    // Dockside forklifts
    for (const fl of this.forklifts) {
      if (!camera.isVisible(fl.x, 40, p)) continue;
      const fx = camera.worldToScreenX(fl.x, p);
      const fy = dockBaseY - 16;
      const dir = fl.speed >= 0 ? 1 : -1;

      ctx.save();
      ctx.translate(fx, fy);
      ctx.scale(dir, 1);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-8, -11, 13, 8);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(5, -16, 2.5, 14);
      ctx.fillRect(7, -6, 7, 2);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(7, -13, 7, 7);
      ctx.restore();
      renderer.countDraw();
    }

    // Animated port workers in high-visibility vests
    for (const w of this.portWorkers) {
      if (!camera.isVisible(w.x, 20, p)) continue;
      const wx = camera.worldToScreenX(w.x, p);
      const wy = dockBaseY - 16;
      const stepBob = w.marshaling ? 0 : Math.abs(Math.sin(this.time * 7 + w.phase)) * 1.4;
      const armWave = w.marshaling ? Math.sin(this.time * 6 + w.phase) * 5 : Math.sin(this.time * 7 + w.phase) * 2.5;

      ctx.save();
      ctx.translate(wx, wy - stepBob);
      // Legs
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-1.5, 0);
      ctx.lineTo(-1.5, -5);
      ctx.moveTo(1.5, 0);
      ctx.lineTo(1.5, -5);
      ctx.stroke();
      // High-vis vest torso
      ctx.fillStyle = w.vestColor;
      ctx.fillRect(-2.5, -11, 5, 6);
      // Arm / marshaling baton
      ctx.strokeStyle = w.marshaling ? '#fb7185' : w.vestColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(2.5, -9);
      ctx.lineTo(6.5, -11 - armWave);
      ctx.stroke();
      // Hardhat head
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, -13, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      renderer.countDraw();
    }

    // Giant container cranes with animated trolleys & rotating crane lights
    for (const crane of this.cranes) {
      if (!camera.isVisible(crane.x, crane.boomLen, p)) continue;
      const cx = camera.worldToScreenX(crane.x, p);
      this._drawPortCrane(ctx, cx, dockBaseY - 16, crane);
      renderer.countDraw(3);
    }

    // Patrolling harbor tugboat near terminal
    if (camera.isVisible(this.harborTug.x, 80, p)) {
      const tugX = camera.worldToScreenX(this.harborTug.x, p);
      const tugY = dockBaseY + 12 + Math.sin(this.time * 2.3) * 2;
      const dir = this.harborTug.speed >= 0 ? 1 : -1;
      ctx.save();
      ctx.translate(tugX, tugY);
      ctx.scale(dir, 1);

      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(-24, 0);
      ctx.lineTo(20, 0);
      ctx.lineTo(26, -7);
      ctx.lineTo(-22, -7);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-10, -16, 16, 9);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-13, -21, 5, 5);

      ctx.strokeStyle = 'rgba(224, 242, 254, 0.5)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-24, -1);
      ctx.lineTo(-42 - Math.sin(this.time * 6) * 5, 2);
      ctx.stroke();
      ctx.restore();
      renderer.countDraw();
    }
  }

  _drawPortCrane(ctx, x, baseY, crane) {
    const topY = baseY - crane.height;
    const boomY = topY + 50;

    ctx.save();
    // Main lattice legs
    ctx.strokeStyle = crane.color;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(x - 32, baseY);
    ctx.lineTo(x - 14, topY);
    ctx.moveTo(x + 32, baseY);
    ctx.lineTo(x + 14, topY);
    ctx.stroke();

    // Cross braces
    ctx.lineWidth = 2.5;
    for (let y = baseY - 28; y > topY + 20; y -= 34) {
      ctx.beginPath();
      ctx.moveTo(x - 23, y);
      ctx.lineTo(x + 23, y - 28);
      ctx.moveTo(x + 23, y);
      ctx.lineTo(x - 23, y - 28);
      ctx.stroke();
    }

    // Machinery house & counterweight at back-reach
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x - 52, boomY - 18, 34, 18);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x - 46, boomY - 14, 10, 6);

    // Horizontal boom extending over water
    ctx.strokeStyle = crane.color;
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(x - 66, boomY);
    ctx.lineTo(x + crane.boomLen, boomY);
    ctx.stroke();

    // Suspension cables from apex to boom ends
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.lineTo(x - 60, boomY);
    ctx.moveTo(x, topY);
    ctx.lineTo(x + crane.boomLen - 8, boomY);
    ctx.stroke();

    // Rotating crane searchlight sweeping down from boom
    const sweepAngle = Math.PI * 0.5 + Math.sin(this.time * 1.4 + crane.trolleyPhase) * 0.45;
    const lightLen = 145;
    const lx = x + 36;
    const ly = boomY + 4;
    const lightGrad = ctx.createLinearGradient(lx, ly, lx + Math.cos(sweepAngle) * lightLen, ly + Math.sin(sweepAngle) * lightLen);
    lightGrad.addColorStop(0, 'rgba(254, 240, 138, 0.24)');
    lightGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = lightGrad;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx + Math.cos(sweepAngle - 0.14) * lightLen, ly + Math.sin(sweepAngle - 0.14) * lightLen);
    ctx.lineTo(lx + Math.cos(sweepAngle + 0.14) * lightLen, ly + Math.sin(sweepAngle + 0.14) * lightLen);
    ctx.closePath();
    ctx.fill();

    // Animated sliding crane trolley, operator cab & hoisted container
    const trolleyProgress = 0.5 + 0.5 * Math.sin(this.time * crane.trolleySpeed + crane.trolleyPhase);
    const trolleyX = x + 18 + trolleyProgress * (crane.boomLen - 46);
    const cableLen = 38 + Math.sin(this.time * 0.9 + crane.trolleyPhase) * 16;

    ctx.fillStyle = '#fde047';
    ctx.fillRect(trolleyX - 10, boomY - 4, 20, 10);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(trolleyX - 6, boomY + 6, 12, 7);

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(trolleyX - 4, boomY + 12);
    ctx.lineTo(trolleyX - 4, boomY + cableLen);
    ctx.moveTo(trolleyX + 4, boomY + 12);
    ctx.lineTo(trolleyX + 4, boomY + cableLen);
    ctx.stroke();

    ctx.fillStyle = '#0284c7';
    ctx.fillRect(trolleyX - 18, boomY + cableLen, 36, 12);

    // Blinking aviation beacon on crane apex with bloom halo
    const blink = 0.4 + 0.6 * Math.sin(this.time * 4.5 + crane.trolleyPhase);
    this.sprites.drawGlow(ctx, 'crimson', x, topY - 4, 16, blink * 0.85);
    ctx.fillStyle = `rgba(244, 63, 94, ${blink})`;
    ctx.beginPath();
    ctx.arc(x, topY - 4, 3.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _renderWaveBand(ctx, renderer, camera, baseY, opts) {
    const { width } = renderer;
    const step = 20;
    const camOffset = camera.x * opts.parallax;

    const grad = ctx.createLinearGradient(0, baseY - 14, 0, opts.bottomY);
    grad.addColorStop(0, opts.fillTop);
    grad.addColorStop(1, opts.fillBottom);

    // Sample wave vertices once per band for fill, crest stroke, and whitecaps
    const points = [];
    for (let sx = 0; sx <= width + step; sx += step) {
      const worldSample = sx + camOffset;
      const waveVal =
        (Math.sin(worldSample * 0.011 * opts.freqScale + this.time * 1.9 * opts.speedScale + opts.phaseOffset) * 8.5 +
          Math.cos(worldSample * 0.023 * opts.freqScale - this.time * 1.35 * opts.speedScale) * 4.2 +
          Math.sin(worldSample * 0.041 * opts.freqScale + this.time * 2.7 * opts.speedScale) * 2.1) *
        opts.ampScale;
      points.push({ sx, wy: baseY + waveVal, waveVal });
    }

    ctx.save();
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, opts.bottomY);
    for (const pt of points) {
      ctx.lineTo(pt.sx, pt.wy);
    }
    ctx.lineTo(width + step, opts.bottomY);
    ctx.closePath();
    ctx.fill();

    // Sunlit foam crest stroke
    ctx.strokeStyle = opts.crestColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < points.length; i++) {
      if (i === 0) ctx.moveTo(points[i].sx, points[i].wy);
      else ctx.lineTo(points[i].sx, points[i].wy);
    }
    ctx.stroke();

    // Whitecap foam caps on steep wave peaks
    if (opts.whitecaps) {
      const threshold = 7.2 * opts.ampScale;
      ctx.fillStyle = 'rgba(240, 249, 255, 0.55)';
      for (let i = 1; i < points.length - 1; i++) {
        const pt = points[i];
        if (pt.waveVal < -threshold) {
          ctx.beginPath();
          ctx.ellipse(pt.sx, pt.wy + 1.5, 11, 2.4, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.restore();
    renderer.countDraw(opts.whitecaps ? 3 : 2);
  }

  _renderAmbientSplashes(renderer, horizonY) {
    const { ctx, width } = renderer;
    ctx.save();
    for (const s of this.waveSplashes) {
      if (!s.active) continue;
      const sx = s.x * width;
      const baseWaterY = horizonY + 86 + Math.sin(sx * 0.015 + this.time * 2.1) * 9 * this.waveScale;
      const alpha = Math.max(0, 1 - s.age / s.life) * 0.65;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(sx + s.vx * s.age, baseWaterY + s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    renderer.countDraw(2);
  }

  _renderNearSeagulls(renderer, camera) {
    const { ctx, width, height } = renderer;
    const wrap = 2600;
    ctx.save();
    ctx.strokeStyle = '#0f172a';
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.85;

    for (const ng of this.nearSeagulls) {
      let gx = (ng.x - camera.x * 0.35) % wrap;
      if (gx < -100) gx += wrap;
      if (gx > width + 100) continue;

      const gy = height * ng.yRatio + Math.sin(this.time * 2.1 + ng.phase) * 9;
      const span = 17 * ng.scale;
      // Alternating wing flaps and smooth coastal glides
      const flapCycle = Math.sin(this.time * 0.9 + ng.phase) > -0.35;
      const flap = flapCycle
        ? Math.sin(this.time * ng.flapSpeed + ng.phase) * 7.5 * ng.scale
        : 2.5 * ng.scale;

      ctx.lineWidth = 2.2 * ng.scale;
      ctx.beginPath();
      ctx.moveTo(gx - span, gy - flap);
      ctx.quadraticCurveTo(gx - span * 0.45, gy - Math.abs(flap) * 0.5 - 3, gx, gy);
      ctx.quadraticCurveTo(gx + span * 0.45, gy - Math.abs(flap) * 0.5 - 3, gx + span, gy - flap);
      ctx.stroke();
    }
    ctx.restore();
    renderer.countDraw();
  }

  _renderBuoys(renderer, camera, waterY) {
    const { ctx } = renderer;
    for (const buoy of this.buoys) {
      if (!camera.isVisible(buoy.x, 40, 1.0)) continue;
      const sx = camera.worldToScreenX(buoy.x, 1.0);
      const bobY = waterY + this.getWaveHeight(buoy.x) - 4;
      const tilt = Math.sin(this.time * 2.2 + buoy.phase) * 0.16;

      ctx.save();
      ctx.translate(sx, bobY);
      ctx.rotate(tilt);

      ctx.fillStyle = buoy.color;
      ctx.beginPath();
      ctx.moveTo(-10, 8);
      ctx.lineTo(-6, -18);
      ctx.lineTo(6, -18);
      ctx.lineTo(10, 8);
      ctx.closePath();
      ctx.fill();

      const flash = 0.35 + 0.65 * Math.sin(this.time * 4 + buoy.phase);
      this.sprites.drawGlow(ctx, 'gold', 0, -22, 14, flash * 0.85);
      ctx.fillStyle = `rgba(254, 240, 138, ${flash})`;
      ctx.beginPath();
      ctx.arc(0, -22, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      renderer.countDraw();
    }
  }

  _renderSunHazeOverlay(renderer, horizonY) {
    const { ctx, width, height } = renderer;
    const haze = ctx.createLinearGradient(0, horizonY - 40, 0, height);
    if (this.sunsetTheme) {
      haze.addColorStop(0, 'rgba(251, 146, 60, 0.24)');
      haze.addColorStop(0.28, 'rgba(244, 63, 94, 0.10)');
      haze.addColorStop(1, 'rgba(15, 23, 42, 0.30)');
    } else {
      haze.addColorStop(0, 'rgba(255, 224, 150, 0.08)');
      haze.addColorStop(0.25, 'rgba(255, 224, 150, 0)');
      haze.addColorStop(1, 'rgba(3, 18, 34, 0.24)');
    }
    ctx.fillStyle = haze;
    ctx.fillRect(0, horizonY - 40, width, height - (horizonY - 40));

    if (this.sunsetTheme) {
      const sunX = width * this.sunScreenRatioX;
      const reflGrad = ctx.createLinearGradient(sunX, horizonY, sunX, height);
      reflGrad.addColorStop(0, 'rgba(253, 186, 116, 0.35)');
      reflGrad.addColorStop(0.6, 'rgba(251, 146, 60, 0.12)');
      reflGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = reflGrad;
      ctx.fillRect(sunX - 90, horizonY, 180, height - horizonY);
    }
    renderer.countDraw();
  }

  /**
   * Renders dynamic storm sky darkening, lightning bolts & flashes, heavy rain, and ocean fog.
   */
  renderWeatherOverlay(renderer) {
    if (this.stormIntensity <= 0.02 && this.lightningFlash <= 0.01) return;
    const { ctx, width, height } = renderer;
    const horizonY = height * 0.55;

    // 1. Stormy dark sky & ocean fog tint
    if (this.stormIntensity > 0.02) {
      ctx.save();
      ctx.fillStyle = `rgba(10, 18, 32, ${(this.stormIntensity * 0.36).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);

      // Dense ocean fog near horizon
      const fogGrad = ctx.createLinearGradient(0, horizonY - 60, 0, horizonY + 120);
      fogGrad.addColorStop(0, 'rgba(148, 163, 184, 0)');
      fogGrad.addColorStop(0.5, `rgba(148, 163, 184, ${(this.stormIntensity * 0.22).toFixed(3)})`);
      fogGrad.addColorStop(1, 'rgba(148, 163, 184, 0)');
      ctx.fillStyle = fogGrad;
      ctx.fillRect(0, horizonY - 60, width, 180);

      // Heavy diagonal rain streaks
      const rainCount = Math.floor(this.rainDrops.length * this.stormIntensity);
      ctx.strokeStyle = `rgba(203, 213, 225, ${(0.25 + this.stormIntensity * 0.35).toFixed(2)})`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      for (let i = 0; i < rainCount; i++) {
        const d = this.rainDrops[i];
        const dx = this.windForce * 0.08;
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + dx, d.y + d.len);
      }
      ctx.stroke();
      ctx.restore();
      renderer.countDraw();
    }

    // 2. Cinematic lightning bolt & screen flash
    if (this.lightningFlash > 0.02) {
      ctx.save();
      ctx.fillStyle = `rgba(224, 242, 254, ${(this.lightningFlash * 0.38).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);

      if (this.lightningBolt && this.lightningFlash > 0.35) {
        ctx.strokeStyle = `rgba(240, 249, 255, ${Math.min(1, this.lightningFlash).toFixed(2)})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        this.lightningBolt.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
      }
      ctx.restore();
      renderer.countDraw();
    }
  }
}


// === js/ship.js ===

/**
 * Pooled particle system for ship funnel smoke, bow splash droplets, stern wake foam, and ripple rings.
 */
class ShipParticleSystem {
  constructor(poolSize = 360) {
    this.pool = Array.from({ length: poolSize }, () => ({
      active: false,
      layer: 'back', // 'back' | 'front'
      kind: 'circle', // 'circle' | 'ring'
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      endSize: 12,
      age: 0,
      lifetime: 1,
      alpha: 0.5,
      color: '#ffffff',
    }));
    this.cursor = 0;
  }

  clear() {
    for (const p of this.pool) p.active = false;
  }

  spawn(opts) {
    const len = this.pool.length;
    for (let i = 0; i < len; i++) {
      const idx = (this.cursor + i) % len;
      const p = this.pool[idx];
      if (!p.active) {
        this._initSlot(p, opts);
        this.cursor = (idx + 1) % len;
        return;
      }
    }
    this._initSlot(this.pool[this.cursor], opts);
    this.cursor = (this.cursor + 1) % len;
  }

  _initSlot(p, opts) {
    p.active = true;
    p.layer = opts.layer ?? 'back';
    p.kind = opts.kind ?? 'circle';
    p.x = opts.x;
    p.y = opts.y;
    p.vx = opts.vx ?? 0;
    p.vy = opts.vy ?? 0;
    p.size = opts.size ?? 4;
    p.endSize = opts.endSize ?? 14;
    p.age = 0;
    p.lifetime = opts.lifetime ?? 1.2;
    p.alpha = opts.alpha ?? 0.5;
    p.color = opts.color ?? '#ffffff';
  }

  update(dt) {
    for (const p of this.pool) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.lifetime) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.layer === 'front' && p.kind === 'circle') {
        p.vy += 110 * dt; // Gravity on bow splash droplets
      } else {
        p.vx *= Math.pow(0.45, dt);
        p.vy *= Math.pow(0.55, dt);
      }
    }
  }

  renderBehindShip(renderer, camera) {
    this._renderLayer(renderer, camera, 'back');
  }

  renderInFrontOfShip(renderer, camera) {
    this._renderLayer(renderer, camera, 'front');
  }

  _renderLayer(renderer, camera, targetLayer) {
    const { ctx } = renderer;
    for (const p of this.pool) {
      if (!p.active || p.layer !== targetLayer) continue;
      const sx = camera.worldToScreenX(p.x, 1.0);
      if (sx < -60 || sx > renderer.width + 60) continue;

      const t = p.age / p.lifetime;
      const r = p.size + (p.endSize - p.size) * t;
      const alpha = p.alpha * (1 - t);
      if (alpha <= 0.01) continue;

      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(sx, p.y, Math.max(2, r), Math.max(1, r * 0.26), 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(sx, p.y, Math.max(0.8, r), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      renderer.countDraw();
    }
  }
}

/**
 * Illustrated Hero Cargo Vessel MV G0269 with realistic acceleration, deceleration,
 * smooth turning animations, wave bobbing, lane depth steering, and wake effects.
 */
class CargoShipEntity {
  constructor(startX = 620) {
    this.x = startX;
    this.y = 400;
    this.vx = 55;
    this.vy = 0;

    // 2.5D sea channel depth (-1 = deeper channel, +1 = foreground)
    this.laneOffset = 0;
    this.scale = 1.0;

    // Propulsion & hydrodynamic damping
    this.maxSpeed = 210;
    this.accel = 175;
    this.waterDrag = 1.05;
    this.brakeDrag = 4.2;
    this.throttle = 0;

    // Smooth turning & attitude animation
    this.targetFacing = 1; // +1 eastbound, -1 westbound
    this.visualFacing = 1; // Smoothly eases between -1 and +1
    this.isTurning = false;
    this.pitch = 0;
    this.turnHeel = 0;
    this.listAngle = 0;
    this.draftY = 0;
    this.impactDip = 0;
    this.impactVel = 0;

    this.hullHealth = 100;
    this.engineHealth = 100;
    this.steeringHealth = 100;
    this.cargoIntegrity = 100;
    this.damageCooldown = 0;
    this.damageFlashTimer = 0;
    this.recoilTilt = 0;

    this.smokeTimer = 0;
    this.wakeTimer = 0;
    this.turnSplashTimer = 0;
    this.propellerAngle = 0;
  }

  triggerDamageFlash(pushDir = -1) {
    this.damageCooldown = 0.85;
    this.damageFlashTimer = 0.45;
    this.recoilTilt = -pushDir * 0.085;
    this.impactVel += 38;
  }

  applySubsystemDamage(amount, kind = 'hull') {
    this.hullHealth = Math.max(0, this.hullHealth - amount);
    if (kind === 'engine') {
      this.engineHealth = Math.max(0, this.engineHealth - amount * 1.35);
    } else if (kind === 'steering') {
      this.steeringHealth = Math.max(0, this.steeringHealth - amount * 1.35);
    } else if (kind === 'cargo') {
      this.cargoIntegrity = Math.max(0, this.cargoIntegrity - amount * 1.25);
    } else {
      this.engineHealth = Math.max(0, this.engineHealth - amount * 0.45);
      this.steeringHealth = Math.max(0, this.steeringHealth - amount * 0.4);
    }
  }

  repairAll(amount = 25) {
    this.hullHealth = Math.min(100, this.hullHealth + amount);
    this.engineHealth = Math.min(100, this.engineHealth + amount);
    this.steeringHealth = Math.min(100, this.steeringHealth + amount);
    this.cargoIntegrity = Math.min(100, this.cargoIntegrity + amount);
  }

  getTotalTilt() {
    return this.pitch + this.turnHeel + this.listAngle + this.recoilTilt;
  }

  addCargoImpact(weight = 24) {
    // Heavier containers depress the hull into the water briefly with spring rebound
    this.impactVel += Math.min(72, 22 + weight * 1.15);
  }

  /**
   * @param {number} dt
   * @param {{ steerX: number, steerY: number, brake: boolean }} controls
   * @param {object} environment
   * @param {ShipParticleSystem} particles
   * @param {number} cargoWeight
   */
  update(dt, controls, environment, particles, cargoWeight = 0, listAngle = 0) {
    this.listAngle = listAngle;
    this.damageCooldown = Math.max(0, this.damageCooldown - dt);
    this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt);
    this.recoilTilt *= Math.pow(0.03, dt);
    const { steerX, steerY, brake } = controls;

    // 1. Update heading target & smooth turning interpolation (A/Left = turn left, D/Right = turn right)
    if (steerX !== 0 && !brake) {
      this.targetFacing = steerX > 0 ? 1 : -1;
    }

    const facingDiff = this.targetFacing - this.visualFacing;
    this.isTurning = Math.abs(facingDiff) > 0.06;
    if (Math.abs(facingDiff) > 0.002) {
      // Ship turning limitations: heavier cargo & very low/high speeds limit rudder turn rate
      const speedRatioTurn = Math.min(1, Math.abs(this.vx) / 110);
      const weightPenalty = Math.max(0.58, 1 - cargoWeight * 0.0022);
      const turnRate = (1.55 + speedRatioTurn * 1.95) * weightPenalty;
      const step = Math.sign(facingDiff) * Math.min(Math.abs(facingDiff), turnRate * dt);
      this.visualFacing += step;
    } else {
      this.visualFacing = this.targetFacing;
    }

    // Smooth throttle ramp: W/Up accelerates along facing, S/Down slows/reverses, A/D also gently assists
    const accelInput = steerY !== 0 ? -steerY : steerX * 0.72;
    const targetThrottle = brake ? 0 : accelInput;
    const throttleRate = targetThrottle === 0 ? 2.6 : 3.4;
    this.throttle += (targetThrottle - this.throttle) * Math.min(1, throttleRate * dt);
    if (Math.abs(this.throttle) < 0.01 && targetThrottle === 0) {
      this.throttle = 0;
    }

    // Spin animated stern propeller proportional to engine throttle
    this.propellerAngle += (2.5 + Math.abs(this.throttle) * 20) * dt;

    // 2. Horizontal acceleration & hydrodynamic drag / braking
    const dragFactor = brake ? this.brakeDrag : this.waterDrag;
    const turnSlowdown = this.isTurning ? 0.55 : 1.0;
    const thrustDir = steerY !== 0 ? this.targetFacing : 1;
    const thrust = this.throttle * thrustDir * this.accel * turnSlowdown;
    // Combine linear & quadratic hydrodynamic drag for realistic coasting
    const dragForce = -this.vx * dragFactor - this.vx * Math.abs(this.vx) * 0.0025;
    this.vx += (thrust + dragForce) * dt;

    if (Math.abs(this.vx) < 0.6 && steerX === 0) {
      this.vx = 0;
    }
    if (Math.abs(this.vx) > this.maxSpeed) {
      this.vx = Math.sign(this.vx) * this.maxSpeed;
    }

    this.x += this.vx * dt;
    this.x = Math.max(210, Math.min(WORLD_CONFIG.width - 220, this.x));

    // 3. Smooth vertical sea-lane steering (W/S or Up/Down)
    const targetVy = steerY * 0.95;
    this.vy += (targetVy - this.vy) * Math.min(1, 5.2 * dt);
    this.laneOffset = Math.max(-1, Math.min(1, this.laneOffset + this.vy * dt));
    this.scale = 0.92 + (this.laneOffset + 1) * 0.08; // 0.92 (farther) -> 1.08 (nearer)

    // 4. Wave bobbing, pitch, and turning heel animation
    const waveHeight = environment.getWaveHeight(this.x);
    const waveSlope = environment.getWaveSlope(this.x);
    const speedRatio = Math.min(1, Math.abs(this.vx) / this.maxSpeed);

    const stormAmp = 1 + (environment.stormIntensity || 0) * 0.45;
    const bowLift = -(this.vx / this.maxSpeed) * 0.024;
    const turnBob = this.isTurning ? Math.sin(environment.time * 7) * 0.018 : 0;
    const targetPitch = waveSlope * 0.72 * stormAmp + bowLift + steerY * 0.02 + turnBob;
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 6.5);

    if (particles && Math.abs(waveSlope) > 0.14 && (environment.stormIntensity || 0) > 0.2 && Math.random() < 0.28) {
      particles.emitWaterSplash(this.x + (Math.random() - 0.5) * 90, window.innerHeight * 0.55 + 32, 4);
    }

    const targetHeel = this.isTurning ? Math.sin((1 - Math.abs(this.visualFacing)) * Math.PI) * 0.06 : 0;
    this.turnHeel += (targetHeel - this.turnHeel) * Math.min(1, dt * 7);

    const targetDraft = Math.min(7, cargoWeight * 0.032);
    this.draftY += (targetDraft - this.draftY) * Math.min(1, dt * 3);

    // Damped spring impact dip from container placement
    const springForce = -this.impactDip * 36 - this.impactVel * 5.2;
    this.impactVel += springForce * dt;
    this.impactDip += this.impactVel * dt;

    const horizonY = window.innerHeight * WORLD_CONFIG.horizonRatio;
    const lanePixelOffset = this.laneOffset * 26;
    this.y = horizonY + 42 + lanePixelOffset + waveHeight * 0.9 + this.draftY + this.impactDip;

    // 5. Funnel smoke, propeller wake, bow spray, and turning ripples
    this._emitParticles(dt, speedRatio, brake, environment.time, particles);
  }

  _emitParticles(dt, speedRatio, brake, time, particles) {
    const dir = this.visualFacing >= 0 ? 1 : -1;
    const widthScale = Math.max(0.32, Math.abs(this.visualFacing)) * this.scale;

    // Funnel exhaust smoke
    this.smokeTimer += dt;
    const smokeInterval = 0.16 - speedRatio * 0.07;
    if (this.smokeTimer >= smokeInterval) {
      this.smokeTimer = 0;
      particles.spawn({
        layer: 'back',
        kind: 'circle',
        x: this.x - dir * 102 * widthScale,
        y: this.y - 84 * this.scale,
        vx: -this.vx * 0.25 - dir * 18 + (Math.random() - 0.5) * 10,
        vy: -20 - Math.random() * 14,
        size: 4.5 * this.scale,
        endSize: (16 + speedRatio * 10) * this.scale,
        lifetime: 1.7,
        alpha: 0.34,
        color: '#e2e8f0',
      });
    }

    // Bow splash & stern wake foam
    if (speedRatio > 0.08 || brake) {
      this.wakeTimer += dt;
      const wakeInterval = Math.max(0.032, 0.095 - speedRatio * 0.06);
      if (this.wakeTimer >= wakeInterval) {
        this.wakeTimer = 0;
        const bowX = this.x + dir * 144 * widthScale;
        const sternX = this.x - dir * 136 * widthScale;

        // Bow splash droplets arcing off stem
        if (speedRatio > 0.18 && !brake) {
          particles.spawn({
            layer: 'front',
            kind: 'circle',
            x: bowX,
            y: this.y + 8 * this.scale,
            vx: -this.vx * 0.18 + (Math.random() - 0.5) * 28,
            vy: (-26 - speedRatio * 34) * (0.7 + Math.random() * 0.5),
            size: (2.6 + speedRatio * 2.2) * this.scale,
            endSize: 1.2,
            lifetime: 0.55 + speedRatio * 0.25,
            alpha: 0.78,
            color: '#f0f9ff',
          });
        }

        // Churning stern propeller wake
        particles.spawn({
          layer: 'back',
          kind: 'circle',
          x: sternX,
          y: this.y + (12 + Math.sin(time * 8) * 2) * this.scale,
          vx: -dir * (30 + speedRatio * 48) + (Math.random() - 0.5) * 14,
          vy: (Math.random() - 0.5) * 8,
          size: (5 + speedRatio * 5) * this.scale,
          endSize: (16 + speedRatio * 14) * this.scale,
          lifetime: 0.85 + speedRatio * 0.4,
          alpha: brake ? 0.65 : 0.48,
          color: '#bae6fd',
        });
      }
    }

    // Turning arc foam & expanding water ripples
    if (this.isTurning || brake) {
      this.turnSplashTimer += dt;
      if (this.turnSplashTimer >= 0.12) {
        this.turnSplashTimer = 0;
        particles.spawn({
          layer: 'back',
          kind: 'ring',
          x: this.x + (Math.random() - 0.5) * 60,
          y: this.y + 16 * this.scale,
          vx: 0,
          vy: 0,
          size: 18 * this.scale,
          endSize: 78 * this.scale,
          lifetime: 0.95,
          alpha: 0.5,
          color: '#e0f2fe',
        });
      }
    }
  }

  render(renderer, camera, time, cargoSystem = null) {
    const { ctx } = renderer;
    const sx = camera.worldToScreenX(this.x, 1.0);
    const sy = this.y + camera.swayY;
    const speedRatio = Math.min(1, Math.abs(this.vx) / this.maxSpeed);

    // Smooth horizontal foreshortening during turn animation (never collapses below 0.28)
    const dir = this.visualFacing >= 0 ? 1 : -1;
    const flipScaleX = dir * Math.max(0.28, Math.abs(this.visualFacing));

    ctx.save();
    ctx.translate(sx, sy);

    // Trailing wake ribbon behind stern in world-aligned waterline
    this._drawWaterlineWake(ctx, dir, speedRatio, time);

    ctx.scale(flipScaleX * this.scale, this.scale);
    ctx.rotate(this.getTotalTilt());

    // 1. Interactive Stacked Cargo Containers + Snap Ghost on Main Deck
    if (cargoSystem) {
      cargoSystem.renderOnShipDeck(ctx, dir);
    }

    // 2. Aft Bridge Superstructure & Funnel
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-108, -76, 16, 28);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-109, -82, 18, 7);

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-124, -56, 46, 44);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-128, -48, 54, 11);

    // Bridge windows
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(-122, -46, 42, 6);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-118, -31, 8, 5);
    ctx.fillRect(-104, -31, 8, 5);
    ctx.fillRect(-90, -31, 8, 5);

    // Animated rotating radar dish
    const radarWidth = Math.max(2, Math.abs(Math.cos(time * 3.8)) * 18);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-101, -56);
    ctx.lineTo(-101, -72);
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-101 - radarWidth * 0.5, -75, radarWidth, 3.5);

    // Foremast with blinking strobe
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(118, -16);
    ctx.lineTo(118, -48);
    ctx.stroke();

    const beacon = 0.4 + 0.6 * Math.sin(time * 4.8);
    ctx.fillStyle = `rgba(253, 224, 71, ${beacon})`;
    ctx.beginPath();
    ctx.arc(118, -50, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // 3. Main Hull & Bulbous Bow
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(-136, -14);
    ctx.lineTo(128, -16);
    ctx.lineTo(156, -22);
    ctx.lineTo(142, 8);
    ctx.lineTo(-132, 8);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-136, -14);
    ctx.lineTo(128, -16);
    ctx.lineTo(156, -22);
    ctx.stroke();

    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.moveTo(-132, 5);
    ctx.lineTo(144, 5);
    ctx.quadraticCurveTo(158, 12, 146, 20);
    ctx.lineTo(-128, 20);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-130, 3.5, 272, 2);

    // Animated spinning bronze stern propeller & rudder
    ctx.save();
    ctx.translate(-134, 14);
    const bladeScale = Math.cos(this.propellerAngle);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-3, -6 * Math.abs(bladeScale) - 1, 5, 12 * Math.abs(bladeScale) + 2);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Animated dynamic bow wave crest curling against the stem
    if (speedRatio > 0.12) {
      const crestH = 6 + speedRatio * 10 + Math.sin(time * 9) * 2;
      ctx.fillStyle = `rgba(224, 242, 254, ${0.45 + speedRatio * 0.4})`;
      ctx.beginPath();
      ctx.moveTo(120, 12);
      ctx.quadraticCurveTo(146, 10 - crestH, 158, 14);
      ctx.lineTo(132, 18);
      ctx.closePath();
      ctx.fill();
    }

    // Keep G0269 hull lettering un-mirrored even when turned westbound
    ctx.save();
    ctx.translate(94, -3);
    if (dir < 0) ctx.scale(-1, 1);
    ctx.font = '700 10px "Cascadia Code", Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('G0269', 0, 0);
    ctx.restore();

    // Red hull damage impact flash overlay
    if (this.damageFlashTimer > 0) {
      const flashAlpha = (this.damageFlashTimer / 0.45) * 0.55;
      ctx.fillStyle = `rgba(244, 63, 94, ${flashAlpha})`;
      ctx.beginPath();
      ctx.moveTo(-136, -14);
      ctx.lineTo(156, -22);
      ctx.lineTo(146, 20);
      ctx.lineTo(-128, 20);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
    renderer.countDraw(9);
  }

  _drawWaterlineWake(ctx, dir, speedRatio, time) {
    const baseY = 12 * this.scale;
    const shipHalf = 118 * Math.max(0.35, Math.abs(this.visualFacing)) * this.scale;

    // Gentle hull-hugging waterline foam collar even while idling on waves
    ctx.save();
    ctx.strokeStyle = `rgba(224, 242, 254, ${0.22 + speedRatio * 0.35})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-shipHalf, baseY + Math.sin(time * 4) * 1.5);
    ctx.lineTo(shipHalf, baseY + Math.cos(time * 4.4) * 1.5);
    ctx.stroke();

    if (speedRatio < 0.05) {
      ctx.restore();
      return;
    }

    const length = (55 + speedRatio * 195) * this.scale;
    const startX = -dir * shipHalf;
    const endX = startX - dir * length;

    // Center propeller wash ribbon
    const grad = ctx.createLinearGradient(startX, baseY, endX, baseY);
    grad.addColorStop(0, `rgba(224, 242, 254, ${0.52 * speedRatio})`);
    grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 4 + speedRatio * 4.5;
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(startX, baseY);
    const segments = 7;
    for (let i = 1; i <= segments; i++) {
      const t = i / segments;
      const wx = startX + (endX - startX) * t;
      const wy = baseY + Math.sin(time * 8 - i * 1.1) * (2.5 + t * 3.2);
      ctx.lineTo(wx, wy);
    }
    ctx.stroke();

    // Diverging Kelvin V-wake arms trailing from bow and stern
    ctx.strokeStyle = `rgba(240, 249, 255, ${0.28 * speedRatio})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(dir * shipHalf * 0.9, baseY - 2);
    ctx.lineTo(endX * 0.9, baseY - 12 - speedRatio * 10);
    ctx.moveTo(dir * shipHalf * 0.9, baseY + 2);
    ctx.lineTo(endX * 0.9, baseY + 12 + speedRatio * 10);
    ctx.stroke();
    ctx.restore();
  }
}


// === js/cargo.js ===
const DECK_GRID = Object.freeze({
  slots: 6,
  maxTiers: 4,
  slotWidth: 30,
  originX: -68, // Left edge of slot 0 on MV G0269 deck
  deckY: -12,   // Baseline Y of tier 0 bottom on ship hull
});
const CONTAINER_SPECS = Object.freeze({
  1: { span: 1, width: 28, height: 14, weight: 12, label: '20ft' },
  2: { span: 2, width: 58, height: 15, weight: 24, label: '40ft' },
  3: { span: 3, width: 88, height: 17, weight: 36, label: '60ft' },
});
const CARGO_CATEGORIES = Object.freeze([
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
class CargoContainerSystem {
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


// === js/crane.js ===


let craneSupplyUid = 9000;

/**
 * Interactive Overhead Cargo Crane System with horizontal trolley travel, vertical cable winch,
 * damped pendulum swinging physics, supply feeder platform, and attach/release container placement.
 */
class CargoCraneSystem {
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


// === js/stability.js ===

/**
 * Computes real-time ship balance from container weights, positions, and stack height,
 * driving smooth tilt physics, instability oscillations, and loose-cargo breakaway triggers.
 */
class StabilitySystem {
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


// === js/obstacles.js ===
/**
 * Manages moving harbor loading platforms, floating barrels, buoys, rocks with debris,
 * 2.5D sea-lane collision detection, and floating impact damage popups.
 */
class ObstacleAndPlatformSystem {
  constructor() {
    this.obstacles = [];
    this.popups = [];
    this.aiShips = [];
  }

  resetForLevel(levelId = 1) {
    this.obstacles = [];
    this.popups = [];
    this.aiShips = [
      { id: 'ai_tug_1', size: 'tug', x: 960, minX: 620, maxX: 2100, lane: -0.35, speed: 46, dir: 1, dockPause: 0, length: 76 },
      { id: 'ai_feeder_1', size: 'feeder', x: 2850, minX: 1950, maxX: 4150, lane: 0.38, speed: 58 * (levelId >= 2 ? 1.15 : 1), dir: -1, dockPause: 0, length: 118 },
      { id: 'ai_freighter_1', size: 'freighter', x: 4720, minX: 3800, maxX: 6150, lane: -0.25, speed: 42 * (levelId >= 2 ? 1.15 : 1), dir: 1, dockPause: 0, length: 152 },
    ];
    const speedMult = levelId === 3 ? 1.48 : levelId === 2 ? 1.24 : 1.0;

    // 1. Floating Barrels (bobbing & drifting across sea lanes)
    const barrelSpecs = [
      { x: 1120, lane: -0.65, drift: 12 },
      { x: 1740, lane: 0.55, drift: -14 },
      { x: 2680, lane: -0.25, drift: 10 },
      { x: 3420, lane: 0.7, drift: -15 },
      { x: 4380, lane: -0.55, drift: 13 },
      ...(levelId >= 2
        ? [
            { x: 4860, lane: 0.4, drift: -18 },
            { x: 5680, lane: -0.55, drift: 18 },
            { x: 6040, lane: 0.45, drift: -20 },
          ]
        : []),
    ];

    barrelSpecs.forEach((b, idx) => {
      this.obstacles.push({
        kind: 'barrel',
        label: 'FLOATING BARREL',
        x: b.x,
        baseX: b.x,
        laneOffset: b.lane,
        baseLane: b.lane,
        radiusX: 16,
        laneBand: 0.42,
        damage: 10,
        scorePenalty: 50,
        driftSpeed: b.drift * speedMult,
        patrolRange: 75,
        phase: idx * 1.1,
        color: idx % 2 === 0 ? '#ea580c' : '#dc2626',
      });
    });

    // 2. Harbor Navigation Buoys
    const buoySpecs = [
      { x: 1460, lane: 0.68, color: '#ef4444' },
      { x: 2420, lane: -0.72, color: '#10b981' },
      { x: 3120, lane: 0.62, color: '#ef4444' },
      { x: 4160, lane: -0.68, color: '#10b981' },
      { x: 4650, lane: 0.65, color: '#ef4444' },
      ...(levelId >= 2
        ? [
            { x: 5820, lane: -0.72, color: '#10b981' },
            { x: 6220, lane: 0.72, color: '#ef4444' },
          ]
        : []),
    ];

    buoySpecs.forEach((b, idx) => {
      this.obstacles.push({
        kind: 'buoy',
        label: 'CHANNEL BUOY',
        x: b.x,
        baseX: b.x,
        laneOffset: b.lane,
        baseLane: b.lane,
        radiusX: 14,
        laneBand: 0.4,
        damage: 12,
        scorePenalty: 75,
        color: b.color,
        phase: idx * 1.4,
      });
    });

    // 3. Coastal Rocks with Floating Debris (kept clear of Level 2 waypoint piers)
    const rockSpecs = [
      { x: 1620, lane: -0.58, radiusX: 34 },
      { x: 2560, lane: 0.62, radiusX: 38 },
      { x: 3480, lane: -0.55, radiusX: 36 },
      { x: 4460, lane: 0.58, radiusX: 40 },
      ...(levelId >= 2
        ? [
            { x: 4920, lane: -0.52, radiusX: 38 },
            { x: 5940, lane: -0.56, radiusX: 38 },
            { x: 6160, lane: 0.56, radiusX: 36 },
          ]
        : []),
    ];

    rockSpecs.forEach((r, idx) => {
      const debris = Array.from({ length: 5 }, (_, d) => ({
        offsetX: (d - 2) * 20 + (Math.random() - 0.5) * 10,
        offsetY: 6 + (d % 2) * 5,
        width: 10 + (d % 3) * 4,
        phase: idx * 2 + d * 1.3,
      }));
      this.obstacles.push({
        kind: 'rock',
        label: 'REEF ROCK & DEBRIS',
        x: r.x,
        baseX: r.x,
        laneOffset: r.lane,
        baseLane: r.lane,
        radiusX: r.radiusX,
        laneBand: 0.48,
        damage: 20,
        scorePenalty: 125,
        phase: idx * 1.7,
        debris,
      });
    });

    // 4. Moving Harbor Loading Platforms + Final Harbor Navigation Gauntlet
    const platformSpecs = [
      { x: 1320, lane: 0.0, axis: 'lane', range: 0.72, speed: 0.95, width: 100 },
      { x: 2940, lane: 0.0, axis: 'lane', range: 0.78, speed: 1.15, width: 102 },
      { x: 4280, lane: -0.1, axis: 'x', range: 175, speed: 78, width: 112 },
      { x: 4720, lane: 0.05, axis: 'lane', range: 0.82, speed: 1.48, width: 108 },
      ...(levelId >= 2
        ? [
            { x: 5660, lane: 0.0, axis: 'lane', range: 0.85, speed: 1.55, width: 110 },
            { x: 5980, lane: 0.15, axis: 'x', range: 185, speed: 98, width: 114 },
            { x: 6250, lane: -0.05, axis: 'lane', range: 0.86, speed: 1.82, width: 108 },
          ]
        : []),
    ];

    platformSpecs.forEach((p, idx) => {
      this.obstacles.push({
        kind: 'platform',
        label: 'MOVING LOADING PLATFORM',
        x: p.x,
        baseX: p.x,
        laneOffset: p.lane,
        baseLane: p.lane,
        axis: p.axis,
        range: p.range,
        speed: p.speed * speedMult,
        width: p.width,
        radiusX: p.width * 0.46,
        laneBand: 0.52,
        damage: 18,
        scorePenalty: 100,
        phase: idx * 1.5,
        vx: 0,
      });
    });
    // 5. Small Patrol & Fishing Boats with intelligent lane-avoidance & patrol patterns
    const boatSpecs = [
      { x: 1920, lane: -0.45, speed: 62, range: 260, color: '#0284c7' },
      { x: 3560, lane: 0.45, speed: -74, range: 300, color: '#059669' },
      ...(levelId >= 2 ? [{ x: 5120, lane: 0.0, speed: 88, range: 280, color: '#7c3aed' }] : []),
    ];

    boatSpecs.forEach((b, idx) => {
      this.obstacles.push({
        kind: 'boat',
        label: 'SMALL HARBOR BOAT',
        x: b.x,
        baseX: b.x,
        laneOffset: b.lane,
        baseLane: b.lane,
        speed: b.speed * speedMult,
        range: b.range,
        radiusX: 28,
        laneBand: 0.44,
        damage: 15,
        scorePenalty: 90,
        phase: idx * 1.6,
        color: b.color,
        vx: b.speed,
      });
    });
  }

  update(dt, time, ship = null) {
    for (const obs of this.obstacles) {
      if (obs.kind === 'barrel') {
        const prevX = obs.x;
        obs.x = obs.baseX + Math.sin(time * (Math.abs(obs.driftSpeed) / obs.patrolRange) + obs.phase) * obs.patrolRange;
        obs.vx = (obs.x - prevX) / Math.max(dt, 0.001);
      } else if (obs.kind === 'platform') {
        const prevX = obs.x;
        if (obs.axis === 'x') {
          const omega = obs.speed / Math.max(1, obs.range);
          obs.x = obs.baseX + Math.sin(time * omega + obs.phase) * obs.range;
        } else {
          obs.laneOffset = Math.max(-0.92, Math.min(0.92, Math.sin(time * obs.speed + obs.phase) * obs.range));
        }
        obs.vx = (obs.x - prevX) / Math.max(dt, 0.001);
      } else if (obs.kind === 'boat') {
        const prevX = obs.x;
        const omega = Math.abs(obs.speed) / Math.max(1, obs.range);
        obs.x = obs.baseX + Math.sin(time * omega + obs.phase) * obs.range;
        obs.vx = (obs.x - prevX) / Math.max(dt, 0.001);

        // Intelligent pattern: weave gently and steer slightly away when MV G0269 approaches
        let targetLane = obs.baseLane + Math.sin(time * 1.2 + obs.phase) * 0.25;
        if (ship && Math.abs(ship.x - obs.x) < 340) {
          targetLane += obs.laneOffset >= ship.laneOffset ? 0.28 : -0.28;
        }
        targetLane = Math.max(-0.88, Math.min(0.88, targetLane));
        obs.laneOffset += (targetLane - obs.laneOffset) * Math.min(1, 2.2 * dt);
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.age += dt;
      pop.y -= 36 * dt;
      if (pop.age >= pop.life) {
        this.popups.splice(i, 1);
      }
    }
  }

  /**
   * Checks 2.5D hull & sea-lane collisions against moving platforms and harbor obstacles.
   */
  checkShipCollisions(ship, environment, particles) {
    if (ship.damageCooldown > 0) return null;

    const shipHalfLen = 112 * Math.max(0.4, Math.abs(ship.visualFacing)) * ship.scale;
    const horizonY = window.innerHeight * 0.55;

    for (const obs of this.obstacles) {
      const dx = ship.x - obs.x;
      const minX = shipHalfLen + obs.radiusX;
      const laneDiff = Math.abs(ship.laneOffset - obs.laneOffset);

      if (Math.abs(dx) < minX && laneDiff < obs.laneBand) {
        const pushDir = dx >= 0 ? 1 : -1;
        const overlapX = minX - Math.abs(dx);

        // Separate ship smoothly from obstacle and apply rebound impulse
        ship.x += pushDir * Math.min(34, overlapX * 0.65);
        ship.vx = -ship.vx * 0.45 + pushDir * 64;
        ship.triggerDamageFlash(pushDir);

        const impactX = ship.x - pushDir * (shipHalfLen * 0.72);
        const waterY = horizonY + 46 + obs.laneOffset * 26 + environment.getWaveHeight(impactX);

        this._emitCollisionEffects(impactX, waterY, particles);
        this.popups.push({
          x: impactX,
          y: waterY - 28,
          text: `-${obs.damage} HP · -${obs.scorePenalty} PTS`,
          age: 0,
          life: 1.45,
        });

        return {
          damage: obs.damage,
          scorePenalty: obs.scorePenalty,
          label: obs.label,
          impactX,
          impactY: waterY,
        };
      }
    }
    return null;
  }

  _emitCollisionEffects(worldX, waterY, particles) {
    // Water splash plume
    for (let i = 0; i < 18; i++) {
      particles.spawn({
        layer: 'front',
        kind: 'circle',
        x: worldX + (Math.random() - 0.5) * 24,
        y: waterY,
        vx: (Math.random() - 0.5) * 180,
        vy: -90 - Math.random() * 130,
        size: 3.2 + Math.random() * 2.8,
        endSize: 1.2,
        lifetime: 0.65 + Math.random() * 0.35,
        alpha: 0.92,
        color: i % 3 === 0 ? '#fbbf24' : i % 2 === 0 ? '#f0f9ff' : '#bae6fd',
      });
    }

    // Impact sparks & expanding shockwave rings
    for (let i = 0; i < 10; i++) {
      particles.spawn({
        layer: 'front',
        kind: 'circle',
        x: worldX,
        y: waterY - 8,
        vx: (Math.random() - 0.5) * 210,
        vy: -55 - Math.random() * 90,
        size: 3.5,
        endSize: 0.8,
        lifetime: 0.45,
        alpha: 0.95,
        color: i % 2 === 0 ? '#fb7185' : '#fde047',
      });
    }

    for (let r = 0; r < 3; r++) {
      particles.spawn({
        layer: 'back',
        kind: 'ring',
        x: worldX,
        y: waterY + 4,
        size: 16 + r * 10,
        endSize: 90 + r * 26,
        lifetime: 0.8 + r * 0.2,
        alpha: 0.75 - r * 0.16,
        color: r === 0 ? '#fda4af' : '#e0f2fe',
      });
    }
  }

  renderBackObstacles(renderer, camera, environment, ship) {
    this._renderDepthFiltered(renderer, camera, environment, (obs) => obs.laneOffset <= ship.laneOffset);
  }

  renderFrontObstacles(renderer, camera, environment, ship) {
    this._renderDepthFiltered(renderer, camera, environment, (obs) => obs.laneOffset > ship.laneOffset);
    this._renderPopups(renderer, camera);
  }

  _renderDepthFiltered(renderer, camera, environment, predicate) {
    const horizonY = renderer.getHorizonY() + camera.swayY;
    const list = this.obstacles
      .filter((obs) => predicate(obs) && camera.isVisible(obs.x, 120, 1.0))
      .sort((a, b) => a.laneOffset - b.laneOffset);

    for (const obs of list) {
      const sx = camera.worldToScreenX(obs.x, 1.0);
      const scale = 0.92 + (obs.laneOffset + 1) * 0.08;
      const waveY = environment.getWaveHeight(obs.x);
      const slope = environment.getWaveSlope(obs.x);
      const sy = horizonY + 46 + obs.laneOffset * 26 + waveY;

      if (obs.kind === 'barrel') {
        this._drawBarrel(renderer.ctx, sx, sy, scale, slope, obs, environment.time);
      } else if (obs.kind === 'buoy') {
        this._drawBuoy(renderer.ctx, sx, sy, scale, slope, obs, environment.time);
      } else if (obs.kind === 'rock') {
        this._drawRockAndDebris(renderer.ctx, sx, sy, scale, obs, environment.time);
      } else if (obs.kind === 'platform') {
        this._drawMovingPlatform(renderer.ctx, sx, sy, scale, slope, obs, environment.time);
      } else if (obs.kind === 'boat') {
        this._drawSmallBoat(renderer.ctx, sx, sy, scale, slope, obs, environment.time);
      }
      renderer.countDraw(2);
    }
  }

  _drawSmallBoat(ctx, x, y, scale, slope, obs, time) {
    const dir = obs.vx >= 0 ? 1 : -1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir * scale, scale);
    ctx.rotate(slope * 0.6);

    // Hull & cabin
    ctx.fillStyle = obs.color;
    ctx.beginPath();
    ctx.moveTo(-26, 6);
    ctx.lineTo(24, 6);
    ctx.lineTo(30, -4);
    ctx.lineTo(-24, -4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-10, -14, 18, 10);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(0, -12, 6, 4);

    // Bow wake
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-26, 4);
    ctx.lineTo(-42 - Math.sin(time * 7) * 4, 7);
    ctx.stroke();

    ctx.restore();
  }

  _drawBarrel(ctx, x, y, scale, slope, obs, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(slope * 0.9 + Math.sin(time * 2.8 + obs.phase) * 0.14);

    // Water foam collar
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 6, 15, 4, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Steel drum body
    ctx.fillStyle = obs.color;
    ctx.fillRect(-10, -11, 20, 18);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-10, -4, 20, 4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(-8, -10, 4, 16);

    ctx.restore();
  }

  _drawBuoy(ctx, x, y, scale, slope, obs, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(slope * 0.7 + Math.sin(time * 2.4 + obs.phase) * 0.18);

    ctx.fillStyle = obs.color;
    ctx.beginPath();
    ctx.moveTo(-11, 8);
    ctx.lineTo(-6, -20);
    ctx.lineTo(6, -20);
    ctx.lineTo(11, 8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-6, -12, 12, 4);

    const flash = 0.35 + 0.65 * Math.sin(time * 4.8 + obs.phase);
    ctx.fillStyle = `rgba(254, 240, 138, ${flash})`;
    ctx.beginPath();
    ctx.arc(0, -24, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawRockAndDebris(ctx, x, y, scale, obs, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Crashing surf collar
    const surf = 3 + Math.sin(time * 3.5 + obs.phase) * 2;
    ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 8, obs.radiusX + surf, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Jagged coastal rock stack
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-obs.radiusX, 10);
    ctx.lineTo(-obs.radiusX * 0.65, -24);
    ctx.lineTo(-obs.radiusX * 0.15, -34);
    ctx.lineTo(obs.radiusX * 0.35, -26);
    ctx.lineTo(obs.radiusX, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Warm sunlit ridge highlight
    ctx.fillStyle = 'rgba(253, 186, 116, 0.25)';
    ctx.beginPath();
    ctx.moveTo(-obs.radiusX * 0.15, -34);
    ctx.lineTo(obs.radiusX * 0.35, -26);
    ctx.lineTo(obs.radiusX * 0.65, 6);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();

    // Floating wooden planks & crate debris bobbing around the rock
    for (const d of obs.debris) {
      const bobY = d.offsetY + Math.sin(time * 3.1 + d.phase) * 2.8;
      const tilt = Math.sin(time * 2.2 + d.phase) * 0.22;
      ctx.save();
      ctx.translate(d.offsetX, bobY);
      ctx.rotate(tilt);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(-d.width * 0.5, -2.5, d.width, 5);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-d.width * 0.5, -2.5, d.width, 1.5);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawMovingPlatform(ctx, x, y, scale, slope, obs, time) {
    const halfW = obs.width * 0.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.rotate(slope * 0.35);

    // Wake foam beneath moving pontoon
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.5)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-halfW - 14, 10);
    ctx.lineTo(halfW + 14, 10);
    ctx.stroke();

    // Pontoon hull
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-halfW, -8, obs.width, 18);

    // Hazard stripe bumper band
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-halfW, -8, obs.width, 5);
    ctx.fillStyle = '#0f172a';
    for (let sx = -halfW + 6; sx < halfW - 6; sx += 14) {
      ctx.fillRect(sx, -8, 6, 5);
    }

    // Platform loading frame & small gantry arm
    ctx.fillStyle = '#475569';
    ctx.fillRect(-halfW + 12, -30, 8, 22);
    ctx.fillRect(halfW - 20, -30, 8, 22);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(-halfW + 8, -35, obs.width - 16, 6);

    // Blinking amber warning lights on both platform corners
    const blink = 0.4 + 0.6 * Math.sin(time * 6 + obs.phase);
    ctx.fillStyle = `rgba(251, 191, 36, ${blink})`;
    ctx.beginPath();
    ctx.arc(-halfW + 4, -12, 3.2, 0, Math.PI * 2);
    ctx.arc(halfW - 4, -12, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _renderPopups(renderer, camera) {
    const { ctx } = renderer;
    for (const pop of this.popups) {
      const sx = camera.worldToScreenX(pop.x, 1.0);
      const alpha = Math.max(0, 1 - pop.age / pop.life);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 12px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(pop.text, sx + 1, pop.y + 1);
      ctx.fillStyle = '#fda4af';
      ctx.fillText(pop.text, sx, pop.y);
      ctx.restore();
      renderer.countDraw();
    }
  }
}


// === js/navigation.js ===
/**
 * Narrow Harbor Navigation System:
 * Manages dock walls, narrow channel routes, harbor structure collisions,
 * checkpoint gate markers, animated navigation arrows, and steering accuracy rewards.
 */
class HarborNavigationSystem {
  constructor() {
    this.dockWalls = [];
    this.checkpoints = [];
    this.navArrows = [];
    this.cleanCheckpoints = 0;
  }

  resetForLevel(levelId = 1) {
    this.dockWalls = [];
    this.checkpoints = [];
    this.navArrows = [];
    this.cleanCheckpoints = 0;

    // Define narrow harbor routes: pairs of top/bottom concrete dock walls
    const wallSpecs = [
      // Chicane 1: Upper & lower harbor walls squeezing to center lane
      { x: 1180, width: 340, side: 'top', laneLimit: -0.44 },
      { x: 1180, width: 340, side: 'bottom', laneLimit: 0.44 },

      // Chicane 2: Shift to lower channel (top wall blocks upper half)
      { x: 2220, width: 380, side: 'top', laneLimit: 0.05 },

      // Chicane 3: Shift to upper channel (bottom wall blocks lower half)
      { x: 3260, width: 380, side: 'bottom', laneLimit: -0.05 },

      // Chicane 4: Tight twin-wall harbor entrance
      { x: 4320, width: 360, side: 'top', laneLimit: -0.38 },
      { x: 4320, width: 360, side: 'bottom', laneLimit: 0.38 },

      ...(levelId >= 2
        ? [
            { x: 5480, width: 400, side: 'top', laneLimit: -0.34 },
            { x: 5480, width: 400, side: 'bottom', laneLimit: 0.34 },
          ]
        : []),
    ];

    wallSpecs.forEach((w, idx) => {
      this.dockWalls.push({
        ...w,
        id: idx + 1,
        label: 'HARBOR DOCK WALL',
      });
    });

    // Checkpoint gates positioned at key narrow route exits
    const cpSpecs = [
      { x: 1560, targetLane: 0.0, label: 'CP 01' },
      { x: 2640, targetLane: 0.45, label: 'CP 02' },
      { x: 3680, targetLane: -0.45, label: 'CP 03' },
      { x: 4720, targetLane: 0.0, label: 'CP 04' },
      ...(levelId >= 2 ? [{ x: 5920, targetLane: 0.0, label: 'CP 05' }] : []),
    ];

    cpSpecs.forEach((cp) => {
      this.checkpoints.push({
        ...cp,
        cleared: false,
        pulse: Math.random() * Math.PI * 2,
      });
    });

    // Animated navigation arrows guiding into each narrow route
    const arrowSpecs = [
      { x: 1020, lane: 0.0, angle: 0 },
      { x: 2060, lane: 0.42, angle: 0.28 },
      { x: 3100, lane: -0.42, angle: -0.28 },
      { x: 4160, lane: 0.0, angle: 0 },
      ...(levelId >= 2 ? [{ x: 5320, lane: 0.0, angle: 0 }] : []),
    ];

    arrowSpecs.forEach((a, idx) => {
      this.navArrows.push({ ...a, phase: idx * 0.9 });
    });
  }

  /**
   * Returns true when the ship is inside a narrow harbor channel or approaching port (for cinematic zoom).
   */
  isInNarrowChannel(shipX) {
    return this.dockWalls.some((w) => shipX >= w.x - 160 && shipX <= w.x + w.width + 160);
  }

  /**
   * Checks ship collisions against concrete harbor dock walls and checkpoint gate triggers.
   */
  update(ship, environment, particles) {
    let wallHit = null;
    let clearedCheckpoint = null;

    const shipHalfLen = 110 * Math.max(0.4, Math.abs(ship.visualFacing)) * ship.scale;
    const horizonY = window.innerHeight * 0.55;

    // 1. Check dock wall collisions
    if (ship.damageCooldown <= 0) {
      for (const wall of this.dockWalls) {
        const overlapsX = ship.x + shipHalfLen > wall.x && ship.x - shipHalfLen < wall.x + wall.width;
        if (!overlapsX) continue;

        const hitTop = wall.side === 'top' && ship.laneOffset < wall.laneLimit;
        const hitBottom = wall.side === 'bottom' && ship.laneOffset > wall.laneLimit;

        if (hitTop || hitBottom) {
          // Push ship back into the safe channel
          ship.laneOffset = hitTop ? wall.laneLimit + 0.08 : wall.laneLimit - 0.08;
          ship.vy = hitTop ? 0.4 : -0.4;
          ship.vx *= 0.55;
          ship.triggerDamageFlash(ship.vx >= 0 ? -1 : 1);

          const waterY = horizonY + 46 + wall.laneLimit * 26 + environment.getWaveHeight(ship.x);
          this._emitWallImpact(ship.x, waterY, particles);

          wallHit = {
            damage: 14,
            scorePenalty: 80,
            label: wall.label,
          };
          break;
        }
      }
    }

    // 2. Check checkpoint gate clears
    for (const cp of this.checkpoints) {
      if (cp.cleared) continue;
      if (Math.abs(ship.x - cp.x) < 42 && Math.abs(ship.laneOffset - cp.targetLane) < 0.55) {
        cp.cleared = true;
        this.cleanCheckpoints += 1;
        const waterY = horizonY + 46 + cp.targetLane * 26;
        particles.spawn({
          layer: 'front',
          kind: 'ring',
          x: cp.x,
          y: waterY,
          size: 16,
          endSize: 88,
          lifetime: 0.85,
          alpha: 0.85,
          color: '#34d399',
        });
        clearedCheckpoint = cp;
      }
    }

    return { wallHit, clearedCheckpoint };
  }

  _emitWallImpact(worldX, waterY, particles) {
    for (let i = 0; i < 14; i++) {
      particles.spawn({
        layer: 'front',
        kind: 'circle',
        x: worldX + (Math.random() - 0.5) * 20,
        y: waterY,
        vx: (Math.random() - 0.5) * 160,
        vy: -75 - Math.random() * 95,
        size: 3 + Math.random() * 2,
        endSize: 1,
        lifetime: 0.55,
        alpha: 0.9,
        color: i % 2 === 0 ? '#fb7185' : '#fde047',
      });
    }
  }

  renderBackStructures(renderer, camera, environment, ship) {
    this._renderWalls(renderer, camera, environment, (w) => w.laneLimit <= ship.laneOffset);
    this._renderNavArrows(renderer, camera, environment);
    this._renderCheckpoints(renderer, camera, environment);
  }

  renderFrontStructures(renderer, camera, environment, ship) {
    this._renderWalls(renderer, camera, environment, (w) => w.laneLimit > ship.laneOffset);
  }

  _renderWalls(renderer, camera, environment, predicate) {
    const { ctx } = renderer;
    const horizonY = renderer.getHorizonY() + camera.swayY;

    for (const wall of this.dockWalls) {
      if (!predicate(wall) || !camera.isVisible(wall.x + wall.width * 0.5, wall.width * 0.5 + 40, 1.0)) {
        continue;
      }
      const sx = camera.worldToScreenX(wall.x, 1.0);
      const wy = horizonY + 46 + wall.laneLimit * 26;

      ctx.save();
      // Concrete seawall & hazard bumper
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(sx, wy - 14, wall.width, 18);
      ctx.fillStyle = '#475569';
      ctx.fillRect(sx, wy - 16, wall.width, 4);

      // Yellow/black harbor hazard stripes
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(sx, wy - 12, wall.width, 4);
      ctx.fillStyle = '#0f172a';
      for (let bx = sx + 8; bx < sx + wall.width - 8; bx += 22) {
        ctx.fillRect(bx, wy - 12, 10, 4);
      }

      // Blinking warning beacons at wall ends
      const blink = 0.45 + 0.55 * Math.sin(environment.time * 5 + wall.id);
      ctx.fillStyle = `rgba(244, 63, 94, ${blink})`;
      ctx.beginPath();
      ctx.arc(sx + 6, wy - 19, 3.2, 0, Math.PI * 2);
      ctx.arc(sx + wall.width - 6, wy - 19, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      renderer.countDraw(2);
    }
  }

  _renderNavArrows(renderer, camera, environment) {
    const { ctx } = renderer;
    const horizonY = renderer.getHorizonY() + camera.swayY;

    for (const arrow of this.navArrows) {
      if (!camera.isVisible(arrow.x, 60, 1.0)) continue;
      const sx = camera.worldToScreenX(arrow.x, 1.0);
      const sy = horizonY + 46 + arrow.lane * 26 + environment.getWaveHeight(arrow.x) * 0.5;
      const pulse = 0.45 + 0.55 * Math.sin(environment.time * 4.2 + arrow.phase);

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(arrow.angle);
      ctx.globalAlpha = pulse * 0.85;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.6;

      for (let i = 0; i < 2; i++) {
        const ox = i * 12;
        ctx.beginPath();
        ctx.moveTo(ox - 6, -6);
        ctx.lineTo(ox + 2, 0);
        ctx.lineTo(ox - 6, 6);
        ctx.stroke();
      }
      ctx.restore();
      renderer.countDraw();
    }
  }

  _renderCheckpoints(renderer, camera, environment) {
    const { ctx } = renderer;
    const horizonY = renderer.getHorizonY() + camera.swayY;

    for (const cp of this.checkpoints) {
      if (!camera.isVisible(cp.x, 50, 1.0)) continue;
      const sx = camera.worldToScreenX(cp.x, 1.0);
      const sy = horizonY + 46 + cp.targetLane * 26;
      const pulse = 0.5 + 0.5 * Math.sin(environment.time * 4 + cp.pulse);

      ctx.save();
      ctx.translate(sx, sy);
      ctx.strokeStyle = cp.cleared ? '#34d399' : `rgba(251, 191, 36, ${0.55 + pulse * 0.45})`;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(0, 16);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = cp.cleared ? '#34d399' : '#fbbf24';
      ctx.font = '700 9px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(cp.cleared ? `${cp.label} ✓` : cp.label, 0, -38);
      ctx.restore();
      renderer.countDraw();
    }
  }
}


// === js/missions.js ===
const CARGO_ORDERS = Object.freeze([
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
class ConfettiSystem {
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
class MissionSystem {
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


// === js/engine.js ===












/**
 * Handles keyboard and responsive touch input for side-scrolling navigation.
 */
class InputController {
  constructor(touchRoot) {
    this.keys = new Set();
    this.justPressed = new Set();
    this.touchActions = new Set();
    this.justPressedActions = new Set();

    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!this.keys.has(e.code)) {
        this.justPressed.add(e.code);
      }
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.justPressed.clear();
      this.touchActions.clear();
      this.justPressedActions.clear();
    });

    if (touchRoot) {
      touchRoot.querySelectorAll('[data-action]').forEach((btn) => {
        const action = btn.dataset.action;
        const down = (e) => {
          e.preventDefault();
          if (!this.touchActions.has(action)) {
            this.justPressedActions.add(action);
          }
          this.touchActions.add(action);
          btn.classList.add('active');
        };
        const up = (e) => {
          e.preventDefault();
          this.touchActions.delete(action);
          btn.classList.remove('active');
        };
        btn.addEventListener('pointerdown', down);
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointercancel', up);
        btn.addEventListener('pointerleave', up);
      });
    }
  }

  getControls(craneMode = false) {
    const right =
      this.keys.has('KeyD') ||
      this.keys.has('ArrowRight') ||
      this.touchActions.has('right');
    const left =
      this.keys.has('KeyA') ||
      this.keys.has('ArrowLeft') ||
      this.touchActions.has('left');
    const down =
      this.keys.has('KeyS') ||
      this.keys.has('ArrowDown') ||
      this.touchActions.has('down');
    const up =
      this.keys.has('KeyW') ||
      this.keys.has('ArrowUp') ||
      this.touchActions.has('up');
    const brake = this.keys.has('Space') || this.touchActions.has('brake');

    // Dedicated crane keys (J/L/I/U + E/Enter) always work; WASD/Arrows/Space also drive crane in Crane Mode
    const craneMoveX =
      (this.keys.has('KeyL') || (craneMode && right) ? 1 : 0) -
      (this.keys.has('KeyJ') || (craneMode && left) ? 1 : 0);
    const craneMoveY =
      (this.keys.has('KeyU') || (craneMode && down) ? 1 : 0) -
      (this.keys.has('KeyI') || (craneMode && up) ? 1 : 0);
    const craneAction =
      this.wasPressed('KeyE') ||
      this.wasPressed('Enter') ||
      (craneMode && (this.wasPressed('Space') || this.justPressedActions.has('brake')));

    return {
      ship: craneMode
        ? { steerX: 0, steerY: 0, brake: false }
        : {
            steerX: (right ? 1 : 0) - (left ? 1 : 0),
            steerY: (down ? 1 : 0) - (up ? 1 : 0),
            brake,
          },
      crane: {
        moveX: craneMoveX,
        moveY: craneMoveY,
        actionPressed: craneAction,
      },
    };
  }

  wasPressed(code) {
    return this.justPressed.has(code);
  }

  isTouchCapable() {
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 780;
  }

  endFrame() {
    this.justPressed.clear();
    this.justPressedActions.clear();
  }
}

/**
 * Core game loop and subsystem coordinator for G0269 Cargo Ship.
 */
class GameEngine {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.renderer = new CanvasRenderer(this.canvas);
    this.camera = new Camera2D();
    this.environment = new EnvironmentSystem();
    this.environment.onThunder = (intensity) => this.sound.playThunder(intensity);
    this.particles = new ShipParticleSystem(360);
    this.sound = new SoundSystem();
    this.ship = new CargoShipEntity(620);
    this.cargo = new CargoContainerSystem(this.sound, this.particles, (msg, isErr) =>
      this._showToast(msg, isErr)
    );
    this.stability = new StabilitySystem();
    this.obstacles = new ObstacleAndPlatformSystem();
    this.navigation = new HarborNavigationSystem();
    this.crane = new CargoCraneSystem(this.sound, this.cargo, this.particles);
    this.confetti = new ConfettiSystem();
    this.missions = new MissionSystem(
      this.sound,
      (msg, isErr) => this._showToast(msg, isErr),
      (summary) => this._handleLevelComplete(summary),
      (summary) => this._handleLevelFailed(summary),
      (waveScale) => this.environment.setWaveScale(waveScale)
    );
    this.input = new InputController(document.getElementById('touch-bar'));

    this.state = GameState.PLAYING;
    this.autoCruise = false;
    this.forceTouchBar = false;
    this.showTelemetry = false;
    this.hudHidden = false;
    this._missionState = {
      progress: 0,
      highlight: 'controls',
      dockHint: '',
      portDistance: 4690,
      warningStage: 0,
    };

    this.fps = 60;
    this.frameMs = 16.6;
    this._fpsFrames = 0;
    this._fpsAccum = 0;
    this._lastTime = 0;
    this._rafId = null;

    this._cacheUI();
  }

  _cacheUI() {
    this.hudBar = document.getElementById('hud-bar');
    this.hudFooter = document.getElementById('hud-footer');
    this.touchBar = document.getElementById('touch-bar');
    this.hudSpeed = document.getElementById('hud-speed');
    this.hudHeading = document.getElementById('hud-heading');
    this.hudCargo = document.getElementById('hud-cargo');
    this.hudHealthCard = document.getElementById('hud-health-card');
    this.hudHealthText = document.getElementById('hud-health-text');
    this.hudHealthBar = document.getElementById('hud-health-bar');
    this.hudTimerCard = document.getElementById('hud-timer-card');
    this.hudTimerText = document.getElementById('hud-timer-text');
    this.hudTimerBar = document.getElementById('hud-timer-bar');
    this.timerVignette = document.getElementById('timer-vignette');
    this.hudScore = document.getElementById('hud-score');
    this.hudMission = document.getElementById('hud-mission');
    this.hudStabilityCard = document.getElementById('hud-stability-card');
    this.hudStabilityText = document.getElementById('hud-stability-text');
    this.hudStabilityBar = document.getElementById('hud-stability-bar');
    this.hudBalanceNeedle = document.getElementById('hud-balance-needle');
    this.hudZone = document.getElementById('hud-zone');
    this.hudDistance = document.getElementById('hud-distance');
    this.hudRouteFill = document.getElementById('hud-route-fill');
    this.cargoToast = document.getElementById('cargo-toast');
    this.cargoStagingBar = document.getElementById('cargo-staging-bar');
    this.controlsPill = document.querySelector('.controls-pill');
    this.routeTrackCard = document.querySelector('.route-track-card');
    this.missionBanner = document.getElementById('mission-banner');
    this.missionLevelTag = document.getElementById('mission-level-tag');
    this.missionDots = document.getElementById('mission-dots');
    this.missionTitle = document.getElementById('mission-title');
    this.missionInstruction = document.getElementById('mission-instruction');
    this.missionProgressFill = document.getElementById('mission-progress-fill');
    this.missionDockHint = document.getElementById('mission-dock-hint');
    this.telemetryPanel = document.getElementById('telemetry-panel');
    this.telemetryFps = document.getElementById('telemetry-fps');
    this.telemetryCamera = document.getElementById('telemetry-camera');
    this.telemetryCulled = document.getElementById('telemetry-culled');
    this.pauseOverlay = document.getElementById('pause-overlay');
    this.gameOverOverlay = document.getElementById('game-over-overlay');
    this.gameoverReason = document.getElementById('gameover-reason');
    this.gameoverStats = document.getElementById('gameover-stats');
    this.btnRetryLevel = document.getElementById('btn-retry-level');
    this.btnRestartCampaign = document.getElementById('btn-restart-campaign');
    this.levelCompleteOverlay = document.getElementById('level-complete-overlay');
    this.completeEyebrow = document.getElementById('complete-eyebrow');
    this.completeTitle = document.getElementById('complete-title');
    this.completeStars = document.getElementById('complete-stars');
    this.completeMedal = document.getElementById('complete-medal');
    this.completeUnlockBadge = document.getElementById('complete-unlock-badge');
    this.completeStats = document.getElementById('complete-stats');
    this.btnNextLevel = document.getElementById('btn-next-level');
    this.btnReplayLevel = document.getElementById('btn-replay-level');
    this.btnLevel = document.getElementById('btn-level');
    this.btnCruise = document.getElementById('btn-cruise');
    this.btnCraneMode = document.getElementById('btn-crane-mode');
    this.btnTouchAction = document.getElementById('btn-touch-action');
    this.btnSound = document.getElementById('btn-sound');
    this.btnTouchToggle = document.getElementById('btn-touch-toggle');
    this.btnPause = document.getElementById('btn-pause');
    this.btnRestart = document.getElementById('btn-restart');
    this.btnTelemetry = document.getElementById('btn-telemetry');
    this._toastTimer = null;
  }

  init() {
    this._handleResize();
    window.addEventListener('resize', () => this._handleResize());

    this.environment.initialize(this.renderer.width, this.renderer.height);

    this.cargo.onPickup = () => this.missions.notifyContainerPickedUp();
    this.cargo.onPlace = () => this.missions.notifyContainerPlaced();

    this.btnLevel.addEventListener('click', () => this._handleLevelSwitch());
    this.btnCruise.addEventListener('click', () => this._toggleCruise());
    this.btnCraneMode.addEventListener('click', () => this._toggleCraneMode());
    this.btnSound.addEventListener('click', () => this._toggleSound());
    this.btnTouchToggle.addEventListener('click', () => this._toggleTouchBar());
    this.btnPause.addEventListener('click', () => this._togglePause());
    this.btnRestart.addEventListener('click', () => this.restartCurrentLevel());
    document.getElementById('btn-resume').addEventListener('click', () => this._togglePause());
    document.getElementById('btn-restart-pause').addEventListener('click', () => this.restartCurrentLevel());
    this.btnTelemetry.addEventListener('click', () => this._toggleTelemetry());
    document.getElementById('btn-restock').addEventListener('click', () => this.cargo.restockBay());
    document.getElementById('btn-clear-deck').addEventListener('click', () => this.cargo.clearDeck());
    this.btnNextLevel.addEventListener('click', () => {
      const next = Math.min(3, this.missions.currentLevel + 1);
      this.startLevel(next, false);
    });
    this.btnReplayLevel.addEventListener('click', () => this.restartCurrentLevel());
    this.btnRetryLevel.addEventListener('click', () => this.restartCurrentLevel());
    this.btnRestartCampaign.addEventListener('click', () => this.startLevel(1, true));

    this._bindCargoPointerEvents();
    this.startLevel(1);

    this._lastTime = performance.now();
    this._rafId = requestAnimationFrame((ts) => this._loop(ts));
  }

  restartCurrentLevel() {
    this.startLevel(this.missions.currentLevel, this.missions.currentLevel === 1);
  }

  startLevel(levelId, resetScore = false) {
    const targetLevel = Math.min(this.missions.unlockedLevel, Math.max(1, levelId));
    const cfg = LEVEL_CONFIGS[targetLevel] || LEVEL_CONFIGS[1];

    this.state = GameState.PLAYING;
    this.autoCruise = false;
    this.btnCruise.textContent = 'AUTO-CRUISE: OFF';
    this.btnCruise.classList.remove('active');
    this.pauseOverlay.classList.add('hidden');
    this.levelCompleteOverlay.classList.add('hidden');
    this.gameOverOverlay.classList.add('hidden');
    this.timerVignette.classList.add('hidden');
    this.timerVignette.classList.remove('critical-5');
    this.btnPause.textContent = 'PAUSE';

    this.confetti.clear();
    this.particles.clear();
    this.ship.x = cfg.startX;
    this.ship.vx = 0;
    this.ship.hullHealth = 100;
    this.ship.damageCooldown = 0;
    this.ship.damageFlashTimer = 0;
    this.ship.recoilTilt = 0;
    this.ship.laneOffset = 0;
    this.ship.targetFacing = 1;
    this.ship.visualFacing = 1;
    this.environment.setWaveScale(cfg.waveScale);
    this.cargo.resetForLevel(targetLevel);
    this.crane.reset();
    this.obstacles.resetForLevel(targetLevel);
    this.navigation.resetForLevel(targetLevel);
    this.environment.setSunsetTheme(targetLevel >= 5);
    this.missions.startLevel(targetLevel, cfg.startX, resetScore);
    this.camera.snapTo(this.ship.x);

    this._updateLevelButton();
    this._updateHUD();
    this._showToast(`LEVEL ${targetLevel}: ${cfg.name} (${cfg.timeLimit}s)`);
  }

  _handleLevelSwitch() {
    if (this.missions.unlockedLevel < 2) {
      this.sound.playInvalid();
      this._showToast('COMPLETE LEVEL 1 TO UNLOCK LEVEL 2', true);
      return;
    }
    const next = (this.missions.currentLevel % this.missions.unlockedLevel) + 1;
    this.startLevel(next, next === 1);
  }

  _updateLevelButton() {
    const cur = this.missions.currentLevel;
    const unl = this.missions.unlockedLevel;
    if (unl >= 3) {
      this.btnLevel.textContent = `LVL ${cur} / 3`;
      this.btnLevel.classList.add('active');
    } else if (unl >= 2) {
      this.btnLevel.textContent = `LVL ${cur} / 2 · L3 🔒`;
      this.btnLevel.classList.add('active');
    } else {
      this.btnLevel.textContent = 'LVL 1 · L2 🔒';
      this.btnLevel.classList.remove('active');
    }
  }

  _handleLevelComplete(summary) {
    this.state = GameState.LEVEL_COMPLETE;
    this.sound.playVictoryFanfare();
    this.confetti.spawnBurst(this.renderer.width, this.renderer.height, 145);
    this._clearAllHighlights();
    this._updateLevelButton();

    this.completeEyebrow.textContent = `${summary.levelName} CLEARED`;
    this.completeTitle.textContent =
      summary.levelId === 1
        ? 'LEVEL 1 COMPLETE!'
        : summary.levelId === 2
          ? 'UNSTABLE WATERS CONQUERED!'
          : 'STORM FLEET MASTER!';

    const starEls = this.completeStars.querySelectorAll('.star');
    starEls.forEach((el, idx) => {
      el.classList.remove('earned');
      // Force reflow so star bounce replays cleanly on repeat runs
      void el.offsetWidth;
      if (idx < summary.stars) {
        el.classList.add('earned');
      }
    });

    if (this.completeMedal && summary.medal) {
      this.completeMedal.textContent = `${summary.medal.label} (+${summary.medalReward} PTS)`;
      this.completeMedal.classList.remove('silver', 'bronze');
      if (summary.medal.tier === 'SILVER') this.completeMedal.classList.add('silver');
      if (summary.medal.tier === 'BRONZE') this.completeMedal.classList.add('bronze');
    }

    if (summary.unlockText) {
      this.completeUnlockBadge.textContent = summary.unlockText;
      this.completeUnlockBadge.classList.remove('hidden');
    } else {
      this.completeUnlockBadge.classList.add('hidden');
    }

    const canAdvance = summary.levelId < 3 && summary.unlockedLevel >= summary.levelId + 1;
    this.btnNextLevel.classList.toggle('hidden', !canAdvance);
    if (canAdvance) {
      this.btnNextLevel.textContent = `START LEVEL ${summary.levelId + 1}`;
    }
    this.timerVignette.classList.add('hidden');

    this.completeStats.innerHTML = [
      ['MISSIONS CLEARED', summary.missionsCleared],
      ['CARGO & AVG STAB', `${summary.cargoCount} BOX · ${summary.avgStability}%`],
      ['HULL & COLLISIONS', `${summary.hullHealth}% · ${summary.collisionsCount} HIT`],
      ['TIME & SPEED BONUS', `${summary.timeRemaining.toFixed(1)}s · +${summary.speedBonus}`],
      ['REWARDS + BONUSES', `+${summary.cargoBonus + summary.stabilityBonus + summary.medalReward}`],
      ['TOTAL SCORE', `${summary.totalScore}`],
    ]
      .map(
        ([label, val]) => `
        <div class="complete-stat">
          <span class="complete-stat-label">${label}</span>
          <span class="complete-stat-val">${val}</span>
        </div>`
      )
      .join('');

    this.levelCompleteOverlay.classList.remove('hidden');
  }

  _handleLevelFailed(summary) {
    this.state = GameState.GAME_OVER;
    this.sound.playGameOver();
    this._clearAllHighlights();
    this.timerVignette.classList.add('hidden');

    this.gameoverReason.textContent = summary.reason;
    this.gameoverStats.innerHTML = [
      ['LEVEL', `${summary.levelId} · ${summary.levelName}`],
      ['MISSIONS', summary.missionProgress],
      ['CARGO ON DECK', `${summary.cargoCount} / ${summary.requiredCargo}`],
      ['SCORE', `${summary.totalScore}`],
    ]
      .map(
        ([label, val]) => `
        <div class="complete-stat">
          <span class="complete-stat-label">${label}</span>
          <span class="complete-stat-val">${val}</span>
        </div>`
      )
      .join('');

    this.gameOverOverlay.classList.remove('hidden');
  }

  _bindCargoPointerEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== GameState.PLAYING) return;
      this.cargo.handleCanvasPointerDown(e.clientX, e.clientY, this.camera, this.ship);
    });

    window.addEventListener('pointermove', (e) => {
      this.cargo.handlePointerMove(e.clientX, e.clientY);
    });

    window.addEventListener('pointerup', (e) => {
      this.cargo.handlePointerUp(e.clientX, e.clientY, this.camera, this.ship);
    });

    window.addEventListener('pointercancel', (e) => {
      this.cargo.handlePointerUp(e.clientX, e.clientY, this.camera, this.ship);
    });

    this.canvas.addEventListener('contextmenu', (e) => {
      if (this.cargo.dragState) {
        e.preventDefault();
        this.cargo.rotateDraggedContainer();
      }
    });
  }

  _toggleSound() {
    const muted = this.sound.toggleMute();
    this.btnSound.textContent = muted ? 'SOUND: OFF' : 'SOUND: ON';
    this.btnSound.classList.toggle('active', !muted);
  }

  _showToast(message, isError = false) {
    if (!this.cargoToast) return;
    this.cargoToast.textContent = message;
    this.cargoToast.classList.toggle('error', isError);
    this.cargoToast.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.cargoToast.classList.add('hidden');
    }, 1800);
  }

  _handleResize() {
    const { width, height } = this.renderer.resize();
    this.camera.setViewport(width, height);
    const showTouch = (this.input.isTouchCapable() || this.forceTouchBar) && !this.hudHidden;
    this.touchBar.classList.toggle('hidden', !showTouch);
  }

  _toggleTouchBar() {
    this.forceTouchBar = !this.forceTouchBar;
    this.btnTouchToggle.classList.toggle('active', this.forceTouchBar);
    const showTouch = (this.input.isTouchCapable() || this.forceTouchBar) && !this.hudHidden;
    this.touchBar.classList.toggle('hidden', !showTouch);
  }

  _toggleCraneMode() {
    this.crane.enabled = !this.crane.enabled;
    this.btnCraneMode.textContent = this.crane.enabled ? 'CRANE: ON' : 'CRANE: OFF';
    this.btnCraneMode.classList.toggle('active', this.crane.enabled);
    if (this.btnTouchAction) {
      this.btnTouchAction.textContent = this.crane.enabled ? 'HOOK' : 'BRAKE';
    }
    this._showToast(
      this.crane.enabled
        ? 'CRANE MODE ON: WASD/ARROWS MOVE · SPACE ATTACH/DROP'
        : 'SHIP HELM MODE RESTORED'
    );
  }

  _toggleCruise() {
    this.autoCruise = !this.autoCruise;
    this.btnCruise.textContent = this.autoCruise ? 'AUTO-CRUISE: ON' : 'AUTO-CRUISE: OFF';
    this.btnCruise.classList.toggle('active', this.autoCruise);
  }

  _togglePause() {
    if (this.state === GameState.LEVEL_COMPLETE || this.state === GameState.GAME_OVER) return;
    this.state = this.state === GameState.PLAYING ? GameState.PAUSED : GameState.PLAYING;
    this.pauseOverlay.classList.toggle('hidden', this.state !== GameState.PAUSED);
    this.btnPause.textContent = this.state === GameState.PAUSED ? 'RESUME' : 'PAUSE';
  }

  _toggleTelemetry() {
    this.showTelemetry = !this.showTelemetry;
    this.telemetryPanel.classList.toggle('hidden', !this.showTelemetry);
    this.btnTelemetry.classList.toggle('active', this.showTelemetry);
  }

  _toggleHUD() {
    this.hudHidden = !this.hudHidden;
    this.hudBar.classList.toggle('hidden', this.hudHidden);
    this.hudFooter.classList.toggle('hidden', this.hudHidden);
    if (this.cargoStagingBar) {
      this.cargoStagingBar.classList.toggle('hidden', this.hudHidden);
    }
    if (this.missionBanner) {
      this.missionBanner.classList.toggle('hidden', this.hudHidden);
    }
    const showTouch = (this.input.isTouchCapable() || this.forceTouchBar) && !this.hudHidden;
    this.touchBar.classList.toggle('hidden', !showTouch);
  }

  _loop(timestamp) {
    const rawDt = (timestamp - this._lastTime) / 1000;
    this._lastTime = timestamp;
    // Clamp delta time so tab switching never causes large simulation jumps
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    this._updateFPS(rawDt);
    this._processHotkeys();

    if (this.state === GameState.PLAYING) {
      this._update(dt);
    } else if (this.state === GameState.LEVEL_COMPLETE || this.state === GameState.GAME_OVER) {
      this.environment.update(dt, this.camera);
    this.ship.vx += this.environment.getWindForce() * dt * 0.45;
      this.obstacles.update(dt, this.environment.time);
      this.particles.update(dt);
      this.confetti.update(dt);
      this.ship.update(
        dt,
        { steerX: 0, steerY: 0, brake: true },
        this.environment,
        this.particles,
        this.cargo.getTotalWeight(),
        this.stability.totalListAngle
      );
      const inNarrow = this.navigation.isInNarrowChannel(this.ship.x);
    this.camera.update(this.ship.x, this.ship.vx, this.ship.visualFacing, dt, inNarrow);
      this._updateHUD();
    }

    this._render();
    this.input.endFrame();
    this._rafId = requestAnimationFrame((ts) => this._loop(ts));
  }

  _processHotkeys() {
    if (this.input.wasPressed('KeyP') || this.input.wasPressed('Escape')) {
      this._togglePause();
    }
    if (this.input.wasPressed('KeyR')) {
      this.restartCurrentLevel();
    }
    if (this.input.wasPressed('KeyC')) {
      this._toggleCruise();
    }
    if (this.input.wasPressed('KeyK')) {
      this._toggleCraneMode();
    }
    if (this.input.wasPressed('KeyQ')) {
      this.cargo.rotateDraggedContainer();
    }
    if (this.input.wasPressed('KeyH')) {
      this._toggleHUD();
    }
    if (this.input.wasPressed('KeyT')) {
      this._toggleTouchBar();
    }
    if (this.input.wasPressed('KeyM')) {
      this._toggleSound();
    }
    if (this.input.wasPressed('F3')) {
      this._toggleTelemetry();
    }
  }

  _update(dt) {
    const inputSet = this.input.getControls(this.crane.enabled);
    const shipControls = inputSet.ship;
    const hasManualShip = shipControls.steerX !== 0 || shipControls.steerY !== 0 || shipControls.brake;

    if (hasManualShip && this.autoCruise) {
      // Allow seamless manual takeover when pressing WASD, Arrows, Space, or Touch
      this.autoCruise = false;
      this.btnCruise.textContent = 'AUTO-CRUISE: OFF';
      this.btnCruise.classList.remove('active');
    }

    const activeControls = this.autoCruise
      ? { steerX: 0.62, steerY: 0, brake: false }
      : shipControls;

    this.environment.update(dt, this.camera);
    this.ship.vx += this.environment.getWindForce() * dt * 0.45;
    this.obstacles.update(dt, this.environment.time, this.ship);

    const waveSlope = this.environment.getWaveSlope(this.ship.x);
    const stabilityResult = this.stability.update(
      dt,
      this.environment.time,
      this.cargo.deckContainers,
      this.sound,
      waveSlope,
      this.environment.waveScale,
      this.ship.vx,
      this.ship.isTurning
    );
    if (stabilityResult.shouldDropCargo) {
      this.cargo.triggerUnstableSlide(stabilityResult.leanSign, this.ship);
    }

    this.ship.update(
      dt,
      activeControls,
      this.environment,
      this.particles,
      this.cargo.getTotalWeight(),
      this.stability.totalListAngle
    );
    this.crane.update(dt, inputSet.crane, this.renderer, this.camera, this.ship, this.environment);
    this.cargo.update(dt, this.camera, this.ship, this.environment, this.stability.stability);

    // Check ship collision with moving loading platforms, barrels, buoys & rocks
    const hit = this.obstacles.checkShipCollisions(this.ship, this.environment, this.particles);
    if (hit) {
      this.missions.notifyCollision();
      this.ship.hullHealth = Math.max(0, this.ship.hullHealth - hit.damage);
      this.missions.score = Math.max(0, this.missions.score - hit.scorePenalty);
      this.camera.addTrauma(0.62);
      this.sound.playCollisionImpact();
      this._showToast(`IMPACT: ${hit.label}! -${hit.damage}% HULL`, true);

      if (this.ship.hullHealth <= 0) {
        const cfg = this.missions.getLevelConfig();
        this._handleLevelFailed({
          levelId: cfg.id,
          levelName: cfg.name,
          reason: `Hull breached after colliding with ${hit.label.toLowerCase()}.`,
          cargoCount: this.cargo.deckContainers.length,
          requiredCargo: cfg.requiredCargo,
          stability: this.stability.stability,
          missionProgress: `${this.missions.getMissionDisplayNumber()} / ${this.missions.getTotalMissions()}`,
          totalScore: this.missions.score,
        });
        return;
      }
    }

    // Check narrow harbor dock walls & checkpoint gates
    const navResult = this.navigation.update(this.ship, this.environment, this.particles);
    if (navResult.wallHit) {
      this.missions.notifyCollision();
      this.ship.hullHealth = Math.max(0, this.ship.hullHealth - navResult.wallHit.damage);
      this.missions.score = Math.max(0, this.missions.score - navResult.wallHit.scorePenalty);
      this.camera.addTrauma(0.55);
      this.sound.playCollisionImpact();
      this._showToast(`DOCK WALL IMPACT! -${navResult.wallHit.damage}% HULL`, true);
    }
    if (navResult.clearedCheckpoint) {
      this.missions.score += 150;
      this.sound.playMissionComplete();
      this._showToast(`${navResult.clearedCheckpoint.label} CLEARED! +150 PTS`);
    }

    this._missionState = this.missions.update(dt, {
      ship: this.ship,
      controls: activeControls,
      autoCruise: this.autoCruise,
      cargoCount: this.cargo.deckContainers.length,
      stability: this.stability.stability,
      hullHealth: this.ship.hullHealth,
    });

    // Loop voyage gracefully in auto-cruise when reaching the far horizon
    if (this.autoCruise && this.ship.x > WORLD_CONFIG.width - 380) {
      this.ship.x = 320;
      this.camera.snapTo(this.ship.x);
      this.particles.clear();
    }

    this.particles.update(dt);
    this.confetti.update(dt);
    const inNarrow = this.navigation.isInNarrowChannel(this.ship.x);
    this.camera.update(this.ship.x, this.ship.vx, this.ship.visualFacing, dt, inNarrow);

    this._updateHUD();
  }

  _render() {
    const { renderer, camera, environment, ship, particles } = this;
    const levelCfg = this.missions.getLevelConfig();
    renderer.beginFrame();

    // Layers 1-4 (Sky, Clouds, Seagulls, Mountains, Fog, Distant Ships, Harbor Cranes & Containers)
    environment.renderBackLayers(renderer, camera);

    // Destination Target Delivery Port Terminal (or active waypoint pier in Level 2)
    const activePort = this.missions.getActivePortZone();
    environment.renderTargetPort(
      renderer,
      camera,
      activePort.zone,
      this.missions.dockTimer / 1.0,
      activePort.label
    );

    // Hero G0269 Cargo Ship, 2.5D depth-sorted obstacles/walls, crane rig, reflection & wakes
    environment.renderShipReflection(renderer, camera, ship);
    this.navigation.renderBackStructures(renderer, camera, environment, ship);
    this.obstacles.renderBackObstacles(renderer, camera, environment, ship);
    particles.renderBehindShip(renderer, camera);
    ship.render(renderer, camera, environment.time, this.cargo);
    this.crane.render(renderer, camera, ship, environment);
    this.cargo.renderFallingContainers(renderer, camera, ship.scale);
    this.obstacles.renderFrontObstacles(renderer, camera, environment, ship);
    this.navigation.renderFrontStructures(renderer, camera, environment, ship);
    particles.renderInFrontOfShip(renderer, camera);
    this.environment.renderWeatherOverlay(renderer);

    // Layer 5 (Foreground multi-frequency ocean waves, sunlight reflections, buoys & mist)
    environment.renderForegroundLayer(renderer, camera);

    // Canvas-space tutorial guidance overlays (drop target / port direction arrow)
    this._renderCanvasGuides(renderer);

    // Actively dragged container above the entire scene
    this.cargo.renderDraggedContainer(renderer, ship.scale);

    // Level completion confetti burst
    this.confetti.render(renderer);

    renderer.endFrame();

    if (this.showTelemetry) {
      this.telemetryFps.textContent = `${this.fps} FPS · ${this.frameMs.toFixed(1)} ms`;
      this.telemetryCamera.textContent = `CAM: ${Math.round(camera.x)} / ${WORLD_CONFIG.width}`;
      this.telemetryCulled.textContent = `DRAW OPS: ${renderer.drawCalls}`;
    }
  }

  _renderCanvasGuides(renderer) {
    if (this.state !== GameState.PLAYING) return;
    const { ctx, width } = renderer;
    const highlight = this._missionState.highlight;
    const pulse = 0.55 + 0.45 * Math.sin(this.environment.time * 5.2);

    if (highlight === 'deck') {
      const sx = this.camera.worldToScreenX(this.ship.x, 1.0);
      const sy = this.ship.y - 68 * this.ship.scale;
      ctx.save();
      ctx.globalAlpha = 0.55 + pulse * 0.45;
      ctx.fillStyle = '#34d399';
      ctx.font = '700 12px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('▼ DROP ON SHIP DECK ▼', sx, sy);
      ctx.restore();
    } else if (highlight === 'port' && this._missionState.portDistance > 260) {
      ctx.save();
      ctx.globalAlpha = 0.75 + pulse * 0.25;
      ctx.fillStyle = 'rgba(7, 22, 38, 0.85)';
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      const bx = width - 190;
      const by = renderer.getHorizonY() - 18;
      ctx.fillRect(bx, by, 168, 30);
      ctx.strokeRect(bx, by, 168, 30);
      ctx.fillStyle = '#a7f3d0';
      ctx.font = '700 11px "Cascadia Code", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`PORT ${this._missionState.portDistance}m ▶`, bx + 84, by + 19);
      ctx.restore();
    }
  }

  _clearAllHighlights() {
    this.controlsPill?.classList.remove('highlight-pulse');
    this.touchBar?.classList.remove('highlight-pulse');
    this.cargoStagingBar?.classList.remove('highlight-pulse');
    this.hudStabilityCard?.classList.remove('highlight-pulse');
    this.routeTrackCard?.classList.remove('highlight-pulse');
  }

  _updateMissionHUD() {
    const cfg = this.missions.getLevelConfig();
    const mission = this.missions.getCurrentMission();
    const total = this.missions.getTotalMissions();
    const currentNum = this.missions.getMissionDisplayNumber();

    if (this.hudScore) this.hudScore.textContent = String(this.missions.score);
    if (this.hudMission) this.hudMission.textContent = `${currentNum} / ${total}`;

    this.missionLevelTag.textContent = `LEVEL ${cfg.id} · ${cfg.name}`;
    this.missionTitle.textContent = mission.title;
    this.missionInstruction.textContent = mission.instruction;
    this.missionProgressFill.style.width = `${Math.round(this._missionState.progress * 100)}%`;

    if (this._missionState.dockHint) {
      this.missionDockHint.textContent = this._missionState.dockHint;
      this.missionDockHint.classList.remove('hidden');
    } else {
      this.missionDockHint.classList.add('hidden');
    }

    // Step dots (rebuild only when mission step or level changes)
    const dotKey = `${cfg.id}:${currentNum}:${total}:${this.missions.levelFinished}`;
    if (this._lastDotKey !== dotKey) {
      this._lastDotKey = dotKey;
      this.missionDots.innerHTML = '';
      for (let i = 0; i < total; i++) {
        const dot = document.createElement('span');
        dot.className = 'mission-dot';
        if (i < currentNum - 1 || this.missions.levelFinished) dot.classList.add('done');
        else if (i === currentNum - 1) dot.classList.add('active');
        this.missionDots.appendChild(dot);
      }
    }

    // Highlight active control target for the current mission
    this._clearAllHighlights();
    const hl = this._missionState.highlight;
    if (hl === 'controls') {
      this.controlsPill?.classList.add('highlight-pulse');
      this.touchBar?.classList.add('highlight-pulse');
    } else if (hl === 'staging') {
      this.cargoStagingBar?.classList.add('highlight-pulse');
    } else if (hl === 'stability') {
      this.hudStabilityCard?.classList.add('highlight-pulse');
    } else if (hl === 'port') {
      this.routeTrackCard?.classList.add('highlight-pulse');
    }
  }

  _updateHUD() {
    const knots = Math.abs(this.ship.vx * 0.14).toFixed(1);
    this.hudSpeed.textContent = `${knots} kts`;

    if (this.ship.isTurning) {
      this.hudHeading.textContent = 'TURNING';
    } else {
      this.hudHeading.textContent = this.ship.targetFacing >= 0 ? 'EASTBOUND' : 'WESTBOUND';
    }

    if (this.hudCargo) {
      this.hudCargo.textContent = `${this.cargo.deckContainers.length} BOX · ${this.cargo.getTotalWeight()} t`;
    }

    if (this.hudHealthText) {
      const hp = Math.max(0, Math.round(this.ship.hullHealth));
      this.hudHealthText.textContent = `${hp}%`;
      this.hudHealthBar.style.width = `${hp}%`;
      this.hudHealthBar.classList.toggle('warning', hp <= 60 && hp > 30);
      this.hudHealthBar.classList.toggle('critical', hp <= 30);
      this.hudHealthCard.classList.toggle('hit', this.ship.damageFlashTimer > 0);
    }

    if (this.hudStabilityText) {
      const pct = this.stability.stability;
      const isWarn = pct < 60 && pct >= 30;
      const isCrit = pct < 30;
      this.hudStabilityText.textContent = `${pct}% · ${this.stability.status}`;
      this.hudStabilityBar.style.width = `${pct}%`;
      this.hudStabilityBar.classList.toggle('warning', isWarn);
      this.hudStabilityBar.classList.toggle('critical', isCrit);
      this.hudStabilityCard.classList.toggle('warning', isWarn);
      this.hudStabilityCard.classList.toggle('critical', isCrit);

      const needlePct = 50 + this.stability.imbalance * 44;
      this.hudBalanceNeedle.style.left = `${needlePct.toFixed(1)}%`;
    }

    const pct = Math.max(0, Math.min(100, (this.ship.x / WORLD_CONFIG.width) * 100));
    this.hudRouteFill.style.width = `${pct.toFixed(1)}%`;
    this.hudDistance.textContent = `${Math.round(this.ship.x)} m / ${WORLD_CONFIG.width} m`;

    if (this.ship.x < 2200) {
      this.hudZone.textContent = 'INDUSTRIAL HARBOR';
    } else if (this.ship.x < 4600) {
      this.hudZone.textContent = 'COASTAL CHANNEL';
    } else {
      this.hudZone.textContent = 'OPEN OCEAN';
    }
    this._updateMissionHUD();
    this._updateTimerHUD();
  }

  _updateTimerHUD() {
    const rem = this.missions.timeRemaining;
    const limit = Math.max(1, this.missions.timeLimit);
    const pct = Math.max(0, Math.min(100, (rem / limit) * 100));

    if (this.hudTimerText) {
      if (rem < 10) {
        this.hudTimerText.textContent = `${rem.toFixed(1)} s`;
      } else {
        const whole = Math.ceil(rem);
        const mins = String(Math.floor(whole / 60)).padStart(2, '0');
        const secs = String(whole % 60).padStart(2, '0');
        this.hudTimerText.textContent = `${mins}:${secs}`;
      }
    }

    if (this.hudTimerBar) {
      this.hudTimerBar.style.width = `${pct.toFixed(1)}%`;
    }

    if (this.hudTimerCard) {
      this.hudTimerCard.classList.toggle('warn-30', rem <= 30 && rem > 15);
      this.hudTimerCard.classList.toggle('warn-15', rem <= 15 && rem > 5);
      this.hudTimerCard.classList.toggle('critical-5', rem <= 5);
    }

    if (this.timerVignette) {
      const showVignette = this.state === GameState.PLAYING && rem <= 15;
      this.timerVignette.classList.toggle('hidden', !showVignette);
      this.timerVignette.classList.toggle('critical-5', rem <= 5);
    }
  }

  _updateFPS(rawDt) {
    if (rawDt <= 0) return;
    this._fpsFrames += 1;
    this._fpsAccum += rawDt;
    if (this._fpsAccum >= 0.35) {
      this.fps = Math.round(this._fpsFrames / this._fpsAccum);
      this.frameMs = (this._fpsAccum / this._fpsFrames) * 1000;
      this._fpsFrames = 0;
      this._fpsAccum = 0;
    }
  }
}


// === script.js ===


window.addEventListener('DOMContentLoaded', () => {
  const engine = new GameEngine();
  engine.init();
  window.__G0269__ = engine;

  const introOverlay = document.getElementById('intro-overlay');
  const mainMenu = document.getElementById('main-menu-overlay');
  const levelSelect = document.getElementById('level-select-overlay');
  const settingsOverlay = document.getElementById('settings-overlay');
  const levelGrid = document.getElementById('level-select-grid');

  // Keep HUD hidden behind intro & main menu while ocean/ship animate live at 60 FPS
  const setHUDVisible = (visible) => {
    engine.hudHidden = !visible;
    engine.hudBar.classList.toggle('hidden', !visible);
    engine.hudFooter.classList.toggle('hidden', !visible);
    engine.cargoStagingBar?.classList.toggle('hidden', !visible);
    engine.missionBanner?.classList.toggle('hidden', !visible);
    const showTouch = (engine.input.isTouchCapable() || engine.forceTouchBar) && visible;
    engine.touchBar.classList.toggle('hidden', !showTouch);
  };

  setHUDVisible(false);
  engine.state = GameState.PAUSED;

  const showMainMenu = () => {
    introOverlay?.classList.add('fade-out');
    setTimeout(() => introOverlay?.classList.add('hidden'), 750);
    mainMenu?.classList.remove('hidden');
  };

  // Auto-transition from animated intro to Main Menu (or skip on click/key)
  const introTimer = setTimeout(showMainMenu, 2100);
  introOverlay?.addEventListener('pointerdown', () => {
    clearTimeout(introTimer);
    showMainMenu();
  });

  const launchLevel = (levelId) => {
    mainMenu?.classList.add('hidden');
    levelSelect?.classList.add('hidden');
    settingsOverlay?.classList.add('hidden');
    setHUDVisible(true);
    engine.startLevel(levelId, levelId === 1);
  };

  document.getElementById('menu-btn-play')?.addEventListener('click', () => {
    launchLevel(engine.missions.currentLevel || 1);
  });

  document.getElementById('menu-btn-levels')?.addEventListener('click', () => {
    mainMenu?.classList.add('hidden');
    renderLevelCards();
    levelSelect?.classList.remove('hidden');
  });

  document.getElementById('btn-levels-back')?.addEventListener('click', () => {
    levelSelect?.classList.add('hidden');
    mainMenu?.classList.remove('hidden');
  });

  document.getElementById('menu-btn-settings')?.addEventListener('click', () => {
    mainMenu?.classList.add('hidden');
    settingsOverlay?.classList.remove('hidden');
  });

  document.getElementById('btn-settings-back')?.addEventListener('click', () => {
    const soundOn = document.getElementById('set-sound').checked;
    const touchOn = document.getElementById('set-touch').checked;
    const fpsOn = document.getElementById('set-fps').checked;

    engine.sound.setMuted(!soundOn);
    engine.btnSound.textContent = soundOn ? 'SOUND: ON' : 'SOUND: OFF';
    engine.btnSound.classList.toggle('active', soundOn);

    engine.forceTouchBar = touchOn;
    engine.btnTouchToggle.classList.toggle('active', touchOn);

    engine.showTelemetry = fpsOn;
    engine.telemetryPanel.classList.toggle('hidden', !fpsOn);
    engine.btnTelemetry.classList.toggle('active', fpsOn);

    settingsOverlay?.classList.add('hidden');
    mainMenu?.classList.remove('hidden');
  });

  function renderLevelCards() {
    if (!levelGrid) return;
    levelGrid.innerHTML = '';
    Object.keys(LEVEL_CONFIGS).map(Number).sort((a, b) => a - b).forEach((id) => {
      const cfg = LEVEL_CONFIGS[id];
      const unlocked = engine.missions.unlockedLevel >= id;
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'level-tile';
      tile.disabled = !unlocked;
      tile.innerHTML = `
        <div class="level-tile-num">LEVEL ${id} ${unlocked ? '· UNLOCKED' : '· 🔒 LOCKED'}</div>
        <div class="level-tile-name">${cfg.name}</div>
        <div class="level-tile-meta">${cfg.subtitle}</div>
      `;
      tile.addEventListener('click', () => launchLevel(id));
      levelGrid.appendChild(tile);
    });
  }
});


})();
