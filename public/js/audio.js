// Procedural Web Audio Engine for CS2 Weapons, Footsteps, Hits, C4 Bomb & Grenades
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.enabled = true;
    this.volume = 0.75;
    this.noiseBuffer = null;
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

    // Pre-generate 1.5s white noise buffer for gunshots & explosions
    const length = Math.floor(this.ctx.sampleRate * 1.5);
    this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    }
  }

  attenuate(listenerPos, sourcePos, maxDist = 75) {
    if (!listenerPos || !sourcePos) return 1;
    const dx = listenerPos.x - sourcePos.x;
    const dy = listenerPos.y - sourcePos.y;
    const dz = listenerPos.z - sourcePos.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist >= maxDist) return 0;
    const norm = 1 - dist / maxDist;
    return Math.max(0.03, norm * norm);
  }

  playWeaponFire(weaponId, listenerPos = null, sourcePos = null) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx || !this.noiseBuffer) return;

    const att = this.attenuate(listenerPos, sourcePos, 95);
    if (att <= 0.01) return;

    const now = this.ctx.currentTime;

    if (weaponId === 'knife' || weaponId === 'shield') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(weaponId === 'shield' ? 950 : 1900, now);
      filter.frequency.exponentialRampToValueAtTime(weaponId === 'shield' ? 280 : 650, now + 0.13);
      filter.Q.value = 2.2;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.30 * att, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      src.connect(filter).connect(gain).connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.15);
      return;
    }

    const profiles = {
      // Pistols
      glock:     { freq: 1450, endFreq: 420, dur: 0.12, punch: 210, gain: 0.46, silenced: false },
      usps:      { freq: 2450, endFreq: 820, dur: 0.09, punch: 260, gain: 0.33, silenced: true },
      p228:      { freq: 1280, endFreq: 360, dur: 0.14, punch: 190, gain: 0.52, silenced: false },
      deagle:    { freq: 680,  endFreq: 140, dur: 0.31, punch: 125, gain: 0.84, silenced: false },
      elite:     { freq: 1380, endFreq: 390, dur: 0.13, punch: 205, gain: 0.54, silenced: false },
      fiveseven: { freq: 1620, endFreq: 470, dur: 0.12, punch: 225, gain: 0.50, silenced: false },
      // Shotguns
      m3:        { freq: 560,  endFreq: 110, dur: 0.38, punch: 92,  gain: 0.90, silenced: false, pumpDelay: 0.34 },
      xm1014:    { freq: 640,  endFreq: 135, dur: 0.27, punch: 108, gain: 0.80, silenced: false },
      // SMGs
      mac10:     { freq: 1420, endFreq: 410, dur: 0.11, punch: 195, gain: 0.52, silenced: false },
      tmp:       { freq: 2550, endFreq: 920, dur: 0.08, punch: 270, gain: 0.29, silenced: true },
      mp5:       { freq: 1260, endFreq: 350, dur: 0.13, punch: 185, gain: 0.53, silenced: false },
      mp9:       { freq: 1350, endFreq: 380, dur: 0.13, punch: 195, gain: 0.50, silenced: false },
      ump45:     { freq: 1060, endFreq: 280, dur: 0.16, punch: 165, gain: 0.58, silenced: false },
      p90:       { freq: 1560, endFreq: 460, dur: 0.11, punch: 215, gain: 0.50, silenced: false },
      // Rifles & Snipers
      galil:     { freq: 920,  endFreq: 230, dur: 0.19, punch: 162, gain: 0.66, silenced: false },
      famas:     { freq: 1040, endFreq: 260, dur: 0.17, punch: 175, gain: 0.62, silenced: false },
      ak47:      { freq: 820,  endFreq: 190, dur: 0.22, punch: 155, gain: 0.72, silenced: false },
      m4a1s:     { freq: 2200, endFreq: 700, dur: 0.11, punch: 240, gain: 0.38, silenced: true },
      ssg08:     { freq: 950,  endFreq: 210, dur: 0.27, punch: 140, gain: 0.72, silenced: false },
      sg552:     { freq: 890,  endFreq: 215, dur: 0.20, punch: 160, gain: 0.68, silenced: false },
      aug:       { freq: 960,  endFreq: 240, dur: 0.19, punch: 168, gain: 0.65, silenced: false },
      sg550:     { freq: 870,  endFreq: 195, dur: 0.26, punch: 135, gain: 0.74, silenced: false },
      awp:       { freq: 520,  endFreq: 85,  dur: 0.52, punch: 95,  gain: 0.96, silenced: false },
      g3sg1:     { freq: 760,  endFreq: 170, dur: 0.29, punch: 122, gain: 0.78, silenced: false },
      // Machine Gun
      m249:      { freq: 790,  endFreq: 180, dur: 0.23, punch: 142, gain: 0.78, silenced: false }
    };
    const p = profiles[weaponId] || profiles.ak47;

    // Noise burst (gunpowder crack)
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = p.silenced ? 'bandpass' : 'lowpass';
    filter.frequency.setValueAtTime(p.freq, now);
    filter.frequency.exponentialRampToValueAtTime(p.endFreq, now + p.dur);
    filter.Q.value = p.silenced ? 1.8 : 0.9;

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(p.gain * att, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + p.dur);

    noise.connect(filter).connect(nGain).connect(this.masterGain);
    noise.start(now);
    noise.stop(now + p.dur + 0.02);

    // Low-end mechanical thump
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(p.punch, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + Math.min(0.14, p.dur));
    const oGain = this.ctx.createGain();
    oGain.gain.setValueAtTime(p.gain * 0.65 * att, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + Math.min(0.15, p.dur));
    osc.connect(oGain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + Math.min(0.16, p.dur));

    // Classic M3 pump-action shell rack clack-clack
    if (p.pumpDelay) {
      [p.pumpDelay, p.pumpDelay + 0.11].forEach((off, idx) => {
        const rack = this.ctx.createOscillator();
        rack.type = 'square';
        rack.frequency.setValueAtTime(idx === 0 ? 440 : 620, now + off);
        const rg = this.ctx.createGain();
        rg.gain.setValueAtTime(0.09 * att, now + off);
        rg.gain.exponentialRampToValueAtTime(0.001, now + off + 0.05);
        rack.connect(rg).connect(this.masterGain);
        rack.start(now + off);
        rack.stop(now + off + 0.055);
      });
    }
  }

  playNightvisionToggle(turnOn = true) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    if (turnOn) {
      osc.frequency.setValueAtTime(1100, now);
      osc.frequency.exponentialRampToValueAtTime(4200, now + 0.28);
    } else {
      osc.frequency.setValueAtTime(2800, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.18);
    }
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (turnOn ? 0.32 : 0.2));
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (turnOn ? 0.34 : 0.22));
  }

  playShieldRicochet(listenerPos = null, sourcePos = null) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const att = this.attenuate(listenerPos, sourcePos, 55);
    if (att <= 0.02) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(2400 + Math.random() * 500, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.11);
    gain.gain.setValueAtTime(0.24 * att, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playFootstep(listenerPos = null, sourcePos = null) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx || !this.noiseBuffer) return;
    const att = this.attenuate(listenerPos, sourcePos, 32);
    if (att <= 0.02) return;

    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 460 + Math.random() * 140;
    filter.Q.value = 1.6;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.13 * att, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start(now, Math.random() * 0.5, 0.08);
  }

  playHitMarker(isHeadshot = false) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = isHeadshot ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(isHeadshot ? 2150 : 920, now);
    osc.frequency.exponentialRampToValueAtTime(isHeadshot ? 1380 : 420, now + (isHeadshot ? 0.11 : 0.055));
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(isHeadshot ? 0.36 : 0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isHeadshot ? 0.12 : 0.06));
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (isHeadshot ? 0.13 : 0.07));
  }

  playReload() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [0.02, 0.38].forEach((offset, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(idx === 0 ? 520 : 780, now + offset);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.11, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.05);
      osc.connect(gain).connect(this.masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.055);
    });
  }

  playBombBeep(urgency = 0) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2550 + urgency * 450, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playExplosion(type = 'he', listenerPos = null, sourcePos = null) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx || !this.noiseBuffer) return;
    const att = this.attenuate(listenerPos, sourcePos, 110);
    if (att <= 0.01) return;
    const now = this.ctx.currentTime;

    if (type === 'smoke') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1600;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.26 * att, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      src.connect(filter).connect(gain).connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.9);
      return;
    }

    const dur = type === 'c4' ? 1.35 : 0.72;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(type === 'flash' ? 2800 : 620, now);
    filter.frequency.exponentialRampToValueAtTime(75, now + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime((type === 'c4' ? 1.0 : 0.82) * att, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter).connect(gain).connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.05);
  }

  playUiTone(freq = 640, dur = 0.06) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  playDoorSound(opening = true, listenerPos = null, sourcePos = null) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx || !this.noiseBuffer) return;

    const att = this.attenuate(listenerPos, sourcePos, 42);
    if (att <= 0.015) return;

    const now = this.ctx.currentTime;

    // 1. Futuristic proximity scanner chime / magnetic lock release
    const chime = this.ctx.createOscillator();
    const cGain = this.ctx.createGain();
    chime.type = 'sine';
    if (opening) {
      chime.frequency.setValueAtTime(860, now);
      chime.frequency.exponentialRampToValueAtTime(1520, now + 0.09);
    } else {
      chime.frequency.setValueAtTime(620, now);
      chime.frequency.exponentialRampToValueAtTime(340, now + 0.11);
    }
    cGain.gain.setValueAtTime(0.14 * att, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    chime.connect(cGain).connect(this.masterGain);
    chime.start(now);
    chime.stop(now + 0.15);

    // 2. Magnetic rail servo motor sweep
    const servo = this.ctx.createOscillator();
    const sFilter = this.ctx.createBiquadFilter();
    const sGain = this.ctx.createGain();
    servo.type = 'sawtooth';
    sFilter.type = 'bandpass';
    sFilter.Q.value = 3.0;
    if (opening) {
      servo.frequency.setValueAtTime(120, now + 0.04);
      servo.frequency.exponentialRampToValueAtTime(245, now + 0.34);
      servo.frequency.exponentialRampToValueAtTime(105, now + 0.62);
      sFilter.frequency.setValueAtTime(340, now + 0.04);
      sFilter.frequency.exponentialRampToValueAtTime(980, now + 0.42);
    } else {
      servo.frequency.setValueAtTime(195, now + 0.03);
      servo.frequency.exponentialRampToValueAtTime(82, now + 0.58);
      sFilter.frequency.setValueAtTime(740, now + 0.03);
      sFilter.frequency.exponentialRampToValueAtTime(210, now + 0.58);
    }
    sGain.gain.setValueAtTime(0.001, now + 0.03);
    sGain.gain.linearRampToValueAtTime(0.12 * att, now + 0.14);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.64);
    servo.connect(sFilter).connect(sGain).connect(this.masterGain);
    servo.start(now + 0.03);
    servo.stop(now + 0.66);

    // 3. Pneumatic pressure hiss
    const hiss = this.ctx.createBufferSource();
    hiss.buffer = this.noiseBuffer;
    const hFilter = this.ctx.createBiquadFilter();
    hFilter.type = 'bandpass';
    hFilter.frequency.setValueAtTime(opening ? 2300 : 1450, now + 0.04);
    hFilter.frequency.exponentialRampToValueAtTime(opening ? 760 : 460, now + 0.52);
    hFilter.Q.value = 1.5;
    const hGain = this.ctx.createGain();
    hGain.gain.setValueAtTime(0.11 * att, now + 0.04);
    hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    hiss.connect(hFilter).connect(hGain).connect(this.masterGain);
    hiss.start(now + 0.04, 0, 0.56);
  }
}
