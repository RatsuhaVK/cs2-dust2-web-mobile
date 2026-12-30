#!/usr/bin/env node
/**
 * Pure-Node glTF 2.0 (.glb) Post-Processor for Meshy AI Arsenal Assets.
 * - Preserves 100% of Meshy's original binary geometry, UVs, and 2K/4K PBR textures
 *   (BaseColor, Normal, MetallicRoughness) without re-encoding or lossy round-trips.
 * - Auto-orients weapon to canonical game axes (-Z forward muzzle, +Y up, +X right),
 *   scales to exact manifest meters, places grip pivot at (0,0,0),
 *   injects canonical sockets/slots & articulated anchor nodes, and ensures unique names.
 */
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';

const MANIFEST_PATH = path.resolve('assets/arsenal/manifest.json');
const OVERRIDES_PATH = path.resolve('assets/arsenal/meshy-overrides.json');
const RAW_DIR = path.resolve('assets/arsenal/raw');
const OUT_DIR = path.resolve('assets/arsenal/glb');

function readGlb(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 20 || buf.toString('ascii', 0, 4) !== 'glTF') {
    throw new Error(`Invalid GLB header: ${filePath}`);
  }
  const version = buf.readUInt32LE(4);
  if (version !== 2) throw new Error(`Unsupported glTF version ${version}`);

  let offset = 12;
  let json = null;
  let bin = Buffer.alloc(0);
  while (offset + 8 <= buf.length) {
    const chunkLen = buf.readUInt32LE(offset);
    const chunkType = buf.readUInt32LE(offset + 4);
    const chunkData = buf.subarray(offset + 8, offset + 8 + chunkLen);
    if (chunkType === 0x4e4f534a) {
      json = JSON.parse(chunkData.toString('utf8'));
    } else if (chunkType === 0x004e4942) {
      bin = chunkData;
    }
    offset += 8 + chunkLen;
  }
  if (!json) throw new Error(`Missing JSON chunk in ${filePath}`);
  return { json, bin };
}

function writeGlb(filePath, json, bin) {
  const jsonText = JSON.stringify(json);
  const jsonBufRaw = Buffer.from(jsonText, 'utf8');
  const jsonPad = (4 - (jsonBufRaw.length % 4)) % 4;
  const jsonBuf = jsonPad ? Buffer.concat([jsonBufRaw, Buffer.alloc(jsonPad, 0x20)]) : jsonBufRaw;

  const binPad = (4 - (bin.length % 4)) % 4;
  const binBuf = binPad ? Buffer.concat([bin, Buffer.alloc(binPad, 0x00)]) : bin;

  const totalLen = 12 + 8 + jsonBuf.length + (binBuf.length ? 8 + binBuf.length : 0);
  const header = Buffer.alloc(12);
  header.write('glTF', 0, 4, 'ascii');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);

  const jsonHdr = Buffer.alloc(8);
  jsonHdr.writeUInt32LE(jsonBuf.length, 0);
  jsonHdr.writeUInt32LE(0x4e4f534a, 4);

  const parts = [header, jsonHdr, jsonBuf];
  if (binBuf.length > 0) {
    const binHdr = Buffer.alloc(8);
    binHdr.writeUInt32LE(binBuf.length, 0);
    binHdr.writeUInt32LE(0x004e4942, 4);
    parts.push(binHdr, binBuf);
  }
  fs.writeFileSync(filePath, Buffer.concat(parts));
}

function nodeLocalMatrix(node) {
  const m = new THREE.Matrix4();
  if (Array.isArray(node.matrix) && node.matrix.length === 16) {
    m.fromArray(node.matrix);
    return m;
  }
  const t = node.translation ? new THREE.Vector3(...node.translation) : new THREE.Vector3();
  const q = node.rotation ? new THREE.Quaternion(...node.rotation) : new THREE.Quaternion();
  const s = node.scale ? new THREE.Vector3(...node.scale) : new THREE.Vector3(1, 1, 1);
  m.compose(t, q, s);
  return m;
}

function sampleWorldVertices(json, bin) {
  const nodes = json.nodes || [];
  const meshes = json.meshes || [];
  const accessors = json.accessors || [];
  const views = json.bufferViews || [];
  const sceneIdx = json.scene ?? 0;
  const roots = (json.scenes?.[sceneIdx]?.nodes) || [];

  const verts = [];
  const visit = (idx, parentM) => {
    const node = nodes[idx];
    if (!node) return;
    const worldM = parentM.clone().multiply(nodeLocalMatrix(node));
    if (node.mesh !== undefined && meshes[node.mesh]) {
      for (const prim of meshes[node.mesh].primitives || []) {
        const posIdx = prim.attributes?.POSITION;
        if (posIdx === undefined) continue;
        const acc = accessors[posIdx];
        const bv = views[acc.bufferView];
        const byteOffset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
        const stride = bv.byteStride || 12;
        const step = Math.max(1, Math.floor(acc.count / 4000));
        const v = new THREE.Vector3();
        for (let i = 0; i < acc.count; i += step) {
          const o = byteOffset + i * stride;
          v.set(bin.readFloatLE(o), bin.readFloatLE(o + 4), bin.readFloatLE(o + 8)).applyMatrix4(worldM);
          verts.push(v.clone());
        }
      }
    }
    for (const c of node.children || []) visit(c, worldM);
  };
  for (const r of roots) visit(r, new THREE.Matrix4());
  return verts;
}

function computeBounds(verts, rotQuat) {
  const bb = new THREE.Box3();
  const v = new THREE.Vector3();
  for (const p of verts) {
    v.copy(p);
    if (rotQuat) v.applyQuaternion(rotQuat);
    bb.expandByPoint(v);
  }
  return bb;
}

function autoDetectRotation(verts, entry) {
  const rawBB = computeBounds(verts);
  const rawSize = rawBB.getSize(new THREE.Vector3());

  // Tall / vertical equipment (shield, grenades): keep Y up, ensure front faces -Z
  if (entry.category === 'tactical') {
    // Shield: thickest height along Y, wide along X, thin along Z
    const axes = [
      { a: 'x', s: rawSize.x },
      { a: 'y', s: rawSize.y },
      { a: 'z', s: rawSize.z }
    ].sort((p, q) => q.s - p.s);
    // If width is along Z instead of X, rotate 90 deg around Y
    if (axes[1].a === 'z') {
      return new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
    }
    return new THREE.Quaternion();
  }
  if (entry.category === 'explosive' && entry.id !== 'c4') {
    return new THREE.Quaternion();
  }

  // Firearms, melee, and C4: longest horizontal axis must map to -Z, up axis to +Y
  let q = new THREE.Quaternion();
  if (rawSize.x > rawSize.z && rawSize.x >= rawSize.y) {
    // Longest axis is X -> rotate around Y by +90 deg so +X maps to -Z
    q.setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
  } else if (rawSize.y > rawSize.z && rawSize.y > rawSize.x) {
    // Standing vertically on Y -> lay flat onto -Z
    q.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  }

  // Check if muzzle (thinner end in Y) is at -Z or +Z
  if (entry.id !== 'c4') {
    const bb = computeBounds(verts, q);
    const lenZ = bb.max.z - bb.min.z;
    const cutNeg = bb.min.z + lenZ * 0.22;
    const cutPos = bb.max.z - lenZ * 0.22;
    let negMinY = Infinity, negMaxY = -Infinity;
    let posMinY = Infinity, posMaxY = -Infinity;
    const v = new THREE.Vector3();
    for (const p of verts) {
      v.copy(p).applyQuaternion(q);
      if (v.z <= cutNeg) {
        if (v.y < negMinY) negMinY = v.y;
        if (v.y > negMaxY) negMaxY = v.y;
      }
      if (v.z >= cutPos) {
        if (v.y < posMinY) posMinY = v.y;
        if (v.y > posMaxY) posMaxY = v.y;
      }
    }
    const negSpanY = Number.isFinite(negMaxY - negMinY) ? (negMaxY - negMinY) : 0;
    const posSpanY = Number.isFinite(posMaxY - posMinY) ? (posMaxY - posMinY) : 0;
    // Muzzle end is thinner than stock/grip end -> if +Z end is thinner, flip 180 deg around Y
    if (posSpanY > 0 && negSpanY > 0 && posSpanY < negSpanY * 0.85) {
      const flipY = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, 0));
      q.premultiply(flipY);
    }
  }

  return q;
}

function getTargetSocketPositions(entry, bb) {
  const sx = bb.max.x - bb.min.x;
  const sy = bb.max.y - bb.min.y;
  const sz = bb.max.z - bb.min.z;
  const cx = (bb.min.x + bb.max.x) * 0.5;
  const cy = (bb.min.y + bb.max.y) * 0.5;
  const cz = (bb.min.z + bb.max.z) * 0.5;
  const topY = bb.max.y;
  const botY = bb.min.y;

  const map = {};
  if (entry.category === 'melee') {
    map.socket_grip_r = [0, 0, 0];
    map.socket_muzzle = [cx, cy, bb.min.z];
    map.socket_blade_tip = [cx, cy, bb.min.z];
    map.node_blade = [cx, cy, bb.min.z + sz * 0.3];
    return map;
  }
  if (entry.category === 'tactical') {
    map.socket_grip_r = [0, 0, 0.03];
    map.socket_grip_l = [-0.08, -0.05, 0.03];
    map.slot_emblem = [0, sy * 0.06, bb.min.z - 0.005];
    map.node_visor = [0, sy * 0.2, bb.min.z];
    return map;
  }
  if (entry.id === 'c4') {
    map.socket_grip_r = [bb.max.x, cy, cz];
    map.socket_grip_l = [bb.min.x, cy, cz];
    map.socket_led = [cx + sx * 0.22, topY + 0.005, cz - sz * 0.22];
    map.node_keypad = [cx, topY - 0.01, cz];
    return map;
  }
  if (entry.category === 'explosive') {
    map.socket_grip_r = [0, 0, 0];
    map.socket_pin = [cx, topY - 0.005, cz];
    map.node_pin_lever = [cx, topY - 0.01, cz];
    return map;
  }

  // Firearms: derive exact barrel/muzzle/eject/optic/underbarrel from normalized bounds
  const isPistol = entry.category === 'pistol';
  const barrelY = isPistol ? (topY - sy * 0.16) : (topY - sy * 0.26);
  const muzzleZ = bb.min.z - 0.005;

  map.socket_grip_r = [0, 0, 0];
  map.socket_grip_l = isPistol
    ? [0, -0.015, -0.025]
    : [0, barrelY - 0.045, bb.min.z + sz * 0.42];
  map.socket_muzzle = [cx, barrelY, muzzleZ];
  map.socket_eject = [bb.max.x + 0.005, barrelY + 0.005, isPistol ? -sz * 0.28 : -sz * 0.08];
  map.slot_optic = [cx, topY + 0.006, isPistol ? -sz * 0.22 : -sz * 0.05];
  map.slot_muzzle = [cx, barrelY, bb.min.z];
  map.slot_underbarrel = [cx, barrelY - 0.045, isPistol ? bb.min.z + sz * 0.22 : bb.min.z + sz * 0.38];
  map.slot_stock = [cx, barrelY - 0.01, bb.max.z];

  // Articulated reference anchors
  map.node_bolt_slide = [cx, barrelY + 0.005, isPistol ? -sz * 0.26 : -sz * 0.08];
  map.node_magazine = [cx, botY + sy * 0.28, isPistol ? 0.0 : -sz * 0.16];
  map.node_trigger = [cx, barrelY - 0.055, isPistol ? -0.055 : -0.04];
  map.node_safety = [bb.max.x, barrelY - 0.015, isPistol ? 0.01 : -0.02];

  return map;
}

export function postprocessWeapon(id, customOverrides = null) {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const entry = manifest.weapons.find((w) => w.id === id);
  if (!entry) throw new Error(`Unknown weapon id: ${id}`);

  let overrides = customOverrides;
  if (!overrides && fs.existsSync(OVERRIDES_PATH)) {
    overrides = JSON.parse(fs.readFileSync(OVERRIDES_PATH, 'utf8'));
  }
  const ov = overrides?.[id] || {};

  const rawPath = path.join(RAW_DIR, `${id}.glb`);
  if (!fs.existsSync(rawPath)) throw new Error(`Missing raw Meshy GLB: ${rawPath}`);

  const { json, bin } = readGlb(rawPath);
  const verts = sampleWorldVertices(json, bin);
  if (verts.length === 0) throw new Error(`No vertices found in ${rawPath}`);

  let rotQuat;
  if (Array.isArray(ov.rotation_deg) && ov.rotation_deg.length === 3) {
    rotQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(
        THREE.MathUtils.degToRad(ov.rotation_deg[0]),
        THREE.MathUtils.degToRad(ov.rotation_deg[1]),
        THREE.MathUtils.degToRad(ov.rotation_deg[2]),
        'YXZ'
      )
    );
  } else {
    rotQuat = autoDetectRotation(verts, entry);
  }
  if (ov.flip_y_180) {
    rotQuat.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, 0)));
  }
  if (ov.roll_z_90) {
    rotQuat.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)));
  }

  const rotBB = computeBounds(verts, rotQuat);
  const rotSize = rotBB.getSize(new THREE.Vector3());

  // Target metric scale from manifest.dimensions
  let scaleFactor = 1.0;
  if (entry.category === 'tactical' || (entry.category === 'explosive' && entry.id !== 'c4')) {
    const targetH = entry.dimensions.height_m || 0.12;
    scaleFactor = targetH / Math.max(rotSize.y, 1e-4);
  } else {
    const targetLen = entry.dimensions.length_m || 0.5;
    scaleFactor = targetLen / Math.max(rotSize.z, 1e-4);
  }
  if (typeof ov.scale_mul === 'number' && ov.scale_mul > 0) {
    scaleFactor *= ov.scale_mul;
  }

  // Scaled bounds before translation
  const scaledMin = rotBB.min.clone().multiplyScalar(scaleFactor);
  const scaledMax = rotBB.max.clone().multiplyScalar(scaleFactor);
  const scaledSize = scaledMax.clone().sub(scaledMin);

  // Place grip pivot cleanly at (0, 0, 0):
  // - X centered at 0
  // - Z: grip sits near rear ~22% for pistols, ~30% from rear for rifles/SMGs/snipers, centered for melee/grenade/C4
  let gripZFracFromRear = 0.5;
  let gripYFracFromTop = 0.5;
  if (entry.category === 'pistol') {
    gripZFracFromRear = 0.18;
    gripYFracFromTop = 0.42;
  } else if (['rifle', 'smg', 'shotgun', 'sniper', 'lmg'].includes(entry.category)) {
    gripZFracFromRear = entry.spec?.bullpup ? 0.44 : 0.30;
    gripYFracFromTop = 0.45;
  }
  if (typeof ov.grip_z_frac === 'number') gripZFracFromRear = ov.grip_z_frac;
  if (typeof ov.grip_y_frac === 'number') gripYFracFromTop = ov.grip_y_frac;

  const pivotX = (scaledMin.x + scaledMax.x) * 0.5;
  const pivotY = scaledMax.y - scaledSize.y * gripYFracFromTop;
  const pivotZ = scaledMax.z - scaledSize.z * gripZFracFromRear;
  const translation = new THREE.Vector3(-pivotX, -pivotY, -pivotZ);

  const finalBB = new THREE.Box3(
    scaledMin.clone().add(translation),
    scaledMax.clone().add(translation)
  );

  // Sanitize existing node names & non-zero scales
  json.nodes = json.nodes || [];
  const usedNames = new Set();
  const uniqueName = (base) => {
    let clean = (base || 'part').replace(/[^a-zA-Z0-9_-]/g, '_');
    if (!clean) clean = 'part';
    if (!usedNames.has(clean)) {
      usedNames.add(clean);
      return clean;
    }
    let k = 2;
    while (usedNames.has(`${clean}_${k}`)) k++;
    const nm = `${clean}_${k}`;
    usedNames.add(nm);
    return nm;
  };

  for (let i = 0; i < json.nodes.length; i++) {
    const n = json.nodes[i];
    n.name = uniqueName(`meshy_${id}_${n.name || i}`);
    if (Array.isArray(n.scale)) {
      n.scale = n.scale.map((v) => (Math.abs(v) < 1e-6 ? 1 : v));
    }
  }

  const sceneIdx = json.scene ?? 0;
  const origSceneNodes = (json.scenes?.[sceneIdx]?.nodes || []).slice();

  // Create normalized mesh wrapper holding original Meshy scene nodes
  const meshWrapperIdx = json.nodes.length;
  json.nodes.push({
    name: uniqueName(`mesh_${id}_pbr`),
    translation: [
      Number(translation.x.toFixed(6)),
      Number(translation.y.toFixed(6)),
      Number(translation.z.toFixed(6))
    ],
    rotation: [
      Number(rotQuat.x.toFixed(6)),
      Number(rotQuat.y.toFixed(6)),
      Number(rotQuat.z.toFixed(6)),
      Number(rotQuat.w.toFixed(6))
    ],
    scale: [
      Number(scaleFactor.toFixed(6)),
      Number(scaleFactor.toFixed(6)),
      Number(scaleFactor.toFixed(6))
    ],
    children: origSceneNodes
  });

  const rootChildren = [meshWrapperIdx];
  const anchorPositions = getTargetSocketPositions(entry, finalBB);

  // Inject required sockets & attachment slots from manifest
  for (const sockName of Object.keys(entry.sockets || {})) {
    const pos = anchorPositions[sockName] || entry.sockets[sockName]?.position || [0, 0, 0];
    const idx = json.nodes.length;
    json.nodes.push({
      name: uniqueName(sockName),
      translation: pos.map((n) => Number(n.toFixed(5))),
      extras: {
        kind: sockName.startsWith('slot_') ? 'attachment_slot' : 'socket',
        role: entry.sockets[sockName]?.role || ''
      }
    });
    rootChildren.push(idx);
  }

  // Inject articulated anchor nodes (for animation/attachment hooks)
  for (const artName of entry.articulated_nodes || []) {
    const pos = anchorPositions[artName] || [0, 0, 0];
    const idx = json.nodes.length;
    json.nodes.push({
      name: uniqueName(artName),
      translation: pos.map((n) => Number(n.toFixed(5))),
      extras: { kind: 'articulated_anchor', source: 'meshy_pbr' }
    });
    rootChildren.push(idx);
  }

  const rootIdx = json.nodes.length;
  json.nodes.push({
    name: uniqueName(`weapon_${id}`),
    children: rootChildren,
    extras: {
      arsenal_id: id,
      source: 'meshy_pbr',
      units: 'meters',
      forward_axis: '-Z'
    }
  });

  json.scenes = json.scenes || [{}];
  json.scenes[sceneIdx].nodes = [rootIdx];
  json.asset = {
    ...(json.asset || { version: '2.0' }),
    extras: {
      ...(json.asset?.extras || {}),
      arsenal_id: id,
      source: 'meshy_pbr',
      units: 'meters',
      forward_axis: '-Z'
    }
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const outPath = path.join(OUT_DIR, `${id}.glb`);
  writeGlb(outPath, json, bin);

  const finalSize = finalBB.getSize(new THREE.Vector3());
  console.log(
    `[PostProcess] ${id.padEnd(10)} -> ${outPath} | bounds=${finalSize.x.toFixed(3)}x${finalSize.y.toFixed(3)}x${finalSize.z.toFixed(3)} m | scale=${scaleFactor.toFixed(4)} | ${(fs.statSync(outPath).size / 1024).toFixed(1)} KB`
  );
  return { id, outPath, finalSize };
}

// CLI execution
if (import.meta.url === `file://${process.argv[1]}`) {
  const idArg = process.argv.find((a) => a.startsWith('--id='));
  const ids = idArg
    ? idArg.slice(5).split(',').filter(Boolean)
    : fs.readdirSync(RAW_DIR).filter((f) => f.endsWith('.glb')).map((f) => f.replace(/\.glb$/, ''));
  for (const id of ids) {
    postprocessWeapon(id);
  }
}
