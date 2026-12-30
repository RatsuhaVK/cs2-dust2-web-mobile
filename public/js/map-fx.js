// Cinematic Visual & Physical Surface Engine for de_dust2
// Provides:
//  1. Procedural PBR texture pipeline (Cracked Wet Asphalt, Normal/Roughness maps, Night-City PMREM EnvMap)
//  2. Planar Reflections for wet roads (WetRoadReflector with puddles, cracks, Fresnel & animated rain ripples)
//  3. Volumetric Light Cones with rain-streak scattering & 3D falling rain system
//  4. Real-Damage Glass Fracture & Shatter system (bullets + HE/C4 blast overpressure)

import * as THREE from '/vendor/three.module.js';

// =========================================================================
// 1. DETERMINISTIC PRNG & PROCEDURAL PBR TEXTURE / NORMAL MAP PIPELINE
// =========================================================================
export function makeRng(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createPbrTexture(w, h, drawFn, opts = {}) {
  const {
    repeatX = 1,
    repeatY = 1,
    srgb = true,
    crisp = false,
    anisotropy = 8
  } = opts;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = !crisp;
  drawFn(ctx, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.magFilter = crisp ? THREE.NearestFilter : THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = anisotropy;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

// Converts a grayscale height canvas (0..255) into a seamless tangent-space Normal Map
export function createNormalMapFromHeightCanvas(heightCanvas, strength = 2.6, repeatX = 1, repeatY = 1) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d', { willReadFrequently: true });
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d');
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sampleH = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sampleH(x - 1, y - 1);
      const t  = sampleH(x,     y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l  = sampleH(x - 1, y);
      const r  = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b  = sampleH(x,     y + 1);
      const br = sampleH(x + 1, y + 1);

      const dx = (tr + 2 * r + br - tl - 2 * l - bl) * strength;
      const dy = (bl + 2 * b + br - tl - 2 * t - tr) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst[idx]     = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);

  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

// Helper to draw wrapped stroke across seamless 512x512 tile boundaries
function drawTiledPolyline(ctx, pts, w, h) {
  for (const ox of [-w, 0, w]) {
    for (const oy of [-h, 0, h]) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x + ox, pts[0].y + oy);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x + ox, pts[i].y + oy);
      }
      ctx.stroke();
    }
  }
}

function drawTiledEllipse(ctx, cx, cy, rx, ry, rot, w, h) {
  for (const ox of [-w, 0, w]) {
    for (const oy of [-h, 0, h]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox, cy + oy, rx, ry, rot, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Builds a complete, seamless 512x512 PBR Cracked Wet Asphalt texture set:
//  - colorMap (sRGB): dark rain-wet asphalt, mineral aggregate, deep cracks, chipped rims, darkened puddles
//  - normalMap (Linear): recessed cracks, aggregate pebble relief, glass-smooth puddle water
//  - roughnessMap (Linear): mirror-wet puddles (0.07-0.16), damp asphalt (0.45-0.72), deep rough cracks (0.88)
//  - puddleMaskMap (Linear): R = puddle wetness (0..1), G = crack depth mask (0..1) for Planar Reflections!
export function createCrackedAsphaltPbrSet(seed = 40412) {
  const w = 512;
  const h = 512;
  const rng = makeRng(seed);

  // 1. Pre-generate seamless puddle basins
  const puddles = [];
  for (let i = 0; i < 16; i++) {
    puddles.push({
      cx: rng() * w,
      cy: rng() * h,
      rx: 38 + rng() * 88,
      ry: 28 + rng() * 68,
      rot: rng() * Math.PI,
      strength: 0.65 + rng() * 0.35
    });
  }

  // 2. Pre-generate realistic branching tectonic/thermal asphalt cracks
  const crackBranches = [];
  const mainCrackCount = 15;
  for (let c = 0; c < mainCrackCount; c++) {
    let x = rng() * w;
    let y = rng() * h;
    let angle = rng() * Math.PI * 2;
    const steps = 10 + Math.floor(rng() * 14);
    const pts = [{ x, y }];
    for (let s = 0; s < steps; s++) {
      angle += (rng() - 0.5) * 0.92;
      const len = 10 + rng() * 18;
      x += Math.cos(angle) * len;
      y += Math.sin(angle) * len;
      pts.push({ x, y });

      // Spawn jagged secondary fork cracks
      if (s > 1 && rng() < 0.38) {
        let bx = x;
        let by = y;
        let bAng = angle + (rng() > 0.5 ? 1 : -1) * (0.45 + rng() * 0.7);
        const bPts = [{ x: bx, y: by }];
        const bSteps = 4 + Math.floor(rng() * 7);
        for (let k = 0; k < bSteps; k++) {
          bAng += (rng() - 0.5) * 0.85;
          const bLen = 7 + rng() * 13;
          bx += Math.cos(bAng) * bLen;
          by += Math.sin(bAng) * bLen;
          bPts.push({ x: bx, y: by });
        }
        crackBranches.push({ pts: bPts, width: 1.15 + rng() * 1.1, primary: false });
      }
    }
    crackBranches.push({ pts, width: 2.3 + rng() * 1.7, primary: true });
  }

  // 3. Build Puddle Mask canvas (R = puddle wetness, G = crack mask)
  const puddleCanvas = document.createElement('canvas');
  puddleCanvas.width = w;
  puddleCanvas.height = h;
  const pCtx = puddleCanvas.getContext('2d', { willReadFrequently: true });
  pCtx.fillStyle = 'rgb(52, 0, 0)'; // Base damp rain film across whole road
  pCtx.fillRect(0, 0, w, h);

  for (const p of puddles) {
    const grad = pCtx.createRadialGradient(p.cx, p.cy, 6, p.cx, p.cy, Math.max(p.rx, p.ry));
    const peak = Math.round(255 * p.strength);
    grad.addColorStop(0.0, `rgba(${peak}, 0, 0, 0.92)`);
    grad.addColorStop(0.58, `rgba(${Math.round(peak * 0.88)}, 0, 0, 0.78)`);
    grad.addColorStop(0.84, `rgba(${Math.round(peak * 0.45)}, 0, 0, 0.40)`);
    grad.addColorStop(1.0, 'rgba(52, 0, 0, 0.0)');
    pCtx.fillStyle = grad;
    drawTiledEllipse(pCtx, p.cx, p.cy, p.rx, p.ry, p.rot, w, h);
  }
  const puddleData = pCtx.getImageData(0, 0, w, h).data;

  // 4. Build Height Canvas (for Normal Map), Albedo Canvas & Roughness Canvas
  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = w;
  heightCanvas.height = h;
  const hCtx = heightCanvas.getContext('2d', { willReadFrequently: true });

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cCtx = colorCanvas.getContext('2d', { willReadFrequently: true });

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d', { willReadFrequently: true });

  // Base asphalt coat (realistic daylight wet charcoal-slate asphalt — clear and textured, never pitch-black!)
  cCtx.fillStyle = '#38414f';
  cCtx.fillRect(0, 0, w, h);
  hCtx.fillStyle = '#868686';
  hCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#9e9e9e'; // ~0.62 damp base roughness
  rCtx.fillRect(0, 0, w, h);

  // Subtle asphalt patching & tire-wear macro tonal variation
  for (let i = 0; i < 42; i++) {
    const px = rng() * w;
    const py = rng() * h;
    const rad = 28 + rng() * 84;
    const dark = rng() > 0.45;
    cCtx.fillStyle = dark ? 'rgba(24, 30, 40, 0.24)' : 'rgba(92, 106, 126, 0.18)';
    drawTiledEllipse(cCtx, px, py, rad, rad * (0.55 + rng() * 0.65), rng() * Math.PI, w, h);
    hCtx.fillStyle = dark ? 'rgba(110,110,110,0.16)' : 'rgba(155,155,155,0.14)';
    drawTiledEllipse(hCtx, px, py, rad, rad * 0.7, rng() * Math.PI, w, h);
  }

  // Fine mineral aggregate stones & asphalt grit
  for (let i = 0; i < 16500; i++) {
    const gx = Math.floor(rng() * w);
    const gy = Math.floor(rng() * h);
    const sz = rng() > 0.84 ? 2 : 1;
    const v = rng();
    if (v > 0.72) {
      cCtx.fillStyle = 'rgba(148, 162, 182, 0.30)';
      hCtx.fillStyle = 'rgba(210, 210, 210, 0.42)';
    } else if (v > 0.36) {
      cCtx.fillStyle = 'rgba(66, 76, 92, 0.32)';
      hCtx.fillStyle = 'rgba(145, 145, 145, 0.30)';
    } else {
      cCtx.fillStyle = 'rgba(16, 20, 28, 0.36)';
      hCtx.fillStyle = 'rgba(65, 65, 65, 0.40)';
    }
    cCtx.fillRect(gx, gy, sz, sz);
    hCtx.fillRect(gx, gy, sz, sz);
  }

  // Faint road expansion tar joints
  cCtx.strokeStyle = 'rgba(16, 20, 28, 0.48)';
  cCtx.lineWidth = 3;
  hCtx.strokeStyle = 'rgba(70, 70, 70, 0.55)';
  hCtx.lineWidth = 3;
  for (const jPos of [128, 384]) {
    cCtx.beginPath(); cCtx.moveTo(0, jPos); cCtx.lineTo(w, jPos); cCtx.stroke();
    hCtx.beginPath(); hCtx.moveTo(0, jPos); hCtx.lineTo(w, jPos); hCtx.stroke();
  }

  // Draw branching deep cracks across Color, Height, Roughness & Puddle/Crack mask!
  cCtx.lineCap = 'round';
  cCtx.lineJoin = 'round';
  hCtx.lineCap = 'round';
  hCtx.lineJoin = 'round';
  rCtx.lineCap = 'round';
  rCtx.lineJoin = 'round';
  pCtx.lineCap = 'round';
  pCtx.lineJoin = 'round';

  for (const br of crackBranches) {
    // Chipped stone shoulder bevels around each primary crack
    if (br.primary) {
      cCtx.strokeStyle = 'rgba(132, 144, 162, 0.46)';
      cCtx.lineWidth = br.width + 3.4;
      drawTiledPolyline(cCtx, br.pts, w, h);

      hCtx.strokeStyle = 'rgba(195, 195, 195, 0.48)';
      hCtx.lineWidth = br.width + 3.2;
      drawTiledPolyline(hCtx, br.pts, w, h);
    }

    // Dark recessed asphalt fissure core
    cCtx.strokeStyle = br.primary ? 'rgba(9, 12, 18, 0.96)' : 'rgba(15, 19, 27, 0.85)';
    cCtx.lineWidth = br.width;
    drawTiledPolyline(cCtx, br.pts, w, h);

    // Deep height cavity so normal map gives dramatic oblique light catch on crack edges!
    hCtx.strokeStyle = br.primary ? 'rgba(10, 10, 10, 0.96)' : 'rgba(32, 32, 32, 0.88)';
    hCtx.lineWidth = br.width + 0.5;
    drawTiledPolyline(hCtx, br.pts, w, h);

    // Roughness inside dry crack cavities (dark matte crevices break reflections naturally)
    rCtx.strokeStyle = 'rgba(225, 225, 225, 0.90)';
    rCtx.lineWidth = br.width + 1.0;
    drawTiledPolyline(rCtx, br.pts, w, h);

    // Store crack mask into Green channel of puddleCanvas
    pCtx.globalCompositeOperation = 'lighter';
    pCtx.strokeStyle = br.primary ? 'rgba(0, 240, 0, 1.0)' : 'rgba(0, 175, 0, 0.9)';
    pCtx.lineWidth = br.width + 1.2;
    drawTiledPolyline(pCtx, br.pts, w, h);
    pCtx.globalCompositeOperation = 'source-over';
  }

  // Apply wet puddle darkening, leveling (flat water surface in height), and mirror-low roughness!
  const cImg = cCtx.getImageData(0, 0, w, h);
  const hImg = hCtx.getImageData(0, 0, w, h);
  const rImg = rCtx.getImageData(0, 0, w, h);
  const cd = cImg.data;
  const hd = hImg.data;
  const rd = rImg.data;

  for (let i = 0; i < cd.length; i += 4) {
    const wet = puddleData[i] / 255; // 0.2..1.0
    const puddleFactor = Math.max(0, Math.min(1, (wet - 0.24) / 0.76));
    // Wet puddles darken damp asphalt naturally without crushing to pure black
    const darken = 1.0 - puddleFactor * 0.34;
    cd[i]     = Math.round(cd[i] * darken);
    cd[i + 1] = Math.round(cd[i + 1] * (darken + puddleFactor * 0.03));
    cd[i + 2] = Math.round(cd[i + 2] * (darken + puddleFactor * 0.06));

    // Inside deep puddles, water fills micro-bumps so normals flatten into a sleek mirror
    const flatWater = 132;
    const hVal = Math.round(hd[i] * (1 - puddleFactor * 0.82) + flatWater * (puddleFactor * 0.82));
    hd[i] = hd[i + 1] = hd[i + 2] = hVal;

    // Roughness drops sharply to 0.06..0.16 inside puddles, stays 0.45..0.78 on damp cracked asphalt
    const baseRough = rd[i] / 255;
    const finalRough = baseRough * (1 - puddleFactor * 0.86) + 0.07 * (puddleFactor * 0.86);
    const rv = Math.round(Math.max(0.05, Math.min(0.95, finalRough)) * 255);
    rd[i] = rd[i + 1] = rd[i + 2] = rv;
  }
  cCtx.putImageData(cImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.minFilter = THREE.LinearMipmapLinearFilter;
  colorMap.magFilter = THREE.LinearFilter;
  colorMap.anisotropy = 8;

  const normalMap = createNormalMapFromHeightCanvas(heightCanvas, 3.2, 1, 1);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
  roughnessMap.magFilter = THREE.LinearFilter;
  roughnessMap.anisotropy = 8;

  const puddleMaskMap = new THREE.CanvasTexture(puddleCanvas);
  puddleMaskMap.wrapS = THREE.RepeatWrapping;
  puddleMaskMap.wrapT = THREE.RepeatWrapping;
  puddleMaskMap.colorSpace = THREE.NoColorSpace;
  puddleMaskMap.minFilter = THREE.LinearMipmapLinearFilter;
  puddleMaskMap.magFilter = THREE.LinearFilter;

  return { colorMap, normalMap, roughnessMap, puddleMaskMap };
}

// Procedural Overcast Rainy Daylight Environment Map (PMREM) so all PBR surfaces catch cloudy daylight & warm horizon highlights
export function createOvercastDayEnvironment(renderer) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Cloudy silver-slate overcast sky zenith -> bright misty daylight horizon -> wet concrete ground bounce
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.00, '#5a6f87');
  grad.addColorStop(0.24, '#7990a8');
  grad.addColorStop(0.44, '#a4b7ca');
  grad.addColorStop(0.50, '#bacbd9');
  grad.addColorStop(0.56, '#718193');
  grad.addColorStop(0.76, '#475361');
  grad.addColorStop(1.00, '#2e3742');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Soft diffused sun break in clouds + subtle city accents
  const glows = [
    [130, 74,  105, 'rgba(255, 244, 224, 0.45)'],
    [310, 62,  95,  'rgba(220, 236, 252, 0.36)'],
    [85,  126, 62,  'rgba(255, 198, 128, 0.30)'],
    [250, 122, 68,  'rgba(130, 218, 245, 0.28)'],
    [410, 124, 65,  'rgba(255, 186, 118, 0.28)']
  ];
  for (const [gx, gy, gr, col] of glows) {
    const rg = ctx.createRadialGradient(gx, gy, 4, gx, gy, gr);
    rg.addColorStop(0, col);
    rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
  }

  const eqTex = new THREE.CanvasTexture(canvas);
  eqTex.mapping = THREE.EquirectangularReflectionMapping;
  eqTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(eqTex);
  eqTex.dispose();
  pmrem.dispose();
  return envRT.texture;
}

export const createNightCityEnvironment = createOvercastDayEnvironment;

// =========================================================================
// 2. PLANAR REFLECTIONS FOR WET ROADS (REFLECTS PLAYERS, WALLS & NEON SIGNS)
// =========================================================================
let _isRenderingPlanarReflection = false;

export class WetRoadReflector extends THREE.Mesh {
  constructor(geometry, options = {}) {
    const textureWidth = options.textureWidth || 448;
    const textureHeight = options.textureHeight || 448;
    const clipBias = options.clipBias !== undefined ? options.clipBias : 0.003;
    const tileMeters = options.tileMeters || 6.0;
    const reflectionBoost = options.reflectionBoost !== undefined ? options.reflectionBoost : 0.92;
    const minCameraY = options.minCameraY !== undefined ? options.minCameraY : -100;
    const activeBounds = options.activeBounds || null;
    const initFrameSkip = Math.max(1, options.frameSkip || 2);
    const frameOffset = options.frameOffset || 0;

    // UnsignedByteType cuts reflection VRAM bandwidth in HALF vs HalfFloat while staying crisp on rippled wet puddles!
    const renderTarget = new THREE.WebGLRenderTarget(textureWidth, textureHeight, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      generateMipmaps: false,
      depthBuffer: true,
      stencilBuffer: false
    });

    const textureMatrix = new THREE.Matrix4();

    const material = new THREE.ShaderMaterial({
      name: 'WetRoadPlanarReflectionShader',
      transparent: true,
      depthWrite: false,
      depthTest: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      uniforms: {
        tDiffuse: { value: renderTarget.texture },
        tPuddleMask: { value: options.puddleMaskMap },
        tNormalMap: { value: options.normalMap },
        textureMatrix: { value: textureMatrix },
        uTime: { value: 0 },
        uTileMeters: { value: tileMeters },
        uBoost: { value: reflectionBoost },
        uFogColor: { value: new THREE.Color(options.fogColor || 0x0b1526) },
        uFogNear: { value: options.fogNear || 38.0 },
        uFogFar: { value: options.fogFar || 170.0 }
      },
      vertexShader: /* glsl */`
        uniform mat4 textureMatrix;
        varying vec4 vProjUv;
        varying vec3 vWorldPos;

        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPosition.xyz;
          vProjUv = textureMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: /* glsl */`
        uniform sampler2D tDiffuse;
        uniform sampler2D tPuddleMask;
        uniform sampler2D tNormalMap;
        uniform float uTime;
        uniform float uTileMeters;
        uniform float uBoost;
        uniform vec3 uFogColor;
        uniform float uFogNear;
        uniform float uFogFar;

        varying vec4 vProjUv;
        varying vec3 vWorldPos;

        // Animated concentric raindrop ripples on wet puddles
        vec2 rainRipples(vec2 p, float t) {
          vec2 cell = floor(p);
          vec2 f = fract(p) - 0.5;
          float h = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
          float phase = fract(t * (0.85 + h * 0.55) + h * 6.2831);
          vec2 offset = vec2(fract(h * 19.3) - 0.5, fract(h * 43.7) - 0.5) * 0.48;
          vec2 d = f - offset;
          float dist = length(d);
          float radius = phase * 0.44;
          float wave = sin((dist - radius) * 44.0) * exp(-abs(dist - radius) * 18.0) * (1.0 - phase);
          return normalize(d + vec2(1e-4)) * wave;
        }

        void main() {
          vec2 worldUv = vWorldPos.xz / uTileMeters;
          vec4 mask = texture2D(tPuddleMask, worldUv);
          float wetness = mask.r;
          float crackMask = mask.g;

          // Asphalt normal micro-perturbation + subtle animated rain ripples in puddles
          vec3 nMap = texture2D(tNormalMap, worldUv).xyz * 2.0 - 1.0;
          float puddleStrength = smoothstep(0.24, 0.88, wetness);
          vec2 rip = rainRipples(vWorldPos.xz * 0.85, uTime) + rainRipples(vWorldPos.xz * 1.45 + 7.3, uTime * 1.15) * 0.6;
          vec2 distort = nMap.xy * mix(0.030, 0.008, puddleStrength) + rip * (0.011 * puddleStrength);

          vec4 projUv = vProjUv;
          float wSafe = max(0.0001, projUv.w);
          projUv.xy += distort * wSafe;

          vec2 screenUv = clamp(projUv.xy / wSafe, vec2(0.002), vec2(0.998));
          vec3 refl = texture2D(tDiffuse, screenUv).rgb;

          // Soft 3-tap micro-blur on damp non-puddle asphalt for realistic rough gloss
          if (puddleStrength < 0.72) {
            float blurR = (1.0 - puddleStrength) * 0.0038;
            vec3 b1 = texture2D(tDiffuse, clamp(screenUv + vec2(blurR, blurR * 0.6), vec2(0.002), vec2(0.998))).rgb;
            vec3 b2 = texture2D(tDiffuse, clamp(screenUv - vec2(blurR, -blurR * 0.6), vec2(0.002), vec2(0.998))).rgb;
            refl = mix(refl, (refl + b1 + b2) * 0.3333, (1.0 - puddleStrength) * 0.75);
          }

          vec3 toCam = cameraPosition - vWorldPos;
          float camDist = length(toCam);
          vec3 viewDir = toCam / max(camDist, 0.001);
          float ndotv = clamp(viewDir.y, 0.0, 1.0);

          // Schlick Fresnel: strong mirror reflection at grazing street angles, see cracked asphalt looking straight down
          float fresnel = mix(0.24, 0.94, pow(1.0 - ndotv, 2.8));

          // Cracks interrupt the smooth water film so asphalt cracks stay clearly readable!
          float surfaceIntact = 1.0 - crackMask * 0.82;
          float wetOpacity = mix(0.18, 0.88, puddleStrength) * fresnel * surfaceIntact * uBoost;

          // Smooth distance fade into rainy fog
          float fogFactor = smoothstep(uFogNear, uFogFar, camDist);
          vec3 finalCol = mix(refl * mix(0.86, 1.08, puddleStrength), uFogColor, fogFactor * 0.82);

          // Output in linear HDR space so EffectComposer Bloom & Color Grading process reflections natively!
          gl_FragColor = vec4(finalCol, clamp(wetOpacity * (1.0 - fogFactor * 0.55), 0.0, 0.90));
        }
      `
    });

    super(geometry, material);
    this.isReflector = true;
    this.userData.hideInReflection = true;
    this.renderOrder = 2;
    this.frustumCulled = false;

    const virtualCamera = new THREE.PerspectiveCamera();
    const reflectorPlane = new THREE.Plane();
    const normal = new THREE.Vector3();
    const reflectorWorldPosition = new THREE.Vector3();
    const cameraWorldPosition = new THREE.Vector3();
    const rotationMatrix = new THREE.Matrix4();
    const lookAtPosition = new THREE.Vector3(0, 0, -1);
    const clipPlane = new THREE.Vector4();
    const view = new THREE.Vector3();
    const target = new THREE.Vector3();
    const q = new THREE.Vector4();

    const scope = this;
    this.renderTarget = renderTarget;
    let cachedHidden = [];
    let hiddenCacheAge = 999;
    let lastHideVersion = -1;
    let frameCounter = frameOffset;
    let targetSkip = initFrameSkip;
    let renderedOnce = false;
    let reflectionEnabled = true;

    this.setEnabled = function (enabled) {
      reflectionEnabled = Boolean(enabled);
      scope.visible = reflectionEnabled;
      if (!reflectionEnabled) {
        renderedOnce = false;
      }
    };

    this.setQuality = function (size, frameSkip) {
      const clampedSize = Math.max(192, Math.min(512, Math.round(size)));
      if (renderTarget.width !== clampedSize || renderTarget.height !== clampedSize) {
        renderTarget.setSize(clampedSize, clampedSize);
        renderedOnce = false;
      }
      targetSkip = Math.max(1, Math.round(frameSkip));
    };

    this.onBeforeRender = function (renderer, scene, camera) {
      if (!reflectionEnabled || !scope.visible) return;
      if (_isRenderingPlanarReflection) return;
      if (camera.position.y < minCameraY) return;
      if (activeBounds) {
        if (
          camera.position.x < activeBounds.minX || camera.position.x > activeBounds.maxX ||
          camera.position.z < activeBounds.minZ || camera.position.z > activeBounds.maxZ
        ) {
          return;
        }
      }

      reflectorWorldPosition.setFromMatrixPosition(scope.matrixWorld);
      cameraWorldPosition.setFromMatrixPosition(camera.matrixWorld);

      // Horizontal road plane normal is +Y in world space
      normal.set(0, 1, 0);
      view.subVectors(reflectorWorldPosition, cameraWorldPosition);
      // Skip if camera is beneath the road plane (e.g. inside sunken CT Spawn looking up)
      if (view.dot(normal) >= -0.02) return;

      const curFrameId = scene.userData?._renderFrameId;
      frameCounter += 1;
      if (renderedOnce) {
        // Strict frame-pacing budget: never run planar reflection on the same frame as dynamic shadows or another reflector!
        if (curFrameId !== undefined && scene.userData._heavyPassUsedFrame === curFrameId) {
          return;
        }
        if ((frameCounter % targetSkip) !== 0) {
          return;
        }
      }
      renderedOnce = true;
      if (curFrameId !== undefined) {
        scene.userData._heavyPassUsedFrame = curFrameId;
      }

      _isRenderingPlanarReflection = true;

      view.reflect(normal).negate().add(reflectorWorldPosition);

      rotationMatrix.extractRotation(camera.matrixWorld);
      lookAtPosition.set(0, 0, -1).applyMatrix4(rotationMatrix).add(cameraWorldPosition);

      target.subVectors(reflectorWorldPosition, lookAtPosition).reflect(normal).negate().add(reflectorWorldPosition);

      virtualCamera.position.copy(view);
      virtualCamera.up.set(0, 1, 0).applyMatrix4(rotationMatrix).reflect(normal);
      virtualCamera.lookAt(target);
      virtualCamera.far = Math.min(camera.far, 118);
      virtualCamera.near = camera.near;
      virtualCamera.updateMatrixWorld();
      virtualCamera.projectionMatrix.copy(camera.projectionMatrix);

      textureMatrix.set(
        0.5, 0.0, 0.0, 0.5,
        0.0, 0.5, 0.0, 0.5,
        0.0, 0.0, 0.5, 0.5,
        0.0, 0.0, 0.0, 1.0
      );
      textureMatrix.multiply(virtualCamera.projectionMatrix);
      textureMatrix.multiply(virtualCamera.matrixWorldInverse);
      textureMatrix.multiply(scope.matrixWorld);

      // Oblique frustum near-plane clipping (eliminates geometry below the puddle plane)
      reflectorPlane.setFromNormalAndCoplanarPoint(normal, reflectorWorldPosition);
      reflectorPlane.applyMatrix4(virtualCamera.matrixWorldInverse);
      clipPlane.set(reflectorPlane.normal.x, reflectorPlane.normal.y, reflectorPlane.normal.z, reflectorPlane.constant);

      const projectionMatrix = virtualCamera.projectionMatrix;
      q.x = (Math.sign(clipPlane.x) + projectionMatrix.elements[8]) / projectionMatrix.elements[0];
      q.y = (Math.sign(clipPlane.y) + projectionMatrix.elements[9]) / projectionMatrix.elements[5];
      q.z = -1.0;
      q.w = (1.0 + projectionMatrix.elements[10]) / projectionMatrix.elements[14];
      clipPlane.multiplyScalar(2.0 / clipPlane.dot(q));
      projectionMatrix.elements[2] = clipPlane.x;
      projectionMatrix.elements[6] = clipPlane.y;
      projectionMatrix.elements[10] = clipPlane.z + 1.0 - clipBias;
      projectionMatrix.elements[14] = clipPlane.w;

      // Refresh cached hideInReflection list when scene changes or periodically instead of traversing every frame
      const hideVer = scene.userData?._reflHideVersion || 0;
      hiddenCacheAge += 1;
      if (hiddenCacheAge >= 45 || hideVer !== lastHideVersion) {
        hiddenCacheAge = 0;
        lastHideVersion = hideVer;
        cachedHidden = [];
        scene.traverse((obj) => {
          if (obj.userData && obj.userData.hideInReflection) {
            cachedHidden.push(obj);
          }
        });
      }
      const hidden = [];
      for (const obj of cachedHidden) {
        if (obj.visible) {
          obj.visible = false;
          hidden.push(obj);
        }
      }

      const prevTarget = renderer.getRenderTarget();
      const prevXr = renderer.xr.enabled;
      const prevShadowAuto = renderer.shadowMap.autoUpdate;
      const prevShadowNeeds = renderer.shadowMap.needsUpdate;

      renderer.xr.enabled = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(renderTarget);
      renderer.state.buffers.depth.setMask(true);
      if (renderer.autoClear === false) renderer.clear();
      renderer.render(scene, virtualCamera);

      renderer.xr.enabled = prevXr;
      renderer.shadowMap.autoUpdate = prevShadowAuto;
      renderer.shadowMap.needsUpdate = prevShadowNeeds;
      renderer.setRenderTarget(prevTarget);

      for (const obj of hidden) obj.visible = true;
      _isRenderingPlanarReflection = false;
    };
  }
}

// Builds a single merged horizontal plane geometry at y = planeY from a list of [minX, maxX, minZ, maxZ] rectangles
export function createMergedHorizontalRectsGeometry(rects, planeY = 0) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  let vOffset = 0;

  for (const [minX, maxX, minZ, maxZ] of rects) {
    positions.push(
      minX, planeY, minZ,
      minX, planeY, maxZ,
      maxX, planeY, maxZ,
      maxX, planeY, minZ
    );
    normals.push(
      0, 1, 0,
      0, 1, 0,
      0, 1, 0,
      0, 1, 0
    );
    uvs.push(
      minX / 6, minZ / 6,
      minX / 6, maxZ / 6,
      maxX / 6, maxZ / 6,
      maxX / 6, minZ / 6
    );
    indices.push(
      vOffset, vOffset + 1, vOffset + 2,
      vOffset, vOffset + 2, vOffset + 3
    );
    vOffset += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

// =========================================================================
// 3. VOLUMETRIC LIGHT CONES (RAIN-LIT BEAMS) & 3D FALLING RAIN SYSTEM
// =========================================================================
export function createVolumetricConeMaterial(colorHex = 0xffae52, opacity = 0.22) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uTime: { value: 0 }
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        // Soft fresnel edge attenuation so volumetric beam never has sharp geometric edges
        float edge = pow(abs(dot(normalize(vNormalW), viewDir)), 1.65);

        // Longitudinal attenuation: bright concentrated core near lamp bulb (vUv.y = 1), soft fade near ground (vUv.y = 0)
        float heightFade = smoothstep(0.0, 0.28, vUv.y) * pow(vUv.y, 0.85);
        // Extra bright upper halo right below fixture
        float bulbCore = smoothstep(0.75, 1.0, vUv.y) * 0.45;

        // Animated falling rain streaks illuminated inside the volumetric cone!
        float rainCol = floor(vUv.x * 36.0);
        float rainSeed = hash(vec2(rainCol, 3.7));
        float rainFlow = fract(vUv.y * 4.5 + uTime * (1.7 + rainSeed * 0.9) + rainSeed * 10.0);
        float streak = smoothstep(0.0, 0.08, rainFlow) * smoothstep(0.32, 0.08, rainFlow);
        float rainDensity = 0.84 + 0.34 * streak;

        // Gentle drifting rain-mist turbulence
        float mist = 0.90 + 0.14 * sin(vWorldPos.y * 1.4 + uTime * 1.8 + vWorldPos.x * 0.6);

        float alpha = (heightFade + bulbCore) * edge * uOpacity * rainDensity * mist;
        // Fade gently when player walks directly inside the cone so it never blinds the camera
        float camDist = length(cameraPosition - vWorldPos);
        alpha *= smoothstep(0.9, 3.2, camDist);

        gl_FragColor = vec4(uColor * (1.15 + bulbCore), clamp(alpha, 0.0, 0.65));
      }
    `
  });
}

export function createRainSystem(scene, dropCount = 1500) {
  const area = 56;
  const height = 24;
  const rng = makeRng(88241);

  const positions = new Float32Array(dropCount * 6);
  const speeds = new Float32Array(dropCount);
  const baseOffsets = new Float32Array(dropCount * 3);

  for (let i = 0; i < dropCount; i++) {
    const x = (rng() - 0.5) * area;
    const y = rng() * height;
    const z = (rng() - 0.5) * area;
    baseOffsets[i * 3] = x;
    baseOffsets[i * 3 + 1] = y;
    baseOffsets[i * 3 + 2] = z;
    speeds[i] = 17.5 + rng() * 8.5;

    const len = 0.58 + rng() * 0.42;
    const windX = 0.08;
    const windZ = 0.05;
    positions[i * 6]     = x;
    positions[i * 6 + 1] = y;
    positions[i * 6 + 2] = z;
    positions[i * 6 + 3] = x + windX;
    positions[i * 6 + 4] = y + len;
    positions[i * 6 + 5] = z + windZ;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.LineBasicMaterial({
    color: 0xdcecff,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.NormalBlending
  });

  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.userData.hideInReflection = true; // Keep reflection clean and fast
  scene.add(lines);

  let activeDrops = dropCount;
  geo.setDrawRange(0, activeDrops * 2);

  return {
    mesh: lines,
    positions,
    speeds,
    baseOffsets,
    dropCount,
    area,
    height,
    setDensity(ratio = 1.0) {
      activeDrops = Math.max(180, Math.min(dropCount, Math.round(dropCount * ratio)));
      geo.setDrawRange(0, activeDrops * 2);
    },
    update(camera, dt) {
      const cx = camera.position.x;
      const cz = camera.position.z;
      const baseY = Math.max(-3.0, camera.position.y - 6.0);
      const halfArea = area * 0.5;

      for (let i = 0; i < activeDrops; i++) {
        let oy = baseOffsets[i * 3 + 1] - speeds[i] * dt;
        if (oy < 0) oy += height;
        baseOffsets[i * 3 + 1] = oy;

        // Wrap rain volume smoothly around camera XZ
        let rx = baseOffsets[i * 3] - cx;
        rx = ((rx + halfArea) % area + area) % area - halfArea;
        let rz = baseOffsets[i * 3 + 2] - cz;
        rz = ((rz + halfArea) % area + area) % area - halfArea;

        const wx = cx + rx;
        const wy = baseY + oy;
        const wz = cz + rz;
        const len = 0.65 + (i % 5) * 0.08;

        const idx = i * 6;
        positions[idx]     = wx;
        positions[idx + 1] = wy;
        positions[idx + 2] = wz;
        positions[idx + 3] = wx + 0.09;
        positions[idx + 4] = wy + len;
        positions[idx + 5] = wz + 0.06;
      }
      geo.attributes.position.needsUpdate = true;
    }
  };
}

// =========================================================================
// 3B. OVERCAST DAYTIME STORM SKY DOME, DRIFTING CLOUDS & PERIODIC LIGHTNING
// =========================================================================
export function createStormSkyAndClouds(scene) {
  // 1. Procedural Overcast Daylight Storm Sky Dome (animated FBM storm clouds + warm sun break + dynamic lightning glow)
  const skyUniforms = {
    uTime: { value: 0 },
    uLightningFlash: { value: 0 },
    uLightningDir: { value: new THREE.Vector3(0.4, 0.5, -0.75).normalize() }
  };

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */`
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform float uLightningFlash;
      uniform vec3 uLightningDir;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.54;
        mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = rot * p * 2.04 + vec2(13.7, 9.2);
          a *= 0.50;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float elev = clamp(dir.y, 0.0, 1.0);

        // Linear-space overcast rainy daylight gradient (bright misty horizon -> brooding slate zenith)
        vec3 horizonCol = vec3(0.32, 0.38, 0.46);
        vec3 midSkyCol  = vec3(0.20, 0.26, 0.34);
        vec3 zenithCol  = vec3(0.11, 0.15, 0.22);
        vec3 sky = mix(horizonCol, midSkyCol, smoothstep(0.0, 0.26, elev));
        sky = mix(sky, zenithCol, smoothstep(0.22, 0.82, elev));

        // Subtle warm diffused daylight break behind the cloud deck
        vec3 sunDir = normalize(vec3(0.42, 0.58, 0.34));
        float sunGlow = pow(max(dot(dir, sunDir), 0.0), 5.0);
        sky += vec3(0.14, 0.13, 0.10) * sunGlow * smoothstep(0.02, 0.35, elev);

        // Animated billowing storm clouds visible from horizon right up to zenith
        if (dir.y > 0.005) {
          vec2 cloudUv = dir.xz / (dir.y + 0.30);
          vec2 drift1 = vec2(uTime * 0.016, uTime * 0.008);
          vec2 drift2 = vec2(-uTime * 0.010, uTime * 0.013);

          float cBase = fbm(cloudUv * 1.35 + drift1);
          float cDetail = fbm(cloudUv * 2.85 + drift2);
          float cloudVal = cBase * 0.66 + cDetail * 0.40;
          float cloudDensity = smoothstep(0.34, 0.74, cloudVal);

          // High-contrast overcast clouds: silver-gray upper ridges vs dark brooding rain bellies
          vec3 cloudBright = vec3(0.46, 0.51, 0.58);
          vec3 cloudBelly  = vec3(0.065, 0.088, 0.128);
          float bellyShade = smoothstep(0.36, 0.78, cBase * 0.8 + cDetail * 0.25);
          vec3 cloudCol = mix(cloudBright, cloudBelly, bellyShade * 0.90);

          // Soft silver-lining on thin cloud edges near the overcast sun
          cloudCol += vec3(0.11, 0.10, 0.08) * sunGlow * (1.0 - bellyShade * 0.7);

          // Electric blue-silver backlighting inside storm clouds around the lightning strike (stays crisp below bloom washout!)
          float boltAlign = pow(max(dot(dir, normalize(uLightningDir)), 0.0), 5.0);
          float cloudScatter = uLightningFlash * (0.14 + 0.58 * boltAlign) * (0.45 + 0.55 * cloudDensity);
          cloudCol += vec3(0.30, 0.42, 0.68) * cloudScatter;

          float horizonFade = smoothstep(0.005, 0.10, elev);
          sky = mix(sky, cloudCol, cloudDensity * 0.94 * horizonFade);
        }

        // Subtle atmospheric sheet-lightning lift (strictly clamped below 0.95 linear so UnrealBloomPass only blooms the bolt itself!)
        sky += vec3(0.10, 0.14, 0.22) * uLightningFlash * (0.35 + 0.65 * elev);
        sky = min(sky, vec3(0.92, 0.95, 0.99));

        gl_FragColor = vec4(sky, 1.0);
      }
    `
  });

  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(225, 24, 16), skyMat);
  skyDome.renderOrder = -10;
  skyDome.frustumCulled = false;
  scene.add(skyDome);

  // 2. Layered 3D Drifting Rain-Cloud Bank overhead (darker storm bellies visible between skyscrapers)
  const cloudTex = createPbrTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const rng = makeRng(51923);
    const puffs = [
      [128, 128, 94, 0.62], [84, 134, 70, 0.56], [172, 136, 68, 0.54],
      [112, 100, 66, 0.52], [156, 108, 60, 0.48], [126, 152, 76, 0.55]
    ];
    for (const [px, py, pr, alpha] of puffs) {
      const g = ctx.createRadialGradient(px, py - pr * 0.18, 6, px, py, pr);
      g.addColorStop(0.0, `rgba(148, 162, 180, ${alpha})`);
      g.addColorStop(0.50, `rgba(74, 88, 108, ${alpha * 0.88})`);
      g.addColorStop(0.84, `rgba(42, 52, 68, ${alpha * 0.52})`);
      g.addColorStop(1.0, 'rgba(42, 52, 68, 0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px + (rng() - 0.5) * 8, py + (rng() - 0.5) * 8, pr, 0, Math.PI * 2);
      ctx.fill();
    }
  }, { srgb: true, anisotropy: 4 });

  const cloudGroup = new THREE.Group();
  cloudGroup.userData.hideInReflection = true; // Sky dome already reflects in puddles; saves extra alpha overdraw in reflection pass
  const cloudRng = makeRng(60211);
  const cloudMats = [];
  const cloudItems = [];
  const cloudGeo = new THREE.PlaneGeometry(1, 1);

  for (let i = 0; i < 18; i++) {
    const cMat = new THREE.MeshBasicMaterial({
      map: cloudTex,
      color: new THREE.Color(0x6c7d92),
      transparent: true,
      opacity: 0.52 + cloudRng() * 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false
    });
    cloudMats.push(cMat);
    const m = new THREE.Mesh(cloudGeo, cMat);
    const scaleX = 34 + cloudRng() * 42;
    const scaleZ = 24 + cloudRng() * 30;
    m.scale.set(scaleX, scaleZ, 1);
    m.rotation.x = Math.PI * 0.5;
    m.rotation.z = cloudRng() * Math.PI * 2;
    const bx = (cloudRng() - 0.5) * 185;
    const by = 40 + cloudRng() * 24;
    const bz = (cloudRng() - 0.5) * 185;
    m.position.set(bx, by, bz);
    cloudGroup.add(m);
    cloudItems.push({ mesh: m, speedX: 1.0 + cloudRng() * 1.2, speedZ: 0.35 + cloudRng() * 0.55 });
  }
  scene.add(cloudGroup);

  return {
    skyDome,
    skyUniforms,
    cloudGroup,
    cloudMats,
    cloudItems,
    update(dt, timeSec, flashLevel = 0) {
      skyUniforms.uTime.value = timeSec;
      skyUniforms.uLightningFlash.value = flashLevel;

      for (const c of cloudItems) {
        c.mesh.position.x += c.speedX * dt;
        c.mesh.position.z += c.speedZ * dt;
        if (c.mesh.position.x > 110) c.mesh.position.x = -110;
        if (c.mesh.position.z > 110) c.mesh.position.z = -110;
      }
      const baseC = 0.44 + flashLevel * 0.28;
      for (const mat of cloudMats) {
        mat.color.setRGB(baseC * 0.90, baseC * 0.98, Math.min(0.92, baseC * 1.12));
      }
    }
  };
}

// Periodic Sky Lightning System: spawns forked HDR 3D lightning bolts in the clouds + flashes sky & directional storm light
export function createLightningSystem(scene, stormSky) {
  const boltMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(3.6, 4.6, 7.2),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    toneMapped: false
  });
  const glowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.9, 1.45, 2.8),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
    toneMapped: false
  });

  const boltGeo = new THREE.BufferGeometry();
  const glowGeo = new THREE.BufferGeometry();
  const boltMesh = new THREE.Mesh(boltGeo, boltMat);
  boltMesh.visible = false;
  boltMesh.frustumCulled = false;
  boltMesh.renderOrder = 3;
  scene.add(boltMesh);

  const glowMesh = new THREE.Mesh(glowGeo, glowMat);
  glowMesh.visible = false;
  glowMesh.frustumCulled = false;
  glowMesh.renderOrder = 2;
  scene.add(glowMesh);

  // Brief storm flash directional light (zero shadow map cost, crisp momentary electric illumination)
  const flashLight = new THREE.DirectionalLight(0xe0f0ff, 0);
  flashLight.position.set(45, 90, -55);
  scene.add(flashLight);

  let nextStrikeIn = 3.6; // First dramatic lightning strike shortly after entering the map
  let activeAge = -1;
  let strikeDuration = 0.52;
  let pendingThunderTimer = -1;
  let pendingThunderIntensity = 0.7;
  let strikeSeed = 9137;

  // Helper to push a triangulated camera-facing ribbon segment (faces inward toward arena origin)
  function pushRibbonSeg(outVerts, x1, y1, z1, x2, y2, z2, halfW1, halfW2, tangentX, tangentZ) {
    const lx1 = x1 - tangentX * halfW1;
    const lz1 = z1 - tangentZ * halfW1;
    const rx1 = x1 + tangentX * halfW1;
    const rz1 = z1 + tangentZ * halfW1;

    const lx2 = x2 - tangentX * halfW2;
    const lz2 = z2 - tangentZ * halfW2;
    const rx2 = x2 + tangentX * halfW2;
    const rz2 = z2 + tangentZ * halfW2;

    outVerts.push(
      lx1, y1, lz1, rx1, y1, rz1, rx2, y2, rz2,
      lx1, y1, lz1, rx2, y2, rz2, lx2, y2, lz2
    );
  }

  function buildForkedBoltGeometry(customAzimuth = null) {
    strikeSeed = (strikeSeed * 1664525 + 1013904223) >>> 0;
    const rng = makeRng(strikeSeed);

    // Pick a high sky azimuth visible above Dust 2 buildings & panoramic glass
    const azimuth = typeof customAzimuth === 'number' ? customAzimuth : rng() * Math.PI * 2;
    const dist = 86 + rng() * 44;
    const startX = Math.cos(azimuth) * dist;
    const startZ = Math.sin(azimuth) * dist;
    const startY = 82 + rng() * 22;
    const endY = 18 + rng() * 14;

    // Horizontal tangent perpendicular to radial direction so ribbon always faces players inside the map
    const tanX = -Math.sin(azimuth);
    const tanZ = Math.cos(azimuth);

    const dirVec = new THREE.Vector3(startX, startY * 0.65, startZ).normalize();
    if (stormSky?.skyUniforms?.uLightningDir) {
      stormSky.skyUniforms.uLightningDir.value.copy(dirVec);
    }
    flashLight.position.set(dirVec.x * 95, Math.max(45, dirVec.y * 110), dirVec.z * 95);

    const coreVerts = [];
    const glowVerts = [];
    const mainSegs = 13;
    let cx = startX;
    let cy = startY;
    let cz = startZ;

    for (let i = 1; i <= mainSegs; i++) {
      const tPrev = (i - 1) / mainSegs;
      const t = i / mainSegs;
      const nx = startX + (rng() - 0.5) * 20 * t;
      const ny = startY + (endY - startY) * t;
      const nz = startZ + (rng() - 0.5) * 20 * t;

      const w1 = 0.62 * (1 - tPrev * 0.45);
      const w2 = 0.62 * (1 - t * 0.45);
      pushRibbonSeg(coreVerts, cx, cy, cz, nx, ny, nz, w1, w2, tanX, tanZ);
      pushRibbonSeg(glowVerts, cx, cy, cz, nx, ny, nz, w1 * 3.1, w2 * 3.1, tanX, tanZ);

      // Forked lightning branches radiating from mid-bolt
      if (i >= 2 && i <= mainSegs - 2 && rng() < 0.64) {
        let bx = nx;
        let by = ny;
        let bz = nz;
        const sideSign = rng() > 0.5 ? 1 : -1;
        const bSteps = 3 + Math.floor(rng() * 4);
        for (let b = 0; b < bSteps; b++) {
          const bt1 = b / bSteps;
          const bt2 = (b + 1) / bSteps;
          const spread = (3.4 + rng() * 4.5) * sideSign;
          const bnx = bx + tanX * spread + (rng() - 0.5) * 2.2;
          const bny = by - (3.4 + rng() * 4.8);
          const bnz = bz + tanZ * spread + (rng() - 0.5) * 2.2;
          const bw1 = 0.34 * (1 - bt1 * 0.65);
          const bw2 = 0.34 * (1 - bt2 * 0.65);
          pushRibbonSeg(coreVerts, bx, by, bz, bnx, bny, bnz, bw1, bw2, tanX, tanZ);
          pushRibbonSeg(glowVerts, bx, by, bz, bnx, bny, bnz, bw1 * 2.8, bw2 * 2.8, tanX, tanZ);
          bx = bnx;
          by = bny;
          bz = bnz;
        }
      }

      cx = nx;
      cy = ny;
      cz = nz;
    }

    boltGeo.setAttribute('position', new THREE.Float32BufferAttribute(coreVerts, 3));
    boltGeo.computeBoundingSphere();
    glowGeo.setAttribute('position', new THREE.Float32BufferAttribute(glowVerts, 3));
    glowGeo.computeBoundingSphere();
  }

  return {
    flashLight,
    boltMesh,
    // Public trigger (also useful for deterministic verification)
    triggerStrike(customAzimuth = null) {
      buildForkedBoltGeometry(customAzimuth);
      activeAge = 0;
      strikeDuration = 0.44 + Math.random() * 0.16;
      boltMesh.visible = true;
      glowMesh.visible = true;
      pendingThunderTimer = 0.45 + Math.random() * 0.65;
      pendingThunderIntensity = 0.58 + Math.random() * 0.35;
      nextStrikeIn = 7.5 + Math.random() * 9.5;
    },
    update(dt, onThunder = null) {
      let flashLevel = 0;

      if (pendingThunderTimer >= 0) {
        pendingThunderTimer -= dt;
        if (pendingThunderTimer < 0) {
          if (onThunder) onThunder(pendingThunderIntensity);
        }
      }

      if (activeAge >= 0) {
        activeAge += dt;
        if (activeAge >= strikeDuration) {
          activeAge = -1;
          boltMesh.visible = false;
          glowMesh.visible = false;
          boltMat.opacity = 0;
          glowMat.opacity = 0;
          flashLight.intensity = 0;
          flashLevel = 0;
        } else {
          const p = activeAge / strikeDuration;
          // Realistic storm double-flicker envelope: sharp initial spike -> brief dip -> secondary re-strike -> smooth fade
          const peak1 = Math.exp(-Math.pow((p - 0.08) / 0.08, 2));
          const peak2 = 0.85 * Math.exp(-Math.pow((p - 0.34) / 0.11, 2));
          const tail = Math.max(0, (1 - p) * 0.32);
          flashLevel = Math.min(1.0, peak1 + peak2 + tail);

          boltMat.opacity = Math.min(1.0, flashLevel * 1.25);
          glowMat.opacity = Math.min(0.62, flashLevel * 0.55);
          flashLight.intensity = flashLevel * 2.4;
        }
      } else {
        nextStrikeIn -= dt;
        if (nextStrikeIn <= 0) {
          this.triggerStrike();
          flashLevel = 0.95;
          boltMat.opacity = 1.0;
          glowMat.opacity = 0.55;
          flashLight.intensity = 2.2;
        }
      }

      return flashLevel;
    }
  };
}

// =========================================================================
// 4. SINGLE-SHEET LOCALIZED GLASS CRACKING & REAL AREA SHATTERING SYSTEM
// =========================================================================

// Computes real kinetic glass damage from actual CS 1.6 weapon stats & distance falloff
export function computeBulletGlassDamage(weapon, distance = 10) {
  if (!weapon) return 24;
  const baseDmg = weapon.damage || 30;
  const pen = weapon.armorPen || 0.72;
  const rangeMod = weapon.rangeModifier || 0.98;
  const falloff = Math.pow(rangeMod, Math.max(0, distance) / 14);
  return Math.max(8, baseDmg * (0.58 + 0.48 * pen) * falloff);
}

// Projects a 3D world point onto the single-sheet glass pane's UV [0..1] (matching PlaneGeometry orientation exactly!)
export function worldPointToGlassUV(glassEl, pt) {
  const clamp01 = (v) => Math.max(0.015, Math.min(0.985, v));
  const spanU = Math.max(0.001, glassEl.spanU);
  const spanV = Math.max(0.001, glassEl.spanV);

  if (glassEl.axis === 'z') {
    const rawU = glassEl.facing === -1
      ? (glassEl.uMax - pt.x) / spanU
      : (pt.x - glassEl.uMin) / spanU;
    const rawV = (glassEl.vMax - pt.y) / spanV;
    return { u: clamp01(rawU), v: clamp01(rawV) };
  }
  if (glassEl.axis === 'x') {
    const rawU = glassEl.facing === -1
      ? (pt.z - glassEl.uMin) / spanU
      : (glassEl.uMax - pt.z) / spanU;
    const rawV = (glassEl.vMax - pt.y) / spanV;
    return { u: clamp01(rawU), v: clamp01(rawV) };
  }
  // Horizontal skylight ('y' axis, rotation.x = -PI/2 -> +X right, -Z up -> canvas top is vMin)
  const rawU = (pt.x - glassEl.uMin) / spanU;
  const rawV = (pt.z - glassEl.vMin) / spanV;
  return { u: clamp01(rawU), v: clamp01(rawV) };
}

// Paints the clean intact single-sheet architectural glass appearance onto a pane's dynamic color + alpha canvases
function initBaseGlassCanvases(colorCtx, alphaCtx, cw, ch, seed) {
  const rng = makeRng(seed || 4109);

  // Color canvas: crisp cyan-tinted rain-streaked architectural glass (matches panoramicGlassTex seamlessly)
  const g = colorCtx.createLinearGradient(0, 0, cw, ch);
  g.addColorStop(0, '#8aceec');
  g.addColorStop(0.48, '#5ca2cc');
  g.addColorStop(1, '#94daf4');
  colorCtx.fillStyle = g;
  colorCtx.fillRect(0, 0, cw, ch);

  // Subtle vertical rain streaks on glass
  colorCtx.fillStyle = 'rgba(235, 250, 255, 0.24)';
  for (let i = 0; i < 28; i++) {
    const rx = Math.floor(rng() * (cw - 14)) + 7;
    const ry = Math.floor(rng() * (ch - 36)) + 7;
    const rl = Math.max(14, Math.floor(rng() * (ch * 0.22)));
    colorCtx.fillRect(rx, ry, 1.5, rl);
  }

  // Soft diagonal specular reflection band
  colorCtx.fillStyle = 'rgba(235, 250, 255, 0.20)';
  colorCtx.beginPath();
  colorCtx.moveTo(cw * 0.11, 0);
  colorCtx.lineTo(cw * 0.24, 0);
  colorCtx.lineTo(0, ch * 0.24);
  colorCtx.lineTo(0, ch * 0.11);
  colorCtx.closePath();
  colorCtx.fill();

  // Subtle 4px edge gasket seal
  colorCtx.fillStyle = 'rgba(28, 38, 52, 0.65)';
  colorCtx.fillRect(0, 0, cw, 4);
  colorCtx.fillRect(0, ch - 4, cw, 4);
  colorCtx.fillRect(0, 0, 4, ch);
  colorCtx.fillRect(cw - 4, 0, 4, ch);

  // Alpha canvas: uniform ~44% base glass translucency (rgb 112); cracks paint ~250, destroyed holes punch pure black 0!
  alphaCtx.fillStyle = 'rgb(112, 112, 112)';
  alphaCtx.fillRect(0, 0, cw, ch);
  // Slightly more opaque thin edge seal
  alphaCtx.fillStyle = 'rgb(168, 168, 168)';
  alphaCtx.fillRect(0, 0, cw, 4);
  alphaCtx.fillRect(0, ch - 4, cw, 4);
  alphaCtx.fillRect(0, 0, 4, ch);
  alphaCtx.fillRect(cw - 4, 0, 4, ch);
}

// Lazily upgrades ONE single glass pane mesh to its own dynamic color + alpha-cutout material when first hit
function ensureGlassDynamicSurface(glassEl) {
  if (glassEl.colorCanvas) return;

  const maxDim = 512;
  const aspect = Math.max(0.28, Math.min(3.5, glassEl.spanU / Math.max(0.25, glassEl.spanV)));
  let cw = maxDim;
  let ch = maxDim;
  if (aspect >= 1) {
    cw = maxDim;
    ch = Math.max(160, Math.round(maxDim / aspect));
  } else {
    ch = maxDim;
    cw = Math.max(160, Math.round(maxDim * aspect));
  }

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = cw;
  colorCanvas.height = ch;
  const colorCtx = colorCanvas.getContext('2d');

  const alphaCanvas = document.createElement('canvas');
  alphaCanvas.width = cw;
  alphaCanvas.height = ch;
  const alphaCtx = alphaCanvas.getContext('2d');

  const seed = Math.abs(Math.floor(glassEl.uMin * 913 + glassEl.vMin * 571 + glassEl.planeCoord * 317)) + 17;
  initBaseGlassCanvases(colorCtx, alphaCtx, cw, ch, seed);

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.minFilter = THREE.LinearMipmapLinearFilter;
  colorTex.magFilter = THREE.LinearFilter;
  colorTex.anisotropy = 4;

  const alphaTex = new THREE.CanvasTexture(alphaCanvas);
  alphaTex.minFilter = THREE.LinearMipmapLinearFilter;
  alphaTex.magFilter = THREE.LinearFilter;
  alphaTex.anisotropy = 4;

  // Single-sheet MeshStandardMaterial with alphaMap + alphaTest (shares compiled shader program with mats.glass -> ZERO first-hit freeze & 3x faster!)
  const dynamicMat = new THREE.MeshStandardMaterial({
    map: colorTex,
    alphaMap: alphaTex,
    color: new THREE.Color(0xdcf7ff),
    transparent: true,
    opacity: 0.98,
    alphaTest: 0.03,
    roughness: 0.06,
    metalness: 0.24,
    envMapIntensity: 1.45,
    side: glassEl.facing !== 0 ? THREE.FrontSide : THREE.DoubleSide,
    depthWrite: false
  });

  if (glassEl.solid && glassEl.origNoCollide === undefined) {
    glassEl.origNoCollide = Boolean(glassEl.solid.noCollide);
  }

  glassEl.mesh.material = dynamicMat;
  glassEl.colorCanvas = colorCanvas;
  glassEl.colorCtx = colorCtx;
  glassEl.colorTex = colorTex;
  glassEl.alphaCanvas = alphaCanvas;
  glassEl.alphaCtx = alphaCtx;
  glassEl.alphaTex = alphaTex;
  glassEl.dynamicMat = dynamicMat;
}

// Re-punches all existing broken hole polygons cleanly through both canvases so new overlapping cracks NEVER float over empty air!
function reCutAllShatteredHoles(glassEl) {
  if (!glassEl.holes || glassEl.holes.length === 0) return;
  const cCtx = glassEl.colorCtx;
  const aCtx = glassEl.alphaCtx;
  const cw = glassEl.colorCanvas.width;
  const ch = glassEl.colorCanvas.height;
  const pxPerU = cw / Math.max(0.25, glassEl.spanU);
  const pxPerV = ch / Math.max(0.25, glassEl.spanV);

  const tracePoly = (ctx, polyM) => {
    ctx.beginPath();
    for (let i = 0; i < polyM.length; i++) {
      const px = polyM[i].u * pxPerU;
      const py = polyM[i].v * pxPerV;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  for (const hole of glassEl.holes) {
    aCtx.save();
    tracePoly(aCtx, hole.polyM);
    aCtx.fillStyle = '#000000';
    aCtx.fill();
    aCtx.restore();

    cCtx.save();
    cCtx.globalCompositeOperation = 'destination-out';
    tracePoly(cCtx, hole.polyM);
    cCtx.fillStyle = '#000000';
    cCtx.fill();
    cCtx.restore();
  }
}

// Draws crisp jagged crystalline teeth & rim highlights right around a newly punched hole edge
function drawShatteredHoleRim(glassEl, hole, rng) {
  const cCtx = glassEl.colorCtx;
  const aCtx = glassEl.alphaCtx;
  const cw = glassEl.colorCanvas.width;
  const ch = glassEl.colorCanvas.height;
  const pxPerU = cw / Math.max(0.25, glassEl.spanU);
  const pxPerV = ch / Math.max(0.25, glassEl.spanV);
  const polyM = hole.polyM;
  const cxPx = hole.lu * pxPerU;
  const cyPx = hole.lv * pxPerV;

  // 1. Localized radial fractures radiating outward from the broken rim (strictly bounded 0.18m..0.52m outside hole!)
  for (let i = 0; i < polyM.length; i++) {
    const p = polyM[i];
    const sx = p.u * pxPerU;
    const sy = p.v * pxPerV;
    const ang = Math.atan2(sy - cyPx, sx - cxPx) + (rng() - 0.5) * 0.28;
    const crackLenM = 0.16 + rng() * Math.min(0.42, 0.20 + hole.radiusM * 0.35);
    const segs = 3 + Math.floor(rng() * 3);
    const pts = [{ x: sx, y: sy }];
    let kx = sx;
    let ky = sy;
    let ka = ang;
    for (let s = 1; s <= segs; s++) {
      ka += (rng() - 0.5) * 0.34;
      const step = crackLenM / segs;
      kx += Math.cos(ka) * step * pxPerU;
      ky += Math.sin(ka) * step * pxPerV;
      pts.push({ x: kx, y: ky });
    }

    // Dark refraction shadow + bright white crystalline crack edge on color canvas
    cCtx.save();
    cCtx.strokeStyle = 'rgba(14, 30, 44, 0.80)';
    cCtx.lineWidth = 2.0;
    cCtx.beginPath();
    cCtx.moveTo(pts[0].x + 0.8, pts[0].y + 0.8);
    for (let s = 1; s < pts.length; s++) cCtx.lineTo(pts[s].x + 0.8, pts[s].y + 0.8);
    cCtx.stroke();

    cCtx.strokeStyle = 'rgba(240, 252, 255, 0.98)';
    cCtx.lineWidth = 1.4;
    cCtx.beginPath();
    cCtx.moveTo(pts[0].x, pts[0].y);
    for (let s = 1; s < pts.length; s++) cCtx.lineTo(pts[s].x, pts[s].y);
    cCtx.stroke();
    cCtx.restore();

    // High-opacity fracture line on alpha canvas
    aCtx.save();
    aCtx.strokeStyle = 'rgb(245, 245, 245)';
    aCtx.lineWidth = 1.8;
    aCtx.beginPath();
    aCtx.moveTo(pts[0].x, pts[0].y);
    for (let s = 1; s < pts.length; s++) aCtx.lineTo(pts[s].x, pts[s].y);
    aCtx.stroke();
    aCtx.restore();
  }

  // 2. Jagged broken-glass rim bevel right along the polygon perimeter
  const strokeRim = (ctx, strokeStyle, lineWidth) => {
    ctx.save();
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    for (let i = 0; i < polyM.length; i++) {
      const px = polyM[i].u * pxPerU;
      const py = polyM[i].v * pxPerV;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  };

  strokeRim(cCtx, 'rgba(18, 38, 54, 0.82)', 3.6);
  strokeRim(cCtx, 'rgba(242, 253, 255, 0.98)', 2.1);
  strokeRim(aCtx, 'rgb(252, 252, 252)', 3.4);

  // 3. Re-punch the hole interior cleanly so zero stroke bleeds into the empty hole!
  reCutAllShatteredHoles(glassEl);
}

// Punches a jagged, irregular polygonal hole right out of the damaged area of the single-sheet glass pane
function punchShatteredHole(glassEl, lu, lv, radiusM, rng, isFullShatter = false) {
  const margin = isFullShatter ? 0.07 : 0.06;
  const sides = isFullShatter ? 18 : (11 + Math.floor(rng() * 5));
  const polyM = [];

  if (isFullShatter) {
    // Full destruction of a small pane: jagged glass teeth clinging strictly along the outer titanium frame!
    const w = glassEl.spanU;
    const h = glassEl.spanV;
    const perimPts = [
      { u: margin, v: margin },
      { u: w * 0.25, v: margin + rng() * 0.14 },
      { u: w * 0.50, v: margin + rng() * 0.12 },
      { u: w * 0.75, v: margin + rng() * 0.15 },
      { u: w - margin, v: margin },
      { u: w - margin - rng() * 0.14, v: h * 0.34 },
      { u: w - margin - rng() * 0.16, v: h * 0.68 },
      { u: w - margin, v: h - margin },
      { u: w * 0.72, v: h - margin - rng() * 0.14 },
      { u: w * 0.48, v: h - margin - rng() * 0.12 },
      { u: w * 0.24, v: h - margin - rng() * 0.15 },
      { u: margin, v: h - margin },
      { u: margin + rng() * 0.15, v: h * 0.66 },
      { u: margin + rng() * 0.13, v: h * 0.32 }
    ];
    for (const p of perimPts) polyM.push(p);
  } else {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + (rng() - 0.5) * (Math.PI / sides) * 0.75;
      // Alternating jagged shard teeth (sharp inward spikes & outward notches!)
      const tooth = (i % 2 === 0 ? 1.08 : 0.76) + (rng() - 0.5) * 0.26;
      const r = radiusM * tooth;
      const pu = Math.max(margin, Math.min(glassEl.spanU - margin, lu + Math.cos(a) * r));
      const pv = Math.max(margin, Math.min(glassEl.spanV - margin, lv + Math.sin(a) * r));
      polyM.push({ u: pu, v: pv });
    }
  }

  const hole = { lu, lv, radiusM, polyM, isFullShatter };
  glassEl.holes.push(hole);
  glassEl.destroyedArea += isFullShatter ? (glassEl.spanU * glassEl.spanV) : (Math.PI * radiusM * radiusM * 0.82);

  drawShatteredHoleRim(glassEl, hole, rng);
  return hole;
}

// Draws strictly localized radial cracks & spiderweb rings around the exact impact point (NEVER stretches across the whole wall/map!)
function drawLocalizedGlassImpact(glassEl, u, v, damage, isExplosion = false) {
  const cCtx = glassEl.colorCtx;
  const aCtx = glassEl.alphaCtx;
  const cw = glassEl.colorCanvas.width;
  const ch = glassEl.colorCanvas.height;
  const pxPerU = cw / Math.max(0.25, glassEl.spanU);
  const pxPerV = ch / Math.max(0.25, glassEl.spanV);

  const lu = u * glassEl.spanU;
  const lv = v * glassEl.spanV;
  const cx = u * cw;
  const cy = v * ch;

  const seed = Math.floor((cx * 73856093) ^ (cy * 19349663) ^ (glassEl.impactCount * 83492791) ^ Math.round(damage * 97));
  const rng = makeRng(seed || 777);

  // Merge into a localized damage cluster so repeated hits in the SAME spot shatter & open a hole!
  const mergeDist = isExplosion ? 1.25 : 0.62;
  let zone = null;
  for (const z of glassEl.damageZones) {
    if (Math.hypot(z.lu - lu, z.lv - lv) <= mergeDist) {
      zone = z;
      break;
    }
  }
  if (!zone) {
    zone = { lu, lv, damage: 0, hits: 0, shattered: false, holeRadiusM: 0 };
    glassEl.damageZones.push(zone);
  }
  zone.damage += damage;
  zone.hits += 1;
  // Slightly drift cluster center toward latest impact
  zone.lu = zone.lu * 0.72 + lu * 0.28;
  zone.lv = zone.lv * 0.72 + lv * 0.28;

  // Strictly bounded localized fracture radius in world meters (NEVER whole-wall / whole-map!)
  const severity = Math.max(0.18, Math.min(2.6, damage / 42));
  const radiusMeters = isExplosion
    ? Math.min(1.85, 0.68 + severity * 0.62)
    : Math.min(0.92, 0.20 + Math.pow(severity, 0.78) * 0.42);
  const rxPx = radiusMeters * pxPerU;
  const ryPx = radiusMeters * pxPerV;
  const avgR = Math.max(10, (rxPx + ryPx) * 0.5);

  // 1. Subtle localized shatter frosting ONLY inside the tight impact radius
  const drawHaze = (ctx, innerCol, midCol) => {
    const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, avgR * 0.42);
    grad.addColorStop(0.0, innerCol);
    grad.addColorStop(0.55, midCol);
    grad.addColorStop(1.0, 'rgba(200, 240, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rxPx * 0.42, ryPx * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawHaze(cCtx, `rgba(225, 250, 255, ${Math.min(0.60, 0.28 + severity * 0.12)})`, 'rgba(175, 232, 255, 0.16)');
  drawHaze(aCtx, 'rgba(235, 235, 235, 0.48)', 'rgba(180, 180, 180, 0.14)');

  // 2. Tight jagged bullet entry chip
  const chipM = isExplosion ? 0.04 : (0.014 + Math.min(0.032, severity * 0.012));
  const chipRx = Math.max(2.0, chipM * pxPerU);
  const chipRy = Math.max(2.0, chipM * pxPerV);
  cCtx.save();
  cCtx.beginPath();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + (rng() - 0.5) * 0.35;
    const sc = 0.6 + rng() * 0.75;
    const px = cx + Math.cos(a) * chipRx * sc;
    const py = cy + Math.sin(a) * chipRy * sc;
    if (i === 0) cCtx.moveTo(px, py);
    else cCtx.lineTo(px, py);
  }
  cCtx.closePath();
  cCtx.fillStyle = 'rgba(12, 24, 36, 0.78)';
  cCtx.fill();
  cCtx.strokeStyle = 'rgba(242, 253, 255, 0.96)';
  cCtx.lineWidth = 1.3;
  cCtx.stroke();
  cCtx.restore();

  // 3. Localized Radial Fracture Rays (strictly contained inside radiusMeters!)
  const rayCount = Math.min(18, Math.round((isExplosion ? 9 : 6) + severity * 3.8));
  const rayAngles = [];
  for (let i = 0; i < rayCount; i++) {
    const baseAngle = (i / rayCount) * Math.PI * 2 + (rng() - 0.5) * (Math.PI / rayCount) * 1.1;
    rayAngles.push(baseAngle);
    const lengthScale = 0.45 + rng() * 0.55;
    const segs = 3 + Math.floor(rng() * 4);

    const pts = [{ x: cx, y: cy }];
    let curX = cx;
    let curY = cy;
    let curA = baseAngle;
    for (let s = 1; s <= segs; s++) {
      curA += (rng() - 0.5) * 0.36;
      const stepFrac = lengthScale / segs;
      curX += Math.cos(curA) * rxPx * stepFrac;
      curY += Math.sin(curA) * ryPx * stepFrac;
      pts.push({ x: curX, y: curY });
    }

    // Dark refraction shadow + bright specular fracture on color canvas
    cCtx.save();
    cCtx.strokeStyle = 'rgba(10, 26, 40, 0.76)';
    cCtx.lineWidth = Math.max(1.2, Math.min(2.6, 1.0 + severity * 0.55));
    cCtx.beginPath();
    cCtx.moveTo(pts[0].x + 0.8, pts[0].y + 0.8);
    for (let s = 1; s < pts.length; s++) cCtx.lineTo(pts[s].x + 0.8, pts[s].y + 0.8);
    cCtx.stroke();

    cCtx.strokeStyle = 'rgba(235, 252, 255, 0.96)';
    cCtx.lineWidth = Math.max(0.9, Math.min(1.9, 0.75 + severity * 0.42));
    cCtx.beginPath();
    cCtx.moveTo(pts[0].x, pts[0].y);
    for (let s = 1; s < pts.length; s++) cCtx.lineTo(pts[s].x, pts[s].y);
    cCtx.stroke();
    cCtx.restore();

    // Crisp opaque fracture line on alpha canvas
    aCtx.save();
    aCtx.strokeStyle = 'rgb(244, 244, 244)';
    aCtx.lineWidth = Math.max(1.1, Math.min(2.2, 1.0 + severity * 0.45));
    aCtx.beginPath();
    aCtx.moveTo(pts[0].x, pts[0].y);
    for (let s = 1; s < pts.length; s++) aCtx.lineTo(pts[s].x, pts[s].y);
    aCtx.stroke();
    aCtx.restore();
  }

  // 4. Tight Concentric Spiderweb Rings around impact
  const ringCount = Math.min(4, Math.round(1 + severity * 1.1));
  for (let r = 1; r <= ringCount; r++) {
    const frac = (r / (ringCount + 0.75)) * (0.64 + rng() * 0.16);
    for (let i = 0; i < rayAngles.length; i++) {
      if (rng() < 0.26) continue;
      const a0 = rayAngles[i];
      const a1 = rayAngles[(i + 1) % rayAngles.length];
      const r0 = frac * (0.86 + rng() * 0.28);
      const r1 = frac * (0.86 + rng() * 0.28);
      const x0 = cx + Math.cos(a0) * rxPx * r0;
      const y0 = cy + Math.sin(a0) * ryPx * r0;
      const x1 = cx + Math.cos(a1) * rxPx * r1;
      const y1 = cy + Math.sin(a1) * ryPx * r1;

      cCtx.strokeStyle = 'rgba(228, 250, 255, 0.85)';
      cCtx.lineWidth = 1.05;
      cCtx.beginPath();
      cCtx.moveTo(x0, y0);
      cCtx.lineTo(x1, y1);
      cCtx.stroke();

      aCtx.strokeStyle = 'rgb(225, 225, 225)';
      aCtx.lineWidth = 1.1;
      aCtx.beginPath();
      aCtx.moveTo(x0, y0);
      aCtx.lineTo(x1, y1);
      aCtx.stroke();
    }
  }

  // 5. SIGNIFICANT DAMAGE SHATTERS & DESTROYS THE DAMAGED GLASS AREA!
  // Threshold: 1 AWP shot (~115), 2 Deagle hits, 2-3 AK/M4 hits in the same spot, close shotgun blast, or HE/C4 explosion!
  let shatteredNow = false;
  const shouldShatterArea = isExplosion ? (damage >= 35 || zone.damage >= 55) : (zone.damage >= 60);

  if (shouldShatterArea && !glassEl.fullyDestroyed) {
    const targetHoleR = isExplosion
      ? Math.max(0.45, Math.min(1.48, 0.42 + (zone.damage - 32) * 0.0085))
      : Math.max(0.24, Math.min(0.72, 0.22 + (zone.damage - 52) * 0.0046));

    // Only punch a new / larger hole if not yet shattered or the hole grew meaningfully
    if (!zone.shattered || targetHoleR > zone.holeRadiusM + 0.08) {
      zone.shattered = true;
      zone.holeRadiusM = targetHoleR;
      shatteredNow = true;

      const paneArea = glassEl.spanU * glassEl.spanV;
      const isSmallPane = paneArea <= 8.5 || glassEl.tag === 'glass_obstacle' || glassEl.tag === 'car_glass';
      const projectedDestroyed = glassEl.destroyedArea + Math.PI * targetHoleR * targetHoleR * 0.82;

      if (isSmallPane && (projectedDestroyed >= paneArea * 0.56 || glassEl.totalDamage >= glassEl.maxHp * 1.45)) {
        // Blow out the entire remaining interior of small barriers / car windows, leaving jagged frame teeth!
        glassEl.fullyDestroyed = true;
        punchShatteredHole(glassEl, glassEl.spanU * 0.5, glassEl.spanV * 0.5, Math.max(glassEl.spanU, glassEl.spanV) * 0.5, rng, true);
        if (glassEl.tag === 'glass_obstacle' && glassEl.solid) {
          glassEl.solid.noCollide = true; // Players can walk & shoot straight through a fully destroyed glass cover barrier!
        }
      } else {
        punchShatteredHole(glassEl, zone.lu, zone.lv, targetHoleR, rng, false);
      }
    }
  } else {
    // Keep any already-punched nearby holes completely clear of new crack lines
    reCutAllShatteredHoles(glassEl);
  }

  glassEl.colorTex.needsUpdate = true;
  glassEl.alphaTex.needsUpdate = true;

  return {
    shattered: shatteredNow,
    fullyDestroyed: glassEl.fullyDestroyed,
    holeRadiusM: zone.holeRadiusM
  };
}

export function applyGlassBulletDamage(world, glassId, hitPoint, hitNormal, damage) {
  if (!world || !world.glassById || !glassId) return null;
  const glassEl = world.glassById.get(glassId);
  if (!glassEl || glassEl.fullyDestroyed) return null;

  ensureGlassDynamicSurface(glassEl);
  glassEl.impactCount += 1;
  glassEl.totalDamage += damage;

  const { u, v } = worldPointToGlassUV(glassEl, hitPoint);
  const res = drawLocalizedGlassImpact(glassEl, u, v, damage, false);

  return {
    glassEl,
    damage,
    shattered: res.shattered,
    fullyDestroyed: res.fullyDestroyed,
    shardCount: Math.min(22, Math.round(3 + damage / 14 + (res.shattered ? 9 : 0) + (res.fullyDestroyed ? 8 : 0)))
  };
}

// Applies localized physical blast-wave overpressure damage from HE Grenades & C4 to nearby glass panes!
export function applyGlassExplosionDamage(world, origin, blastType = 'he', raycastFn = null) {
  if (!world || !world.glassElements || world.glassElements.length === 0) return [];
  const isC4 = blastType === 'c4';
  const blastRadius = isC4 ? 22.0 : 10.5;
  const maxBlastDmg = isC4 ? 320.0 : 132.0;
  const falloffExp = isC4 ? 1.25 : 1.42;

  const affected = [];

  for (const glassEl of world.glassElements) {
    if (glassEl.fullyDestroyed) continue;
    const b = glassEl.bounds;
    const cpx = Math.max(b.minX, Math.min(b.maxX, origin.x));
    const cpy = Math.max(b.minY, Math.min(b.maxY, origin.y));
    const cpz = Math.max(b.minZ, Math.min(b.maxZ, origin.z));

    const dx = cpx - origin.x;
    const dy = cpy - origin.y;
    const dz = cpz - origin.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist >= blastRadius) continue;

    let dmg = maxBlastDmg * Math.pow(1 - dist / blastRadius, falloffExp);

    // Concrete occlusion check: thick solid wall between blast & glass strongly dampens shockwave
    if (raycastFn && dist > 0.8) {
      const dir = { x: dx / dist, y: dy / dist, z: dz / dist };
      const hit = raycastFn(origin, dir, dist - 0.15, world, false);
      if (hit && hit.glassId !== glassEl.id && !hit.glassId) {
        dmg *= 0.25;
      }
    }

    if (dmg < 16) continue;

    ensureGlassDynamicSurface(glassEl);
    glassEl.impactCount += 1;
    glassEl.totalDamage += dmg;

    const pt = { x: cpx, y: cpy, z: cpz };
    const { u, v } = worldPointToGlassUV(glassEl, pt);
    const res = drawLocalizedGlassImpact(glassEl, u, v, dmg, true);

    affected.push({
      point: pt,
      damage: dmg,
      shattered: res.shattered,
      fullyDestroyed: res.fullyDestroyed,
      shardCount: Math.min(24, Math.round(5 + dmg / 15 + (res.shattered ? 8 : 0)))
    });
  }

  return affected;
}

export function resetDust2Glass(world) {
  if (!world || !world.glassElements) return;
  for (const g of world.glassElements) {
    g.totalDamage = 0;
    g.impactCount = 0;
    g.damageZones = [];
    g.holes = [];
    g.destroyedArea = 0;
    g.fullyDestroyed = false;
    if (g.solid && g.origNoCollide !== undefined) {
      g.solid.noCollide = g.origNoCollide;
    }
    if (g.mesh && g.baseMat) {
      g.mesh.material = g.baseMat;
    }
    if (g.dynamicMat) { g.dynamicMat.dispose(); g.dynamicMat = null; }
    if (g.colorTex) { g.colorTex.dispose(); g.colorTex = null; }
    if (g.alphaTex) { g.alphaTex.dispose(); g.alphaTex = null; }
    g.colorCanvas = null;
    g.colorCtx = null;
    g.alphaCanvas = null;
    g.alphaCtx = null;
  }
}
