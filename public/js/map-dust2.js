// Counter-Strike 1.2 / Neo-Noire Rainy Cyber-Metropolis — 100% Canonical de_dust2 Layout
// Upgraded with PBR Cracked Wet Asphalt, Planar Road Reflections, HDR Neon & Headlights,
// Volumetric Rain-Lit Streetlamps, Logical Grounded Obstacles & Real-Damage Glass Fractures

import * as THREE from '/vendor/three.module.js';
import { mergeGeometries } from '/vendor/addons/utils/BufferGeometryUtils.js';
import {
  makeRng,
  createPbrTexture,
  createNormalMapFromHeightCanvas,
  createCrackedAsphaltPbrSet,
  createOvercastDayEnvironment,
  createNightCityEnvironment,
  WetRoadReflector,
  createMergedHorizontalRectsGeometry,
  createVolumetricConeMaterial,
  createRainSystem,
  createStormSkyAndClouds,
  createLightningSystem,
  computeBulletGlassDamage,
  applyGlassBulletDamage,
  applyGlassExplosionDamage,
  resetDust2Glass
} from './map-fx.js';

export {
  createOvercastDayEnvironment,
  createNightCityEnvironment,
  computeBulletGlassDamage,
  applyGlassBulletDamage,
  applyGlassExplosionDamage,
  resetDust2Glass
};

function createWadTexture(w, h, drawFn, repeatX = 1, repeatY = 1) {
  return createPbrTexture(w, h, drawFn, {
    repeatX,
    repeatY,
    srgb: true,
    crisp: false,
    anisotropy: 8
  });
}

function drawSpraySplatter(ctx, cx, cy, radius, color, count, rng, drips = true) {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.pow(rng(), 0.55) * radius;
    const px = Math.round(cx + Math.cos(a) * r);
    const py = Math.round(cy + Math.sin(a) * r);
    const sz = rng() > 0.78 ? 3 : (rng() > 0.35 ? 2 : 1);
    ctx.fillRect(px, py, sz, sz);
  }
  if (drips) {
    const numDrips = 3 + Math.floor(rng() * 5);
    for (let d = 0; d < numDrips; d++) {
      const dx = Math.round(cx + (rng() - 0.5) * radius * 1.3);
      const dy = Math.round(cy + (rng() - 0.2) * radius * 0.6);
      const len = Math.round(10 + rng() * 34);
      ctx.fillRect(dx, dy, 2, len);
      ctx.fillRect(dx - 1, dy + len, 4, 3);
    }
  }
}

export function createDust2Materials() {
  const rng = makeRng(10212);

  // 0. PBR Cracked Wet Asphalt (512x512 Albedo + Normal + Roughness + Puddle/Crack Mask)
  const asphaltPbr = createCrackedAsphaltPbrSet(40412);

  // 1. PBR Neo-Brutalist Rain-Dampened Concrete/Titanium Architectural Wall Panel (Overcast Daylight Calibrated)
  const wallHeightCanvas = document.createElement('canvas');
  wallHeightCanvas.width = 256;
  wallHeightCanvas.height = 256;
  const whCtx = wallHeightCanvas.getContext('2d');
  whCtx.fillStyle = '#888888';
  whCtx.fillRect(0, 0, 256, 256);

  const wallRoughCanvas = document.createElement('canvas');
  wallRoughCanvas.width = 256;
  wallRoughCanvas.height = 256;
  const wrCtx = wallRoughCanvas.getContext('2d');
  wrCtx.fillStyle = '#b4b4b4';
  wrCtx.fillRect(0, 0, 256, 256);

  const wallBase = createPbrTexture(256, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0.0, '#627084');
    grad.addColorStop(0.55, '#536073');
    grad.addColorStop(0.84, '#434f60');
    grad.addColorStop(1.0, '#2e3745'); // Damp lower splash strip near wet road
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Concrete grain & weathered speckles
    for (let i = 0; i < 3200; i++) {
      const x = Math.floor(rng() * w);
      const y = Math.floor(rng() * h);
      const light = rng() > 0.5;
      ctx.fillStyle = light ? 'rgba(215,230,248,0.08)' : 'rgba(18,24,34,0.12)';
      ctx.fillRect(x, y, 2, 2);
      whCtx.fillStyle = light ? 'rgba(175,175,175,0.22)' : 'rgba(90,90,90,0.24)';
      whCtx.fillRect(x, y, 2, 2);
    }

    // Vertical rain-water runoff streaks (glossy low roughness!)
    for (let s = 0; s < 26; s++) {
      const sx = Math.floor(rng() * w);
      const sw = 2 + Math.floor(rng() * 5);
      const sh = 65 + Math.floor(rng() * 185);
      const sy = Math.floor(rng() * (h - sh * 0.4));
      ctx.fillStyle = 'rgba(22, 28, 38, 0.14)';
      ctx.fillRect(sx, sy, sw, sh);
      wrCtx.fillStyle = 'rgba(55, 55, 55, 0.65)';
      wrCtx.fillRect(sx, sy, sw, sh);
    }

    // Modular architectural panel bevel seams
    ctx.strokeStyle = '#252d3a';
    ctx.lineWidth = 3;
    whCtx.strokeStyle = '#242424';
    whCtx.lineWidth = 4;
    for (const targetCtx of [ctx, whCtx]) {
      targetCtx.strokeRect(2, 2, w - 4, h - 4);
      targetCtx.beginPath();
      targetCtx.moveTo(0, 128); targetCtx.lineTo(w, 128);
      targetCtx.moveTo(128, 0); targetCtx.lineTo(128, 128);
      targetCtx.moveTo(64, 128); targetCtx.lineTo(64, h);
      targetCtx.moveTo(192, 128); targetCtx.lineTo(192, h);
      targetCtx.stroke();
    }

    // Subtle recessed tie-rod bolt holes
    for (const bx of [18, 110, 146, 238]) {
      for (const by of [20, 108, 148, 224]) {
        ctx.fillStyle = '#1e2633';
        ctx.fillRect(bx, by, 5, 5);
        whCtx.fillStyle = '#1a1a1a';
        whCtx.fillRect(bx, by, 5, 5);
      }
    }

    // Lower baseboard damp splash strip & sleek cyber micro-conduit
    ctx.fillStyle = '#1e2633';
    ctx.fillRect(0, h - 24, w, 24);
    wrCtx.fillStyle = '#484848';
    wrCtx.fillRect(0, h - 44, w, 44);
    ctx.fillStyle = '#00d8f0';
    ctx.fillRect(0, h - 19, w, 2);
    ctx.fillStyle = '#ff2a85';
    for (let x = 14; x < w; x += 64) {
      ctx.fillRect(x, h - 12, 22, 4);
    }
  });
  const wallNormalMap = createNormalMapFromHeightCanvas(wallHeightCanvas, 2.5, 1, 1);
  const wallRoughnessMap = new THREE.CanvasTexture(wallRoughCanvas);
  wallRoughnessMap.wrapS = THREE.RepeatWrapping;
  wallRoughnessMap.wrapT = THREE.RepeatWrapping;
  wallRoughnessMap.colorSpace = THREE.NoColorSpace;

  // 2. Graphic Architectural Wall Variant (Daylight Concrete Panel + Cyber-Geometric Accent)
  const wallGraphic = createPbrTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#485568';
    ctx.fillRect(0, 0, w, h);

    const palette = ['rgba(0,210,245,0.44)', 'rgba(255,46,138,0.42)', 'rgba(184,255,0,0.32)', 'rgba(255,152,44,0.42)', 'rgba(130,68,255,0.38)'];
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = palette[i % palette.length];
      ctx.beginPath();
      const x0 = Math.floor(rng() * w);
      const y0 = Math.floor(rng() * h);
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + Math.floor((rng() - 0.3) * 110), y0 + Math.floor((rng() - 0.5) * 90));
      ctx.lineTo(x0 + Math.floor((rng() - 0.5) * 90), y0 + Math.floor((rng() - 0.2) * 110));
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(22, 28, 38, 0.58)';
    ctx.lineWidth = 3;
    for (let x = -96; x < w + 96; x += 42) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 56, h);
      ctx.stroke();
    }

    // Rain darkening near ground
    const dampGrad = ctx.createLinearGradient(0, h * 0.65, 0, h);
    dampGrad.addColorStop(0, 'rgba(18, 24, 34, 0)');
    dampGrad.addColorStop(1, 'rgba(16, 22, 32, 0.42)');
    ctx.fillStyle = dampGrad;
    ctx.fillRect(0, h * 0.65, w, h * 0.35);

    // Framing steel ribs
    ctx.fillStyle = '#252f3e';
    ctx.fillRect(0, 0, w, 14);
    ctx.fillRect(0, h - 18, w, 18);
    ctx.fillStyle = '#00e8ff';
    ctx.fillRect(0, 13, w, 2);
    ctx.fillStyle = '#ff2a85';
    ctx.fillRect(0, h - 19, w, 2);
  });

  // 3. Single-Sheet Panoramic Architectural Glass Texture (Clean Tinted Rain-Streaked Glass + Subtle Edge Seal)
  const panoramicGlassTex = createPbrTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, 'rgba(138, 206, 236, 0.92)');
    g.addColorStop(0.48, 'rgba(92, 162, 204, 0.88)');
    g.addColorStop(1, 'rgba(148, 218, 244, 0.94)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Subtle rain streaks sliding down architectural glass
    ctx.fillStyle = 'rgba(235, 250, 255, 0.24)';
    for (let i = 0; i < 34; i++) {
      const rx = Math.floor(rng() * (w - 16)) + 8;
      const ry = Math.floor(rng() * (h - 44)) + 8;
      const rl = 20 + Math.floor(rng() * 54);
      ctx.fillRect(rx, ry, 1.5, rl);
    }

    // Soft diagonal specular reflection band
    ctx.fillStyle = 'rgba(235, 250, 255, 0.22)';
    ctx.beginPath();
    ctx.moveTo(28, 0); ctx.lineTo(62, 0); ctx.lineTo(0, 62); ctx.lineTo(0, 28);
    ctx.closePath();
    ctx.fill();

    // Subtle 4px edge gasket seal (real 3D mullions separate each independent single-sheet pane)
    ctx.fillStyle = 'rgba(28, 38, 52, 0.65)';
    ctx.fillRect(0, 0, w, 4);
    ctx.fillRect(0, h - 4, w, 4);
    ctx.fillRect(0, 0, 4, h);
    ctx.fillRect(w - 4, 0, 4, h);
  });

  // 4. Elevated Wet Tech-Deck / Concrete Platform Slab (Overcast Daylight PBR + Normal + Roughness)
  const deckHeightCanvas = document.createElement('canvas');
  deckHeightCanvas.width = 256;
  deckHeightCanvas.height = 256;
  const dhCtx = deckHeightCanvas.getContext('2d');
  dhCtx.fillStyle = '#848484';
  dhCtx.fillRect(0, 0, 256, 256);

  const deckRoughCanvas = document.createElement('canvas');
  deckRoughCanvas.width = 256;
  deckRoughCanvas.height = 256;
  const drCtx = deckRoughCanvas.getContext('2d');
  drCtx.fillStyle = '#707070'; // Rain-wet concrete deck
  drCtx.fillRect(0, 0, 256, 256);

  const deckTile = createPbrTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#4c5768';
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 2400; i++) {
      const x = Math.floor(rng() * w);
      const y = Math.floor(rng() * h);
      const bright = rng() > 0.5;
      ctx.fillStyle = bright ? 'rgba(175, 200, 230, 0.08)' : 'rgba(8, 12, 18, 0.16)';
      ctx.fillRect(x, y, 2, 2);
      dhCtx.fillStyle = bright ? 'rgba(165,165,165,0.22)' : 'rgba(95,95,95,0.22)';
      dhCtx.fillRect(x, y, 2, 2);
    }

    // Wet puddles on elevated concrete deck
    for (let p = 0; p < 5; p++) {
      const px = rng() * w;
      const py = rng() * h;
      const pr = 26 + rng() * 44;
      const rg = drCtx.createRadialGradient(px, py, 2, px, py, pr);
      rg.addColorStop(0, 'rgba(26, 26, 26, 0.92)');
      rg.addColorStop(1, 'rgba(112, 112, 112, 0)');
      drCtx.fillStyle = rg;
      drCtx.beginPath(); drCtx.arc(px, py, pr, 0, Math.PI * 2); drCtx.fill();

      ctx.fillStyle = 'rgba(10, 14, 22, 0.25)';
      ctx.beginPath(); ctx.arc(px, py, pr * 0.85, 0, Math.PI * 2); ctx.fill();
    }

    // Recessed expansion joints & hairline cracks
    ctx.strokeStyle = '#141922';
    ctx.lineWidth = 4;
    dhCtx.strokeStyle = '#1c1c1c';
    dhCtx.lineWidth = 5;
    for (const targetCtx of [ctx, dhCtx]) {
      targetCtx.strokeRect(2, 2, w - 4, h - 4);
      targetCtx.beginPath();
      targetCtx.moveTo(128, 0); targetCtx.lineTo(128, h);
      targetCtx.moveTo(0, 128); targetCtx.lineTo(w, 128);
      targetCtx.stroke();
    }

    // Hairline concrete surface cracks
    ctx.strokeStyle = 'rgba(9, 12, 18, 0.78)';
    ctx.lineWidth = 1.6;
    dhCtx.strokeStyle = 'rgba(22, 22, 22, 0.85)';
    dhCtx.lineWidth = 2.0;
    for (let c = 0; c < 4; c++) {
      let cx = rng() * w;
      let cy = rng() * h;
      let a = rng() * Math.PI * 2;
      for (const targetCtx of [ctx, dhCtx]) {
        targetCtx.beginPath();
        targetCtx.moveTo(cx, cy);
        let tx = cx;
        let ty = cy;
        let ta = a;
        for (let s = 0; s < 6; s++) {
          ta += (s % 2 === 0 ? 0.35 : -0.4);
          tx += Math.cos(ta) * 14;
          ty += Math.sin(ta) * 14;
          targetCtx.lineTo(tx, ty);
        }
        targetCtx.stroke();
      }
    }

    // Subtle anti-slip tread & worn amber tactical edge stripe
    ctx.fillStyle = 'rgba(165, 196, 232, 0.11)';
    for (let y = 12; y < h; y += 24) {
      for (let x = 12; x < w; x += 24) {
        ctx.fillRect(x, y, 6, 2);
        ctx.fillRect(x + 8, y + 8, 2, 6);
      }
    }
    ctx.fillStyle = 'rgba(228, 168, 32, 0.76)';
    for (let x = 4; x < w; x += 28) {
      ctx.fillRect(x, 6, 14, 4);
    }
  });
  const deckNormalMap = createNormalMapFromHeightCanvas(deckHeightCanvas, 2.4, 1, 1);
  const deckRoughnessMap = new THREE.CanvasTexture(deckRoughCanvas);
  deckRoughnessMap.wrapS = THREE.RepeatWrapping;
  deckRoughnessMap.wrapT = THREE.RepeatWrapping;
  deckRoughnessMap.colorSpace = THREE.NoColorSpace;

  // 5. PBR Corrugated Steel Shipping Container (Logical maritime blue steel with ribs, corner castings & grime!)
  const containerHeightCanvas = document.createElement('canvas');
  containerHeightCanvas.width = 256;
  containerHeightCanvas.height = 256;
  const chCtx = containerHeightCanvas.getContext('2d');
  chCtx.fillStyle = '#808080';
  chCtx.fillRect(0, 0, 256, 256);

  const containerTex = createPbrTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#1b4776';
    ctx.fillRect(0, 0, w, h);

    // Deep vertical corrugated steel ribs (classic ISO cargo container!)
    for (let x = 16; x < w - 16; x += 16) {
      const ribGrad = ctx.createLinearGradient(x, 0, x + 16, 0);
      ribGrad.addColorStop(0.0, '#102d4c');
      ribGrad.addColorStop(0.22, '#245d98');
      ribGrad.addColorStop(0.55, '#2b6aad');
      ribGrad.addColorStop(0.85, '#133559');
      ribGrad.addColorStop(1.0, '#0d233b');
      ctx.fillStyle = ribGrad;
      ctx.fillRect(x, 18, 16, h - 36);

      const hGrad = chCtx.createLinearGradient(x, 0, x + 16, 0);
      hGrad.addColorStop(0.0, '#2a2a2a');
      hGrad.addColorStop(0.35, '#e2e2e2');
      hGrad.addColorStop(0.70, '#d8d8d8');
      hGrad.addColorStop(1.0, '#242424');
      chCtx.fillStyle = hGrad;
      chCtx.fillRect(x, 18, 16, h - 36);
    }

    // Top & Bottom structural steel I-beams + corner castings
    ctx.fillStyle = '#143354';
    ctx.fillRect(0, 0, w, 18);
    ctx.fillRect(0, h - 22, w, 22);
    ctx.fillRect(0, 0, 16, h);
    ctx.fillRect(w - 16, 0, 16, h);
    ctx.strokeStyle = '#0a1929';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, w - 4, h - 4);

    // Subtle rain grime & rust weathering near bottom rail (grounds container visually to wet asphalt!)
    const grimeGrad = ctx.createLinearGradient(0, h - 54, 0, h);
    grimeGrad.addColorStop(0, 'rgba(38, 22, 14, 0)');
    grimeGrad.addColorStop(1, 'rgba(26, 18, 14, 0.62)');
    ctx.fillStyle = grimeGrad;
    ctx.fillRect(0, h - 54, w, 54);

    // Crisp industrial cargo stencil
    ctx.fillStyle = 'rgba(235, 244, 255, 0.82)';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('D2-CARGO // 40FT', 28, 56);
    ctx.fillStyle = '#f0a828';
    ctx.fillRect(28, 66, 74, 5);
  });
  const containerNormalMap = createNormalMapFromHeightCanvas(containerHeightCanvas, 3.6, 1, 1);

  // 6. PBR Wooden Tactical Supply Crate (256x256 + Normal)
  const crateHeightCanvas = document.createElement('canvas');
  crateHeightCanvas.width = 256;
  crateHeightCanvas.height = 256;
  const crhCtx = crateHeightCanvas.getContext('2d');
  crhCtx.fillStyle = '#888888';
  crhCtx.fillRect(0, 0, 256, 256);

  const woodCrate = createPbrTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#996c3a';
    ctx.fillRect(0, 0, w, h);

    for (let y = 0; y < h; y += 2) {
      if (rng() > 0.45) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(235,195,140,0.12)' : 'rgba(55,32,12,0.18)';
        ctx.fillRect(0, y, w, 2);
      }
    }
    ctx.fillStyle = '#472c12';
    crhCtx.fillStyle = '#242424';
    for (let i = 1; i < 5; i++) {
      ctx.fillRect(26, i * 50, w - 52, 4);
      crhCtx.fillRect(26, i * 50, w - 52, 5);
    }

    // Thick bevelled frame & diagonal cross brace
    ctx.strokeStyle = '#754d23';
    ctx.lineWidth = 26;
    ctx.strokeRect(13, 13, w - 26, h - 26);
    crhCtx.strokeStyle = '#d4d4d4';
    crhCtx.lineWidth = 26;
    crhCtx.strokeRect(13, 13, w - 26, h - 26);

    ctx.beginPath();
    ctx.moveTo(22, 22); ctx.lineTo(w - 22, h - 22);
    ctx.stroke();
    crhCtx.beginPath();
    crhCtx.moveTo(22, 22); crhCtx.lineTo(w - 22, h - 22);
    crhCtx.stroke();

    ctx.strokeStyle = '#2b1808';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.strokeRect(26, 26, w - 52, h - 52);

    // Wet bottom darkening
    const wetBase = ctx.createLinearGradient(0, h - 42, 0, h);
    wetBase.addColorStop(0, 'rgba(18, 12, 8, 0)');
    wetBase.addColorStop(1, 'rgba(16, 11, 8, 0.45)');
    ctx.fillStyle = wetBase;
    ctx.fillRect(0, h - 42, w, 42);

    // Corner steel brackets
    for (const [cx, cy] of [[4, 4], [w - 28, 4], [4, h - 28], [w - 28, h - 28]]) {
      ctx.fillStyle = '#262b32';
      ctx.fillRect(cx, cy, 24, 24);
      ctx.fillStyle = '#8b96a4';
      ctx.fillRect(cx + 8, cy + 8, 6, 6);
    }
    ctx.fillStyle = 'rgba(28, 14, 4, 0.80)';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('CS1.2-WAD', 40, h - 38);
  });
  const woodCrateNormal = createNormalMapFromHeightCanvas(crateHeightCanvas, 2.8, 1, 1);

  // 7. PBR Olive Military Supply Crate (Bombsite A/B & Xbox)
  const metalCrateHeight = document.createElement('canvas');
  metalCrateHeight.width = 256;
  metalCrateHeight.height = 256;
  const mchCtx = metalCrateHeight.getContext('2d');
  mchCtx.fillStyle = '#808080';
  mchCtx.fillRect(0, 0, 256, 256);

  const metalCrate = createPbrTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#3f4f38';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2d3a28';
    mchCtx.fillStyle = '#c8c8c8';
    for (let y = 34; y < h - 34; y += 26) {
      ctx.fillRect(30, y, w - 60, 12);
      mchCtx.fillRect(30, y, w - 60, 12);
    }
    ctx.strokeStyle = '#222c1d';
    ctx.lineWidth = 22;
    ctx.strokeRect(11, 11, w - 22, h - 22);
    mchCtx.strokeStyle = '#e0e0e0';
    mchCtx.lineWidth = 22;
    mchCtx.strokeRect(11, 11, w - 22, h - 22);

    ctx.strokeStyle = '#141a11';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = '#dfa82c';
    ctx.fillRect(36, 36, 72, 18);
    ctx.fillStyle = '#171c14';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('C4-HZ', 44, 51);
  });
  const metalCrateNormal = createNormalMapFromHeightCanvas(metalCrateHeight, 2.8, 1, 1);

  // 8. PBR Futuristic Titanium Blast Door Panel
  const dustDoor = createPbrTexture(256, 256, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#445063');
    grad.addColorStop(0.5, '#333d4e');
    grad.addColorStop(1, '#252d3b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(195,220,255,0.06)' : 'rgba(8,12,20,0.14)';
      ctx.fillRect(Math.floor(rng() * w), Math.floor(rng() * h), 3, 2);
    }

    ctx.fillStyle = '#2a3342';
    ctx.fillRect(20, 20, w - 40, 92);
    ctx.fillRect(20, 144, w - 40, 92);
    ctx.strokeStyle = '#121822';
    ctx.lineWidth = 5;
    ctx.strokeRect(20, 20, w - 40, 92);
    ctx.strokeRect(20, 144, w - 40, 92);

    ctx.strokeStyle = 'rgba(175, 215, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, w - 48, 84);
    ctx.strokeRect(24, 148, w - 48, 84);

    ctx.fillStyle = '#171d28';
    ctx.fillRect(8, 120, w - 16, 16);
    ctx.fillStyle = 'rgba(0, 240, 255, 0.55)';
    ctx.fillRect(16, 126, w - 32, 4);

    ctx.fillStyle = '#92a2b6';
    for (const bx of [32, w - 38]) {
      for (const by of [32, 96, 156, 220]) {
        ctx.fillRect(bx, by, 6, 6);
      }
    }
    ctx.strokeStyle = '#0e131b';
    ctx.lineWidth = 5;
    ctx.strokeRect(2, 2, w - 4, h - 4);
  });

  // 8b. Matte Dark Titanium Portal Frame
  const doorFrameTex = createPbrTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#222a36';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#121720';
    for (let y = 16; y < h; y += 32) ctx.fillRect(0, y, w, 3);
    ctx.strokeStyle = 'rgba(165, 205, 245, 0.18)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#748499';
    for (let y = 8; y < h; y += 32) {
      ctx.fillRect(8, y, 5, 3);
      ctx.fillRect(w - 13, y, 5, 3);
    }
  });

  // 8c. Translucent Cyber Holographic Curtain
  const holoCurtainTex = createPbrTexture(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(0, 240, 255, 0.62)');
    g.addColorStop(0.22, 'rgba(0, 240, 255, 0.16)');
    g.addColorStop(0.5, 'rgba(0, 240, 255, 0.06)');
    g.addColorStop(0.78, 'rgba(0, 240, 255, 0.16)');
    g.addColorStop(1, 'rgba(0, 240, 255, 0.62)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(150, 252, 255, 0.34)';
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
    ctx.strokeStyle = 'rgba(0, 245, 255, 0.38)';
    ctx.lineWidth = 1.5;
    for (let y = -h; y < h * 2; y += 20) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w * 0.5, y + 14);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  });

  // 9. Dark Tunnel Ribbed Concrete PBR
  const tunnelHeight = document.createElement('canvas');
  tunnelHeight.width = 256;
  tunnelHeight.height = 256;
  const thCtx = tunnelHeight.getContext('2d');
  thCtx.fillStyle = '#808080';
  thCtx.fillRect(0, 0, 256, 256);

  const tunnelStone = createPbrTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#3f4b5e';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#293342';
    thCtx.fillStyle = '#262626';
    for (let y = 0; y < h; y += 32) {
      ctx.fillRect(0, y, w, 6);
      thCtx.fillRect(0, y, w, 6);
    }
    ctx.fillStyle = '#00d9ff';
    ctx.fillRect(0, 124, w, 4);
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(Math.floor(rng() * w), Math.floor(rng() * h), 2, 2);
    }
  });
  const tunnelNormal = createNormalMapFromHeightCanvas(tunnelHeight, 2.8, 1, 1);

  // HDR Emissive Materials (color > 1.0 + toneMapped:false so UnrealBloomPass generates soft cinematic halos!)
  const makeHdrNeon = (hex, intensity = 2.4) => {
    const col = new THREE.Color(hex).multiplyScalar(intensity);
    return new THREE.MeshBasicMaterial({ color: col, toneMapped: false });
  };

  return {
    asphaltPbr,
    wall: new THREE.MeshStandardMaterial({
      map: wallBase,
      normalMap: wallNormalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: wallRoughnessMap,
      roughness: 0.82,
      metalness: 0.14,
      vertexColors: true
    }),
    wallGraphic: new THREE.MeshStandardMaterial({
      map: wallGraphic,
      normalMap: wallNormalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: wallRoughnessMap,
      roughness: 0.72,
      metalness: 0.18,
      vertexColors: true
    }),
    trim: new THREE.MeshStandardMaterial({
      color: 0x1a2230,
      roughness: 0.42,
      metalness: 0.65
    }),
    neonCyan: makeHdrNeon(0x00f0ff, 2.3),
    neonMagenta: makeHdrNeon(0xff208c, 2.4),
    neonLime: makeHdrNeon(0xb8ff00, 2.0),
    neonAmber: makeHdrNeon(0xffaa38, 2.5),
    headlightMat: makeHdrNeon(0xfff1d6, 3.6),
    taillightMat: makeHdrNeon(0xff2238, 3.1),
    // Pre-bound uniform alphaMap (~44% base translucency) so intact & shattered glass share the exact same compiled shader program (0ms hit stutter!)
    glass: (() => {
      const aCanvas = document.createElement('canvas');
      aCanvas.width = 4;
      aCanvas.height = 4;
      const aCtx = aCanvas.getContext('2d');
      aCtx.fillStyle = 'rgb(112, 112, 112)';
      aCtx.fillRect(0, 0, 4, 4);
      const aTex = new THREE.CanvasTexture(aCanvas);
      aTex.minFilter = THREE.NearestFilter;
      aTex.magFilter = THREE.NearestFilter;
      return new THREE.MeshStandardMaterial({
        map: panoramicGlassTex,
        alphaMap: aTex,
        color: new THREE.Color(0xdcf7ff),
        transparent: true,
        opacity: 0.98,
        alphaTest: 0.03,
        roughness: 0.06,
        metalness: 0.24,
        envMapIntensity: 1.45,
        side: THREE.DoubleSide,
        depthWrite: false
      });
    })(),
    glassFront: (() => {
      const aCanvas = document.createElement('canvas');
      aCanvas.width = 4;
      aCanvas.height = 4;
      const aCtx = aCanvas.getContext('2d');
      aCtx.fillStyle = 'rgb(112, 112, 112)';
      aCtx.fillRect(0, 0, 4, 4);
      const aTex = new THREE.CanvasTexture(aCanvas);
      aTex.minFilter = THREE.NearestFilter;
      aTex.magFilter = THREE.NearestFilter;
      return new THREE.MeshStandardMaterial({
        map: panoramicGlassTex,
        alphaMap: aTex,
        color: new THREE.Color(0xdcf7ff),
        transparent: true,
        opacity: 0.98,
        alphaTest: 0.03,
        roughness: 0.06,
        metalness: 0.24,
        envMapIntensity: 1.45,
        side: THREE.FrontSide,
        depthWrite: false
      });
    })(),
    floor: new THREE.MeshStandardMaterial({
      map: asphaltPbr.colorMap,
      normalMap: asphaltPbr.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: asphaltPbr.roughnessMap,
      roughness: 0.95,
      metalness: 0.12,
      vertexColors: true
    }),
    tile: new THREE.MeshStandardMaterial({
      map: deckTile,
      normalMap: deckNormalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: deckRoughnessMap,
      roughness: 0.85,
      metalness: 0.22,
      vertexColors: true
    }),
    container: new THREE.MeshStandardMaterial({
      map: containerTex,
      normalMap: containerNormalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.44,
      metalness: 0.58,
      vertexColors: true
    }),
    crate: new THREE.MeshStandardMaterial({
      map: woodCrate,
      normalMap: woodCrateNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.72,
      metalness: 0.08,
      vertexColors: true
    }),
    metalCrate: new THREE.MeshStandardMaterial({
      map: metalCrate,
      normalMap: metalCrateNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.48,
      metalness: 0.48,
      vertexColors: true
    }),
    door: new THREE.MeshStandardMaterial({
      map: dustDoor,
      roughness: 0.38,
      metalness: 0.62
    }),
    doorFrame: new THREE.MeshStandardMaterial({
      map: doorFrameTex,
      roughness: 0.42,
      metalness: 0.68
    }),
    doorDarkTrim: new THREE.MeshStandardMaterial({
      color: 0x161d28,
      roughness: 0.40,
      metalness: 0.70
    }),
    holoCurtainTex,
    tunnel: new THREE.MeshStandardMaterial({
      map: tunnelStone,
      normalMap: tunnelNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.76,
      metalness: 0.16,
      vertexColors: true
    }),
    blueCar: new THREE.MeshStandardMaterial({
      color: 0x1a5496,
      roughness: 0.22,
      metalness: 0.72
    }),
    carTire: new THREE.MeshStandardMaterial({
      color: 0x11141a,
      roughness: 0.86,
      metalness: 0.08
    }),
    bombsiteDecal: new THREE.MeshBasicMaterial({
      color: 0xff2a55,
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2
    })
  };
}

// =========================================================================
// PROCEDURAL INSANE WALL GRAFFITI & CYBER STREET-ART WAD MURALS (CS 1.2 PIXEL ART)
// =========================================================================
function createGraffitiMaterials() {
  const rng = makeRng(90912);
  const mkMural = (w, h, fn) => {
    const tex = createWadTexture(w, h, fn, 1, 1, true);
    return new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3
    });
  };

  // 1. Iconic GOOSE 1.2 Wildstyle Punk Mural
  const goose = mkMural(256, 160, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    drawSpraySplatter(ctx, 128, 82, 95, 'rgba(255, 20, 138, 0.72)', 520, rng, true);
    drawSpraySplatter(ctx, 90, 74, 70, 'rgba(0, 240, 255, 0.75)', 380, rng, true);
    drawSpraySplatter(ctx, 175, 86, 65, 'rgba(184, 255, 0, 0.72)', 340, rng, true);

    // Wildstyle jagged backing plate
    ctx.fillStyle = '#111520';
    ctx.beginPath();
    ctx.moveTo(14, 95); ctx.lineTo(38, 22); ctx.lineTo(126, 36);
    ctx.lineTo(222, 16); ctx.lineTo(244, 96); ctx.lineTo(205, 142);
    ctx.lineTo(44, 138); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Pixelated Punk Cyber-Goose silhouette on left
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(36, 66, 34, 24); // body
    ctx.fillRect(58, 38, 13, 34); // neck
    ctx.fillRect(54, 30, 24, 14); // head
    ctx.fillStyle = '#ff8800';
    ctx.fillRect(78, 34, 18, 8);  // beak
    ctx.fillStyle = '#ff1e8a';
    ctx.fillRect(58, 18, 14, 12); // mohawk!
    ctx.fillStyle = '#00f0ff';
    ctx.fillRect(64, 33, 10, 5);  // cyber visor

    // Bold Wildstyle "GOOSE" text
    ctx.font = '900 44px monospace';
    ctx.fillStyle = '#b8ff00';
    ctx.fillText('GOOSE', 98, 84);
    ctx.strokeStyle = '#ff1e8a';
    ctx.lineWidth = 2;
    ctx.strokeText('GOOSE', 96, 82);

    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = '#00f0ff';
    ctx.fillText('CS 1.2 // SECTOR A', 48, 120);
  });

  // 2. Bombsite A Explosive Wildstyle Mural
  const siteA = mkMural(256, 160, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    drawSpraySplatter(ctx, 128, 80, 96, 'rgba(255, 72, 0, 0.78)', 540, rng, true);
    drawSpraySplatter(ctx, 138, 76, 75, 'rgba(255, 230, 0, 0.72)', 380, rng, true);

    ctx.strokeStyle = '#11141c';
    ctx.lineWidth = 10;
    ctx.strokeRect(24, 20, w - 48, h - 40);
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 20, w - 48, h - 40);

    ctx.fillStyle = '#10141d';
    ctx.fillRect(30, 26, w - 60, h - 52);

    ctx.font = '900 66px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff2a55';
    ctx.fillText('[ A ]', 128, 96);
    ctx.strokeStyle = '#ffe600';
    ctx.lineWidth = 3;
    ctx.strokeText('[ A ]', 126, 94);

    ctx.font = 'bold 16px monospace';
    ctx.fillStyle = '#00f0ff';
    ctx.fillText('BOMB TARGET // PLANT', 128, 124);
  });

  // 3. Bombsite B Acid Vortex Mural
  const siteB = mkMural(256, 160, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    drawSpraySplatter(ctx, 128, 80, 98, 'rgba(155, 30, 255, 0.78)', 550, rng, true);
    drawSpraySplatter(ctx, 118, 84, 76, 'rgba(0, 245, 212, 0.75)', 400, rng, true);

    // Concentric cyber target rings
    for (const [r, col] of [[66, '#121622'], [58, '#ff1e8a'], [46, '#121622'], [38, '#b8ff00']]) {
      ctx.beginPath();
      ctx.arc(128, 78, r, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
    }

    ctx.font = '900 68px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#111520';
    ctx.fillText('B', 131, 103);
    ctx.fillStyle = '#00f0ff';
    ctx.fillText('B', 128, 100);

    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('RUSH B // NO STOP', 128, 148);
  });

  // 4. Cyber-Skull 1337 Krew Mural (Mid / Suicide / Tunnels)
  const cyberSkull = mkMural(256, 160, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    // Sunburst fractal rays
    const cx = 128;
    const cy = 78;
    const cols = ['#ff1e8a', '#00f0ff', '#ffe600', '#8b2cff'];
    for (let i = 0; i < 16; i++) {
      const a1 = (i / 16) * Math.PI * 2;
      const a2 = ((i + 0.55) / 16) * Math.PI * 2;
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a1) * 118, cy + Math.sin(a1) * 74);
      ctx.lineTo(cx + Math.cos(a2) * 118, cy + Math.sin(a2) * 74);
      ctx.closePath();
      ctx.fill();
    }
    drawSpraySplatter(ctx, cx, cy, 88, 'rgba(15, 19, 28, 0.55)', 360, rng, true);

    // Pixelated GoldSrc Cyber-Skull in center
    ctx.fillStyle = '#10141f';
    ctx.fillRect(88, 26, 80, 74);
    ctx.fillRect(100, 100, 56, 24);
    ctx.fillStyle = '#f0f6ff';
    ctx.fillRect(94, 32, 68, 62);
    ctx.fillRect(106, 94, 44, 22);
    // Glowing green CS 1.2 Leet shades!
    ctx.fillStyle = '#111622';
    ctx.fillRect(98, 52, 26, 16);
    ctx.fillRect(132, 52, 26, 16);
    ctx.fillStyle = '#39ff14';
    ctx.fillRect(102, 56, 18, 8);
    ctx.fillRect(136, 56, 18, 8);
    // Teeth bars
    ctx.fillStyle = '#111622';
    for (let tx = 112; tx <= 142; tx += 8) {
      ctx.fillRect(tx, 98, 4, 16);
    }

    ctx.font = '900 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe600';
    ctx.fillText('DE_DUST2 // 1337', 128, 146);
  });

  // 5. Wildstyle Acid Chrome Street-Art Piece ("HYPER STRIKE 1.2")
  const wildstyle = mkMural(320, 140, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    drawSpraySplatter(ctx, 85, 70, 70, 'rgba(0, 240, 255, 0.8)', 420, rng, true);
    drawSpraySplatter(ctx, 165, 68, 76, 'rgba(255, 30, 138, 0.82)', 450, rng, true);
    drawSpraySplatter(ctx, 245, 72, 68, 'rgba(184, 255, 0, 0.8)', 400, rng, true);

    // Jagged lightning bolts
    ctx.fillStyle = '#121622';
    ctx.beginPath();
    ctx.moveTo(12, 72); ctx.lineTo(58, 16); ctx.lineTo(148, 30);
    ctx.lineTo(205, 12); ctx.lineTo(308, 34); ctx.lineTo(286, 114);
    ctx.lineTo(176, 126); ctx.lineTo(42, 118); ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#b8ff00';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.font = '900 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#00f0ff';
    ctx.fillText('STRIKE 1.2', 162, 74);
    ctx.fillStyle = '#ff1e8a';
    ctx.fillText('STRIKE 1.2', 158, 70);

    ctx.font = 'bold 17px monospace';
    ctx.fillStyle = '#ffe600';
    ctx.fillText('>>> GLASS SKYLINE EDITION <<<', 160, 104);
  });

  // 6. Psychedelic Glitch Geometry & Tactical Arrows Mural
  const cyberArrows = mkMural(256, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    // Neon glitch blocks
    const cols = ['#00f0ff', '#ff1e8a', '#b8ff00', '#ff7700', '#9d4edd'];
    for (let i = 0; i < 28; i++) {
      ctx.fillStyle = cols[i % cols.length];
      ctx.fillRect(
        Math.floor(rng() * (w - 50)),
        Math.floor(rng() * (h - 18)),
        Math.floor(16 + rng() * 64),
        Math.floor(6 + rng() * 20)
      );
    }
    ctx.fillStyle = 'rgba(12, 16, 24, 0.84)';
    ctx.fillRect(18, 28, w - 36, 72);
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 28, w - 36, 72);

    // Bold chevrons
    ctx.font = '900 36px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#b8ff00';
    ctx.fillText('>> A / MID >>', 128, 76);
  });

  return { goose, siteA, siteB, cyberSkull, wildstyle, cyberArrows };
}

// =========================================================================
// BUILD 100% CANONICAL CS 1.2 DE_DUST2 + FUTURISTIC PANORAMIC GLASS WORLD
// =========================================================================
export function buildDust2Map(scene, renderer = null) {
  const mats = createDust2Materials();
  const graf = createGraffitiMaterials();
  const mapGroup = new THREE.Group();
  scene.add(mapGroup);

  if (renderer) {
    scene.environment = createNightCityEnvironment(renderer);
    scene.environmentIntensity = 0.85;
  }

  const world = {
    defaultFloorY: -4.5,
    mapGroup,
    solids: [],
    ramps: [],
    doors: [],
    glassElements: [],
    glassById: new Map(),
    reflectors: [],
    volumetricMaterials: [],
    rainSystem: null,
    placementWarnings: [],
    bombsites: {
      A: { name: 'A', minX: 22, maxX: 40, minZ: -44, maxZ: -28, y: 2.6, center: { x: 30.5, y: 2.6, z: -35.5 } },
      B: { name: 'B', minX: -43, maxX: -25, minZ: -43, maxZ: -27, y: 0.0, center: { x: -34.0, y: 0.0, z: -35.0 } }
    },
    spawns: {
      // Canonical Elevated T-Spawn Balcony (y = +2.2m) facing North down Suicide!
      T: [
        { x: -1.5, y: 2.2, z: 42.5, yaw: 0 },
        { x: -6.5, y: 2.2, z: 43.0, yaw: 0 },
        { x: 3.5,  y: 2.2, z: 43.0, yaw: 0 },
        { x: -12.0, y: 2.2, z: 42.5, yaw: 0 },
        { x: 8.5,  y: 2.2, z: 42.5, yaw: 0 },
        { x: -17.5, y: 2.2, z: 44.0, yaw: 0 },
        { x: 12.0, y: 2.2, z: 44.0, yaw: 0 },
        { x: -4.0, y: 2.2, z: 46.2, yaw: 0 },
        { x: -22.0, y: 2.2, z: 43.0, yaw: 0 }
      ],
      // Canonical Sunken CT-Spawn Underpass (y = -1.6m) directly beneath Short A Skybridge!
      CT: [
        { x: 11.0, y: -1.6, z: -21.5, yaw: Math.PI * 0.5 },
        { x: 14.0, y: -1.6, z: -19.0, yaw: Math.PI * 0.5 },
        { x: 17.5, y: -1.6, z: -23.5, yaw: -Math.PI * 0.5 },
        { x: 18.8, y: -1.6, z: -19.5, yaw: -Math.PI * 0.5 },
        { x: 12.0, y: -1.6, z: -24.2, yaw: Math.PI * 0.5 },
        { x: 15.2, y: -1.6, z: -21.5, yaw: Math.PI * 0.5 },
        { x: 10.2, y: -1.6, z: -18.5, yaw: Math.PI * 0.5 },
        { x: 18.5, y: -1.6, z: -24.5, yaw: -Math.PI * 0.5 },
        { x: 15.0, y: -1.6, z: -24.8, yaw: 0 }
      ]
    },
    radarWalls: []
  };

  // Assigns uniform world-space UVs onto BoxGeometry faces so asphalt cracks, puddles, concrete walls & glass mullions NEVER stretch!
  function applyWorldSpaceBoxUVs(geo, cx, cy, cz, tileU, tileV = tileU) {
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const wx = cx + pos.getX(i);
      const wy = cy + pos.getY(i);
      const wz = cz + pos.getZ(i);
      const nx = Math.abs(norm.getX(i));
      const ny = Math.abs(norm.getY(i));
      if (ny > 0.5) {
        uv.setXY(i, wx / tileU, wz / tileV);
      } else if (nx > 0.5) {
        uv.setXY(i, wz / tileU, wy / tileV);
      } else {
        uv.setXY(i, wx / tileU, wy / tileV);
      }
    }
    uv.needsUpdate = true;
  }

  let nextGlassId = 1;

  // Conservative Tactical PVS Sector Classifier for de_dust2 (cuts 35-55% of invisible off-sector glass, lamp & door draws!)
  const pvsZones = ['t_spawn', 'long_a', 'site_a', 'ct_spawn', 'short_a', 'mid', 'tunnels_b', 'site_b'];
  world.pvsGroups = {};
  for (const z of pvsZones) world.pvsGroups[z] = [];
  world.activePvsZone = 'aerial';

  function classifyPvsZone(x, y, z) {
    if (z > 24) return 't_spawn';
    if (x < -12) return z < -14 ? 'site_b' : 'tunnels_b';
    if (x > 19 && z >= -16) return 'long_a';
    if (x > 12 && z < -16 && y >= 1.1) return 'site_a';
    if (x >= 2 && z < -14 && y < 1.1) return 'ct_spawn';
    if (x >= 4 && x <= 23 && z >= -28 && z <= 12 && y >= 0.9) return 'short_a';
    return 'mid';
  }

  function registerPvsObject(obj, x, y, z) {
    if (!obj) return;
    const zone = classifyPvsZone(x, y, z);
    world.pvsGroups[zone].push(obj);
  }

  // Static Geometry Batcher + Baked Contact Ambient Occlusion & Subtle Indirect GI Radiosity (0.0ms per-frame GPU cost!)
  const staticBatches = new Map();
  function pushStaticGeo(geo, mat, castShadow = false, receiveShadow = true) {
    const isIndexed = Boolean(geo.index);
    const key = `${mat.uuid}|${castShadow ? 1 : 0}|${receiveShadow ? 1 : 0}|${isIndexed ? 1 : 0}`;
    let bucket = staticBatches.get(key);
    if (!bucket) {
      bucket = { mat, castShadow, receiveShadow, geos: [] };
      staticBatches.set(key, bucket);
    }
    bucket.geos.push(geo);
  }

  function bakeVertexAoAndGi(geo) {
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    if (!pos || !norm) return;

    // Collect opaque solid occluders (walls, crates, containers, floors, bridges)
    const occluders = [];
    for (const s of world.solids) {
      if (s.glassId || s.tag === 'door') continue;
      occluders.push(s);
    }

    const count = pos.count;
    const colors = new Float32Array(count * 3);

    const pointInsideAnyOccluder = (px, py, pz) => {
      for (let j = 0; j < occluders.length; j++) {
        const s = occluders[j];
        if (px > s.minX + 0.02 && px < s.maxX - 0.02 &&
            py > s.minY + 0.02 && py < s.maxY - 0.02 &&
            pz > s.minZ + 0.02 && pz < s.maxZ - 0.02) {
          return true;
        }
      }
      return false;
    };

    const hasOverheadCover = (px, py, pz) => {
      for (let j = 0; j < occluders.length; j++) {
        const s = occluders[j];
        if (s.minY > py + 0.8 && s.minY < py + 6.5 &&
            px >= s.minX - 0.5 && px <= s.maxX + 0.5 &&
            pz >= s.minZ - 0.5 && pz <= s.maxZ + 0.5) {
          return true;
        }
      }
      return false;
    };

    for (let i = 0; i < count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const nx = norm.getX(i);
      const ny = norm.getY(i);
      const nz = norm.getZ(i);

      // Offset slightly along outward normal so we don't self-intersect our own solid
      const ox = vx + nx * 0.14;
      const oy = vy + ny * 0.14;
      const oz = vz + nz * 0.14;

      let occ = 0;
      // 4 cardinal horizontal proximity probes (detects crisp wall-to-floor, crate-to-floor & corner crevices!)
      if (pointInsideAnyOccluder(ox + 0.72, oy + 0.18, oz)) occ += 0.14;
      if (pointInsideAnyOccluder(ox - 0.72, oy + 0.18, oz)) occ += 0.14;
      if (pointInsideAnyOccluder(ox, oy + 0.18, oz + 0.72)) occ += 0.14;
      if (pointInsideAnyOccluder(ox, oy + 0.18, oz - 0.72)) occ += 0.14;

      // Ground contact crease for vertical walls/crates/containers near floor level
      if (Math.abs(ny) < 0.5) {
        if (pointInsideAnyOccluder(ox, oy - 0.45, oz)) occ += 0.16;
      }

      // Enclosed interior / tunnel / underpass AO (CT Spawn under Short A bridge, Lower/Upper B Tunnels!)
      const covered = hasOverheadCover(ox, oy, oz);
      if (covered) occ += 0.18;

      const ao = Math.max(0.56, Math.min(1.0, 1.0 - occ));
      // Subtle indirect GI tint: open overcast sky adds cool-clean daylight lift upward; enclosed corners keep cool slate depth
      const skyLift = ny > 0.5 ? 1.03 : (ny < -0.5 ? 0.88 : 0.96 + Math.min(0.06, Math.max(0, vy) * 0.012));
      const r = Math.min(1.04, ao * skyLift * (covered ? 0.94 : 1.00));
      const g = Math.min(1.04, ao * skyLift * (covered ? 0.98 : 1.00));
      const b = Math.min(1.06, ao * skyLift * (covered ? 1.05 : 1.01));

      colors[i * 3] = r;
      colors[i * 3 + 1] = g;
      colors[i * 3 + 2] = b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }

  function flushStaticBatches() {
    for (const bucket of staticBatches.values()) {
      if (bucket.geos.length === 0) continue;
      const merged = bucket.geos.length === 1 ? bucket.geos[0] : mergeGeometries(bucket.geos, false);
      if (bucket.geos.length > 1) {
        for (const g of bucket.geos) g.dispose();
      }
      if (!merged) continue;
      if (bucket.mat.vertexColors) {
        bakeVertexAoAndGi(merged);
      }
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, bucket.mat);
      mesh.castShadow = bucket.castShadow;
      mesh.receiveShadow = bucket.receiveShadow;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      mapGroup.add(mesh);
    }
    staticBatches.clear();
  }

  function addBox(minX, maxX, minY, maxY, minZ, maxZ, mat, tag = 'wall', opts = {}) {
    const w = maxX - minX;
    const h = maxY - minY;
    const d = maxZ - minZ;
    if (w <= 0 || h <= 0 || d <= 0) return null;

    const cx = (minX + maxX) * 0.5;
    const cy = (minY + maxY) * 0.5;
    const cz = (minZ + maxZ) * 0.5;

    // Any glass box automatically becomes clean single-sheet PlaneGeometry pane(s) (ZERO double-layered boxes!)
    if (mat === mats.glass) {
      if (tag === 'ceiling' || (h <= w && h <= d && h <= 1.2)) {
        addGlassSkylightGrid(minX, maxX, cy, minZ, maxZ, tag, opts);
      } else {
        const alongX = w >= d;
        addGlassWallSpan(
          alongX ? 'z' : 'x',
          alongX ? cz : cx,
          alongX ? minX : minZ,
          alongX ? maxX : maxZ,
          minY,
          maxY,
          tag,
          {
            ...opts,
            halfThick: Math.max(0.09, Math.min(0.45, (alongX ? d : w) * 0.5)),
            maxPaneSpan: tag === 'glass_rail' ? 5.6 : 6.8,
            addMullions: tag === 'glass_rail' || Math.max(w, d) > 7.5
          }
        );
      }
      if (opts.onRadar !== false && tag === 'glass_wall' && h >= 1.8 && minY <= 2.6) {
        world.radarWalls.push({ minX, maxX, minZ, maxZ });
      }
      return null;
    }

    // Light architectural subdivision on large AO-baked surfaces for smooth contact shadows around crates, walls & tunnels!
    let sx = 1;
    let sy = 1;
    let sz = 1;
    if (mat.vertexColors) {
      sx = Math.min(8, Math.max(1, Math.round(w / 4.2)));
      sy = Math.min(4, Math.max(1, Math.round(h / 2.8)));
      sz = Math.min(8, Math.max(1, Math.round(d / 4.2)));
    }
    const geo = new THREE.BoxGeometry(w, h, d, sx, sy, sz);

    let useMat = mat;
    if (mat === mats.floor) {
      // Exact 6.0m world-space tiling matches WetRoadReflector puddle & crack mask 1:1 with zero seams!
      applyWorldSpaceBoxUVs(geo, cx, cy, cz, 6.0, 6.0);
    } else if (mat === mats.tile) {
      applyWorldSpaceBoxUVs(geo, cx, cy, cz, 4.5, 4.5);
    } else if (mat === mats.wall) {
      applyWorldSpaceBoxUVs(geo, cx, cy, cz, 4.0, 4.0);
    } else if (mat === mats.wallGraphic) {
      applyWorldSpaceBoxUVs(geo, cx, cy, cz, 7.5, 4.2);
    } else if (mat === mats.tunnel) {
      applyWorldSpaceBoxUVs(geo, cx, cy, cz, 4.5, 4.0);
    }

    // Bake world translation into static box geometry and batch by material (thin decorative trims skip shadow-map cast!)
    geo.translate(cx, cy, cz);
    const isNeonOrTrim = tag === 'trim' || mat === mats.neonCyan || mat === mats.neonMagenta || mat === mats.neonLime || mat === mats.neonAmber;
    const castShadow = !opts.noShadow && !isNeonOrTrim;
    const receiveShadow = !isNeonOrTrim || mat === mats.trim;
    pushStaticGeo(geo, useMat, castShadow, receiveShadow);

    if (!opts.visualOnly) {
      world.solids.push({
        minX, maxX, minY, maxY, minZ, maxZ, tag,
        glassId: null,
        noCollide: Boolean(opts.noCollide),
        noRaycast: Boolean(opts.noRaycast)
      });
    }

    if (opts.onRadar !== false && tag === 'wall' && h >= 1.8 && minY <= 2.6) {
      world.radarWalls.push({ minX, maxX, minZ, maxZ });
    }
    return null;
  }

  // Creates ONE single-sheet PlaneGeometry glass pane (zero double-layering, independent localized cracks & shatter holes!)
  function addGlassSheet(axis, planeCoord, uMin, uMax, vMin, vMax, tag, opts = {}) {
    const spanU = uMax - uMin;
    const spanV = vMax - vMin;
    if (spanU <= 0.05 || spanV <= 0.05) return null;

    const facing = opts.facing || 0; // 0 = DoubleSide single sheet, +1 = FrontSide +axis, -1 = FrontSide -axis
    const baseMat = facing !== 0 ? mats.glassFront : mats.glass;
    const geo = new THREE.PlaneGeometry(spanU, spanV);
    const mesh = new THREE.Mesh(geo, baseMat);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.renderOrder = 1;

    const cu = (uMin + uMax) * 0.5;
    const cv = (vMin + vMax) * 0.5;
    const halfT = opts.halfThick || 0.09;
    let bounds;

    if (axis === 'z') {
      mesh.position.set(cu, cv, planeCoord);
      if (facing === -1) mesh.rotation.y = Math.PI;
      bounds = { minX: uMin, maxX: uMax, minY: vMin, maxY: vMax, minZ: planeCoord - halfT, maxZ: planeCoord + halfT };
    } else if (axis === 'x') {
      mesh.position.set(planeCoord, cv, cu);
      mesh.rotation.y = facing === -1 ? -Math.PI * 0.5 : Math.PI * 0.5;
      bounds = { minX: planeCoord - halfT, maxX: planeCoord + halfT, minY: vMin, maxY: vMax, minZ: uMin, maxZ: uMax };
    } else {
      // Horizontal skylight ('y' axis)
      mesh.position.set(cu, planeCoord, cv);
      mesh.rotation.x = -Math.PI * 0.5;
      bounds = { minX: uMin, maxX: uMax, minY: planeCoord - halfT, maxY: planeCoord + halfT, minZ: vMin, maxZ: vMax };
    }

    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    if (tag === 'ceiling') mesh.userData.hideInReflection = true;
    mapGroup.add(mesh);
    registerPvsObject(mesh, mesh.position.x, mesh.position.y, mesh.position.z);

    if (opts.visualOnly) return mesh;

    const glassId = `glass_${nextGlassId++}`;
    const area = Math.max(0.5, spanU * spanV);
    const maxHp = tag === 'car_glass' ? 95 : (tag === 'glass_rail' || tag === 'glass_obstacle' ? 120 : Math.min(240, Math.round(95 + area * 3.8)));

    const solid = {
      ...bounds,
      tag,
      glassId,
      noCollide: Boolean(opts.noCollide),
      noRaycast: Boolean(opts.noRaycast)
    };
    world.solids.push(solid);

    const glassEl = {
      id: glassId,
      tag,
      mesh,
      solid,
      baseMat,
      baseOpacity: baseMat.opacity,
      axis,
      planeCoord,
      uMin,
      uMax,
      vMin,
      vMax,
      spanU,
      spanV,
      facing,
      bounds,
      maxHp,
      totalDamage: 0,
      impactCount: 0,
      damageZones: [],
      holes: [],
      destroyedArea: 0,
      fullyDestroyed: false,
      colorCanvas: null,
      colorCtx: null,
      colorTex: null,
      alphaCanvas: null,
      alphaCtx: null,
      alphaTex: null,
      dynamicMat: null
    };
    world.glassElements.push(glassEl);
    world.glassById.set(glassId, glassEl);
    return mesh;
  }

  // Splits any vertical glass span into independent single-sheet panes separated by mullions
  function addGlassWallSpan(axis, planeCoord, uStart, uEnd, yMin, yMax, tag, opts = {}) {
    const span = uEnd - uStart;
    if (span <= 0.05 || yMax <= yMin) return;
    const maxPaneSpan = opts.maxPaneSpan || 6.8;
    const bays = Math.max(1, Math.round(span / maxPaneSpan));
    const bayW = span / bays;
    const trimInset = opts.trimInset || 0.0;

    for (let i = 0; i < bays; i++) {
      const b0 = uStart + i * bayW + (i > 0 ? trimInset : 0);
      const b1 = uStart + (i + 1) * bayW - (i < bays - 1 ? trimInset : 0);
      addGlassSheet(axis, planeCoord, b0, b1, yMin, yMax, tag, opts);
      if (opts.addMullions && i > 0) {
        const mp = uStart + i * bayW;
        if (axis === 'z') {
          addBox(mp - 0.08, mp + 0.08, yMin, yMax, planeCoord - 0.10, planeCoord + 0.10, mats.trim, 'trim', { visualOnly: true });
        } else {
          addBox(planeCoord - 0.10, planeCoord + 0.10, yMin, yMax, mp - 0.08, mp + 0.08, mats.trim, 'trim', { visualOnly: true });
        }
      }
    }
  }

  // Splits horizontal glass skylights into independent single-sheet panes with thin titanium cross-beams
  function addGlassSkylightGrid(minX, maxX, yCoord, minZ, maxZ, tag, opts = {}) {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const nx = Math.max(1, Math.round(w / 7.5));
    const nz = Math.max(1, Math.round(d / 7.5));
    const dx = w / nx;
    const dz = d / nz;

    for (let ix = 0; ix < nx; ix++) {
      for (let iz = 0; iz < nz; iz++) {
        addGlassSheet('y', yCoord, minX + ix * dx, minX + (ix + 1) * dx, minZ + iz * dz, minZ + (iz + 1) * dz, tag, {
          ...opts,
          halfThick: 0.14
        });
      }
    }
    // Thin overhead titanium cross-beams framing each skylight pane
    for (let ix = 1; ix < nx; ix++) {
      const bx = minX + ix * dx;
      addBox(bx - 0.12, bx + 0.12, yCoord - 0.12, yCoord + 0.12, minZ, maxZ, mats.trim, 'trim', { visualOnly: true });
    }
    for (let iz = 1; iz < nz; iz++) {
      const bz = minZ + iz * dz;
      addBox(minX, maxX, yCoord - 0.12, yCoord + 0.12, bz - 0.12, bz + 0.12, mats.trim, 'trim', { visualOnly: true });
    }
  }

  // Builds a futuristic panoramic wall: solid rain-dampened concrete base + independent single-sheet armored glass panes + titanium mullions
  function addPanoramicWall(minX, maxX, baseY, waistY, topY, minZ, maxZ, opts = {}) {
    const baseMat = opts.graphicBase ? mats.wallGraphic : mats.wall;
    const w = maxX - minX;
    const d = maxZ - minZ;

    if (waistY > baseY) {
      addBox(minX, maxX, baseY, waistY, minZ, maxZ, baseMat, 'wall', { onRadar: opts.onRadar });
      // HDR Neon sill accent strip right below the panoramic glass (glows with Bloom & reflects in wet asphalt!)
      addBox(minX - 0.03, maxX + 0.03, waistY - 0.10, waistY + 0.04, minZ - 0.03, maxZ + 0.03, opts.neonMat || mats.neonCyan, 'trim', { visualOnly: true, noShadow: true });
    }

    if (topY > waistY) {
      const isThickBuilding = w > 2.4 && d > 2.4;

      if (isThickBuilding) {
        // Thick panoramic building block: opaque top cap + internal player collision core (noRaycast) + 4 outward-facing single-sheet FrontSide glass facades!
        // Because each facade is FrontSide outward-facing, you NEVER see double-layered back glass through the front facade!
        addBox(minX - 0.05, maxX + 0.05, topY, topY + 0.35, minZ - 0.05, maxZ + 0.05, mats.trim, 'trim', { visualOnly: true });
        world.solids.push({
          minX: minX + 0.16, maxX: maxX - 0.16,
          minY: waistY, maxY: topY,
          minZ: minZ + 0.16, maxZ: maxZ - 0.16,
          tag: 'wall',
          glassId: null,
          noCollide: false,
          noRaycast: true
        });
        if (waistY <= baseY && opts.onRadar !== false) {
          world.radarWalls.push({ minX, maxX, minZ, maxZ });
        }

        const buildExteriorFacade = (axis, planeCoord, u0, u1, facing) => {
          const span = u1 - u0;
          const bays = Math.max(1, Math.round(span / 6.8));
          const bayW = span / bays;
          for (let i = 0; i < bays; i++) {
            const p0 = u0 + i * bayW;
            const p1 = u0 + (i + 1) * bayW;
            addGlassSheet(axis, planeCoord, p0, p1, waistY, topY, 'glass_wall', {
              facing,
              halfThick: 0.10,
              noCollide: true
            });
          }
          for (let i = 0; i <= bays; i++) {
            const mp = u0 + i * bayW;
            if (axis === 'z') {
              addBox(mp - 0.16, mp + 0.16, baseY, topY + 0.35, planeCoord - 0.12, planeCoord + 0.12, mats.trim, 'trim', { visualOnly: true });
            } else {
              addBox(planeCoord - 0.12, planeCoord + 0.12, baseY, topY + 0.35, mp - 0.16, mp + 0.16, mats.trim, 'trim', { visualOnly: true });
            }
          }
        };

        buildExteriorFacade('z', maxZ, minX, maxX, +1);
        buildExteriorFacade('z', minZ, minX, maxX, -1);
        buildExteriorFacade('x', maxX, minZ, maxZ, +1);
        buildExteriorFacade('x', minX, minZ, maxZ, -1);
      } else {
        // Thin panoramic curtain wall: ONE single-sheet DoubleSide glass plane per mullion bay right along the center line!
        const alongX = w >= d;
        const axis = alongX ? 'z' : 'x';
        const planeCoord = alongX ? (minZ + maxZ) * 0.5 : (minX + maxX) * 0.5;
        const u0 = alongX ? minX : minZ;
        const u1 = alongX ? maxX : maxZ;
        const span = u1 - u0;
        const bays = Math.max(1, Math.round(span / 6.8));
        const bayW = span / bays;
        const halfThick = Math.max(0.12, (alongX ? d : w) * 0.5);

        for (let i = 0; i < bays; i++) {
          const p0 = u0 + i * bayW;
          const p1 = u0 + (i + 1) * bayW;
          addGlassSheet(axis, planeCoord, p0, p1, waistY, topY, 'glass_wall', {
            facing: 0,
            halfThick
          });
        }
        if (waistY <= baseY && opts.onRadar !== false) {
          world.radarWalls.push({ minX, maxX, minZ, maxZ });
        }

        // Top titanium header beam
        addBox(minX - 0.05, maxX + 0.05, topY, topY + 0.35, minZ - 0.05, maxZ + 0.05, mats.trim, 'trim', { visualOnly: true });

        // Vertical titanium structural mullions framing each independent pane
        for (let i = 0; i <= bays; i++) {
          const mp = u0 + i * bayW;
          if (alongX) {
            addBox(mp - 0.16, mp + 0.16, baseY, topY + 0.35, minZ - 0.06, maxZ + 0.06, mats.trim, 'trim', { visualOnly: true });
          } else {
            addBox(minX - 0.06, maxX + 0.06, baseY, topY + 0.35, mp - 0.16, mp + 0.16, mats.trim, 'trim', { visualOnly: true });
          }
        }
      }
    }
  }

  // Builds a grounded tactical armored glass cover barrier with ONE single-sheet PlaneGeometry pane + titanium base channel & side posts!
  function addGlassCoverObstacle(minX, maxX, floorY, height, minZ, maxZ, neonMat = mats.neonCyan) {
    const alongX = (maxX - minX) >= (maxZ - minZ);
    const axis = alongX ? 'z' : 'x';
    const planeCoord = alongX ? (minZ + maxZ) * 0.5 : (minX + maxX) * 0.5;
    const halfThick = Math.max(0.11, (alongX ? (maxZ - minZ) : (maxX - minX)) * 0.5);

    // Heavy grounded steel base curb flush on floorY (remains steppable if glass shatters!)
    addBox(minX - 0.05, maxX + 0.05, floorY, floorY + 0.16, minZ - 0.05, maxZ + 0.05, mats.trim, 'trim', { visualOnly: true });
    // Single-sheet armored glass panel (interactive, cracks locally & shatters into open holes under real damage!)
    addGlassSheet(
      axis,
      planeCoord,
      alongX ? minX : minZ,
      alongX ? maxX : maxZ,
      floorY + 0.14,
      floorY + height,
      'glass_obstacle',
      { facing: 0, halfThick }
    );
    // Top rail & side posts + subtle HDR neon accent bar
    addBox(minX - 0.04, maxX + 0.04, floorY + height, floorY + height + 0.08, minZ - 0.04, maxZ + 0.04, mats.trim, 'trim', { visualOnly: true });
    addBox(minX - 0.02, maxX + 0.02, floorY + 0.15, floorY + 0.21, minZ - 0.02, maxZ + 0.02, neonMat, 'trim', { visualOnly: true, noShadow: true });
    if (alongX) {
      addBox(minX - 0.08, minX + 0.08, floorY, floorY + height + 0.08, minZ - 0.06, maxZ + 0.06, mats.trim, 'trim', { visualOnly: true });
      addBox(maxX - 0.08, maxX + 0.08, floorY, floorY + height + 0.08, minZ - 0.06, maxZ + 0.06, mats.trim, 'trim', { visualOnly: true });
    } else {
      addBox(minX - 0.06, maxX + 0.06, floorY, floorY + height + 0.08, minZ - 0.08, minZ + 0.08, mats.trim, 'trim', { visualOnly: true });
      addBox(minX - 0.06, maxX + 0.06, floorY, floorY + height + 0.08, maxZ - 0.08, maxZ + 0.08, mats.trim, 'trim', { visualOnly: true });
    }
  }

  // Builds a grounded Cyber-Car with wheels touching y=floorY, metallic chassis, HDR glowing headlights + volumetric beams, taillights & 4 independent single-sheet glass windows!
  function addCyberCar(minX, maxX, floorY, minZ, maxZ, headlightDirZ = 1) {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const bodyBottom = floorY + 0.28;
    const bodyTop = floorY + 1.18;
    const cabinTop = floorY + 1.88;

    // Collision undercarriage grounded flush at y = floorY + upper metallic chassis resting on 4 tires
    addBox(minX + 0.14, maxX - 0.14, floorY, bodyBottom + 0.06, minZ + 0.18, maxZ - 0.18, mats.doorDarkTrim, 'car', { onRadar: false });
    addBox(minX, maxX, bodyBottom, bodyTop, minZ, maxZ, mats.blueCar, 'car_body');

    // 4 rubber tires flush on floorY
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.28, 12);
    wheelGeo.rotateZ(Math.PI * 0.5);
    const wheelZ = [minZ + 1.05, maxZ - 1.05];
    const wheelX = [minX + 0.10, maxX - 0.10];
    for (const wx of wheelX) {
      for (const wz of wheelZ) {
        const tire = new THREE.Mesh(wheelGeo, mats.carTire);
        tire.position.set(wx, floorY + 0.32, wz);
        tire.castShadow = true;
        mapGroup.add(tire);
      }
    }

    // 4 independent single-sheet armored glass cabin windows (windshield, rear, left, right) + 4 dark cabin pillars
    const cabX0 = minX + 0.35;
    const cabX1 = maxX - 0.35;
    const cabZ0 = minZ + d * 0.22;
    const cabZ1 = maxZ - d * 0.22;
    addGlassSheet('z', cabZ1, cabX0, cabX1, bodyTop, cabinTop, 'car_glass', { facing: 0, halfThick: 0.06, noCollide: true });
    addGlassSheet('z', cabZ0, cabX0, cabX1, bodyTop, cabinTop, 'car_glass', { facing: 0, halfThick: 0.06, noCollide: true });
    addGlassSheet('x', cabX1, cabZ0, cabZ1, bodyTop, cabinTop, 'car_glass', { facing: 0, halfThick: 0.06, noCollide: true });
    addGlassSheet('x', cabX0, cabZ0, cabZ1, bodyTop, cabinTop, 'car_glass', { facing: 0, halfThick: 0.06, noCollide: true });
    // Player cabin collision volume (noRaycast so bullets hit/shatter individual windows & pass through holes!)
    world.solids.push({
      minX: cabX0, maxX: cabX1, minY: bodyTop, maxY: cabinTop, minZ: cabZ0, maxZ: cabZ1,
      tag: 'car_body', glassId: null, noCollide: false, noRaycast: true
    });
    // 4 sleek cabin corner pillars + dark metallic roof cap
    const pillarPts = [[cabX0, cabZ0], [cabX1, cabZ0], [cabX0, cabZ1], [cabX1, cabZ1]];
    for (const [px, pz] of pillarPts) {
      addBox(px - 0.06, px + 0.06, bodyTop, cabinTop, pz - 0.06, pz + 0.06, mats.trim, 'trim', { visualOnly: true });
    }
    addBox(minX + 0.32, maxX - 0.32, cabinTop, cabinTop + 0.08, minZ + d * 0.24, maxZ - d * 0.24, mats.trim, 'trim', { visualOnly: true });

    // Glowing HDR Headlights (bloom + volumetric rain cones!) & Red Taillights
    const frontZ = headlightDirZ > 0 ? maxZ + 0.02 : minZ - 0.02;
    const rearZ = headlightDirZ > 0 ? minZ - 0.02 : maxZ + 0.02;
    const hlY = floorY + 0.78;
    const hlOffsets = [minX + 0.58, maxX - 0.58];

    const beamMat = createVolumetricConeMaterial(0xffedd0, 0.14);
    world.volumetricMaterials.push(beamMat);
    const beamGeo = new THREE.ConeGeometry(1.45, 7.2, 16, 1, true);

    for (const hx of hlOffsets) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.18, 0.08), mats.headlightMat);
      hl.position.set(hx, hlY, frontZ);
      mapGroup.add(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.08), mats.taillightMat);
      tl.position.set(hx, hlY + 0.06, rearZ);
      mapGroup.add(tl);

      // Forward-projecting volumetric headlight cone in the rain!
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(hx, hlY - 0.22, frontZ + headlightDirZ * 3.65);
      beam.rotation.x = headlightDirZ > 0 ? -Math.PI * 0.52 : Math.PI * 0.52;
      beam.userData.hideInReflection = true;
      mapGroup.add(beam);
    }

    // Warm forward PointLight pool from the headlights on the wet asphalt
    const headLight = new THREE.PointLight(0xffdfb2, 14, 14, 2);
    headLight.position.set(cx, hlY + 0.15, frontZ + headlightDirZ * 2.2);
    mapGroup.add(headLight);
    void w;
    void cz;
  }

  // Builds a grounded ISO Corrugated Steel Shipping Container with corner castings & bottom rails flush on floorY!
  function addShippingContainer(minX, maxX, floorY, height, minZ, maxZ) {
    // Grounded heavy steel bottom sill frame (ensures zero gap against asphalt!)
    addBox(minX - 0.03, maxX + 0.03, floorY, floorY + 0.10, minZ - 0.03, maxZ + 0.03, mats.doorDarkTrim, 'trim', { visualOnly: true });
    // Main corrugated PBR container body
    addBox(minX, maxX, floorY, floorY + height, minZ, maxZ, mats.container, 'container');
    // Top roof trim rail
    addBox(minX - 0.03, maxX + 0.03, floorY + height - 0.08, floorY + height + 0.03, minZ - 0.03, maxZ + 0.03, mats.doorDarkTrim, 'trim', { visualOnly: true });
  }

  // Builds a glowing HDR Neon Sign ("Вывеска") mounted flush on a wall (blooms + reflects in wet road puddles!)
  function addNeonSign(x, y, z, w, h, rotY, title, subtitle, mainColor = '#00f0ff', accentColor = '#ff208c') {
    const tex = createPbrTexture(512, 160, (ctx, cw, ch) => {
      ctx.fillStyle = '#070b14';
      ctx.fillRect(0, 0, cw, ch);

      // Glowing neon outer border
      ctx.strokeStyle = mainColor;
      ctx.lineWidth = 8;
      ctx.shadowColor = mainColor;
      ctx.shadowBlur = 14;
      ctx.strokeRect(10, 10, cw - 20, ch - 20);

      // Inner accent trim
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 3;
      ctx.shadowColor = accentColor;
      ctx.shadowBlur = 8;
      ctx.strokeRect(20, 20, cw - 40, ch - 40);

      // Primary HDR neon lettering
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 54px monospace';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = mainColor;
      ctx.shadowBlur = 18;
      ctx.fillText(title, cw * 0.5, ch * 0.44);
      ctx.strokeStyle = mainColor;
      ctx.lineWidth = 2;
      ctx.strokeText(title, cw * 0.5, ch * 0.44);

      if (subtitle) {
        ctx.font = 'bold 24px monospace';
        ctx.fillStyle = accentColor;
        ctx.shadowColor = accentColor;
        ctx.shadowBlur = 10;
        ctx.fillText(subtitle, cw * 0.5, ch * 0.78);
      }
    }, { srgb: true, anisotropy: 8 });

    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = rotY;

    // Dark metal sign housing backing
    const backing = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.14), mats.doorDarkTrim);
    backing.position.set(0, 0, -0.07);
    group.add(backing);

    // HDR un-tonemapped glowing face (triggers soft UnrealBloom halo & crisp wet-road planar reflection!)
    const signMat = new THREE.MeshBasicMaterial({
      map: tex,
      color: new THREE.Color(1.75, 1.75, 1.75),
      toneMapped: false
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), signMat);
    face.position.set(0, 0, 0.01);
    group.add(face);

    mapGroup.add(group);
    registerPvsObject(group, x, y, z);
  }

  // Builds a grounded Cyber-Streetlamp with HDR bulb, animated rain-lit Volumetric Light Cone & optional PointLight pool!
  function addStreetLamp(x, floorY, z, armDirX, armDirZ, opts = {}) {
    const height = opts.height || 6.4;
    const armLen = opts.armLen !== undefined ? opts.armLen : 1.7;
    const colorHex = opts.color || 0xffab4a;
    const coneRadius = opts.coneRadius || 3.4;
    const coneOpacity = opts.coneOpacity || 0.21;
    const withPointLight = opts.withPointLight !== false;
    const ceilingMount = Boolean(opts.ceilingMount);

    const lampX = x + armDirX * armLen;
    const lampZ = z + armDirZ * armLen;
    const lampY = floorY + height;

    if (!ceilingMount) {
      // Grounded pedestal base & slender steel pole tucked cleanly against curb/wall (batched into static draw calls!)
      const baseGeo = new THREE.BoxGeometry(0.38, 0.34, 0.38);
      baseGeo.translate(x, floorY + 0.17, z);
      pushStaticGeo(baseGeo, mats.doorDarkTrim, false, true);

      const poleGeo = new THREE.CylinderGeometry(0.075, 0.105, height, 8);
      poleGeo.translate(x, floorY + height * 0.5, z);
      pushStaticGeo(poleGeo, mats.trim, false, true);

      if (armLen > 0.05) {
        const armGeo = new THREE.BoxGeometry(Math.max(0.12, Math.abs(armDirX) * armLen + 0.12), 0.11, Math.max(0.12, Math.abs(armDirZ) * armLen + 0.12));
        armGeo.translate(x + armDirX * armLen * 0.5, lampY, z + armDirZ * armLen * 0.5);
        pushStaticGeo(armGeo, mats.trim, false, true);
      }
    }

    // Lamp hood (batched) + HDR glowing emitter bulb (triggers soft Bloom!)
    const hoodGeo = new THREE.BoxGeometry(0.68, 0.14, 0.42);
    hoodGeo.translate(lampX, lampY - 0.04, lampZ);
    pushStaticGeo(hoodGeo, mats.doorDarkTrim, false, true);

    const bulbMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex).multiplyScalar(3.4),
      toneMapped: false
    });
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.08, 0.28), bulbMat);
    bulb.position.set(lampX, lampY - 0.12, lampZ);
    bulb.matrixAutoUpdate = false;
    bulb.updateMatrix();
    mapGroup.add(bulb);
    registerPvsObject(bulb, lampX, lampY, lampZ);

    // Custom GLSL Volumetric Light Cone showing falling rain illuminated in the beam!
    const coneH = Math.max(2.6, height - 0.12);
    const coneGeo = new THREE.CylinderGeometry(0.28, coneRadius, coneH, 18, 1, true);
    const coneMat = createVolumetricConeMaterial(colorHex, coneOpacity);
    world.volumetricMaterials.push(coneMat);

    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(lampX, lampY - 0.12 - coneH * 0.5, lampZ);
    cone.renderOrder = 3;
    cone.userData.hideInReflection = true;
    cone.matrixAutoUpdate = false;
    cone.updateMatrix();
    mapGroup.add(cone);
    registerPvsObject(cone, lampX, lampY - coneH * 0.5, lampZ);

    // Warm/cool real PointLight casting pools onto wet cracked asphalt & players
    if (withPointLight) {
      const pt = new THREE.PointLight(colorHex, opts.lightIntensity || 26, opts.lightDistance || 22, 1.8);
      pt.position.set(lampX, lampY - 0.55, lampZ);
      mapGroup.add(pt);
    }
  }

  function addRamp(minX, maxX, minZ, maxZ, yAtMin, yAtMax, axis, mat, addStairSteps = false) {
    world.ramps.push({ minX, maxX, minZ, maxZ, yAtMin, yAtMax, axis });

    const baseY = Math.min(yAtMin, yAtMax) - 0.45;
    const shapeGeo = new THREE.BufferGeometry();
    const y00 = yAtMin;
    const y10 = axis === 'x' ? yAtMax : yAtMin;
    const y11 = yAtMax;
    const y01 = axis === 'x' ? yAtMin : yAtMax;

    const pos = [
      // Top sloped surface
      minX, y00, minZ,  minX, y01, maxZ,  maxX, y11, maxZ,
      minX, y00, minZ,  maxX, y11, maxZ,  maxX, y10, minZ,
      // West side
      minX, baseY, minZ, minX, baseY, maxZ, minX, y01, maxZ,
      minX, baseY, minZ, minX, y01, maxZ,   minX, y00, minZ,
      // East side
      maxX, baseY, maxZ, maxX, baseY, minZ, maxX, y10, minZ,
      maxX, baseY, maxZ, maxX, y10, minZ,   maxX, y11, maxZ,
      // North side
      minX, baseY, minZ, maxX, y10, minZ,   maxX, baseY, minZ,
      minX, baseY, minZ, minX, y00, minZ,   maxX, y10, minZ,
      // South side
      minX, baseY, maxZ, maxX, baseY, maxZ, maxX, y11, maxZ,
      minX, baseY, maxZ, maxX, y11, maxZ,   minX, y01, maxZ
    ];
    shapeGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    shapeGeo.computeVertexNormals();
    const uvScale = mat === mats.floor ? (1 / 6.0) : (1 / 4.5);
    const uvs = [];
    for (let i = 0; i < pos.length; i += 3) {
      uvs.push(pos[i] * uvScale, pos[i + 2] * uvScale);
    }
    shapeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    // Batch all 14 ramps into static geometry so they also receive baked contact AO/GI vertex shading!
    pushStaticGeo(shapeGeo, mat, true, true);

    // Optional visual 3D stair steps on top of smooth physics ramp (for Short A Stairs & Tunnel Stairs!)
    if (addStairSteps) {
      const steps = 8;
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps;
        const t1 = (i + 1) / steps;
        if (axis === 'z') {
          const z0 = minZ + t0 * (maxZ - minZ);
          const z1 = minZ + t1 * (maxZ - minZ);
          const stepY = yAtMin + ((t0 + t1) * 0.5) * (yAtMax - yAtMin);
          addBox(minX + 0.04, maxX - 0.04, stepY - 0.14, stepY + 0.03, z0, z1, mats.tile, 'stair_vis', { visualOnly: true, noShadow: true });
        } else {
          const x0 = minX + t0 * (maxX - minX);
          const x1 = minX + t1 * (maxX - minX);
          const stepY = yAtMin + ((t0 + t1) * 0.5) * (yAtMax - yAtMin);
          addBox(x0, x1, stepY - 0.14, stepY + 0.03, minZ + 0.04, maxZ - 0.04, mats.tile, 'stair_vis', { visualOnly: true, noShadow: true });
        }
      }
    }
  }

  function sampleGroundAtWorldXZ(wx, wz, fallbackY) {
    let gy = fallbackY;
    for (const ramp of world.ramps) {
      if (wx >= ramp.minX && wx <= ramp.maxX && wz >= ramp.minZ && wz <= ramp.maxZ) {
        const t = ramp.axis === 'x'
          ? (wx - ramp.minX) / Math.max(0.001, ramp.maxX - ramp.minX)
          : (wz - ramp.minZ) / Math.max(0.001, ramp.maxZ - ramp.minZ);
        const clamped = Math.max(0, Math.min(1, t));
        gy = ramp.yAtMin + (ramp.yAtMax - ramp.yAtMin) * clamped;
      }
    }
    return gy;
  }

  // Validates that NO obstacle (container, crate, car, glass barrier) sits on a ramp or floats above supporting ground!
  function validateObstaclePlacement() {
    const propTags = new Set(['container', 'crate', 'car', 'step', 'glass_obstacle']);
    for (const s of world.solids) {
      if (!propTags.has(s.tag)) continue;

      // 1. Check for unintended overlap with any sloped ramp
      for (const r of world.ramps) {
        const ox = Math.min(s.maxX, r.maxX) - Math.max(s.minX, r.minX);
        const oz = Math.min(s.maxZ, r.maxZ) - Math.max(s.minZ, r.minZ);
        if (ox > 0.05 && oz > 0.05) {
          const rampMinY = Math.min(r.yAtMin, r.yAtMax);
          const rampMaxY = Math.max(r.yAtMin, r.yAtMax);
          if (s.minY <= rampMaxY + 0.5 && s.maxY >= rampMinY - 0.1) {
            world.placementWarnings.push(`Prop (${s.tag}) overlaps ramp at X[${s.minX}..${s.maxX}], Z[${s.minZ}..${s.maxZ}]`);
          }
        }
      }

      // 2. Verify all 4 bottom corners have flush solid support (zero floating void gap > 0.05m!)
      const corners = [
        [s.minX + 0.08, s.minZ + 0.08],
        [s.maxX - 0.08, s.minZ + 0.08],
        [s.minX + 0.08, s.maxZ - 0.08],
        [s.maxX - 0.08, s.maxZ - 0.08]
      ];
      for (const [cx, cz] of corners) {
        let bestSupportY = -999;
        for (const sup of world.solids) {
          if (sup === s) continue;
          if (cx >= sup.minX - 0.02 && cx <= sup.maxX + 0.02 && cz >= sup.minZ - 0.02 && cz <= sup.maxZ + 0.02) {
            if (sup.maxY <= s.minY + 0.16 && sup.maxY > bestSupportY) {
              bestSupportY = sup.maxY;
            }
          }
        }
        if (s.minY - bestSupportY > 0.16) {
          world.placementWarnings.push(`Prop (${s.tag}) floating gap ${(s.minY - bestSupportY).toFixed(2)}m at (${cx.toFixed(1)}, ${s.minY.toFixed(2)}, ${cz.toFixed(1)})`);
        }
      }
    }
  }

  function addDoubleDoors(cx, cz, floorY, rotY, opts = {}) {
    const openingWidth = typeof opts === 'object' ? (opts.openingWidth || 6.0) : 6.0;
    const openingHeight = typeof opts === 'object' ? (opts.openingHeight || 3.45) : 3.45;
    const wallDepth = typeof opts === 'object' ? (opts.wallDepth || 1.4) : 1.4;
    const doorId = typeof opts === 'object' && opts.id ? opts.id : `door_${world.doors.length + 1}`;

    const jambW = 0.48;
    const headerH = 0.34;
    const frameDepth = wallDepth + 0.16;
    const clearWidth = openingWidth - jambW * 2; // ~4.84m - 5.54m wide clear passage!
    const clearHeight = openingHeight - headerH;
    const leafW = clearWidth * 0.5 + 0.04;
    const leafH = clearHeight + 0.04;
    const leafT = 0.30;
    const maxSlide = clearWidth * 0.5 - 0.04;

    const doorGroup = new THREE.Group();
    doorGroup.position.set(cx, floorY, cz);
    doorGroup.rotation.y = rotY;
    mapGroup.add(doorGroup);

    // Per-door dynamic LED & hologram materials (Amber standby -> Neon Cyan active)
    const ledMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xff9c2a).multiplyScalar(1.9),
      toneMapped: false
    });
    const ledGlowMat = new THREE.MeshBasicMaterial({
      color: 0xff9c2a,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const holoTex = mats.holoCurtainTex.clone();
    holoTex.needsUpdate = true;
    holoTex.wrapS = THREE.RepeatWrapping;
    holoTex.wrapT = THREE.RepeatWrapping;
    const holoCurtainMat = new THREE.MeshBasicMaterial({
      map: holoTex,
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const jambHoloMat = new THREE.MeshBasicMaterial({
      map: holoTex,
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const scanBeamMat = new THREE.MeshBasicMaterial({
      color: 0xa4fbff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const floorPulseMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    // 1. Fixed Neo-Brutalist Titanium Portal Frame (Jambs, Clamps, Header & Threshold)
    for (const side of [-1, 1]) {
      const jx = side * (openingWidth * 0.5 - jambW * 0.5);
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(jambW, openingHeight, frameDepth), mats.doorFrame);
      jamb.position.set(jx, openingHeight * 0.5, 0);
      jamb.castShadow = true;
      jamb.receiveShadow = true;
      doorGroup.add(jamb);

      // Industrial wall-anchor clamps wrapping the archway (visible from both sides)
      for (const cy of [0.58, openingHeight * 0.5, openingHeight - 0.56]) {
        const clamp = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.24, frameDepth + 0.08),
          mats.doorDarkTrim
        );
        clamp.position.set(side * (openingWidth * 0.5 + 0.04), cy, 0);
        doorGroup.add(clamp);
      }

      // Upper 45-degree armored corner gussets
      const gusset = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.42, frameDepth - 0.04),
        mats.doorDarkTrim
      );
      gusset.position.set(side * (clearWidth * 0.5 - 0.08), clearHeight - 0.08, 0);
      gusset.rotation.z = Math.PI * 0.25;
      doorGroup.add(gusset);

      // Static AABB collider for each titanium side jamb so closed leaves seal 100% flush
      const jambSolid = { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0, tag: 'wall' };
      setDoorSolidFromLocalBox(
        jambSolid, cx, floorY, cz, rotY,
        jx - jambW * 0.5, jx + jambW * 0.5,
        0, openingHeight,
        -frameDepth * 0.5, frameDepth * 0.5
      );
      world.solids.push(jambSolid);
    }

    // Top Titanium Header Beam
    const header = new THREE.Mesh(
      new THREE.BoxGeometry(openingWidth + 0.24, headerH, frameDepth + 0.06),
      mats.doorFrame
    );
    header.position.set(0, openingHeight - headerH * 0.5, 0);
    header.castShadow = true;
    header.receiveShadow = true;
    doorGroup.add(header);

    // Threshold metallic track plate flush with floor
    const threshold = new THREE.Mesh(
      new THREE.BoxGeometry(clearWidth + 0.2, 0.026, 0.48),
      mats.doorDarkTrim
    );
    threshold.position.set(0, 0.013, 0);
    threshold.receiveShadow = true;
    doorGroup.add(threshold);

    // 2. Dual-Sided Overhead & Floor Proximity Sensors (Mounted on BOTH front +Z and back -Z sides!)
    const floorPulses = [];
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const sensorDist = wallDepth * 0.5 + 0.68;
    const sensorSpan = clearWidth * 0.74;
    const segCount = 7;
    const segW = sensorSpan / segCount;

    for (const faceDir of [-1, 1]) {
      // Overhead sensor pod + LED bar + additive halo on BOTH faces of the header
      const podZ = faceDir * (frameDepth * 0.5 + 0.055);
      const pod = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 0.10), mats.doorDarkTrim);
      pod.position.set(0, openingHeight - headerH * 0.5, podZ);
      doorGroup.add(pod);

      const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.078, 0.03), ledMat);
      topBar.position.set(0, openingHeight - headerH * 0.5, podZ + faceDir * 0.048);
      doorGroup.add(topBar);

      const topHalo = new THREE.Mesh(new THREE.PlaneGeometry(2.25, 0.32), ledGlowMat);
      topHalo.position.set(0, openingHeight - headerH * 0.5, podZ + faceDir * 0.068);
      if (faceDir < 0) topHalo.rotation.y = Math.PI;
      doorGroup.add(topHalo);

      // Continuous slope-hugging Floor Proximity Sensor Bar on BOTH sides of the doorway!
      const stripZ = faceDir * sensorDist;
      for (let i = 0; i < segCount; i++) {
        const x0 = -sensorSpan * 0.5 + i * segW;
        const x1 = x0 + segW;
        const xm = (x0 + x1) * 0.5;
        const y0 = sampleGroundAtWorldXZ(cx + cosR * x0 + sinR * stripZ, cz - sinR * x0 + cosR * stripZ, floorY) - floorY;
        const y1 = sampleGroundAtWorldXZ(cx + cosR * x1 + sinR * stripZ, cz - sinR * x1 + cosR * stripZ, floorY) - floorY;
        const ym = (y0 + y1) * 0.5;
        const dy = y1 - y0;
        const segLen = Math.hypot(segW, dy);
        const tiltZ = Math.atan2(dy, segW);

        const bezel = new THREE.Mesh(
          new THREE.BoxGeometry(segLen + 0.012, 0.022, 0.18),
          mats.doorDarkTrim
        );
        bezel.position.set(xm, ym + 0.011, stripZ);
        bezel.rotation.z = tiltZ;
        doorGroup.add(bezel);

        const stripLed = new THREE.Mesh(
          new THREE.BoxGeometry(segLen + 0.008, 0.028, 0.072),
          ledMat
        );
        stripLed.position.set(xm, ym + 0.015, stripZ);
        stripLed.rotation.z = tiltZ;
        doorGroup.add(stripLed);
      }

      // Expanding floor proximity scan pulse plane on each side
      const centerWx = cx + sinR * stripZ;
      const centerWz = cz + cosR * stripZ;
      const centerLocalY = sampleGroundAtWorldXZ(centerWx, centerWz, floorY) - floorY;
      const pulsePlane = new THREE.Mesh(new THREE.PlaneGeometry(sensorSpan * 1.05, 0.40), floorPulseMat);
      pulsePlane.rotation.x = -Math.PI * 0.5;
      pulsePlane.position.set(0, centerLocalY + 0.032, stripZ);
      doorGroup.add(pulsePlane);
      floorPulses.push({ mesh: pulsePlane, baseZ: stripZ, faceDir });
    }

    // 3. Sliding Interlocking Chevron Armored Leaves (Left & Right)
    const createDoorLeaf = (side) => {
      const leafGroup = new THREE.Group();
      const baseX = side * (clearWidth * 0.25);
      leafGroup.position.set(baseX, 0, 0);

      // Main armored titanium WAD slab
      const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, leafT), mats.door);
      bodyMesh.position.set(side * 0.02, leafH * 0.5, 0);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      leafGroup.add(bodyMesh);

      // Inner vertical leading-edge dark titanium seal bar
      const seamLocalX = -side * (clearWidth * 0.25);
      const edgeTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, leafH - 0.04, leafT + 0.03),
        mats.doorDarkTrim
      );
      edgeTrim.position.set(seamLocalX + side * 0.055, leafH * 0.5, 0);
      leafGroup.add(edgeTrim);

      // Glowing seam edge strip visible inside the portal when door opens
      const edgeLed = new THREE.Mesh(
        new THREE.BoxGeometry(0.028, leafH * 0.84, 0.15),
        ledMat
      );
      edgeLed.position.set(seamLocalX + side * 0.005, leafH * 0.5, 0);
      leafGroup.add(edgeLed);

      // Sculpted Interlocking Chevron / Hexagon Lock Housing & Vertical LED Bars on BOTH faces (+Z & -Z)
      const lockCenterY = leafH * 0.5;
      for (const faceDir of [-1, 1]) {
        const fz = faceDir * (leafT * 0.5 + 0.028);

        const hexHalf = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.78, 0.055),
          mats.doorDarkTrim
        );
        hexHalf.position.set(seamLocalX + side * 0.22, lockCenterY, fz);
        leafGroup.add(hexHalf);

        if (side === 1) {
          const tongue = new THREE.Mesh(
            new THREE.BoxGeometry(0.24, 0.44, 0.07),
            mats.doorFrame
          );
          tongue.position.set(seamLocalX + 0.02, lockCenterY, fz + faceDir * 0.008);
          tongue.rotation.z = Math.PI * 0.25;
          leafGroup.add(tongue);
        } else {
          for (const dy of [-0.34, 0.34]) {
            const jaw = new THREE.Mesh(
              new THREE.BoxGeometry(0.28, 0.14, 0.068),
              mats.doorFrame
            );
            jaw.position.set(seamLocalX - 0.14, lockCenterY + dy, fz + faceDir * 0.006);
            leafGroup.add(jaw);
          }
        }

        // Upper & Lower Vertical Glowing LED Lock Strips flanking the center seam
        for (const barY of [lockCenterY + 0.78, lockCenterY - 0.78]) {
          const vLed = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.54, 0.026), ledMat);
          vLed.position.set(seamLocalX + side * 0.13, barY, fz + faceDir * 0.022);
          leafGroup.add(vLed);

          const vHalo = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.70), ledGlowMat);
          vHalo.position.set(seamLocalX + side * 0.13, barY, fz + faceDir * 0.036);
          if (faceDir < 0) vHalo.rotation.y = Math.PI;
          leafGroup.add(vHalo);
        }
      }

      doorGroup.add(leafGroup);
      return { group: leafGroup, baseX };
    };

    const leftLeaf = createDoorLeaf(-1);
    const rightLeaf = createDoorLeaf(1);

    // 4. Futuristic Holographic Energy Curtain, Laser Unlock Scan Beams & Inner Jamb Holograms
    const holoCurtain = new THREE.Mesh(
      new THREE.PlaneGeometry(clearWidth, clearHeight),
      holoCurtainMat
    );
    holoCurtain.position.set(0, clearHeight * 0.5, 0);
    holoCurtain.visible = false;
    doorGroup.add(holoCurtain);

    const scanBeamUp = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.058, leafT + 0.20),
      scanBeamMat
    );
    const scanBeamDown = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.058, leafT + 0.20),
      scanBeamMat
    );
    scanBeamUp.visible = false;
    scanBeamDown.visible = false;
    doorGroup.add(scanBeamUp, scanBeamDown);

    const jambHolos = [];
    for (const side of [-1, 1]) {
      const jh = new THREE.Mesh(new THREE.PlaneGeometry(0.40, clearHeight * 0.86), jambHoloMat);
      jh.position.set(side * (clearWidth * 0.5 - 0.20), clearHeight * 0.5, 0);
      jh.visible = false;
      doorGroup.add(jh);
      jambHolos.push(jh);
    }

    // Keep main door leaves, jambs, header & LEDs reflected on wet asphalt, while skipping ~220 tiny bolt/clamp/halo sub-meshes in reflection pass!
    doorGroup.traverse((child) => {
      if (child.isMesh && !child.castShadow && child.material !== ledMat && child.material !== mats.door && child.material !== mats.doorFrame) {
        child.userData.hideInReflection = true;
      }
    });
    registerPvsObject(doorGroup, cx, floorY + 1.5, cz);

    // 5. Dynamic AABB Colliders in world.solids for Left & Right Sliding Leaves
    const leftSolid = { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0, tag: 'door' };
    const rightSolid = { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0, tag: 'door' };
    world.solids.push(leftSolid, rightSolid);

    const doorObj = {
      id: doorId,
      cx,
      cz,
      floorY,
      rotY,
      openingWidth,
      openingHeight,
      clearWidth,
      clearHeight,
      leafW,
      leafH,
      leafT,
      maxSlide,
      openProgress: 0,
      easedOpen: 0,
      targetOpen: 0,
      holdTimer: 0,
      lightMix: 0,
      scanTimer: 0,
      isTriggered: false,
      wasMovingOpen: false,
      wasMovingClose: false,
      leftLeaf,
      rightLeaf,
      leftSolid,
      rightSolid,
      ledMat,
      ledGlowMat,
      holoTex,
      holoCurtain,
      holoCurtainMat,
      scanBeamUp,
      scanBeamDown,
      scanBeamMat,
      jambHolos,
      jambHoloMat,
      floorPulses,
      floorPulseMat
    };

    syncDoorPoseAndColliders(doorObj, 0);
    world.doors.push(doorObj);
    return doorObj;
  }

  function addWallMural(x, y, z, w, h, rotY, mat) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    mapGroup.add(m);
  }

  // =========================================================================
  // 1. EXACT 7-STRIP BASE GROUND PARTITION (ZERO GAPS, 3 SUNKEN ZONES)
  //    Sunken 1: CT Spawn Underpass x[3.5, 25.5], z[-27, -16], y = -1.60m
  //    Sunken 2: Lower B Tunnels    x[-25, -8],   z[-4.5, 4.5], y = -0.50m
  //    Sunken 3: Pit ("Яма")        x[36, 46],    z[8, 28],     y = -2.10m
  // =========================================================================
  const flatRoadRects = [
    [-52, 52,  -52.0, -27.0],
    [-52, 3.5, -27.0, -16.0],
    [25.5, 52, -27.0, -16.0],
    [-52, 52,  -16.0, -4.5],
    [-52, -25, -4.5,  4.5],
    [-8, 52,   -4.5,  4.5],
    [-52, 52,  4.5,   8.0],
    [-52, 36,  8.0,   28.0],
    [46, 52,   8.0,   28.0],
    [-52, 52,  28.0,  52.0]
  ];
  for (const [x0, x1, z0, z1] of flatRoadRects) {
    addBox(x0, x1, -2.8, 0.0, z0, z1, mats.floor, 'floor', { onRadar: false, noShadow: true });
  }

  // Sunken Floor 1: CT Spawn Underpass ("База КТ") y = -1.60m + East/West Ramps
  addBox(3.5, 25.5, -3.5, -1.60, -27.0, -16.0, mats.tile, 'floor', { onRadar: false, noShadow: true });
  addRamp(3.5, 9.5,   -26.8, -16.2, 0.0, -1.60, 'x', mats.tile);   // CT Mid -> CT Spawn West Ramp
  addRamp(19.5, 25.5, -26.8, -16.2, -1.60, 0.0, 'x', mats.tile);   // CT Spawn -> CT Cross East Ramp
  // Low retaining curbs framing CT Spawn Underpass North & South edges
  addBox(3.5, 25.5, -1.60, 0.25, -16.3, -15.8, mats.trim, 'wall', { onRadar: false });
  addBox(3.5, 21.5, -1.60, 0.25, -27.2, -26.7, mats.trim, 'wall', { onRadar: false });

  // Sunken Floor 2: Lower B Tunnels ("Тёмка / Нижний туннель") y = -0.50m
  addBox(-25.0, -8.0, -3.2, -0.50, -4.5, 4.5, mats.tile, 'floor', { onRadar: false, noShadow: true });
  addRamp(-25.0, -18.0, -4.2, 4.2, 1.10, -0.50, 'x', mats.tile, true); // Upper B -> Lower B Staircase!
  addRamp(-11.5, -8.0,  -3.6, 3.6, -0.50, 0.0,  'x', mats.tile);       // Lower B -> Mid Exit Ramp!

  // Sunken Floor 3: Pit ("Яма") at Long A South-East y = -2.10m
  addBox(36.0, 46.5, -3.8, -2.10, 8.0, 28.0, mats.floor, 'floor', { onRadar: false, noShadow: true });
  addRamp(36.2, 45.8, 8.0, 17.5, 0.0, -2.10, 'z', mats.floor); // Long A -> Pit Slope!

  // =========================================================================
  // 2. OUTER PANORAMIC GLASS PERIMETER CURTAIN WALLS (LOOKING INTO CYBER CITY!)
  // =========================================================================
  addPanoramicWall(-50, 50, -2.0, 2.9, 10.5, 49.2, 50.6, { neonMat: mats.neonMagenta });
  addPanoramicWall(-50, 50, -2.0, 3.2, 10.5, -50.6, -48.5, { graphicBase: true, neonMat: mats.neonCyan });
  addPanoramicWall(-50.6, -48.5, -2.0, 1.85, 10.5, -49.0, 49.5, { neonMat: mats.neonLime });
  addPanoramicWall(48.5, 50.6, -2.5, 1.95, 10.5, -49.0, 49.5, { graphicBase: true, neonMat: mats.neonCyan });

  // =========================================================================
  // 3. CANONICAL T-SPAWN ELEVATED BALCONY (+2.2m), SUICIDE, T-RAMP & T-WEST
  // =========================================================================
  addBox(-34.0, 14.0, 0.0, 2.20, 37.0, 49.2, mats.tile, 'floor', { onRadar: false });
  // Panoramic glass safety parapets flush on the T-Spawn balcony edge (with grounded titanium base channels!)
  addBox(-26.0, -4.8, 2.20, 2.34, 37.0, 37.34, mats.trim, 'trim', { visualOnly: true });
  addBox(-26.0, -4.8, 2.32, 3.28, 37.02, 37.30, mats.glass, 'glass_rail', { onRadar: false, noShadow: true });
  addBox(1.8, 13.8,   2.20, 2.34, 37.0, 37.34, mats.trim, 'trim', { visualOnly: true });
  addBox(1.8, 13.8,   2.32, 3.28, 37.02, 37.30, mats.glass, 'glass_rail', { onRadar: false, noShadow: true });

  // SUICIDE ("Суицид") Alley directly North of T-Spawn center (x[-4.5, +1.5])
  addRamp(-4.5, 1.5, 29.0, 37.0, 0.50, 2.20, 'z', mats.tile);
  addBox(-4.5, 1.5, 0.0, 0.50, 22.0, 29.0, mats.tile, 'floor', { onRadar: false });
  addRamp(-4.5, 1.5, 18.5, 22.0, 0.0, 0.50, 'z', mats.tile);
  // Suicide side crate (grounded on flat Suicide mid slab y = 0.50m)
  addBox(0.1, 1.45, 0.50, 1.65, 25.2, 27.2, mats.crate, 'crate', { onRadar: false });

  // Buildings West & East of Suicide (grounded to y = 0.0m)
  addPanoramicWall(-29.0, -4.5, 0.0, 3.4, 9.2, 21.0, 37.0, { graphicBase: true, neonMat: mats.neonMagenta });
  addPanoramicWall(1.5, 17.5, 0.0, 3.4, 9.2, 25.5, 37.0, { graphicBase: true, neonMat: mats.neonCyan });

  // T-RAMP (East of T-Spawn) & T-WEST RAMP (West of T-Spawn)
  addRamp(14.0, 25.5, 37.0, 48.5, 2.20, 0.0, 'x', mats.tile);
  addBox(-48.5, -34.0, 0.0, 2.20, 37.0, 49.2, mats.tile, 'floor', { onRadar: false });
  addRamp(-48.5, -29.0, 27.0, 37.0, 1.10, 2.20, 'z', mats.tile);
  addBox(-48.5, -25.0, 0.0, 1.10, 18.0, 27.0, mats.tile, 'floor', { onRadar: false });

  // =========================================================================
  // 4. LONG HOUSE ("Коробка"), LONG DOUBLE DOORS, PIT ("Яма") & LONG A
  // =========================================================================
  addPanoramicWall(11.5, 20.0, 0.0, 3.6, 9.5, 5.0, 19.5, { graphicBase: true });

  // Long House ("Коробка") Chamber: x[+20.0, +35.8], z[+8.5, +22.5], floor y = 0.0m
  addPanoramicWall(20.0, 23.0, 0.0, 3.6, 7.8, 21.3, 22.8, {});
  // South wall behind Pit extended down to -2.20m so ZERO void gap hangs over the sunken Pit floor (-2.10m)!
  addPanoramicWall(28.8, 48.5, -2.2, 3.6, 8.8, 27.8, 29.5, { graphicBase: true, neonMat: mats.neonAmber });
  addPanoramicWall(28.8, 36.0, 0.0, 3.6, 7.8, 21.3, 22.8, {});
  addBox(23.0, 28.8, 3.8, 7.8, 21.3, 22.8, mats.wall, 'wall', { onRadar: false });

  // Interior dogleg partial wall + wooden crate inside Long House (grounded on y = 0.0m)
  addBox(20.0, 24.4, 0.0, 4.2, 14.2, 15.6, mats.wallGraphic, 'wall');
  addBox(32.0, 34.4, 0.0, 1.55, 16.5, 19.0, mats.crate, 'crate');

  // East Wall of Long House separating chamber from Pit Slope (grounded to -2.20m)
  addPanoramicWall(34.6, 36.0, -2.2, 3.6, 7.8, 8.5, 22.8, {});

  // North Exit of Long House onto Long A (z = +8.8) with LONG DOUBLE DOORS at x = +28.5
  addPanoramicWall(20.0, 25.4, 0.0, 3.6, 7.8, 8.2, 9.6, {});
  addPanoramicWall(31.6, 36.0, 0.0, 3.6, 7.8, 8.2, 9.6, {});
  addBox(25.4, 31.6, 3.45, 7.8, 8.2, 9.6, mats.wall, 'wall', { onRadar: false });
  addDoubleDoors(28.5, 8.9, 0.0, 0, {
    id: 'long_doors',
    openingWidth: 6.2,
    openingHeight: 3.45,
    wallDepth: 1.4
  });

  // Panoramic Glass Skylight Roof over Long House (damageable!)
  addBox(20.0, 35.8, 7.4, 7.8, 8.5, 22.6, mats.glass, 'ceiling', { onRadar: false, noShadow: true });

  // Central East Building separating Short A / CT Spawn from Long A: x[+21.5, +27.5], z[-15.5, +8.5]
  addPanoramicWall(21.5, 27.5, 0.0, 3.8, 10.0, -15.5, 8.5, { graphicBase: true, neonMat: mats.neonMagenta });

  // LOGICAL GROUNDED BLUE SHIPPING CONTAINER at Long Doors Peek Corner:
  // Placed flush against Central East Building (x=27.5) on flat y=0.0m asphalt (zero wall overlap, zero ramp overlap, zero ground gap!)
  addShippingContainer(27.5, 29.85, 0.0, 2.35, 0.6, 5.2);

  // Pit Cover Crates (grounded on flat Pit floor y = -2.10m, completely off Pit ramp z[8..17.5]) & Pit Side Plat Crate (flat y = 0.0m)
  addBox(42.5, 45.5, -2.10, -0.45, 22.5, 25.5, mats.crate, 'crate');
  addBox(46.2, 48.3, 0.0, 1.45, 12.5, 15.0, mats.metalCrate, 'crate');

  // Grounded Cyber-Car on Long A with glowing HDR headlights, volumetric rain cones & damageable armored glass cabin!
  addCyberCar(44.2, 48.1, 0.0, -10.0, -3.5, 1);
  addBox(45.2, 48.2, 0.0, 1.55, -13.2, -10.4, mats.crate, 'crate');

  // Grounded Tactical Armored Glass Cover Screen on Long A East curb (flat y=0.0m, clear of Pit ramp & waypoints)
  addGlassCoverObstacle(44.4, 48.2, 0.0, 2.15, 2.0, 2.26, mats.neonCyan);

  // =========================================================================
  // 5. MIDDLE, TOP MID, CATWALK ("Парапет"), XBOX & TRUE ZIG-ZAG SHORT A ("Зига")
  // =========================================================================
  addPanoramicWall(-10.5, -8.0, 0.0, 3.5, 9.2, 3.8, 21.0, { graphicBase: true });
  addPanoramicWall(-10.5, -8.0, 0.0, 3.5, 9.2, -12.5, -3.8, { graphicBase: true });

  // Top Mid Classic Crate (flat y=0.0m)
  addBox(1.6, 4.1, 0.0, 1.45, 15.5, 18.0, mats.metalCrate, 'crate');

  // CATWALK ("Парапет / Лодочка")
  addRamp(4.5, 11.5, 8.5, 17.5, 1.65, 0.0, 'z', mats.tile);
  addBox(4.5, 11.5, 0.0, 1.65, -5.0, 8.5, mats.tile, 'floor', { onRadar: false });

  // ICONIC XBOX CRATE in Middle (flat y=0.0m)
  addBox(1.6, 4.5, 0.0, 1.18, -6.2, -3.2, mats.metalCrate, 'crate');
  addBox(2.0, 4.3, 0.0, 0.58, -3.2, -1.7, mats.crate, 'crate', { onRadar: false });

  // TRUE ZIG-ZAG SHORT A ("Зига") — FIXED baseY = 0.0m so zero floating void exists beneath Short A walls!
  addPanoramicWall(4.5, 13.5, 0.0, 4.6, 9.5, -15.8, -11.8, { graphicBase: true });
  addBox(4.5, 21.5, 0.0, 1.65, -11.8, -5.0, mats.tile, 'floor', { onRadar: false });
  addPanoramicWall(11.5, 21.5, 0.0, 4.8, 9.5, -5.0, 5.0, { graphicBase: true });
  addRamp(13.5, 21.5, -16.0, -11.8, 2.60, 1.65, 'z', mats.tile, true);

  // SHORT A SKYBRIDGE spanning directly ABOVE Sunken CT Spawn Underpass (z[-27.0, -16.0])
  addBox(13.5, 21.5, 2.25, 2.60, -27.0, -16.0, mats.tile, 'bridge', { onRadar: false });
  // Flush-mounted Panoramic Glass Parapet Railings on Skybridge deck (with titanium base rails, zero overhang!)
  addBox(13.5, 13.84, 2.60, 2.74, -27.0, -16.0, mats.trim, 'trim', { visualOnly: true });
  addBox(13.52, 13.80, 2.72, 3.68, -27.0, -16.0, mats.glass, 'glass_rail', { onRadar: false, noShadow: true });
  addBox(21.16, 21.5, 2.60, 2.74, -27.0, -16.0, mats.trim, 'trim', { visualOnly: true });
  addBox(21.20, 21.48, 2.72, 3.68, -27.0, -16.0, mats.glass, 'glass_rail', { onRadar: false, noShadow: true });
  // Bridge support columns grounded cleanly on sunken CT Spawn floor (-1.60m)
  addBox(13.5, 14.6, -1.60, 2.25, -26.8, -25.6, mats.trim, 'wall', { onRadar: false });
  addBox(13.5, 14.6, -1.60, 2.25, -17.2, -16.0, mats.trim, 'wall', { onRadar: false });
  // Short A Ninja / Stairs Peek Crate (flush on Skybridge deck y=2.60m)
  addBox(18.6, 20.9, 2.60, 4.05, -23.5, -21.2, mats.crate, 'crate');

  // MID DOUBLE DOORS ("Двери на Миду") at z = -12.0
  addPanoramicWall(-8.0, -4.4, 0.0, 3.6, 8.8, -12.6, -11.4, {});
  addPanoramicWall(1.4, 4.5,   0.0, 3.6, 8.8, -12.6, -11.4, {});
  addBox(-4.4, 1.4, 3.45, 8.8, -12.6, -11.4, mats.glass, 'glass_wall', { onRadar: false, noShadow: true });
  addDoubleDoors(-1.5, -12.0, 0.0, 0, {
    id: 'mid_doors',
    openingWidth: 5.8,
    openingHeight: 3.45,
    wallDepth: 1.2
  });

  // =========================================================================
  // 6. ELEVATED BOMBSITE A (+2.60m), A-LONG RAMP, ELEVATOR & GOOSE ("Гусь")
  // =========================================================================
  addBox(15.0, 48.5, 0.0, 2.60, -48.5, -27.0, mats.tile, 'floor', { onRadar: false });
  addRamp(33.0, 48.5, -27.0, -14.0, 2.60, 0.0, 'z', mats.tile);
  addBox(31.8, 33.0, 0.0, 2.85, -27.0, -15.0, mats.trim, 'wall');
  addPanoramicWall(13.5, 15.5, 0.0, 4.2, 10.0, -48.5, -27.0, { graphicBase: true });

  // FIXED ELEVATOR CRATE ("Элеватор"): Moved completely OFF CT Spawn East Ramp (which ends at x=25.5)!
  // Now sits 100% flush on flat y=0.0m wet asphalt right against the A-Site cliff (z=-27.0) with ZERO floating gap!
  addBox(26.0, 28.6, 0.0, 1.50, -27.0, -24.5, mats.crate, 'crate');

  // Bombsite A Default & Triple Crates (flush on y = +2.60m platform; top crate strictly within base crate X bounds!)
  addBox(27.2, 30.0, 2.60, 4.30, -37.2, -34.4, mats.metalCrate, 'crate');
  addBox(30.0, 32.5, 2.60, 4.10, -37.2, -34.8, mats.crate, 'crate');
  addBox(27.5, 29.8, 4.30, 5.65, -36.9, -34.7, mats.crate, 'crate');
  addBox(35.8, 38.4, 2.60, 4.05, -32.8, -30.2, mats.crate, 'crate');
  addPanoramicWall(44.2, 48.5, 2.60, 5.4, 10.2, -38.5, -27.5, { graphicBase: true, neonMat: mats.neonAmber });

  // Grounded Tactical Armored Glass Cover Screen on Bombsite A platform (flat y = 2.60m)
  addGlassCoverObstacle(16.2, 19.6, 2.60, 1.65, -34.2, -33.94, mats.neonAmber);

  // =========================================================================
  // 7. UPPER B TUNNELS (+1.10m), LOWER B TUNNELS (-0.50m) & TUNNEL VAULT
  // =========================================================================
  addBox(-48.5, -25.0, 0.0, 1.10, -11.0, 18.0, mats.tile, 'floor', { onRadar: false });
  addPanoramicWall(-48.5, -40.5, 1.10, 4.5, 8.5, 17.2, 18.8, {});
  addPanoramicWall(-32.0, -25.0, 1.10, 4.5, 8.5, 17.2, 18.8, {});
  addBox(-40.5, -32.0, 4.6, 8.5, 17.2, 18.8, mats.wall, 'wall', { onRadar: false });

  // East Wall of Upper B Tunnels extended down to -0.60m so zero void gap occurs at transition to Lower B / B-Site!
  addBox(-26.2, -24.6, -0.60, 6.2, 4.2, 18.0, mats.tunnel, 'wall');
  addBox(-26.2, -24.6, -0.60, 6.2, -13.5, -4.2, mats.tunnel, 'wall');

  // Lower B Tunnel ("Тёмка") Corridor Walls + Damageable Glass Vault Ceiling
  addBox(-25.0, -10.0, -0.60, 5.2, 4.2, 5.8, mats.tunnel, 'wall');
  addBox(-25.0, -10.0, -0.60, 5.2, -5.8, -4.2, mats.tunnel, 'wall');
  addBox(-25.0, -8.5,  4.4, 5.2, -5.2, 5.2, mats.glass, 'ceiling', { onRadar: false, noShadow: true });

  // Upper B Tunnel Pillars & Crate Cover (grounded on y=1.10m)
  addBox(-38.2, -35.8, 1.10, 6.0, 7.2, 9.6, mats.tunnel, 'wall');
  addBox(-36.2, -33.8, 1.10, 6.0, -3.6, -1.2, mats.tunnel, 'wall');
  addBox(-47.8, -45.2, 1.10, 2.65, 1.5, 4.2, mats.crate, 'crate');

  // Upper B Tunnel North Choke & Ramp into Bombsite B
  addRamp(-41.5, -34.0, -15.5, -11.0, 0.0, 1.10, 'z', mats.tile);
  addPanoramicWall(-48.5, -41.5, 0.0, 4.6, 8.8, -15.5, -11.0, {});
  addPanoramicWall(-34.0, -17.5, 0.0, 4.6, 8.8, -15.5, -11.0, { graphicBase: true });
  addBox(-48.5, -25.0, 6.0, 6.5, -13.0, 18.0, mats.glass, 'ceiling', { onRadar: false, noShadow: true });

  // =========================================================================
  // 8. BOMBSITE B ("Плент Б"), B DOORS, B WINDOW, BACK PLAT & CLOSET
  // =========================================================================
  addPanoramicWall(-18.8, -17.0, 0.0, 3.8, 9.2, -20.0, -14.0, {});
  addPanoramicWall(-18.8, -17.0, 0.0, 3.8, 9.2, -32.5, -26.5, { graphicBase: true });
  addPanoramicWall(-18.8, -17.0, 0.0, 3.8, 9.2, -48.5, -38.5, {});
  addBox(-18.8, -17.0, 3.45, 9.2, -26.5, -20.0, mats.glass, 'glass_wall', { onRadar: false, noShadow: true });
  addDoubleDoors(-17.9, -23.25, 0.0, Math.PI * 0.5, {
    id: 'b_doors',
    openingWidth: 6.5,
    openingHeight: 3.45,
    wallDepth: 1.8
  });

  // B WINDOW ("Окно Б")
  addBox(-18.8, -17.0, 0.0, 0.98, -38.5, -32.5, mats.wallGraphic, 'window_sill');
  addBox(-18.8, -17.0, 3.25, 9.2, -38.5, -32.5, mats.glass, 'glass_wall', { onRadar: false, noShadow: true });
  addBox(-17.0, -15.2, 0.0, 0.52, -37.6, -33.4, mats.crate, 'step', { onRadar: false });
  addBox(-20.6, -18.8, 0.0, 0.52, -37.6, -33.4, mats.crate, 'step', { onRadar: false });

  // Outside B / CT-Mid Crate & Grounded Tactical Armored Glass Cover Screen (flat y = 0.0m, clear of waypoints)
  addBox(-10.5, -7.8, 0.0, 1.65, -30.5, -27.8, mats.crate, 'crate');
  addGlassCoverObstacle(-7.6, -4.4, 0.0, 1.62, -24.3, -24.04, mats.neonMagenta);

  // B-Site Raised Back Plat
  addBox(-48.5, -38.5, 0.0, 0.80, -48.5, -35.0, mats.tile, 'floor', { onRadar: false });
  addRamp(-45.5, -38.5, -35.0, -32.2, 0.80, 0.0, 'z', mats.tile);
  addBox(-45.2, -42.0, 0.80, 2.35, -43.8, -40.6, mats.crate, 'crate');

  // B-Site Central Plant Pillar & Double-Stack Crates
  addBox(-35.6, -32.4, 0.0, 1.80, -36.2, -33.0, mats.metalCrate, 'crate');
  addBox(-32.4, -29.8, 0.0, 1.50, -36.0, -33.4, mats.crate, 'crate');
  addBox(-35.3, -32.7, 1.80, 3.25, -35.9, -33.3, mats.crate, 'crate');

  // Grounded Cyber-Car on Bombsite B with glowing HDR headlights, volumetric cones & damageable glass cabin!
  addCyberCar(-47.4, -43.6, 0.0, -24.5, -18.5, -1);

  // =========================================================================
  // 9. WALL GRAFFITI MURALS, HDR NEON SIGNS ("ВЫВЕСКИ") & BOMBSITE DECALS
  // =========================================================================
  const addFloorDecal = (x, y, z, w, h) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mats.bombsiteDecal);
    m.position.set(x, y, z);
    m.rotation.x = -Math.PI / 2;
    mapGroup.add(m);
  };
  addFloorDecal(30.5, 2.63, -35.5, 14, 12);
  addFloorDecal(-34.0, 0.03, -35.0, 14, 12);

  // Goose & Bombsite A Murals
  addWallMural(40.5, 4.4, -48.42, 6.4, 3.8, 0, graf.goose);
  addWallMural(27.5, 4.3, -48.42, 6.2, 3.6, 0, graf.siteA);
  addWallMural(15.58, 4.3, -37.5, 6.8, 3.4, Math.PI / 2, graf.wildstyle);
  // Long A, Pit & Long House Murals (FIXED CT Cross sign mounted flush on A-Ramp retaining wall instead of floating!)
  addWallMural(27.58, 2.2, -3.5,  7.5, 3.2, Math.PI / 2, graf.wildstyle);
  addWallMural(31.72, 1.55, -21.0, 4.4, 2.3, -Math.PI / 2, graf.siteA);
  addWallMural(37.5,  1.8, 27.72, 6.4, 3.4, Math.PI, graf.cyberSkull);
  addWallMural(34.52, 2.1, 15.5,  5.6, 3.0, -Math.PI / 2, graf.cyberArrows);
  // T-Spawn, Suicide, Middle & Catwalk Murals
  addWallMural(-15.5, 4.0, 37.08, 7.6, 3.3, 0, graf.wildstyle);
  addWallMural(-4.42, 2.1, 28.5,  5.5, 2.8, Math.PI / 2, graf.cyberSkull);
  addWallMural(-7.92, 2.0, 12.0,  7.2, 3.1, Math.PI / 2, graf.wildstyle);
  addWallMural(-7.92, 2.0, -7.5,  5.2, 2.8, Math.PI / 2, graf.cyberArrows);
  addWallMural(11.34, 3.3, 0.5,   6.4, 2.9, -Math.PI / 2, graf.cyberSkull);
  addWallMural(9.0,   3.3, -11.72, 5.4, 2.8, 0, graf.cyberArrows);
  // CT Spawn & CT Mid Murals
  addWallMural(14.5,  0.2, -15.72, 6.2, 2.4, Math.PI, graf.wildstyle);
  addWallMural(-7.5,  2.0, -48.42, 7.8, 3.4, 0, graf.wildstyle);
  addWallMural(-16.92, 2.1, -17.0, 4.4, 2.8, Math.PI / 2, graf.siteB);
  // Upper/Lower B Tunnels & Bombsite B Murals
  addWallMural(-26.28, 3.1, 11.0, 6.2, 3.0, -Math.PI / 2, graf.cyberSkull);
  addWallMural(-17.5,  1.6, -4.12, 5.6, 2.4, 0, graf.wildstyle);
  addWallMural(-34.0,  2.1, -48.42, 6.8, 3.6, 0, graf.siteB);
  addWallMural(-26.0,  2.1, -15.58, 6.0, 3.0, Math.PI, graf.cyberSkull);

  // Glowing HDR Neon Signs ("Вывески") positioned above wet roads for dramatic Bloom + Planar Reflections!
  addNeonSign(27.62, 5.4, -3.5,   5.4, 1.55, Math.PI / 2,  'LONG A',      'SECTOR 01 // HIGHWAY', '#00f0ff', '#ff208c');
  addNeonSign(-7.88, 5.2, 4.5,    5.2, 1.50, Math.PI / 2,  'MID-LINK',    '24H CYBER PLAZA',      '#00f0ff', '#ffaa38');
  addNeonSign(9.0,   5.8, -11.68, 4.8, 1.45, 0,            'SHORT A >>',  'SKYBRIDGE ACCESS',     '#ffaa38', '#00f0ff');
  addNeonSign(-5.0,  5.2, -48.38, 6.0, 1.65, 0,            'DUST METRO',  'CT CENTRAL TRANSIT',   '#00f0ff', '#ff208c');
  addNeonSign(-16.88, 5.2, -29.2, 4.6, 1.40, Math.PI / 2,  '<< SITE B',   'ARMORED VAULT',        '#ff208c', '#b8ff00');
  addNeonSign(-33.5, 5.2, -48.38, 5.6, 1.60, 0,            'SECTOR B',    'RESTRICTED ZONE',      '#ff208c', '#00f0ff');
  addNeonSign(33.5,  6.4, -48.38, 5.6, 1.60, 0,            'SECTOR A',    'GOOSE TERMINAL',       '#ffaa38', '#00f0ff');
  addNeonSign(-15.5, 6.2, 37.14,  5.4, 1.50, 0,            'T-DISTRICT',  'LEVEL +2.2 // 1337',   '#ff208c', '#ffaa38');
  addNeonSign(28.5,  5.5, 8.12,   4.8, 1.38, Math.PI,      'CARGO GATE',  'LONG DOORS PORTAL',    '#ffaa38', '#00f0ff');

  // =========================================================================
  // 10. VOLUMETRIC RAIN-LIT STREETLAMPS & CEILING SPOTLIGHTS
  // =========================================================================
  // Warm golden-amber sodium streetlamps + cool cyan accent lamps create filmic warm/cold contrast in the rain!
  // (Kept to 6 key PointLights for silky-smooth PBR performance on desktop & mobile while ALL 14 lamps have volumetric rain cones!)
  addStreetLamp(-7.7,  0.0,  6.2,   1,  0, { height: 6.4, armLen: 1.8, color: 0xffaa48, coneRadius: 3.6, lightIntensity: 36, lightDistance: 28 });
  addStreetLamp(-7.7,  0.0, -7.2,   1,  0, { height: 6.4, armLen: 1.8, color: 0xff9e3c, coneRadius: 3.6, withPointLight: false });
  addStreetLamp(11.1,  0.0, 18.8,  -1,  0, { height: 6.2, armLen: 1.6, color: 0xffae52, coneRadius: 3.4, withPointLight: false });
  addStreetLamp(27.8,  0.0, -4.5,   1,  0, { height: 6.6, armLen: 2.0, color: 0xffa642, coneRadius: 3.8, lightIntensity: 38, lightDistance: 30 });
  addStreetLamp(48.1,  0.0,  3.5,  -1,  0, { height: 6.6, armLen: 2.0, color: 0xffae50, coneRadius: 3.7, withPointLight: false });
  addStreetLamp(27.8,  0.0, -14.8,  1,  0, { height: 6.4, armLen: 1.6, color: 0xffaa48, coneRadius: 3.5, withPointLight: false });
  addStreetLamp(-4.5,  0.0, -48.1,  0,  1, { height: 6.6, armLen: 2.0, color: 0xffaa48, coneRadius: 3.8, lightIntensity: 34, lightDistance: 28 });
  addStreetLamp(-16.6, 0.0, -29.0,  1,  0, { height: 6.2, armLen: 1.6, color: 0x5ee4ff, coneRadius: 3.3, withPointLight: false });
  addStreetLamp(33.5,  2.6, -48.1,  0,  1, { height: 6.2, armLen: 1.9, color: 0xffae52, coneRadius: 3.6, lightIntensity: 34, lightDistance: 28 });
  addStreetLamp(43.8,  2.6, -34.0, -1,  0, { height: 6.0, armLen: 1.6, color: 0xffa23e, coneRadius: 3.4, withPointLight: false });
  addStreetLamp(-30.0, 0.0, -48.1,  0,  1, { height: 6.5, armLen: 1.9, color: 0xffaa48, coneRadius: 3.7, lightIntensity: 34, lightDistance: 28 });
  addStreetLamp(-42.5, 0.0, -15.8,  0, -1, { height: 6.0, armLen: 1.5, color: 0x56e0ff, coneRadius: 3.3, withPointLight: false });
  addStreetLamp(-10.0, 2.2,  48.8,  0, -1, { height: 6.0, armLen: 1.8, color: 0xffae52, coneRadius: 3.5, withPointLight: false });
  // Sunken CT Spawn Underpass ceiling spotlight mounted under Short A Skybridge (shining down into CT Spawn!)
  addStreetLamp(15.5, -1.6, -21.5,  0,  0, { height: 3.82, armLen: 0, color: 0x70e8ff, coneRadius: 3.1, coneOpacity: 0.19, ceilingMount: true, lightIntensity: 26, lightDistance: 20 });

  // =========================================================================
  // 11. PLANAR REFLECTIONS ON WET ASPHALT ROADS (REFLECTS PLAYERS, WALLS & SIGNS)
  // =========================================================================
  const isMobile = typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
  const reflRes = isMobile ? 320 : 448;

  // Main ground-level wet road reflector built from the exact 10 flat y=0.0 strips (never covers sunken CT/Pit/Lower B!)
  const mainRoadGeo = createMergedHorizontalRectsGeometry(flatRoadRects, 0.0);
  const mainRoadReflector = new WetRoadReflector(mainRoadGeo, {
    textureWidth: reflRes,
    textureHeight: reflRes,
    puddleMaskMap: mats.asphaltPbr.puddleMaskMap,
    normalMap: mats.asphaltPbr.normalMap,
    tileMeters: 6.0,
    reflectionBoost: 0.90,
    minCameraY: -0.35,
    frameSkip: 2,
    frameOffset: 0,
    fogColor: 0x7d92a7,
    fogNear: 56.0,
    fogFar: 215.0
  });
  mainRoadReflector.position.y = 0.016;
  mainRoadReflector.matrixAutoUpdate = false;
  mainRoadReflector.updateMatrix();
  mapGroup.add(mainRoadReflector);
  world.reflectors.push(mainRoadReflector);

  // Elevated Bombsite A wet deck planar reflector (staggered frameOffset=1 so BOTH reflectors NEVER render on the same frame!)
  const siteAGeo = createMergedHorizontalRectsGeometry([[15.2, 48.3, -48.3, -27.2]], 0.0);
  const siteAReflector = new WetRoadReflector(siteAGeo, {
    textureWidth: isMobile ? 256 : 384,
    textureHeight: isMobile ? 256 : 384,
    puddleMaskMap: mats.asphaltPbr.puddleMaskMap,
    normalMap: mats.asphaltPbr.normalMap,
    tileMeters: 5.0,
    reflectionBoost: 0.74,
    minCameraY: 1.5,
    frameSkip: 2,
    frameOffset: 1,
    activeBounds: { minX: 4, maxX: 52, minZ: -52, maxZ: -10 },
    fogColor: 0x7d92a7,
    fogNear: 50.0,
    fogFar: 195.0
  });
  siteAReflector.position.y = 2.616;
  siteAReflector.matrixAutoUpdate = false;
  siteAReflector.updateMatrix();
  mapGroup.add(siteAReflector);
  world.reflectors.push(siteAReflector);

  // =========================================================================
  // 12. FUTURISTIC OVERCAST DAYTIME CYBER-METROPOLIS SKYLINE! (Batched into 3 draw calls!)
  // =========================================================================
  const rng = makeRng(77112);
  const towerTex = createWadTexture(64, 128, (ctx, w, h) => {
    ctx.fillStyle = '#384659';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#4c5d73';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);
    const winColors = ['#8ed8f8', '#c6d8e8', '#ffcf78', '#5cc8ff', '#4b5c72'];
    for (let y = 6; y < h - 6; y += 6) {
      for (let x = 5; x < w - 5; x += 7) {
        const pick = rng();
        ctx.fillStyle = pick > 0.45 ? winColors[Math.floor(rng() * 4)] : '#2a3545';
        ctx.fillRect(x, y, 4, 3);
      }
    }
  }, 1, 2);

  const towerMat = new THREE.MeshStandardMaterial({ map: towerTex, roughness: 0.55, metalness: 0.25 });
  const spireMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x00f0ff).multiplyScalar(1.9), toneMapped: false });
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff208c).multiplyScalar(1.8), side: THREE.DoubleSide, toneMapped: false });

  const skyscrapers = [
    [-68, -66, 14, 58], [-32, -74, 16, 72], [8, -78, 18, 84], [46, -70, 15, 64], [74, -56, 14, 60],
    [76, -16, 16, 76], [72, 22, 15, 68], [68, 62, 16, 62],
    [32, 74, 17, 70], [-6, 78, 19, 82], [-42, 72, 15, 64], [-72, 56, 14, 58],
    [-76, 14, 16, 74], [-74, -26, 15, 66],
    [-98, -95, 22, 105], [96, -92, 24, 112], [98, 92, 22, 98], [-96, 94, 22, 102]
  ];

  for (const [tx, tz, width, height] of skyscrapers) {
    const base = -22;
    const hTotal = height - base;
    const bldgGeo = new THREE.BoxGeometry(width, hTotal, width);
    bldgGeo.translate(tx, base + hTotal / 2, tz);
    pushStaticGeo(bldgGeo, towerMat, false, false);

    const capGeo = new THREE.BoxGeometry(width + 0.8, 0.9, width + 0.8);
    capGeo.translate(tx, height + 0.45, tz);
    pushStaticGeo(capGeo, spireMat, false, false);

    const spireGeo = new THREE.CylinderGeometry(0.18, 0.45, 11, 6);
    spireGeo.translate(tx, height + 5.5, tz);
    pushStaticGeo(spireGeo, spireMat, false, false);
  }

  const skybridgeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x00e5ff).multiplyScalar(1.4), transparent: true, opacity: 0.48, toneMapped: false });
  const bridges = [
    [0, 26, -74, 150, 2.2, 3.5],
    [0, 32, 74, 150, 2.2, 3.5],
    [74, 22, 0, 3.5, 2.2, 140],
    [-74, 28, 0, 3.5, 2.2, 140]
  ];
  for (const [bx, by, bz, bw, bh, bd] of bridges) {
    const brGeo = new THREE.BoxGeometry(bw, bh, bd);
    brGeo.translate(bx, by, bz);
    pushStaticGeo(brGeo, skybridgeMat, false, false);
  }

  const halo = new THREE.Mesh(new THREE.TorusGeometry(92, 1.15, 8, 44), ringMat);
  halo.position.set(0, 36, -65);
  halo.rotation.x = 0.42;
  halo.matrixAutoUpdate = false;
  halo.updateMatrix();
  mapGroup.add(halo);

  // Merge all ~600+ static map boxes, mullions, walls, neon strips, lamp poles & skyscrapers into ~18 GPU draw calls!
  flushStaticBatches();

  // =========================================================================
  // 13. OVERCAST RAINY DAYTIME LIGHTING, STORM CLOUDS, LIGHTNING & 3D RAIN
  // =========================================================================
  // Bright overcast stormy daylight sky & misty horizon (crystal-clear combat visibility + moody rainy storm clouds!)
  scene.background = new THREE.Color(0x7d92a7);
  scene.fog = new THREE.Fog(0x7d92a7, 62, 232);

  // Strong, balanced overcast daylight radiosity so every corridor, shadow & player silhouette is effortlessly readable
  const ambient = new THREE.AmbientLight(0xdce8f4, 1.38);
  scene.add(ambient);

  const hemi = new THREE.HemisphereLight(0xd8e8f8, 0x5c6878, 1.15);
  scene.add(hemi);

  // Diffused warm-white daylight breaking through storm clouds with soft PCFSoftShadowMap shadows
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.55);
  sun.position.set(34, 68, 28);
  sun.castShadow = true;
  sun.shadow.mapSize.width = isMobile ? 1024 : 1536;
  sun.shadow.mapSize.height = isMobile ? 1024 : 1536;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 175;
  const d = 58;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  world.sun = sun;

  // Procedural Overcast Storm Sky Dome + 3D Drifting Storm Clouds + Periodic Forked Sky Lightning!
  world.stormSky = createStormSkyAndClouds(scene);
  world.lightningSystem = createLightningSystem(scene, world.stormSky);

  // 3D Falling Rain streaks surrounding camera (auto-scalable count via Performance Governor!)
  world.rainSystem = createRainSystem(scene, isMobile ? 800 : 1250);

  // Validate that zero containers, crates, cars, or glass obstacles sit on ramps or float above ground
  validateObstaclePlacement();
  if (world.placementWarnings.length > 0) {
    console.warn('[Dust2 Placement Audit]', world.placementWarnings);
  }

  return world;
}

// Conservative Tactical Sector Visibility Table (PVS) for de_dust2:
// Hides occluded far-sector glass panes, volumetric cones, neon signs & doors behind solid walls (~35-55% fewer draws, ZERO popping!)
const DUST2_PVS_TABLE = {
  aerial:    new Set(['t_spawn', 'long_a', 'site_a', 'ct_spawn', 'short_a', 'mid', 'tunnels_b', 'site_b']),
  t_spawn:   new Set(['t_spawn', 'mid', 'long_a', 'tunnels_b', 'short_a']),
  long_a:    new Set(['long_a', 'site_a', 't_spawn', 'short_a', 'ct_spawn', 'mid']),
  site_a:    new Set(['site_a', 'long_a', 'short_a', 'ct_spawn', 'mid']),
  ct_spawn:  new Set(['ct_spawn', 'mid', 'site_a', 'short_a', 'long_a', 'site_b']),
  short_a:   new Set(['short_a', 'mid', 'site_a', 'ct_spawn', 'long_a', 't_spawn']),
  mid:       new Set(['mid', 't_spawn', 'short_a', 'ct_spawn', 'site_b', 'tunnels_b', 'site_a']),
  tunnels_b: new Set(['tunnels_b', 'site_b', 't_spawn', 'mid']),
  site_b:    new Set(['site_b', 'tunnels_b', 'mid', 'ct_spawn'])
};

export function updateDust2PvsCulling(world, camera) {
  if (!world || !world.pvsGroups || !camera) return;
  const cx = camera.position.x;
  const cy = camera.position.y;
  const cz = camera.position.z;

  let zone = 'mid';
  if (cy > 8.5) {
    zone = 'aerial';
  } else if (cz > 24) {
    zone = 't_spawn';
  } else if (cx < -12) {
    zone = cz < -14 ? 'site_b' : 'tunnels_b';
  } else if (cx > 19 && cz >= -16) {
    zone = 'long_a';
  } else if (cx > 12 && cz < -16 && cy >= 2.2) {
    zone = 'site_a';
  } else if (cx >= 2 && cz < -14 && cy < 2.2) {
    zone = 'ct_spawn';
  } else if (cx >= 4 && cx <= 23 && cz >= -28 && cz <= 12 && cy >= 2.0) {
    zone = 'short_a';
  }

  if (world.activePvsZone === zone) return;
  world.activePvsZone = zone;
  const visibleSet = DUST2_PVS_TABLE[zone] || DUST2_PVS_TABLE.aerial;

  for (const [zKey, objs] of Object.entries(world.pvsGroups)) {
    const show = visibleSet.has(zKey);
    for (let i = 0; i < objs.length; i++) {
      objs[i].visible = show;
    }
  }
}

// Per-frame atmospheric animation (PVS culling, rain, drifting storm clouds, periodic sky lightning, volumetric beams, puddle ripples)
export function updateDust2Atmosphere(world, camera, dt, timeSec = 0, onThunder = null) {
  if (!world) return;
  if (camera) {
    updateDust2PvsCulling(world, camera);
  }
  if (world.rainSystem && camera) {
    world.rainSystem.update(camera, dt);
  }
  let flashLevel = 0;
  if (world.lightningSystem) {
    flashLevel = world.lightningSystem.update(dt, onThunder);
  }
  if (world.stormSky) {
    world.stormSky.update(dt, timeSec, flashLevel);
  }
  if (world.volumetricMaterials) {
    for (const mat of world.volumetricMaterials) {
      if (mat.uniforms?.uTime) mat.uniforms.uTime.value = timeSec;
    }
  }
  if (world.reflectors) {
    for (const refl of world.reflectors) {
      if (refl.material?.uniforms?.uTime) refl.material.uniforms.uTime.value = timeSec;
    }
  }
}

// =========================================================================
// 14. AUTOMATIC DUAL-SENSOR FUTURISTIC DOORS: PROXIMITY, FX & COLLIDERS
// =========================================================================
const DOOR_OPEN_RADIUS = 7.6;   // Triggers well in advance (~1.25s ahead at sprint speed)
const DOOR_CLOSE_RADIUS = 8.6;  // Hysteresis margin so doors never chatter on boundary
const DOOR_HOLD_SEC = 0.85;     // Hold open briefly after everyone exits sensor zone
const COLOR_STANDBY_AMBER = new THREE.Color(0xff9c2a).multiplyScalar(1.9);
const COLOR_ACTIVE_CYAN = new THREE.Color(0x00f0ff).multiplyScalar(1.9);

function easeOutCubic(t) {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutCubic(t) {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function setDoorSolidFromLocalBox(solid, cx, floorY, cz, rotY, lxMin, lxMax, lyMin, lyMax, lzMin, lzMax) {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const x0 = cx + c * lxMin + s * lzMin;
  const x1 = cx + c * lxMin + s * lzMax;
  const x2 = cx + c * lxMax + s * lzMin;
  const x3 = cx + c * lxMax + s * lzMax;

  const z0 = cz - s * lxMin + c * lzMin;
  const z1 = cz - s * lxMin + c * lzMax;
  const z2 = cz - s * lxMax + c * lzMin;
  const z3 = cz - s * lxMax + c * lzMax;

  solid.minX = Math.min(x0, x1, x2, x3);
  solid.maxX = Math.max(x0, x1, x2, x3);
  solid.minY = floorY + lyMin;
  solid.maxY = floorY + lyMax;
  solid.minZ = Math.min(z0, z1, z2, z3);
  solid.maxZ = Math.max(z0, z1, z2, z3);
}

function syncDoorPoseAndColliders(door, easedOpen) {
  door.easedOpen = easedOpen;
  const slide = easedOpen * door.maxSlide;

  const leftGroupX = door.leftLeaf.baseX - slide;
  const rightGroupX = door.rightLeaf.baseX + slide;
  door.leftLeaf.group.position.x = leftGroupX;
  door.rightLeaf.group.position.x = rightGroupX;

  const halfW = door.leafW * 0.5;
  const halfT = door.leafT * 0.5;

  setDoorSolidFromLocalBox(
    door.leftSolid,
    door.cx, door.floorY, door.cz, door.rotY,
    leftGroupX - 0.02 - halfW,
    leftGroupX - 0.02 + halfW,
    0,
    door.leafH,
    -halfT,
    halfT
  );

  setDoorSolidFromLocalBox(
    door.rightSolid,
    door.cx, door.floorY, door.cz, door.rotY,
    rightGroupX + 0.02 - halfW,
    rightGroupX + 0.02 + halfW,
    0,
    door.leafH,
    -halfT,
    halfT
  );
}

export function resetDust2Doors(world) {
  if (!world || !world.doors) return;
  for (const door of world.doors) {
    door.openProgress = 0;
    door.targetOpen = 0;
    door.holdTimer = 0;
    door.lightMix = 0;
    door.scanTimer = 0;
    door.isTriggered = false;
    door.wasMovingOpen = false;
    door.wasMovingClose = false;
    door.ledMat.color.copy(COLOR_STANDBY_AMBER);
    door.ledGlowMat.color.copy(COLOR_STANDBY_AMBER);
    door.ledGlowMat.opacity = 0.28;
    door.holoCurtain.visible = false;
    door.scanBeamUp.visible = false;
    door.scanBeamDown.visible = false;
    door.floorPulseMat.opacity = 0;
    for (const jh of door.jambHolos) jh.visible = false;
    syncDoorPoseAndColliders(door, 0);
  }
}

export function updateDust2Doors(world, entities, dt, timeSec = 0, onDoorSound = null) {
  if (!world || !world.doors || world.doors.length === 0) return;

  for (const door of world.doors) {
    const cosR = Math.cos(door.rotY);
    const sinR = Math.sin(door.rotY);
    const radiusThreshold = door.isTriggered ? DOOR_CLOSE_RADIUS : DOOR_OPEN_RADIUS;
    const maxLateral = door.openingWidth * 0.5 + 2.4;

    let detected = false;

    if (entities && entities.length > 0) {
      for (const ent of entities) {
        if (!ent || !ent.alive || (ent.hp !== undefined && ent.hp <= 0)) continue;

        // Vertical floor check so elevated Catwalk / Skybridge players don't trigger ground-level doors
        const relY = ent.y - door.floorY;
        const maxJumpY = ent.onGround === false ? 2.45 : 1.45;
        if (relY > maxJumpY || relY < -1.85) continue;

        const dx = ent.x - door.cx;
        const dz = ent.z - door.cz;

        // Symmetric dual-sided local coordinates (+localPerp = front sensor, -localPerp = back sensor)
        const localAlong = cosR * dx - sinR * dz;
        const localPerp = sinR * dx + cosR * dz;

        // Anti-pinch safety directly inside threshold
        if (Math.abs(localPerp) < 1.45 && Math.abs(localAlong) < door.clearWidth * 0.5 + 0.5) {
          detected = true;
          break;
        }

        // Dual-sided proximity sensor cone from EITHER side of the doorway
        const dist2D = Math.hypot(localAlong, localPerp);
        if (dist2D <= radiusThreshold && Math.abs(localAlong) <= maxLateral) {
          detected = true;
          break;
        }
      }
    }

    if (detected) {
      if (!door.isTriggered) {
        door.isTriggered = true;
        if (door.openProgress < 0.85) {
          door.scanTimer = 0.34;
        }
      }
      door.holdTimer = DOOR_HOLD_SEC;
      door.targetOpen = 1;
    } else {
      if (door.holdTimer > 0) {
        door.holdTimer = Math.max(0, door.holdTimer - dt);
        door.targetOpen = 1;
      } else {
        door.isTriggered = false;
        door.targetOpen = 0;
      }
    }

    // Trigger spatial sci-fi sound once per opening / closing transition
    if (door.targetOpen === 1 && door.openProgress < 0.96 && !door.wasMovingOpen) {
      door.wasMovingOpen = true;
      door.wasMovingClose = false;
      if (onDoorSound) {
        onDoorSound(true, { x: door.cx, y: door.floorY + 1.6, z: door.cz });
      }
    } else if (door.targetOpen === 0 && door.openProgress > 0.04 && !door.wasMovingClose) {
      door.wasMovingClose = true;
      door.wasMovingOpen = false;
      if (onDoorSound) {
        onDoorSound(false, { x: door.cx, y: door.floorY + 1.6, z: door.cz });
      }
    }

    if (door.openProgress >= 0.999) door.wasMovingOpen = false;
    if (door.openProgress <= 0.001) door.wasMovingClose = false;

    // Advance sliding door kinematics (~0.58s brisk futuristic open, ~0.76s smooth seal close)
    const prevProgress = door.openProgress;
    if (door.openProgress < door.targetOpen) {
      door.openProgress = Math.min(1, door.openProgress + dt / 0.58);
    } else if (door.openProgress > door.targetOpen) {
      door.openProgress = Math.max(0, door.openProgress - dt / 0.76);
    }

    const eased = door.targetOpen === 1
      ? easeOutCubic(door.openProgress)
      : easeInOutCubic(door.openProgress);

    if (Math.abs(door.openProgress - prevProgress) > 1e-5) {
      syncDoorPoseAndColliders(door, eased);
    }

    // Smooth Amber -> Neon Cyan LED color & glow transition
    const desiredLight = (door.targetOpen === 1 || door.openProgress > 0.12) ? 1 : 0;
    door.lightMix += (desiredLight - door.lightMix) * Math.min(1, dt * 9.5);
    door.ledMat.color.lerpColors(COLOR_STANDBY_AMBER, COLOR_ACTIVE_CYAN, door.lightMix);
    door.ledGlowMat.color.copy(door.ledMat.color);
    const idlePulse = 0.24 + 0.07 * Math.sin(timeSec * 3.4 + door.cx);
    door.ledGlowMat.opacity = idlePulse + door.lightMix * 0.24;

    // Futuristic Effect 1: Twin Laser Unlock Scan Beams & Dual-Sided Floor Sensor Ripple
    if (door.scanTimer > 0) {
      door.scanTimer = Math.max(0, door.scanTimer - dt);
      const scanNorm = 1 - door.scanTimer / 0.34;
      const fade = Math.sin(scanNorm * Math.PI);
      const midY = door.clearHeight * 0.5;
      const spreadY = scanNorm * (door.clearHeight * 0.48);

      door.scanBeamUp.visible = true;
      door.scanBeamDown.visible = true;
      door.scanBeamUp.position.set(0, midY + spreadY, 0);
      door.scanBeamDown.position.set(0, midY - spreadY, 0);
      door.scanBeamMat.opacity = 0.88 * fade;

      door.floorPulseMat.opacity = 0.68 * (1 - scanNorm);
      for (const fp of door.floorPulses) {
        fp.mesh.visible = true;
        fp.mesh.position.z = fp.baseZ + fp.faceDir * scanNorm * 0.95;
        fp.mesh.scale.set(1 + scanNorm * 0.18, 1 + scanNorm * 2.4, 1);
      }
    } else {
      door.scanBeamUp.visible = false;
      door.scanBeamDown.visible = false;
      door.floorPulseMat.opacity = 0;
      for (const fp of door.floorPulses) {
        fp.mesh.visible = false;
      }
    }

    // Futuristic Effect 2: Scrolling Holographic Energy Curtain dissolving as leaves part
    if (eased > 0.008 && eased < 0.97) {
      door.holoCurtain.visible = true;
      door.holoTex.offset.y = (timeSec * 0.85) % 1;
      const curtainAlpha = Math.sin(eased * Math.PI) * (1 - eased * 0.42) * 0.58;
      door.holoCurtainMat.opacity = Math.max(0, curtainAlpha);
    } else {
      door.holoCurtain.visible = false;
    }

    // Futuristic Effect 3: Translucent Neon Cyan Inner Jamb Holograms while passage is open
    if (eased > 0.25) {
      const holoAlpha = ((eased - 0.25) / 0.75) * (0.36 + 0.08 * Math.sin(timeSec * 5.2));
      door.jambHoloMat.opacity = holoAlpha;
      door.holoTex.offset.y = (timeSec * 0.45) % 1;
      for (const jh of door.jambHolos) jh.visible = true;
    } else {
      for (const jh of door.jambHolos) jh.visible = false;
    }
  }
}

// Canonical CS 1.2 de_dust2 Tactical Callout Lookup for HUD Radar
export function getDust2Callout(x, y, z) {
  if (z >= 36 && x >= -34 && x <= 15) return 'База Т (T-Spawn)';
  if (z >= 19 && z < 37 && x >= -5 && x <= 2) return 'Суицид (Suicide)';
  if (x > 14 && z >= 34) return 'Т-Рампа (T-Ramp)';
  if (x < -25 && z >= 18) return 'Перед туннелем (Outside B)';
  if (x >= 38 && z <= -38 && y > 1.5) return 'Гусь (Goose)';
  if (x >= 15 && z <= -27 && y > 1.5) return 'Плент А (Bombsite A)';
  if (x < -18 && z < -15) return 'Плент Б (Bombsite B)';
  if (x >= 35.5 && z >= 8 && z <= 29) return 'Яма (Pit)';
  if (x >= 19.5 && x < 36 && z >= 8 && z <= 23) return 'Коробка (Long Doors)';
  if (x >= 19 && z > 23 && z < 37) return 'Перед Длиной (Outside Long)';
  if (x >= 25.2 && z >= -27 && z < 8) return 'Длина А (Long A)';
  if (x >= 4.2 && x <= 22 && z >= -27 && z <= -5 && y > 1.3) return 'Зига / Шорт (Short A)';
  if (x >= 4.2 && x <= 12 && z > -5 && z <= 17 && y > 0.8) return 'Парапет (Catwalk)';
  if (x >= 3.5 && x <= 25.5 && z >= -27 && z <= -16 && y < -0.3) return 'База КТ (CT-Spawn)';
  if (x < -24.5 && z >= -15 && z < 18) return 'Верхний туннель (Upper B)';
  if (x >= -25 && x <= -8 && z >= -5 && z <= 5) return 'Тёмка (Lower B Tunnel)';
  if (x >= -18 && x <= 4.5 && z < -12) return 'КТ-Мид (CT Mid)';
  if (x >= -9 && x <= 8 && z >= -12 && z <= 25) return 'Мид (Middle)';
  return 'Сектор Dust2 (Outside)';
}
