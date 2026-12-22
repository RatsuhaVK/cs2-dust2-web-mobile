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

    if (weaponId === 'knife') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1900, now);
      filter.frequency.exponentialRampToValueAtTime(650, now + 0.11);
      filter.Q.value = 2.5;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.28 * att, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      src.connect(filter).connect(gain).connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.13);
      return;
    }

    const profiles = {
      ak47:   { freq: 820,  endFreq: 190, dur: 0.22, punch: 155, gain: 0.72, silenced: false },
      m4a1s:  { freq: 2200, endFreq: 700, dur: 0.11, punch: 240, gain: 0.36, silenced: true },
      awp:    { freq: 520,  endFreq: 85,  dur: 0.52, punch: 95,  gain: 0.95, silenced: false },
      ssg08:  { freq: 950,  endFreq: 210, dur: 0.27, punch: 140, gain: 0.70, silenced: false },
      deagle: { freq: 680,  endFreq: 140, dur: 0.31, punch: 125, gain: 0.82, silenced: false },
      mp9:    { freq: 1350, endFreq: 380, dur: 0.13, punch: 195, gain: 0.50, silenced: false },
      glock:  { freq: 1450, endFreq: 420, dur: 0.12, punch: 210, gain: 0.46, silenced: false },
      usps:   { freq: 2450, endFreq: 820, dur: 0.09, punch: 260, gain: 0.33, silenced: true }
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
}
