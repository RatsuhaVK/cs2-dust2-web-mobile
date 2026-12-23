// Realistic Rigged 3D Special Forces (CT SWAT) & Terrorist (T) Character System
// Uses ready-made Mixamo-rigged SkinnedMesh GLBs (/models/ct_swat.glb & /models/t_soldier.glb)
// with split-body motion-captured locomotion, crouch, jump, spine aim-pitch, hit flinch, death & hand-tracked 3D weapons

import * as THREE from '/vendor/three.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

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

const sharedMats = {
  gunMetal: new THREE.MeshStandardMaterial({ map: gunReceiverTex, roughness: 0.42, metalness: 0.35 }),
  darkSteel: new THREE.MeshStandardMaterial({ color: 0x1e2229, roughness: 0.48, metalness: 0.32 }),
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
  muzzleFlash: new THREE.MeshBasicMaterial({
    color: 0xffd24c,
    transparent: true,
    opacity: 0.94,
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
// 2. 3D WEAPON BUILDER (FIRST-PERSON VIEWMODELS & THIRD-PERSON HAND PROPS)
// ============================================================================
export function buildWeaponMesh(weaponId, team = 'CT', isFirstPerson = true) {
  const g = new THREE.Group();
  const sleeve = team === 'T' ? sharedMats.sleeveT : sharedMats.sleeveCt;

  if (isFirstPerson) {
    // Sculpted rounded forearms & tactical fingerless gloves
    const rightForearm = cyl(0.036, 0.042, 0.24, sleeve, 0.035, -0.10, 0.23, Math.PI / 2 + 0.18, 12);
    const rightGlove = box(0.064, 0.064, 0.13, sharedMats.glove, 0.03, -0.08, 0.07, 0.18);
    const leftForearm = cyl(0.034, 0.040, 0.25, sleeve, -0.075, -0.095, 0.05, Math.PI / 2 + 0.14, 12);
    leftForearm.rotation.y = 0.26;
    const leftGlove = box(0.060, 0.060, 0.14, sharedMats.glove, -0.04, -0.072, -0.11, 0.14);
    leftGlove.rotation.y = 0.26;
    g.add(rightForearm, rightGlove, leftForearm, leftGlove);
  }

  let muzzleZ = -0.55;
  let twoHanded = false;

  switch (weaponId) {
    case 'ak47': {
      twoHanded = true;
      g.add(box(0.052, 0.076, 0.34, sharedMats.gunMetal, 0, 0, -0.08));
      g.add(box(0.048, 0.062, 0.22, sharedMats.akWood, 0, -0.004, -0.34));
      g.add(box(0.044, 0.082, 0.22, sharedMats.akWood, 0, -0.032, 0.18, -0.20));
      g.add(cyl(0.012, 0.014, 0.34, sharedMats.darkSteel, 0, 0.012, -0.58));
      g.add(cyl(0.010, 0.010, 0.24, sharedMats.gunMetal, 0, 0.035, -0.46));
      g.add(box(0.008, 0.036, 0.022, sharedMats.darkSteel, 0, 0.039, -0.71));
      g.add(box(0.038, 0.185, 0.066, sharedMats.darkSteel, 0, -0.122, -0.16, 0.35));
      g.add(box(0.036, 0.11, 0.045, sharedMats.akWood, 0, -0.08, 0.03, -0.24));
      muzzleZ = -0.76;
      break;
    }
    case 'm4a1s': {
      twoHanded = true;
      g.add(box(0.054, 0.082, 0.33, sharedMats.gunMetal, 0, 0, -0.07));
      g.add(box(0.026, 0.024, 0.19, sharedMats.darkSteel, 0, 0.053, -0.06));
      g.add(cyl(0.025, 0.025, 0.24, sharedMats.darkSteel, 0, 0.006, -0.35));
      g.add(cyl(0.013, 0.013, 0.15, sharedMats.gunMetal, 0, 0.006, -0.52));
      g.add(cyl(0.021, 0.021, 0.25, sharedMats.darkSteel, 0, 0.006, -0.71));
      g.add(box(0.045, 0.090, 0.20, sharedMats.darkSteel, 0, -0.01, 0.18));
      g.add(box(0.036, 0.16, 0.062, sharedMats.gunMetal, 0, -0.11, -0.13, 0.14));
      muzzleZ = -0.85;
      break;
    }
    case 'awp':
    case 'ssg08': {
      twoHanded = true;
      const stockMat = weaponId === 'awp' ? sharedMats.awpGreen : sharedMats.darkSteel;
      g.add(box(0.058, 0.086, 0.56, stockMat, 0, -0.015, -0.08));
      g.add(box(0.050, 0.10, 0.24, stockMat, 0, -0.025, 0.28));
      g.add(cyl(0.015, 0.018, 0.56, sharedMats.gunMetal, 0, 0.022, -0.62));
      g.add(box(0.038, 0.036, 0.056, sharedMats.darkSteel, 0, 0.022, -0.90));
      g.add(cyl(0.022, 0.022, 0.30, sharedMats.darkSteel, 0, 0.080, -0.12));
      g.add(cyl(0.031, 0.024, 0.07, sharedMats.darkSteel, 0, 0.080, -0.29));
      g.add(cyl(0.026, 0.022, 0.06, sharedMats.darkSteel, 0, 0.080, 0.05));
      muzzleZ = -0.94;
      break;
    }
    case 'deagle': {
      g.add(box(0.046, 0.064, 0.26, sharedMats.chrome, 0, 0.016, -0.14));
      g.add(box(0.040, 0.115, 0.052, sharedMats.darkSteel, 0, -0.06, -0.03, -0.22));
      muzzleZ = -0.30;
      break;
    }
    case 'usps':
    case 'glock': {
      const silenced = weaponId === 'usps';
      const slideMat = silenced ? sharedMats.chrome : sharedMats.gunMetal;
      g.add(box(0.039, 0.053, 0.21, slideMat, 0, 0.012, -0.11));
      g.add(box(0.036, 0.105, 0.046, sharedMats.darkSteel, 0, -0.058, -0.03, -0.2));
      if (silenced) {
        g.add(cyl(0.017, 0.017, 0.19, sharedMats.darkSteel, 0, 0.014, -0.30));
        muzzleZ = -0.41;
      } else {
        muzzleZ = -0.23;
      }
      break;
    }
    case 'mp9': {
      twoHanded = true;
      g.add(box(0.050, 0.076, 0.30, sharedMats.gunMetal, 0, 0.006, -0.12));
      g.add(cyl(0.022, 0.022, 0.16, sharedMats.darkSteel, 0, 0.004, -0.33));
      g.add(cyl(0.012, 0.012, 0.09, sharedMats.gunMetal, 0, 0.008, -0.44));
      g.add(box(0.030, 0.17, 0.040, sharedMats.darkSteel, 0, -0.105, -0.16, 0.22));
      g.add(box(0.038, 0.070, 0.16, sharedMats.darkSteel, 0, -0.01, 0.10));
      muzzleZ = -0.49;
      break;
    }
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

  const flash = new THREE.Group();
  const f1 = new THREE.Mesh(new THREE.PlaneGeometry(0.20, 0.20), sharedMats.muzzleFlash);
  const f2 = f1.clone();
  f2.rotation.z = Math.PI / 4;
  flash.add(f1, f2);
  flash.position.set(0, 0.016, muzzleZ);
  flash.visible = false;
  g.add(flash);

  g.userData.muzzleFlash = flash;
  g.userData.muzzlePos = new THREE.Vector3(0, 0.016, muzzleZ);
  g.userData.twoHanded = twoHanded;
  return g;
}

// ============================================================================
// 3. MIXAMO SKELETON RETARGETING & SPLIT-BODY MOTION-CAPTURE CLIP ENGINE
// ============================================================================
const UPPER_BODY_RE = /Spine|Neck|Head|Shoulder|Arm|Hand|Thumb|Index|Middle|Ring|Pinky/;
const TARGET_STAND_HEIGHT = 1.78; // Matches PLAYER_CONSTANTS.STAND_HEIGHT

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
  lFoot: 'LeftFoot',
  rFoot: 'RightFoot',
  lToe: 'LeftToeBase',
  rToe: 'RightToeBase'
};

// Normalizes 'mixamorig:RightHand_011', 'mixamorigRightHand', etc. -> 'RightHand'
function boneKey(name = '') {
  return name.replace(/^mixamorig:?/, '').replace(/_\d+$/, '');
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

function splitClip(clip, upper) {
  if (!clip) return null;
  const tracks = clip.tracks.filter((t) => {
    const nodeName = THREE.PropertyBinding.parseTrackName(t.name).nodeName;
    const key = boneKey(nodeName);
    if (key === 'Hips') return !upper;
    return upper ? UPPER_BODY_RE.test(key) : !UPPER_BODY_RE.test(key);
  });
  return new THREE.AnimationClip(`${clip.name}_${upper ? 'up' : 'lo'}`, clip.duration, tracks);
}

// Smooth out the first 3 lead-in frames of idle loops so feet stay rock-steady across loop wraps
function cleanIdleLowerClip(clip) {
  const lower = splitClip(clip, false)?.clone();
  if (!lower) return null;
  for (const track of lower.tracks) {
    const { times, values } = track;
    const size = track.getValueSize();
    for (let i = 0; i < times.length && times[i] < 0.1; i++) {
      values.copyWithin(i * size, values.length - size);
    }
  }
  return lower;
}

// Retargets Mixamo-convention AnimationClips from t_soldier.glb onto ct_swat.glb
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

function applyCTMaterials(scene) {
  // Remove floating HeadphonesT prop authored above the tactical cap in ct_swat.glb
  const toRemove = [];
  scene.traverse((o) => {
    if (o.isMesh && /Headphone/i.test(o.material?.name || '')) {
      toRemove.push(o);
    }
  });
  for (const o of toRemove) o.parent?.remove(o);

  // Color-grade embedded PBR WebP tactical suit textures into Counter-Terrorist Urban Navy SWAT!
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const next = mats.map((orig) => {
      const m = orig.clone();
      const name = m.name || '';
      if (/Head/i.test(name)) {
        m.color.setHex(0xd8e2f0);
      } else if (/Cap/i.test(name)) {
        m.color.setHex(0x3f6496); // SWAT Navy Tactical Helmet/Cap
      } else if (/Plate|Pads|Puches/i.test(name)) {
        m.color.setHex(0x4b6a94); // Ballistic Navy-Slate Armor Rig
      } else {
        m.color.setHex(0x6b96cc); // SWAT Urban Blue-Navy Combat Suit
      }
      m.metalness = Math.min(m.metalness ?? 0.15, 0.24);
      m.roughness = Math.max(m.roughness ?? 0.65, 0.48);
      return m;
    });
    o.material = Array.isArray(o.material) ? next : next[0];
  });
}

function applyTerroristMaterials(scene) {
  // Style t_soldier.glb into Dust 2 Elite Insurgent / Paramilitary Fighter with fabric-twill bump detail
  const bump = getFabricBumpTexture();
  const palette = {
    Soldier_Clothes:  { color: 0xb99362, roughness: 0.82, metalness: 0.04, bumpScale: 0.012 }, // Desert sand cargo pants
    Soldier_Fabric:   { color: 0x766846, roughness: 0.80, metalness: 0.04, bumpScale: 0.012 }, // Olive-tan rebel field jacket
    Soldier_Armor:    { color: 0x3b2c20, roughness: 0.66, metalness: 0.12, bumpScale: 0.008 }, // Dark leather/kevlar chest rig
    Soldier_Elements: { color: 0x2a231d, roughness: 0.62, metalness: 0.18, bumpScale: 0.005 }, // Straps, holster & belt gear
    Soldier_Iron:     { color: 0x4b5158, roughness: 0.42, metalness: 0.30, bumpScale: 0 },
    Soldier_Metal:    { color: 0x5c636b, roughness: 0.38, metalness: 0.32, bumpScale: 0 },
    Soldier_Skin:     { color: 0xd49b72, roughness: 0.62, metalness: 0.02, bumpScale: 0 },     // Natural human skin
    Soldier_Flesh:    { color: 0xc28660, roughness: 0.65, metalness: 0.02, bumpScale: 0 },
    Soldier_Glass:    { color: 0x161215, roughness: 0.18, metalness: 0.28, bumpScale: 0 },     // Dark tinted Leet shades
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

function buildTeamTemplate(team, baseScene, rawClips) {
  baseScene.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(baseScene);
  const bones = findRigBones(baseScene);
  const topY = bones.headTop
    ? bones.headTop.getWorldPosition(new THREE.Vector3()).y
    : bb.max.y;

  const rawHeight = Math.max(0.5, topY - bb.min.y);
  const scale = TARGET_STAND_HEIGHT / rawHeight;
  let yOffset = -bb.min.y * scale;

  // Bind-pose sole thickness (distance from ankle/toe bone down to boot sole bottom)
  const bindFootY = bones.lFoot
    ? bones.lFoot.getWorldPosition(new THREE.Vector3()).y
    : bb.min.y + 0.11;
  const soleThickness = Math.max(0.04, (bindFootY - bb.min.y) * scale);

  const byName = new Map(rawClips.map((c) => [c.name, c]));
  const pick = (...names) => names.map((n) => byName.get(n)).find(Boolean);

  const lower = {
    idle: cleanIdleLowerClip(pick('idle', 'aim_idle')),
    walk: splitClip(pick('aim_walk', 'walk'), false),
    run: splitClip(pick('aim_run', 'run'), false),
    sprint: splitClip(pick('aim_sprint', 'sprint', 'aim_run'), false),
    crouchIdle: cleanIdleLowerClip(pick('aim_crouch_idle', 'crouch_idle')),
    crouchWalk: splitClip(pick('aim_crouch_walk', 'crouch_walk'), false),
    jump: splitClip(pick('jump_loop', 'aim_idle'), false)
  };

  const upper = {
    aim: splitClip(pick('aim_idle', 'idle'), true),
    aimCrouch: splitClip(pick('aim_crouch_idle', 'aim_idle'), true),
    reload: splitClip(pick('reload'), true),
    throw: splitClip(pick('throw'), true)
  };

  const death = pick('death');

  // Auto-calibrate exact ground contact during live idle pose so boots NEVER float or sink!
  if (lower.idle) {
    const probe = SkeletonUtils.clone(baseScene);
    probe.scale.setScalar(scale);
    probe.position.y = yOffset;
    const probeBones = findRigBones(probe);
    const probeMixer = new THREE.AnimationMixer(probe);
    const act = probeMixer.clipAction(lower.idle);
    act.play();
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
    if (o.isSkinnedMesh) {
      o.computeBoundingSphere();
    }
  });

  return {
    team,
    scene: baseScene,
    scale,
    yOffset,
    lower,
    upper,
    death
  };
}

const characterTemplates = { CT: null, T: null };
let preloadPromise = null;
const pendingSoldiers = new Set();

export function preloadCharacterModels() {
  if (preloadPromise) return preloadPromise;
  if (typeof window === 'undefined') return Promise.resolve(null);

  const loader = new GLTFLoader();
  preloadPromise = Promise.all([
    loader.loadAsync('/models/t_soldier.glb'),
    loader.loadAsync('/models/ct_swat.glb')
  ])
    .then(([tGltf, ctGltf]) => {
      applyTerroristMaterials(tGltf.scene);
      applyCTMaterials(ctGltf.scene);

      const ctClips = retargetMixamoClips(tGltf.animations, tGltf.scene, ctGltf.scene);

      characterTemplates.T = buildTeamTemplate('T', tGltf.scene, tGltf.animations);
      characterTemplates.CT = buildTeamTemplate('CT', ctGltf.scene, ctClips);

      // Upgrade any already-spawned soldier roots immediately in place!
      for (const root of pendingSoldiers) {
        if (characterTemplates[root.userData.team]) {
          attachRiggedInstance(root, characterTemplates[root.userData.team]);
          pendingSoldiers.delete(root);
        }
      }
      return characterTemplates;
    })
    .catch((err) => {
      console.error('Failed to load rigged character GLBs:', err);
      return null;
    });

  return preloadPromise;
}

// Instantiate a cloned SkinnedMesh + AnimationMixer + bone sockets onto a soldier root Group
function attachRiggedInstance(root, tpl) {
  const ud = root.userData;
  while (ud.visualHolder.children.length > 0) {
    ud.visualHolder.remove(ud.visualHolder.children[0]);
  }

  const model = SkeletonUtils.clone(tpl.scene);
  model.scale.setScalar(tpl.scale);
  model.position.y = tpl.yOffset;
  model.rotation.y = Math.PI; // Mixamo faces +Z; game yaw 0 faces -Z

  // Deduplicate cloned Skeleton instances across multi-part clothing SkinnedMeshes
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

  // Subtle tactical team identification armbands on upper sleeves
  const bandMat = tpl.team === 'CT' ? sharedMats.ctBand : sharedMats.tBand;
  const bandRadius = 0.058 / tpl.scale;
  const bandHeight = 0.055 / tpl.scale;
  for (const armBone of [bones.lArm, bones.rArm]) {
    if (!armBone) continue;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(bandRadius, bandRadius * 0.96, bandHeight, 12, 1, true),
      bandMat
    );
    band.material.side = THREE.DoubleSide;
    band.position.set(0, 0.09 / tpl.scale, 0);
    armBone.add(band);
  }

  // Build split-body AnimationMixer actions
  const mixer = new THREE.AnimationMixer(model);
  const lowerActions = {};
  for (const [key, clip] of Object.entries(tpl.lower)) {
    if (!clip) continue;
    const act = mixer.clipAction(clip);
    act.play();
    act.setEffectiveWeight(key === 'idle' ? 1 : 0);
    lowerActions[key] = act;
  }

  const upperActions = {};
  for (const [key, clip] of Object.entries(tpl.upper)) {
    if (!clip) continue;
    const act = mixer.clipAction(clip);
    if (key === 'reload' || key === 'throw') {
      act.setLoop(THREE.LoopOnce, 1);
      act.clampWhenFinished = false;
      act.setEffectiveWeight(0);
    } else {
      act.play();
      act.setEffectiveWeight(key === 'aim' ? 1 : 0);
    }
    upperActions[key] = act;
  }

  let deathAction = null;
  if (tpl.death) {
    deathAction = mixer.clipAction(tpl.death);
    deathAction.setLoop(THREE.LoopOnce, 1);
    deathAction.clampWhenFinished = true;
    deathAction.setEffectiveWeight(0);
  }

  ud.rigged = {
    tpl,
    model,
    bones,
    mixer,
    lowerActions,
    upperActions,
    deathAction,
    lowerWeights: {
      idle: 1,
      walk: 0,
      run: 0,
      sprint: 0,
      crouchIdle: 0,
      crouchWalk: 0,
      jump: 0
    },
    crouchBlend: 0,
    isDead: false,
    lastHp: 100,
    flinchTimer: 0,
    smoothPitch: 0,
    smoothLean: 0
  };
}

// ============================================================================
// 4. PUBLIC CHARACTER CREATION & 60 FPS REALISTIC POSE / ANIMATION STEPPER
// ============================================================================
export function createSoldierMesh(team = 'CT') {
  preloadCharacterModels();

  const root = new THREE.Group();
  const visualHolder = new THREE.Group();
  root.add(visualHolder);

  // Held 3D weapon mount in character-local space (tracks animated RightHand & LeftHand bones!)
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.14, 1.32, -0.18);
  root.add(weaponMount);

  // C4 Explosive Pack on Terrorist carrier's back (tracks animated Spine2 torso bone!)
  const c4Holder = new THREE.Group();
  const c4Pack = box(0.19, 0.25, 0.10, sharedMats.c4Body, 0, 0, 0);
  const c4PackLed = box(0.032, 0.032, 0.02, sharedMats.c4Led, 0.05, 0.07, 0.055);
  c4Holder.add(c4Pack, c4PackLed);
  c4Holder.position.set(0, 1.22, 0.18);
  c4Holder.visible = false;
  root.add(c4Holder);

  root.userData = {
    team,
    visualHolder,
    weaponMount,
    c4Holder,
    c4PackLed,
    currentWeaponId: null,
    thirdPersonFlash: null,
    twoHandedWeapon: false,
    rigged: null,
    lastPoseTime: null
  };

  if (characterTemplates[team]) {
    attachRiggedInstance(root, characterTemplates[team]);
  } else {
    // Brief smooth capsule silhouette while GLBs decode (<150ms on first page load)
    const tempMat = team === 'CT' ? sharedMats.sleeveCt : sharedMats.sleeveT;
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.95, 6, 12), tempMat);
    body.position.y = 0.85;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), sharedMats.skin);
    head.position.y = 1.58;
    visualHolder.add(body, head);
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
  const wm = buildWeaponMesh(weaponId, ud.team, false);
  ud.weaponMount.add(wm);
  ud.thirdPersonFlash = wm.userData.muzzleFlash;
  ud.twoHandedWeapon = Boolean(wm.userData.twoHanded);
}

const _tmpWorldA = new THREE.Vector3();
const _tmpWorldB = new THREE.Vector3();
const _tmpQ = new THREE.Quaternion();
const _axisX = new THREE.Vector3(1, 0, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);

export function updateSoldierPose(soldierMesh, ch, timeSec, dtArg) {
  const ud = soldierMesh.userData;
  const dt = dtArg !== undefined
    ? dtArg
    : (ud.lastPoseTime !== null ? Math.min(0.05, Math.max(0.001, timeSec - ud.lastPoseTime)) : 1 / 60);
  ud.lastPoseTime = timeSec;

  soldierMesh.position.set(ch.x, ch.y, ch.z);
  soldierMesh.rotation.y = ch.yaw || 0;

  setSoldierWeapon(soldierMesh, ch.activeWeapon || 'knife');

  const hasC4 = Boolean(ch.hasC4) && ch.alive && ch.hp > 0;
  ud.c4Holder.visible = hasC4;
  if (hasC4) {
    ud.c4PackLed.visible = Math.floor(timeSec * 3) % 2 === 0;
  }

  const rig = ud.rigged;
  if (!rig) {
    ud.weaponMount.visible = Boolean(ch.alive && ch.hp > 0);
    return;
  }

  // 1. DEATH & RESPAWN STATE TRANSITIONS (Motion-Captured Death Collapse!)
  const deadNow = !ch.alive || ch.hp <= 0;
  if (deadNow) {
    if (!rig.isDead) {
      rig.isDead = true;
      for (const act of Object.values(rig.lowerActions)) act.setEffectiveWeight(0);
      for (const act of Object.values(rig.upperActions)) act.setEffectiveWeight(0);
      if (rig.deathAction) {
        rig.deathAction.reset();
        rig.deathAction.setEffectiveWeight(1);
        rig.deathAction.play();
      }
    }
    rig.mixer.update(dt);
    // Drop weapon beside fallen soldier on ground
    ud.weaponMount.visible = true;
    ud.weaponMount.position.set(0.28, 0.06, -0.15);
    ud.weaponMount.rotation.set(0, 0.4, Math.PI * 0.5);
    return;
  } else if (rig.isDead) {
    // Respawned for new round: restore live combat actions cleanly!
    rig.isDead = false;
    rig.lastHp = ch.hp;
    if (rig.deathAction) {
      rig.deathAction.stop();
      rig.deathAction.setEffectiveWeight(0);
    }
    for (const [k, w] of Object.entries(rig.lowerWeights)) {
      rig.lowerWeights[k] = k === 'idle' ? 1 : 0;
      rig.lowerActions[k]?.setEffectiveWeight(rig.lowerWeights[k]);
    }
    rig.upperActions.aim?.setEffectiveWeight(1);
    rig.upperActions.aimCrouch?.setEffectiveWeight(0);
  }

  ud.weaponMount.visible = true;

  // Detect hit flinch when HP drops
  if (ch.hp < rig.lastHp) {
    rig.flinchTimer = 0.24;
  }
  rig.lastHp = ch.hp;
  if (rig.flinchTimer > 0) {
    rig.flinchTimer = Math.max(0, rig.flinchTimer - dt);
  }

  // 2. LOWER-BODY LOCOMOTION BLENDING (Idle / Walk / Run / Sprint / Crouch / Jump)
  const vx = ch.vx || 0;
  const vz = ch.vz || 0;
  const speed = Math.hypot(vx, vz);
  const onGround = ch.onGround !== false;
  const crouching = Boolean(ch.isCrouching);

  // Project world velocity onto character forward (-sin(yaw), -cos(yaw)) & right (cos(yaw), -sin(yaw))
  const sinY = Math.sin(ch.yaw || 0);
  const cosY = Math.cos(ch.yaw || 0);
  const fwdVel = vx * (-sinY) + vz * (-cosY);
  const rightVel = vx * cosY + vz * (-sinY);
  const dirSign = fwdVel < -0.35 ? -1 : 1; // Natural reverse gait when backpedaling!

  const targets = {
    idle: 0,
    walk: 0,
    run: 0,
    sprint: 0,
    crouchIdle: 0,
    crouchWalk: 0,
    jump: 0
  };

  if (!onGround) {
    targets.jump = 1;
  } else if (crouching) {
    if (speed < 0.25) {
      targets.crouchIdle = 1;
    } else {
      const t = Math.min(1, speed / 2.1);
      targets.crouchIdle = 1 - t;
      targets.crouchWalk = t;
    }
  } else if (speed < 0.22) {
    targets.idle = 1;
  } else if (speed < 2.6) {
    const t = (speed - 0.22) / (2.6 - 0.22);
    targets.idle = 1 - t;
    targets.walk = t;
  } else if (speed < 5.2) {
    const t = (speed - 2.6) / (5.2 - 2.6);
    targets.walk = 1 - t;
    targets.run = t;
  } else {
    const t = Math.min(1, (speed - 5.2) / 1.4);
    targets.run = 1 - t;
    targets.sprint = t;
  }

  const blendRate = Math.min(1, dt * 11);
  let weightSum = 0;
  for (const key of Object.keys(targets)) {
    rig.lowerWeights[key] += (targets[key] - rig.lowerWeights[key]) * blendRate;
    if (rig.lowerWeights[key] < 0.002) rig.lowerWeights[key] = 0;
    weightSum += rig.lowerWeights[key];
  }
  if (weightSum > 0.0001) {
    for (const [key, act] of Object.entries(rig.lowerActions)) {
      act.setEffectiveWeight(rig.lowerWeights[key] / weightSum);
    }
  }

  // Match stride cadence to actual ground speed so boots stay locked to floor tiles without sliding!
  if (rig.lowerActions.walk) rig.lowerActions.walk.timeScale = dirSign * Math.max(0.55, speed / 1.85);
  if (rig.lowerActions.run) rig.lowerActions.run.timeScale = dirSign * Math.max(0.70, speed / 4.25);
  if (rig.lowerActions.sprint) rig.lowerActions.sprint.timeScale = dirSign * Math.max(0.85, speed / 5.75);
  if (rig.lowerActions.crouchWalk) rig.lowerActions.crouchWalk.timeScale = dirSign * Math.max(0.55, speed / 1.55);

  // 3. UPPER-BODY AIMING & CROUCH BLEND
  const targetCrouch = crouching ? 1 : 0;
  rig.crouchBlend += (targetCrouch - rig.crouchBlend) * Math.min(1, dt * 12);
  rig.upperActions.aim?.setEffectiveWeight(1 - rig.crouchBlend);
  rig.upperActions.aimCrouch?.setEffectiveWeight(rig.crouchBlend);

  // Advance skeletal AnimationMixer
  rig.mixer.update(dt);

  // 4. PROCEDURAL SPINE AIM-PITCH, STRAFE LEAN & HIT FLINCH (Layered post-mixer!)
  const clampedPitch = Math.max(-0.95, Math.min(0.95, ch.pitch || 0));
  rig.smoothPitch += (clampedPitch - rig.smoothPitch) * Math.min(1, dt * 15);
  const targetLean = Math.max(-0.14, Math.min(0.14, -rightVel * 0.024));
  rig.smoothLean += (targetLean - rig.smoothLean) * Math.min(1, dt * 10);

  const flinchKick = rig.flinchTimer > 0 ? Math.sin((rig.flinchTimer / 0.24) * Math.PI) * 0.22 : 0;
  // Note: model has rotation.y = Math.PI inside root, so +X bone pitch tilts torso DOWN; -pitch tilts UP toward +ch.pitch!
  const spinePitch = -(rig.smoothPitch * 0.34) - flinchKick;

  for (const spBone of [rig.bones.spine1, rig.bones.spine2]) {
    if (spBone) {
      _tmpQ.setFromAxisAngle(_axisX, spinePitch);
      spBone.quaternion.multiply(_tmpQ);
      if (Math.abs(rig.smoothLean) > 0.001) {
        _tmpQ.setFromAxisAngle(_axisZ, rig.smoothLean * 0.5);
        spBone.quaternion.multiply(_tmpQ);
      }
    }
  }
  if (rig.bones.head) {
    _tmpQ.setFromAxisAngle(_axisX, -(rig.smoothPitch * 0.30) + flinchKick * 0.5);
    rig.bones.head.quaternion.multiply(_tmpQ);
  }

  // Propagate updated bone matrices so RightHand, LeftHand & Spine2 reflect the exact live pose
  soldierMesh.updateMatrixWorld(true);

  // 5. LOCK 3D HELD WEAPON TO ANIMATED RIGHT PALM & FOREHAND AIM LINE
  if (rig.bones.rHand) {
    rig.bones.rHand.getWorldPosition(_tmpWorldA);
    soldierMesh.worldToLocal(_tmpWorldA);

    ud.weaponMount.position.set(_tmpWorldA.x, _tmpWorldA.y + 0.025, _tmpWorldA.z - 0.03);

    let aimYaw = 0;
    let aimPitch = rig.smoothPitch;

    if (ud.twoHandedWeapon && rig.bones.lHand) {
      rig.bones.lHand.getWorldPosition(_tmpWorldB);
      soldierMesh.worldToLocal(_tmpWorldB);
      const dx = _tmpWorldB.x - _tmpWorldA.x;
      const dz = _tmpWorldB.z - _tmpWorldA.z;
      if (Math.hypot(dx, dz) > 0.04) {
        const handYaw = Math.atan2(-dx, -dz);
        // Blend subtle two-hand grip angle with forward aim so gun never swings wildly sideways
        aimYaw = Math.max(-0.32, Math.min(0.32, handYaw * 0.42));
      }
    }
    ud.weaponMount.rotation.set(aimPitch, aimYaw, 0, 'YXZ');
  }

  // 6. LOCK TERRORIST C4 BACKPACK TO ANIMATED SPINE2 UPPER BACK
  if (hasC4 && rig.bones.spine2) {
    rig.bones.spine2.getWorldPosition(_tmpWorldA);
    soldierMesh.worldToLocal(_tmpWorldA);
    ud.c4Holder.position.set(_tmpWorldA.x, _tmpWorldA.y + 0.02, _tmpWorldA.z + 0.17);
    ud.c4Holder.rotation.x = -rig.smoothPitch * 0.5;
  }
}
