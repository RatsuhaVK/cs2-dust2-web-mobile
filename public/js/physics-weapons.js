// Classic CS2 Weapons Catalog, Economy, Recoil Patterns & Source-Style Movement Physics

export const PLAYER_CONSTANTS = {
  RADIUS: 0.42,
  STAND_HEIGHT: 1.78,
  CROUCH_HEIGHT: 1.24,
  STAND_EYE: 1.62,
  CROUCH_EYE: 1.08,
  STEP_HEIGHT: 0.46,
  GRAVITY: 21.5,
  JUMP_SPEED: 7.45,        // ~1.29m apex + crouch-jump reaches Xbox & crates cleanly
  SV_FRICTION: 5.4,
  SV_STOPSPEED: 1.9,
  SV_ACCELERATE: 5.8,
  SV_AIRACCELERATE: 12.0,
  AIR_WISH_CAP: 0.85
};

export const WEAPONS = {
  knife: {
    id: 'knife',
    name: 'Нож',
    slot: 'melee',
    team: 'ANY',
    price: 0,
    killReward: 1500,
    damage: 55,
    armorPen: 0.85,
    rpm: 150,
    range: 2.35,
    magSize: 0,
    reserveAmmo: 0,
    reloadTime: 0,
    maxSpeed: 6.25, // 250 u/s
    baseSpread: 0,
    moveSpread: 0,
    jumpSpread: 0,
    recoilPitch: 0.01,
    recoilYaw: 0.01,
    automatic: false
  },
  glock: {
    id: 'glock',
    name: 'Glock-18',
    slot: 'secondary',
    team: 'T',
    price: 200,
    killReward: 300,
    damage: 30,
    armorPen: 0.52,
    rpm: 400,
    range: 85,
    magSize: 20,
    reserveAmmo: 120,
    reloadTime: 2.1,
    maxSpeed: 6.0, // 240 u/s
    baseSpread: 0.007,
    moveSpread: 0.022,
    jumpSpread: 0.09,
    recoilPitch: 0.018,
    recoilYaw: 0.009,
    automatic: false
  },
  usps: {
    id: 'usps',
    name: 'USP-S',
    slot: 'secondary',
    team: 'CT',
    price: 200,
    killReward: 300,
    damage: 35,
    armorPen: 0.51,
    rpm: 352,
    range: 95,
    magSize: 12,
    reserveAmmo: 24,
    reloadTime: 2.1,
    maxSpeed: 6.0,
    baseSpread: 0.0045,
    moveSpread: 0.024,
    jumpSpread: 0.095,
    recoilPitch: 0.02,
    recoilYaw: 0.008,
    automatic: false,
    silenced: true
  },
  deagle: {
    id: 'deagle',
    name: 'Desert Eagle',
    slot: 'secondary',
    team: 'ANY',
    price: 700,
    killReward: 300,
    damage: 58,
    armorPen: 0.93,
    rpm: 267,
    range: 110,
    magSize: 7,
    reserveAmmo: 35,
    reloadTime: 2.2,
    maxSpeed: 5.75, // 230 u/s
    baseSpread: 0.0035,
    moveSpread: 0.058,
    jumpSpread: 0.18,
    recoilPitch: 0.058,
    recoilYaw: 0.022,
    automatic: false
  },
  mp9: {
    id: 'mp9',
    name: 'MP9 / MAC-10',
    slot: 'primary',
    team: 'ANY',
    price: 1250,
    killReward: 600,
    damage: 27,
    armorPen: 0.60,
    rpm: 800,
    range: 75,
    magSize: 30,
    reserveAmmo: 120,
    reloadTime: 2.1,
    maxSpeed: 6.0,
    baseSpread: 0.011,
    moveSpread: 0.024,
    jumpSpread: 0.085,
    recoilPitch: 0.019,
    recoilYaw: 0.014,
    automatic: true
  },
  ak47: {
    id: 'ak47',
    name: 'AK-47',
    slot: 'primary',
    team: 'T',
    price: 2700,
    killReward: 300,
    damage: 36,
    armorPen: 0.78, // 36 * 4 * 0.78 = 112 -> iconic 1-tap headshot vs helmet!
    rpm: 600,
    range: 130,
    magSize: 30,
    reserveAmmo: 90,
    reloadTime: 2.45,
    maxSpeed: 5.38, // 215 u/s
    baseSpread: 0.0032,
    moveSpread: 0.068,
    jumpSpread: 0.17,
    recoilPitch: 0.031,
    recoilYaw: 0.019,
    automatic: true
  },
  m4a1s: {
    id: 'm4a1s',
    name: 'M4A1-S',
    slot: 'primary',
    team: 'CT',
    price: 2900,
    killReward: 300,
    damage: 38,
    armorPen: 0.70,
    rpm: 600,
    range: 130,
    magSize: 20,
    reserveAmmo: 80,
    reloadTime: 2.3,
    maxSpeed: 5.62, // 225 u/s
    baseSpread: 0.0024,
    moveSpread: 0.056,
    jumpSpread: 0.15,
    recoilPitch: 0.023,
    recoilYaw: 0.012,
    automatic: true,
    silenced: true
  },
  ssg08: {
    id: 'ssg08',
    name: 'SSG 08 (Scout)',
    slot: 'primary',
    team: 'ANY',
    price: 1700,
    killReward: 300,
    damage: 88,
    armorPen: 0.85,
    rpm: 48,
    range: 170,
    magSize: 10,
    reserveAmmo: 90,
    reloadTime: 2.9,
    maxSpeed: 5.75,
    scopedSpeed: 5.2,
    baseSpread: 0.028,
    scopedSpread: 0.0007,
    moveSpread: 0.065,
    jumpSpread: 0.045,
    recoilPitch: 0.045,
    recoilYaw: 0.01,
    automatic: false,
    hasScope: true
  },
  awp: {
    id: 'awp',
    name: 'AWP',
    slot: 'primary',
    team: 'ANY',
    price: 4750,
    killReward: 100,
    damage: 118,
    armorPen: 0.975,
    rpm: 41,
    range: 185,
    magSize: 5,
    reserveAmmo: 30,
    reloadTime: 3.6,
    maxSpeed: 5.0, // 200 u/s
    scopedSpeed: 2.5, // 100 u/s
    baseSpread: 0.065,
    scopedSpread: 0.0004,
    moveSpread: 0.12,
    jumpSpread: 0.24,
    recoilPitch: 0.075,
    recoilYaw: 0.016,
    automatic: false,
    hasScope: true
  }
};

export const BUY_CATALOG = [
  { id: 'kevlar', name: 'Бронежилет', category: 'Снаряжение', price: 650, team: 'ANY', desc: 'Защита корпуса от пуль и гранат' },
  { id: 'kevlar_helmet', name: 'Броня + Шлем', category: 'Снаряжение', price: 1000, team: 'ANY', desc: 'Полная защита головы и корпуса' },
  { id: 'defuse_kit', name: 'Набор сапёра', category: 'Снаряжение', price: 400, team: 'CT', desc: 'Обезвреживание C4 за 5 сек вместо 10' },
  { id: 'deagle', name: 'Desert Eagle', category: 'Пистолеты', price: 700, team: 'ANY', desc: 'Мощный пистолет: ваншот в голову' },
  { id: 'mp9', name: 'MP9 / MAC-10', category: 'ПП', price: 1250, team: 'ANY', desc: 'Высокая скорострельность и награда $600' },
  { id: 'ssg08', name: 'SSG 08', category: 'Винтовки', price: 1700, team: 'ANY', desc: 'Лёгкая снайперская винтовка с зумом' },
  { id: 'ak47', name: 'AK-47', category: 'Винтовки', price: 2700, team: 'T', desc: 'Легендарный автомат Т — убийство в шлем с 1 пули' },
  { id: 'm4a1s', name: 'M4A1-S', category: 'Винтовки', price: 2900, team: 'CT', desc: 'Точная бесшумная винтовка спецназа с глушителем' },
  { id: 'awp', name: 'AWP', category: 'Винтовки', price: 4750, team: 'ANY', desc: 'Смертоносная снайперская винтовка (1 выстрел)' },
  { id: 'he', name: 'Осколочная (HE)', category: 'Гранаты', price: 300, team: 'ANY', desc: 'Взрывной урон по площади' },
  { id: 'flash', name: 'Светошумовая', category: 'Гранаты', price: 200, team: 'ANY', desc: 'Ослепляет врагов и ботов' },
  { id: 'smoke', name: 'Дымовая граната', category: 'Гранаты', price: 300, team: 'ANY', desc: 'Объёмная дымовая завеса CS2 (блокирует обзор)' }
];

// Deterministic CS2-style T-spray recoil pattern offsets (pitch up, yaw sway)
const AK_SPRAY_YAW = [0, -0.08, 0.05, -0.06, 0.04, 0.14, 0.28, 0.42, 0.48, 0.32, 0.05, -0.25, -0.48, -0.55, -0.40, -0.12, 0.22, 0.45, 0.52, 0.34, 0.08, -0.22, -0.38, -0.28, 0.0, 0.25, 0.32, 0.15, -0.1, -0.2];

export function computeSprayOffset(weapon, shotIndex, isCrouching) {
  const idx = Math.min(shotIndex, AK_SPRAY_YAW.length - 1);
  const crouchMul = isCrouching ? 0.68 : 1.0;
  const climb = Math.min(idx, 9) * weapon.recoilPitch * crouchMul;
  const sway = (AK_SPRAY_YAW[idx] || 0) * weapon.recoilYaw * 2.8 * crouchMul;
  return { pitchOffset: climb, yawOffset: sway };
}

export function computeDamage(weapon, hitZone, targetArmor, targetHasHelmet, distance) {
  const falloff = Math.pow(0.985, distance / 12);
  let raw = weapon.damage * falloff;
  if (hitZone === 'head') raw *= 4.0;
  else if (hitZone === 'stomach') raw *= 1.25;
  else if (hitZone === 'legs') raw *= 0.75;

  let armorDmg = 0;
  const protectedByArmor =
    targetArmor > 0 &&
    hitZone !== 'legs' &&
    (hitZone !== 'head' || targetHasHelmet);

  if (protectedByArmor) {
    const postArmor = raw * weapon.armorPen;
    armorDmg = Math.ceil((raw - postArmor) * 0.5);
    raw = postArmor;
  }

  return {
    healthDamage: Math.max(1, Math.round(raw)),
    armorDamage: Math.min(targetArmor, armorDmg)
  };
}

// Source-Engine Movement Physics (Friction + Ground/Air Acceleration + 3D Slab/Ramp Collision)
export function stepCharacterPhysics(entity, input, world, dt) {
  const C = PLAYER_CONSTANTS;
  const weapon = WEAPONS[entity.activeWeapon] || WEAPONS.knife;

  // Smooth crouch transition
  const wantCrouch = Boolean(input.crouch);
  if (wantCrouch) {
    entity.isCrouching = true;
  } else if (entity.isCrouching) {
    // Check headroom before standing up
    if (!checkHeadroomBlocked(entity.x, entity.y, entity.z, C.STAND_HEIGHT, world)) {
      entity.isCrouching = false;
    }
  }

  const targetEye = entity.isCrouching ? C.CROUCH_EYE : C.STAND_EYE;
  entity.eyeHeight += (targetEye - entity.eyeHeight) * Math.min(1, dt * 14);
  const bodyHeight = entity.isCrouching ? C.CROUCH_HEIGHT : C.STAND_HEIGHT;

  let maxSpeed = (entity.isScoped && weapon.scopedSpeed) ? weapon.scopedSpeed : weapon.maxSpeed;
  if (entity.isCrouching) maxSpeed *= 0.36;
  if (entity.staminaPenalty > 0) {
    maxSpeed *= (1 - Math.min(0.28, entity.staminaPenalty));
    entity.staminaPenalty = Math.max(0, entity.staminaPenalty - dt * 0.9);
  }

  // Forward / Strafe wish direction on XZ plane
  // Camera looks along (-sin(yaw), 0, -cos(yaw)) in Three.js right-handed space
  const sinY = Math.sin(entity.yaw);
  const cosY = Math.cos(entity.yaw);
  const fwdX = -sinY;
  const fwdZ = -cosY;
  const rightX = cosY;
  const rightZ = -sinY;

  let wishX = fwdX * (input.forward || 0) + rightX * (input.strafe || 0);
  let wishZ = fwdZ * (input.forward || 0) + rightZ * (input.strafe || 0);
  const wishLen = Math.hypot(wishX, wishZ);
  let wishSpeed = Math.min(1, wishLen) * maxSpeed;
  if (wishLen > 0.0001) {
    wishX /= wishLen;
    wishZ /= wishLen;
  } else {
    wishX = 0;
    wishZ = 0;
  }

  // Jump check before ground friction (classic CS bhop/responsive jump feel)
  if (input.jump && entity.onGround) {
    entity.vy = C.JUMP_SPEED;
    entity.onGround = false;
    entity.jumpedThisFrame = true;
  } else {
    entity.jumpedThisFrame = false;
  }

  if (entity.onGround) {
    // Ground friction
    const speed = Math.hypot(entity.vx, entity.vz);
    if (speed > 0.001) {
      const control = speed < C.SV_STOPSPEED ? C.SV_STOPSPEED : speed;
      const drop = control * C.SV_FRICTION * dt;
      const newSpeed = Math.max(0, speed - drop) / speed;
      entity.vx *= newSpeed;
      entity.vz *= newSpeed;
    } else {
      entity.vx = 0;
      entity.vz = 0;
    }

    // Ground accelerate
    const currentSpeed = entity.vx * wishX + entity.vz * wishZ;
    const addSpeed = wishSpeed - currentSpeed;
    if (addSpeed > 0) {
      let accelSpeed = C.SV_ACCELERATE * dt * wishSpeed;
      if (accelSpeed > addSpeed) accelSpeed = addSpeed;
      entity.vx += accelSpeed * wishX;
      entity.vz += accelSpeed * wishZ;
    }
  } else {
    // Air accelerate (enables classic CS air-strafing!)
    const cappedWish = Math.min(wishSpeed, C.AIR_WISH_CAP * maxSpeed);
    const currentSpeed = entity.vx * wishX + entity.vz * wishZ;
    const addSpeed = cappedWish - currentSpeed;
    if (addSpeed > 0) {
      let accelSpeed = C.SV_AIRACCELERATE * dt * wishSpeed;
      if (accelSpeed > addSpeed) accelSpeed = addSpeed;
      entity.vx += accelSpeed * wishX;
      entity.vz += accelSpeed * wishZ;
    }
    entity.vy -= C.GRAVITY * dt;
  }

  // Move & Slide along X and Z with step-up support
  moveAndCollideXZ(entity, bodyHeight, world, dt);

  // Vertical integration & floor/ceiling snap
  const prevOnGround = entity.onGround;
  entity.y += entity.vy * dt;

  const supportFloor = sampleSupportingFloor(entity.x, entity.y, entity.z, C.RADIUS, bodyHeight, world);
  const ceilingY = sampleLowestCeiling(entity.x, entity.y, entity.z, C.RADIUS, bodyHeight, world);

  if (entity.y + bodyHeight > ceilingY && entity.vy > 0) {
    entity.y = ceilingY - bodyHeight;
    entity.vy = 0;
  }

  // Snap to floor or downward ramp slope smoothly
  const snapTolerance = (prevOnGround && entity.vy <= 0) ? 0.36 : 0.05;
  if (entity.y <= supportFloor + snapTolerance && entity.vy <= 0.05) {
    if (!prevOnGround && entity.vy < -6.5) {
      entity.staminaPenalty = 0.22;
    }
    entity.y = supportFloor;
    entity.vy = 0;
    entity.onGround = true;
  } else {
    entity.onGround = false;
  }
}

function checkHeadroomBlocked(x, y, z, testHeight, world) {
  const r = PLAYER_CONSTANTS.RADIUS * 0.9;
  for (const s of world.solids) {
    if (s.noCollide) continue;
    if (x + r > s.minX && x - r < s.maxX && z + r > s.minZ && z - r < s.maxZ) {
      if (y + 0.2 < s.maxY && y + testHeight > s.minY) {
        return true;
      }
    }
  }
  return false;
}

function sampleRampHeight(x, z, ramp) {
  if (x < ramp.minX || x > ramp.maxX || z < ramp.minZ || z > ramp.maxZ) return null;
  const t = ramp.axis === 'x'
    ? (x - ramp.minX) / Math.max(0.001, ramp.maxX - ramp.minX)
    : (z - ramp.minZ) / Math.max(0.001, ramp.maxZ - ramp.minZ);
  const clamped = Math.max(0, Math.min(1, t));
  return ramp.yAtMin + (ramp.yAtMax - ramp.yAtMin) * clamped;
}

export function sampleSupportingFloor(x, feetY, z, radius, bodyHeight, world) {
  let highest = world.defaultFloorY ?? -10;
  const maxStepReach = feetY + PLAYER_CONSTANTS.STEP_HEIGHT + 0.12;

  // Check solid slabs & platforms where player's feet are near or above the top face
  for (const s of world.solids) {
    if (s.noCollide) continue;
    if (x + radius > s.minX && x - radius < s.maxX && z + radius > s.minZ && z - radius < s.maxZ) {
      if (s.maxY <= maxStepReach && s.maxY > highest) {
        // Ensure standing on s.maxY wouldn't immediately embed inside another ceiling
        highest = s.maxY;
      }
    }
  }

  // Check sloped ramps (sample center + 4 cardinal points on capsule rim for smooth climbing)
  const pts = [
    [x, z],
    [x + radius * 0.7, z],
    [x - radius * 0.7, z],
    [x, z + radius * 0.7],
    [x, z - radius * 0.7]
  ];
  for (const ramp of world.ramps) {
    for (const [px, pz] of pts) {
      const ry = sampleRampHeight(px, pz, ramp);
      if (ry !== null && ry <= maxStepReach + 0.25 && ry > highest) {
        highest = ry;
      }
    }
  }

  return highest;
}

function sampleLowestCeiling(x, feetY, z, radius, bodyHeight, world) {
  let lowest = 999;
  const waistY = feetY + 0.55;
  for (const s of world.solids) {
    if (s.noCollide) continue;
    if (x + radius > s.minX && x - radius < s.maxX && z + radius > s.minZ && z - radius < s.maxZ) {
      if (s.minY >= waistY && s.minY < lowest) {
        lowest = s.minY;
      }
    }
  }
  return lowest;
}

function moveAndCollideXZ(entity, bodyHeight, world, dt) {
  const r = PLAYER_CONSTANTS.RADIUS;
  const stepH = PLAYER_CONSTANTS.STEP_HEIGHT;

  // Move X
  entity.x += entity.vx * dt;
  for (const s of world.solids) {
    if (s.noCollide) continue;
    if (entity.z + r <= s.minZ || entity.z - r >= s.maxZ) continue;
    if (entity.x + r <= s.minX || entity.x - r >= s.maxX) continue;

    // Vertical overlap ignoring steppable curbs/stairs
    const effectiveBottom = entity.y + stepH;
    const headTop = entity.y + bodyHeight;
    if (headTop <= s.minY + 0.02 || entity.y >= s.maxY - 0.02) continue;

    // Can we step up onto this solid?
    if (s.maxY <= effectiveBottom && !checkHeadroomBlocked(entity.x, s.maxY, entity.z, bodyHeight, world)) {
      entity.y = s.maxY;
      continue;
    }

    // Push out along X
    const overlapLeft = (entity.x + r) - s.minX;
    const overlapRight = s.maxX - (entity.x - r);
    if (overlapLeft < overlapRight) {
      entity.x = s.minX - r;
    } else {
      entity.x = s.maxX + r;
    }
    entity.vx = 0;
  }

  // Move Z
  entity.z += entity.vz * dt;
  for (const s of world.solids) {
    if (s.noCollide) continue;
    if (entity.x + r <= s.minX || entity.x - r >= s.maxX) continue;
    if (entity.z + r <= s.minZ || entity.z - r >= s.maxZ) continue;

    const effectiveBottom = entity.y + stepH;
    const headTop = entity.y + bodyHeight;
    if (headTop <= s.minY + 0.02 || entity.y >= s.maxY - 0.02) continue;

    if (s.maxY <= effectiveBottom && !checkHeadroomBlocked(entity.x, s.maxY, entity.z, bodyHeight, world)) {
      entity.y = s.maxY;
      continue;
    }

    const overlapFront = (entity.z + r) - s.minZ;
    const overlapBack = s.maxZ - (entity.z - r);
    if (overlapFront < overlapBack) {
      entity.z = s.minZ - r;
    } else {
      entity.z = s.maxZ + r;
    }
    entity.vz = 0;
  }

  // Clamp inside outer map boundary
  entity.x = Math.max(-50.5, Math.min(50.5, entity.x));
  entity.z = Math.max(-50.5, Math.min(50.5, entity.z));
}

// Fast analytical Ray vs AABB + Ramps + Smoke intersection for bullets & bot vision
export function raycastWorld(origin, dir, maxDist, world, checkSmokes = false, activeSmokes = []) {
  let closestT = maxDist;
  let hitNormal = null;
  let hitTag = null;

  const invX = Math.abs(dir.x) > 1e-7 ? 1 / dir.x : 1e7;
  const invY = Math.abs(dir.y) > 1e-7 ? 1 / dir.y : 1e7;
  const invZ = Math.abs(dir.z) > 1e-7 ? 1 / dir.z : 1e7;

  for (const s of world.solids) {
    if (s.noRaycast) continue;
    const t1 = (s.minX - origin.x) * invX;
    const t2 = (s.maxX - origin.x) * invX;
    const t3 = (s.minY - origin.y) * invY;
    const t4 = (s.maxY - origin.y) * invY;
    const t5 = (s.minZ - origin.z) * invZ;
    const t6 = (s.maxZ - origin.z) * invZ;

    const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4), Math.min(t5, t6));
    const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4), Math.max(t5, t6));

    if (tmax >= 0 && tmin <= tmax && tmin < closestT && tmax > 0.01) {
      const tHit = tmin >= 0 ? tmin : 0.01;
      if (tHit < closestT) {
        closestT = tHit;
        hitTag = s.tag || 'wall';
        const hx = origin.x + dir.x * tHit;
        const hy = origin.y + dir.y * tHit;
        const hz = origin.z + dir.z * tHit;
        const eps = 0.04;
        if (Math.abs(hx - s.minX) < eps) hitNormal = { x: -1, y: 0, z: 0 };
        else if (Math.abs(hx - s.maxX) < eps) hitNormal = { x: 1, y: 0, z: 0 };
        else if (Math.abs(hy - s.minY) < eps) hitNormal = { x: 0, y: -1, z: 0 };
        else if (Math.abs(hy - s.maxY) < eps) hitNormal = { x: 0, y: 1, z: 0 };
        else if (Math.abs(hz - s.minZ) < eps) hitNormal = { x: 0, y: 0, z: -1 };
        else hitNormal = { x: 0, y: 0, z: 1 };
      }
    }
  }

  // Approximate ramp surface intersection by sampling when ray enters ramp XZ bounds
  for (const r of world.ramps) {
    const t1 = (r.minX - origin.x) * invX;
    const t2 = (r.maxX - origin.x) * invX;
    const t5 = (r.minZ - origin.z) * invZ;
    const t6 = (r.maxZ - origin.z) * invZ;
    const tStart = Math.max(0.02, Math.min(t1, t2), Math.min(t5, t6));
    const tEnd = Math.min(closestT, Math.max(t1, t2), Math.max(t5, t6));
    if (tStart <= tEnd) {
      const steps = 6;
      for (let i = 0; i <= steps; i++) {
        const t = tStart + ((tEnd - tStart) * i) / steps;
        const px = origin.x + dir.x * t;
        const py = origin.y + dir.y * t;
        const pz = origin.z + dir.z * t;
        const ry = sampleRampHeight(px, pz, r);
        if (ry !== null && py <= ry && py >= Math.min(r.yAtMin, r.yAtMax) - 0.8) {
          if (t < closestT) {
            closestT = t;
            hitTag = 'ramp';
            hitNormal = { x: 0, y: 1, z: 0 };
          }
          break;
        }
      }
    }
  }

  // Smoke cloud line-of-sight blocking for bots
  if (checkSmokes && activeSmokes.length > 0) {
    for (const sm of activeSmokes) {
      const ocX = sm.x - origin.x;
      const ocY = (sm.y + 1.4) - origin.y;
      const ocZ = sm.z - origin.z;
      const proj = ocX * dir.x + ocY * dir.y + ocZ * dir.z;
      if (proj > 0 && proj < closestT) {
        const distSq = (ocX * ocX + ocY * ocY + ocZ * ocZ) - proj * proj;
        const rad = sm.radius || 4.3;
        if (distSq < rad * rad) {
          closestT = proj;
          hitTag = 'smoke';
          hitNormal = { x: 0, y: 1, z: 0 };
        }
      }
    }
  }

  if (closestT >= maxDist) return null;
  return {
    distance: closestT,
    point: {
      x: origin.x + dir.x * closestT,
      y: origin.y + dir.y * closestT,
      z: origin.z + dir.z * closestT
    },
    normal: hitNormal || { x: 0, y: 1, z: 0 },
    tag: hitTag
  };
}

// Ray vs Character Hitboxes (Head sphere + Torso/Stomach/Legs capsules)
export function raycastCharacters(origin, dir, maxDist, shooterId, ShooterTeam, friendlyFire, characters) {
  let bestHit = null;
  let bestDist = maxDist;

  for (const ch of characters) {
    if (!ch || ch.id === shooterId || !ch.alive || ch.hp <= 0) continue;
    if (!friendlyFire && ch.team === ShooterTeam) continue;

    const crouch = ch.isCrouching;
    const headY = ch.y + (crouch ? 1.06 : 1.58);
    const chestY = ch.y + (crouch ? 0.76 : 1.18);
    const stomachY = ch.y + (crouch ? 0.52 : 0.84);
    const legsY = ch.y + (crouch ? 0.26 : 0.42);

    const zones = [
      { zone: 'head', y: headY, r: 0.23 },
      { zone: 'chest', y: chestY, r: 0.36 },
      { zone: 'stomach', y: stomachY, r: 0.34 },
      { zone: 'legs', y: legsY, r: 0.33 }
    ];

    for (const z of zones) {
      const dx = ch.x - origin.x;
      const dy = z.y - origin.y;
      const dz = ch.z - origin.z;
      const tca = dx * dir.x + dy * dir.y + dz * dir.z;
      if (tca < 0) continue;
      const d2 = (dx * dx + dy * dy + dz * dz) - tca * tca;
      const r2 = z.r * z.r;
      if (d2 > r2) continue;
      const thc = Math.sqrt(r2 - d2);
      const t0 = Math.max(0.05, tca - thc);
      if (t0 < bestDist) {
        bestDist = t0;
        bestHit = {
          target: ch,
          zone: z.zone,
          distance: t0,
          point: {
            x: origin.x + dir.x * t0,
            y: origin.y + dir.y * t0,
            z: origin.z + dir.z * t0
          }
        };
      }
    }
  }

  return bestHit;
}
