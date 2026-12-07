/**
 * Renders and orchestrates the cinematic sunrise ocean loading sequence for CARGO SHIP.
 */
export class CinematicLoader {
  constructor(audioManager) {
    this.audio = audioManager;

    this.overlay = document.getElementById('overlay-loading');
    this.canvas = document.getElementById('loading-canvas');
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;

    this.titleBlock = document.getElementById('loading-title-block');
    this.progressBar = document.getElementById('loading-progress-fill');
    this.progressPercent = document.getElementById('loading-percent');
    this.statusLabel = document.getElementById('loading-status');
    this.audioHint = document.getElementById('loading-audio-hint');
    this.skipBtn = document.getElementById('btn-skip-loading');

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = 1;

    this.duration = 5.6; // seconds for the full cinematic dawn sequence
    this.elapsed = 0;
    this.assetsReady = false;
    this.progress = 0;
    this.finished = false;
    this.rafId = null;
    this.lastTime = 0;
    this.titleChordPlayed = false;
    this.ambienceActive = false;

    this.stars = this._createStars(75);
    this.seagulls = this._createSeagulls(9);
    this._onComplete = null;
    this._onResizeBound = () => this._resize();
    this._onGestureBound = () => this._activateAmbience();
    this._onKeySkipBound = (e) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
        if (this.elapsed > 0.8) this.skip();
      }
    };
  }

  _createStars(count) {
    return Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random() * 0.48,
      size: 0.7 + Math.random() * 1.4,
      twinklePhase: Math.random() * Math.PI * 2,
      twinkleSpeed: 1.4 + Math.random() * 2.2,
    }));
  }

  _createSeagulls(count) {
    return Array.from({ length: count }, (_, i) => ({
      x: -0.08 - (i * 0.11) - Math.random() * 0.12,
      y: 0.18 + (i % 4) * 0.065 + Math.random() * 0.05,
      speed: 0.055 + Math.random() * 0.035,
      scale: 0.55 + (i % 3) * 0.28,
      flapPhase: Math.random() * Math.PI * 2,
      flapSpeed: 5.4 + Math.random() * 2.2,
      bobAmp: 0.008 + Math.random() * 0.008,
    }));
  }

  _resize() {
    if (!this.canvas) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
  }

  _activateAmbience() {
    if (this.ambienceActive || this.finished) return;
    this.ambienceActive = true;
    this.audio.startOceanAmbience(0.45);
    if (this.audioHint) {
      this.audioHint.textContent = '🔊 OCEAN AMBIENCE ACTIVE';
      this.audioHint.classList.add('active');
    }
  }

  markAssetsReady() {
    this.assetsReady = true;
  }

  start(onComplete) {
    this._onComplete = onComplete;
    this._resize();

    window.addEventListener('resize', this._onResizeBound);
    window.addEventListener('pointerdown', this._onGestureBound);
    window.addEventListener('keydown', this._onGestureBound);
    window.addEventListener('keydown', this._onKeySkipBound);

    if (this.skipBtn) {
      this.skipBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this._activateAmbience();
        this.skip();
      });
    }

    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame((ts) => this._tick(ts));
  }

  skip() {
    if (this.finished) return;
    this.progress = 1;
    this.elapsed = this.duration;
    this._updateDOM(1);
    this._finish();
  }

  _tick(timestamp) {
    if (this.finished) return;
    const dt = Math.min(Math.max((timestamp - this.lastTime) / 1000, 0), 0.05);
    this.lastTime = timestamp;
    this.elapsed += dt;

    // Smooth timeline progress; hold at 96% if assets are still loading
    const rawTimeline = Math.min(1, this.elapsed / this.duration);
    const easedTimeline = this._easeInOutCubic(rawTimeline);
    const cap = this.assetsReady ? 1 : 0.96;
    const targetProgress = Math.min(cap, easedTimeline);
    this.progress += (targetProgress - this.progress) * Math.min(1, dt * 8);
    if (this.assetsReady && rawTimeline >= 1) {
      this.progress = Math.min(1, this.progress + dt * 0.8);
    }

    // Trigger subtle title reveal & optional dawn chord
    if (this.elapsed >= 1.15 && this.titleBlock && !this.titleBlock.classList.contains('revealed')) {
      this.titleBlock.classList.add('revealed');
      if (this.ambienceActive && !this.titleChordPlayed) {
        this.titleChordPlayed = true;
        this.audio.playDawnChord();
      }
    }

    if (this.elapsed >= 1.2 && this.skipBtn) {
      this.skipBtn.classList.add('visible');
    }

    this._updateSeagulls(dt);
    this._renderScene(this.progress, this.elapsed);
    this._updateDOM(this.progress);

    if (this.progress >= 0.998 && this.assetsReady && this.elapsed >= this.duration + 0.35) {
      this._updateDOM(1);
      this._finish();
      return;
    }

    this.rafId = requestAnimationFrame((ts) => this._tick(ts));
  }

  _updateSeagulls(dt) {
    for (const gull of this.seagulls) {
      gull.x += gull.speed * dt;
      if (gull.x > 1.12) {
        gull.x = -0.1;
        gull.y = 0.15 + Math.random() * 0.28;
      }
    }
  }

  _updateDOM(p) {
    const pct = Math.min(100, Math.round(p * 100));
    if (this.progressBar) {
      this.progressBar.style.width = `${pct}%`;
    }
    if (this.progressPercent) {
      this.progressPercent.textContent = `${pct}%`;
    }
    if (this.statusLabel) {
      if (pct < 24) {
        this.statusLabel.textContent = 'AWAKENING NIGHT WATERS...';
      } else if (pct < 52) {
        this.statusLabel.textContent = 'REVEALING DAWN HORIZON...';
      } else if (pct < 82) {
        this.statusLabel.textContent = 'MV G0269 APPROACHING PORT...';
      } else if (pct < 100) {
        this.statusLabel.textContent = 'CALIBRATING BRIDGE SYSTEMS...';
      } else {
        this.statusLabel.textContent = 'VOYAGE READY';
      }
    }
  }

  _finish() {
    if (this.finished) return;
    this.finished = true;
    cancelAnimationFrame(this.rafId);

    window.removeEventListener('resize', this._onResizeBound);
    window.removeEventListener('pointerdown', this._onGestureBound);
    window.removeEventListener('keydown', this._onGestureBound);
    window.removeEventListener('keydown', this._onKeySkipBound);

    if (this.ambienceActive) {
      this.audio.setOceanAmbienceLevel(0.18);
    }

    if (this.overlay) {
      this.overlay.classList.add('fade-out');
      setTimeout(() => {
        this.overlay.classList.add('hidden');
        if (this._onComplete) this._onComplete();
      }, 850);
    } else if (this._onComplete) {
      this._onComplete();
    }
  }

  _renderScene(progress, time) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const horizonY = h * 0.56;

    // Reveal curves
    const dawn = this._smoothstep(0.1, 0.72, progress);
    const waveReveal = this._smoothstep(0.06, 0.52, progress);
    const shipApproach = this._smoothstep(0.24, 0.96, progress);
    const gullReveal = this._smoothstep(0.32, 0.7, progress);

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Sky gradient transitioning from dark abyss to glowing sunrise
    this._drawSky(ctx, w, h, horizonY, dawn, time);

    // 2. Rising sun & volumetric dawn glow
    this._drawSunrise(ctx, w, h, horizonY, dawn, time);

    // 3. Flying seagulls across the sunrise sky
    if (gullReveal > 0.01) {
      this._drawSeagulls(ctx, w, h, gullReveal, dawn, time);
    }

    // 4. Ocean base & glowing water reflections
    this._drawOceanBase(ctx, w, h, horizonY, dawn);
    this._drawSunReflections(ctx, w, h, horizonY, dawn, waveReveal, time);

    // 5. Approaching cargo ship (rendered between distant & foreground waves)
    if (shipApproach > 0.01) {
      this._drawApproachingShip(ctx, w, h, horizonY, shipApproach, dawn, time);
    }

    // 6. Layered moving ocean waves gradually revealed
    this._drawWaves(ctx, w, h, horizonY, waveReveal, dawn, time);

    // 7. Subtle dark atmospheric vignette & opening fade-in from black
    const openingFade = 1 - this._smoothstep(0.0, 0.14, progress);
    if (openingFade > 0.01) {
      ctx.fillStyle = `rgba(1, 4, 10, ${openingFade})`;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
  }

  _drawSky(ctx, w, h, horizonY, dawn, time) {
    const topColor = this._lerpColor('#02050c', '#0b1e3b', dawn);
    const midColor = this._lerpColor('#040b17', '#35274d', dawn);
    const horColor = this._lerpColor('#071324', '#ea7328', dawn);

    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    skyGrad.addColorStop(0, topColor);
    skyGrad.addColorStop(0.58, midColor);
    skyGrad.addColorStop(1, horColor);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, horizonY + 2);

    // Stars visible in the initial dark phase, fading out with sunrise
    const starVis = Math.max(0, 1 - dawn * 1.45);
    if (starVis > 0.02) {
      for (const s of this.stars) {
        const twinkle = 0.45 + 0.55 * Math.sin(time * s.twinkleSpeed + s.twinklePhase);
        ctx.fillStyle = `rgba(226, 232, 240, ${starVis * twinkle * 0.75})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  _drawSunrise(ctx, w, h, horizonY, dawn, time) {
    if (dawn <= 0.01) return;
    const sunX = w * 0.52;
    const sunY = horizonY + 46 - dawn * 92;
    const sunRadius = Math.min(w, h) * 0.068;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, horizonY + 1);
    ctx.clip();

    // Wide atmospheric bloom
    const bloom = ctx.createRadialGradient(sunX, sunY, sunRadius * 0.2, sunX, sunY, sunRadius * 6.5);
    bloom.addColorStop(0, `rgba(254, 240, 138, ${0.72 * dawn})`);
    bloom.addColorStop(0.28, `rgba(251, 146, 60, ${0.42 * dawn})`);
    bloom.addColorStop(0.65, `rgba(225, 29, 72, ${0.14 * dawn})`);
    bloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, w, horizonY);

    // Subtle volumetric sunbeams
    ctx.save();
    ctx.translate(sunX, sunY);
    ctx.globalAlpha = 0.08 * dawn;
    ctx.fillStyle = '#fde68a';
    for (let i = 0; i < 6; i++) {
      const rayAngle = -Math.PI * 0.85 + i * 0.34 + Math.sin(time * 0.3 + i) * 0.04;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(rayAngle - 0.06) * w, Math.sin(rayAngle - 0.06) * w);
      ctx.lineTo(Math.cos(rayAngle + 0.06) * w, Math.sin(rayAngle + 0.06) * w);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Glowing solar disc
    const discGrad = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, sunRadius);
    discGrad.addColorStop(0, `rgba(255, 251, 235, ${0.95 * dawn})`);
    discGrad.addColorStop(0.6, `rgba(253, 224, 71, ${0.88 * dawn})`);
    discGrad.addColorStop(1, `rgba(249, 115, 22, ${0.0})`);
    ctx.fillStyle = discGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunRadius * 1.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawSeagulls(ctx, w, h, reveal, dawn, time) {
    ctx.save();
    const gullColor = this._lerpColor('#1e293b', '#2d1c24', dawn);
    ctx.strokeStyle = gullColor;
    ctx.lineCap = 'round';
    ctx.globalAlpha = reveal * 0.88;

    for (const gull of this.seagulls) {
      const gx = gull.x * w;
      const gy = (gull.y + Math.sin(time * 1.5 + gull.flapPhase) * gull.bobAmp) * h;
      const span = 18 * gull.scale;
      const flap = Math.sin(time * gull.flapSpeed + gull.flapPhase) * 7 * gull.scale;

      ctx.lineWidth = Math.max(1.3, 2.2 * gull.scale);
      ctx.beginPath();
      // Left wing
      ctx.moveTo(gx - span, gy - flap);
      ctx.quadraticCurveTo(gx - span * 0.45, gy - Math.abs(flap) * 0.55 - 3, gx, gy);
      // Right wing
      ctx.quadraticCurveTo(gx + span * 0.45, gy - Math.abs(flap) * 0.55 - 3, gx + span, gy - flap);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawOceanBase(ctx, w, h, horizonY, dawn) {
    const seaTop = this._lerpColor('#040b16', '#1e3a5f', dawn);
    const seaMid = this._lerpColor('#020710', '#0a223d', dawn);
    const seaBot = this._lerpColor('#010409', '#04101f', dawn);

    const seaGrad = ctx.createLinearGradient(0, horizonY, 0, h);
    seaGrad.addColorStop(0, seaTop);
    seaGrad.addColorStop(0.45, seaMid);
    seaGrad.addColorStop(1, seaBot);
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // Horizon mist line
    ctx.fillStyle = `rgba(253, 186, 116, ${0.22 * dawn})`;
    ctx.fillRect(0, horizonY - 1, w, 3);
  }

  _drawSunReflections(ctx, w, h, horizonY, dawn, waveReveal, time) {
    if (dawn <= 0.04) return;
    const sunX = w * 0.52;
    const seaHeight = h - horizonY;

    ctx.save();
    // Soft vertical golden sheen column
    const columnGrad = ctx.createLinearGradient(0, horizonY, 0, h);
    columnGrad.addColorStop(0, `rgba(253, 224, 71, ${0.24 * dawn})`);
    columnGrad.addColorStop(0.5, `rgba(251, 146, 60, ${0.1 * dawn})`);
    columnGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = columnGrad;
    ctx.fillRect(sunX - w * 0.14, horizonY, w * 0.28, seaHeight);

    // Shimmering individual water reflection streaks
    const rows = 28;
    for (let i = 0; i < rows; i++) {
      const depth = i / rows;
      const y = horizonY + 4 + Math.pow(depth, 1.35) * (seaHeight * 0.88);
      const spread = 18 + depth * 125;
      const sway = Math.sin(time * 2.4 + i * 0.9) * (6 + depth * 16);
      const streakW = (18 + depth * 64) * (0.65 + 0.35 * Math.sin(time * 3.1 + i * 1.7));
      const alpha = (1 - depth * 0.72) * dawn * (0.35 + 0.65 * waveReveal) * 0.6;

      ctx.fillStyle = `rgba(254, 240, 138, ${alpha})`;
      const rx = sunX + sway - streakW * 0.5 + Math.sin(i * 2.1) * spread * 0.18;
      const rh = 2 + depth * 2.5;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(rx, y, streakW, rh, 2);
      } else {
        ctx.rect(rx, y, streakW, rh);
      }
      ctx.fill();
    }
    ctx.restore();
  }

  _drawApproachingShip(ctx, w, h, horizonY, approach, dawn, time) {
    // Ship approaches from horizon (left of sun) toward foreground-center
    const scale = 0.08 + Math.pow(approach, 1.65) * 0.95;
    const shipX = w * (0.48 - 0.14 * Math.pow(approach, 1.2));
    const shipY = horizonY + 8 + Math.pow(approach, 1.8) * (h * 0.18);
    const pitch = Math.sin(time * 1.45) * 0.018 * scale;
    const heave = Math.sin(time * 1.9 + 0.7) * 3.2 * scale;

    ctx.save();
    ctx.translate(shipX, shipY + heave);
    ctx.rotate(pitch);
    ctx.scale(scale, scale);

    // Bow wake V-foam trailing outward on the water
    const wakeAlpha = 0.28 + dawn * 0.28;
    ctx.strokeStyle = `rgba(224, 242, 254, ${wakeAlpha})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-4, 14);
    ctx.lineTo(-140, 36);
    ctx.moveTo(22, 14);
    ctx.lineTo(155, 34);
    ctx.stroke();

    // Ship silhouette + sunrise rim-lighting
    const hullDark = this._lerpColor('#070d16', '#162538', dawn);
    const hullTrim = this._lerpColor('#1e293b', '#991b1b', dawn);

    // Main cargo ship hull (three-quarter bow-on perspective)
    ctx.fillStyle = hullDark;
    ctx.beginPath();
    ctx.moveTo(-98, -8);
    ctx.lineTo(74, -12);
    ctx.lineTo(106, -4);
    ctx.lineTo(94, 16);
    ctx.lineTo(-88, 16);
    ctx.closePath();
    ctx.fill();

    // Lower anti-fouling red waterline stripe
    ctx.fillStyle = hullTrim;
    ctx.fillRect(-88, 10, 182, 6);

    // Warm sunrise rim highlight along bow & gunwale
    ctx.strokeStyle = `rgba(253, 186, 116, ${0.3 + dawn * 0.55})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-96, -8);
    ctx.lineTo(74, -12);
    ctx.lineTo(105, -4);
    ctx.stroke();

    // Stacked container bays on deck
    const containerColors = ['#c2410c', '#0369a1', '#b45309', '#15803d', '#9a3412'];
    for (let col = 0; col < 5; col++) {
      const cx = -42 + col * 24;
      const tiers = col % 2 === 0 ? 2 : 3;
      for (let tier = 0; tier < tiers; tier++) {
        ctx.fillStyle = this._lerpColor('#0f172a', containerColors[(col + tier) % containerColors.length], dawn * 0.85);
        ctx.fillRect(cx, -20 - tier * 9, 21, 8);
        ctx.strokeStyle = `rgba(254, 215, 170, ${0.15 + dawn * 0.25})`;
        ctx.lineWidth = 0.8;
        ctx.strokeRect(cx, -20 - tier * 9, 21, 8);
      }
    }

    // Aft bridge superstructure
    ctx.fillStyle = this._lerpColor('#111827', '#cbd5e1', dawn * 0.72);
    ctx.fillRect(-82, -52, 34, 41);
    ctx.fillRect(-88, -46, 44, 10);

    // Funnel
    ctx.fillStyle = this._lerpColor('#1f2937', '#d97706', dawn * 0.8);
    ctx.fillRect(-76, -64, 12, 13);

    // Glowing bridge windows & mast navigation beacon
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-85, -43, 36, 3.5);

    const mastBlink = 0.5 + 0.5 * Math.sin(time * 5.2);
    ctx.fillStyle = `rgba(248, 250, 252, ${0.5 + mastBlink * 0.5})`;
    ctx.beginPath();
    ctx.arc(82, -24, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(203, 213, 225, 0.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(82, -10);
    ctx.lineTo(82, -24);
    ctx.moveTo(-64, -52);
    ctx.lineTo(-64, -76);
    ctx.stroke();

    ctx.restore();
  }

  _drawWaves(ctx, w, h, horizonY, reveal, dawn, time) {
    const seaHeight = h - horizonY;
    const layers = 5;

    for (let layer = 0; layer < layers; layer++) {
      const t = layer / (layers - 1);
      const baseY = horizonY + 18 + Math.pow(t, 1.25) * (seaHeight * 0.82);
      const amp = (4 + t * 14) * (0.35 + 0.65 * reveal);
      const freq = 0.011 - t * 0.0055;
      const speed = (0.7 + t * 1.15) * (layer % 2 === 0 ? 1 : -0.8);

      const waveColor = this._lerpColor(
        '#030a14',
        layer < 2 ? '#0c2d4d' : '#061a30',
        dawn * (0.4 + 0.6 * reveal)
      );

      ctx.save();
      ctx.globalAlpha = 0.35 + reveal * 0.65;
      ctx.fillStyle = waveColor;
      ctx.beginPath();
      ctx.moveTo(0, h);

      const step = 18;
      for (let x = 0; x <= w + step; x += step) {
        const y =
          baseY +
          Math.sin(x * freq + time * speed) * amp +
          Math.cos(x * freq * 1.9 - time * speed * 0.65) * (amp * 0.4);
        ctx.lineTo(x, y);
      }

      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Subtle sunlit wave crest highlight
      const crestAlpha = (0.08 + dawn * 0.24) * reveal;
      ctx.strokeStyle = `rgba(186, 230, 253, ${crestAlpha})`;
      ctx.lineWidth = 1.1 + t * 1.2;
      ctx.beginPath();
      for (let x = 0; x <= w + step; x += step) {
        const y =
          baseY +
          Math.sin(x * freq + time * speed) * amp +
          Math.cos(x * freq * 1.9 - time * speed * 0.65) * (amp * 0.4);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  _smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  _easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  _lerpColor(hexA, hexB, t) {
    const a = parseInt(hexA.slice(1), 16);
    const b = parseInt(hexB.slice(1), 16);
    const ar = (a >> 16) & 255;
    const ag = (a >> 8) & 255;
    const ab = a & 255;
    const br = (b >> 16) & 255;
    const bg = (b >> 8) & 255;
    const bb = b & 255;
    const r = Math.round(ar + (br - ar) * t);
    const g = Math.round(ag + (bg - ag) * t);
    const bl = Math.round(ab + (bb - ab) * t);
    return `rgb(${r}, ${g}, ${bl})`;
  }
}
