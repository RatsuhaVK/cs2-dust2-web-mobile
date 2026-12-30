#!/usr/bin/env node
// Strict glTF 2.0 (.glb) Geometry & Asset Checker for the 3D Arsenal Pipeline
// Validates: binary glTF header, world bounds & metric dimensions, -Z forward orientation,
// zero/negative/NaN scales, duplicate/empty node names, required sockets/slots,
// required articulated movable nodes, PBR materials, and LOD0 triangle budgets.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..');
const MANIFEST_PATH = path.join(REPO_ROOT, 'assets', 'arsenal', 'manifest.json');
const REPORT_PATH = path.join(REPO_ROOT, 'assets', 'arsenal', 'verification-report.json');

function parseGlbJson(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 20) throw new Error('GLB file truncated (< 20 bytes)');
  const magic = buf.toString('ascii', 0, 4);
  const version = buf.readUInt32LE(4);
  const totalLen = buf.readUInt32LE(8);
  if (magic !== 'glTF' || version !== 2) {
    throw new Error(`Invalid GLB header: magic=${magic}, version=${version}`);
  }
  if (totalLen !== buf.length) {
    throw new Error(`GLB length mismatch: header=${totalLen}, actual=${buf.length}`);
  }
  const chunkLen = buf.readUInt32LE(12);
  const chunkType = buf.toString('ascii', 16, 20);
  if (chunkType !== 'JSON') {
    throw new Error(`First GLB chunk is not JSON (${chunkType})`);
  }
  return JSON.parse(buf.toString('utf8', 20, 20 + chunkLen));
}

function nodeLocalMatrix(node) {
  const m = new THREE.Matrix4();
  if (node.matrix && node.matrix.length === 16) {
    m.fromArray(node.matrix);
    return m;
  }
  const pos = node.translation ? new THREE.Vector3(...node.translation) : new THREE.Vector3();
  const quat = node.rotation ? new THREE.Quaternion(...node.rotation) : new THREE.Quaternion();
  const scl = node.scale ? new THREE.Vector3(...node.scale) : new THREE.Vector3(1, 1, 1);
  return m.compose(pos, quat, scl);
}

function verifyGlbAsset(entry, glbPath) {
  const errors = [];
  const warnings = [];

  if (!fs.existsSync(glbPath)) {
    return { id: entry.id, ok: false, errors: [`Missing GLB file: ${glbPath}`], warnings };
  }

  let gltf;
  try {
    gltf = parseGlbJson(glbPath);
  } catch (err) {
    return { id: entry.id, ok: false, errors: [err.message], warnings };
  }

  const nodes = gltf.nodes || [];
  const meshes = gltf.meshes || [];
  const accessors = gltf.accessors || [];
  const materials = gltf.materials || [];
  const scene = (gltf.scenes || [])[gltf.scene ?? 0];
  if (!scene || !scene.nodes?.length) {
    errors.push('GLB scene has no root nodes');
    return { id: entry.id, ok: false, errors, warnings };
  }

  // 1. Traverse hierarchy: compute world matrices, check unique names, check zero/invalid scales, compute true world bounds & tris
  const nameCounts = new Map();
  const nodeByName = new Map();
  const worldMatrices = new Array(nodes.length);
  const childrenMap = new Map();
  const worldBox = new THREE.Box3();
  let totalTris = 0;
  let meshNodeCount = 0;

  function visit(nodeIdx, parentWorld) {
    const node = nodes[nodeIdx];
    if (!node) {
      errors.push(`Dangling node index ${nodeIdx}`);
      return;
    }

    // Name check
    const nm = node.name;
    if (!nm || !nm.trim()) {
      errors.push(`Node[${nodeIdx}] has empty name`);
    } else {
      nameCounts.set(nm, (nameCounts.get(nm) || 0) + 1);
      if (!nodeByName.has(nm)) nodeByName.set(nm, nodeIdx);
    }

    // Scale check (reject zero, negative, or non-finite scales!)
    const localM = nodeLocalMatrix(node);
    const dPos = new THREE.Vector3();
    const dQuat = new THREE.Quaternion();
    const dScl = new THREE.Vector3();
    localM.decompose(dPos, dQuat, dScl);
    for (const [axis, val] of [['x', dScl.x], ['y', dScl.y], ['z', dScl.z]]) {
      if (!Number.isFinite(val) || val <= 1e-4) {
        errors.push(`Invalid scale.${axis}=${val} on node "${nm || nodeIdx}"`);
      }
    }

    const worldM = parentWorld.clone().multiply(localM);
    worldMatrices[nodeIdx] = worldM;
    childrenMap.set(nodeIdx, node.children || []);

    // Mesh geometry bounds, triangles & PBR material check
    if (node.mesh !== undefined) {
      meshNodeCount++;
      const mesh = meshes[node.mesh];
      if (!mesh || !mesh.primitives?.length) {
        errors.push(`Node "${nm}" references empty mesh[${node.mesh}]`);
      } else {
        for (let pi = 0; pi < mesh.primitives.length; pi++) {
          const prim = mesh.primitives[pi];
          // PBR material check
          if (prim.material === undefined || !materials[prim.material]?.pbrMetallicRoughness) {
            errors.push(`Node "${nm}" prim[${pi}] missing pbrMetallicRoughness material`);
          }
          // Triangle count
          if (prim.indices !== undefined) {
            totalTris += (accessors[prim.indices]?.count || 0) / 3;
          } else if (prim.attributes?.POSITION !== undefined) {
            totalTris += (accessors[prim.attributes.POSITION]?.count || 0) / 3;
          }
          // World-space AABB from POSITION accessor min/max corners
          const posAcc = accessors[prim.attributes?.POSITION];
          if (posAcc?.min && posAcc?.max) {
            const pMin = posAcc.min;
            const pMax = posAcc.max;
            for (const x of [pMin[0], pMax[0]]) {
              for (const y of [pMin[1], pMax[1]]) {
                for (const z of [pMin[2], pMax[2]]) {
                  const v = new THREE.Vector3(x, y, z).applyMatrix4(worldM);
                  if (!Number.isFinite(v.x) || !Number.isFinite(v.y) || !Number.isFinite(v.z)) {
                    errors.push(`Non-finite vertex bound on node "${nm}"`);
                  } else {
                    worldBox.expandByPoint(v);
                  }
                }
              }
            }
          }
        }
      }
    }

    for (const cIdx of node.children || []) {
      visit(cIdx, worldM);
    }
  }

  const identity = new THREE.Matrix4();
  for (const rIdx of scene.nodes) visit(rIdx, identity);

  // 2. Duplicate names check
  const duplicates = [];
  for (const [nm, cnt] of nameCounts.entries()) {
    if (cnt > 1) duplicates.push(`${nm} (x${cnt})`);
  }
  if (duplicates.length > 0) {
    errors.push(`Duplicate node names: ${duplicates.join(', ')}`);
  }

  // 3. Bounds & metric dimensions sanity check
  const size = worldBox.isEmpty() ? new THREE.Vector3() : worldBox.getSize(new THREE.Vector3());
  if (worldBox.isEmpty() || size.x <= 0 || size.y <= 0 || size.z <= 0) {
    errors.push('Empty or degenerate world bounding box');
  } else {
    const dim = entry.dimensions;
    // Allow generous envelope tolerance for chamfered sights/attachments while catching cm/mm scale bugs (10x/100x off!)
    if (size.z > dim.length_m * 1.45 || size.z < dim.length_m * 0.45) {
      errors.push(`Length Z (${size.z.toFixed(3)}m) out of metric range for target ${dim.length_m}m`);
    }
    if (size.y > dim.height_m * 1.50 || size.y < dim.height_m * 0.45) {
      errors.push(`Height Y (${size.y.toFixed(3)}m) out of metric range for target ${dim.height_m}m`);
    }
    if (size.x > dim.width_m * 1.80 || size.x < dim.width_m * 0.35) {
      errors.push(`Width X (${size.x.toFixed(3)}m) out of metric range for target ${dim.width_m}m`);
    }
  }

  // 4. Required sockets & attachment slots check + -Z forward axis verification
  const missingSockets = [];
  const socketPositions = {};
  for (const skName of Object.keys(entry.sockets || {})) {
    const idx = nodeByName.get(skName);
    if (idx === undefined) {
      missingSockets.push(skName);
    } else {
      const p = new THREE.Vector3().setFromMatrixPosition(worldMatrices[idx]);
      socketPositions[skName] = [Number(p.x.toFixed(3)), Number(p.y.toFixed(3)), Number(p.z.toFixed(3))];
    }
  }
  if (missingSockets.length > 0) {
    errors.push(`Missing sockets/slots: ${missingSockets.join(', ')}`);
  }

  // Verify forward axis is strictly -Z for firearms & melee (muzzle Z < right grip Z)
  if (socketPositions.socket_muzzle && socketPositions.socket_grip_r && entry.category !== 'explosive') {
    if (!(socketPositions.socket_muzzle[2] < socketPositions.socket_grip_r[2])) {
      errors.push(`Forward axis violation: socket_muzzle.z (${socketPositions.socket_muzzle[2]}) is not < socket_grip_r.z (${socketPositions.socket_grip_r[2]})`);
    }
  }

  const isMeshyPbr = gltf.asset?.extras?.source === 'meshy_pbr';
  const textures = gltf.textures || [];

  // 5. Required articulated movable nodes check (procedural requires child geometry; meshy_pbr validates named anchor nodes)
  function hasMeshDescendant(idx) {
    if (nodes[idx]?.mesh !== undefined) return true;
    for (const c of childrenMap.get(idx) || []) {
      if (hasMeshDescendant(c)) return true;
    }
    return false;
  }
  const missingArticulated = [];
  for (const aname of entry.articulated_nodes || []) {
    const idx = nodeByName.get(aname);
    if (idx === undefined) {
      missingArticulated.push(`${aname} (missing)`);
    } else if (!isMeshyPbr && !hasMeshDescendant(idx)) {
      missingArticulated.push(`${aname} (no geometry)`);
    }
  }
  if (missingArticulated.length > 0) {
    errors.push(`Articulated node check failed: ${missingArticulated.join(', ')}`);
  }

  // 5b. Embedded PBR textures check for meshy_pbr hero assets
  if (isMeshyPbr) {
    const hasPbrTex = materials.some(
      (m) => m?.pbrMetallicRoughness?.baseColorTexture && (m.normalTexture || m.pbrMetallicRoughness?.metallicRoughnessTexture)
    );
    if (!hasPbrTex || textures.length === 0) {
      errors.push('Meshy PBR asset missing embedded BaseColor + Normal/MetallicRoughness textures');
    }
  }

  // 6. Triangle budget check
  const tris = Math.round(totalTris);
  const maxTris = isMeshyPbr
    ? Math.max(entry.lod_budget?.meshy_max_tris || 28000, entry.lod_budget?.lod0_max_tris || 5000)
    : (entry.lod_budget?.lod0_max_tris || 5000);
  if (tris <= 0) {
    errors.push('Zero triangles in GLB');
  } else if (tris > maxTris) {
    errors.push(`Triangle budget exceeded: ${tris} > lod0_max_tris (${maxTris})`);
  }

  return {
    id: entry.id,
    category: entry.category,
    source: isMeshyPbr ? 'meshy_pbr' : 'procedural',
    ok: errors.length === 0,
    tris,
    lod0_max_tris: maxTris,
    mesh_nodes: meshNodeCount,
    total_nodes: nodes.length,
    materials: materials.length,
    textures: textures.length,
    sockets_verified: Object.keys(socketPositions).length,
    articulated_verified: (entry.articulated_nodes || []).length - missingArticulated.length,
    bounds_m: {
      min: [Number(worldBox.min.x.toFixed(3)), Number(worldBox.min.y.toFixed(3)), Number(worldBox.min.z.toFixed(3))],
      max: [Number(worldBox.max.x.toFixed(3)), Number(worldBox.max.y.toFixed(3)), Number(worldBox.max.z.toFixed(3))],
      size: [Number(size.x.toFixed(3)), Number(size.y.toFixed(3)), Number(size.z.toFixed(3))]
    },
    errors,
    warnings
  };
}

function main() {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const glbDir = path.join(REPO_ROOT, manifest.conventions.output_dir || 'assets/arsenal/glb');

  const results = [];
  let passed = 0;
  let failed = 0;

  for (const entry of manifest.weapons) {
    const glbPath = path.join(glbDir, `${entry.id}.glb`);
    const res = verifyGlbAsset(entry, glbPath);
    results.push(res);
    if (res.ok) {
      passed++;
      console.log(`[PASS] ${res.id.padEnd(10)} tris=${String(res.tris).padStart(4)}/${res.lod0_max_tris}  nodes=${String(res.total_nodes).padStart(3)}  mats=${res.materials}  sockets=${res.sockets_verified}  size=(${res.bounds_m.size.join(' x ')}m)`);
    } else {
      failed++;
      console.error(`[FAIL] ${res.id.padEnd(10)} -> ${res.errors.join(' | ')}`);
    }
  }

  const report = {
    verified_at: new Date().toISOString(),
    total: results.length,
    passed,
    failed,
    all_passed: failed === 0,
    results
  };
  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
  console.log(`\nVerification complete: ${passed}/${results.length} PASSED, ${failed} FAILED. Report -> ${path.relative(REPO_ROOT, REPORT_PATH)}`);

  if (failed > 0) process.exit(1);
}

main();
