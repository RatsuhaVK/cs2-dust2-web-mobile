// Shared PBR Material Preset Layer for the 3D Arsenal Pipeline
// Reused across all 30 exported .glb weapons so materials stay physically consistent and deduplicated.

import * as THREE from 'three';

const BASE_MATERIALS = {
  bluedSteel:      { color: 0x262b33, metalness: 0.86, roughness: 0.34 },
  parkerizedSteel: { color: 0x353b44, metalness: 0.76, roughness: 0.48 },
  matteAnodized:   { color: 0x1d2128, metalness: 0.62, roughness: 0.44 },
  gunmetal:        { color: 0x454d58, metalness: 0.82, roughness: 0.36 },
  chromeSlide:     { color: 0xb9c2cd, metalness: 0.92, roughness: 0.22 },
  bladeSteel:      { color: 0xc8d0da, metalness: 0.94, roughness: 0.18 },
  mattePolymer:    { color: 0x22262c, metalness: 0.08, roughness: 0.74 },
  rubberGrip:      { color: 0x171a1f, metalness: 0.04, roughness: 0.88 },
  odPolymer:       { color: 0x3f4c38, metalness: 0.08, roughness: 0.70 },
  tanPolymer:      { color: 0x9b8662, metalness: 0.08, roughness: 0.68 },
  laminatedWood:   { color: 0x7d441f, metalness: 0.04, roughness: 0.56 },
  walnutWood:      { color: 0x5c331c, metalness: 0.04, roughness: 0.58 },
  bakeliteGrip:    { color: 0x69301a, metalness: 0.06, roughness: 0.46 },
  amberPoly:       { color: 0x8d6328, metalness: 0.12, roughness: 0.38 },
  brassShell:      { color: 0xd4a438, metalness: 0.88, roughness: 0.26 },
  boreBlack:       { color: 0x090b0d, metalness: 0.10, roughness: 0.95 },
  opticLens:       { color: 0x1d3f5a, metalness: 0.35, roughness: 0.08 },
  ballisticGlass:  { color: 0x7fa4bd, metalness: 0.10, roughness: 0.12, transparent: true, opacity: 0.52 },
  shieldComposite: { color: 0x1f252e, metalness: 0.28, roughness: 0.60 },
  ctNavyBand:      { color: 0x2d5fa3, metalness: 0.12, roughness: 0.55 },
  ordnanceOlive:   { color: 0x455e36, metalness: 0.24, roughness: 0.54 },
  flashAlloy:      { color: 0x8c97a2, metalness: 0.64, roughness: 0.36 },
  smokeSlate:      { color: 0x54616b, metalness: 0.32, roughness: 0.52 },
  c4Explosive:     { color: 0x9c8b68, metalness: 0.04, roughness: 0.82 },
  c4Display:       { color: 0x243b2c, metalness: 0.12, roughness: 0.32, emissive: 0x18522b, emissiveIntensity: 0.65 },
  c4RedLed:        { color: 0xd92525, metalness: 0.15, roughness: 0.25, emissive: 0xff2020, emissiveIntensity: 1.4 }
};

export function createMaterialPalette(presetDef) {
  const cache = new Map();

  function get(name) {
    if (cache.has(name)) return cache.get(name);
    const def = BASE_MATERIALS[name] || BASE_MATERIALS.gunmetal;
    const mat = new THREE.MeshStandardMaterial({
      name: `mat_${name}`,
      color: def.color,
      metalness: def.metalness,
      roughness: def.roughness,
      transparent: Boolean(def.transparent),
      opacity: def.opacity !== undefined ? def.opacity : 1.0
    });
    if (def.emissive !== undefined) {
      mat.emissive = new THREE.Color(def.emissive);
      mat.emissiveIntensity = def.emissiveIntensity ?? 1.0;
    }
    cache.set(name, mat);
    return mat;
  }

  return {
    get,
    receiver: get(presetDef.receiver),
    barrel: get(presetDef.barrel),
    furniture: get(presetDef.furniture),
    grip: get(presetDef.grip),
    accent: get(presetDef.accent),
    magazine: get(presetDef.magazine),
    bore: get('boreBlack'),
    lens: get('opticLens'),
    brass: get('brassShell')
  };
}
