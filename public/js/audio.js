// Realistic Ballistic & Mechanical Foley Web Audio Engine (Counter-Strike 1.6 Tactical Acoustics)
// Uses sample-accurate physical-modeling PCM impulse buffers and shaped multi-band stochastic transients.
// Zero arcade / slot-machine tonal oscillator sweeps or musical UI beeps.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.enabled = true;
    this.volume = 0.78;
    this.whiteBuffer = null;
    this.brownBuffer = null;
    this.shotBuffers = new Map();
    this.foleyBuffers = {};
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.volume;
    this.masterGain.connect(this.ctx.destination);

    this._buildBaseNoiseBuffers();
    this._buildFoleyBuffers();
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    }
  }

  attenuate(listenerPos, sourcePos, maxDist = 80) {
    if (!listenerPos || !sourcePos) return 1;
    const dx = listenerPos.x - sourcePos.x;
    const dy = listenerPos.y - sourcePos.y;
    const dz = listenerPos.z - sourcePos.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist >= maxDist) return 0;
    const norm = 1 - dist / maxDist;
    return Math.max(0.025, norm * norm);
  }

  _buildBaseNoiseBuffers() {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * 1.6);
    this.whiteBuffer = this.ctx.createBuffer(1, len, sr);
    this.brownBuffer = this.ctx.createBuffer(1, len, sr);
    const wData = this.whiteBuffer.getChannelData(0);
    const bData = this.brownBuffer.getChannelData(0);

    let lastBrown = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      wData[i] = w;
      lastBrown = (lastBrown + 0.045 * w) / 1.045;
      bData[i] = Math.max(-1, Math.min(1, lastBrown * 3.2));
    }
  }

  // Build crisp non-tonal metallic & polymer mechanical foley buffers (clicks, slides, latches, impacts)
  _makeMetallicTransient(durationSec, density, dampRate, hpAlpha = 0.72, bodyMix = 0.25) {
    const sr = this.ctx.sampleRate;
    const len = Math.max(32, Math.floor(sr * durationSec));
    const buf = this.ctx.createBuffer(1, len, sr);
    const out = buf.getChannelData(0);

    // Deterministic-feel micro-resonances from short comb delays (steel housing / bolt carrier), zero musical pitch
    const combA = Math.max(5, Math.floor(sr * 0.00043));
    const combB = Math.max(7, Math.floor(sr * 0.00071));
    let prev = 0;
    let lp = 0;

    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const env = Math.exp(-t * dampRate);
      const raw = (Math.random() < density ? (Math.random() * 2 - 1) : (Math.random() * 0.5 - 0.25));
      const hp = raw - hpAlpha * prev;
      prev = raw;
      lp += 0.16 * (raw - lp);

      let s = (hp * (1 - bodyMix) + lp * bodyMix) * env;
      if (i >= combA) s += out[i - combA] * 0.26;
      if (i >= combB) s -= out[i - combB] * 0.18;
      out[i] = Math.tanh(s * 1.9);
    }
    return buf;
  }

  _makeFrictionSlide(durationSec, startCut, endCut, amp = 0.65) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * durationSec);
    const buf = this.ctx.createBuffer(1, len, sr);
    const out = buf.getChannelData(0);

    let lp = 0;
    let prevLp = 0;
    for (let i = 0; i < len; i++) {
      const p = i / len;
      const win = Math.sin(Math.pow(p, 0.75) * Math.PI);
      const cut = startCut + (endCut - startCut) * p;
      const alpha = Math.min(0.92, (2 * Math.PI * cut) / sr);
      const n = Math.random() * 2 - 1;
      lp += alpha * (n - lp);
      const bp = lp - prevLp * 0.86;
      prevLp = lp;
      out[i] = Math.tanh(bp * 2.4) * win * amp;
    }
    return buf;
  }

  _buildFoleyBuffers() {
    // Mechanical weapon & gear foley (100% physical transient noise, zero musical tones)
    this.foleyBuffers.dryClick = this._makeMetallicTransient(0.022, 0.9, 240, 0.84, 0.12);
    this.foleyBuffers.uiTick = this._makeMetallicTransient(0.012, 0.8, 360, 0.88, 0.10);
    this.foleyBuffers.scopeClick = this._makeMetallicTransient(0.018, 0.85, 290, 0.82, 0.18);
    this.foleyBuffers.magOut = this._makeFrictionSlide(0.11, 1400, 620, 0.55);
    this.foleyBuffers.magIn = this._makeMetallicTransient(0.048, 0.95, 115, 0.58, 0.48);
    this.foleyBuffers.boltPull = this._makeFrictionSlide(0.075, 1900, 2600, 0.58);
    this.foleyBuffers.boltSnap = this._makeMetallicTransient(0.052, 0.95, 130, 0.74, 0.30);
    this.foleyBuffers.pumpBack = this._makeFrictionSlide(0.085, 1100, 1850, 0.68);
    this.foleyBuffers.pumpFwd = this._makeMetallicTransient(0.062, 0.96, 110, 0.68, 0.36);
    this.foleyBuffers.impactBody = this._makeMetallicTransient(0.042, 0.9, 125, 0.32, 0.74);
    this.foleyBuffers.impactHead = this._makeMetallicTransient(0.055, 0.96, 105, 0.66, 0.38);
    this.foleyBuffers.shieldHit = this._makeMetallicTransient(0.085, 0.98, 72, 0.62, 0.44);
  }

  _playBuffer(buffer, when, gainVal = 0.5, playbackRate = 1.0) {
    if (!this.ctx || !buffer || gainVal <= 0.001) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = playbackRate;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, when);
    src.connect(g).connect(this.masterGain);
    src.start(when);
  }

  // Pre-compute and cache sample-accurate ballistic gunshot PCM waveform per weapon profile
  _getGunshotBuffer(weaponId, p) {
    if (this.shotBuffers.has(weaponId)) {
      return this.shotBuffers.get(weaponId);
    }

    const sr = this.ctx.sampleRate;
    const totalDur = p.dur + (p.silenced ? 0.05 : 0.24);
    const len = Math.floor(sr * totalDur);
    const buf = this.ctx.createBuffer(1, len, sr);
    const out = buf.getChannelData(0);

    let lowState = 0;
    let midState = 0;
    let chestState = 0;
    let tailState = 0;
    let prevWhite = 0;

    // Canyon early slapback delay samples (~46ms and ~98ms) for realistic outdoor Dust 2 acoustics
    const echo1 = Math.floor(sr * 0.046);
    const echo2 = Math.floor(sr * 0.098);

    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const white = Math.random() * 2 - 1;
      const hpSnap = white - 0.78 * prevWhite;
      prevWhite = white;

      // 1. Non-linear N-wave supersonic muzzle shockwave (first 2.8ms)
      let shock = 0;
      if (!p.silenced && t < 0.0032) {
        const st = t / 0.0032;
        const nWave = (1 - 2.1 * st) * Math.exp(-st * 2.4);
        shock = (nWave * 0.95 + hpSnap * 0.65) * p.crack;
      } else if (p.silenced && t < 0.005) {
        // Silenced gas baffle expansion puff
        shock = hpSnap * Math.exp(-t * 480) * 0.42;
      }

      // 2. Heavy chamber / chest pressure pulse (non-oscillating sub-impulse < 110 Hz, NO laser sweep!)
      const chestAlpha = Math.min(0.45, (2 * Math.PI * p.chestHz) / sr);
      const impulseDrive = t < 0.009 ? (1 - t / 0.009) * p.thump : 0;
      chestState += chestAlpha * ((impulseDrive + white * 0.35 * Math.exp(-t * 55)) - chestState);
      const chest = chestState * Math.exp(-t * p.thumpDecay);

      // 3. Expanding propellant combustion roar (dynamic lowpass + mid formant)
      const curCut = p.endCut + (p.startCut - p.endCut) * Math.exp(-t * p.cutDecay);
      const lpAlpha = Math.min(0.96, (2 * Math.PI * curCut) / sr);
      lowState += lpAlpha * (white - lowState);

      const midAlpha = Math.min(0.85, (2 * Math.PI * p.bodyHz) / sr);
      midState += midAlpha * (lowState - midState);
      const bandBody = lowState - midState * 0.52;

      const blastEnv = p.silenced
        ? Math.exp(-t * 46)
        : (0.76 * Math.exp(-t * (2.6 / p.dur)) + 0.24 * Math.exp(-t * (0.95 / p.dur)));

      let sample = shock + chest * 1.15 + bandBody * blastEnv * p.blast;

      // 4. Mechanical bolt/slide carrier click embedded ~24ms after ignition
      if (t >= 0.018 && t <= 0.036) {
        const mt = (t - 0.018) / 0.018;
        sample += hpSnap * Math.sin(mt * Math.PI) * (p.silenced ? 0.32 : 0.14);
      }

      // Hard saturator mimicking real microphone diaphragm compression on gunfire
      sample = Math.tanh(sample * (p.silenced ? 1.5 : 2.35));

      // 5. Outdoor Dust 2 sandstone canyon slapback reflection (unsuppressed firearms)
      if (!p.silenced) {
        let refl = 0;
        if (i >= echo1) refl += out[i - echo1] * 0.21;
        if (i >= echo2) refl += out[i - echo2] * 0.11;
        tailState += 0.14 * (refl - tailState);
        sample = Math.tanh(sample + tailState * 0.85);
      }

      out[i] = sample;
    }

    this.shotBuffers.set(weaponId, buf);
    return buf;
  }

  playWeaponFire(weaponId, listenerPos = null, sourcePos = null) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx || !this.whiteBuffer) return;

    const att = this.attenuate(listenerPos, sourcePos, 95);
    if (att <= 0.01) return;

    const now = this.ctx.currentTime;

    // Melee Knife Slash & SWAT Ballistic Shield Bash
    if (weaponId === 'knife' || weaponId === 'shield') {
      const isShield = weaponId === 'shield';
      const swish = this._makeFrictionSlide(isShield ? 0.13 : 0.085, isShield ? 520 : 2200, isShield ? 190 : 780, 0.7);
      this._playBuffer(swish, now, (isShield ? 0.42 : 0.28) * att, 0.96 + Math.random() * 0.08);
      return;
    }

    const profiles = {
      // Pistols
      glock:     { startCut: 3600, endCut: 520, cutDecay: 34, bodyHz: 780,  chestHz: 105, dur: 0.11, crack: 0.85, blast: 0.82, thump: 0.65, thumpDecay: 44, gain: 0.56, silenced: false },
      usps:      { startCut: 2100, endCut: 680, cutDecay: 52, bodyHz: 1150, chestHz: 135, dur: 0.07, crack: 0.30, blast: 0.55, thump: 0.35, thumpDecay: 65, gain: 0.42, silenced: true },
      p228:      { startCut: 3400, endCut: 460, cutDecay: 30, bodyHz: 720,  chestHz: 98,  dur: 0.13, crack: 0.92, blast: 0.88, thump: 0.72, thumpDecay: 40, gain: 0.60, silenced: false },
      deagle:    { startCut: 3100, endCut: 240, cutDecay: 16, bodyHz: 420,  chestHz: 68,  dur: 0.28, crack: 1.25, blast: 1.20, thump: 1.28, thumpDecay: 22, gain: 0.86, silenced: false },
      elite:     { startCut: 3550, endCut: 490, cutDecay: 32, bodyHz: 750,  chestHz: 102, dur: 0.12, crack: 0.90, blast: 0.86, thump: 0.68, thumpDecay: 42, gain: 0.60, silenced: false },
      fiveseven: { startCut: 4200, endCut: 580, cutDecay: 36, bodyHz: 920,  chestHz: 115, dur: 0.11, crack: 1.02, blast: 0.80, thump: 0.60, thumpDecay: 46, gain: 0.58, silenced: false },
      // Shotguns
      m3:        { startCut: 2600, endCut: 190, cutDecay: 13, bodyHz: 340,  chestHz: 58,  dur: 0.34, crack: 1.15, blast: 1.32, thump: 1.42, thumpDecay: 18, gain: 0.90, silenced: false, pumpDelay: 0.30 },
      xm1014:    { startCut: 2800, endCut: 230, cutDecay: 17, bodyHz: 390,  chestHz: 64,  dur: 0.25, crack: 1.10, blast: 1.22, thump: 1.25, thumpDecay: 23, gain: 0.82, silenced: false },
      // SMGs
      mac10:     { startCut: 3500, endCut: 480, cutDecay: 36, bodyHz: 760,  chestHz: 104, dur: 0.10, crack: 0.88, blast: 0.84, thump: 0.66, thumpDecay: 46, gain: 0.56, silenced: false },
      tmp:       { startCut: 2300, endCut: 780, cutDecay: 58, bodyHz: 1250, chestHz: 145, dur: 0.06, crack: 0.26, blast: 0.48, thump: 0.30, thumpDecay: 70, gain: 0.38, silenced: true },
      mp5:       { startCut: 3300, endCut: 450, cutDecay: 32, bodyHz: 690,  chestHz: 96,  dur: 0.12, crack: 0.88, blast: 0.88, thump: 0.74, thumpDecay: 40, gain: 0.58, silenced: false },
      mp9:       { startCut: 3400, endCut: 470, cutDecay: 34, bodyHz: 720,  chestHz: 98,  dur: 0.11, crack: 0.88, blast: 0.85, thump: 0.70, thumpDecay: 42, gain: 0.56, silenced: false },
      ump45:     { startCut: 2950, endCut: 370, cutDecay: 26, bodyHz: 580,  chestHz: 84,  dur: 0.15, crack: 0.94, blast: 0.96, thump: 0.86, thumpDecay: 34, gain: 0.64, silenced: false },
      p90:       { startCut: 4100, endCut: 560, cutDecay: 38, bodyHz: 890,  chestHz: 112, dur: 0.10, crack: 0.98, blast: 0.82, thump: 0.62, thumpDecay: 46, gain: 0.56, silenced: false },
      // Rifles & Snipers
      galil:     { startCut: 3600, endCut: 340, cutDecay: 22, bodyHz: 560,  chestHz: 78,  dur: 0.18, crack: 1.08, blast: 1.04, thump: 0.96, thumpDecay: 30, gain: 0.72, silenced: false },
      famas:     { startCut: 3850, endCut: 380, cutDecay: 25, bodyHz: 620,  chestHz: 84,  dur: 0.16, crack: 1.06, blast: 0.98, thump: 0.88, thumpDecay: 32, gain: 0.68, silenced: false },
      ak47:      { startCut: 3350, endCut: 280, cutDecay: 19, bodyHz: 480,  chestHz: 70,  dur: 0.21, crack: 1.18, blast: 1.15, thump: 1.14, thumpDecay: 26, gain: 0.78, silenced: false },
      m4a1s:     { startCut: 2250, endCut: 620, cutDecay: 46, bodyHz: 980,  chestHz: 122, dur: 0.09, crack: 0.36, blast: 0.62, thump: 0.44, thumpDecay: 56, gain: 0.46, silenced: true },
      ssg08:     { startCut: 3700, endCut: 290, cutDecay: 18, bodyHz: 510,  chestHz: 72,  dur: 0.25, crack: 1.22, blast: 1.10, thump: 1.05, thumpDecay: 24, gain: 0.78, silenced: false, boltDelay: 0.36 },
      sg552:     { startCut: 3650, endCut: 330, cutDecay: 21, bodyHz: 540,  chestHz: 76,  dur: 0.19, crack: 1.10, blast: 1.05, thump: 0.98, thumpDecay: 29, gain: 0.72, silenced: false },
      aug:       { startCut: 3800, endCut: 350, cutDecay: 23, bodyHz: 590,  chestHz: 80,  dur: 0.18, crack: 1.08, blast: 1.02, thump: 0.92, thumpDecay: 30, gain: 0.70, silenced: false },
      sg550:     { startCut: 3750, endCut: 275, cutDecay: 18, bodyHz: 490,  chestHz: 70,  dur: 0.24, crack: 1.20, blast: 1.12, thump: 1.08, thumpDecay: 24, gain: 0.78, silenced: false },
      awp:       { startCut: 2950, endCut: 155, cutDecay: 10, bodyHz: 290,  chestHz: 50,  dur: 0.44, crack: 1.40, blast: 1.42, thump: 1.55, thumpDecay: 14, gain: 0.96, silenced: false, boltDelay: 0.46 },
      g3sg1:     { startCut: 3450, endCut: 250, cutDecay: 16, bodyHz: 450,  chestHz: 66,  dur: 0.26, crack: 1.22, blast: 1.18, thump: 1.18, thumpDecay: 22, gain: 0.82, silenced: false },
      // Machine Gun
      m249:      { startCut: 3500, endCut: 270, cutDecay: 19, bodyHz: 470,  chestHz: 68,  dur: 0.22, crack: 1.16, blast: 1.16, thump: 1.12, thumpDecay: 25, gain: 0.82, silenced: false }
    };

    const p = profiles[weaponId] || profiles.ak47;
    const shotBuf = this._getGunshotBuffer(weaponId, p);

    // Slight natural shot-to-shot pitch micro-variance (±2.5%) so full-auto spray never sounds robotic
    const rate = 0.975 + Math.random() * 0.05;
    this._playBuffer(shotBuf, now, p.gain * att, rate);

    // Realistic M3 pump-action steel fore-end rack (slide back + lock forward, zero synth oscillators)
    if (p.pumpDelay) {
      this._playBuffer(this.foleyBuffers.pumpBack, now + p.pumpDelay, 0.34 * att, 0.98);
      this._playBuffer(this.foleyBuffers.pumpFwd, now + p.pumpDelay + 0.11, 0.38 * att, 1.0);
    }

    // Realistic bolt-action cycle on AWP / Schmidt Scout
    if (p.boltDelay) {
      this._playBuffer(this.foleyBuffers.boltPull, now + p.boltDelay, 0.26 * att, 0.95);
      this._playBuffer(this.foleyBuffers.boltSnap, now + p.boltDelay + 0.12, 0.30 * att, 1.02);
    }
  }

  playDryFireClick() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    this._playBuffer(this.foleyBuffers.dryClick, this.ctx.currentTime, 0.34, 1.0);
  }

  playScopeClick() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    this._playBuffer(this.foleyBuffers.scopeClick, this.ctx.currentTime, 0.24, 1.0 + (Math.random() - 0.5) * 0.06);
  }

  playReload(reloadDurationSec = 2.2) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const dur = Math.max(1.2, Math.min(4.8, reloadDurationSec || 2.2));

    // 1. Magazine catch release + slide out
    this._playBuffer(this.foleyBuffers.dryClick, now + 0.03, 0.22, 0.92);
    this._playBuffer(this.foleyBuffers.magOut, now + 0.06, 0.32, 1.0);

    // 2. Fresh magazine seated & locked into receiver well
    const magInAt = now + dur * 0.48;
    this._playBuffer(this.foleyBuffers.magIn, magInAt, 0.40, 0.98);

    // 3. Charging handle / slide racked & snapped forward
    const boltAt = now + dur * 0.78;
    this._playBuffer(this.foleyBuffers.boltPull, boltAt, 0.32, 1.0);
    this._playBuffer(this.foleyBuffers.boltSnap, boltAt + 0.085, 0.38, 1.02);
  }

  playNightvisionToggle(turnOn = true) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Tactile helmet switch click (no arcade whistle)
    this._playBuffer(this.foleyBuffers.scopeClick, now, 0.28, turnOn ? 1.08 : 0.88);
  }

  playShieldRicochet(listenerPos = null, sourcePos = null) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const att = this.attenuate(listenerPos, sourcePos, 58);
    if (att <= 0.02) return;
    // Heavy ballistic armor slab impact thud + crisp gravel deflection snap
    this._playBuffer(this.foleyBuffers.shieldHit, this.ctx.currentTime, 0.52 * att, 0.92 + Math.random() * 0.14);
  }

  playFootstep(listenerPos = null, sourcePos = null) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx || !this.brownBuffer) return;
    const att = this.attenuate(listenerPos, sourcePos, 32);
    if (att <= 0.02) return;

    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.brownBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340 + Math.random() * 130;
    filter.Q.value = 1.2;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18 * att, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.068);
    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start(now, Math.random() * 0.8, 0.075);
  }

  playHitMarker(isHeadshot = false) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    // Realistic dull ballistic kevlar/helmet impact thud (zero arcade coin ding)
    const buf = isHeadshot ? this.foleyBuffers.impactHead : this.foleyBuffers.impactBody;
    this._playBuffer(buf, this.ctx.currentTime, isHeadshot ? 0.34 : 0.22, 0.96 + Math.random() * 0.08);
  }

  playBombBeep(urgency = 0) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    // Short dry military C4 timer tick (only active while C4 is planted on A/B)
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2350 + urgency * 250, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  playExplosion(type = 'he', listenerPos = null, sourcePos = null) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx || !this.whiteBuffer || !this.brownBuffer) return;
    const att = this.attenuate(listenerPos, sourcePos, 115);
    if (att <= 0.01) return;
    const now = this.ctx.currentTime;

    if (type === 'smoke') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.whiteBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1850, now);
      filter.frequency.exponentialRampToValueAtTime(920, now + 0.85);
      filter.Q.value = 1.1;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.24 * att, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      src.connect(filter).connect(gain).connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.95);
      return;
    }

    const dur = type === 'c4' ? 1.45 : (type === 'flash' ? 0.48 : 0.82);

    // High-pressure detonation crack
    const crack = this.ctx.createBufferSource();
    crack.buffer = this.whiteBuffer;
    const cFilter = this.ctx.createBiquadFilter();
    cFilter.type = 'lowpass';
    cFilter.frequency.setValueAtTime(type === 'flash' ? 3800 : 1450, now);
    cFilter.frequency.exponentialRampToValueAtTime(110, now + dur * 0.7);
    const cGain = this.ctx.createGain();
    cGain.gain.setValueAtTime((type === 'c4' ? 0.95 : 0.76) * att, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.75);
    crack.connect(cFilter).connect(cGain).connect(this.masterGain);
    crack.start(now);
    crack.stop(now + dur * 0.8);

    // Deep sub-bass concussion rumble
    const sub = this.ctx.createBufferSource();
    sub.buffer = this.brownBuffer;
    const sFilter = this.ctx.createBiquadFilter();
    sFilter.type = 'lowpass';
    sFilter.frequency.value = type === 'flash' ? 240 : 145;
    const sGain = this.ctx.createGain();
    sGain.gain.setValueAtTime((type === 'c4' ? 1.0 : 0.82) * att, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    sub.connect(sFilter).connect(sGain).connect(this.masterGain);
    sub.start(now);
    sub.stop(now + dur + 0.05);
  }

  // Subtle dry tactile click for UI/menu buttons (replaces musical triangle beeps)
  playUiTone() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    this._playBuffer(this.foleyBuffers.uiTick, this.ctx.currentTime, 0.14, 1.0);
  }

  playDoorSound(opening = true, listenerPos = null, sourcePos = null) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx || !this.whiteBuffer || !this.brownBuffer) return;

    const att = this.attenuate(listenerPos, sourcePos, 42);
    if (att <= 0.015) return;

    const now = this.ctx.currentTime;

    // 1. Pneumatic air-seal hiss (no musical chime or sawtooth synth)
    const hiss = this.ctx.createBufferSource();
    hiss.buffer = this.whiteBuffer;
    const hFilter = this.ctx.createBiquadFilter();
    hFilter.type = 'bandpass';
    hFilter.frequency.setValueAtTime(opening ? 1950 : 1350, now);
    hFilter.frequency.exponentialRampToValueAtTime(opening ? 620 : 420, now + 0.42);
    hFilter.Q.value = 1.6;
    const hGain = this.ctx.createGain();
    hGain.gain.setValueAtTime(0.10 * att, now);
    hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    hiss.connect(hFilter).connect(hGain).connect(this.masterGain);
    hiss.start(now, 0, 0.46);

    // 2. Heavy damped titanium rail glide + soft end-stop lock thud
    const rail = this.ctx.createBufferSource();
    rail.buffer = this.brownBuffer;
    const rFilter = this.ctx.createBiquadFilter();
    rFilter.type = 'lowpass';
    rFilter.frequency.value = 210;
    const rGain = this.ctx.createGain();
    rGain.gain.setValueAtTime(0.01, now);
    rGain.gain.linearRampToValueAtTime(0.16 * att, now + 0.09);
    rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    rail.connect(rFilter).connect(rGain).connect(this.masterGain);
    rail.start(now, 0.1, 0.54);

    this._playBuffer(this.foleyBuffers.magIn, now + (opening ? 0.02 : 0.44), 0.18 * att, 0.78);
  }

  playThunder(intensity = 0.7) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running' || !this.brownBuffer || !this.whiteBuffer) return;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.08, Math.min(0.42, intensity * 0.36));

    // Distant rolling thunder rumble (lowpass brown noise swell + deep sub-bass decay)
    const rumble = this.ctx.createBufferSource();
    rumble.buffer = this.brownBuffer;
    rumble.loop = true;
    const lpf = this.ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(165, now);
    lpf.frequency.exponentialRampToValueAtTime(48, now + 2.4);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.16);
    gain.gain.exponentialRampToValueAtTime(vol * 0.55, now + 0.75);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.6);
    rumble.connect(lpf).connect(gain).connect(this.masterGain);
    rumble.start(now, Math.random() * 0.5, 2.7);

    // Subtle crisp upper sky crack
    const crack = this.ctx.createBufferSource();
    crack.buffer = this.whiteBuffer;
    const bpf = this.ctx.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.frequency.setValueAtTime(480, now);
    bpf.frequency.exponentialRampToValueAtTime(140, now + 0.55);
    bpf.Q.value = 1.1;
    const cGain = this.ctx.createGain();
    cGain.gain.setValueAtTime(vol * 0.35, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    crack.connect(bpf).connect(cGain).connect(this.masterGain);
    crack.start(now, 0, 0.65);
  }

  playGlassBreak(shattered = false, dist = 0) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const d = Number.isFinite(dist) ? Math.max(0, dist) : 0;
    if (d >= 48) return;
    const norm = 1 - d / 48;
    const att = Math.max(0.03, norm * norm);
    const now = this.ctx.currentTime;

    // Sharp crystalline crack snap
    const snap = this.ctx.createBufferSource();
    snap.buffer = this.whiteBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(shattered ? 4200 : 5400, now);
    hp.Q.value = 1.6;
    const gSnap = this.ctx.createGain();
    gSnap.gain.setValueAtTime((shattered ? 0.36 : 0.20) * att, now);
    gSnap.gain.exponentialRampToValueAtTime(0.001, now + (shattered ? 0.24 : 0.08));
    snap.connect(hp).connect(gSnap).connect(this.masterGain);
    snap.start(now, Math.random() * 0.2, shattered ? 0.26 : 0.09);

    // Multi-shard cascading tinkle when a glass region shatters open!
    if (shattered) {
      const shards = 4;
      for (let i = 0; i < shards; i++) {
        const delay = 0.03 + i * 0.055 + Math.random() * 0.03;
        const src = this.ctx.createBufferSource();
        src.buffer = this.whiteBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(3200 + Math.random() * 3800, now + delay);
        bp.Q.value = 5.5;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.16 * att * (1 - i * 0.16), now + delay);
        g.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.16);
        src.connect(bp).connect(g).connect(this.masterGain);
        src.start(now + delay, Math.random() * 0.3, 0.18);
      }
    }
  }
}
