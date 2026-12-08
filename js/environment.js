import { PALETTE, PARALLAX_SPEEDS, WORLD_CONFIG } from './config.js';
import { SpriteAtlas } from './sprites.js';

/**
 * 5-Layer Parallax Ocean & Industrial Harbor Environment.
 * Every environmental element is continuously animated using delta-time.
 */
export class EnvironmentSystem {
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
