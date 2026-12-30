// Shared Chamfered/Beveled Geometry & Modular Weapon Components Layer
// All modules are authored in meters with forward = -Z, up = +Y, right = +X.
// Designed for crisp mechanical silhouettes, chamfered edges, and secondary details inside strict triangle budgets.

import * as THREE from 'three';

export class NameRegistry {
  constructor() {
    this.counts = new Map();
  }
  unique(base) {
    const clean = String(base || 'node').replace(/[^a-zA-Z0-9_]/g, '_');
    const n = this.counts.get(clean) || 0;
    this.counts.set(clean, n + 1);
    return n === 0 ? clean : `${clean}_${n}`;
  }
}

// Beveled rectangular prism along Z with crisp 45-degree chamfered edges (low-poly game-ready topology!)
export function makeBeveledBoxGeo(w, h, d, bevel = 0.003) {
  const b = Math.min(bevel, w * 0.28, h * 0.28, d * 0.28);
  const hw = Math.max(0.0005, w * 0.5 - b);
  const hh = Math.max(0.0005, h * 0.5 - b);

  const shape = new THREE.Shape();
  shape.moveTo(-hw + b, -hh);
  shape.lineTo(hw - b, -hh);
  shape.lineTo(hw, -hh + b);
  shape.lineTo(hw, hh - b);
  shape.lineTo(hw - b, hh);
  shape.lineTo(-hw + b, hh);
  shape.lineTo(-hw, hh - b);
  shape.lineTo(-hw, -hh + b);
  shape.closePath();

  const depth = Math.max(0.001, d - 2 * b);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 1,
    curveSegments: 1
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

// Cylindrical component oriented along the Z axis (default barrel/tube/suppressor axis) with optional chamfered rims
export function makeBeveledTubeGeo(radius, length, radialSegs = 12, chamfer = 0.002) {
  const c = Math.min(chamfer, radius * 0.25, length * 0.15);
  const hl = length * 0.5;
  const pts = [
    new THREE.Vector2(0.0002, -hl),
    new THREE.Vector2(Math.max(0.0004, radius - c), -hl),
    new THREE.Vector2(radius, -hl + c),
    new THREE.Vector2(radius, hl - c),
    new THREE.Vector2(Math.max(0.0004, radius - c), hl),
    new THREE.Vector2(0.0002, hl)
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.rotateX(Math.PI * 0.5); // Align Y lathe axis -> Z barrel axis
  geo.computeVertexNormals();
  return geo;
}

export function addMesh(parent, names, baseName, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = names.unique(baseName);
  mesh.position.set(pos[0], pos[1], pos[2]);
  if (rot[0] || rot[1] || rot[2]) mesh.rotation.set(rot[0], rot[1], rot[2]);
  parent.add(mesh);
  return mesh;
}

// Shared Picatinny MIL-STD-1913 rail strip with distinct cross-slots
export function buildPicatinnyRail(parent, names, mat, { x = 0, y = 0, zCenter = 0, length = 0.16, width = 0.021, height = 0.008, rotZ = 0 } = {}) {
  const g = new THREE.Group();
  g.name = names.unique('mod_picatinny_rail');
  g.position.set(x, y, zCenter);
  if (rotZ) g.rotation.z = rotZ;

  // Base spline
  addMesh(g, names, 'rail_base', makeBeveledBoxGeo(width, height * 0.55, length, 0.0012), mat, [0, -height * 0.18, 0]);

  // Cross-slot teeth (spaced every ~14mm to stay sleek within LOD0 triangle budget)
  const step = 0.015;
  const count = Math.max(2, Math.min(12, Math.floor(length / step)));
  const toothD = step * 0.52;
  const toothGeo = new THREE.BoxGeometry(width * 0.96, height * 0.48, toothD);
  const startZ = -((count - 1) * step) * 0.5;
  for (let i = 0; i < count; i++) {
    addMesh(g, names, 'rail_lug', toothGeo, mat, [0, height * 0.24, startZ + i * step]);
  }
  parent.add(g);
  return g;
}

// Shared barrel assembly: stepped barrel + bore recess + optional muzzle brake or suppressor
export function buildBarrelAssembly(parent, names, mats, {
  y = 0.016,
  zStart = -0.20,
  barrelLen = 0.25,
  radius = 0.0095,
  muzzleBrake = false,
  suppressorLen = 0
} = {}) {
  const g = new THREE.Group();
  g.name = names.unique('mod_barrel_assembly');

  const barrelCenterZ = zStart - barrelLen * 0.5;
  addMesh(g, names, 'barrel_tube', makeBeveledTubeGeo(radius, barrelLen, 12, 0.0015), mats.barrel, [0, y, barrelCenterZ]);
  // Barrel collar / nut at receiver junction
  addMesh(g, names, 'barrel_collar', makeBeveledTubeGeo(radius * 1.42, 0.022, 10, 0.0015), mats.accent, [0, y, zStart - 0.011]);

  let tipZ = zStart - barrelLen;
  if (suppressorLen > 0) {
    const supR = Math.max(0.0165, radius * 1.85);
    addMesh(g, names, 'suppressor_collar', makeBeveledTubeGeo(supR * 0.92, 0.018, 12, 0.0015), mats.accent, [0, y, tipZ - 0.009]);
    addMesh(g, names, 'suppressor_can', makeBeveledTubeGeo(supR, suppressorLen, 14, 0.0025), mats.barrel, [0, y, tipZ - suppressorLen * 0.5]);
    tipZ -= suppressorLen;
  } else if (muzzleBrake) {
    const brakeLen = 0.048;
    addMesh(g, names, 'muzzle_brake', makeBeveledBoxGeo(radius * 2.5, radius * 2.3, brakeLen, 0.0025), mats.accent, [0, y, tipZ - brakeLen * 0.5]);
    // Side compensator ports
    addMesh(g, names, 'brake_port_l', new THREE.BoxGeometry(0.002, radius * 1.1, brakeLen * 0.5), mats.bore, [-radius * 1.24, y, tipZ - brakeLen * 0.52]);
    addMesh(g, names, 'brake_port_r', new THREE.BoxGeometry(0.002, radius * 1.1, brakeLen * 0.5), mats.bore, [radius * 1.24, y, tipZ - brakeLen * 0.52]);
    tipZ -= brakeLen;
  }

  // Dark inner bore recess at muzzle crown
  addMesh(g, names, 'muzzle_bore', makeBeveledTubeGeo(radius * 0.62, 0.006, 10, 0.0005), mats.bore, [0, y, tipZ - 0.001]);
  parent.add(g);
  return { group: g, tipZ };
}

// Shared ergonomic pistol grip with backstrap chamfer & flared magwell heel
export function buildPistolGrip(parent, names, mats, {
  x = 0, y = -0.056, z = 0.012,
  width = 0.032, height = 0.105, depth = 0.046,
  angleX = -0.24
} = {}) {
  const g = new THREE.Group();
  g.name = names.unique('mod_pistol_grip');
  g.position.set(x, y, z);
  g.rotation.x = angleX;

  addMesh(g, names, 'grip_body', makeBeveledBoxGeo(width, height, depth, 0.0045), mats.grip, [0, 0, 0]);
  // Grip texture side panels
  addMesh(g, names, 'grip_panel_l', makeBeveledBoxGeo(0.003, height * 0.72, depth * 0.66, 0.001), mats.accent, [-width * 0.49, 0, 0.002]);
  addMesh(g, names, 'grip_panel_r', makeBeveledBoxGeo(0.003, height * 0.72, depth * 0.66, 0.001), mats.accent, [width * 0.49, 0, 0.002]);
  // Flared base collar
  addMesh(g, names, 'grip_heel', makeBeveledBoxGeo(width * 1.08, 0.010, depth * 1.08, 0.002), mats.accent, [0, -height * 0.5, 0]);
  parent.add(g);
  return g;
}

// Shared trigger guard (static on receiver) + articulated node_trigger (pivots at upper pin)
export function buildTriggerAssembly(receiverParent, rootParent, names, mats, { y = -0.030, z = -0.042, guardLen = 0.054 } = {}) {
  const guard = new THREE.Group();
  guard.name = names.unique('mod_trigger_guard');
  guard.position.set(0, y, z);
  addMesh(guard, names, 'guard_bottom', makeBeveledBoxGeo(0.013, 0.006, guardLen, 0.0015), mats.accent, [0, -0.018, 0]);
  addMesh(guard, names, 'guard_front', makeBeveledBoxGeo(0.013, 0.024, 0.007, 0.0015), mats.accent, [0, -0.006, -guardLen * 0.48], [0.22, 0, 0]);
  receiverParent.add(guard);

  // Articulated movable node_trigger pivoted at upper hinge so animation rotates node_trigger.rotation.x!
  const trigNode = new THREE.Group();
  trigNode.name = 'node_trigger';
  trigNode.position.set(0, y + 0.004, z + 0.008);
  addMesh(trigNode, names, 'trigger_shoe', makeBeveledBoxGeo(0.006, 0.022, 0.007, 0.0012), mats.accent, [0, -0.011, -0.003], [0.28, 0, 0]);
  rootParent.add(trigNode);
  return trigNode;
}

// Shared articulated safety / fire-selector switch pivoted on receiver side
export function buildSafetySelector(rootParent, names, mats, { x = 0.020, y = 0.002, z = -0.022, leverLen = 0.026 } = {}) {
  const safety = new THREE.Group();
  safety.name = 'node_safety';
  safety.position.set(x, y, z);
  addMesh(safety, names, 'safety_pin', makeBeveledTubeGeo(0.005, 0.008, 8, 0.001), mats.accent, [0, 0, 0], [0, Math.PI * 0.5, 0]);
  addMesh(safety, names, 'safety_lever', makeBeveledBoxGeo(0.005, 0.007, leverLen, 0.0012), mats.accent, [0.002, 0, -leverLen * 0.42]);
  rootParent.add(safety);
  return safety;
}

// Shared detachable magazine module (curved banana, STANAG, SMG stick, top P90, LMG ammo box, pistol mag, shotgun tube)
export function buildMagazineModule(rootParent, names, mats, style, { y = -0.095, z = -0.140, gripAngle = -0.22 } = {}) {
  const mag = new THREE.Group();
  mag.name = 'node_magazine';

  if (style === 'pistol') {
    mag.position.set(0, -0.056, 0.012);
    mag.rotation.x = gripAngle;
    addMesh(mag, names, 'mag_body', makeBeveledBoxGeo(0.022, 0.096, 0.032, 0.002), mats.magazine, [0, -0.006, 0]);
    addMesh(mag, names, 'mag_baseplate', makeBeveledBoxGeo(0.031, 0.011, 0.044, 0.002), mats.accent, [0, -0.056, -0.002]);
  } else if (style === 'in_grip') {
    mag.position.set(0, -0.115, -0.012);
    mag.rotation.x = -0.08;
    addMesh(mag, names, 'mag_stick', makeBeveledBoxGeo(0.024, 0.145, 0.032, 0.002), mats.magazine, [0, 0, 0]);
    addMesh(mag, names, 'mag_floorplate', makeBeveledBoxGeo(0.029, 0.010, 0.038, 0.002), mats.accent, [0, -0.075, 0]);
  } else if (style === 'curved_smg' || style === 'straight_smg') {
    mag.position.set(0, y, z);
    const tilt = style === 'curved_smg' ? 0.24 : 0.05;
    addMesh(mag, names, 'mag_upper', makeBeveledBoxGeo(0.026, 0.095, 0.038, 0.0025), mats.magazine, [0, 0.02, 0], [tilt * 0.6, 0, 0]);
    addMesh(mag, names, 'mag_lower', makeBeveledBoxGeo(0.026, 0.095, 0.038, 0.0025), mats.magazine, [0, -0.062, -Math.sin(tilt) * 0.08], [tilt * 1.4, 0, 0]);
    addMesh(mag, names, 'mag_baseplate', makeBeveledBoxGeo(0.031, 0.010, 0.043, 0.002), mats.accent, [0, -0.110, -Math.sin(tilt) * 0.125], [tilt * 1.4, 0, 0]);
  } else if (style === 'top_p90') {
    mag.position.set(0, 0.052, -0.040);
    addMesh(mag, names, 'mag_p90_housing', makeBeveledBoxGeo(0.048, 0.028, 0.265, 0.0035), mats.magazine, [0, 0, 0]);
    addMesh(mag, names, 'mag_p90_rounds', makeBeveledBoxGeo(0.036, 0.014, 0.220, 0.002), mats.brass, [0, -0.002, 0.008]);
  } else if (style === 'banana_ak' || style === 'curved_rifle') {
    mag.position.set(0, y, z);
    addMesh(mag, names, 'mag_upper', makeBeveledBoxGeo(0.032, 0.096, 0.060, 0.003), mats.magazine, [0, 0.024, 0], [0.18, 0, 0]);
    addMesh(mag, names, 'mag_lower', makeBeveledBoxGeo(0.031, 0.100, 0.058, 0.003), mats.magazine, [0, -0.060, -0.030], [0.42, 0, 0]);
    addMesh(mag, names, 'mag_spine_rib', makeBeveledBoxGeo(0.010, 0.105, 0.010, 0.0015), mats.accent, [0, -0.018, 0.022], [0.30, 0, 0]);
    addMesh(mag, names, 'mag_floorplate', makeBeveledBoxGeo(0.036, 0.010, 0.064, 0.002), mats.accent, [0, -0.108, -0.052], [0.42, 0, 0]);
  } else if (style === 'stanag' || style === 'bullpup_rear') {
    mag.position.set(0, y, z);
    addMesh(mag, names, 'mag_upper', makeBeveledBoxGeo(0.030, 0.085, 0.058, 0.0025), mats.magazine, [0, 0.024, 0], [0.06, 0, 0]);
    addMesh(mag, names, 'mag_lower', makeBeveledBoxGeo(0.029, 0.085, 0.057, 0.0025), mats.magazine, [0, -0.055, -0.012], [0.20, 0, 0]);
    addMesh(mag, names, 'mag_floorplate', makeBeveledBoxGeo(0.034, 0.009, 0.062, 0.002), mats.accent, [0, -0.098, -0.022], [0.20, 0, 0]);
  } else if (style === 'sniper_box' || style === 'sniper_flush') {
    const h = style === 'sniper_flush' ? 0.065 : 0.115;
    mag.position.set(0, y + (style === 'sniper_flush' ? 0.03 : 0.01), z);
    addMesh(mag, names, 'mag_sniper', makeBeveledBoxGeo(0.034, h, 0.072, 0.003), mats.magazine, [0, 0, 0], [0.05, 0, 0]);
    addMesh(mag, names, 'mag_floorplate', makeBeveledBoxGeo(0.039, 0.010, 0.078, 0.002), mats.accent, [0, -h * 0.5, -0.002], [0.05, 0, 0]);
  } else if (style === 'lmg_box') {
    mag.position.set(-0.016, -0.102, -0.135);
    addMesh(mag, names, 'mag_drum_box', makeBeveledBoxGeo(0.105, 0.128, 0.122, 0.006), mats.magazine, [0, 0, 0]);
    addMesh(mag, names, 'mag_feed_latch', makeBeveledBoxGeo(0.042, 0.022, 0.036, 0.002), mats.accent, [0.016, 0.068, 0]);
  } else if (style === 'shotgun_tube') {
    mag.position.set(0, -0.004, z);
    addMesh(mag, names, 'mag_tube_cap', makeBeveledTubeGeo(0.0135, 0.036, 12, 0.002), mats.accent, [0, 0, 0]);
  }

  rootParent.add(mag);
  return mag;
}

// Shared iron sights (front sight post with protective ears + rear aperture/notch sight)
export function buildIronSights(parent, names, mats, { y = 0.044, zRear = 0.02, zFront = -0.50, tallAFrame = false } = {}) {
  const g = new THREE.Group();
  g.name = names.unique('mod_iron_sights');

  // Rear sight base & protective wings
  addMesh(g, names, 'rear_sight_base', makeBeveledBoxGeo(0.022, 0.012, 0.020, 0.0015), mats.accent, [0, y, zRear]);
  addMesh(g, names, 'rear_sight_ear_l', makeBeveledBoxGeo(0.004, 0.012, 0.014, 0.0008), mats.accent, [-0.008, y + 0.009, zRear]);
  addMesh(g, names, 'rear_sight_ear_r', makeBeveledBoxGeo(0.004, 0.012, 0.014, 0.0008), mats.accent, [0.008, y + 0.009, zRear]);

  // Front sight tower & post
  const towerH = tallAFrame ? 0.044 : 0.022;
  addMesh(g, names, 'front_sight_base', makeBeveledBoxGeo(0.014, towerH, 0.024, 0.0018), mats.accent, [0, y + towerH * 0.35 - 0.006, zFront]);
  addMesh(g, names, 'front_sight_post', new THREE.BoxGeometry(0.003, 0.012, 0.004), mats.accent, [0, y + towerH * 0.85, zFront]);
  parent.add(g);
  return g;
}

// Shared tactical scope / optic assembly (compact, long, heavy_sniper, aug_integrated)
export function buildScopeAssembly(parent, names, mats, variant, { y = 0.072, z = -0.115 } = {}) {
  const g = new THREE.Group();
  g.name = names.unique('mod_optic_scope');
  g.position.set(0, y, z);

  const isHeavy = variant === 'heavy_sniper';
  const isCompact = variant === 'compact' || variant === 'aug_integrated';
  const tubeLen = isHeavy ? 0.30 : (isCompact ? 0.16 : 0.25);
  const tubeR = isHeavy ? 0.019 : 0.015;
  const objR = isHeavy ? 0.029 : (isCompact ? 0.020 : 0.024);

  // Scope rings / mount risers
  addMesh(g, names, 'scope_mount_rear', makeBeveledBoxGeo(0.022, 0.028, 0.018, 0.002), mats.accent, [0, -0.018, tubeLen * 0.22]);
  addMesh(g, names, 'scope_mount_front', makeBeveledBoxGeo(0.022, 0.028, 0.018, 0.002), mats.accent, [0, -0.018, -tubeLen * 0.22]);

  // Main scope tube + objective bell + ocular bell + glass lenses + elevation/windage turrets
  addMesh(g, names, 'scope_tube', makeBeveledTubeGeo(tubeR, tubeLen, 14, 0.002), mats.barrel, [0, 0, 0]);
  addMesh(g, names, 'scope_objective', makeBeveledTubeGeo(objR, 0.068, 14, 0.0025), mats.barrel, [0, 0, -tubeLen * 0.48]);
  addMesh(g, names, 'scope_ocular', makeBeveledTubeGeo(tubeR * 1.24, 0.052, 14, 0.002), mats.barrel, [0, 0, tubeLen * 0.48]);
  addMesh(g, names, 'scope_lens_front', makeBeveledTubeGeo(objR * 0.84, 0.005, 12, 0.0005), mats.lens, [0, 0, -tubeLen * 0.48 - 0.033]);
  addMesh(g, names, 'scope_lens_rear', makeBeveledTubeGeo(tubeR * 1.02, 0.005, 12, 0.0005), mats.lens, [0, 0, tubeLen * 0.48 + 0.025]);
  // Elevation & windage adjustment turrets
  addMesh(g, names, 'scope_turret_top', makeBeveledTubeGeo(0.009, 0.014, 10, 0.001), mats.accent, [0, tubeR + 0.006, 0], [Math.PI * 0.5, 0, 0]);
  addMesh(g, names, 'scope_turret_side', makeBeveledTubeGeo(0.008, 0.012, 10, 0.001), mats.accent, [tubeR + 0.005, 0, 0], [0, Math.PI * 0.5, 0]);

  parent.add(g);
  return g;
}

// Shared stock assemblies (wood_ak, carbine_m4, collapsible, folding, folding_skeleton, thumbhole_awp, marksman, sniper_scout, lmg_heavy, traditional, tactical_pistol, wire)
export function buildStockAssembly(parent, names, mats, stockType, { zStart = 0.065, y = -0.008 } = {}) {
  const g = new THREE.Group();
  g.name = names.unique('mod_stock_assembly');

  if (stockType === 'wood_ak' || stockType === 'traditional') {
    const len = 0.235;
    addMesh(g, names, 'stock_body', makeBeveledBoxGeo(0.040, 0.088, len, 0.006), mats.furniture, [0, y - 0.024, zStart + len * 0.48], [-0.15, 0, 0]);
    addMesh(g, names, 'stock_buttpad', makeBeveledBoxGeo(0.042, 0.098, 0.014, 0.003), mats.grip, [0, y - 0.040, zStart + len * 0.96]);
  } else if (stockType === 'carbine_m4' || stockType === 'tactical_pistol') {
    addMesh(g, names, 'buffer_tube', makeBeveledTubeGeo(0.016, 0.185, 12, 0.002), mats.accent, [0, y + 0.008, zStart + 0.092]);
    addMesh(g, names, 'stock_crane', makeBeveledBoxGeo(0.044, 0.104, 0.125, 0.005), mats.furniture, [0, y - 0.018, zStart + 0.175]);
    addMesh(g, names, 'stock_buttpad', makeBeveledBoxGeo(0.046, 0.112, 0.014, 0.003), mats.grip, [0, y - 0.022, zStart + 0.238]);
  } else if (stockType === 'collapsible' || stockType === 'wire') {
    const len = stockType === 'wire' ? 0.11 : 0.18;
    addMesh(g, names, 'stock_rod_l', makeBeveledTubeGeo(0.005, len, 8, 0.001), mats.accent, [-0.018, y + 0.004, zStart + len * 0.5]);
    addMesh(g, names, 'stock_rod_r', makeBeveledTubeGeo(0.005, len, 8, 0.001), mats.accent, [0.018, y + 0.004, zStart + len * 0.5]);
    addMesh(g, names, 'stock_butt', makeBeveledBoxGeo(0.042, 0.088, 0.018, 0.003), mats.grip, [0, y - 0.010, zStart + len]);
  } else if (stockType === 'folding' || stockType === 'folding_skeleton') {
    const len = 0.21;
    addMesh(g, names, 'stock_hinge', makeBeveledBoxGeo(0.036, 0.044, 0.022, 0.003), mats.accent, [0, y, zStart + 0.008]);
    addMesh(g, names, 'stock_top_bar', makeBeveledBoxGeo(0.016, 0.018, len, 0.0025), mats.furniture, [0, y + 0.012, zStart + len * 0.5]);
    addMesh(g, names, 'stock_bot_bar', makeBeveledBoxGeo(0.014, 0.014, len * 0.96, 0.002), mats.furniture, [0, y - 0.034, zStart + len * 0.49], [-0.14, 0, 0]);
    addMesh(g, names, 'stock_buttpad', makeBeveledBoxGeo(0.038, 0.096, 0.018, 0.003), mats.grip, [0, y - 0.018, zStart + len]);
  } else if (stockType === 'thumbhole_awp' || stockType === 'marksman' || stockType === 'sniper_scout' || stockType === 'lmg_heavy') {
    const len = stockType === 'lmg_heavy' ? 0.22 : 0.26;
    addMesh(g, names, 'stock_upper', makeBeveledBoxGeo(0.042, 0.048, len, 0.005), mats.furniture, [0, y + 0.006, zStart + len * 0.48]);
    addMesh(g, names, 'stock_cheekpiece', makeBeveledBoxGeo(0.038, 0.022, len * 0.44, 0.004), mats.grip, [0, y + 0.034, zStart + len * 0.44]);
    addMesh(g, names, 'stock_lower_strut', makeBeveledBoxGeo(0.036, 0.026, len * 0.84, 0.004), mats.furniture, [0, y - 0.056, zStart + len * 0.56], [0.06, 0, 0]);
    addMesh(g, names, 'stock_buttpad', makeBeveledBoxGeo(0.044, 0.112, 0.020, 0.003), mats.grip, [0, y - 0.018, zStart + len * 0.96]);
  }

  parent.add(g);
  return g;
}

// Shared folded tactical bipod under forend
export function buildFoldedBipod(parent, names, mats, { y = -0.034, z = -0.42, len = 0.17 } = {}) {
  const g = new THREE.Group();
  g.name = names.unique('mod_folded_bipod');
  addMesh(g, names, 'bipod_mount', makeBeveledBoxGeo(0.036, 0.016, 0.028, 0.002), mats.accent, [0, y, z]);
  addMesh(g, names, 'bipod_leg_l', makeBeveledTubeGeo(0.007, len, 8, 0.001), mats.barrel, [-0.024, y - 0.006, z + len * 0.48]);
  addMesh(g, names, 'bipod_leg_r', makeBeveledTubeGeo(0.007, len, 8, 0.001), mats.barrel, [0.024, y - 0.006, z + len * 0.48]);
  parent.add(g);
  return g;
}

// Shared socket & attachment slot Empty nodes (strictly scale 1,1,1; forward -Z)
export function buildSocketsAndSlots(rootParent, socketsMap) {
  const socketsGroup = new THREE.Group();
  socketsGroup.name = 'sockets';
  const slotsGroup = new THREE.Group();
  slotsGroup.name = 'slots';

  for (const [key, coords] of Object.entries(socketsMap || {})) {
    const empty = new THREE.Object3D();
    empty.name = key;
    empty.position.set(coords[0], coords[1], coords[2]);
    if (key.startsWith('slot_')) {
      slotsGroup.add(empty);
    } else {
      socketsGroup.add(empty);
    }
  }
  rootParent.add(slotsGroup);
  rootParent.add(socketsGroup);
}
