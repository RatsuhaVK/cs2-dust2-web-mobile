// Zero-Allocation InstancedMesh Combat FX Pool for CS 1.2 / de_dust2
// Eliminates per-shot Geometry/Material/Mesh allocations & GC pauses in intense 5v5 gunfights!
// All 6 combat FX categories render in ~6 draw calls total with HDR Bloom support.

import * as THREE from '/vendor/three.module.js';

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _zAxis = new THREE.Vector3(0, 0, 1);
const _color = new THREE.Color();
const _spinQ = new THREE.Quaternion();
const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

function createBulletDecalTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 64, 64);

  // Soft charred impact scorch halo
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(8, 10, 14, 0.96)');
  g.addColorStop(0.32, 'rgba(18, 22, 28, 0.85)');
  g.addColorStop(0.68, 'rgba(34, 38, 44, 0.32)');
  g.addColorStop(1.0, 'rgba(34, 38, 44, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);

  // Irregular chipped crater center
  ctx.fillStyle = '#06080b';
  ctx.beginPath();
  ctx.arc(32, 32, 9, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class CombatFxPool {
  constructor(scene, gunSmokeTex) {
    this.scene = scene;
    this.qualityScale = 1.0;

    // 1. HDR Glowing Bullet Tracers (64 pooled instances -> 1 draw call!)
    this.maxTracers = 64;
    const tracerGeo = new THREE.BoxGeometry(0.018, 0.018, 1.0);
    const tracerMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.1, 1.75, 1.05),
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    });
    this.tracerMesh = new THREE.InstancedMesh(tracerGeo, tracerMat, this.maxTracers);
    this.tracerMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.tracerMesh.frustumCulled = false;
    this.tracerMesh.userData.hideInReflection = true;
    this.tracerSlots = [];
    for (let i = 0; i < this.maxTracers; i++) {
      this.tracerMesh.setMatrixAt(i, _zeroMat);
      this.tracerSlots.push({ active: false, sx: 0, sy: 0, sz: 0, ux: 0, uy: 0, uz: 1, totalDist: 0, headDist: 0, streakLen: 2.65, speed: 265, bornAt: 0 });
    }
    this.tracerCursor = 0;
    scene.add(this.tracerMesh);

    // 2. Spinning Metallic Brass Shell Casings (96 pooled instances -> 1 draw call!)
    this.maxShells = 96;
    const shellGeo = new THREE.CylinderGeometry(0.0044, 0.0044, 0.024, 6);
    shellGeo.rotateZ(Math.PI * 0.5);
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xd9ab3c, roughness: 0.28, metalness: 0.72 });
    this.shellMesh = new THREE.InstancedMesh(shellGeo, shellMat, this.maxShells);
    this.shellMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shellMesh.frustumCulled = false;
    this.shellMesh.userData.hideInReflection = true;
    this.shellSlots = [];
    for (let i = 0; i < this.maxShells; i++) {
      this.shellMesh.setMatrixAt(i, _zeroMat);
      this.shellSlots.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, drx: 0, dry: 0, drz: 0, sx: 1, sy: 1, sz: 1, bornAt: 0, lifeMs: 360 });
    }
    this.shellCursor = 0;
    scene.add(this.shellMesh);

    // 3. HDR Sparks & Unburnt Muzzle Embers (200 pooled instances -> 1 draw call!)
    this.maxSparks = 200;
    const sparkGeo = new THREE.BoxGeometry(0.045, 0.045, 0.045);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false
    });
    this.sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, this.maxSparks);
    this.sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.userData.hideInReflection = true;
    this.sparkSlots = [];
    for (let i = 0; i < this.maxSparks; i++) {
      this.sparkMesh.setMatrixAt(i, _zeroMat);
      this.sparkMesh.setColorAt(i, _color.setRGB(1.8, 1.3, 0.4));
      this.sparkSlots.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, grav: 11, drag: 1, size: 1, bornAt: 0, lifeMs: 260 });
    }
    this.sparkCursor = 0;
    scene.add(this.sparkMesh);

    // 4. Tumbling Crystalline 3D Glass Shards (180 pooled instances -> 1 draw call!)
    this.maxShards = 180;
    const shardGeo = new THREE.BoxGeometry(1, 1, 0.012);
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xdff8ff,
      roughness: 0.12,
      metalness: 0.25,
      transparent: true,
      opacity: 0.86,
      depthWrite: false
    });
    this.shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, this.maxShards);
    this.shardMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shardMesh.frustumCulled = false;
    this.shardMesh.userData.hideInReflection = true;
    this.shardSlots = [];
    for (let i = 0; i < this.maxShards; i++) {
      this.shardMesh.setMatrixAt(i, _zeroMat);
      this.shardMesh.setColorAt(i, _color.setHex(i % 3 === 0 ? 0xeefbff : 0x8beeff));
      this.shardSlots.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, drx: 0, dry: 0, drz: 0, sx: 0.05, sy: 0.06, bornAt: 0, lifeMs: 520 });
    }
    this.shardCursor = 0;
    scene.add(this.shardMesh);

    // 5. Ring-Buffered Bullet Impact Decals (96 pooled instances -> 1 draw call, zero disposal!)
    this.maxDecals = 96;
    const decalGeo = new THREE.PlaneGeometry(0.15, 0.15);
    const decalMat = new THREE.MeshBasicMaterial({
      map: createBulletDecalTexture(),
      transparent: true,
      opacity: 0.90,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    this.decalMesh = new THREE.InstancedMesh(decalGeo, decalMat, this.maxDecals);
    this.decalMesh.frustumCulled = false;
    this.decalMesh.userData.hideInReflection = true;
    for (let i = 0; i < this.maxDecals; i++) {
      this.decalMesh.setMatrixAt(i, _zeroMat);
    }
    this.decalCursor = 0;
    scene.add(this.decalMesh);

    // 6. Pre-Allocated Muzzle Smoke Sprite Pool (44 pooled sprites -> zero new SpriteMaterial in combat!)
    this.maxSmoke = 44;
    this.smokeSlots = [];
    for (let i = 0; i < this.maxSmoke; i++) {
      const smat = new THREE.SpriteMaterial({
        map: gunSmokeTex,
        color: 0xdad3c8,
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      const sp = new THREE.Sprite(smat);
      sp.visible = false;
      sp.userData.hideInReflection = true;
      scene.add(sp);
      this.smokeSlots.push({
        active: false,
        sprite: sp,
        mat: smat,
        vx: 0, vy: 0, vz: 0,
        rotSpeed: 0,
        startSize: 0.05,
        endSize: 0.22,
        initOpacity: 0.3,
        bornAt: 0,
        lifeMs: 260
      });
    }
    this.smokeCursor = 0;

    this._tracersDirty = true;
    this._shellsDirty = true;
    this._sparksDirty = true;
    this._shardsDirty = true;
    this._decalsDirty = true;
  }

  setQualityScale(scale = 1.0) {
    this.qualityScale = Math.max(0.45, Math.min(1.0, scale));
  }

  spawnTracer(start, end, nowMs = performance.now()) {
    if (!start || !end) return;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const dz = end.z - start.z;
    const totalDist = Math.hypot(dx, dy, dz);
    if (totalDist < 0.35) return;

    const slot = this.tracerSlots[this.tracerCursor];
    this.tracerCursor = (this.tracerCursor + 1) % this.maxTracers;
    slot.active = true;
    slot.sx = start.x;
    slot.sy = start.y;
    slot.sz = start.z;
    slot.ux = dx / totalDist;
    slot.uy = dy / totalDist;
    slot.uz = dz / totalDist;
    slot.totalDist = totalDist;
    slot.headDist = Math.min(totalDist, 1.35);
    slot.streakLen = 2.65;
    slot.speed = 265;
    slot.bornAt = nowMs;
    this._tracersDirty = true;
  }

  spawnSmokePuff(x, y, z, vx, vy, vz, startSize, endSize, initOpacity, lifeMs, isSilenced, nowMs) {
    const slot = this.smokeSlots[this.smokeCursor];
    this.smokeCursor = (this.smokeCursor + 1) % this.maxSmoke;
    slot.active = true;
    slot.sprite.visible = true;
    slot.sprite.position.set(x, y, z);
    slot.sprite.scale.set(startSize, startSize, 1);
    slot.mat.color.setHex(isSilenced ? 0xc6d0da : 0xdad3c8);
    slot.mat.opacity = initOpacity;
    slot.mat.rotation = Math.random() * Math.PI * 2;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.rotSpeed = (Math.random() - 0.5) * 2.4;
    slot.startSize = startSize;
    slot.endSize = endSize;
    slot.initOpacity = initOpacity;
    slot.bornAt = nowMs;
    slot.lifeMs = lifeMs;
  }

  spawnShell(x, y, z, vx, vy, vz, isLarge, nowMs) {
    const slot = this.shellSlots[this.shellCursor];
    this.shellCursor = (this.shellCursor + 1) % this.maxShells;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.rx = Math.random() * 3;
    slot.ry = Math.random() * 3;
    slot.rz = Math.random() * 3;
    slot.drx = (Math.random() - 0.5) * 26;
    slot.dry = (Math.random() - 0.5) * 26;
    slot.drz = (Math.random() - 0.5) * 26;
    slot.sx = isLarge ? 1.35 : 1.0;
    slot.sy = isLarge ? 1.45 : 1.0;
    slot.sz = isLarge ? 1.35 : 1.0;
    slot.bornAt = nowMs;
    slot.lifeMs = 360;
    this._shellsDirty = true;
  }

  spawnEmber(x, y, z, vx, vy, vz, bright, nowMs) {
    const idx = this.sparkCursor;
    const slot = this.sparkSlots[idx];
    this.sparkCursor = (this.sparkCursor + 1) % this.maxSparks;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.grav = 3.2;
    slot.drag = 0.88;
    slot.size = 0.42;
    slot.bornAt = nowMs;
    slot.lifeMs = 62 + Math.random() * 36;
    _color.setHex(bright ? 0xffe6a6 : 0xffaa38).multiplyScalar(2.4);
    this.sparkMesh.setColorAt(idx, _color);
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
    this._sparksDirty = true;
  }

  spawnImpactSparks(pt, colorHex = 0xffd24d, count = 5, nowMs = performance.now()) {
    const scaledCount = Math.max(2, Math.round(count * this.qualityScale));
    _color.setHex(colorHex).multiplyScalar(2.0);
    for (let i = 0; i < scaledCount; i++) {
      const idx = this.sparkCursor;
      const slot = this.sparkSlots[idx];
      this.sparkCursor = (this.sparkCursor + 1) % this.maxSparks;
      slot.active = true;
      slot.x = pt.x;
      slot.y = pt.y;
      slot.z = pt.z;
      slot.vx = (Math.random() - 0.5) * 4.6;
      slot.vy = Math.random() * 3.8;
      slot.vz = (Math.random() - 0.5) * 4.6;
      slot.grav = 11.5;
      slot.drag = 1.0;
      slot.size = 1.1;
      slot.bornAt = nowMs;
      slot.lifeMs = 240 + Math.random() * 170;
      this.sparkMesh.setColorAt(idx, _color);
    }
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
    this._sparksDirty = true;
  }

  spawnGlassShards(pt, normal = { x: 0, y: 1, z: 0 }, count = 7, nowMs = performance.now()) {
    const n = normal || { x: 0, y: 1, z: 0 };
    const scaledCount = Math.max(3, Math.round(count * this.qualityScale));
    for (let i = 0; i < scaledCount; i++) {
      const idx = this.shardCursor;
      const slot = this.shardSlots[idx];
      this.shardCursor = (this.shardCursor + 1) % this.maxShards;
      slot.active = true;
      slot.x = pt.x + n.x * 0.04 + (Math.random() - 0.5) * 0.14;
      slot.y = pt.y + n.y * 0.04 + (Math.random() - 0.5) * 0.14;
      slot.z = pt.z + n.z * 0.04 + (Math.random() - 0.5) * 0.14;
      slot.vx = n.x * (1.8 + Math.random() * 3.4) + (Math.random() - 0.5) * 4.2;
      slot.vy = 1.2 + Math.random() * 3.6;
      slot.vz = n.z * (1.8 + Math.random() * 3.4) + (Math.random() - 0.5) * 4.2;
      slot.rx = Math.random() * Math.PI;
      slot.ry = Math.random() * Math.PI;
      slot.rz = Math.random() * Math.PI;
      slot.drx = (Math.random() - 0.5) * 14;
      slot.dry = (Math.random() - 0.5) * 14;
      slot.drz = (Math.random() - 0.5) * 14;
      slot.sx = 0.03 + Math.random() * 0.09;
      slot.sy = 0.04 + Math.random() * 0.11;
      slot.bornAt = nowMs;
      slot.lifeMs = 380 + Math.random() * 300;
    }
    this._shardsDirty = true;
  }

  spawnBulletDecal(pt, normal) {
    const idx = this.decalCursor;
    this.decalCursor = (this.decalCursor + 1) % this.maxDecals;
    const n = normal || { x: 0, y: 1, z: 0 };
    _pos.set(pt.x + n.x * 0.016, pt.y + n.y * 0.016, pt.z + n.z * 0.016);
    _dir.set(n.x, n.y, n.z).normalize();
    _quat.setFromUnitVectors(_zAxis, _dir);
    // Random spin around surface normal for organic bullet hole variety
    const spin = Math.random() * Math.PI * 2;
    _spinQ.setFromAxisAngle(_dir, spin);
    _quat.premultiply(_spinQ);
    const sc = 0.85 + Math.random() * 0.32;
    _scale.set(sc, sc, 1);
    _mat4.compose(_pos, _quat, _scale);
    this.decalMesh.setMatrixAt(idx, _mat4);
    this.decalMesh.instanceMatrix.needsUpdate = true;
  }

  clearRoundDecals() {
    for (let i = 0; i < this.maxDecals; i++) {
      this.decalMesh.setMatrixAt(i, _zeroMat);
    }
    this.decalMesh.instanceMatrix.needsUpdate = true;
    this.decalCursor = 0;
  }

  update(nowMs, dt) {
    // 1. Update pooled HDR bullet tracers
    let anyTracer = false;
    for (let i = 0; i < this.maxTracers; i++) {
      const t = this.tracerSlots[i];
      if (!t.active) continue;
      t.headDist += t.speed * dt;
      const tailDist = Math.max(0, t.headDist - t.streakLen);
      if (tailDist >= t.totalDist || nowMs - t.bornAt > 260) {
        t.active = false;
        this.tracerMesh.setMatrixAt(i, _zeroMat);
        this._tracersDirty = true;
      } else {
        const clampedHead = Math.min(t.totalDist, t.headDist);
        const segLen = Math.max(0.05, clampedHead - tailDist);
        const midDist = (tailDist + clampedHead) * 0.5;
        _pos.set(t.sx + t.ux * midDist, t.sy + t.uy * midDist, t.sz + t.uz * midDist);
        _dir.set(t.ux, t.uy, t.uz);
        _quat.setFromUnitVectors(_zAxis, _dir);
        _scale.set(1, 1, segLen);
        _mat4.compose(_pos, _quat, _scale);
        this.tracerMesh.setMatrixAt(i, _mat4);
        anyTracer = true;
      }
    }
    if (anyTracer || this._tracersDirty) {
      this.tracerMesh.instanceMatrix.needsUpdate = true;
      this._tracersDirty = false;
    }

    // 2. Update pooled spinning brass shell casings
    let anyShell = false;
    for (let i = 0; i < this.maxShells; i++) {
      const s = this.shellSlots[i];
      if (!s.active) continue;
      if (nowMs - s.bornAt >= s.lifeMs) {
        s.active = false;
        this.shellMesh.setMatrixAt(i, _zeroMat);
        this._shellsDirty = true;
      } else {
        s.vy -= 9.8 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        s.rx += s.drx * dt;
        s.ry += s.dry * dt;
        s.rz += s.drz * dt;
        _pos.set(s.x, s.y, s.z);
        _euler.set(s.rx, s.ry, s.rz);
        _quat.setFromEuler(_euler);
        _scale.set(s.sx, s.sy, s.sz);
        _mat4.compose(_pos, _quat, _scale);
        this.shellMesh.setMatrixAt(i, _mat4);
        anyShell = true;
      }
    }
    if (anyShell || this._shellsDirty) {
      this.shellMesh.instanceMatrix.needsUpdate = true;
      this._shellsDirty = false;
    }

    // 3. Update pooled HDR sparks & muzzle embers
    let anySpark = false;
    for (let i = 0; i < this.maxSparks; i++) {
      const sp = this.sparkSlots[i];
      if (!sp.active) continue;
      const age = nowMs - sp.bornAt;
      if (age >= sp.lifeMs) {
        sp.active = false;
        this.sparkMesh.setMatrixAt(i, _zeroMat);
        this._sparksDirty = true;
      } else {
        const frac = 1 - age / sp.lifeMs;
        sp.vy -= sp.grav * dt;
        if (sp.drag < 1) {
          const d = Math.pow(sp.drag, dt * 60);
          sp.vx *= d;
          sp.vy *= d;
          sp.vz *= d;
        }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.z += sp.vz * dt;
        const sc = Math.max(0.15, sp.size * frac);
        _pos.set(sp.x, sp.y, sp.z);
        _quat.identity();
        _scale.set(sc, sc, sc);
        _mat4.compose(_pos, _quat, _scale);
        this.sparkMesh.setMatrixAt(i, _mat4);
        anySpark = true;
      }
    }
    if (anySpark || this._sparksDirty) {
      this.sparkMesh.instanceMatrix.needsUpdate = true;
      this._sparksDirty = false;
    }

    // 4. Update pooled 3D tumbling glass shards
    let anyShard = false;
    for (let i = 0; i < this.maxShards; i++) {
      const sh = this.shardSlots[i];
      if (!sh.active) continue;
      const age = nowMs - sh.bornAt;
      if (age >= sh.lifeMs) {
        sh.active = false;
        this.shardMesh.setMatrixAt(i, _zeroMat);
        this._shardsDirty = true;
      } else {
        const frac = Math.min(1, (1 - age / sh.lifeMs) * 1.6);
        sh.vy -= 12.2 * dt;
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.z += sh.vz * dt;
        sh.rx += sh.drx * dt;
        sh.ry += sh.dry * dt;
        sh.rz += sh.drz * dt;
        _pos.set(sh.x, sh.y, sh.z);
        _euler.set(sh.rx, sh.ry, sh.rz);
        _quat.setFromEuler(_euler);
        _scale.set(sh.sx * frac, sh.sy * frac, 1);
        _mat4.compose(_pos, _quat, _scale);
        this.shardMesh.setMatrixAt(i, _mat4);
        anyShard = true;
      }
    }
    if (anyShard || this._shardsDirty) {
      this.shardMesh.instanceMatrix.needsUpdate = true;
      this._shardsDirty = false;
    }

    // 5. Update pre-allocated muzzle smoke sprites
    for (let i = 0; i < this.maxSmoke; i++) {
      const sm = this.smokeSlots[i];
      if (!sm.active) continue;
      const p = (nowMs - sm.bornAt) / sm.lifeMs;
      if (p >= 1) {
        sm.active = false;
        sm.sprite.visible = false;
      } else {
        const drag = Math.pow(0.84, dt * 60);
        sm.vx *= drag;
        sm.vy = sm.vy * drag + 0.55 * dt;
        sm.vz *= drag;
        sm.sprite.position.x += sm.vx * dt;
        sm.sprite.position.y += sm.vy * dt;
        sm.sprite.position.z += sm.vz * dt;
        const sz = sm.startSize + (sm.endSize - sm.startSize) * Math.pow(p, 0.58);
        sm.sprite.scale.set(sz, sz, 1);
        sm.mat.rotation += sm.rotSpeed * dt;
        sm.mat.opacity = sm.initOpacity * Math.pow(1 - p, 1.45);
      }
    }
  }

  getStats() {
    let activeTracers = 0;
    let activeShells = 0;
    let activeSparks = 0;
    let activeShards = 0;
    let activeSmoke = 0;
    for (const s of this.tracerSlots) if (s.active) activeTracers++;
    for (const s of this.shellSlots) if (s.active) activeShells++;
    for (const s of this.sparkSlots) if (s.active) activeSparks++;
    for (const s of this.shardSlots) if (s.active) activeShards++;
    for (const s of this.smokeSlots) if (s.active) activeSmoke++;
    return { activeTracers, activeShells, activeSparks, activeShards, activeSmoke };
  }
}

void _up;
