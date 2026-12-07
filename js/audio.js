/**
 * Web Audio procedural sound engine with optional sound-bank config loading.
 */
export class AudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.oceanNodes = null;
    this.oceanLevel = 0;
    this.muted = false;
    this.config = {
      masterVolume: 0.6,
      sfx: {
        horn: { type: 'sawtooth', freq: 132, duration: 0.65 },
        pickup: { type: 'triangle', freq: 520, duration: 0.28 },
        impact: { type: 'square', freq: 78, duration: 0.22 },
        dock: { type: 'sine', freq: 440, duration: 0.7 },
      },
    };
  }

  async loadConfig(url = 'assets/sounds/sound-bank.json') {
    try {
      const response = await fetch(url);
      if (response.ok) {
        const data = await response.json();
        this.config = { ...this.config, ...data };
      }
    } catch {
      // Fallback to built-in sound presets if offline or blocked
    }
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : (this.config.masterVolume ?? 0.6);
      this.masterGain.connect(this.ctx.destination);
      this._initEngineHum();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return Boolean(this.ctx);
  }

  /**
   * Starts procedural ocean wave surf ambience using filtered noise + slow swell LFO.
   */
  startOceanAmbience(level = 0.35) {
    this.unlock();
    if (!this.ctx) return;

    if (!this.oceanNodes) {
      const sampleRate = this.ctx.sampleRate;
      const bufferLength = sampleRate * 3;
      const noiseBuffer = this.ctx.createBuffer(1, bufferLength, sampleRate);
      const data = noiseBuffer.getChannelData(0);

      // Brown/pink-weighted noise for warm ocean surf texture
      let lastOut = 0;
      for (let i = 0; i < bufferLength; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.03 * white) / 1.03;
        data[i] = lastOut * 3.2;
      }

      const noiseSource = this.ctx.createBufferSource();
      noiseSource.buffer = noiseBuffer;
      noiseSource.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      filter.Q.value = 0.7;

      const swellGain = this.ctx.createGain();
      swellGain.gain.value = 0.08;

      const ambienceMaster = this.ctx.createGain();
      ambienceMaster.gain.value = 0.001;

      // Slow wave cadence (~7s per ocean swell)
      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.14;

      const lfoFilterDepth = this.ctx.createGain();
      lfoFilterDepth.gain.value = 210;

      const lfoGainDepth = this.ctx.createGain();
      lfoGainDepth.gain.value = 0.045;

      lfo.connect(lfoFilterDepth);
      lfoFilterDepth.connect(filter.frequency);
      lfo.connect(lfoGainDepth);
      lfoGainDepth.connect(swellGain.gain);

      noiseSource.connect(filter);
      filter.connect(swellGain);
      swellGain.connect(ambienceMaster);
      ambienceMaster.connect(this.masterGain);

      noiseSource.start();
      lfo.start();

      this.oceanNodes = { noiseSource, lfo, ambienceMaster };
    }

    this.setOceanAmbienceLevel(level);
  }

  setOceanAmbienceLevel(level) {
    this.oceanLevel = level;
    if (!this.ctx || !this.oceanNodes) return;
    this.oceanNodes.ambienceMaster.gain.setTargetAtTime(
      Math.max(0.0001, level),
      this.ctx.currentTime,
      0.4
    );
  }

  playDawnChord() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const freqs = [196.0, 293.66, 392.0, 493.88];
    freqs.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.05);

      gain.gain.setValueAtTime(0.0001, now + i * 0.05);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.55 + i * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.05);
      osc.stop(now + 2.45);
    });
  }

  _initEngineHum() {
    if (!this.ctx || this.engineOsc) return;
    this.engineOsc = this.ctx.createOscillator();
    this.engineGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 42;
    filter.type = 'lowpass';
    filter.frequency.value = 135;
    this.engineGain.gain.value = 0;

    this.engineOsc.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);
    this.engineOsc.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : (this.config.masterVolume ?? 0.6),
        this.ctx.currentTime,
        0.04
      );
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  updateEngineHum(throttleAbs, active) {
    if (!this.ctx || !this.engineGain || !this.engineOsc) return;
    const now = this.ctx.currentTime;
    const targetGain = active ? 0.025 + throttleAbs * 0.055 : 0;
    const targetFreq = 38 + throttleAbs * 34;
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.08);
    this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.08);
  }

  playHorn() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const preset = this.config.sfx.horn;
    const now = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = preset.type || 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(preset.freq || 132, now);
    osc2.frequency.setValueAtTime((preset.freq || 132) * 1.25, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(480, now);

    const dur = preset.duration || 0.65;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.06);
    gain.gain.setValueAtTime(0.14, now + dur * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + dur);
    osc2.stop(now + dur);
  }

  playPickup() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + idx * 0.065;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.14, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.2);
    });
  }

  playImpact(intensity = 0.5) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.22);

    const vol = Math.min(0.24, 0.06 + intensity * 0.16);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playDockSuccess() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const chord = [440, 554.37, 659.25, 880];
    chord.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + i * 0.08;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.14, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.58);
    });
  }
}
