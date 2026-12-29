// Realistic Rigged 3D Special Forces (CT SWAT) & Terrorist (T) Character System
// Zero-waist-wobble full-body aimed locomotion, 4-way mocap strafe footwork, 3-phase athletic jump (takeoff/tuck/landing squat),
// clean-trimmed tactical crouch, world-space vertical aim pitch (no PropertyMixer accumulation), reload/recoil/flinch & death

import * as THREE from '/vendor/three.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { OPERATORS, TEAM_OPERATORS, resolveOperatorId, getBotOperatorId, applyOperatorAppearance } from './operators.js';

export { OPERATORS, TEAM_OPERATORS, resolveOperatorId, getBotOperatorId };

// ============================================================================
// 1. PROCEDURAL FABRIC DETAIL & ERGONOMIC 3D WEAPON / VIEWMODEL MATERIALS
// ============================================================================
let _fabricBumpTex = null;
function getFabricBumpTexture() {
  if (_fabricBumpTex) return _fabricBumpTex;
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  let seed = 4219;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const twill = 0.5 + 0.5 * Math.sin(((x + y) % 6) / 6 * Math.PI * 2);
      const grain = rnd() * 0.25;
      const v = Math.max(0, Math.min(255, Math.round((twill * 0.75 + grain) * 255)));
      const idx = (y * size + x) * 4;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.needsUpdate = true;
  _fabricBumpTex = tex;
  return tex;
}

function makeCanvasTex(w, h, drawFn, crisp = false) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (crisp) {
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
  }
  return tex;
}

const gunReceiverTex = makeCanvasTex(128, 64, (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#3e4551');
  g.addColorStop(0.5, '#282d35');
  g.addColorStop(1, '#1b1f26');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#14171c';
  ctx.fillRect(28, 16, 42, 14);
  ctx.fillStyle = '#9aa3b0';
  ctx.fillRect(32, 19, 28, 6);
  ctx.fillStyle = '#68717d';
  for (let x = 12; x < w - 12; x += 16) {
    ctx.beginPath();
    ctx.arc(x, 44, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
});

const akWoodTex = makeCanvasTex(128, 64, (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#a24e1e');
  g.addColorStop(0.5, '#863b14');
  g.addColorStop(1, '#64290b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(42, 16, 4, 0.32)';
  for (let y = 3; y < h; y += 6) {
    ctx.fillRect(0, y, w, 1.5);
  }
});

const fpGloveTex = makeCanvasTex(64, 64, (ctx, w, h) => {
  ctx.fillStyle = '#1d2128';
  ctx.fillRect(0, 16, w, h - 16);
  ctx.fillStyle = '#2f3642';
  ctx.fillRect(6, 20, w - 12, 12);
  ctx.fillStyle = '#d49e76';
  ctx.fillRect(0, 0, w, 16);
  ctx.fillStyle = '#4e3723';
  ctx.fillRect(0, 50, w, 6);
});

const muzzleCoronaTex = makeCanvasTex(128, 128, (ctx, w, h) => {
  const cx = w * 0.5;
  const cy = h * 0.5;
  ctx.clearRect(0, 0, w, h);

  // Outer warm propellant heat halo
  const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, cx * 0.94);
  halo.addColorStop(0, 'rgba(255, 248, 220, 0.95)');
  halo.addColorStop(0.22, 'rgba(255, 176, 58, 0.72)');
  halo.addColorStop(0.54, 'rgba(255, 98, 20, 0.26)');
  halo.addColorStop(1, 'rgba(255, 60, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  // Feathered organic gas-vent spikes (no geometric square edges)
  const angles = [0.1, 0.62, 1.18, 1.65, 2.15, 2.72, 3.24, 3.78, 4.32, 4.88, 5.42, 5.91];
  const lengths = [0.92, 0.64, 0.86, 0.58, 0.95, 0.66, 0.88, 0.60, 0.90, 0.62, 0.84, 0.68];
  for (let i = 0; i < angles.length; i++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angles[i]);
    ctx.scale(lengths[i], 0.19);
    const sg = ctx.createRadialGradient(0, 0, 1, 0, 0, cx * 0.95);
    sg.addColorStop(0, 'rgba(255, 252, 232, 0.9)');
    sg.addColorStop(0.45, 'rgba(255, 158, 44, 0.55)');
    sg.addColorStop(1, 'rgba(255, 82, 12, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, 0, cx * 0.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // White-hot incandescent barrel-mouth core
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx * 0.34);
  core.addColorStop(0, 'rgba(255, 255, 255, 1)');
  core.addColorStop(0.55, 'rgba(255, 236, 175, 0.85)');
  core.addColorStop(1, 'rgba(255, 165, 48, 0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, w, h);
});

const muzzleJetTex = makeCanvasTex(256, 128, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  const cy = h * 0.5;

  // Elongated supersonic Mach-diamond propellant flame tongue (x=12 barrel mouth -> x=244 jet tip)
  ctx.save();
  ctx.translate(w * 0.42, cy);
  ctx.scale(1.65, 0.54);
  const plume = ctx.createRadialGradient(-34, 0, 3, 6, 0, 86);
  plume.addColorStop(0, 'rgba(255, 255, 245, 0.98)');
  plume.addColorStop(0.24, 'rgba(255, 214, 120, 0.86)');
  plume.addColorStop(0.58, 'rgba(255, 124, 28, 0.46)');
  plume.addColorStop(0.85, 'rgba(220, 68, 12, 0.14)');
  plume.addColorStop(1, 'rgba(160, 40, 0, 0)');
  ctx.fillStyle = plume;
  ctx.beginPath();
  ctx.arc(0, 0, 90, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Secondary hot Mach shock diamond near muzzle exit
  ctx.save();
  ctx.translate(w * 0.19, cy);
  ctx.scale(1.25, 0.34);
  const mach = ctx.createRadialGradient(0, 0, 1, 0, 0, 36);
  mach.addColorStop(0, 'rgba(255, 255, 255, 1)');
  mach.addColorStop(0.5, 'rgba(255, 232, 158, 0.8)');
  mach.addColorStop(1, 'rgba(255, 140, 32, 0)');
  ctx.fillStyle = mach;
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
});

export const GUN_SMOKE_TEX = makeCanvasTex(128, 128, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  const puffs = [
    [64, 64, 48, 0.34],
    [48, 56, 36, 0.24],
    [80, 60, 34, 0.24],
    [58, 76, 34, 0.22],
    [72, 48, 30, 0.20]
  ];
  for (const [px, py, rad, alpha] of puffs) {
    const g = ctx.createRadialGradient(px, py, 2, px, py, rad);
    g.addColorStop(0, `rgba(214, 218, 224, ${alpha})`);
    g.addColorStop(0.52, `rgba(168, 174, 182, ${alpha * 0.52})`);
    g.addColorStop(1, 'rgba(120, 126, 134, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }
});

const sharedMats = {
  gunMetal: new THREE.MeshStandardMaterial({ map: gunReceiverTex, roughness: 0.42, metalness: 0.35 }),
  darkSteel: new THREE.MeshStandardMaterial({ color: 0x1e2229, roughness: 0.48, metalness: 0.32 }),
  boreBlack: new THREE.MeshBasicMaterial({ color: 0x06080a }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xcdd5df, roughness: 0.28, metalness: 0.45 }),
  akWood: new THREE.MeshStandardMaterial({ map: akWoodTex, roughness: 0.58, metalness: 0.06 }),
  awpGreen: new THREE.MeshStandardMaterial({ color: 0x3b5235, roughness: 0.56, metalness: 0.10 }),
  glove: new THREE.MeshStandardMaterial({ map: fpGloveTex, roughness: 0.72, metalness: 0.05 }),
  sleeveCt: new THREE.MeshStandardMaterial({ color: 0x223856, roughness: 0.78, metalness: 0.04 }),
  sleeveT: new THREE.MeshStandardMaterial({ color: 0x6e6042, roughness: 0.80, metalness: 0.04 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xd29a72, roughness: 0.65, metalness: 0.02 }),
  c4Body: new THREE.MeshStandardMaterial({ color: 0x8d8163, roughness: 0.70, metalness: 0.08 }),
  c4Screen: new THREE.MeshBasicMaterial({ color: 0x39ff14 }),
  c4Led: new THREE.MeshBasicMaterial({ color: 0xff2222 }),
  ctBand: new THREE.MeshStandardMaterial({
    color: 0x1f6feb,
    emissive: 0x0d419d,
    emissiveIntensity: 0.28,
    roughness: 0.6
  }),
  tBand: new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.24,
    roughness: 0.65
  }),
  olivePoly: new THREE.MeshStandardMaterial({ color: 0x4b5742, roughness: 0.62, metalness: 0.08 }),
  tanPoly: new THREE.MeshStandardMaterial({ color: 0x7d6b52, roughness: 0.64, metalness: 0.06 }),
  amberMag: new THREE.MeshStandardMaterial({ color: 0xb87a28, roughness: 0.35, metalness: 0.12, transparent: true, opacity: 0.82 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xd4a838, roughness: 0.32, metalness: 0.62 }),
  shieldBody: new THREE.MeshStandardMaterial({ color: 0x1b2432, roughness: 0.48, metalness: 0.38 }),
  shieldGlass: new THREE.MeshStandardMaterial({
    color: 0x8ad8ff,
    roughness: 0.15,
    metalness: 0.1,
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
    depthWrite: false
  })
};

function box(w, h, d, mat, x = 0, y = 0, z = 0, rx = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (rx) m.rotation.x = rx;
  return m;
}

function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, rotX = Math.PI / 2, segs = 14) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), mat);
  m.position.set(x, y, z);
  m.rotation.x = rotX;
  return m;
}

// ============================================================================
// 2. 3D WEAPON BUILDER (COMPLETE CS 1.6 FIRST-PERSON & THIRD-PERSON ARSENAL)
// ============================================================================
export function buildWeaponMesh(weaponId, team = 'CT', isFirstPerson = true) {
  const g = new THREE.Group();
  const sleeve = team === 'T' ? sharedMats.sleeveT : sharedMats.sleeveCt;

  if (isFirstPerson) {
    if (weaponId === 'elite') {
      // Symmetrical dual-wield arms for .40 Dual Elites!
      const rArm = cyl(0.035, 0.041, 0.24, sleeve, 0.07, -0.10, 0.22, Math.PI / 2 + 0.16, 12);
      const rGlove = box(0.062, 0.062, 0.13, sharedMats.glove, 0.07, -0.078, 0.06, 0.16);
      const lArm = cyl(0.035, 0.041, 0.24, sleeve, -0.26, -0.10, 0.22, Math.PI / 2 + 0.16, 12);
      const lGlove = box(0.062, 0.062, 0.13, sharedMats.glove, -0.26, -0.078, 0.06, 0.16);
      g.add(rArm, rGlove, lArm, lGlove);
    } else if (weaponId === 'shield') {
      const lArm = cyl(0.038, 0.044, 0.26, sleeve, -0.18, -0.08, 0.12, Math.PI / 2 + 0.1, 12);
      const lGlove = box(0.068, 0.068, 0.14, sharedMats.glove, -0.18, -0.06, -0.04, 0.1);
      g.add(lArm, lGlove);
    } else {
      const rightForearm = cyl(0.036, 0.042, 0.24, sleeve, 0.035, -0.10, 0.23, Math.PI / 2 + 0.18, 12);
      const rightGlove = box(0.064, 0.064, 0.13, sharedMats.glove, 0.03, -0.08, 0.07, 0.18);
      const leftForearm = cyl(0.034, 0.040, 0.25, sleeve, -0.075, -0.095, 0.05, Math.PI / 2 + 0.14, 12);
      leftForearm.rotation.y = 0.26;
      const leftGlove = box(0.060, 0.060, 0.14, sharedMats.glove, -0.04, -0.072, -0.11, 0.14);
      leftGlove.rotation.y = 0.26;
      g.add(rightForearm, rightGlove, leftForearm, leftGlove);
    }
  }

  let muzzleX = 0;
  let muzzleY = 0.016;
  let muzzleZ = -0.55;
  let ejectX = 0.032;
  let ejectY = 0.022;
  let ejectZ = -0.09;
  let flashScale = 1.0;
  let isSilenced = false;
  let hasSideVents = false;
  let twoHanded = false;

  switch (weaponId) {
    // --- ASSAULT RIFLES ---
    case 'ak47': {
      twoHanded = true;
      hasSideVents = true;
      flashScale = 1.18;
      g.add(box(0.052, 0.076, 0.34, sharedMats.gunMetal, 0, 0, -0.08));
      g.add(box(0.048, 0.062, 0.22, sharedMats.akWood, 0, -0.004, -0.34));
      g.add(box(0.044, 0.082, 0.22, sharedMats.akWood, 0, -0.032, 0.18, -0.20));
      g.add(cyl(0.012, 0.014, 0.34, sharedMats.darkSteel, 0, 0.012, -0.58));
      g.add(cyl(0.007, 0.007, 0.012, sharedMats.boreBlack, 0, 0.012, -0.751));
      g.add(cyl(0.010, 0.010, 0.24, sharedMats.gunMetal, 0, 0.035, -0.46));
      g.add(box(0.008, 0.036, 0.022, sharedMats.darkSteel, 0, 0.039, -0.71));
      g.add(box(0.038, 0.185, 0.066, sharedMats.darkSteel, 0, -0.122, -0.16, 0.35));
      g.add(box(0.036, 0.11, 0.045, sharedMats.akWood, 0, -0.08, 0.03, -0.24));
      muzzleY = 0.012;
      muzzleZ = -0.756;
      ejectZ = -0.10;
      break;
    }
    case 'galil': {
      twoHanded = true;
      hasSideVents = true;
      flashScale = 1.08;
      g.add(box(0.052, 0.074, 0.33, sharedMats.gunMetal, 0, 0, -0.08));
      g.add(box(0.052, 0.066, 0.23, sharedMats.darkSteel, 0, -0.002, -0.35));
      g.add(cyl(0.009, 0.009, 0.22, sharedMats.darkSteel, 0, 0.015, 0.19));
      g.add(cyl(0.009, 0.009, 0.22, sharedMats.darkSteel, 0, -0.032, 0.19));
      g.add(box(0.036, 0.092, 0.024, sharedMats.darkSteel, 0, -0.01, 0.30));
      g.add(cyl(0.012, 0.013, 0.30, sharedMats.gunMetal, 0, 0.012, -0.60));
      g.add(cyl(0.007, 0.007, 0.012, sharedMats.boreBlack, 0, 0.012, -0.751));
      g.add(box(0.038, 0.20, 0.064, sharedMats.darkSteel, 0, -0.13, -0.16, 0.30));
      g.add(box(0.035, 0.11, 0.044, sharedMats.darkSteel, 0, -0.08, 0.03, -0.22));
      muzzleY = 0.012;
      muzzleZ = -0.756;
      ejectZ = -0.10;
      break;
    }
    case 'famas': {
      twoHanded = true;
      hasSideVents = true;
      flashScale = 1.02;
      g.add(box(0.054, 0.085, 0.48, sharedMats.darkSteel, 0, -0.004, -0.05));
      g.add(box(0.034, 0.024, 0.36, sharedMats.gunMetal, 0, 0.074, -0.08));
      g.add(box(0.034, 0.045, 0.04, sharedMats.darkSteel, 0, 0.050, -0.24));
      g.add(box(0.034, 0.045, 0.04, sharedMats.darkSteel, 0, 0.050, 0.08));
      g.add(cyl(0.012, 0.013, 0.22, sharedMats.gunMetal, 0, 0.010, -0.39));
      g.add(cyl(0.007, 0.007, 0.012, sharedMats.boreBlack, 0, 0.010, -0.501));
      g.add(box(0.036, 0.16, 0.060, sharedMats.gunMetal, 0, -0.11, 0.13, 0.08));
      g.add(box(0.036, 0.11, 0.045, sharedMats.darkSteel, 0, -0.08, -0.03, -0.20));
      muzzleY = 0.010;
      muzzleZ = -0.506;
      ejectZ = 0.10;
      break;
    }
    case 'm4a1s': {
      twoHanded = true;
      isSilenced = true;
      flashScale = 0.42;
      g.add(box(0.054, 0.082, 0.33, sharedMats.gunMetal, 0, 0, -0.07));
      g.add(box(0.026, 0.024, 0.19, sharedMats.darkSteel, 0, 0.053, -0.06));
      g.add(cyl(0.025, 0.025, 0.24, sharedMats.darkSteel, 0, 0.006, -0.35));
      g.add(cyl(0.013, 0.013, 0.15, sharedMats.gunMetal, 0, 0.006, -0.52));
      g.add(cyl(0.021, 0.021, 0.25, sharedMats.darkSteel, 0, 0.006, -0.71));
      g.add(cyl(0.008, 0.008, 0.012, sharedMats.boreBlack, 0, 0.006, -0.836));
      g.add(box(0.045, 0.090, 0.20, sharedMats.darkSteel, 0, -0.01, 0.18));
      g.add(box(0.036, 0.16, 0.062, sharedMats.gunMetal, 0, -0.11, -0.13, 0.14));
      muzzleY = 0.006;
      muzzleZ = -0.842;
      ejectZ = -0.08;
      break;
    }
    case 'sg552': {
      twoHanded = true;
      hasSideVents = true;
      flashScale = 1.05;
      g.add(box(0.054, 0.078, 0.34, sharedMats.gunMetal, 0, 0, -0.07));
      g.add(box(0.050, 0.064, 0.23, sharedMats.olivePoly, 0, 0.002, -0.35));
      g.add(box(0.042, 0.084, 0.21, sharedMats.olivePoly, 0, -0.015, 0.19));
      g.add(cyl(0.012, 0.013, 0.22, sharedMats.darkSteel, 0, 0.010, -0.56));
      g.add(cyl(0.007, 0.007, 0.012, sharedMats.boreBlack, 0, 0.010, -0.671));
      g.add(cyl(0.020, 0.018, 0.16, sharedMats.darkSteel, 0, 0.066, -0.07));
      g.add(box(0.036, 0.165, 0.062, sharedMats.amberMag, 0, -0.115, -0.15, 0.22));
      g.add(box(0.036, 0.11, 0.044, sharedMats.olivePoly, 0, -0.08, 0.03, -0.22));
      muzzleY = 0.010;
      muzzleZ = -0.676;
      ejectZ = -0.09;
      break;
    }
    case 'aug': {
      twoHanded = true;
      hasSideVents = true;
      flashScale = 1.02;
      g.add(box(0.054, 0.092, 0.48, sharedMats.olivePoly, 0, -0.008, -0.04));
      g.add(cyl(0.013, 0.014, 0.26, sharedMats.darkSteel, 0, 0.016, -0.40));
      g.add(cyl(0.007, 0.007, 0.012, sharedMats.boreBlack, 0, 0.016, -0.531));
      g.add(cyl(0.019, 0.019, 0.22, sharedMats.darkSteel, 0, 0.068, -0.08));
      g.add(box(0.026, 0.095, 0.030, sharedMats.darkSteel, 0, -0.082, -0.24, 0.12));
      g.add(box(0.036, 0.16, 0.062, sharedMats.amberMag, 0, -0.11, 0.14, 0.14));
      g.add(box(0.036, 0.11, 0.044, sharedMats.olivePoly, 0, -0.08, -0.04, -0.18));
      muzzleY = 0.016;
      muzzleZ = -0.536;
      ejectZ = 0.12;
      break;
    }

    // --- SNIPER & AUTO-SNIPER RIFLES ---
    case 'awp':
    case 'ssg08':
    case 'sg550':
    case 'g3sg1': {
      twoHanded = true;
      hasSideVents = true;
      flashScale = weaponId === 'awp' ? 1.52 : 1.24;
      const stockMat = weaponId === 'awp'
        ? sharedMats.awpGreen
        : weaponId === 'g3sg1'
          ? sharedMats.tanPoly
          : weaponId === 'sg550'
            ? sharedMats.gunMetal
            : sharedMats.darkSteel;
      g.add(box(0.058, 0.086, 0.54, stockMat, 0, -0.015, -0.08));
      g.add(box(0.050, 0.10, 0.24, stockMat, 0, -0.025, 0.28));
      g.add(cyl(0.014, 0.017, 0.54, sharedMats.gunMetal, 0, 0.022, -0.61));
      g.add(box(0.036, 0.034, 0.056, sharedMats.darkSteel, 0, 0.022, -0.89));
      g.add(cyl(0.009, 0.009, 0.012, sharedMats.boreBlack, 0, 0.022, -0.919));
      g.add(cyl(0.021, 0.021, 0.29, sharedMats.darkSteel, 0, 0.080, -0.11));
      g.add(cyl(0.030, 0.023, 0.07, sharedMats.darkSteel, 0, 0.080, -0.28));
      g.add(cyl(0.025, 0.021, 0.06, sharedMats.darkSteel, 0, 0.080, 0.05));
      if (weaponId === 'sg550' || weaponId === 'g3sg1') {
        g.add(box(0.038, 0.15, 0.068, sharedMats.darkSteel, 0, -0.11, -0.14, 0.06));
        g.add(cyl(0.007, 0.007, 0.22, sharedMats.darkSteel, -0.022, -0.035, -0.44));
        g.add(cyl(0.007, 0.007, 0.22, sharedMats.darkSteel, 0.022, -0.035, -0.44));
      }
      muzzleY = 0.022;
      muzzleZ = -0.924;
      ejectZ = -0.12;
      break;
    }

    // --- SHOTGUNS ---
    case 'm3':
    case 'xm1014': {
      twoHanded = true;
      hasSideVents = true;
      flashScale = 1.42;
      const isPump = weaponId === 'm3';
      const furnMat = isPump ? sharedMats.akWood : sharedMats.darkSteel;
      g.add(box(0.052, 0.074, 0.30, sharedMats.gunMetal, 0, 0.004, -0.06));
      g.add(box(0.044, 0.092, 0.25, furnMat, 0, -0.030, 0.20, -0.20));
      g.add(cyl(0.015, 0.016, 0.50, sharedMats.darkSteel, 0, 0.024, -0.46));
      g.add(cyl(0.011, 0.011, 0.012, sharedMats.boreBlack, 0, 0.024, -0.711));
      g.add(cyl(0.013, 0.013, 0.43, sharedMats.gunMetal, 0, -0.006, -0.42));
      g.add(cyl(0.024, 0.024, 0.21, furnMat, 0, -0.006, -0.36));
      if (!isPump) {
        g.add(box(0.036, 0.105, 0.044, sharedMats.darkSteel, 0, -0.078, 0.04, -0.22));
      }
      muzzleY = 0.024;
      muzzleZ = -0.716;
      ejectZ = -0.08;
      break;
    }

    // --- MACHINE GUN ---
    case 'm249': {
      twoHanded = true;
      hasSideVents = true;
      flashScale = 1.30;
      g.add(box(0.068, 0.096, 0.42, sharedMats.gunMetal, 0, 0.006, -0.09));
      g.add(box(0.062, 0.078, 0.24, sharedMats.darkSteel, 0, 0.008, -0.41));
      g.add(cyl(0.015, 0.017, 0.32, sharedMats.darkSteel, 0, 0.020, -0.66));
      g.add(cyl(0.009, 0.009, 0.012, sharedMats.boreBlack, 0, 0.020, -0.821));
      g.add(box(0.052, 0.096, 0.22, sharedMats.darkSteel, 0, -0.015, 0.22));
      g.add(box(0.115, 0.135, 0.13, sharedMats.olivePoly, -0.015, -0.105, -0.14));
      g.add(box(0.055, 0.065, 0.045, sharedMats.brass, -0.038, -0.02, -0.14, 0, 0));
      g.add(box(0.038, 0.11, 0.046, sharedMats.darkSteel, 0, -0.085, 0.04, -0.20));
      muzzleY = 0.020;
      muzzleZ = -0.826;
      ejectX = 0.040;
      ejectZ = -0.12;
      break;
    }

    // --- SUB-MACHINE GUNS (SMGs) ---
    case 'mac10': {
      flashScale = 0.90;
      g.add(box(0.048, 0.072, 0.23, sharedMats.darkSteel, 0, 0.018, -0.11));
      g.add(cyl(0.013, 0.014, 0.08, sharedMats.gunMetal, 0, 0.018, -0.26));
      g.add(cyl(0.008, 0.008, 0.012, sharedMats.boreBlack, 0, 0.018, -0.301));
      g.add(box(0.034, 0.185, 0.044, sharedMats.darkSteel, 0, -0.085, -0.04, -0.08));
      g.add(box(0.018, 0.055, 0.012, sharedMats.tanPoly, 0, -0.038, -0.21));
      muzzleY = 0.018;
      muzzleZ = -0.306;
      ejectZ = -0.11;
      break;
    }
    case 'tmp': {
      twoHanded = true;
      isSilenced = true;
      flashScale = 0.36;
      g.add(box(0.046, 0.066, 0.24, sharedMats.darkSteel, 0, 0.016, -0.11));
      g.add(cyl(0.021, 0.021, 0.20, sharedMats.gunMetal, 0, 0.016, -0.33));
      g.add(cyl(0.008, 0.008, 0.012, sharedMats.boreBlack, 0, 0.016, -0.431));
      g.add(box(0.032, 0.155, 0.042, sharedMats.darkSteel, 0, -0.078, -0.04, -0.10));
      g.add(box(0.026, 0.085, 0.030, sharedMats.darkSteel, 0, -0.048, -0.19));
      muzzleY = 0.016;
      muzzleZ = -0.436;
      ejectZ = -0.10;
      break;
    }
    case 'mp5':
    case 'mp9': {
      twoHanded = true;
      flashScale = 0.88;
      g.add(box(0.050, 0.076, 0.30, sharedMats.gunMetal, 0, 0.006, -0.10));
      g.add(cyl(0.023, 0.023, 0.18, sharedMats.darkSteel, 0, 0.004, -0.33));
      g.add(cyl(0.012, 0.012, 0.10, sharedMats.gunMetal, 0, 0.008, -0.46));
      g.add(cyl(0.007, 0.007, 0.012, sharedMats.boreBlack, 0, 0.008, -0.511));
      g.add(box(0.028, 0.17, 0.042, sharedMats.darkSteel, 0, -0.105, -0.15, 0.26));
      g.add(box(0.038, 0.075, 0.18, sharedMats.darkSteel, 0, -0.01, 0.13));
      muzzleY = 0.008;
      muzzleZ = -0.516;
      ejectZ = -0.11;
      break;
    }
    case 'ump45': {
      twoHanded = true;
      flashScale = 0.94;
      g.add(box(0.054, 0.082, 0.33, sharedMats.darkSteel, 0, 0.006, -0.11));
      g.add(cyl(0.013, 0.013, 0.13, sharedMats.gunMetal, 0, 0.006, -0.33));
      g.add(cyl(0.008, 0.008, 0.012, sharedMats.boreBlack, 0, 0.006, -0.396));
      g.add(box(0.032, 0.185, 0.046, sharedMats.gunMetal, 0, -0.115, -0.15, 0.04));
      g.add(box(0.036, 0.072, 0.19, sharedMats.darkSteel, 0, -0.008, 0.14));
      muzzleY = 0.006;
      muzzleZ = -0.402;
      ejectZ = -0.11;
      break;
    }
    case 'p90': {
      twoHanded = true;
      flashScale = 0.90;
      g.add(box(0.056, 0.095, 0.42, sharedMats.darkSteel, 0, -0.012, -0.06));
      g.add(box(0.048, 0.028, 0.28, sharedMats.amberMag, 0, 0.050, -0.07));
      g.add(box(0.038, 0.032, 0.11, sharedMats.gunMetal, 0, 0.080, -0.13));
      g.add(cyl(0.011, 0.012, 0.08, sharedMats.gunMetal, 0, 0.008, -0.30));
      g.add(cyl(0.006, 0.006, 0.012, sharedMats.boreBlack, 0, 0.008, -0.341));
      muzzleY = 0.008;
      muzzleZ = -0.346;
      ejectX = 0.00;
      ejectY = -0.06;
      ejectZ = 0.06;
      break;
    }

    // --- PISTOLS ---
    case 'deagle': {
      hasSideVents = true;
      flashScale = 1.32;
      g.add(box(0.046, 0.064, 0.26, sharedMats.chrome, 0, 0.016, -0.14));
      g.add(cyl(0.012, 0.012, 0.018, sharedMats.darkSteel, 0, 0.024, -0.273));
      g.add(cyl(0.009, 0.009, 0.010, sharedMats.boreBlack, 0, 0.024, -0.279));
      g.add(box(0.040, 0.115, 0.052, sharedMats.darkSteel, 0, -0.06, -0.03, -0.22));
      muzzleY = 0.024;
      muzzleZ = -0.284;
      ejectX = 0.026;
      ejectY = 0.038;
      ejectZ = -0.13;
      break;
    }
    case 'elite': {
      flashScale = 0.86;
      const rightX = isFirstPerson ? 0.07 : 0.0;
      g.add(box(0.038, 0.054, 0.23, sharedMats.chrome, rightX, 0.014, -0.12));
      g.add(cyl(0.010, 0.010, 0.06, sharedMats.darkSteel, rightX, 0.020, -0.25));
      g.add(cyl(0.006, 0.006, 0.010, sharedMats.boreBlack, rightX, 0.020, -0.279));
      g.add(box(0.035, 0.108, 0.046, sharedMats.darkSteel, rightX, -0.058, -0.03, -0.20));
      if (isFirstPerson) {
        const leftX = -0.26;
        g.add(box(0.038, 0.054, 0.23, sharedMats.gunMetal, leftX, 0.014, -0.12));
        g.add(cyl(0.010, 0.010, 0.06, sharedMats.chrome, leftX, 0.020, -0.25));
        g.add(cyl(0.006, 0.006, 0.010, sharedMats.boreBlack, leftX, 0.020, -0.279));
        g.add(box(0.035, 0.108, 0.046, sharedMats.darkSteel, leftX, -0.058, -0.03, -0.20));
      }
      muzzleX = rightX;
      muzzleY = 0.020;
      muzzleZ = -0.285;
      ejectX = rightX + 0.022;
      ejectY = 0.036;
      ejectZ = -0.12;
      break;
    }
    case 'p228':
    case 'fiveseven':
    case 'usps':
    case 'glock': {
      const silenced = weaponId === 'usps';
      isSilenced = silenced;
      flashScale = silenced ? 0.38 : 0.82;
      const slideMat = silenced
        ? sharedMats.chrome
        : weaponId === 'fiveseven'
          ? sharedMats.olivePoly
          : sharedMats.gunMetal;
      const slideLen = weaponId === 'p228' ? 0.19 : (weaponId === 'fiveseven' ? 0.22 : 0.21);
      g.add(box(0.039, 0.053, slideLen, slideMat, 0, 0.012, -0.11));
      g.add(box(0.036, 0.105, 0.046, sharedMats.darkSteel, 0, -0.058, -0.03, -0.2));
      if (silenced) {
        g.add(cyl(0.017, 0.017, 0.19, sharedMats.darkSteel, 0, 0.014, -0.30));
        g.add(cyl(0.007, 0.007, 0.010, sharedMats.boreBlack, 0, 0.014, -0.395));
        muzzleY = 0.014;
        muzzleZ = -0.400;
      } else {
        const tipZ = -0.11 - slideLen * 0.5;
        g.add(cyl(0.009, 0.009, 0.016, sharedMats.darkSteel, 0, 0.020, tipZ - 0.004));
        g.add(cyl(0.006, 0.006, 0.010, sharedMats.boreBlack, 0, 0.020, tipZ - 0.009));
        muzzleY = 0.020;
        muzzleZ = tipZ - 0.014;
      }
      ejectX = 0.022;
      ejectY = 0.034;
      ejectZ = -0.11;
      break;
    }

    // --- CT TACTICAL BALLISTIC SHIELD ---
    case 'shield': {
      if (isFirstPerson) {
        const sh = new THREE.Group();
        sh.position.set(-0.18, 0.03, -0.24);
        sh.rotation.y = 0.20;
        sh.add(box(0.46, 0.18, 0.026, sharedMats.shieldBody, 0, 0.22, 0));
        sh.add(box(0.46, 0.34, 0.026, sharedMats.shieldBody, 0, -0.18, 0));
        sh.add(box(0.07, 0.16, 0.026, sharedMats.shieldBody, -0.195, 0.06, 0));
        sh.add(box(0.07, 0.16, 0.026, sharedMats.shieldBody, 0.195, 0.06, 0));
        sh.add(box(0.32, 0.16, 0.014, sharedMats.shieldGlass, 0, 0.06, 0));
        sh.add(box(0.36, 0.016, 0.032, sharedMats.ctBand, 0, -0.06, -0.005));
        g.add(sh);
      } else {
        const sh = new THREE.Group();
        sh.position.set(0.06, 0.10, -0.24);
        sh.add(box(0.56, 0.24, 0.035, sharedMats.shieldBody, 0, 0.34, 0));
        sh.add(box(0.56, 0.56, 0.035, sharedMats.shieldBody, 0, -0.22, 0));
        sh.add(box(0.09, 0.18, 0.035, sharedMats.shieldBody, -0.235, 0.14, 0));
        sh.add(box(0.09, 0.18, 0.035, sharedMats.shieldBody, 0.235, 0.14, 0));
        sh.add(box(0.38, 0.18, 0.018, sharedMats.shieldGlass, 0, 0.14, 0));
        sh.add(box(0.42, 0.03, 0.042, sharedMats.ctBand, 0, -0.04, -0.005));
        g.add(sh);
      }
      muzzleZ = -0.32;
      break;
    }

    // --- C4, GRENADES & KNIFE ---
    case 'c4': {
      g.add(box(0.18, 0.08, 0.24, sharedMats.c4Body, 0, -0.01, -0.16, 0.25));
      g.add(box(0.08, 0.012, 0.048, sharedMats.c4Screen, 0.02, 0.036, -0.20, 0.25));
      g.add(box(0.018, 0.018, 0.018, sharedMats.c4Led, -0.05, 0.038, -0.21));
      muzzleZ = -0.25;
      break;
    }
    case 'he':
    case 'flash':
    case 'smoke': {
      const col = weaponId === 'he' ? 0x456336 : (weaponId === 'flash' ? 0x929ea8 : 0x5c686e);
      const gm = new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.25 });
      g.add(cyl(0.038, 0.038, 0.13, gm, 0, 0.01, -0.16, 0, 12));
      g.add(box(0.020, 0.035, 0.025, sharedMats.chrome, 0, 0.085, -0.16));
      muzzleZ = -0.20;
      break;
    }
    case 'knife':
    default: {
      g.add(box(0.028, 0.036, 0.12, sharedMats.darkSteel, 0.02, -0.02, -0.08, 0.32));
      g.add(box(0.050, 0.015, 0.016, sharedMats.chrome, 0.02, 0.00, -0.14, 0.32));
      g.add(box(0.008, 0.040, 0.21, sharedMats.chrome, 0.02, 0.025, -0.24, 0.32));
      muzzleZ = -0.34;
      break;
    }
  }

  // 3D Volumetric Multi-Plane Additive Muzzle Blast Rig anchored strictly at barrel crown
  const flash = new THREE.Group();
  const coronaMat = new THREE.MeshBasicMaterial({
    map: muzzleCoronaTex,
    color: isSilenced ? 0x9bb8d4 : 0xffe8b0,
    transparent: true,
    opacity: isSilenced ? 0.34 : 0.95,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const jetMat = new THREE.MeshBasicMaterial({
    map: muzzleJetTex,
    color: isSilenced ? 0x8da8c4 : 0xffbe62,
    transparent: true,
    opacity: isSilenced ? 0.28 : 0.92,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  const coronaSize = 0.14 * flashScale;
  const coronaMesh = new THREE.Mesh(new THREE.PlaneGeometry(coronaSize, coronaSize), coronaMat);
  coronaMesh.position.z = -0.006;
  flash.add(coronaMesh);

  // Crossed axial propellant flame plumes projecting forward along -Z out of the barrel mouth
  const jetGroup = new THREE.Group();
  const jetLen = 0.25 * flashScale;
  const jetThick = 0.12 * flashScale;
  const jetGeo = new THREE.PlaneGeometry(jetLen, jetThick);
  const jetVert = new THREE.Mesh(jetGeo, jetMat);
  jetVert.rotation.y = Math.PI * 0.5; // u=0 at barrel mouth (z~0), u=1 shooting forward (-Z)
  jetVert.position.z = -jetLen * 0.44;
  jetGroup.add(jetVert);

  const jetHorizWrap = new THREE.Group();
  jetHorizWrap.rotation.z = Math.PI * 0.5;
  jetHorizWrap.add(jetVert.clone());
  jetGroup.add(jetHorizWrap);

  // Side compensator / muzzle-brake gas vents for high-pressure rifles, shotguns, LMG & .50 Deagle
  if (hasSideVents && !isSilenced) {
    const ventGeo = new THREE.PlaneGeometry(jetLen * 0.58, jetThick * 0.68);
    for (const side of [-1, 1]) {
      const vent = new THREE.Mesh(ventGeo, jetMat);
      vent.rotation.y = Math.PI * 0.5 - side * 0.88;
      vent.position.set(side * jetLen * 0.20, 0.004, -jetLen * 0.14);
      jetGroup.add(vent);
    }
  }
  flash.add(jetGroup);

  flash.position.set(muzzleX, muzzleY, muzzleZ);
  flash.visible = false;
  flash.userData = {
    coronaMesh,
    jetGroup,
    coronaMat,
    jetMat,
    baseScale: flashScale,
    isSilenced,
    maxCoronaOpacity: isSilenced ? 0.34 : 0.96,
    maxJetOpacity: isSilenced ? 0.28 : 0.92
  };
  g.add(flash);

  // Ejection port anchor for spinning brass shell casings
  const ejectPort = new THREE.Object3D();
  ejectPort.position.set(ejectX, ejectY, ejectZ);
  g.add(ejectPort);

  g.userData.muzzleFlash = flash;
  g.userData.muzzlePos = new THREE.Vector3(muzzleX, muzzleY, muzzleZ);
  g.userData.muzzleRightX = isFirstPerson && weaponId === 'elite' ? 0.07 : muzzleX;
  g.userData.muzzleLeftX = isFirstPerson && weaponId === 'elite' ? -0.26 : muzzleX;
  g.userData.ejectPort = ejectPort;
  g.userData.isSilenced = isSilenced;
  g.userData.flashScale = flashScale;
  g.userData.twoHanded = twoHanded;
  return g;
}

// ============================================================================
// 3. ZERO-WOBBLE SKELETAL CLIP SANITIZATION, GROUNDING & RETARGETING
// ============================================================================
const TARGET_STAND_HEIGHT = 1.78;
const LEG_ONLY_RE = /^(LeftUpLeg|RightUpLeg|LeftLeg|RightLeg|LeftFoot|RightFoot|LeftToeBase|RightToeBase)$/;
const UPPER_ARMS_RE = /^(Spine1|Spine2|LeftShoulder|RightShoulder|LeftArm|RightArm|LeftForeArm|RightForeArm|LeftHand|RightHand|LeftHand.*|RightHand.*)$/;

const BONE_MAP = {
  hips: 'Hips',
  spine: 'Spine',
  spine1: 'Spine1',
  spine2: 'Spine2',
  neck: 'Neck',
  head: 'Head',
  headTop: 'HeadTop_End',
  lArm: 'LeftArm',
  rArm: 'RightArm',
  lFore: 'LeftForeArm',
  rFore: 'RightForeArm',
  lHand: 'LeftHand',
  rHand: 'RightHand',
  lHandTip: 'LeftHandMiddle4',
  rHandTip: 'RightHandMiddle4',
  lFoot: 'LeftFoot',
  rFoot: 'RightFoot',
  lToe: 'LeftToeBase',
  rToe: 'RightToeBase'
};

function boneKey(name = '') {
  return name.replace(/^mixamorig:?/, '').replace(/_\d+$/, '');
}

function trackBoneKey(trackName) {
  const dot = trackName.lastIndexOf('.');
  return boneKey(dot >= 0 ? trackName.slice(0, dot) : trackName);
}

function findRigBones(root) {
  const out = {};
  const wanted = new Map(Object.entries(BONE_MAP).map(([alias, key]) => [key, alias]));
  root.traverse((obj) => {
    if (obj.isBone) {
      const alias = wanted.get(boneKey(obj.name));
      if (alias && !out[alias]) out[alias] = obj;
    }
  });
  return out;
}

// 1. Resample interior [trimStart .. duration - trimEnd] to strip corrupt FBX t=0 / t=end boundary snaps,
//    close cyclic loops seamlessly, and dampen excessive Hips quaternion sway so characters NEVER wobble!
function polishFullBodyClip(srcClip, { trimStart = 0, trimEnd = 0, seamlessLoop = false, hipDamp = 0.55 } = {}) {
  if (!srcClip) return null;
  const t0 = Math.max(0, trimStart);
  const t1 = Math.max(t0 + 0.05, srcClip.duration - Math.max(0, trimEnd));
  const dur = t1 - t0;
  const needsTrim = t0 > 1e-4 || trimEnd > 1e-4;
  const steps = Math.max(8, Math.round(dur * 30));
  const outTimes = needsTrim
    ? Float32Array.from({ length: steps + 1 }, (_, i) => (dur * i) / steps)
    : null;

  const newTracks = [];
  const qA = new THREE.Quaternion();
  const qB = new THREE.Quaternion();
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();

  for (const srcTrack of srcClip.tracks) {
    const isQuat = srcTrack.name.endsWith('.quaternion');
    const isPos = srcTrack.name.endsWith('.position');
    let track;

    if (needsTrim && (isQuat || isPos)) {
      const size = srcTrack.getValueSize();
      const interp = srcTrack.createInterpolant();
      const vals = new Float32Array((steps + 1) * size);
      for (let i = 0; i <= steps; i++) {
        const sample = interp.evaluate(t0 + outTimes[i]);
        if (isQuat) {
          qA.fromArray(sample, 0).normalize();
          qA.toArray(vals, i * 4);
        } else {
          vals[i * 3] = sample[0];
          vals[i * 3 + 1] = sample[1];
          vals[i * 3 + 2] = sample[2];
        }
      }
      if (seamlessLoop && steps >= 4) {
        // Smooth 2-frame cyclic closure into frame 0 so loops never click at the seam
        if (isQuat) {
          qB.fromArray(vals, 0);
          for (const [idx, alpha] of [[steps - 2, 0.33], [steps - 1, 0.67], [steps, 1.0]]) {
            qA.fromArray(vals, idx * 4);
            if (qA.dot(qB) < 0) qA.set(-qA.x, -qA.y, -qA.z, -qA.w);
            qA.slerp(qB, alpha).toArray(vals, idx * 4);
          }
        } else {
          vB.fromArray(vals, 0);
          for (const [idx, alpha] of [[steps - 2, 0.33], [steps - 1, 0.67], [steps, 1.0]]) {
            vA.fromArray(vals, idx * 3).lerp(vB, alpha).toArray(vals, idx * 3);
          }
        }
      }
      track = isQuat
        ? new THREE.QuaternionKeyframeTrack(srcTrack.name, outTimes.slice(), vals)
        : new THREE.VectorKeyframeTrack(srcTrack.name, outTimes.slice(), vals);
    } else {
      track = srcTrack.clone();
    }

    // Dampen excessive Hips quaternion yaw/roll sway toward the clip's average Hips orientation
    if (hipDamp > 0 && isQuat && trackBoneKey(track.name) === 'Hips') {
      const { values } = track;
      const n = track.times.length;
      if (n >= 2) {
        const meanQ = new THREE.Quaternion(0, 0, 0, 0);
        const firstQ = new THREE.Quaternion().fromArray(values, 0);
        for (let i = 0; i < n; i++) {
          qA.fromArray(values, i * 4);
          if (qA.dot(firstQ) < 0) qA.set(-qA.x, -qA.y, -qA.z, -qA.w);
          meanQ.x += qA.x;
          meanQ.y += qA.y;
          meanQ.z += qA.z;
          meanQ.w += qA.w;
        }
        meanQ.normalize();
        for (let i = 0; i < n; i++) {
          qA.fromArray(values, i * 4);
          if (qA.dot(meanQ) < 0) qA.set(-qA.x, -qA.y, -qA.z, -qA.w);
          qA.slerp(meanQ, hipDamp);
          qA.toArray(values, i * 4);
        }
      }
    }

    newTracks.push(track);
  }

  return new THREE.AnimationClip(srcClip.name, needsTrim ? dur : srcClip.duration, newTracks);
}

// Split a grounded full-body clip into unified Torso (Hips + Spine..Hands) & Legs (LeftUpLeg..ToeBase)
function splitClipTorsoAndLegs(fullClip) {
  if (!fullClip) return { torso: null, legs: null };
  const torsoTracks = [];
  const legTracks = [];
  for (const t of fullClip.tracks) {
    if (LEG_ONLY_RE.test(trackBoneKey(t.name))) {
      legTracks.push(t.clone());
    } else {
      torsoTracks.push(t.clone());
    }
  }
  return {
    torso: new THREE.AnimationClip(`${fullClip.name}_torso`, fullClip.duration, torsoTracks),
    legs: new THREE.AnimationClip(`${fullClip.name}_legs`, fullClip.duration, legTracks)
  };
}

// Extract ONLY leg tracks (LeftUpLeg..ToeBase) — leaves Hips & Spine 100% untouched so zero waist conflict!
function extractLegOnlyClip(srcClip, newName, startSec = 0, endSec = null) {
  if (!srcClip) return null;
  const t0 = startSec;
  const t1 = endSec !== null ? Math.min(srcClip.duration, endSec) : srcClip.duration;
  const dur = Math.max(0.05, t1 - t0);
  const steps = Math.max(8, Math.round(dur * 30));
  const outTimes = Float32Array.from({ length: steps + 1 }, (_, i) => (dur * i) / steps);

  const tracks = [];
  for (const t of srcClip.tracks) {
    if (!t.name.endsWith('.quaternion')) continue;
    const key = trackBoneKey(t.name);
    if (!LEG_ONLY_RE.test(key)) continue;

    const interp = t.createInterpolant();
    const vals = new Float32Array((steps + 1) * 4);
    const q = new THREE.Quaternion();
    for (let i = 0; i <= steps; i++) {
      const sample = interp.evaluate(t0 + outTimes[i]);
      q.fromArray(sample, 0).normalize();
      q.toArray(vals, i * 4);
    }
    tracks.push(new THREE.QuaternionKeyframeTrack(t.name, outTimes, vals));
  }
  return new THREE.AnimationClip(newName, dur, tracks);
}

// Extract upper-arms/chest one-shot overlay (reload / throw) without touching Hips or lower Spine!
function extractUpperActionClip(srcClip, newName) {
  if (!srcClip) return null;
  const tracks = srcClip.tracks
    .filter((t) => t.name.endsWith('.quaternion') && UPPER_ARMS_RE.test(trackBoneKey(t.name)))
    .map((t) => t.clone());
  return new THREE.AnimationClip(newName, srcClip.duration, tracks);
}

// Shift Hips.position vertically so the lowest planted foot in `clip` matches `refFootY` of `aim_idle`
function groundClipToReference(scene, clip, refFootY) {
  if (!clip) return null;
  const hipsTrack = clip.tracks.find((t) => t.name.endsWith('.position') && trackBoneKey(t.name) === 'Hips');
  if (!hipsTrack) return clip;

  const bones = findRigBones(scene);
  if (!bones.hips?.parent || !bones.lFoot || !bones.rFoot) return clip;

  const saved = [];
  scene.traverse((o) => {
    if (o.isBone) saved.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]);
  });

  const mixer = new THREE.AnimationMixer(scene);
  const act = mixer.clipAction(clip);
  act.reset().play();

  let minFootY = Infinity;
  const v = new THREE.Vector3();
  const samples = 20;
  for (let i = 1; i < samples; i++) {
    mixer.setTime((clip.duration * i) / samples);
    scene.updateMatrixWorld(true);
    minFootY = Math.min(
      minFootY,
      bones.lFoot.getWorldPosition(v).y,
      bones.rFoot.getWorldPosition(v).y
    );
  }
  act.stop();
  mixer.stopAllAction();
  mixer.uncacheRoot(scene);

  for (const [o, p, q, s] of saved) {
    o.position.copy(p);
    o.quaternion.copy(q);
    o.scale.copy(s);
  }
  scene.updateMatrixWorld(true);

  const dy = minFootY - refFootY;
  if (Math.abs(dy) > 1e-4 && Number.isFinite(dy)) {
    const toLocal = new THREE.Matrix3().setFromMatrix4(bones.hips.parent.matrixWorld.clone().invert());
    const deltaLocal = new THREE.Vector3(0, -dy, 0).applyMatrix3(toLocal);
    const vals = hipsTrack.values;
    for (let i = 0; i < vals.length; i += 3) {
      vals[i] += deltaLocal.x;
      vals[i + 1] += deltaLocal.y;
      vals[i + 2] += deltaLocal.z;
    }
  }
  return clip;
}

function retargetMixamoClips(clips, srcScene, dstScene) {
  srcScene.updateMatrixWorld(true);
  dstScene.updateMatrixWorld(true);
  const srcBones = new Map();
  const dstBones = new Map();
  srcScene.traverse((o) => { if (o.isBone && !srcBones.has(boneKey(o.name))) srcBones.set(boneKey(o.name), o); });
  dstScene.traverse((o) => { if (o.isBone && !dstBones.has(boneKey(o.name))) dstBones.set(boneKey(o.name), o); });

  const sh = srcBones.get('Hips');
  const dh = dstBones.get('Hips');
  const sFoot = srcBones.get('LeftFoot');
  const dFoot = dstBones.get('LeftFoot');
  if (!sh || !dh || !sFoot || !dFoot) return clips;

  const wp = (o) => o.getWorldPosition(new THREE.Vector3());
  const legS = Math.max(0.2, wp(sh).y - wp(sFoot).y);
  const legD = Math.max(0.2, wp(dh).y - wp(dFoot).y);
  const k = legD / legS;

  const PsQ = sh.parent.getWorldQuaternion(new THREE.Quaternion());
  const PdQ = dh.parent.getWorldQuaternion(new THREE.Quaternion());
  const convQ = PdQ.clone().invert().multiply(PsQ);
  const Ps = sh.parent.matrixWorld.clone();
  const PdInv = dh.parent.matrixWorld.clone().invert();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();

  return clips.map((clip) => {
    const tracks = [];
    for (const t of clip.tracks) {
      const dot = t.name.lastIndexOf('.');
      const node = t.name.slice(0, dot);
      const prop = t.name.slice(dot + 1);
      const key = boneKey(node);
      const dstBone = dstBones.get(key);
      if (!dstBone) continue;

      if (prop === 'quaternion') {
        const vals = t.values.slice();
        if (key === 'Hips') {
          for (let i = 0; i < vals.length; i += 4) {
            q.fromArray(vals, i).premultiply(convQ).toArray(vals, i);
          }
        }
        tracks.push(new THREE.QuaternionKeyframeTrack(`${dstBone.name}.quaternion`, t.times.slice(), vals));
      } else if (prop === 'position' && key === 'Hips') {
        const vals = t.values.slice();
        for (let i = 0; i < vals.length; i += 3) {
          v.fromArray(vals, i).applyMatrix4(Ps).multiplyScalar(k).applyMatrix4(PdInv).toArray(vals, i);
        }
        tracks.push(new THREE.VectorKeyframeTrack(`${dstBone.name}.position`, t.times.slice(), vals));
      }
    }
    return new THREE.AnimationClip(clip.name, clip.duration, tracks);
  });
}

// Closed-form per-bone world-space bind-delta skeleton retargeting:
// q_dst_local(t) = (Q_dst_bind_parent^-1 * Q_src_bind_parent) * q_src_local(t) * (Q_src_bind_bone^-1 * Q_dst_bind_bone)
// Invariant to cm vs m scale, Z-up vs Y-up rig rotation, and arbitrary local bone roll axes (e.g. Meshy Mixamo vs Mixamo FBX).
function retargetMixamoClipsByBindPose(clips, srcScene, dstScene) {
  srcScene.updateMatrixWorld(true);
  dstScene.updateMatrixWorld(true);

  const srcBones = new Map();
  const dstBones = new Map();
  srcScene.traverse((o) => { if (o.isBone && !srcBones.has(boneKey(o.name))) srcBones.set(boneKey(o.name), o); });
  dstScene.traverse((o) => { if (o.isBone && !dstBones.has(boneKey(o.name))) dstBones.set(boneKey(o.name), o); });

  const sh = srcBones.get('Hips');
  const dh = dstBones.get('Hips');
  const sFoot = srcBones.get('LeftFoot');
  const dFoot = dstBones.get('LeftFoot');
  if (!sh || !dh || !sFoot || !dFoot) return clips;

  const wp = (o) => o.getWorldPosition(new THREE.Vector3());
  const wq = (o) => o.getWorldQuaternion(new THREE.Quaternion());
  const legS = Math.max(0.2, wp(sh).y - wp(sFoot).y);
  const legD = Math.max(0.2, wp(dh).y - wp(dFoot).y);
  const hipScale = legD / legS;

  const srcHipsBindW = wp(sh);
  const dstHipsBindW = wp(dh);
  const Ps = sh.parent.matrixWorld.clone();
  const PdInv = dh.parent.matrixWorld.clone().invert();

  // Precompute constant left/right conjugation quaternions (L_B, R_B) for every matched bone
  const boneMaps = new Map();
  for (const [key, dstBone] of dstBones.entries()) {
    const srcBone = srcBones.get(key);
    if (!srcBone || !srcBone.parent || !dstBone.parent) continue;
    const QsP = wq(srcBone.parent);
    const QsB = wq(srcBone);
    const QdP = wq(dstBone.parent);
    const QdB = wq(dstBone);
    const L = QdP.clone().invert().multiply(QsP);
    const R = QsB.clone().invert().multiply(QdB);
    boneMaps.set(key, { dstBone, L, R });
  }

  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();

  return clips.map((clip) => {
    const tracks = [];
    for (const t of clip.tracks) {
      const dot = t.name.lastIndexOf('.');
      const node = t.name.slice(0, dot);
      const prop = t.name.slice(dot + 1);
      const key = boneKey(node);
      const entry = boneMaps.get(key);
      if (!entry) continue;

      if (prop === 'quaternion') {
        const vals = t.values.slice();
        const { L, R } = entry;
        for (let i = 0; i < vals.length; i += 4) {
          q.fromArray(vals, i).premultiply(L).multiply(R).normalize().toArray(vals, i);
        }
        tracks.push(new THREE.QuaternionKeyframeTrack(`${entry.dstBone.name}.quaternion`, t.times.slice(), vals));
      } else if (prop === 'position' && key === 'Hips') {
        const vals = t.values.slice();
        for (let i = 0; i < vals.length; i += 3) {
          // Preserve exact world displacement from bind Hips scaled proportionally by leg length
          v.fromArray(vals, i).applyMatrix4(Ps).sub(srcHipsBindW).multiplyScalar(hipScale).add(dstHipsBindW).applyMatrix4(PdInv).toArray(vals, i);
        }
        tracks.push(new THREE.VectorKeyframeTrack(`${entry.dstBone.name}.position`, t.times.slice(), vals));
      }
    }
    return new THREE.AnimationClip(clip.name, clip.duration, tracks);
  });
}

function applyCTMaterials(scene) {
  const toRemove = [];
  scene.traverse((o) => {
    if (o.isMesh && /Headphone/i.test(o.material?.name || '')) {
      toRemove.push(o);
    }
  });
  for (const o of toRemove) o.parent?.remove(o);

  scene.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const next = mats.map((orig) => {
      const m = orig.clone();
      const name = m.name || '';
      if (/Head/i.test(name)) {
        m.color.setHex(0xd8e2f0);
      } else if (/Cap/i.test(name)) {
        m.color.setHex(0x3f6496);
      } else if (/Plate|Pads|Puches/i.test(name)) {
        m.color.setHex(0x4b6a94);
      } else {
        m.color.setHex(0x6b96cc);
      }
      m.metalness = Math.min(m.metalness ?? 0.15, 0.24);
      m.roughness = Math.max(m.roughness ?? 0.65, 0.48);
      return m;
    });
    o.material = Array.isArray(o.material) ? next : next[0];
  });
}

function applyTerroristMaterials(scene) {
  const bump = getFabricBumpTexture();
  const palette = {
    Soldier_Clothes:  { color: 0xb99362, roughness: 0.82, metalness: 0.04, bumpScale: 0.012 },
    Soldier_Fabric:   { color: 0x766846, roughness: 0.80, metalness: 0.04, bumpScale: 0.012 },
    Soldier_Armor:    { color: 0x3b2c20, roughness: 0.66, metalness: 0.12, bumpScale: 0.008 },
    Soldier_Elements: { color: 0x2a231d, roughness: 0.62, metalness: 0.18, bumpScale: 0.005 },
    Soldier_Iron:     { color: 0x4b5158, roughness: 0.42, metalness: 0.30, bumpScale: 0 },
    Soldier_Metal:    { color: 0x5c636b, roughness: 0.38, metalness: 0.32, bumpScale: 0 },
    Soldier_Skin:     { color: 0xd49b72, roughness: 0.62, metalness: 0.02, bumpScale: 0 },
    Soldier_Flesh:    { color: 0xc28660, roughness: 0.65, metalness: 0.02, bumpScale: 0 },
    Soldier_Glass:    { color: 0x161215, roughness: 0.18, metalness: 0.28, bumpScale: 0 },
    Soldier_Boots:    { color: 0x251f1a, roughness: 0.74, metalness: 0.08, bumpScale: 0.005 },
    Soldier_Shoes:    { color: 0x2d251e, roughness: 0.76, metalness: 0.06, bumpScale: 0.005 }
  };

  const cache = new Map();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const next = mats.map((orig) => {
      const key = orig.name || 'Soldier_Clothes';
      if (cache.has(key)) return cache.get(key);
      const cfg = palette[key] || palette.Soldier_Clothes;
      const m = new THREE.MeshStandardMaterial({
        name: key,
        color: cfg.color,
        roughness: cfg.roughness,
        metalness: cfg.metalness,
        bumpMap: cfg.bumpScale > 0 ? bump : null,
        bumpScale: cfg.bumpScale || 0
      });
      cache.set(key, m);
      return m;
    });
    o.material = Array.isArray(o.material) ? next : next[0];
  });
}

function measureClipRefFootY(scene, clip) {
  const bones = findRigBones(scene);
  if (!clip || !bones.lFoot || !bones.rFoot) return 0.12;
  const saved = [];
  scene.traverse((o) => {
    if (o.isBone) saved.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]);
  });
  const mixer = new THREE.AnimationMixer(scene);
  const act = mixer.clipAction(clip);
  act.reset().play();
  mixer.setTime(clip.duration * 0.5);
  scene.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  const refY = Math.min(bones.lFoot.getWorldPosition(v).y, bones.rFoot.getWorldPosition(v).y);
  act.stop();
  mixer.stopAllAction();
  mixer.uncacheRoot(scene);
  for (const [o, p, q, s] of saved) {
    o.position.copy(p);
    o.quaternion.copy(q);
    o.scale.copy(s);
  }
  scene.updateMatrixWorld(true);
  return refY;
}

// Blend two full-body clips cleanly (phase-locked slerp for quaternions + lerp for Hips position)
function blendFullBodyClips(clipA, clipB, weightB, newName) {
  if (!clipA) return clipB || null;
  if (!clipB || weightB <= 0.001) return clipA.clone();
  const dur = Math.max(0.05, clipA.duration);
  const steps = Math.max(8, Math.round(dur * 30));
  const outTimes = Float32Array.from({ length: steps + 1 }, (_, i) => (dur * i) / steps);

  const bByKey = new Map();
  for (const t of clipB.tracks) {
    const dot = t.name.lastIndexOf('.');
    const prop = dot >= 0 ? t.name.slice(dot + 1) : '';
    bByKey.set(`${trackBoneKey(t.name)}.${prop}`, t);
  }

  const tracks = [];
  const qA = new THREE.Quaternion();
  const qB = new THREE.Quaternion();
  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();

  for (const tA of clipA.tracks) {
    const isQuat = tA.name.endsWith('.quaternion');
    const isPos = tA.name.endsWith('.position');
    if (!isQuat && !isPos) continue;
    const prop = isQuat ? 'quaternion' : 'position';
    const tB = bByKey.get(`${trackBoneKey(tA.name)}.${prop}`);
    const interpA = tA.createInterpolant();
    const interpB = tB ? tB.createInterpolant() : null;
    const size = isQuat ? 4 : 3;
    const vals = new Float32Array((steps + 1) * size);

    for (let i = 0; i <= steps; i++) {
      const frac = i / steps;
      const sA = interpA.evaluate(frac * clipA.duration);
      const sB = interpB ? interpB.evaluate(frac * clipB.duration) : null;
      if (isQuat) {
        qA.fromArray(sA, 0).normalize();
        if (sB) {
          qB.fromArray(sB, 0).normalize();
          if (qA.dot(qB) < 0) qB.set(-qB.x, -qB.y, -qB.z, -qB.w);
          qA.slerp(qB, weightB);
        }
        qA.toArray(vals, i * 4);
      } else {
        vA.fromArray(sA, 0);
        if (sB) {
          vB.fromArray(sB, 0);
          vA.lerp(vB, weightB);
        }
        vA.toArray(vals, i * 3);
      }
    }
    tracks.push(isQuat
      ? new THREE.QuaternionKeyframeTrack(tA.name, outTimes.slice(), vals)
      : new THREE.VectorKeyframeTrack(tA.name, outTimes.slice(), vals));
  }
  return new THREE.AnimationClip(newName || clipA.name, dur, tracks);
}

// Combine upper-body aim tracks (Hips.quaternion + Spine..Hands) from upperClip with lower-body
// stance/stride tracks (Hips.position + Legs) from lowerClip.
// CRITICAL: Compensates LeftUpLeg/RightUpLeg by (qHipsUpper^-1 * qHipsLower) so legs preserve exact
// world-space semi-crouch bend while Hips/Spine/Head/Arms NEVER inherit downward crouch pitch!
function combineUpperAndLowerClips(upperClip, lowerClip, newName) {
  if (!lowerClip) return upperClip || null;
  if (!upperClip) return lowerClip.clone();
  const dur = Math.max(0.05, lowerClip.duration);
  const steps = Math.max(8, Math.round(dur * 30));
  const outTimes = Float32Array.from({ length: steps + 1 }, (_, i) => (dur * i) / steps);

  const findTrack = (clip, boneName, prop) =>
    clip.tracks.find((t) => t.name.endsWith(`.${prop}`) && trackBoneKey(t.name) === boneName);

  const upperHipsQTrack = findTrack(upperClip, 'Hips', 'quaternion');
  const lowerHipsQTrack = findTrack(lowerClip, 'Hips', 'quaternion');
  const upperHipsInterp = upperHipsQTrack ? upperHipsQTrack.createInterpolant() : null;
  const lowerHipsInterp = lowerHipsQTrack ? lowerHipsQTrack.createInterpolant() : null;

  const qUp = new THREE.Quaternion();
  const qLo = new THREE.Quaternion();
  const qComp = new THREE.Quaternion();
  const qTmp = new THREE.Quaternion();

  const resampleTrack = (srcTrack, srcDur, compensateThigh = false) => {
    const isQuat = srcTrack.name.endsWith('.quaternion');
    const size = isQuat ? 4 : 3;
    const interp = srcTrack.createInterpolant();
    const vals = new Float32Array((steps + 1) * size);
    for (let i = 0; i <= steps; i++) {
      const frac = i / steps;
      const s = interp.evaluate(frac * srcDur);
      if (isQuat) {
        qTmp.fromArray(s, 0).normalize();
        if (compensateThigh && upperHipsInterp && lowerHipsInterp) {
          qUp.fromArray(upperHipsInterp.evaluate(frac * upperClip.duration), 0).normalize();
          qLo.fromArray(lowerHipsInterp.evaluate(frac * lowerClip.duration), 0).normalize();
          qComp.copy(qUp).invert().multiply(qLo);
          qTmp.premultiply(qComp).normalize();
        }
        qTmp.toArray(vals, i * 4);
      } else {
        vals[i * 3] = s[0];
        vals[i * 3 + 1] = s[1];
        vals[i * 3 + 2] = s[2];
      }
    }
    return isQuat
      ? new THREE.QuaternionKeyframeTrack(srcTrack.name, outTimes.slice(), vals)
      : new THREE.VectorKeyframeTrack(srcTrack.name, outTimes.slice(), vals);
  };

  const tracks = [];
  const added = new Set();

  // 1. Lower body: Hips.position + all leg bones (with thigh quaternion compensation!)
  for (const t of lowerClip.tracks) {
    const key = trackBoneKey(t.name);
    const isPos = t.name.endsWith('.position');
    const isQuat = t.name.endsWith('.quaternion');
    if (key === 'Hips' && isPos) {
      tracks.push(resampleTrack(t, lowerClip.duration, false));
      added.add(t.name);
    } else if (LEG_ONLY_RE.test(key) && isQuat) {
      const isThigh = key === 'LeftUpLeg' || key === 'RightUpLeg';
      tracks.push(resampleTrack(t, lowerClip.duration, isThigh));
      added.add(t.name);
    }
  }

  // 2. Upper body: Hips.quaternion + Spine..Neck..Head + Shoulders..Arms..Hands (100% upright & coherent!)
  for (const t of upperClip.tracks) {
    const key = trackBoneKey(t.name);
    if (LEG_ONLY_RE.test(key) || added.has(t.name)) continue;
    if (!t.name.endsWith('.quaternion')) continue;
    tracks.push(resampleTrack(t, upperClip.duration, false));
    added.add(t.name);
  }
  return new THREE.AnimationClip(newName || lowerClip.name, dur, tracks);
}

function buildTeamTemplate(team, baseScene, rawClips, opts = {}) {
  const { isCustomGlb = false, targetHeight = TARGET_STAND_HEIGHT } = opts;
  baseScene.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(baseScene);
  const bones = findRigBones(baseScene);
  const topY = bones.headTop
    ? bones.headTop.getWorldPosition(new THREE.Vector3()).y
    : bb.max.y;

  const rawHeight = Math.max(0.5, topY - bb.min.y);
  const scale = targetHeight / rawHeight;
  let yOffset = -bb.min.y * scale;

  const bindFootY = bones.lFoot
    ? bones.lFoot.getWorldPosition(new THREE.Vector3()).y
    : bb.min.y + 0.11;
  const soleThickness = Math.max(0.04, (bindFootY - bb.min.y) * scale);

  const byName = new Map(rawClips.map((c) => [c.name, c]));
  const pick = (...names) => names.map((n) => byName.get(n)).find(Boolean);
  const pickPrefix = (prefix) => rawClips.find((c) => c.name.startsWith(prefix));

  // Coherent FULL-BODY locomotion clips with natural Counter-Strike combat posture:
  //  - Idle:   Natural tactical semi-crouch (upright Hips/Head/Arms from aim_idle + bent-knee shoulder-width legs!)
  //  - Walk:   Movement in tactical semi-crouch (upright Hips/Head/Arms from aim_walk + semi-crouch stride!)
  //  - Run:    Upright standing athletic running posture (tall mocap_jog_F / mocap_run_F stride + upright aim torso!)
  //  - Crouch: Full deep tactical crouch (Ctrl / C / mobile crouch)
  const relaxedIdle = polishFullBodyClip(pick('idle', 'ready_idle'), { hipDamp: 0.92 });
  const aimIdleUpper = polishFullBodyClip(pick('aim_idle', 'ready_idle', 'idle'), { hipDamp: 1.0 });
  const crouchIdleRaw = polishFullBodyClip(pick('aim_crouch_idle', 'ready_crouch_idle', 'crouch_idle'), { trimStart: 0.08, trimEnd: 0.08, seamlessLoop: true, hipDamp: 0.88 });
  const aimWalkRaw = polishFullBodyClip(pick('aim_walk', 'walk'), { trimStart: 0.04, trimEnd: 0.04, seamlessLoop: true, hipDamp: 0.65 });
  const crouchWalkRaw = polishFullBodyClip(pick('aim_crouch_walk', 'ready_crouch_walk', 'crouch_walk'), { trimStart: 0.08, trimEnd: 0.08, seamlessLoop: true, hipDamp: 0.76 });
  const readyRunRaw = polishFullBodyClip(pick('ready_run', 'aim_run', 'run'), { trimStart: 0.04, trimEnd: 0.04, seamlessLoop: true, hipDamp: 0.68 });
  const uprightJogLegs = polishFullBodyClip(pickPrefix('mocap_jog_F') || pick('run', 'ready_run'), { trimStart: 0.02, trimEnd: 0.02, seamlessLoop: true, hipDamp: 0.68 });
  const uprightSprintLegs = polishFullBodyClip(pickPrefix('mocap_run_F') || pick('sprint', 'aim_sprint'), { trimStart: 0.02, trimEnd: 0.02, seamlessLoop: true, hipDamp: 0.70 });

  const refFootY = measureClipRefFootY(baseScene, relaxedIdle || aimIdleUpper);

  const semiCrouchIdleLower = blendFullBodyClips(relaxedIdle, crouchIdleRaw, 0.42, 'semi_crouch_idle_lower');
  const semiCrouchIdle = groundClipToReference(
    baseScene,
    combineUpperAndLowerClips(aimIdleUpper, semiCrouchIdleLower, 'tactical_semi_crouch_idle'),
    refFootY
  );
  const semiCrouchWalkLower = blendFullBodyClips(aimWalkRaw, crouchWalkRaw, 0.44, 'semi_crouch_walk_lower');
  const semiCrouchWalk = groundClipToReference(
    baseScene,
    combineUpperAndLowerClips(aimWalkRaw, semiCrouchWalkLower, 'tactical_semi_crouch_walk'),
    refFootY
  );
  const uprightRunUpper = blendFullBodyClips(readyRunRaw, aimIdleUpper, 0.35, 'upright_run_upper');
  const uprightRun = groundClipToReference(
    baseScene,
    combineUpperAndLowerClips(uprightRunUpper, uprightJogLegs, 'upright_standing_run'),
    refFootY
  );
  const uprightSprint = groundClipToReference(
    baseScene,
    combineUpperAndLowerClips(uprightRunUpper, uprightSprintLegs, 'upright_standing_sprint'),
    refFootY
  );

  const fullClips = {
    idle: semiCrouchIdle,
    walk: semiCrouchWalk,
    run: uprightRun,
    sprint: uprightSprint,
    crouchIdle: groundClipToReference(baseScene, crouchIdleRaw, refFootY),
    crouchWalk: groundClipToReference(baseScene, crouchWalkRaw, refFootY)
  };

  // Split each unified grounded fullClip into Torso (Hips + Spine..Hands) and Locomotion Legs (LeftUpLeg..ToeBase)
  // so jump/landing/strafe leg actions replace locomotion legs at 100% weight with ZERO dilution and ZERO waist split!
  const torsoClips = {};
  const locoLegClips = {};
  for (const [k, fc] of Object.entries(fullClips)) {
    const split = splitClipTorsoAndLegs(fc);
    torsoClips[k] = split.torso;
    locoLegClips[k] = split.legs;
  }

  // Leg-only overlays for 3-phase jump & 4-way lateral strafing (keeps upper body & Hips 100% stable!)
  const legOverlays = {
    // jump_start [0.16s .. 1.05s] captures takeoff push -> symmetric dual-knee airborne tuck -> descent extension!
    jumpAir: extractLegOnlyClip(pick('jump_start', 'jump_loop'), 'jump_air_legs', 0.16, 1.05),
    // jump_land [0.15s .. 0.95s] captures athletic knee-bend shock absorption back to standing!
    jumpLand: extractLegOnlyClip(pick('jump_land'), 'jump_land_legs', 0.15, 0.95),
    strafeL: extractLegOnlyClip(pickPrefix('mocap_walk_L'), 'strafe_l_legs'),
    strafeR: extractLegOnlyClip(pickPrefix('mocap_walk_R'), 'strafe_r_legs'),
    crouchStrafeL: extractLegOnlyClip(pickPrefix('mocap_crouch_L'), 'crouch_strafe_l_legs'),
    crouchStrafeR: extractLegOnlyClip(pickPrefix('mocap_crouch_R'), 'crouch_strafe_r_legs')
  };

  const upperOverlays = {
    reload: extractUpperActionClip(
      polishFullBodyClip(pick('reload'), { trimStart: 0.035, trimEnd: 0.035, seamlessLoop: false, hipDamp: 0 }),
      'reload_arms'
    ),
    throw: extractUpperActionClip(
      polishFullBodyClip(pick('throw'), { trimStart: 0.035, trimEnd: 0.035, seamlessLoop: false, hipDamp: 0 }),
      'throw_arms'
    )
  };

  // Trim trailing t=2.400s upright snap frame from death so corpses stay flat on the floor when clamped!
  const death = polishFullBodyClip(pick('death'), { trimStart: 0.035, trimEnd: 0.05, seamlessLoop: false, hipDamp: 0 });

  // Calibrate exact ground sole contact during semi-crouch idle so boots sit at y = 0.000m
  if (fullClips.idle) {
    const probe = SkeletonUtils.clone(baseScene);
    probe.scale.setScalar(scale);
    probe.position.y = yOffset;
    const probeBones = findRigBones(probe);
    const probeMixer = new THREE.AnimationMixer(probe);
    probeMixer.clipAction(fullClips.idle).play();
    probeMixer.update(0.2);
    probe.updateMatrixWorld(true);
    if (probeBones.lFoot && probeBones.rFoot) {
      const lfY = probeBones.lFoot.getWorldPosition(new THREE.Vector3()).y;
      const rfY = probeBones.rFoot.getWorldPosition(new THREE.Vector3()).y;
      const actualSoleY = Math.min(lfY, rfY) - soleThickness;
      yOffset -= actualSoleY;
    }
    probeMixer.stopAllAction();
  }

  baseScene.traverse((o) => {
    if (o.isSkinnedMesh) o.computeBoundingSphere();
  });

  return {
    team,
    isCustomGlb,
    scene: baseScene,
    scale,
    yOffset,
    fullClips,
    torsoClips,
    locoLegClips,
    legOverlays,
    upperOverlays,
    death
  };
}

// Dedicated rigged PBR .glb character assets generated via Meshy API v2 (all 7 operators, zero procedural primitives!)
const CUSTOM_CHARACTER_GLBS = {
  gign:       { team: 'CT', url: '/assets/characters/gign.glb',       targetHeight: 1.78 },
  sas:        { team: 'CT', url: '/assets/characters/sas.glb',        targetHeight: 1.77 },
  sas2:       { team: 'CT', url: '/assets/characters/sas2.glb',       targetHeight: 1.77 },
  '707':      { team: 'CT', url: '/assets/characters/707.glb',        targetHeight: 1.78 },
  carrie:     { team: 'T',  url: '/assets/characters/carrie.glb',     targetHeight: 1.68 },
  karachenko: { team: 'T',  url: '/assets/characters/karachenko.glb', targetHeight: 1.80 },
  lincoln:    { team: 'T',  url: '/assets/characters/lincoln.glb',    targetHeight: 1.79 }
};

const characterTemplates = { CT: null, T: null };
const skinTemplates = {};
let preloadPromise = null;
const pendingSoldiers = new Set();

function resolveTemplateForSoldier(team, skinId) {
  const resolved = resolveOperatorId(team, skinId);
  return skinTemplates[resolved] || characterTemplates[team] || null;
}

export function preloadCharacterModels() {
  if (preloadPromise) return preloadPromise;
  if (typeof window === 'undefined') return Promise.resolve(null);

  const loader = new GLTFLoader();
  const customEntries = Object.entries(CUSTOM_CHARACTER_GLBS);
  preloadPromise = Promise.all([
    // t_soldier.glb provides the 50 Mixamo locomotion/combat animation clips retargeted onto all 7 rigged operator GLBs
    loader.loadAsync('/models/t_soldier.glb'),
    ...customEntries.map(([skinId, cfg]) =>
      loader.loadAsync(cfg.url).catch((err) => {
        console.error(`Failed to load rigged character GLB for ${skinId} (${cfg.url}):`, err);
        return null;
      })
    )
  ])
    .then(([animGltf, ...customGltfs]) => {
      customEntries.forEach(([skinId, cfg], idx) => {
        const gltf = customGltfs[idx];
        if (!gltf?.scene) return;
        // Preserve authentic PBR maps (BaseColor, Normal, Roughness, Metalness) from the .glb asset untouched!
        gltf.scene.traverse((o) => {
          if (!o.isMesh) return;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            if (!m) continue;
            if (m.map) m.map.anisotropy = 4;
            if (m.normalMap) m.normalMap.anisotropy = 4;
            if (m.roughnessMap) m.roughnessMap.anisotropy = 4;
            m.needsUpdate = true;
          }
        });
        const retargeted = retargetMixamoClipsByBindPose(animGltf.animations, animGltf.scene, gltf.scene);
        const tpl = buildTeamTemplate(cfg.team, gltf.scene, retargeted, {
          isCustomGlb: true,
          targetHeight: cfg.targetHeight || TARGET_STAND_HEIGHT
        });
        skinTemplates[skinId] = tpl;
        // Default team templates point to first loaded real GLB for that team (gign for CT, carrie for T)
        if (!characterTemplates[cfg.team]) {
          characterTemplates[cfg.team] = tpl;
        }
      });

      for (const root of pendingSoldiers) {
        const tpl = resolveTemplateForSoldier(root.userData.team, root.userData.skinId);
        if (tpl) {
          attachRiggedInstance(root, tpl);
          pendingSoldiers.delete(root);
        }
      }
      return skinTemplates;
    })
    .catch((err) => {
      console.error('Failed to load rigged character GLBs:', err);
      return null;
    });

  return preloadPromise;
}

function attachRiggedInstance(root, tpl) {
  const ud = root.userData;
  while (ud.visualHolder.children.length > 0) {
    ud.visualHolder.remove(ud.visualHolder.children[0]);
  }

  const model = SkeletonUtils.clone(tpl.scene);
  model.scale.setScalar(tpl.scale);
  model.position.y = tpl.yOffset;
  model.rotation.y = Math.PI; // Mixamo faces +Z; game yaw 0 faces -Z

  const skinByInverses = new Map();
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    if (o.isSkinnedMesh) {
      const sk = o.skeleton;
      const prior = skinByInverses.get(sk.boneInverses);
      if (!prior) {
        skinByInverses.set(sk.boneInverses, sk);
      } else if (prior.bones.length === sk.bones.length) {
        o.skeleton = prior;
      }
      if (o.boundingSphere) o.boundingSphere.radius *= 2.2;
      o.frustumCulled = true;
    }
  });

  ud.visualHolder.add(model);
  const bones = findRigBones(model);

  const resolvedSkin = resolveOperatorId(tpl.team, ud.skinId);
  ud.skinId = resolvedSkin;
  // For dedicated external rigged PBR .glb assets, NEVER attach procedural primitives or override PBR materials!
  if (!tpl.isCustomGlb) {
    applyOperatorAppearance(model, bones, resolvedSkin, getFabricBumpTexture());
  }
  const adjustedYOffset = tpl.yOffset * (model.scale.y / tpl.scale);
  model.position.y = adjustedYOffset;
  ud.shadowCasters = null; // Re-collect shadow casters

  const mixer = new THREE.AnimationMixer(model);

  // 1. Unified Torso (Hips + Spine..Hands) & Locomotion Leg actions from identical grounded fullClips
  const torsoActions = {};
  const locoLegActions = {};
  const baseWeights = {};
  for (const key of Object.keys(tpl.torsoClips)) {
    const tClip = tpl.torsoClips[key];
    const lClip = tpl.locoLegClips[key];
    if (!tClip) continue;
    const w = key === 'idle' ? 1 : 0;
    const tAct = mixer.clipAction(tClip);
    tAct.play();
    tAct.setEffectiveWeight(w);
    torsoActions[key] = tAct;

    if (lClip) {
      const lAct = mixer.clipAction(lClip);
      lAct.play();
      lAct.setEffectiveWeight(w);
      locoLegActions[key] = lAct;
    }
    baseWeights[key] = w;
  }

  // 2. Leg-only athletic jump & lateral strafe actions
  const legActions = {};
  for (const [key, clip] of Object.entries(tpl.legOverlays)) {
    if (!clip) continue;
    const act = mixer.clipAction(clip);
    act.play();
    act.setEffectiveWeight(0);
    if (key === 'jumpAir' || key === 'jumpLand') {
      act.paused = true; // Driven deterministically by vertical velocity / landing phase!
    }
    legActions[key] = act;
  }

  // 3. Upper-arms reload / throw actions
  const upperActions = {};
  for (const [key, clip] of Object.entries(tpl.upperOverlays)) {
    if (!clip) continue;
    const act = mixer.clipAction(clip);
    act.setLoop(THREE.LoopOnce, 1);
    act.clampWhenFinished = false;
    act.setEffectiveWeight(0);
    upperActions[key] = act;
  }

  let deathAction = null;
  if (tpl.death) {
    deathAction = mixer.clipAction(tpl.death);
    deathAction.setLoop(THREE.LoopOnce, 1);
    deathAction.clampWhenFinished = true;
    deathAction.setEffectiveWeight(0);
  }

  // Bones whose quaternions receive post-mixer procedural aim-pitch, horizon leveling, or 2-bone weapon Arm IK:
  // MUST be snapshotted right after mixer.update() and restored right BEFORE the next mixer.update()
  // so Three.js PropertyMixer dirty-checking NEVER accumulates rotations across frames!
  const proceduralBones = [
    bones.spine, bones.spine1, bones.spine2, bones.neck, bones.head,
    bones.lArm, bones.lFore, bones.lHand,
    bones.rArm, bones.rFore, bones.rHand
  ].filter(Boolean);

  ud.rigged = {
    tpl,
    model,
    bones,
    mixer,
    torsoActions,
    locoLegActions,
    baseWeights,
    legActions,
    upperActions,
    deathAction,
    proceduralBones,
    cleanQuats: null,
    baseYOffset: adjustedYOffset,
    isDead: false,
    wasOnGround: true,
    airTime: 0,
    landTimer: 0,
    landDuration: 0.34,
    landStrength: 0,
    jumpBlend: 0,
    strafeWeights: { strafeL: 0, strafeR: 0, crouchStrafeL: 0, crouchStrafeR: 0 },
    lastHp: 100,
    lastAmmo: null,
    wasReloading: false,
    flinchTimer: 0,
    recoilTimer: 0,
    smoothPitch: 0,
    smoothLean: 0
  };
}

// ============================================================================
// 4. PUBLIC CHARACTER CREATION & NATURAL ZERO-WOBBLE 60 FPS POSE STEPPER
// ============================================================================
export function createSoldierMesh(team = 'CT', skinId = null) {
  preloadCharacterModels();
  const resolvedSkin = resolveOperatorId(team, skinId);

  const root = new THREE.Group();
  const visualHolder = new THREE.Group();
  root.add(visualHolder);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.14, 1.32, -0.18);
  root.add(weaponMount);

  const leftWeaponMount = new THREE.Group();
  leftWeaponMount.position.set(-0.14, 1.32, -0.18);
  leftWeaponMount.visible = false;
  root.add(leftWeaponMount);

  const c4Holder = new THREE.Group();
  const c4Pack = box(0.19, 0.25, 0.10, sharedMats.c4Body, 0, 0, 0);
  const c4PackLed = box(0.032, 0.032, 0.02, sharedMats.c4Led, 0.05, 0.07, 0.055);
  c4Holder.add(c4Pack, c4PackLed);
  c4Holder.position.set(0, 1.22, 0.18);
  c4Holder.visible = false;
  root.add(c4Holder);

  root.userData = {
    team,
    skinId: resolvedSkin,
    visualHolder,
    weaponMount,
    leftWeaponMount,
    c4Holder,
    c4PackLed,
    currentWeaponId: null,
    thirdPersonFlash: null,
    twoHandedWeapon: false,
    rigged: null,
    lastPoseTime: null
  };

  const tpl = resolveTemplateForSoldier(team, resolvedSkin);
  if (tpl) {
    attachRiggedInstance(root, tpl);
  } else {
    // Wait for real GLB asset load without inserting primitive placeholder meshes into the scene
    pendingSoldiers.add(root);
  }

  setSoldierWeapon(root, team === 'CT' ? 'usps' : 'glock');
  return root;
}

export function setSoldierWeapon(soldierMesh, weaponId) {
  const ud = soldierMesh.userData;
  if (ud.currentWeaponId === weaponId) return;
  ud.currentWeaponId = weaponId;
  while (ud.weaponMount.children.length > 0) {
    ud.weaponMount.remove(ud.weaponMount.children[0]);
  }
  while (ud.leftWeaponMount.children.length > 0) {
    ud.leftWeaponMount.remove(ud.leftWeaponMount.children[0]);
  }
  const wm = buildWeaponMesh(weaponId, ud.team, false);
  ud.weaponMount.add(wm);
  ud.thirdPersonFlash = wm.userData.muzzleFlash;
  ud.twoHandedWeapon = Boolean(wm.userData.twoHanded);

  if (weaponId === 'elite') {
    const lwm = buildWeaponMesh('elite', ud.team, false);
    if (lwm.userData.muzzleFlash) lwm.userData.muzzleFlash.visible = false;
    ud.leftWeaponMount.add(lwm);
    ud.leftWeaponMount.visible = true;
  } else {
    ud.leftWeaponMount.visible = false;
  }
}

const _tmpWorldA = new THREE.Vector3();
const _tmpWorldB = new THREE.Vector3();
const _worldRight = new THREE.Vector3();
const _worldFwd = new THREE.Vector3();
const _parentWorldQ = new THREE.Quaternion();
const _boneWorldQ = new THREE.Quaternion();
const _deltaWorldQ = new THREE.Quaternion();
const _stabilizeEuler = new THREE.Euler(0, 0, 0, 'YXZ');

// Zero-allocation scratch objects for per-weapon 2-bone analytical Arm IK
const _ikA = new THREE.Vector3();
const _ikB = new THREE.Vector3();
const _ikC = new THREE.Vector3();
const _ikAT = new THREE.Vector3();
const _ikDirAT = new THREE.Vector3();
const _ikBend = new THREE.Vector3();
const _ikBNew = new THREE.Vector3();
const _ikCurDir = new THREE.Vector3();
const _ikWantDir = new THREE.Vector3();
const _ikQSwing = new THREE.Quaternion();
const _ikQSave = new THREE.Quaternion();
const _ikMountLocal = new THREE.Vector3();
const _ikRTarg = new THREE.Vector3();
const _ikLTarg = new THREE.Vector3();
const _ikRPole = new THREE.Vector3();
const _ikLPole = new THREE.Vector3();
const _ikAimFwd = new THREE.Vector3();
const _ikShR = new THREE.Vector3();
const _ikShL = new THREE.Vector3();
const _ikSp2 = new THREE.Vector3();
const _ikPitchQ = new THREE.Quaternion();
const _ikXAxis = new THREE.Vector3(1, 0, 0);

// Rotate `bone` around a world-space axis (`worldAxis`) by `angleRad` cleanly without coupling into twist!
function rotateBoneAroundWorldAxis(bone, worldAxis, angleRad) {
  if (!bone || !bone.parent || Math.abs(angleRad) < 1e-5) return;
  bone.parent.getWorldQuaternion(_parentWorldQ);
  bone.getWorldQuaternion(_boneWorldQ);
  _deltaWorldQ.setFromAxisAngle(worldAxis, angleRad);
  _boneWorldQ.premultiply(_deltaWorldQ);
  bone.quaternion.copy(_parentWorldQ.invert().multiply(_boneWorldQ));
}

// Per-weapon-category anatomical grip anchors & chest-relative mount coordinates
// Soldier-local axes: +X = RIGHT, -X = LEFT, +Y = UP, -Z = FORWARD (barrel direction)
function getWeaponGripProfile(weaponId) {
  switch (weaponId) {
    case 'glock':
    case 'usps':
    case 'p228':
    case 'fiveseven':
    case 'deagle':
      // Symmetric Isosceles two-handed pistol stance:
      // Wrist targets sit +4.5cm behind grip center so the PALMS (not wrists) cup the pistol handle cleanly!
      return {
        category: 'pistol',
        mount: [0.016, -0.075, -0.82],     // Chest/eye-line height, clean symmetric forward extension
        rGrip: [0.016, -0.060, 0.026],     // Right wrist behind right/rear of handle -> palm wraps handle
        lGrip: [-0.024, -0.064, 0.014],    // Left wrist strictly on LEFT side -> palm cups left/front of grip!
        rPole: [0.64, -0.58, 0.34],        // Right elbow out-right & down
        lPole: [-0.64, -0.58, 0.34]        // Left elbow out-left & down
      };
    case 'elite':
      // Dual Berettas: independent symmetric right + left pistols at upper-chest sightline!
      return {
        category: 'dual_pistol',
        mount: [1.05, -0.085, -0.80],
        leftMount: [-1.05, -0.085, -0.80],
        rGrip: [0.014, -0.060, 0.026],
        lGrip: [-0.014, -0.060, 0.026],
        rPole: [0.65, -0.60, 0.32],
        lPole: [-0.65, -0.60, 0.32]
      };
    case 'mac10':
      return {
        category: 'smg',
        mount: [0.60, -0.080, -0.58],
        rGrip: [0.014, -0.070, 0.018],
        lGrip: [-0.024, -0.056, -0.110],
        rPole: [0.58, -0.62, 0.28],
        lPole: [-0.46, -0.76, 0.24]
      };
    case 'tmp':
      return {
        category: 'smg',
        mount: [0.62, -0.075, -0.56],
        rGrip: [0.014, -0.070, 0.018],
        lGrip: [-0.018, -0.054, -0.140],
        rPole: [0.58, -0.62, 0.28],
        lPole: [-0.44, -0.78, 0.22]
      };
    case 'p90':
      return {
        category: 'smg',
        mount: [0.68, -0.065, -0.50],
        rGrip: [0.014, -0.046, 0.095],
        lGrip: [-0.024, -0.044, -0.130],
        rPole: [0.56, -0.64, 0.26],
        lPole: [-0.44, -0.78, 0.22]
      };
    case 'mp5':
    case 'mp9':
    case 'ump45':
      return {
        category: 'smg',
        mount: [0.70, -0.068, -0.50],
        rGrip: [0.014, -0.066, 0.075],
        lGrip: [-0.022, -0.024, -0.200],
        rPole: [0.56, -0.64, 0.26],
        lPole: [-0.42, -0.80, 0.20]
      };
    case 'm3':
    case 'xm1014':
      return {
        category: 'shotgun',
        mount: [0.74, -0.068, -0.46],
        rGrip: [0.014, -0.058, 0.092],
        lGrip: [-0.020, -0.026, -0.250],
        rPole: [0.56, -0.64, 0.25],
        lPole: [-0.40, -0.82, 0.18]
      };
    case 'awp':
    case 'ssg08':
    case 'scout':
    case 'sg550':
    case 'g3sg1':
      return {
        category: 'sniper',
        mount: [0.74, -0.058, -0.46],
        rGrip: [0.014, -0.064, 0.096],
        lGrip: [-0.020, -0.026, -0.240],
        rPole: [0.56, -0.64, 0.25],
        lPole: [-0.40, -0.82, 0.18]
      };
    case 'm249':
      return {
        category: 'lmg',
        mount: [0.84, -0.135, -0.48],
        rGrip: [0.016, -0.078, 0.090],
        lGrip: [-0.028, -0.030, -0.265],
        rPole: [0.60, -0.62, 0.24],
        lPole: [-0.46, -0.78, 0.18]
      };
    case 'knife':
      return {
        category: 'knife',
        mount: [0.95, -0.18, -0.58],
        rGrip: [0.020, -0.024, -0.028],
        lChest: [-1.14, -0.28, -0.28],     // Relaxed low-left balance guard (no raised waving hand!)
        lFreeHand: true,
        rPole: [0.65, -0.65, 0.30],
        lPole: [-0.62, -0.72, 0.28]
      };
    case 'he':
    case 'flash':
    case 'smoke':
      return {
        category: 'grenade',
        mount: [0.94, -0.08, -0.52],
        rGrip: [0.0, -0.014, -0.105],
        lChest: [-1.10, -0.22, -0.32],
        lFreeHand: true,
        rPole: [0.64, -0.62, 0.30],
        lPole: [-0.58, -0.70, 0.28]
      };
    case 'c4':
      return {
        category: 'c4',
        mount: [0.0, -0.14, -0.56],
        rGrip: [0.088, -0.014, -0.095],
        lGrip: [-0.088, -0.014, -0.095],
        rPole: [0.62, -0.62, 0.28],
        lPole: [-0.62, -0.62, 0.28]
      };
    case 'shield':
      return {
        category: 'shield',
        mount: [-0.30, -0.10, -0.50],
        lGrip: [-0.02, 0.02, -0.10],
        rGrip: [0.24, 0.02, -0.08],
        rPole: [0.62, -0.62, 0.28],
        lPole: [-0.58, -0.64, 0.28]
      };
    default:
      // Assault Rifles (ak47, m4a1s, famas, galil, aug, sg552)
      return {
        category: 'rifle',
        mount: [0.74, -0.062, -0.47],
        rGrip: [0.014, -0.072, 0.086],
        lGrip: [-0.022, -0.026, -0.220],
        rPole: [0.56, -0.64, 0.25],
        lPole: [-0.42, -0.80, 0.20]
      };
  }
}

// Analytical World-Space 2-Bone Arm IK (Shoulder -> Elbow -> Wrist) + Hand Alignment
// Scale-invariant and bone-roll-invariant: works identically across all 7 rigged Mixamo GLB skeletons!
function solveTwoBoneArmIK(upper, lower, hand, handTip, targetWorld, poleWorldDir, aimFwdWorld, weight = 1.0) {
  if (!upper || !lower || !hand || !upper.parent || weight <= 0.005) return;

  upper.parent.updateMatrixWorld(true);
  upper.getWorldPosition(_ikA);
  lower.getWorldPosition(_ikB);
  hand.getWorldPosition(_ikC);

  const L1 = _ikA.distanceTo(_ikB);
  const L2 = _ikB.distanceTo(_ikC);
  if (L1 < 0.04 || L2 < 0.04) return;

  _ikAT.subVectors(targetWorld, _ikA);
  const rawDist = _ikAT.length();
  if (rawDist < 1e-4) return;

  const minD = Math.abs(L1 - L2) + 0.018;
  const maxD = (L1 + L2) * 0.982;
  const d = Math.max(minD, Math.min(maxD, rawDist));
  _ikDirAT.copy(_ikAT).multiplyScalar(1 / rawDist);

  // Law of cosines for shoulder angle alpha
  const cosA = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));

  // Orthonormalize elbow pole direction perpendicular to Shoulder -> Target vector
  const dotP = poleWorldDir.dot(_ikDirAT);
  _ikBend.copy(poleWorldDir).addScaledVector(_ikDirAT, -dotP);
  if (_ikBend.lengthSq() < 1e-6) {
    _ikBend.set(0, -1, 0).addScaledVector(_ikDirAT, _ikDirAT.y);
  }
  _ikBend.normalize();

  // Desired world elbow position
  _ikBNew.copy(_ikA)
    .addScaledVector(_ikDirAT, L1 * cosA)
    .addScaledVector(_ikBend, L1 * sinA);

  // 1. Swing Upper Arm (Shoulder -> Elbow)
  _ikCurDir.subVectors(_ikB, _ikA).normalize();
  _ikWantDir.subVectors(_ikBNew, _ikA).normalize();
  _ikQSwing.setFromUnitVectors(_ikCurDir, _ikWantDir);
  upper.parent.getWorldQuaternion(_parentWorldQ);
  upper.getWorldQuaternion(_boneWorldQ);
  _ikQSave.copy(upper.quaternion);
  _boneWorldQ.premultiply(_ikQSwing);
  upper.quaternion.copy(_parentWorldQ.invert().multiply(_boneWorldQ));
  if (weight < 0.999) upper.quaternion.slerp(_ikQSave, 1 - weight);
  upper.updateMatrixWorld(true);

  // 2. Swing Forearm (Elbow -> Wrist)
  lower.getWorldPosition(_ikB);
  hand.getWorldPosition(_ikC);
  _ikCurDir.subVectors(_ikC, _ikB).normalize();
  _ikWantDir.subVectors(targetWorld, _ikB).normalize();
  _ikQSwing.setFromUnitVectors(_ikCurDir, _ikWantDir);
  lower.parent.getWorldQuaternion(_parentWorldQ);
  lower.getWorldQuaternion(_boneWorldQ);
  _ikQSave.copy(lower.quaternion);
  _boneWorldQ.premultiply(_ikQSwing);
  lower.quaternion.copy(_parentWorldQ.invert().multiply(_boneWorldQ));
  if (weight < 0.999) lower.quaternion.slerp(_ikQSave, 1 - weight);
  lower.updateMatrixWorld(true);

  // 3. Orient Wrist/Hand gently along grip forward axis so palms align cleanly with weapon handle/forend
  if (handTip && aimFwdWorld) {
    hand.getWorldPosition(_ikB);
    handTip.getWorldPosition(_ikC);
    if (_ikB.distanceToSquared(_ikC) > 1e-6) {
      _ikCurDir.subVectors(_ikC, _ikB).normalize();
      _ikQSwing.setFromUnitVectors(_ikCurDir, aimFwdWorld);
      hand.parent.getWorldQuaternion(_parentWorldQ);
      hand.getWorldQuaternion(_boneWorldQ);
      _ikQSave.copy(hand.quaternion);
      _boneWorldQ.premultiply(_ikQSwing);
      hand.quaternion.copy(_parentWorldQ.invert().multiply(_boneWorldQ));
      // Blend 72% toward weapon barrel/grip direction for natural wrist angle
      hand.quaternion.slerp(_ikQSave, 1 - weight * 0.72);
      hand.updateMatrixWorld(true);
    }
  }
}

export function updateSoldierPose(soldierMesh, ch, timeSec, dtArg, cameraPos = null) {
  const ud = soldierMesh.userData;
  const rawDt = dtArg !== undefined
    ? dtArg
    : (ud.lastPoseTime !== null ? Math.min(0.05, Math.max(0.001, timeSec - ud.lastPoseTime)) : 1 / 60);
  ud.lastPoseTime = timeSec;

  const prevY = soldierMesh.position.y;
  soldierMesh.position.set(ch.x, ch.y, ch.z);
  const yaw = ch.yaw || 0;
  soldierMesh.rotation.y = yaw;

  setSoldierWeapon(soldierMesh, ch.activeWeapon || 'knife');

  const hasC4 = Boolean(ch.hasC4) && ch.alive && ch.hp > 0;
  ud.c4Holder.visible = hasC4;
  if (hasC4) {
    ud.c4PackLed.visible = Math.floor(timeSec * 3) % 2 === 0;
  }

  // Distance shadow culling (hysteresis 30m..34m) — saves GPU skinned shadow-map draws for far bots
  let distSq = 0;
  if (cameraPos) {
    const dxCam = ch.x - cameraPos.x;
    const dyCam = ch.y - cameraPos.y;
    const dzCam = ch.z - cameraPos.z;
    distSq = dxCam * dxCam + dyCam * dyCam + dzCam * dzCam;
    if (!ud.shadowCasters) {
      ud.shadowCasters = [];
      soldierMesh.traverse((o) => {
        if (o.isMesh && o.castShadow) ud.shadowCasters.push(o);
      });
      ud.shadowEnabled = true;
    }
    const wantShadow = ud.shadowEnabled ? (distSq <= 34 * 34) : (distSq <= 30 * 30);
    if (wantShadow !== ud.shadowEnabled) {
      ud.shadowEnabled = wantShadow;
      for (let i = 0; i < ud.shadowCasters.length; i++) {
        ud.shadowCasters[i].castShadow = wantShadow;
      }
    }
  }

  const rig = ud.rigged;
  if (!rig) {
    ud.weaponMount.visible = Boolean(ch.alive && ch.hp > 0);
    return;
  }

  // Distance-based skeletal animation LOD (>26m -> ~30 Hz, >44m -> ~20 Hz).
  // Urgent transitions (death, respawn, hit flinch, firing) always bypass throttling.
  const deadNowCheck = !ch.alive || ch.hp <= 0;
  const curWepAmmoCheck = ch.ammo ? ch.ammo[ch.activeWeapon] : undefined;
  const urgentAnimEvent =
    deadNowCheck !== Boolean(rig.isDead) ||
    ch.hp < rig.lastHp ||
    (curWepAmmoCheck !== undefined && rig.lastAmmo !== null && curWepAmmoCheck < rig.lastAmmo);

  let dt = rawDt;
  if (rig.lodAccumDt === undefined) rig.lodAccumDt = 0;
  if (cameraPos && !urgentAnimEvent && rig.cleanQuats && distSq > 26 * 26) {
    const lodStep = distSq > 44 * 44 ? 0.05 : 0.032;
    rig.lodAccumDt += rawDt;
    if (rig.lodAccumDt < lodStep) {
      return;
    }
    dt = Math.min(0.08, rig.lodAccumDt);
    rig.lodAccumDt = 0;
  } else if (rig.lodAccumDt > 0) {
    dt = Math.min(0.08, rawDt + rig.lodAccumDt);
    rig.lodAccumDt = 0;
  }

  // CRITICAL: Restore un-perturbed mixer quaternions BEFORE mixer.update(dt) so Three.js PropertyMixer
  // dirty-checking never skips constant tracks and never accumulates procedural rotations!
  if (rig.cleanQuats) {
    for (let i = 0; i < rig.proceduralBones.length; i++) {
      rig.proceduralBones[i].quaternion.copy(rig.cleanQuats[i]);
    }
  }

  // 1. DEATH & RESPAWN STATE TRANSITIONS
  const deadNow = !ch.alive || ch.hp <= 0;
  if (deadNow) {
    if (!rig.isDead) {
      rig.isDead = true;
      rig.cleanQuats = null;
      rig.model.position.y = rig.baseYOffset;
      for (const act of Object.values(rig.torsoActions)) act.setEffectiveWeight(0);
      for (const act of Object.values(rig.locoLegActions)) act.setEffectiveWeight(0);
      for (const act of Object.values(rig.legActions)) act.setEffectiveWeight(0);
      for (const act of Object.values(rig.upperActions)) act.setEffectiveWeight(0);
      if (rig.deathAction) {
        rig.deathAction.reset();
        rig.deathAction.setEffectiveWeight(1);
        rig.deathAction.play();
      }
    }
    rig.mixer.update(dt);
    ud.weaponMount.visible = true;
    ud.weaponMount.position.set(0.28, 0.06, -0.15);
    ud.weaponMount.rotation.set(0, 0.4, Math.PI * 0.5);
    return;
  } else if (rig.isDead) {
    rig.isDead = false;
    rig.lastHp = ch.hp;
    rig.landTimer = 0;
    rig.jumpBlend = 0;
    rig.cleanQuats = null;
    if (rig.deathAction) {
      rig.deathAction.stop();
      rig.deathAction.setEffectiveWeight(0);
    }
    for (const k of Object.keys(rig.baseWeights)) {
      const w = k === 'idle' ? 1 : 0;
      rig.baseWeights[k] = w;
      rig.torsoActions[k]?.setEffectiveWeight(w);
      rig.locoLegActions[k]?.setEffectiveWeight(w);
    }
    for (const act of Object.values(rig.legActions)) act.setEffectiveWeight(0);
  }

  ud.weaponMount.visible = true;

  // Detect hit flinch, firing recoil & reload animation triggers
  if (ch.hp < rig.lastHp) {
    rig.flinchTimer = 0.22;
  }
  rig.lastHp = ch.hp;

  const curWepAmmo = ch.ammo ? ch.ammo[ch.activeWeapon] : undefined;
  if (curWepAmmo !== undefined && rig.lastAmmo !== null && curWepAmmo < rig.lastAmmo) {
    rig.recoilTimer = 0.11;
  }
  if (curWepAmmo !== undefined) rig.lastAmmo = curWepAmmo;

  const reloadingNow = Boolean(ch.reloadUntil && ch.reloadUntil > performance.now());
  if (reloadingNow && !rig.wasReloading && rig.upperActions.reload) {
    rig.upperActions.reload.reset();
    rig.upperActions.reload.setEffectiveWeight(0.92);
    rig.upperActions.reload.play();
  } else if (!reloadingNow && rig.wasReloading && rig.upperActions.reload) {
    rig.upperActions.reload.fadeOut(0.15);
  }
  rig.wasReloading = reloadingNow;

  if (rig.flinchTimer > 0) rig.flinchTimer = Math.max(0, rig.flinchTimer - dt);
  if (rig.recoilTimer > 0) rig.recoilTimer = Math.max(0, rig.recoilTimer - dt);

  // 2. DETECT AIRBORNE / JUMP & LANDING SHOCK-ABSORPTION PHASES
  const vx = ch.vx || 0;
  const vz = ch.vz || 0;
  const vy = ch.vy !== undefined ? ch.vy : ((ch.y - prevY) / Math.max(0.005, dt));
  const speed = Math.hypot(vx, vz);
  const onGround = ch.onGround !== undefined ? Boolean(ch.onGround) : (Math.abs(vy) < 0.75);
  const crouching = Boolean(ch.isCrouching);

  if (!onGround) {
    rig.airTime += dt;
    rig.landTimer = 0;
  } else {
    if (!rig.wasOnGround && rig.airTime > 0.08) {
      rig.landStrength = Math.min(1.0, 0.48 + rig.airTime * 0.9);
      rig.landTimer = rig.landDuration;
    }
    rig.airTime = 0;
    if (rig.landTimer > 0) {
      rig.landTimer = Math.max(0, rig.landTimer - dt);
    }
  }
  rig.wasOnGround = onGround;

  // 3. UNIFIED TORSO (Hips + Spine..Hands) & UNDILUTED LEG CHANNEL BLENDING
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);
  const fwdVel = vx * (-sinY) + vz * (-cosY);
  const rightVel = vx * cosY + vz * (-sinY);
  const dirSign = fwdVel < -0.25 ? -1 : 1;

  const targets = {
    idle: 0,
    walk: 0,
    run: 0,
    sprint: 0,
    crouchIdle: 0,
    crouchWalk: 0
  };

  if (!onGround) {
    if (crouching) targets.crouchIdle = 1;
    else targets.idle = 1;
  } else if (crouching) {
    if (speed < 0.22) {
      targets.crouchIdle = 1;
    } else {
      const t = Math.min(1, (speed - 0.22) / 1.85);
      targets.crouchIdle = 1 - t;
      targets.crouchWalk = t;
    }
  } else if (speed < 0.22) {
    // Idle: natural tactical semi-crouch (shoulder-width stance, zero wide split)
    targets.idle = 1;
  } else if (speed < 1.85) {
    // Slow start -> tactical semi-crouch walk
    const t = (speed - 0.22) / (1.85 - 0.22);
    targets.idle = 1 - t;
    targets.walk = t;
  } else if (speed < 3.25) {
    // Tactical movement speed: full semi-crouch walk
    targets.walk = 1;
  } else if (speed < 4.75) {
    // Accelerating into run: smoothly rises UP from semi-crouch walk into upright standing run
    const t = (speed - 3.25) / (4.75 - 3.25);
    targets.walk = 1 - t;
    targets.run = t;
  } else {
    // Full run & sprint: upright standing athletic posture
    const t = Math.min(1, (speed - 4.75) / 1.35);
    targets.run = 1 - t;
    targets.sprint = t;
  }

  const blendRate = Math.min(1, dt * 12);
  let baseSum = 0;
  for (const key of Object.keys(targets)) {
    if (!rig.torsoActions[key]) continue;
    rig.baseWeights[key] += (targets[key] - rig.baseWeights[key]) * blendRate;
    if (rig.baseWeights[key] < 0.002) rig.baseWeights[key] = 0;
    baseSum += rig.baseWeights[key];
  }

  // Speed-matched stride timeScales synced across torso & locomotion leg actions
  const walkRate = dirSign * Math.max(0.55, speed / 1.85);
  const runRate = dirSign * Math.max(0.75, speed / 3.90);
  const sprintRate = dirSign * Math.max(0.85, speed / 5.45);
  const crouchRate = dirSign * Math.max(0.58, speed / 1.55);
  if (rig.torsoActions.walk) rig.torsoActions.walk.timeScale = walkRate;
  if (rig.locoLegActions.walk) rig.locoLegActions.walk.timeScale = walkRate;
  if (rig.torsoActions.run) rig.torsoActions.run.timeScale = runRate;
  if (rig.locoLegActions.run) rig.locoLegActions.run.timeScale = runRate;
  if (rig.torsoActions.sprint) rig.torsoActions.sprint.timeScale = sprintRate;
  if (rig.locoLegActions.sprint) rig.locoLegActions.sprint.timeScale = sprintRate;
  if (rig.torsoActions.crouchWalk) rig.torsoActions.crouchWalk.timeScale = crouchRate;
  if (rig.locoLegActions.crouchWalk) rig.locoLegActions.crouchWalk.timeScale = crouchRate;

  // 4. ATHLETIC 3-PHASE JUMP & 4-WAY LATERAL STRAFE (100% UNDILUTED LEG WEIGHTS summing to 1.0!)
  //    a) Airborne Jump Pose: map vy (+7.45 takeoff -> 0 apex dual-knee tuck -> -7.5 descent reach)
  const wantAir = !onGround ? 1 : 0;
  rig.jumpBlend += (wantAir - rig.jumpBlend) * Math.min(1, dt * 18);
  const airW = rig.jumpBlend > 0.005 ? rig.jumpBlend : 0;

  if (rig.legActions.jumpAir) {
    const dur = rig.legActions.jumpAir.getClip().duration;
    // t=0.17s in jumpAir (phase ~0.19) is peak symmetric dual-knee tuck (LFoot=0.77m, RFoot=0.64m)!
    const normVy = Math.max(-1, Math.min(1, vy / 7.45));
    const jumpPhase = normVy >= 0
      ? 0.20 * (1 - normVy)
      : 0.20 + 0.76 * (-normVy);
    rig.legActions.jumpAir.time = Math.max(0, Math.min(dur - 0.01, jumpPhase * dur));
    rig.legActions.jumpAir.setEffectiveWeight(airW);
  }

  //    b) Landing Compression Squat: bend knees deeply & compress pelvis smoothly on touchdown!
  const remGround = Math.max(0, 1 - airW);
  let landW = 0;
  let landDipY = 0;
  if (rig.legActions.jumpLand) {
    if (rig.landTimer > 0 && onGround) {
      const progress = 1 - (rig.landTimer / rig.landDuration); // 0 -> 1
      const dur = rig.legActions.jumpLand.getClip().duration;
      rig.legActions.jumpLand.time = progress * (dur - 0.02);
      const env = Math.sin(progress * Math.PI) * rig.landStrength;
      landW = remGround * (env * 0.90);
      rig.legActions.jumpLand.setEffectiveWeight(landW);
      // Match pelvis squat downward to deep knee flexion so boots stay planted cleanly on the floor
      landDipY = -0.24 * landW;
    } else {
      rig.legActions.jumpLand.setEffectiveWeight(0);
    }
  }
  rig.model.position.y = rig.baseYOffset + landDipY;

  //    c) Lateral Strafe Sidestep Footwork when moving predominantly left or right on ground
  const remAfterLand = Math.max(0, remGround - landW);
  const lateralRatio = (onGround && speed > 0.45)
    ? Math.max(0, (Math.abs(rightVel) - Math.abs(fwdVel) * 0.75) / Math.max(0.5, speed))
    : 0;
  const useSemiCrouchStrafe = crouching || speed < 3.4;
  const strafeTargets = {
    strafeL: (!useSemiCrouchStrafe && rightVel < -0.35) ? Math.min(0.92, lateralRatio * 1.05) : 0,
    strafeR: (!useSemiCrouchStrafe && rightVel > 0.35) ? Math.min(0.92, lateralRatio * 1.05) : 0,
    crouchStrafeL: (useSemiCrouchStrafe && rightVel < -0.25) ? Math.min(0.92, lateralRatio * 1.05) : 0,
    crouchStrafeR: (useSemiCrouchStrafe && rightVel > 0.25) ? Math.min(0.92, lateralRatio * 1.05) : 0
  };
  let rawStrafeSum = 0;
  for (const [k, targetW] of Object.entries(strafeTargets)) {
    rig.strafeWeights[k] += (targetW - rig.strafeWeights[k]) * Math.min(1, dt * 12);
    if (rig.strafeWeights[k] < 0.005) rig.strafeWeights[k] = 0;
    rawStrafeSum += rig.strafeWeights[k];
  }
  const strafeCap = rawStrafeSum > 0.92 ? (0.92 / rawStrafeSum) : 1.0;
  let usedStrafeW = 0;
  for (const [k, w] of Object.entries(rig.strafeWeights)) {
    const effW = remAfterLand * w * strafeCap;
    usedStrafeW += effW;
    const act = rig.legActions[k];
    if (act) {
      act.setEffectiveWeight(effW);
      act.timeScale = Math.max(0.65, Math.abs(rightVel) / 2.2);
    }
  }

  //    d) Apply unified Torso weights (sum = 1.0) & remaining Locomotion Leg weights (sum = locoLegScale)
  const locoLegScale = Math.max(0, remAfterLand - usedStrafeW);
  if (baseSum > 0.0001) {
    for (const key of Object.keys(targets)) {
      const normW = rig.baseWeights[key] / baseSum;
      rig.torsoActions[key]?.setEffectiveWeight(normW);
      rig.locoLegActions[key]?.setEffectiveWeight(normW * locoLegScale);
    }
  }

  // Advance AnimationMixer cleanly
  rig.mixer.update(dt);

  // Snapshot clean un-perturbed mixer output quaternions IMMEDIATELY after mixer.update(dt)!
  if (!rig.cleanQuats) {
    rig.cleanQuats = rig.proceduralBones.map((b) => b.quaternion.clone());
  } else {
    for (let i = 0; i < rig.proceduralBones.length; i++) {
      rig.cleanQuats[i].copy(rig.proceduralBones[i].quaternion);
    }
  }

  // 5. WAIST ROLL STABILIZATION + WORLD-SPACE VERTICAL AIM PITCH (ZERO WAIST WOBBLE!)
  soldierMesh.updateMatrixWorld(true);

  // Cancel any residual lateral hip-roll tilt on lower Spine so upper torso stays upright and planted
  if (rig.bones.spine && rig.bones.spine.parent) {
    rig.bones.spine.getWorldQuaternion(_boneWorldQ);
    _stabilizeEuler.setFromQuaternion(_boneWorldQ, 'YXZ');
    // Dampen sideways roll (Z) on lower spine by 65%
    if (Math.abs(_stabilizeEuler.z) > 0.002) {
      _stabilizeEuler.z *= 0.35;
      _boneWorldQ.setFromEuler(_stabilizeEuler);
      rig.bones.spine.parent.getWorldQuaternion(_parentWorldQ);
      rig.bones.spine.quaternion.copy(_parentWorldQ.invert().multiply(_boneWorldQ));
    }
  }

  // True world-space horizontal Right & Forward axes of the soldier
  _worldRight.set(cosY, 0, -sinY);
  _worldFwd.set(-sinY, 0, -cosY);

  const clampedPitch = Math.max(-0.92, Math.min(0.92, ch.pitch || 0));
  rig.smoothPitch += (clampedPitch - rig.smoothPitch) * Math.min(1, dt * 15);
  const targetLean = onGround ? Math.max(-0.08, Math.min(0.08, -rightVel * 0.014)) : 0;
  rig.smoothLean += (targetLean - rig.smoothLean) * Math.min(1, dt * 10);

  const flinchPitch = rig.flinchTimer > 0 ? Math.sin((rig.flinchTimer / 0.22) * Math.PI) * 0.16 : 0;
  const recoilPitch = rig.recoilTimer > 0 ? Math.sin((rig.recoilTimer / 0.11) * Math.PI) * 0.09 : 0;
  const totalPitch = rig.smoothPitch + recoilPitch - flinchPitch;

  // Pitch around _worldRight tilts the -Z-facing soldier straight UP when totalPitch > 0, straight DOWN when < 0!
  if (rig.bones.spine1) {
    rotateBoneAroundWorldAxis(rig.bones.spine1, _worldRight, totalPitch * 0.34);
    rotateBoneAroundWorldAxis(rig.bones.spine1, _worldFwd, rig.smoothLean * 0.5);
    rig.bones.spine1.updateMatrixWorld(true);
  }
  if (rig.bones.spine2) {
    rotateBoneAroundWorldAxis(rig.bones.spine2, _worldRight, totalPitch * 0.36);
    rotateBoneAroundWorldAxis(rig.bones.spine2, _worldFwd, rig.smoothLean * 0.5);
    rig.bones.spine2.updateMatrixWorld(true);
  }
  if (rig.bones.head) {
    // Auto-level head horizon smoothly across Neck (45%) + Head (55%) so every operator ALWAYS looks straight at target pitch!
    rig.bones.head.getWorldQuaternion(_boneWorldQ);
    _tmpWorldA.set(0, 0, 1).applyQuaternion(_boneWorldQ); // Head local +Z is face forward vector
    const curHeadPitch = Math.asin(Math.max(-0.98, Math.min(0.98, _tmpWorldA.y)));
    const desiredHeadPitch = Math.max(-0.75, Math.min(0.75, totalPitch));
    const headPitchFix = Math.max(-0.95, Math.min(0.95, desiredHeadPitch - curHeadPitch));
    if (rig.bones.neck) {
      rotateBoneAroundWorldAxis(rig.bones.neck, _worldRight, headPitchFix * 0.45);
      rig.bones.neck.updateMatrixWorld(true);
      rotateBoneAroundWorldAxis(rig.bones.head, _worldRight, headPitchFix * 0.55);
    } else {
      rotateBoneAroundWorldAxis(rig.bones.head, _worldRight, headPitchFix);
    }
    rig.bones.head.updateMatrixWorld(true);
  }

  soldierMesh.updateMatrixWorld(true);

  // 6. PER-WEAPON-CATEGORY ERGONOMIC WEAPON MOUNT + 2-BONE ANALYTICAL ARM IK
  // Guarantees structurally accurate arm & hand grips for pistols, Dual Elites, rifles, SMGs, shotguns, snipers, LMG, knife, grenades, C4 & shield!
  const reloadW = rig.upperActions.reload ? rig.upperActions.reload.getEffectiveWeight() : 0;
  const throwW = rig.upperActions.throw ? rig.upperActions.throw.getEffectiveWeight() : 0;
  const ikWeight = Math.max(0, 1 - Math.max(reloadW, throwW) * 1.4);

  if (rig.bones.rArm && rig.bones.lArm && rig.bones.rFore && rig.bones.lFore && rig.bones.rHand && rig.bones.lHand && rig.bones.spine2) {
    const prof = getWeaponGripProfile(ud.currentWeaponId || 'glock');
    const recoilBack = rig.recoilTimer > 0 ? Math.sin((rig.recoilTimer / 0.11) * Math.PI) * 0.036 : 0;

    // Measure live animated shoulder geometry in soldier-local space (adapts cleanly to Carrie 1.68m vs Karachenko 1.80m!)
    rig.bones.rArm.getWorldPosition(_ikShR);
    rig.bones.lArm.getWorldPosition(_ikShL);
    rig.bones.spine2.getWorldPosition(_ikSp2);
    const armLen = Math.max(
      0.38,
      _ikShR.distanceTo(rig.bones.rFore.getWorldPosition(_tmpWorldA)) +
      _tmpWorldA.distanceTo(rig.bones.rHand.getWorldPosition(_tmpWorldB))
    );
    soldierMesh.worldToLocal(_ikShR);
    soldierMesh.worldToLocal(_ikShL);
    soldierMesh.worldToLocal(_ikSp2);

    const shCenterX = (_ikShR.x + _ikShL.x) * 0.5;
    const shCenterY = (_ikShR.y + _ikShL.y) * 0.5;
    const shCenterZ = (_ikShR.z + _ikShL.z) * 0.5;
    const shHalf = Math.max(0.11, Math.abs(_ikShR.x - _ikShL.x) * 0.5);

    // Subtle organic breathing & stride sway so IK arms feel alive (never robotic!)
    const breathY = Math.sin(timeSec * 2.1) * 0.004;
    const moveBobY = speed > 0.4 ? Math.sin(timeSec * (speed > 3.5 ? 11.5 : 7.5)) * 0.008 : 0;

    // Rotate chest-relative mount offset by aim pitch around local +X (zero allocation!)
    _ikPitchQ.setFromAxisAngle(_ikXAxis, totalPitch);

    const isRatioX = prof.category !== 'pistol' && prof.category !== 'c4';
    const mx = isRatioX ? (prof.mount[0] * shHalf) : prof.mount[0];
    const my = prof.mount[1] + breathY + moveBobY;
    const mz = prof.mount[2] * armLen + recoilBack;

    _ikMountLocal.set(mx, my, mz).applyQuaternion(_ikPitchQ);
    ud.weaponMount.position.set(shCenterX + _ikMountLocal.x, shCenterY + _ikMountLocal.y, shCenterZ + _ikMountLocal.z);
    ud.weaponMount.rotation.set(totalPitch, 0, 0, 'YXZ');
    ud.weaponMount.updateMatrixWorld(true);

    // Dual Elites: mirror left pistol cleanly on leftWeaponMount!
    if (prof.category === 'dual_pistol' && ud.leftWeaponMount) {
      const lmx = prof.leftMount[0] * shHalf;
      const lmy = prof.leftMount[1] + breathY + moveBobY;
      const lmz = prof.leftMount[2] * armLen + recoilBack;
      _ikMountLocal.set(lmx, lmy, lmz).applyQuaternion(_ikPitchQ);
      ud.leftWeaponMount.position.set(shCenterX + _ikMountLocal.x, shCenterY + _ikMountLocal.y, shCenterZ + _ikMountLocal.z);
      ud.leftWeaponMount.rotation.set(totalPitch, 0, 0, 'YXZ');
      ud.leftWeaponMount.updateMatrixWorld(true);
    }

    if (ikWeight > 0.01) {
      // Forward aiming direction in world space (weapon -Z axis)
      _ikAimFwd.set(0, 0, -1).applyQuaternion(ud.weaponMount.getWorldQuaternion(_boneWorldQ)).normalize();

      // Convert soldier-local elbow pole vectors into world space
      const soldierWorldQ = soldierMesh.getWorldQuaternion(_deltaWorldQ);
      _ikRPole.set(prof.rPole[0], prof.rPole[1], prof.rPole[2]).applyQuaternion(soldierWorldQ).normalize();
      _ikLPole.set(prof.lPole[0], prof.lPole[1], prof.lPole[2]).applyQuaternion(soldierWorldQ).normalize();

      // Right hand world grip target on weaponMount
      _ikRTarg.set(prof.rGrip[0], prof.rGrip[1], prof.rGrip[2]);
      ud.weaponMount.localToWorld(_ikRTarg);

      // Left hand world target: either leftWeaponMount (Dual Elites), weaponMount forend/left-grip, or left-side chest guard (knife/grenades)
      if (prof.category === 'dual_pistol' && ud.leftWeaponMount) {
        _ikLTarg.set(prof.lGrip[0], prof.lGrip[1], prof.lGrip[2]);
        ud.leftWeaponMount.localToWorld(_ikLTarg);
      } else if (prof.lGrip) {
        _ikLTarg.set(prof.lGrip[0], prof.lGrip[1], prof.lGrip[2]);
        ud.weaponMount.localToWorld(_ikLTarg);
      } else if (prof.lChest) {
        _ikMountLocal.set(prof.lChest[0] * shHalf, prof.lChest[1] + breathY, prof.lChest[2] * armLen).applyQuaternion(_ikPitchQ);
        _ikLTarg.set(shCenterX + _ikMountLocal.x, shCenterY + _ikMountLocal.y, shCenterZ + _ikMountLocal.z);
        soldierMesh.localToWorld(_ikLTarg);
      }

      // Solve BOTH arms analytically — guaranteed zero crossing arms & exact weapon grip contact!
      solveTwoBoneArmIK(rig.bones.rArm, rig.bones.rFore, rig.bones.rHand, rig.bones.rHandTip, _ikRTarg, _ikRPole, _ikAimFwd, ikWeight);
      solveTwoBoneArmIK(rig.bones.lArm, rig.bones.lFore, rig.bones.lHand, rig.bones.lHandTip, _ikLTarg, _ikLPole, prof.lFreeHand ? null : _ikAimFwd, ikWeight);
    }
  } else if (rig.bones.rHand) {
    rig.bones.rHand.getWorldPosition(_tmpWorldA);
    soldierMesh.worldToLocal(_tmpWorldA);
    ud.weaponMount.position.set(_tmpWorldA.x, _tmpWorldA.y + 0.04, _tmpWorldA.z - 0.04);
    ud.weaponMount.rotation.set(totalPitch, 0, 0, 'YXZ');
  }

  // 7. LOCK TERRORIST C4 BACKPACK TO ANIMATED SPINE2 UPPER BACK
  if (hasC4 && rig.bones.spine2) {
    rig.bones.spine2.getWorldPosition(_tmpWorldA);
    soldierMesh.worldToLocal(_tmpWorldA);
    ud.c4Holder.position.set(_tmpWorldA.x, _tmpWorldA.y + 0.02, _tmpWorldA.z + 0.17);
    ud.c4Holder.rotation.x = -rig.smoothPitch * 0.55;
  }
}
