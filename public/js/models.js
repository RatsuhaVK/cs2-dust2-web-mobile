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
export function createSoldierMesh(team = 'CT') {
  const root = new THREE.Group();
  const isCT = team === 'CT';

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Legs (pivoted at hip y = 0.82)
  const legMat = isCT ? sharedMats.ctSuit : sharedMats.tPants;
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.14, 0.82, 0);
  leftLegPivot.add(box(0.20, 0.82, 0.22, legMat, 0, -0.41, 0));

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.14, 0.82, 0);
  rightLegPivot.add(box(0.20, 0.82, 0.22, legMat, 0, -0.41, 0));
  bodyGroup.add(leftLegPivot, rightLegPivot);

  // Torso + Tactical Kevlar Vest
  const torsoMat = isCT ? sharedMats.ctSuit : sharedMats.tShirt;
  const vestMat = isCT ? sharedMats.ctVest : sharedMats.tVest;
  const torso = box(0.50, 0.62, 0.28, torsoMat, 0, 1.13, 0);
  const vest = box(0.53, 0.46, 0.32, vestMat, 0, 1.15, 0);
  bodyGroup.add(torso, vest);

  // Head + Helmet / Keffiyeh
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.56, 0);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.28, 0.27), sharedMats.skin);
  headPivot.add(head);

  if (isCT) {
    const helmet = box(0.31, 0.18, 0.31, sharedMats.ctVest, 0, 0.08, 0);
    const visor = box(0.28, 0.09, 0.05, sharedMats.ctVisor, 0, 0.03, -0.145);
    headPivot.add(helmet, visor);
  } else {
    const wrap = box(0.30, 0.15, 0.30, sharedMats.tHeadwrap, 0, 0.09, 0);
    const shades = box(0.25, 0.06, 0.04, sharedMats.darkSteel, 0, 0.03, -0.14);
    headPivot.add(wrap, shades);
  }
  bodyGroup.add(headPivot);

  // Arms + Third-person held weapon mount
  const armPivot = new THREE.Group();
  armPivot.position.set(0.22, 1.34, -0.05);
  const rightArm = box(0.14, 0.14, 0.46, torsoMat, 0, -0.04, -0.18);
  const leftArm = box(0.14, 0.14, 0.46, torsoMat, -0.34, -0.04, -0.18);
  leftArm.rotation.y = -0.28;
  armPivot.add(rightArm, leftArm);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(-0.08, -0.02, -0.24);
  weaponMount.scale.setScalar(0.95);
  armPivot.add(weaponMount);
  bodyGroup.add(armPivot);

  // C4 Backpack visual on Terrorist carrier
  const c4Pack = box(0.20, 0.26, 0.11, sharedMats.c4Body, 0, 1.16, 0.19);
  const c4PackLed = box(0.03, 0.03, 0.02, sharedMats.c4Led, 0.05, 1.24, 0.25);
  c4Pack.visible = false;
  c4PackLed.visible = false;
  bodyGroup.add(c4Pack, c4PackLed);

  root.userData = {
    bodyGroup,
    leftLegPivot,
    rightLegPivot,
    headPivot,
    armPivot,
    weaponMount,
    c4Pack,
    c4PackLed,
    currentWeaponId: null,
    team
  };

  setSoldierWeapon(root, isCT ? 'usps' : 'glock');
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
}

export function updateSoldierPose(soldierMesh, ch, timeSec) {
  const ud = soldierMesh.userData;
  soldierMesh.position.set(ch.x, ch.y, ch.z);
  soldierMesh.rotation.y = ch.yaw || 0;

  if (!ch.alive || ch.hp <= 0) {
    ud.bodyGroup.rotation.x = -Math.PI / 2;
    ud.bodyGroup.position.y = 0.22;
    return;
  }

  ud.bodyGroup.rotation.x = 0;
  const crouchScale = ch.isCrouching ? 0.72 : 1.0;
  ud.bodyGroup.scale.y += (crouchScale - ud.bodyGroup.scale.y) * 0.25;
  ud.bodyGroup.position.y = 0;

  const speed = Math.hypot(ch.vx || 0, ch.vz || 0);
  const swing = speed > 0.35 ? Math.sin(timeSec * 10.5) * Math.min(0.65, speed * 0.11) : 0;
  ud.leftLegPivot.rotation.x = swing;
  ud.rightLegPivot.rotation.x = -swing;

  const pitch = Math.max(-0.85, Math.min(0.85, ch.pitch || 0));
  ud.headPivot.rotation.x = pitch * 0.6;
  ud.armPivot.rotation.x = pitch * 0.85;

  setSoldierWeapon(soldierMesh, ch.activeWeapon || 'knife');
  const hasC4 = Boolean(ch.hasC4);
  ud.c4Pack.visible = hasC4;
  ud.c4PackLed.visible = hasC4 && (Math.floor(timeSec * 3) % 2 === 0);
}
