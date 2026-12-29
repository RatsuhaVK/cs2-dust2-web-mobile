// 7 Playable Tactical Operators (4 CT + 3 T) with PBR Skins, Procedural Patches & Bone-Attached 3D Gear
// Matches the 7-column reference lineup:
//   CT (Спецназ):     GIGN, SAS, SAS 2, 707
//   T  (Террористы):  Carrie, Karachenko, Lincoln

import * as THREE from '/vendor/three.module.js';

export const OPERATORS = {
  // === CT (Спецназ — первые 4 слева направо) ===
  gign: {
    id: 'gign',
    team: 'CT',
    name: 'GIGN',
    role: 'Баллистический щиток',
    desc: 'Тёмно-синяя форма, шлем с жёлтым броневизором, нашивка G.I.G.N.',
    portrait: '/assets/operators/gign.jpg'
  },
  sas: {
    id: 'sas',
    team: 'CT',
    name: 'SAS',
    role: 'Противогаз и капюшон',
    desc: 'Тёмный капюшон, противогаз со шлангом и двойным фильтром на спине.',
    portrait: '/assets/operators/sas.jpg'
  },
  sas2: {
    id: 'sas2',
    team: 'CT',
    name: 'SAS 2',
    role: 'Балаклава и капюшон',
    desc: 'Капюшон, чёрная балаклава с открытыми глазами, лёгкий MOLLE-жилет.',
    portrait: '/assets/operators/sas2.jpg'
  },
  '707': {
    id: '707',
    team: 'CT',
    name: '707',
    role: 'Спецотряд 707th SMB',
    desc: 'Шлем FAST с тактическими очками, тяжёлый жилет с номером 707 на спине.',
    portrait: '/assets/operators/707.jpg'
  },

  // === T (Террористы — остальные 3 справа) ===
  carrie: {
    id: 'carrie',
    team: 'T',
    name: 'Carrie',
    role: 'Диверсант-разведчик',
    desc: 'Белый тактический топ, чёрные рукава и брюки, длинные волосы, лаймовые акценты.',
    portrait: '/assets/operators/carrie.jpg'
  },
  karachenko: {
    id: 'karachenko',
    team: 'T',
    name: 'Karachenko',
    role: 'Наёмник в дублёнке',
    desc: 'Коричневая дублёнка с меховым воротником, красная жилетка, борода и патронташ.',
    portrait: '/assets/operators/karachenko.jpg'
  },
  lincoln: {
    id: 'lincoln',
    team: 'T',
    name: 'Lincoln',
    role: 'Ветеран-оперативник',
    desc: 'Светлая рубашка с галстуком, оливковый бронежилет с жетоном, седые волосы.',
    portrait: '/assets/operators/lincoln.jpg'
  }
};

export const TEAM_OPERATORS = {
  CT: ['gign', 'sas', 'sas2', '707'],
  T: ['carrie', 'karachenko', 'lincoln']
};

export function resolveOperatorId(team, skinId) {
  const list = TEAM_OPERATORS[team] || TEAM_OPERATORS.CT;
  if (skinId && list.includes(skinId)) return skinId;
  return team === 'T' ? 'karachenko' : 'gign';
}

export function getBotOperatorId(team, index = 0) {
  const list = TEAM_OPERATORS[team] || TEAM_OPERATORS.CT;
  return list[Math.abs(index) % list.length];
}

// ============================================================================
// SHARED PROCEDURAL TEXTURES & CACHED MATERIALS (ZERO RUNTIME BLOAT)
// ============================================================================
const _matCache = new Map();
const _patchCache = new Map();
const _faceTexCache = new Map();
const _headGeoCache = new Map();
const _texLoader = new THREE.TextureLoader();
const _tmpWorldScale = new THREE.Vector3();

function getMat(key, factory) {
  if (!_matCache.has(key)) {
    _matCache.set(key, factory());
  }
  return _matCache.get(key);
}

function getFaceTexture(skinId) {
  if (_faceTexCache.has(skinId)) return _faceTexCache.get(skinId);
  const tex = _texLoader.load(`/assets/operators/faces/${skinId}_face.jpg`);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  _faceTexCache.set(skinId, tex);
  return tex;
}

// Anatomically sculpted 3D human head geometry (oval cranium, tapered jawline, subtle nose bridge & eye sockets)
// with orthographic front planar UV projection matching our 256x256 HD face textures!
function getAnatomicalHeadGeo(isFemale = false) {
  const key = isFemale ? 'female' : 'male';
  if (_headGeoCache.has(key)) return _headGeoCache.get(key);

  const rx = isFemale ? 0.088 : 0.095;
  const ry = isFemale ? 0.114 : 0.120;
  const rz = isFemale ? 0.100 : 0.108;

  const geo = new THREE.SphereGeometry(1, 24, 18);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i);
    const ny = pos.getY(i);
    const nz = pos.getZ(i);

    // Taper lower jaw & chin organically
    const jawT = Math.max(0, Math.min(1, (-ny - 0.12) / 0.88));
    const jawNarrow = 1.0 - (isFemale ? 0.28 : 0.20) * jawT;
    const chinFwd = jawT * (nz > 0 ? 0.08 : -0.10);

    let x = nx * rx * jawNarrow;
    let y = ny * ry;
    let z = nz * rz * (1.0 + chinFwd);

    // Subtle sculpted nose bridge & tip at front center (+Z)
    if (nz > 0.65 && Math.abs(nx) < 0.24 && ny > -0.26 && ny < 0.24) {
      const noseW = Math.cos((nx / 0.24) * Math.PI * 0.5);
      const noseH = Math.sin(((ny + 0.26) / 0.50) * Math.PI);
      z += (isFemale ? 0.011 : 0.014) * noseW * noseH;
    }

    pos.setXYZ(i, x, y, z);

    // Clean front orthographic UV projection (+X is character's left = right side of front photo!)
    // Slightly inset span crops away neutral studio margins so cheeks blend cleanly into sideColorHex
    const u = Math.max(0.06, Math.min(0.94, 0.5 + x / (rx * 2.24)));
    const v = Math.max(0.05, Math.min(0.95, 0.5 + y / (ry * 2.12)));
    uv.setXY(i, u, v);
  }
  geo.computeVertexNormals();
  _headGeoCache.set(key, geo);
  return geo;
}

// Blended front-face PBR material: crisp HD photo-projected face in front, smooth skin/hair blend on sides & back (0 UV stretch!)
function getSculptedFaceMat(skinId, sideColorHex) {
  return getMat(`sculpted_face_${skinId}`, () => {
    const faceTex = getFaceTexture(skinId);
    const sideCol = new THREE.Color(sideColorHex);
    const m = new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.56,
      metalness: 0.02
    });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uSideColor = { value: sideCol };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vLocalN;')
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvLocalN = normalize(objectNormal);');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vLocalN;\nuniform vec3 uSideColor;')
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          float faceMask = smoothstep(0.18, 0.56, vLocalN.z);
          diffuseColor.rgb = mix(uSideColor, diffuseColor.rgb, faceMask);`
        );
    };
    m.customProgramCacheKey = () => `sculpted_face_v2_${skinId}`;
    return m;
  });
}

function getStencilPatchTexture(text, { bg = '#1b1f26', fg = '#eef3fa', border = '#3f4756', font = '900 44px sans-serif', w = 192, h = 80 } = {}) {
  const key = `${text}|${bg}|${fg}|${w}x${h}`;
  if (_patchCache.has(key)) return _patchCache.get(key);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = border;
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, w - 6, h - 6);
  ctx.fillStyle = fg;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _patchCache.set(key, tex);
  return tex;
}

// Creates a meter-normalized child Group mounted onto a bone regardless of cm vs m GLB armature scale!
function createBoneMount(bone) {
  if (!bone) return null;
  bone.getWorldScale(_tmpWorldScale);
  const ws = Math.max(0.001, Math.abs(_tmpWorldScale.x));
  const mount = new THREE.Group();
  mount.scale.setScalar(1 / ws);
  bone.add(mount);
  return mount;
}

function addPart(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ============================================================================
// PER-OPERATOR MATERIAL PALETTES (APPLIED TO CLONED GLB MESHES)
// ============================================================================
// Note: ct_swat.glb has a dark baked diffuse texture map, so tints stay in mid-high value
// range (0x48..0x7c) so textures stay crisp and readable in overcast daylight!
const CT_PALETTES = {
  gign: {
    head: 0x626c7c,
    suit: 0x5c84cc,   // Rich French GIGN navy blue (multiplied over dark GLB cloth map)
    vest: 0x48505e,   // Charcoal ballistic plate carrier
    pads: 0x3e4652,
    hideCap: true,
    hideHead: true
  },
  sas: {
    head: 0x4a525e,
    suit: 0x545d6a,   // Readable urban charcoal-black suit
    vest: 0x666f5c,   // Distinct dark olive-charcoal assault vest
    pads: 0x444b48,
    hideCap: true
  },
  sas2: {
    head: 0x525a68,
    suit: 0x5e6b82,   // Dark slate-navy SAS 2 uniform
    vest: 0x766c62,   // Distinct brownish-charcoal MOLLE vest
    pads: 0x4b4f58,
    hideCap: true,
    hideHead: true
  },
  '707': {
    head: 0x505866,
    suit: 0x526a92,   // Steel-navy 707 combat shirt & pants
    vest: 0x424a56,   // Heavy matte charcoal-black plate carrier
    pads: 0x3b424d,
    hideCap: true
  }
};

// Bind-pose vertical zone split for t_soldier.glb (bind Y spans 0.00m soles -> ~1.16m waist -> ~1.78m neck -> 2.10m head top)
// Optional clipHeadY cleanly discards the old faceless masked helmet above the neck so our real sculpted textured head replaces it!
function applyHeightZoneSplit(mat, lowerHex, upperHex, headHex, waistY = 1.16, neckY = 1.77, clipHeadY = 0.0) {
  const cLower = new THREE.Color(lowerHex);
  const cUpper = new THREE.Color(upperHex);
  const cHead = new THREE.Color(headHex);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uZoneLower = { value: cLower };
    shader.uniforms.uZoneUpper = { value: cUpper };
    shader.uniforms.uZoneHead = { value: cHead };
    shader.uniforms.uWaistY = { value: waistY };
    shader.uniforms.uNeckY = { value: neckY };
    shader.uniforms.uClipHeadY = { value: clipHeadY };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vBindY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBindY = position.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vBindY;\nuniform vec3 uZoneLower;\nuniform vec3 uZoneUpper;\nuniform vec3 uZoneHead;\nuniform float uWaistY;\nuniform float uNeckY;\nuniform float uClipHeadY;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (uClipHeadY > 0.0 && vBindY > uClipHeadY) discard;
        float upperMix = smoothstep(uWaistY - 0.04, uWaistY + 0.04, vBindY);
        float headMix  = smoothstep(uNeckY - 0.03, uNeckY + 0.04, vBindY);
        vec3 zoneCol = mix(uZoneLower, uZoneUpper, upperMix);
        zoneCol = mix(zoneCol, uZoneHead, headMix);
        diffuseColor.rgb = zoneCol;`
      );
  };
  mat.customProgramCacheKey = () => `t_zone_${lowerHex}_${upperHex}_${headHex}_${clipHeadY}`;
}

const T_PALETTES = {
  carrie: {
    bodyScale: [0.85, 0.96, 0.84], // Sleek athletic female build
    zones: { lower: 0x22262f, upper: 0x232730, head: 0xe4b596, waistY: 1.15, neckY: 1.74, clipHeadY: 1.81 },
    materials: {
      Soldier_Clothes:  { color: 0x22262f, roughness: 0.60, metalness: 0.08, useZones: true },
      Soldier_Fabric:   { color: 0x282d38, roughness: 0.66, metalness: 0.06, useZones: true },
      Soldier_Armor:    { color: 0xeaeef3, roughness: 0.52, metalness: 0.04 }, // Crisp white fitted tactical top
      Soldier_Elements: { color: 0x7a6c4e, roughness: 0.66, metalness: 0.12 }, // Olive-tan straps & utility belt
      Soldier_Iron:     { color: 0x3b2419, roughness: 0.72, metalness: 0.06, useZones: true },
      Soldier_Metal:    { color: 0x3b2419, roughness: 0.72, metalness: 0.06, useZones: true },
      Soldier_Skin:     { color: 0xe5b798, roughness: 0.56, metalness: 0.02 },
      Soldier_Flesh:    { color: 0xd9a686, roughness: 0.58, metalness: 0.02 },
      Soldier_Glass:    { color: 0xe5b798, roughness: 0.56, metalness: 0.02, hideMesh: true },
      Soldier_Boots:    { color: 0x1e2228, roughness: 0.58, metalness: 0.10 },
      Soldier_Shoes:    { color: 0x252a32, roughness: 0.60, metalness: 0.08 }
    }
  },
  karachenko: {
    bodyScale: [1.04, 1.00, 1.03], // Broad mercenary build
    zones: { lower: 0x2a3952, upper: 0x5c341f, head: 0xd69e78, waistY: 1.15, neckY: 1.74, clipHeadY: 1.81 },
    materials: {
      Soldier_Clothes:  { color: 0x5c341f, roughness: 0.70, metalness: 0.06, useZones: true }, // Brown leather coat + dark blue jeans!
      Soldier_Fabric:   { color: 0x30415c, roughness: 0.80, metalness: 0.04, useZones: true },
      Soldier_Armor:    { color: 0x98241d, roughness: 0.72, metalness: 0.05 }, // Deep crimson inner vest/shirt
      Soldier_Elements: { color: 0x624229, roughness: 0.64, metalness: 0.14 }, // Leather belt & straps
      Soldier_Iron:     { color: 0x482d1d, roughness: 0.76, metalness: 0.06, useZones: true },
      Soldier_Metal:    { color: 0x482d1d, roughness: 0.76, metalness: 0.06, useZones: true },
      Soldier_Skin:     { color: 0xd89f78, roughness: 0.60, metalness: 0.02 },
      Soldier_Flesh:    { color: 0xc88d67, roughness: 0.62, metalness: 0.02 },
      Soldier_Glass:    { color: 0xd89f78, roughness: 0.60, metalness: 0.02, hideMesh: true },
      Soldier_Boots:    { color: 0x523623, roughness: 0.68, metalness: 0.08 },
      Soldier_Shoes:    { color: 0x5f402b, roughness: 0.70, metalness: 0.06 }
    }
  },
  lincoln: {
    bodyScale: [1.01, 1.01, 1.01], // Distinguished veteran build
    zones: { lower: 0x263148, upper: 0xd6dfe8, head: 0xd9a886, waistY: 1.18, neckY: 1.74, clipHeadY: 1.81 },
    materials: {
      Soldier_Clothes:  { color: 0xd6dfe8, roughness: 0.70, metalness: 0.03, useZones: true }, // Blue-white dress shirt + dark navy trousers!
      Soldier_Fabric:   { color: 0x263148, roughness: 0.74, metalness: 0.04, useZones: true },
      Soldier_Armor:    { color: 0x727a57, roughness: 0.68, metalness: 0.10 }, // Olive-khaki tactical vest
      Soldier_Elements: { color: 0x585f42, roughness: 0.66, metalness: 0.14 }, // Pouches & belt
      Soldier_Iron:     { color: 0xb2b8c2, roughness: 0.66, metalness: 0.08, useZones: true },
      Soldier_Metal:    { color: 0xb2b8c2, roughness: 0.66, metalness: 0.08, useZones: true },
      Soldier_Skin:     { color: 0xdaaa88, roughness: 0.58, metalness: 0.02 },
      Soldier_Flesh:    { color: 0xc99674, roughness: 0.60, metalness: 0.02 },
      Soldier_Glass:    { color: 0xdaaa88, roughness: 0.58, metalness: 0.02, hideMesh: true },
      Soldier_Boots:    { color: 0x20232a, roughness: 0.52, metalness: 0.12 },
      Soldier_Shoes:    { color: 0x262930, roughness: 0.54, metalness: 0.10 }
    }
  }
};

function applyPaletteToClonedModel(model, skinId, bumpTex) {
  const ctPal = CT_PALETTES[skinId];
  if (ctPal) {
    model.traverse((o) => {
      if (!o.isMesh) return;
      if (ctPal.hideCap && /Cap_GreenCap/i.test(o.name)) {
        o.visible = false;
        return;
      }
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const next = mats.map((orig) => {
        const name = orig?.name || '';
        let role = 'suit';
        let colorHex = ctPal.suit;
        if (/Head/i.test(name)) {
          role = 'head';
          colorHex = ctPal.head;
        } else if (/Plate|Puches/i.test(name)) {
          role = 'vest';
          colorHex = ctPal.vest;
        } else if (/Pads/i.test(name)) {
          role = 'pads';
          colorHex = ctPal.pads;
        }
        return getMat(`ct_${skinId}_${role}_${name}`, () => {
          const m = orig.clone();
          m.color.setHex(colorHex);
          m.metalness = Math.min(m.metalness ?? 0.15, 0.22);
          m.roughness = Math.max(m.roughness ?? 0.68, 0.48);
          if ((role === 'head' && ctPal.hideHead) || (ctPal.hideCap && /Cap|Hat|Visor|Glass/i.test(name))) {
            m.transparent = true;
            m.opacity = 0;
            m.depthWrite = false;
          }
          return m;
        });
      });
      o.material = Array.isArray(o.material) ? next : next[0];
    });
    return null;
  }

  const tPal = T_PALETTES[skinId];
  if (tPal) {
    model.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const next = mats.map((orig) => {
        const key = orig?.name || 'Soldier_Clothes';
        const cfg = tPal.materials[key] || tPal.materials.Soldier_Clothes;
        return getMat(`t_${skinId}_${key}`, () => {
          const isCloth = key === 'Soldier_Clothes' || key === 'Soldier_Fabric' || key === 'Soldier_Armor';
          const m = new THREE.MeshStandardMaterial({
            name: key,
            color: cfg.color,
            roughness: cfg.roughness,
            metalness: cfg.metalness,
            bumpMap: isCloth && bumpTex ? bumpTex : null,
            bumpScale: isCloth ? 0.011 : 0
          });
          if (cfg.useZones && tPal.zones) {
            const z = tPal.zones;
            applyHeightZoneSplit(m, z.lower, z.upper, z.head, z.waistY, z.neckY, z.clipHeadY || 0.0);
          }
          if (cfg.hideMesh) {
            m.transparent = true;
            m.opacity = 0;
            m.depthWrite = false;
          }
          return m;
        });
      });
      o.material = Array.isArray(o.material) ? next : next[0];
    });
    return tPal.bodyScale;
  }
  return null;
}

// ============================================================================
// BESPOKE 3D OPERATOR GEAR & SCULPTED TEXTURED HEADS (METER-NORMALIZED ON BONES)
// ============================================================================
function attachCtHolsterAndGear(hipsMount, { greenCarabiner = false, handcuffs = false } = {}) {
  if (!hipsMount) return;
  const darkGear = getMat('gear_dark', () => new THREE.MeshStandardMaterial({ color: 0x222730, roughness: 0.62, metalness: 0.16 }));
  const metalMat = getMat('gear_metal', () => new THREE.MeshStandardMaterial({ color: 0xb2bcc8, roughness: 0.28, metalness: 0.72 }));

  // Right thigh tactical drop holster (-X is character's right side)
  addPart(hipsMount, new THREE.BoxGeometry(0.055, 0.17, 0.085), darkGear, -0.17, -0.17, 0.01, 0, 0, 0.06);
  addPart(hipsMount, new THREE.CylinderGeometry(0.092, 0.092, 0.022, 10, 1, true), darkGear, -0.115, -0.15, 0.0);

  if (handcuffs) {
    // Silver belt handcuffs / tactical ring on front-right belt (SAS / SAS 2 signature)
    addPart(hipsMount, new THREE.TorusGeometry(0.028, 0.006, 6, 12), metalMat, -0.085, 0.02, 0.135);
    addPart(hipsMount, new THREE.TorusGeometry(0.026, 0.006, 6, 12), metalMat, -0.055, -0.01, 0.132);
  }
  if (greenCarabiner) {
    // Bright neon-green carabiner on front-left belt (707 signature)
    const limeMat = getMat('gear_lime', () => new THREE.MeshStandardMaterial({ color: 0x76e83a, roughness: 0.36, metalness: 0.25 }));
    addPart(hipsMount, new THREE.TorusGeometry(0.028, 0.007, 6, 12), limeMat, 0.085, 0.01, 0.138);
  }
}

function attachSculptedHumanHead(headMount, skinId, { skinHex, sideColorHex, isFemale = false }) {
  if (!headMount) return;
  const headGeo = getAnatomicalHeadGeo(isFemale);
  const faceMat = getSculptedFaceMat(skinId, sideColorHex);
  const skinMat = getMat(`neck_skin_${skinId}`, () => new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.58, metalness: 0.02 }));

  // Seamless anatomical neck cylinder bridging collar cleanly to jaw/cranium
  addPart(headMount, new THREE.CylinderGeometry(isFemale ? 0.046 : 0.058, isFemale ? 0.058 : 0.072, 0.115, 14), skinMat, 0, 0.004, 0.0);
  // Sculpted textured human head with real eyes, brows, nose, lips & facial hair
  addPart(headMount, headGeo, faceMat, 0, 0.116, 0.012);
  // Naturally tucked anatomical ears
  const earGeo = new THREE.SphereGeometry(isFemale ? 0.015 : 0.017, 8, 6);
  const earL = addPart(headMount, earGeo, skinMat, isFemale ? 0.079 : 0.088, 0.112, -0.006);
  earL.scale.set(0.32, 1.05, 0.62);
  const earR = addPart(headMount, earGeo, skinMat, isFemale ? -0.079 : -0.088, 0.112, -0.006);
  earR.scale.set(0.32, 1.05, 0.62);
}

function attachOperatorGear(bones, skinId) {
  const headMount = createBoneMount(bones.head);
  const spine2Mount = createBoneMount(bones.spine2);
  const hipsMount = createBoneMount(bones.hips);
  const lArmMount = createBoneMount(bones.lArm);
  const lForeMount = createBoneMount(bones.lFore);
  const rForeMount = createBoneMount(bones.rFore);
  const lFootMount = createBoneMount(bones.lFoot);
  const rFootMount = createBoneMount(bones.rFoot);

  const matteBlack = getMat('acc_black', () => new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.62, metalness: 0.14 }));
  const darkCharcoal = getMat('acc_charcoal', () => new THREE.MeshStandardMaterial({ color: 0x2e3440, roughness: 0.66, metalness: 0.12 }));
  const hoodFabric = getMat('acc_hood', () => new THREE.MeshStandardMaterial({ color: 0x2a303a, roughness: 0.82, metalness: 0.04 }));
  const darkRubber = getMat('acc_rubber', () => new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.44, metalness: 0.18 }));
  const gunmetal = getMat('acc_gunmetal', () => new THREE.MeshStandardMaterial({ color: 0x566070, roughness: 0.34, metalness: 0.62 }));

  if (skinId === 'gign') {
    if (headMount) {
      // Dark balaclava neck + real textured eyes/face clearly visible behind the golden-amber visor!
      addPart(headMount, new THREE.CylinderGeometry(0.064, 0.078, 0.11, 12), matteBlack, 0, 0.005, 0.0);
      addPart(headMount, getAnatomicalHeadGeo(false), getSculptedFaceMat('gign', 0x1f242c), 0, 0.110, 0.006);
      // Matte dark GIGN ballistic helmet dome + rear/side neck apron
      addPart(headMount, new THREE.SphereGeometry(0.124, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), matteBlack, 0, 0.126, -0.004);
      addPart(headMount, new THREE.CylinderGeometry(0.120, 0.132, 0.112, 16, 1, true, Math.PI * 0.54, Math.PI * 1.92), matteBlack, 0, 0.072, -0.008);
      // Iconic crystal-clear Golden-Amber Armored Face Shield Visor (zero base-head poke-through!)
      const visorMat = getMat('gign_visor_v2', () => new THREE.MeshPhysicalMaterial({
        color: 0xeed466,
        roughness: 0.12,
        metalness: 0.12,
        clearcoat: 0.95,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
        side: THREE.DoubleSide
      }));
      addPart(headMount, new THREE.CylinderGeometry(0.124, 0.130, 0.126, 16, 1, true, -Math.PI * 0.36, Math.PI * 0.72), visorMat, 0, 0.098, 0.022);
      addPart(headMount, new THREE.CylinderGeometry(0.015, 0.015, 0.024, 8), gunmetal, -0.124, 0.110, 0.012, 0, 0, Math.PI * 0.5);
      addPart(headMount, new THREE.CylinderGeometry(0.015, 0.015, 0.024, 8), gunmetal, 0.124, 0.110, 0.012, 0, 0, Math.PI * 0.5);
    }
    if (spine2Mount) {
      const gignPatchMat = getMat('gign_patch', () => new THREE.MeshStandardMaterial({
        map: getStencilPatchTexture('G.I.G.N.', { bg: '#1c2432', fg: '#ffffff', border: '#41526e', font: '900 38px sans-serif', w: 192, h: 64 }),
        roughness: 0.68
      }));
      addPart(spine2Mount, new THREE.PlaneGeometry(0.125, 0.042), gignPatchMat, -0.072, 0.09, 0.155);
      addPart(spine2Mount, new THREE.BoxGeometry(0.21, 0.22, 0.036), darkCharcoal, 0, 0.02, -0.138);
      addPart(spine2Mount, new THREE.CylinderGeometry(0.004, 0.005, 0.24, 6), matteBlack, 0.10, 0.18, -0.11, -0.12, 0, -0.14);
    }
    attachCtHolsterAndGear(hipsMount, { handcuffs: false });
  } else if (skinId === 'sas') {
    if (headMount) {
      // Dark tactical hood enclosing head & neck
      addPart(headMount, new THREE.SphereGeometry(0.132, 14, 12), hoodFabric, 0, 0.112, -0.012);
      addPart(headMount, new THREE.CylinderGeometry(0.108, 0.128, 0.11, 12), hoodFabric, 0, 0.018, -0.014);
      // Iconic SAS Gas Mask snout, twin round reflective lenses & cheek canister
      addPart(headMount, new THREE.BoxGeometry(0.11, 0.11, 0.08), darkRubber, 0, 0.085, 0.088);
      addPart(headMount, new THREE.CylinderGeometry(0.032, 0.042, 0.068, 10), darkRubber, 0, 0.052, 0.132, Math.PI * 0.56, 0, 0);
      addPart(headMount, new THREE.CylinderGeometry(0.026, 0.026, 0.045, 10), gunmetal, -0.055, 0.048, 0.118, Math.PI * 0.48, -0.45, 0);
      const lensMat = getMat('sas_lens', () => new THREE.MeshPhysicalMaterial({ color: 0x4b6a64, roughness: 0.12, metalness: 0.45, clearcoat: 1.0 }));
      addPart(headMount, new THREE.CylinderGeometry(0.026, 0.026, 0.014, 12), lensMat, -0.038, 0.112, 0.122, Math.PI * 0.5, 0, 0);
      addPart(headMount, new THREE.CylinderGeometry(0.026, 0.026, 0.014, 12), lensMat, 0.038, 0.112, 0.122, Math.PI * 0.5, 0, 0);
      addPart(headMount, new THREE.TorusGeometry(0.095, 0.016, 7, 14, Math.PI * 1.1), darkRubber, 0.02, 0.01, 0.01, Math.PI * 0.52, 0.25, 0.2);
    }
    if (spine2Mount) {
      addPart(spine2Mount, new THREE.BoxGeometry(0.19, 0.22, 0.042), darkCharcoal, 0, 0.02, -0.142);
      addPart(spine2Mount, new THREE.CylinderGeometry(0.044, 0.044, 0.055, 12), darkRubber, -0.052, -0.02, -0.175, Math.PI * 0.5, 0, 0);
      addPart(spine2Mount, new THREE.CylinderGeometry(0.044, 0.044, 0.055, 12), darkRubber, 0.052, -0.02, -0.175, Math.PI * 0.5, 0, 0);
    }
    attachCtHolsterAndGear(hipsMount, { handcuffs: true });
  } else if (skinId === 'sas2') {
    if (headMount) {
      // Sculpted head with REAL eyes + black balaclava texture inside a snug fabric tactical hood!
      addPart(headMount, new THREE.CylinderGeometry(0.068, 0.088, 0.11, 14), hoodFabric, 0, 0.005, -0.006);
      addPart(headMount, getAnatomicalHeadGeo(false), getSculptedFaceMat('sas2', 0x22262e), 0, 0.114, 0.014);
      const hoodShell = addPart(headMount, new THREE.SphereGeometry(0.112, 16, 12, Math.PI * 0.24, Math.PI * 1.52), hoodFabric, 0, 0.118, -0.010, 0, Math.PI * 0.5, 0);
      hoodShell.scale.set(1.03, 1.07, 1.06);
    }
    if (spine2Mount) {
      const molleMat = getMat('sas2_molle', () => new THREE.MeshStandardMaterial({ color: 0x4b453e, roughness: 0.78, metalness: 0.08 }));
      addPart(spine2Mount, new THREE.BoxGeometry(0.22, 0.25, 0.036), molleMat, 0, 0.01, -0.138);
    }
    attachCtHolsterAndGear(hipsMount, { handcuffs: true });
  } else if (skinId === '707') {
    if (headMount) {
      addPart(headMount, new THREE.SphereGeometry(0.125, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), matteBlack, 0, 0.122, -0.004);
      addPart(headMount, new THREE.BoxGeometry(0.044, 0.042, 0.025), gunmetal, 0, 0.175, 0.108, -0.22, 0, 0);
      addPart(headMount, new THREE.BoxGeometry(0.032, 0.068, 0.055), darkCharcoal, -0.125, 0.105, -0.005);
      addPart(headMount, new THREE.BoxGeometry(0.032, 0.068, 0.055), darkCharcoal, 0.125, 0.105, -0.005);
      const goggleMat = getMat('707_goggles', () => new THREE.MeshPhysicalMaterial({ color: 0x1a2430, roughness: 0.10, metalness: 0.55, clearcoat: 1.0 }));
      addPart(headMount, new THREE.BoxGeometry(0.135, 0.044, 0.046), goggleMat, 0, 0.118, 0.105);
      addPart(headMount, new THREE.BoxGeometry(0.105, 0.062, 0.042), matteBlack, 0, 0.064, 0.095);
    }
    if (spine2Mount) {
      addPart(spine2Mount, new THREE.BoxGeometry(0.23, 0.26, 0.040), matteBlack, 0, 0.015, -0.140);
      const patch707Mat = getMat('707_patch', () => new THREE.MeshStandardMaterial({
        map: getStencilPatchTexture('707', { bg: '#1e242e', fg: '#ffffff', border: '#465266', font: '900 58px sans-serif', w: 180, h: 84 }),
        emissive: new THREE.Color(0x161a20),
        roughness: 0.68
      }));
      addPart(spine2Mount, new THREE.PlaneGeometry(0.17, 0.08), patch707Mat, 0, 0.068, -0.164, 0, Math.PI, 0);
    }
    if (lArmMount) {
      const unitPatchMat = getMat('707_arm_patch', () => new THREE.MeshStandardMaterial({
        map: getStencilPatchTexture('707', { bg: '#e5ebf4', fg: '#1c2432', border: '#38465a', font: '900 34px sans-serif', w: 96, h: 64 }),
        roughness: 0.75
      }));
      addPart(lArmMount, new THREE.BoxGeometry(0.055, 0.042, 0.014), unitPatchMat, 0, 0.06, 0.064);
    }
    attachCtHolsterAndGear(hipsMount, { greenCarabiner: true });
  } else if (skinId === 'carrie') {
    const hairMat = getMat('carrie_hair', () => new THREE.MeshStandardMaterial({ color: 0x3b2217, roughness: 0.74, metalness: 0.06 }));
    const whiteTopMat = getMat('carrie_top', () => new THREE.MeshStandardMaterial({ color: 0xe8ebf0, roughness: 0.56, metalness: 0.04 }));
    const tanStrapMat = getMat('carrie_tan', () => new THREE.MeshStandardMaterial({ color: 0x76684c, roughness: 0.68, metalness: 0.10 }));
    const limeMat = getMat('carrie_lime', () => new THREE.MeshStandardMaterial({ color: 0xb7eb2a, roughness: 0.38, metalness: 0.18 }));

    if (headMount) {
      // Sculpted realistic female head with Carrie's HD face + sleek organic flowing hair (no boxy curtains!)
      attachSculptedHumanHead(headMount, 'carrie', { skinHex: 0xe4b596, sideColorHex: 0x3b2217, isFemale: true });
      const crown = addPart(headMount, new THREE.SphereGeometry(0.088, 16, 12), hairMat, 0, 0.128, -0.008);
      crown.scale.set(1.04, 1.12, 1.10);
      // Organic tapered temple locks framing cheekbones and resting smoothly near shoulders
      const lockL = addPart(headMount, new THREE.CylinderGeometry(0.025, 0.014, 0.23, 10), hairMat, 0.078, 0.042, -0.004, 0.04, 0, -0.05);
      lockL.scale.set(0.75, 1.0, 1.25);
      const lockR = addPart(headMount, new THREE.CylinderGeometry(0.025, 0.014, 0.23, 10), hairMat, -0.078, 0.042, -0.004, 0.04, 0, 0.05);
      lockR.scale.set(0.75, 1.0, 1.25);
      // Smooth curved back hair drape flowing past shoulders
      const backDrape = addPart(headMount, new THREE.CylinderGeometry(0.080, 0.088, 0.26, 14), hairMat, 0, 0.004, -0.056, 0.08, 0, 0);
      backDrape.scale.set(1.02, 1.0, 0.56);
    }
    if (spine2Mount) {
      addPart(spine2Mount, new THREE.BoxGeometry(0.24, 0.23, 0.18), whiteTopMat, 0, -0.015, 0.010);
      addPart(spine2Mount, new THREE.BoxGeometry(0.25, 0.022, 0.19), tanStrapMat, 0, -0.065, 0.010);
      addPart(spine2Mount, new THREE.BoxGeometry(0.040, 0.16, 0.195), tanStrapMat, -0.085, 0.09, 0.005);
      addPart(spine2Mount, new THREE.BoxGeometry(0.040, 0.16, 0.195), tanStrapMat, 0.085, 0.09, 0.005);
    }
    if (hipsMount) {
      addPart(hipsMount, new THREE.CylinderGeometry(0.146, 0.150, 0.052, 14), tanStrapMat, 0, 0.015, 0);
      addPart(hipsMount, new THREE.BoxGeometry(0.055, 0.130, 0.075), tanStrapMat, 0.152, -0.13, 0.0);
    }
    if (lForeMount) addPart(lForeMount, new THREE.CylinderGeometry(0.042, 0.040, 0.024, 10), limeMat, 0, 0.16, 0);
    if (rForeMount) addPart(rForeMount, new THREE.CylinderGeometry(0.042, 0.040, 0.024, 10), limeMat, 0, 0.16, 0);
    if (lFootMount) addPart(lFootMount, new THREE.BoxGeometry(0.088, 0.028, 0.062), limeMat, 0, 0.04, 0.04);
    if (rFootMount) addPart(rFootMount, new THREE.BoxGeometry(0.088, 0.028, 0.062), limeMat, 0, 0.04, 0.04);
  } else if (skinId === 'karachenko') {
    const hairMat = getMat('kara_hair', () => new THREE.MeshStandardMaterial({ color: 0x452b1c, roughness: 0.80 }));
    const furMat = getMat('kara_fur', () => new THREE.MeshStandardMaterial({ color: 0xcab082, roughness: 0.92, metalness: 0.02 }));
    const leatherMat = getMat('kara_leather', () => new THREE.MeshStandardMaterial({ color: 0x5c341f, roughness: 0.68, metalness: 0.08 }));
    const crimsonMat = getMat('kara_crimson', () => new THREE.MeshStandardMaterial({ color: 0x98221b, roughness: 0.74 }));
    const brassMat = getMat('kara_brass', () => new THREE.MeshStandardMaterial({ color: 0xd4a438, roughness: 0.30, metalness: 0.74 }));

    if (headMount) {
      // Sculpted rugged male head with Karachenko's HD bearded face + form-fitting short swept hair (zero overhang!)
      attachSculptedHumanHead(headMount, 'karachenko', { skinHex: 0xd69e78, sideColorHex: 0x452b1c, isFemale: false });
      const hairCap = addPart(headMount, new THREE.SphereGeometry(0.095, 16, 12), hairMat, 0, 0.130, -0.012);
      hairCap.scale.set(0.99, 1.07, 1.05);
      const hairCrest = addPart(headMount, new THREE.SphereGeometry(0.068, 12, 10), hairMat, 0, 0.212, 0.002);
      hairCrest.scale.set(1.06, 0.44, 1.18);
    }
    if (spine2Mount) {
      addPart(spine2Mount, new THREE.TorusGeometry(0.128, 0.040, 8, 16), furMat, 0, 0.145, -0.005, Math.PI * 0.46, 0, 0);
      addPart(spine2Mount, new THREE.BoxGeometry(0.12, 0.24, 0.030), crimsonMat, 0, 0.0, 0.132);
      addPart(spine2Mount, new THREE.CylinderGeometry(0.020, 0.020, 0.008, 10), brassMat, 0, 0.085, 0.152, Math.PI * 0.5, 0, 0);
      addPart(spine2Mount, new THREE.BoxGeometry(0.072, 0.26, 0.036), leatherMat, -0.095, 0.0, 0.134, 0, -0.15, 0);
      addPart(spine2Mount, new THREE.BoxGeometry(0.072, 0.26, 0.036), leatherMat, 0.095, 0.0, 0.134, 0, 0.15, 0);
    }
    if (hipsMount) {
      addPart(hipsMount, new THREE.CylinderGeometry(0.165, 0.182, 0.22, 14, 1, true, Math.PI * 0.25, Math.PI * 1.50), leatherMat, 0, -0.07, -0.01);
      addPart(hipsMount, new THREE.BoxGeometry(0.28, 0.040, 0.026), leatherMat, 0, 0.02, 0.144, 0, 0, 0.22);
      for (let i = -3; i <= 3; i++) {
        addPart(hipsMount, new THREE.CylinderGeometry(0.006, 0.006, 0.038, 6), brassMat, i * 0.032, 0.02 + i * 0.007, 0.158, 0, 0, 0.22);
      }
    }
    if (lForeMount) addPart(lForeMount, new THREE.CylinderGeometry(0.052, 0.050, 0.046, 10), furMat, 0, 0.16, 0);
    if (rForeMount) addPart(rForeMount, new THREE.CylinderGeometry(0.052, 0.050, 0.046, 10), furMat, 0, 0.16, 0);
    if (lFootMount) addPart(lFootMount, new THREE.CylinderGeometry(0.058, 0.054, 0.046, 10), furMat, 0, 0.08, -0.02);
    if (rFootMount) addPart(rFootMount, new THREE.CylinderGeometry(0.058, 0.054, 0.046, 10), furMat, 0, 0.08, -0.02);
  } else if (skinId === 'lincoln') {
    const silverHairMat = getMat('linc_hair', () => new THREE.MeshStandardMaterial({ color: 0xbac0c8, roughness: 0.70, metalness: 0.06 }));
    const shirtMat = getMat('linc_shirt', () => new THREE.MeshStandardMaterial({ color: 0xd6dfe8, roughness: 0.72 }));
    const tieMat = getMat('linc_tie', () => new THREE.MeshStandardMaterial({ color: 0x1e2c48, roughness: 0.56 }));
    const oliveVestMat = getMat('linc_vest', () => new THREE.MeshStandardMaterial({ color: 0x6f7755, roughness: 0.72, metalness: 0.08 }));
    const badgeMat = getMat('linc_badge', () => new THREE.MeshStandardMaterial({ color: 0xd8e0ea, roughness: 0.22, metalness: 0.82 }));
    const gloveMat = getMat('linc_glove', () => new THREE.MeshStandardMaterial({ color: 0x8e7454, roughness: 0.74 }));

    if (headMount) {
      // Sculpted veteran head with Lincoln's HD silver-mustached face + warm skin jaw/cheeks + combed silver hair
      attachSculptedHumanHead(headMount, 'lincoln', { skinHex: 0xd6a482, sideColorHex: 0xc29272, isFemale: false });
      const hairCap = addPart(headMount, new THREE.SphereGeometry(0.095, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), silverHairMat, 0, 0.136, -0.012);
      hairCap.scale.set(0.99, 1.04, 1.05);
      const hairCrest = addPart(headMount, new THREE.SphereGeometry(0.070, 12, 10), silverHairMat, 0, 0.214, 0.002);
      hairCrest.scale.set(1.06, 0.44, 1.18);
    }
    if (spine2Mount) {
      addPart(spine2Mount, new THREE.CylinderGeometry(0.082, 0.095, 0.052, 10), shirtMat, 0, 0.145, 0.005);
      addPart(spine2Mount, new THREE.BoxGeometry(0.036, 0.11, 0.016), tieMat, 0, 0.115, 0.132);
      addPart(spine2Mount, new THREE.BoxGeometry(0.245, 0.26, 0.038), oliveVestMat, 0, -0.005, 0.128);
      addPart(spine2Mount, new THREE.BoxGeometry(0.245, 0.26, 0.038), oliveVestMat, 0, -0.005, -0.128);
      for (const px of [-0.070, 0, 0.070]) {
        addPart(spine2Mount, new THREE.BoxGeometry(0.054, 0.10, 0.028), oliveVestMat, px, -0.065, 0.156);
      }
      addPart(spine2Mount, new THREE.CylinderGeometry(0.022, 0.022, 0.010, 8), badgeMat, -0.075, 0.072, 0.152, Math.PI * 0.5, 0, 0);
      addPart(spine2Mount, new THREE.BoxGeometry(0.040, 0.078, 0.026), matteBlack, 0.082, 0.065, 0.152);
    }
    if (lForeMount) addPart(lForeMount, new THREE.CylinderGeometry(0.042, 0.040, 0.045, 10), gloveMat, 0, 0.20, 0);
    if (rForeMount) addPart(rForeMount, new THREE.CylinderGeometry(0.042, 0.040, 0.045, 10), gloveMat, 0, 0.20, 0);
  }
}

export function applyOperatorAppearance(model, bones, skinId, bumpTex) {
  const bodyScale = applyPaletteToClonedModel(model, skinId, bumpTex);
  if (bodyScale) {
    model.scale.set(
      model.scale.x * bodyScale[0],
      model.scale.y * bodyScale[1],
      model.scale.z * bodyScale[2]
    );
  }
  model.updateMatrixWorld(true);
  attachOperatorGear(bones, skinId);
}
