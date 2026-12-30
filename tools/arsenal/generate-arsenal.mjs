#!/usr/bin/env node
// Modular 3D Arsenal .glb Generator Pipeline
// Reads assets/arsenal/manifest.json, assembles beveled/chamfered weapons with articulated movable nodes
// and attachment sockets/slots using shared PBR materials & modules, and exports binary glTF 2.0 (.glb).
// Conventions: meters, forward = -Z, up = +Y, right = +X, pivot = (0, 0, 0).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { createMaterialPalette } from './lib/materials.mjs';
import {
  NameRegistry,
  makeBeveledBoxGeo,
  makeBeveledTubeGeo,
  addMesh,
  buildPicatinnyRail,
  buildBarrelAssembly,
  buildPistolGrip,
  buildTriggerAssembly,
  buildSafetySelector,
  buildMagazineModule,
  buildIronSights,
  buildScopeAssembly,
  buildStockAssembly,
  buildFoldedBipod,
  buildSocketsAndSlots
} from './lib/modules.mjs';

// Minimal standard FileReader shim so Three.js GLTFExporter works cleanly in headless Node.js 22
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class NodeFileReader {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buf) => {
        this.result = buf;
        if (typeof this.onloadend === 'function') this.onloadend({ target: this });
        else if (typeof this.onload === 'function') this.onload({ target: this });
      });
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((buf) => {
        const mime = blob.type || 'application/octet-stream';
        this.result = `data:${mime};base64,${Buffer.from(buf).toString('base64')}`;
        if (typeof this.onloadend === 'function') this.onloadend({ target: this });
        else if (typeof this.onload === 'function') this.onload({ target: this });
      });
    }
  };
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const MANIFEST_PATH = path.join(REPO_ROOT, 'assets', 'arsenal', 'manifest.json');

function countTriangles(root) {
  let tris = 0;
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const g = obj.geometry;
    if (g.index) {
      tris += g.index.count / 3;
    } else if (g.attributes?.position) {
      tris += g.attributes.position.count / 3;
    }
  });
  return Math.round(tris);
}

// ============================================================================
// CATEGORY ASSEMBLERS (REUSING SHARED BEVELED MODULES & PBR PALETTES)
// ============================================================================
function buildPistol(root, rec, names, mats, entry) {
  const s = entry.spec || {};
  const slideLen = s.slideLen || 0.20;
  const slideH = s.slideH || 0.034;
  const slideW = s.slideW || 0.032;
  const gripAngle = s.gripAngle ?? -0.22;
  const frameLen = slideLen * 0.94;
  const frameZ = -frameLen * 0.42;

  // Lower frame & beveled dust cover
  addMesh(rec, names, 'frame_lower', makeBeveledBoxGeo(slideW * 0.96, 0.020, frameLen, 0.0028), mats.furniture, [0, -0.006, frameZ]);
  addMesh(rec, names, 'beavertail', makeBeveledBoxGeo(slideW * 0.78, 0.014, 0.034, 0.002), mats.furniture, [0, -0.003, 0.014]);
  if (s.hasUnderRail) {
    buildPicatinnyRail(rec, names, mats.accent, { y: -0.018, zCenter: frameZ - frameLen * 0.24, length: 0.064, width: 0.019, height: 0.006, rotZ: Math.PI });
  }
  if (s.hasTopRail) {
    buildPicatinnyRail(rec, names, mats.accent, { y: slideH * 0.5 + 0.022, zCenter: frameZ - 0.035, length: 0.11, width: 0.020, height: 0.006 });
  }
  if (s.hasHammer) {
    addMesh(rec, names, 'hammer_spur', makeBeveledBoxGeo(0.009, 0.016, 0.015, 0.0018), mats.accent, [0, 0.014, 0.020], [-0.45, 0, 0]);
  }

  // Ergonomic grip
  buildPistolGrip(rec, names, mats, {
    y: -0.055,
    z: 0.008,
    width: slideW * 0.96,
    height: s.heavyFrame ? 0.112 : 0.098,
    depth: s.heavyFrame ? 0.050 : 0.043,
    angleX: gripAngle
  });

  // Inner barrel + optional suppressor / exposed Beretta muzzle
  const barrelTipStart = frameZ - frameLen * 0.44;
  buildBarrelAssembly(rec, names, mats, {
    y: 0.018,
    zStart: barrelTipStart + 0.035,
    barrelLen: 0.042 + (s.exposedBarrel || 0),
    radius: s.heavyFrame ? 0.0092 : 0.0072,
    suppressorLen: s.suppressorLen || 0
  });

  // Articulated reciprocating slide (node_bolt_slide) with chamfered top, serrations & ejection cutout
  const slideNode = new THREE.Group();
  slideNode.name = 'node_bolt_slide';
  slideNode.position.set(0, 0.018, -slideLen * 0.40);
  addMesh(slideNode, names, 'slide_body', makeBeveledBoxGeo(slideW, slideH, slideLen, 0.0038), mats.receiver, [0, 0, 0]);
  // Ejection port recess on right side
  addMesh(slideNode, names, 'slide_eject_recess', new THREE.BoxGeometry(0.003, slideH * 0.42, 0.036), mats.bore, [slideW * 0.49, 0.004, 0.008]);
  // Rear cocking serrations (5 low-poly ribs on each side)
  const ribGeo = new THREE.BoxGeometry(0.0025, slideH * 0.62, 0.003);
  for (let i = 0; i < 5; i++) {
    const rz = slideLen * 0.30 + i * 0.007;
    addMesh(slideNode, names, 'serration_l', ribGeo, mats.accent, [-slideW * 0.50, 0, rz]);
    addMesh(slideNode, names, 'serration_r', ribGeo, mats.accent, [slideW * 0.50, 0, rz]);
  }
  // Front & rear pistol iron sights mounted on slide
  addMesh(slideNode, names, 'sight_rear', makeBeveledBoxGeo(0.016, 0.007, 0.009, 0.001), mats.accent, [0, slideH * 0.5 + 0.002, slideLen * 0.43]);
  addMesh(slideNode, names, 'sight_front', makeBeveledBoxGeo(0.005, 0.007, 0.010, 0.001), mats.accent, [0, slideH * 0.5 + 0.002, -slideLen * 0.45]);
  root.add(slideNode);

  // Articulated magazine, trigger & safety lever
  buildMagazineModule(root, names, mats, 'pistol', { gripAngle });
  buildTriggerAssembly(rec, root, names, mats, { y: -0.022, z: -0.044, guardLen: 0.052 });
  buildSafetySelector(root, names, mats, { x: slideW * 0.52, y: 0.003, z: -0.012, leverLen: 0.022 });
}

function buildShotgun(root, rec, names, mats, entry) {
  const s = entry.spec || {};
  const recLen = s.recLen || 0.28;
  const barrelLen = s.barrelLen || 0.48;
  const tubeLen = s.tubeLen || 0.44;
  const recZ = -recLen * 0.32;
  const recFrontZ = recZ - recLen * 0.5;

  // Chamfered shotgun receiver + ejection recess
  addMesh(rec, names, 'receiver_body', makeBeveledBoxGeo(0.048, 0.072, recLen, 0.005), mats.receiver, [0, 0.006, recZ]);
  addMesh(rec, names, 'eject_port', new THREE.BoxGeometry(0.003, 0.022, 0.068), mats.bore, [0.024, 0.018, recZ - 0.015]);
  if (s.hasTopRail) {
    buildPicatinnyRail(rec, names, mats.accent, { y: 0.045, zCenter: recZ - 0.01, length: 0.16 });
  }

  // Barrel + underbarrel tubular magazine + barrel clamp
  buildBarrelAssembly(rec, names, mats, { y: 0.026, zStart: recFrontZ, barrelLen, radius: 0.0135 });
  addMesh(rec, names, 'mag_tube_body', makeBeveledTubeGeo(0.0125, tubeLen, 12, 0.0015), mats.barrel, [0, -0.004, recFrontZ - tubeLen * 0.5]);
  addMesh(rec, names, 'barrel_clamp', makeBeveledBoxGeo(0.032, 0.044, 0.018, 0.002), mats.accent, [0, 0.012, recFrontZ - tubeLen * 0.82]);

  // Stock + optional tactical pistol grip
  buildStockAssembly(rec, names, mats, s.stockType || 'traditional', { zStart: recZ + recLen * 0.5 - 0.01, y: -0.006 });
  if (s.stockType === 'tactical_pistol') {
    buildPistolGrip(rec, names, mats, { y: -0.068, z: 0.020, width: 0.034, height: 0.102, depth: 0.044, angleX: -0.24 });
  }
  buildIronSights(rec, names, mats, { y: 0.044, zRear: recZ + 0.06, zFront: recFrontZ - barrelLen + 0.02 });

  // Articulated node_bolt_slide (bolt carrier + pump action forend)
  const bolt = new THREE.Group();
  bolt.name = 'node_bolt_slide';
  bolt.position.set(0, 0, 0);
  addMesh(bolt, names, 'bolt_carrier', makeBeveledBoxGeo(0.012, 0.020, 0.064, 0.002), mats.accent, [0.022, 0.018, recZ - 0.015]);
  addMesh(bolt, names, 'bolt_handle', makeBeveledTubeGeo(0.005, 0.024, 8, 0.001), mats.accent, [0.032, 0.018, recZ - 0.005], [0, Math.PI * 0.5, 0]);
  // Ribbed pump forend around mag tube
  const pumpZ = s.pumpZ || -0.36;
  addMesh(bolt, names, 'pump_forend', makeBeveledTubeGeo(0.023, 0.195, 14, 0.003), mats.furniture, [0, -0.004, pumpZ]);
  for (let i = -3; i <= 3; i++) {
    addMesh(bolt, names, 'pump_rib', makeBeveledTubeGeo(0.0245, 0.008, 12, 0.001), mats.accent, [0, -0.004, pumpZ + i * 0.022]);
  }
  root.add(bolt);

  buildMagazineModule(root, names, mats, 'shotgun_tube', { z: recFrontZ - tubeLen - 0.016 });
  buildTriggerAssembly(rec, root, names, mats, { y: -0.032, z: -0.035, guardLen: 0.056 });
  buildSafetySelector(root, names, mats, { x: 0.025, y: -0.018, z: -0.006, leverLen: 0.018 });
}

function buildLongGun(root, rec, names, mats, entry) {
  const s = entry.spec || {};
  const isSmg = entry.category === 'smg';
  const isLmg = entry.category === 'lmg';
  const isBullpup = s.stockType === 'bullpup';

  const recW = isLmg ? 0.068 : (isSmg ? 0.048 : 0.050);
  const recH = s.recH || (isLmg ? 0.092 : 0.072);
  const recLen = s.recLen || 0.30;
  const recZ = isBullpup ? -0.04 : -recLen * 0.34;
  const recFrontZ = recZ - recLen * 0.5;
  const recRearZ = recZ + recLen * 0.5;

  // Main beveled receiver (upper + lower split silhouette)
  addMesh(rec, names, 'receiver_upper', makeBeveledBoxGeo(recW, recH * 0.56, recLen, 0.0045), mats.receiver, [0, recH * 0.24, recZ]);
  addMesh(rec, names, 'receiver_lower', makeBeveledBoxGeo(recW * 0.92, recH * 0.48, recLen * 0.88, 0.004), mats.accent, [0, -recH * 0.22, recZ + recLen * 0.04]);
  // Ejection port recess
  const ejectZ = isBullpup ? 0.12 : (recZ - 0.02);
  addMesh(rec, names, 'eject_port', new THREE.BoxGeometry(0.003, 0.020, 0.064), mats.bore, [recW * 0.49, 0.020, ejectZ]);

  // Magazine well bevel (for non-in-grip, non-top-p90)
  if (s.magStyle && !['in_grip', 'top_p90', 'lmg_box'].includes(s.magStyle)) {
    const magWellZ = isBullpup ? 0.125 : (recFrontZ + 0.055);
    addMesh(rec, names, 'magwell_collar', makeBeveledBoxGeo(recW * 0.82, 0.036, 0.072, 0.003), mats.accent, [0, -recH * 0.45, magWellZ]);
  }

  // Handguard / Forend
  let curFrontZ = recFrontZ;
  if (s.handguardLen > 0) {
    const hgLen = s.handguardLen;
    const hgZ = recFrontZ - hgLen * 0.5;
    addMesh(rec, names, 'handguard_body', makeBeveledBoxGeo(recW * 0.90, recH * 0.78, hgLen, 0.0055), mats.furniture, [0, 0.004, hgZ]);
    if (s.hasQuadRail) {
      buildPicatinnyRail(rec, names, mats.accent, { y: recH * 0.44, zCenter: hgZ, length: hgLen * 0.90, width: 0.020, height: 0.007 });
      buildPicatinnyRail(rec, names, mats.accent, { y: -recH * 0.36, zCenter: hgZ, length: hgLen * 0.84, width: 0.020, height: 0.007, rotZ: Math.PI });
      buildPicatinnyRail(rec, names, mats.accent, { x: recW * 0.46, y: 0.004, zCenter: hgZ, length: hgLen * 0.75, width: 0.018, height: 0.006, rotZ: -Math.PI * 0.5 });
      buildPicatinnyRail(rec, names, mats.accent, { x: -recW * 0.46, y: 0.004, zCenter: hgZ, length: hgLen * 0.75, width: 0.018, height: 0.006, rotZ: Math.PI * 0.5 });
    } else if (isLmg) {
      // M249 ventilated heatshield ribs
      for (let i = -3; i <= 3; i++) {
        addMesh(rec, names, 'heatshield_rib', makeBeveledBoxGeo(recW * 0.94, 0.008, 0.010, 0.001), mats.accent, [0, 0.034, hgZ + i * 0.030]);
      }
    }
    curFrontZ = recFrontZ - hgLen;
  }

  // AK / Galil upper gas tube & gas block
  if (s.gasTube) {
    addMesh(rec, names, 'gas_tube', makeBeveledTubeGeo(0.0095, 0.22, 10, 0.0015), mats.accent, [0, 0.036, recFrontZ - 0.12]);
    addMesh(rec, names, 'gas_block', makeBeveledBoxGeo(0.020, 0.036, 0.026, 0.002), mats.accent, [0, 0.026, recFrontZ - 0.235]);
  }

  // Barrel + muzzle brake / suppressor
  const barrelInfo = buildBarrelAssembly(rec, names, mats, {
    y: 0.016,
    zStart: curFrontZ,
    barrelLen: s.barrelLen || 0.22,
    radius: entry.category === 'sniper' || isLmg ? 0.012 : (isSmg ? 0.009 : 0.010),
    muzzleBrake: Boolean(s.muzzleBrake),
    suppressorLen: s.suppressorLen || 0
  });

  // Ergonomic pistol grip
  const gripZ = s.magStyle === 'in_grip' ? -0.015 : (isBullpup ? -0.012 : 0.022);
  buildPistolGrip(rec, names, mats, {
    y: -0.068,
    z: gripZ,
    width: 0.034,
    height: 0.108,
    depth: 0.044,
    angleX: s.magStyle === 'in_grip' ? -0.08 : -0.22
  });

  // Optional vertical foregrip (TMP, AUG) or front strap (MAC-10)
  if (s.hasForegrip) {
    const fgZ = isBullpup ? -0.255 : -0.180;
    addMesh(rec, names, 'vertical_foregrip', makeBeveledTubeGeo(0.014, 0.088, 10, 0.002), mats.grip, [0, -0.052, fgZ], [Math.PI * 0.5, 0, 0]);
  }
  if (s.hasStrap) {
    addMesh(rec, names, 'front_strap', makeBeveledBoxGeo(0.016, 0.054, 0.010, 0.002), mats.furniture, [0, -0.042, -0.195], [0.15, 0, 0]);
  }

  // Top rails, carry handles & optics
  if (s.hasTopRail && !s.carryHandleM4) {
    buildPicatinnyRail(rec, names, mats.accent, { y: recH * 0.5 + 0.008, zCenter: recZ - 0.01, length: Math.min(0.24, recLen * 0.78) });
  }
  if (s.carryHandleM4) {
    addMesh(rec, names, 'carry_handle_top', makeBeveledBoxGeo(0.028, 0.016, 0.165, 0.0025), mats.accent, [0, recH * 0.5 + 0.042, recZ - 0.005]);
    addMesh(rec, names, 'carry_pillar_r', makeBeveledBoxGeo(0.026, 0.032, 0.024, 0.002), mats.accent, [0, recH * 0.5 + 0.022, recZ + 0.065]);
    addMesh(rec, names, 'carry_pillar_f', makeBeveledBoxGeo(0.026, 0.032, 0.024, 0.002), mats.accent, [0, recH * 0.5 + 0.022, recZ - 0.075]);
  }
  if (s.carryHandleLong) {
    addMesh(rec, names, 'famas_handle_top', makeBeveledBoxGeo(0.032, 0.018, 0.34, 0.003), mats.furniture, [0, recH * 0.5 + 0.052, -0.07]);
    addMesh(rec, names, 'famas_pillar_r', makeBeveledBoxGeo(0.028, 0.046, 0.028, 0.0025), mats.furniture, [0, recH * 0.5 + 0.026, 0.085]);
    addMesh(rec, names, 'famas_pillar_f', makeBeveledBoxGeo(0.028, 0.046, 0.028, 0.0025), mats.furniture, [0, recH * 0.5 + 0.026, -0.225]);
  }
  if (s.hasScope) {
    buildScopeAssembly(rec, names, mats, s.hasScope, { y: recH * 0.5 + 0.040, z: recZ - 0.015 });
  } else {
    buildIronSights(rec, names, mats, {
      y: recH * 0.5 + 0.010,
      zRear: recRearZ - 0.04,
      zFront: Math.max(barrelInfo.tipZ + 0.06, curFrontZ - 0.06),
      tallAFrame: Boolean(s.carryHandleM4)
    });
  }

  // Stock (non-bullpup)
  if (s.stockType && !isBullpup) {
    buildStockAssembly(rec, names, mats, s.stockType, { zStart: recRearZ - 0.008, y: -0.006 });
  }
  if (s.hasBipodFolded) {
    buildFoldedBipod(rec, names, mats, { y: -recH * 0.45, z: curFrontZ + 0.04, len: 0.17 });
  }
  if (s.hasAmmoBelt) {
    // Brass cartridge belt feeding from box mag into M249 feed tray
    const linkGeo = makeBeveledTubeGeo(0.0045, 0.046, 6, 0.0008);
    for (let i = 0; i < 6; i++) {
      addMesh(rec, names, 'ammo_round', linkGeo, mats.brass, [-0.036, -0.046 + i * 0.011, -0.135 + (i % 2) * 0.003], [0, Math.PI * 0.5, 0.25]);
    }
  }

  // Articulated node_bolt_slide (reciprocating bolt carrier + charging handle / sniper bolt knob)
  const bolt = new THREE.Group();
  bolt.name = 'node_bolt_slide';
  bolt.position.set(recW * 0.48, 0.020, ejectZ);
  addMesh(bolt, names, 'bolt_carrier', makeBeveledBoxGeo(0.010, 0.018, 0.062, 0.002), mats.accent, [0, 0, 0]);
  if (s.boltAction) {
    addMesh(bolt, names, 'bolt_stem', makeBeveledTubeGeo(0.0045, 0.034, 8, 0.001), mats.accent, [0.016, -0.004, 0.016], [0, Math.PI * 0.5, -0.45]);
    addMesh(bolt, names, 'bolt_knob', new THREE.SphereGeometry(0.010, 10, 8), mats.accent, [0.030, -0.012, 0.018]);
  } else {
    addMesh(bolt, names, 'charging_handle', makeBeveledBoxGeo(0.024, 0.009, 0.012, 0.0018), mats.accent, [0.012, 0.002, -0.016]);
  }
  root.add(bolt);

  // Articulated magazine, trigger & fire-selector safety
  const magZ = isBullpup ? 0.125 : (recFrontZ + 0.055);
  buildMagazineModule(root, names, mats, s.magStyle || 'stanag', { y: -0.095, z: magZ });
  buildTriggerAssembly(rec, root, names, mats, { y: -0.034, z: gripZ - 0.042, guardLen: 0.054 });
  buildSafetySelector(root, names, mats, { x: recW * 0.51, y: -0.004, z: gripZ - 0.005, leverLen: 0.028 });
}

function buildSpecialAsset(root, rec, names, mats, entry) {
  const s = entry.spec || {};

  if (entry.id === 'knife') {
    const hLen = s.handleLen || 0.115;
    const bLen = s.bladeLen || 0.185;
    // Ergonomic handle + pommel + chamfered crossguard
    addMesh(rec, names, 'handle_core', makeBeveledBoxGeo(0.022, 0.030, hLen, 0.005), mats.grip, [0, 0, -hLen * 0.45]);
    for (let i = -2; i <= 2; i++) {
      addMesh(rec, names, 'handle_rib', makeBeveledBoxGeo(0.024, 0.032, 0.008, 0.0015), mats.accent, [0, 0, -hLen * 0.45 + i * 0.018]);
    }
    addMesh(rec, names, 'pommel_cap', makeBeveledBoxGeo(0.024, 0.032, 0.014, 0.003), mats.accent, [0, 0, 0.008]);
    addMesh(rec, names, 'crossguard', makeBeveledBoxGeo(0.028, 0.062, 0.012, 0.0025), mats.accent, [0, 0.004, -hLen * 0.96]);

    // Articulated node_blade (clip-point tapered tactical blade with fuller groove)
    const bladeNode = new THREE.Group();
    bladeNode.name = 'node_blade';
    bladeNode.position.set(0, 0.006, -hLen);
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.014);
    shape.lineTo(-bLen * 0.72, -0.013);
    shape.lineTo(-bLen, 0.006);
    shape.lineTo(-bLen * 0.68, 0.016);
    shape.lineTo(0, 0.016);
    shape.closePath();
    const bladeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.004,
      bevelEnabled: true,
      bevelThickness: 0.0015,
      bevelSize: 0.0015,
      bevelSegments: 1
    });
    bladeGeo.rotateY(-Math.PI * 0.5); // Align X length -> -Z forward!
    bladeGeo.translate(-0.002, 0, 0);
    bladeGeo.computeVertexNormals();
    addMesh(bladeNode, names, 'blade_steel', bladeGeo, mats.receiver, [0, 0, 0]);
    addMesh(bladeNode, names, 'blade_fuller', makeBeveledBoxGeo(0.0075, 0.005, bLen * 0.52, 0.0008), mats.accent, [0, 0.006, -bLen * 0.36]);
    root.add(bladeNode);
    return;
  }

  if (entry.id === 'shield') {
    const w = s.shieldW || 0.54;
    const h = s.shieldH || 0.92;
    const t = s.shieldT || 0.036;
    // Upper & lower armored ballistic panels framing viewport opening
    addMesh(rec, names, 'shield_top', makeBeveledBoxGeo(w, h * 0.24, t, 0.006), mats.receiver, [0, h * 0.36, -0.08]);
    addMesh(rec, names, 'shield_bottom', makeBeveledBoxGeo(w, h * 0.56, t, 0.006), mats.receiver, [0, -h * 0.20, -0.08]);
    addMesh(rec, names, 'shield_pillar_l', makeBeveledBoxGeo(w * 0.16, h * 0.22, t, 0.005), mats.receiver, [-w * 0.42, h * 0.16, -0.08]);
    addMesh(rec, names, 'shield_pillar_r', makeBeveledBoxGeo(w * 0.16, h * 0.22, t, 0.005), mats.receiver, [w * 0.42, h * 0.16, -0.08]);
    // CT tactical identification stripe + rear ergonomic grab handle
    addMesh(rec, names, 'shield_stripe', makeBeveledBoxGeo(w * 0.84, 0.038, 0.008, 0.002), mats.accent, [0, -0.02, -0.08 - t * 0.52]);
    addMesh(rec, names, 'shield_handle_bar', makeBeveledTubeGeo(0.014, 0.18, 10, 0.002), mats.grip, [-0.04, 0.02, -0.035], [Math.PI * 0.5, 0, 0]);
    addMesh(rec, names, 'shield_arm_pad', makeBeveledBoxGeo(0.09, 0.18, 0.024, 0.004), mats.grip, [0.12, 0.02, -0.05]);

    // Articulated node_visor (ballistic glass viewport + armored frame)
    const visor = new THREE.Group();
    visor.name = 'node_visor';
    visor.position.set(0, h * 0.16, -0.08);
    addMesh(visor, names, 'visor_glass', makeBeveledBoxGeo(w * 0.68, h * 0.19, 0.016, 0.002), mats.furniture, [0, 0, 0]);
    addMesh(visor, names, 'visor_trim_top', makeBeveledBoxGeo(w * 0.72, 0.014, t * 1.12, 0.002), mats.barrel, [0, h * 0.10, 0]);
    addMesh(visor, names, 'visor_trim_bot', makeBeveledBoxGeo(w * 0.72, 0.014, t * 1.12, 0.002), mats.barrel, [0, -h * 0.10, 0]);
    root.add(visor);
    return;
  }

  if (entry.id === 'c4') {
    const w = s.packW || 0.175;
    const h = s.packH || 0.078;
    const d = s.packD || 0.230;
    // Chamfered C4 putty blocks + nylon retention straps + wiring
    addMesh(rec, names, 'c4_block_l', makeBeveledBoxGeo(w * 0.48, h, d, 0.008), mats.receiver, [-w * 0.25, 0, -0.10]);
    addMesh(rec, names, 'c4_block_r', makeBeveledBoxGeo(w * 0.48, h, d, 0.008), mats.receiver, [w * 0.25, 0, -0.10]);
    addMesh(rec, names, 'c4_strap_f', makeBeveledBoxGeo(w * 1.03, h * 1.06, 0.024, 0.002), mats.barrel, [0, 0, -0.16]);
    addMesh(rec, names, 'c4_strap_r', makeBeveledBoxGeo(w * 1.03, h * 1.06, 0.024, 0.002), mats.barrel, [0, 0, -0.04]);

    // Articulated node_keypad (detonator module with screen, tactile keys & armed LED)
    const keypad = new THREE.Group();
    keypad.name = 'node_keypad';
    keypad.position.set(0, h * 0.5 + 0.010, -0.10);
    addMesh(keypad, names, 'keypad_chassis', makeBeveledBoxGeo(0.105, 0.022, 0.145, 0.003), mats.magazine, [0, 0, 0]);
    addMesh(keypad, names, 'keypad_screen', makeBeveledBoxGeo(0.068, 0.006, 0.036, 0.001), mats.furniture, [0, 0.011, -0.040]);
    addMesh(keypad, names, 'keypad_led', new THREE.SphereGeometry(0.007, 10, 8), mats.accent, [-0.036, 0.013, -0.052]);
    const keyGeo = new THREE.BoxGeometry(0.014, 0.005, 0.012);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        addMesh(keypad, names, 'key_btn', keyGeo, mats.grip, [(c - 1) * 0.022, 0.012, -0.004 + r * 0.018]);
      }
    }
    root.add(keypad);
    return;
  }

  // Grenades (HE / Flash / Smoke)
  const r = s.radius || 0.034;
  const h = s.height || 0.118;
  const zc = -0.06;
  if (s.bodyShape === 'frag_sphere') {
    addMesh(rec, names, 'frag_body', new THREE.SphereGeometry(r, 14, 12), mats.receiver, [0, 0, zc]);
    addMesh(rec, names, 'frag_band', makeBeveledTubeGeo(r * 1.02, 0.014, 14, 0.0015), mats.accent, [0, 0, zc], [Math.PI * 0.5, 0, 0]);
    addMesh(rec, names, 'fuze_collar', makeBeveledTubeGeo(0.014, 0.024, 10, 0.0015), mats.barrel, [0, r + 0.008, zc], [Math.PI * 0.5, 0, 0]);
  } else {
    addMesh(rec, names, 'canister_body', makeBeveledTubeGeo(r, h, 16, 0.004), mats.receiver, [0, 0, zc], [Math.PI * 0.5, 0, 0]);
    addMesh(rec, names, 'canister_stripe', makeBeveledTubeGeo(r * 1.025, 0.016, 16, 0.001), mats.accent, [0, 0.022, zc], [Math.PI * 0.5, 0, 0]);
    addMesh(rec, names, 'fuze_collar', makeBeveledTubeGeo(0.014, 0.024, 10, 0.0015), mats.barrel, [0, h * 0.5 + 0.010, zc], [Math.PI * 0.5, 0, 0]);
  }

  // Articulated node_pin_lever (pull ring + safety spoon lever)
  const fuzeTopY = s.bodyShape === 'frag_sphere' ? (r + 0.022) : (h * 0.5 + 0.024);
  const pinLever = new THREE.Group();
  pinLever.name = 'node_pin_lever';
  pinLever.position.set(0, fuzeTopY, zc);
  addMesh(pinLever, names, 'fuze_head', makeBeveledBoxGeo(0.024, 0.016, 0.028, 0.002), mats.barrel, [0, 0, 0]);
  addMesh(pinLever, names, 'safety_spoon', makeBeveledBoxGeo(0.014, 0.072, 0.008, 0.0015), mats.grip, [0, -0.036, 0.036], [0.22, 0, 0]);
  addMesh(pinLever, names, 'pull_ring', new THREE.TorusGeometry(0.015, 0.0025, 8, 16), mats.barrel, [0.020, 0.002, 0], [0, Math.PI * 0.5, 0]);
  root.add(pinLever);
}

export function buildWeaponAsset(entry, manifest) {
  const preset = manifest.material_presets[entry.material_preset];
  if (!preset) throw new Error(`Unknown material_preset "${entry.material_preset}" on weapon "${entry.id}"`);

  const mats = createMaterialPalette(preset);
  const names = new NameRegistry();

  const root = new THREE.Group();
  root.name = `root_${entry.id}`;

  const receiver = new THREE.Group();
  receiver.name = 'mesh_receiver';
  root.add(receiver);

  if (entry.category === 'pistol') {
    buildPistol(root, receiver, names, mats, entry);
  } else if (entry.category === 'shotgun') {
    buildShotgun(root, receiver, names, mats, entry);
  } else if (['smg', 'rifle', 'sniper', 'lmg'].includes(entry.category)) {
    buildLongGun(root, receiver, names, mats, entry);
  } else {
    buildSpecialAsset(root, receiver, names, mats, entry);
  }

  // Attach gameplay sockets & attachment slot empties
  buildSocketsAndSlots(root, entry.sockets);
  root.updateMatrixWorld(true);
  return root;
}

async function exportGlb(root, outPath) {
  const exporter = new GLTFExporter();
  const scene = new THREE.Scene();
  scene.name = `scene_${root.name}`;
  scene.add(root);
  const arrayBuffer = await exporter.parseAsync(scene, {
    binary: true,
    onlyVisible: true,
    embedImages: true
  });
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, Buffer.from(arrayBuffer));
  return arrayBuffer.byteLength;
}

async function main() {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const outDir = path.join(REPO_ROOT, manifest.conventions.output_dir || 'assets/arsenal/glb');

  const idArg = process.argv.find((a) => a.startsWith('--id='));
  const filterIds = idArg ? new Set(idArg.slice(5).split(',').map((s) => s.trim()).filter(Boolean)) : null;

  const targets = filterIds
    ? manifest.weapons.filter((w) => filterIds.has(w.id))
    : manifest.weapons;

  if (targets.length === 0) {
    console.error('No matching weapon IDs found in manifest.json');
    process.exit(1);
  }

  const summary = [];
  for (const entry of targets) {
    const root = buildWeaponAsset(entry, manifest);
    const tris = countTriangles(root);
    const bb = new THREE.Box3().setFromObject(root);
    const size = bb.getSize(new THREE.Vector3());
    const outPath = path.join(outDir, `${entry.id}.glb`);
    const bytes = await exportGlb(root, outPath);
    const maxTris = entry.lod_budget?.lod0_max_tris || 5000;
    const withinBudget = tris <= maxTris;

    summary.push({
      id: entry.id,
      category: entry.category,
      file: path.relative(REPO_ROOT, outPath),
      bytes,
      tris,
      lod0_max_tris: maxTris,
      within_budget: withinBudget,
      bbox_m: {
        width_x: Number(size.x.toFixed(3)),
        height_y: Number(size.y.toFixed(3)),
        length_z: Number(size.z.toFixed(3))
      }
    });
    const status = withinBudget ? 'OK' : 'OVER_BUDGET';
    console.log(`[${status}] ${entry.id.padEnd(10)} tris=${String(tris).padStart(4)}/${maxTris}  size=${(bytes / 1024).toFixed(1)}KB  dims=(${size.x.toFixed(2)} x ${size.y.toFixed(2)} x ${size.z.toFixed(2)} m)`);
  }

  const summaryPath = path.join(REPO_ROOT, 'assets', 'arsenal', 'build-summary.json');
  fs.writeFileSync(summaryPath, JSON.stringify({ generated_at: new Date().toISOString(), count: summary.length, assets: summary }, null, 2));
  console.log(`\nExported ${summary.length} .glb arsenal assets -> ${path.relative(REPO_ROOT, outDir)}/`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
