// 3D Procedural First-Person Weapon Viewmodels & Third-Person CS2 CT/T Character Meshes
import * as THREE from '/vendor/three.module.js';

const sharedMats = {
  gunMetal: new THREE.MeshStandardMaterial({ color: 0x282c32, roughness: 0.36, metalness: 0.82 }),
  darkSteel: new THREE.MeshStandardMaterial({ color: 0x181a1e, roughness: 0.44, metalness: 0.72 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xc2c8cf, roughness: 0.22, metalness: 0.92 }),
  akWood: new THREE.MeshStandardMaterial({ color: 0x8b461f, roughness: 0.62, metalness: 0.08 }),
  awpGreen: new THREE.MeshStandardMaterial({ color: 0x3b4f37, roughness: 0.55, metalness: 0.14 }),
  gloveCt: new THREE.MeshStandardMaterial({ color: 0x233042, roughness: 0.75 }),
  gloveT: new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.78 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xd4a37b, roughness: 0.7 }),
  c4Body: new THREE.MeshStandardMaterial({ color: 0x8e8368, roughness: 0.72 }),
  c4Screen: new THREE.MeshBasicMaterial({ color: 0x44ff66 }),
  c4Led: new THREE.MeshBasicMaterial({ color: 0xff2b2b }),
  muzzleFlash: new THREE.MeshBasicMaterial({ color: 0xffe28a, transparent: true, opacity: 0.92 }),
  ctSuit: new THREE.MeshStandardMaterial({ color: 0x23395b, roughness: 0.72 }),
  ctVest: new THREE.MeshStandardMaterial({ color: 0x182334, roughness: 0.62, metalness: 0.2 }),
  ctVisor: new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.25, metalness: 0.7 }),
  tShirt: new THREE.MeshStandardMaterial({ color: 0xc29b68, roughness: 0.8 }),
  tPants: new THREE.MeshStandardMaterial({ color: 0x4a4238, roughness: 0.82 }),
  tVest: new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.72 }),
  tHeadwrap: new THREE.MeshStandardMaterial({ color: 0x8f2d24, roughness: 0.82 })
};

function box(w, h, d, mat, x = 0, y = 0, z = 0, rx = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (rx) m.rotation.x = rx;
  return m;
}

function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, rotX = Math.PI / 2) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 12), mat);
  m.position.set(x, y, z);
  m.rotation.x = rotX;
  return m;
}

export function buildWeaponMesh(weaponId, team = 'CT', isFirstPerson = true) {
  const g = new THREE.Group();
  const glove = team === 'T' ? sharedMats.gloveT : sharedMats.gloveCt;

  if (isFirstPerson) {
    // Forearms & tactical gloves
    const rightArm = box(0.065, 0.065, 0.34, glove, 0.03, -0.09, 0.16, 0.18);
    const leftArm = box(0.06, 0.06, 0.38, glove, -0.06, -0.08, -0.04, 0.14);
    leftArm.rotation.y = 0.24;
    g.add(rightArm, leftArm);
  }

  let muzzleZ = -0.55;

  switch (weaponId) {
    case 'ak47': {
      g.add(box(0.052, 0.075, 0.34, sharedMats.gunMetal, 0, 0, -0.08));          // Receiver
      g.add(box(0.048, 0.062, 0.22, sharedMats.akWood, 0, -0.005, -0.34));       // Wooden handguard
      g.add(box(0.044, 0.08, 0.21, sharedMats.akWood, 0, -0.03, 0.18, -0.18));   // Wooden stock
      g.add(cyl(0.012, 0.014, 0.34, sharedMats.darkSteel, 0, 0.012, -0.58));     // Barrel
      g.add(cyl(0.01, 0.01, 0.24, sharedMats.gunMetal, 0, 0.034, -0.46));        // Gas tube
      g.add(box(0.008, 0.035, 0.02, sharedMats.darkSteel, 0, 0.038, -0.71));     // Front sight post
      g.add(box(0.038, 0.18, 0.065, sharedMats.darkSteel, 0, -0.12, -0.16, 0.34)); // Banana mag
      g.add(box(0.036, 0.11, 0.045, sharedMats.akWood, 0, -0.08, 0.03, -0.24));  // Grip
      muzzleZ = -0.76;
      break;
    }
    case 'm4a1s': {
      g.add(box(0.054, 0.082, 0.33, sharedMats.gunMetal, 0, 0, -0.07));          // Receiver + carry rail
      g.add(box(0.026, 0.022, 0.18, sharedMats.darkSteel, 0, 0.052, -0.06));     // Carry handle
      g.add(cyl(0.024, 0.024, 0.24, sharedMats.darkSteel, 0, 0.006, -0.35));     // Handguard
      g.add(cyl(0.013, 0.013, 0.16, sharedMats.gunMetal, 0, 0.006, -0.53));      // Barrel
      g.add(cyl(0.021, 0.021, 0.24, sharedMats.darkSteel, 0, 0.006, -0.71));     // Iconic Suppressor!
      g.add(box(0.045, 0.09, 0.20, sharedMats.darkSteel, 0, -0.01, 0.18));       // Crane stock
      g.add(box(0.036, 0.16, 0.06, sharedMats.gunMetal, 0, -0.11, -0.13, 0.12)); // STANAG mag
      muzzleZ = -0.84;
      break;
    }
    case 'awp':
    case 'ssg08': {
      const stockMat = weaponId === 'awp' ? sharedMats.awpGreen : sharedMats.darkSteel;
      g.add(box(0.058, 0.085, 0.56, stockMat, 0, -0.015, -0.08));                // Composite chassis
      g.add(box(0.05, 0.10, 0.24, stockMat, 0, -0.025, 0.28));                   // Thumbhole stock
      g.add(cyl(0.015, 0.018, 0.56, sharedMats.gunMetal, 0, 0.022, -0.62));      // Heavy free-float barrel
      g.add(box(0.036, 0.034, 0.055, sharedMats.darkSteel, 0, 0.022, -0.90));    // Muzzle brake
      // Telescopic Sniper Scope
      g.add(cyl(0.022, 0.022, 0.30, sharedMats.darkSteel, 0, 0.078, -0.12));
      g.add(cyl(0.030, 0.024, 0.07, sharedMats.darkSteel, 0, 0.078, -0.29));
      g.add(cyl(0.026, 0.022, 0.06, sharedMats.darkSteel, 0, 0.078, 0.05));
      muzzleZ = -0.94;
      break;
    }
    case 'deagle': {
      g.add(box(0.046, 0.064, 0.26, sharedMats.chrome, 0, 0.015, -0.14));        // Heavy triangular slide
      g.add(box(0.04, 0.115, 0.052, sharedMats.darkSteel, 0, -0.06, -0.03, -0.22));
      muzzleZ = -0.29;
      break;
    }
    case 'usps':
    case 'glock': {
      const silenced = weaponId === 'usps';
      g.add(box(0.038, 0.052, 0.21, sharedMats.gunMetal, 0, 0.01, -0.11));
      g.add(box(0.035, 0.105, 0.046, sharedMats.darkSteel, 0, -0.058, -0.03, -0.2));
      if (silenced) {
        g.add(cyl(0.017, 0.017, 0.18, sharedMats.darkSteel, 0, 0.014, -0.30));
        muzzleZ = -0.40;
      } else {
        muzzleZ = -0.23;
      }
      break;
    }
    case 'mp9': {
      g.add(box(0.05, 0.076, 0.28, sharedMats.darkSteel, 0, 0.005, -0.12));
      g.add(box(0.03, 0.17, 0.038, sharedMats.gunMetal, 0, -0.10, -0.15));
      g.add(cyl(0.013, 0.013, 0.12, sharedMats.gunMetal, 0, 0.01, -0.31));
      muzzleZ = -0.38;
      break;
    }
    case 'c4': {
      g.add(box(0.18, 0.08, 0.24, sharedMats.c4Body, 0, -0.01, -0.16, 0.25));
      g.add(box(0.08, 0.01, 0.045, sharedMats.c4Screen, 0.02, 0.036, -0.20, 0.25));
      g.add(box(0.016, 0.016, 0.016, sharedMats.c4Led, -0.05, 0.038, -0.21));
      muzzleZ = -0.25;
      break;
    }
    case 'he':
    case 'flash':
    case 'smoke': {
      const col = weaponId === 'he' ? 0x3b5336 : (weaponId === 'flash' ? 0x808c94 : 0x5c6468);
      const gm = new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.4 });
      g.add(cyl(0.038, 0.038, 0.13, gm, 0, 0.01, -0.16, 0));
      g.add(box(0.02, 0.035, 0.025, sharedMats.chrome, 0, 0.085, -0.16));
      muzzleZ = -0.20;
      break;
    }
    case 'knife':
    default: {
      g.add(box(0.028, 0.034, 0.12, sharedMats.darkSteel, 0.02, -0.02, -0.08, 0.35));
      g.add(box(0.008, 0.038, 0.20, sharedMats.chrome, 0.02, 0.02, -0.23, 0.35));
      muzzleZ = -0.32;
      break;
    }
  }

  // Muzzle flash star mesh (hidden until shot)
  const flash = new THREE.Group();
  const f1 = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.18), sharedMats.muzzleFlash);
  const f2 = f1.clone();
  f2.rotation.z = Math.PI / 4;
  flash.add(f1, f2);
  flash.position.set(0, 0.016, muzzleZ);
  flash.visible = false;
  g.add(flash);
  g.userData.muzzleFlash = flash;
  g.userData.muzzlePos = new THREE.Vector3(0, 0.016, muzzleZ);

  return g;
}

// Build Third-Person CS2 Soldier Mesh (CT Special Forces vs T Dust2 Elite Crew)
// Articulated rig: pelvis -> (thigh -> shin -> foot) x2, pelvis -> spine -> (neck/head, shoulders/arms/weapon).
// Legs are driven by two-bone IK with planted feet, so the body never "swings at the waist".
const RIG = {
  THIGH: 0.42,
  SHIN: 0.42,
  ANKLE_H: 0.06,
  HIP_W: 0.12,
  STAND_HIP: 0.875,   // slight knee bend when standing
  CROUCH_HIP: 0.44,
  SPINE_OFF: 0.06,
  SHOULDER_H: 0.44,
  NECK_H: 0.52
};
const LEG_REACH = RIG.THIGH + RIG.SHIN - 0.004;
const bootMat = new THREE.MeshStandardMaterial({ color: 0x1c1a17, roughness: 0.85 });
const _up = new THREE.Vector3(0, 0, 1);

// Box spanning two points (used for arm segments)
function limb(a, b, thick, mat) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const dir = to.clone().sub(from);
  const len = dir.length();
  const m = new THREE.Mesh(new THREE.BoxGeometry(thick, thick, len), mat);
  m.position.copy(from).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(_up, dir.normalize());
  return m;
}

function buildLeg(side, legMat) {
  const hip = new THREE.Group();
  hip.rotation.order = 'ZXY'; // abduction applied after flexion
  hip.position.set(side * RIG.HIP_W, 0, 0);
  hip.add(box(0.18, RIG.THIGH, 0.2, legMat, 0, -RIG.THIGH / 2, 0));

  const knee = new THREE.Group();
  knee.position.set(0, -RIG.THIGH, 0);
  knee.add(box(0.16, RIG.SHIN, 0.18, legMat, 0, -RIG.SHIN / 2, 0));
  knee.add(box(0.17, 0.12, 0.08, bootMat, 0, -0.02, -0.09)); // knee pad
  hip.add(knee);

  const ankle = new THREE.Group();
  ankle.position.set(0, -RIG.SHIN, 0);
  ankle.add(box(0.17, 0.14, 0.2, bootMat, 0, 0.0, 0.0));         // boot shaft
  ankle.add(box(0.16, 0.08, 0.3, bootMat, 0, -0.02, -0.07));      // boot sole/toe
  knee.add(ankle);

  return { hip, knee, ankle };
}

export function createSoldierMesh(team = 'CT') {
  const root = new THREE.Group();
  const isCT = team === 'CT';

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const legMat = isCT ? sharedMats.ctSuit : sharedMats.tPants;
  const torsoMat = isCT ? sharedMats.ctSuit : sharedMats.tShirt;
  const vestMat = isCT ? sharedMats.ctVest : sharedMats.tVest;

  // Pelvis (moves up/down, never twists)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, RIG.STAND_HIP, 0);
  pelvis.add(box(0.44, 0.2, 0.25, legMat, 0, 0.02, 0));
  pelvis.add(box(0.46, 0.06, 0.27, sharedMats.darkSteel, 0, 0.1, 0)); // belt
  bodyGroup.add(pelvis);

  const leftLeg = buildLeg(-1, legMat);
  const rightLeg = buildLeg(1, legMat);
  pelvis.add(leftLeg.hip, rightLeg.hip);

  // Spine / chest
  const spine = new THREE.Group();
  spine.position.set(0, RIG.SPINE_OFF, 0);
  spine.add(box(0.48, 0.52, 0.27, torsoMat, 0, 0.26, 0));
  spine.add(box(0.52, 0.4, 0.31, vestMat, 0, 0.29, 0));
  pelvis.add(spine);

  // Head
  const headPivot = new THREE.Group();
  headPivot.position.set(0, RIG.NECK_H, 0);
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.14, 0);
  headGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.28, 0.27), sharedMats.skin));
  if (isCT) {
    headGroup.add(box(0.31, 0.18, 0.31, sharedMats.ctVest, 0, 0.08, 0));
    headGroup.add(box(0.28, 0.09, 0.05, sharedMats.ctVisor, 0, 0.03, -0.145));
  } else {
    headGroup.add(box(0.3, 0.15, 0.3, sharedMats.tHeadwrap, 0, 0.09, 0));
    headGroup.add(box(0.25, 0.06, 0.04, sharedMats.darkSteel, 0, 0.03, -0.14));
  }
  headPivot.add(box(0.12, 0.08, 0.12, sharedMats.skin, 0, 0.0, 0)); // neck
  headPivot.add(headGroup);
  spine.add(headPivot);

  // Shoulders: arms + weapon move together as one aiming unit
  const armPivot = new THREE.Group();
  armPivot.position.set(0, RIG.SHOULDER_H, -0.02);
  spine.add(armPivot);
  const armGroup = new THREE.Group();
  armPivot.add(armGroup);
  const weaponMount = new THREE.Group();
  weaponMount.scale.setScalar(0.95);
  armPivot.add(weaponMount);

  // C4 Backpack visual on Terrorist carrier
  const c4Pack = box(0.2, 0.26, 0.11, sharedMats.c4Body, 0, 0.28, 0.2);
  const c4PackLed = box(0.03, 0.03, 0.02, sharedMats.c4Led, 0.05, 0.36, 0.26);
  c4Pack.visible = false;
  c4PackLed.visible = false;
  spine.add(c4Pack, c4PackLed);

  root.userData = {
    bodyGroup,
    pelvis,
    spine,
    leftLeg,
    rightLeg,
    headPivot,
    armPivot,
    armGroup,
    weaponMount,
    c4Pack,
    c4PackLed,
    torsoMat,
    gloveMat: isCT ? sharedMats.gloveCt : sharedMats.gloveT,
    currentWeaponId: null,
    team,
    anim: null
  };

  setSoldierWeapon(root, isCT ? 'usps' : 'glock');
  return root;
}

function weaponHoldStyle(weaponId) {
  if (['ak47', 'm4a1s', 'awp', 'ssg08', 'mp9'].includes(weaponId)) return 'rifle';
  if (['usps', 'glock', 'deagle'].includes(weaponId)) return 'pistol';
  return 'onehand';
}

function rebuildArms(ud, style) {
  const g = ud.armGroup;
  while (g.children.length > 0) g.remove(g.children[0]);
  const sleeve = ud.torsoMat;
  const glove = ud.gloveMat;
  const addArm = (shoulder, elbow, hand) => {
    g.add(limb(shoulder, elbow, 0.12, sleeve));
    g.add(limb(elbow, hand, 0.1, sleeve));
    g.add(box(0.09, 0.09, 0.09, glove, hand[0], hand[1], hand[2]));
  };

  if (style === 'rifle') {
    ud.weaponMount.position.set(0.12, -0.05, -0.3);
    addArm([0.24, 0, 0], [0.26, -0.22, -0.1], [0.12, -0.12, -0.27]);
    addArm([-0.24, 0, 0], [-0.12, -0.24, -0.28], [0.1, -0.07, -0.55]);
  } else if (style === 'pistol') {
    ud.weaponMount.position.set(0.04, -0.04, -0.46);
    addArm([0.24, 0, 0], [0.18, -0.12, -0.24], [0.05, -0.1, -0.44]);
    addArm([-0.24, 0, 0], [-0.14, -0.13, -0.24], [0.02, -0.11, -0.43]);
  } else {
    ud.weaponMount.position.set(0.2, -0.14, -0.34);
    addArm([0.24, 0, 0], [0.27, -0.24, -0.1], [0.2, -0.17, -0.32]);
    addArm([-0.24, 0, 0], [-0.28, -0.27, -0.06], [-0.22, -0.4, -0.1]);
  }
}

export function setSoldierWeapon(soldierMesh, weaponId) {
  const ud = soldierMesh.userData;
  if (ud.currentWeaponId === weaponId) return;
  ud.currentWeaponId = weaponId;
  while (ud.weaponMount.children.length > 0) {
    ud.weaponMount.remove(ud.weaponMount.children[0]);
  }
  rebuildArms(ud, weaponHoldStyle(weaponId));
  const wm = buildWeaponMesh(weaponId, ud.team, false);
  ud.weaponMount.add(wm);
  ud.thirdPersonFlash = wm.userData.muzzleFlash;
}

// Analytic two-bone IK in the leg's local frame. rel = foot(ankle) target relative to the hip joint.
function solveLegIK(leg, relX, relY, relZ, footPitch = 0) {
  const down = Math.max(0.01, -relY);
  const lateralAng = Math.atan2(relX, down);
  const downEff = Math.hypot(down, relX);
  const fwd = -relZ; // model faces -Z
  const dist = Math.min(LEG_REACH, Math.max(0.05, Math.hypot(downEff, fwd)));
  const a = RIG.THIGH;
  const b = RIG.SHIN;
  const toTarget = Math.atan2(fwd, downEff);
  const hipOff = Math.acos(Math.min(1, Math.max(-1, (a * a + dist * dist - b * b) / (2 * a * dist))));
  const kneeInner = Math.acos(Math.min(1, Math.max(-1, (a * a + b * b - dist * dist) / (2 * a * b))));
  const thighRot = toTarget + hipOff;       // knee points forward
  const kneeRot = -(Math.PI - kneeInner);   // shin folds backward
  leg.hip.rotation.set(thighRot, 0, lateralAng);
  leg.knee.rotation.x = kneeRot;
  leg.ankle.rotation.x = -(thighRot + kneeRot) + footPitch; // keep sole level with ground
}

const damp = (k, dt) => 1 - Math.exp(-k * dt);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function updateSoldierPose(soldierMesh, ch, timeSec) {
  const ud = soldierMesh.userData;
  let st = ud.anim;
  if (!st) {
    st = ud.anim = {
      t: timeSec, px: ch.x, py: ch.y, pz: ch.z,
      vx: 0, vy: 0, vz: 0, speed: 0, amp: 0, phase: 0,
      crouch: ch.isCrouching ? 1 : 0, air: 0, land: 0, death: 0,
      yaw: ch.yaw || 0, wasAir: false, airVy: 0
    };
  }
  const dt = clamp(timeSec - st.t, 0, 0.1);
  st.t = timeSec;

  // --- Velocity estimate from actual motion (works for host bots and interpolated remote entities)
  const dx = ch.x - st.px;
  const dy = ch.y - st.py;
  const dz = ch.z - st.pz;
  st.px = ch.x; st.py = ch.y; st.pz = ch.z;
  if (Math.hypot(dx, dy, dz) > 3) {
    st.vx = st.vy = st.vz = 0; st.phase = 0; st.amp = 0; st.land = 0; // teleport / respawn
  } else if (dt > 0) {
    const k = damp(14, dt);
    st.vx += (dx / dt - st.vx) * k;
    st.vy += (dy / dt - st.vy) * k;
    st.vz += (dz / dt - st.vz) * k;
  }

  soldierMesh.position.set(ch.x, ch.y, ch.z);
  st.yaw += wrapAngle((ch.yaw || 0) - st.yaw) * damp(20, dt);
  st.yaw = wrapAngle(st.yaw);
  soldierMesh.rotation.y = st.yaw;

  // --- Death: fall over smoothly instead of snapping
  if (!ch.alive || ch.hp <= 0) {
    st.death = Math.min(1, st.death + dt * 2.4);
    const e = 1 - Math.pow(1 - st.death, 3);
    ud.bodyGroup.rotation.x = -Math.PI / 2 * e;
    ud.bodyGroup.position.y = 0.12 * e;
    ud.pelvis.position.y = RIG.STAND_HIP;
    ud.spine.rotation.set(0, 0, 0);
    solveLegIK(ud.leftLeg, 0, -(RIG.STAND_HIP - RIG.ANKLE_H), 0.02);
    solveLegIK(ud.rightLeg, 0, -(RIG.STAND_HIP - RIG.ANKLE_H), -0.04);
    ud.c4Pack.visible = false;
    ud.c4PackLed.visible = false;
    return;
  }
  st.death = 0;
  ud.bodyGroup.rotation.x = 0;
  ud.bodyGroup.position.y = 0;

  // --- Local-space horizontal motion (forward = -Z)
  const sinY = Math.sin(st.yaw);
  const cosY = Math.cos(st.yaw);
  const localX = st.vx * cosY - st.vz * sinY;     // right
  const localZ = st.vx * sinY + st.vz * cosY;     // backward (+Z)
  const rawSpeed = Math.hypot(localX, localZ);
  st.speed += (rawSpeed - st.speed) * damp(10, dt);
  const speed = st.speed;

  // --- Crouch / airborne blends
  st.crouch += ((ch.isCrouching ? 1 : 0) - st.crouch) * damp(12, dt);
  const crouch = st.crouch;

  const vy = (ch.targetY === undefined && typeof ch.vy === 'number') ? ch.vy : st.vy;
  let airborne;
  if (ch.targetY === undefined && typeof ch.onGround === 'boolean') airborne = !ch.onGround;
  else airborne = vy > 1.4 || vy < -2.6;
  if (airborne) st.airVy = vy;
  if (st.wasAir && !airborne && st.airVy < -2) {
    st.land = Math.min(0.22, -st.airVy * 0.028); // landing compression
  }
  st.wasAir = airborne;
  st.air += ((airborne ? 1 : 0) - st.air) * damp(airborne ? 14 : 18, dt);
  st.land += (0 - st.land) * damp(7, dt);
  const air = st.air;

  // --- Gait: stride length tied to speed, phase advanced by distance -> no foot sliding
  const moving = speed > 0.3 && air < 0.5;
  const targetAmp = moving ? clamp(0.06 + speed * 0.05, 0.08, 0.36) * (1 - crouch * 0.35) : 0;
  st.amp += (targetAmp - st.amp) * damp(8, dt);
  const dirX = rawSpeed > 0.05 ? localX / rawSpeed : 0;
  const dirZ = rawSpeed > 0.05 ? localZ / rawSpeed : -1;
  const amp = st.amp * (1 - 0.5 * Math.abs(dirX)); // sidesteps use a shorter stride
  const cycleLen = Math.max(0.24, amp * 4);
  const TAU = Math.PI * 2;
  if (air < 0.5) st.phase = (st.phase + (speed * dt / cycleLen) * TAU) % TAU;
  const liftH = clamp(0.05 + speed * 0.018, 0.05, 0.16) * (1 - crouch * 0.5);
  const ampFade = Math.min(1, amp / 0.06);

  const baseHip = RIG.STAND_HIP + (RIG.CROUCH_HIP - RIG.STAND_HIP) * crouch;
  const feet = [
    { leg: ud.leftLeg, side: -1, ph: st.phase, stance: -0.12 },
    { leg: ud.rightLeg, side: 1, ph: st.phase + Math.PI, stance: 0.14 }
  ];

  let hipY = baseHip;
  for (const f of feet) {
    // u in [0,0.5): stance - foot planted, slides back linearly at exactly body speed.
    // u in [0.5,1): swing - foot lifts and arcs forward to the next footfall.
    const u = (f.ph % TAU) / TAU;
    let s;
    if (u < 0.5) {
      s = amp * (1 - 4 * u);
      f.lift = 0;
      f.toe = 0;
    } else {
      const w = (u - 0.5) * 2;
      s = -amp * Math.cos(Math.PI * w);
      f.lift = Math.sin(Math.PI * w) * liftH * ampFade;
      f.toe = Math.sin(Math.PI * w) * 0.3 * ampFade;
    }
    // s = how far the foot sits ahead of the hip along the movement direction
    f.ox = dirX * s;
    f.oz = dirZ * s + f.stance * crouch;    // staggered feet in crouch
    // Lower the hips just enough so the stance foot can reach the ground (natural gait bob)
    const horiz2 = f.ox * f.ox + f.oz * f.oz;
    const maxDown = Math.sqrt(Math.max(0.01, LEG_REACH * LEG_REACH * 0.985 - horiz2));
    hipY = Math.min(hipY, RIG.ANKLE_H + f.lift + maxDown);
  }
  hipY -= st.land;
  if (!moving) hipY += Math.sin(timeSec * 1.7) * 0.004 * (1 - air); // idle breathing

  // Airborne pose: knees tucked while rising, legs reaching for the ground while falling
  const rising = clamp((vy + 1) / 5, 0, 1);
  const airDrop = 0.78 - 0.2 * rising;
  ud.pelvis.position.y = hipY * (1 - air) + RIG.STAND_HIP * air;

  for (const f of feet) {
    const gx = f.side * 0.02 + f.ox;
    const gy = -(hipY - RIG.ANKLE_H - f.lift);
    const gz = f.oz;
    const ax = f.side * 0.03;
    const ay = -airDrop + (f.side < 0 ? 0.06 : 0) * rising;
    const az = f.side < 0 ? -0.14 : 0.1;
    solveLegIK(
      f.leg,
      gx + (ax - gx) * air,
      gy + (ay - gy) * air,
      gz + (az - gz) * air,
      f.toe * (1 - air) + 0.2 * air
    );
  }

  // --- Upper body: stable, no waist twisting. Lean only for crouch/run/air, arms keep aiming at pitch.
  const runLean = clamp(speed / 6, 0, 1) * 0.1 * (-dirZ);  // lean into forward motion, back when backpedaling
  const lean = 0.06 + crouch * 0.3 + runLean + air * 0.1 + st.land * 0.8;
  const sideLean = -clamp(dirX * speed / 6, -1, 1) * 0.04;
  ud.spine.rotation.x += (-lean - ud.spine.rotation.x) * damp(10, dt);
  ud.spine.rotation.z += (sideLean - ud.spine.rotation.z) * damp(6, dt);
  const spineX = ud.spine.rotation.x;

  const pitch = clamp(ch.pitch || 0, -0.85, 0.85);
  const stepBob = moving ? Math.sin(st.phase * 2) * 0.012 * Math.min(1, amp / 0.2) : 0;
  ud.armPivot.rotation.x = pitch - spineX + stepBob;
  ud.armPivot.rotation.z = -ud.spine.rotation.z;
  ud.headPivot.rotation.x = pitch * 0.7 - spineX * 0.85;
  ud.headPivot.rotation.z = -ud.spine.rotation.z;

  setSoldierWeapon(soldierMesh, ch.activeWeapon || 'knife');
  const hasC4 = Boolean(ch.hasC4);
  ud.c4Pack.visible = hasC4;
  ud.c4PackLed.visible = hasC4 && (Math.floor(timeSec * 3) % 2 === 0);
}
