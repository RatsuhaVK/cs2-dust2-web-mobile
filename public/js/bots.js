// Tactical Dust 2 Bot AI with Waypoint Graph Pathfinding, 5 Configurable Difficulty Levels,
// Economy Buying, C4 Bomb Planting/Defusing, Smoke Vision Occlusion & Flashbang Blindness

import { WEAPONS, raycastWorld } from './physics-weapons.js';

export const BOT_DIFFICULTIES = [
  {
    id: 0,
    name: 'Пассивный (Тренировка)',
    reactionMs: 99999,
    aimSpread: 0.25,
    turnSpeed: 2.8,
    fireBurst: 0,
    strafeCombat: false,
    headshotChance: 0,
    canShoot: false
  },
  {
    id: 1,
    name: 'Лёгкий',
    reactionMs: 760,
    aimSpread: 0.088,
    turnSpeed: 4.2,
    fireBurst: 3,
    strafeCombat: false,
    headshotChance: 0.08,
    canShoot: true
  },
  {
    id: 2,
    name: 'Средний',
    reactionMs: 430,
    aimSpread: 0.048,
    turnSpeed: 6.5,
    fireBurst: 5,
    strafeCombat: true,
    headshotChance: 0.22,
    canShoot: true
  },
  {
    id: 3,
    name: 'Сложный',
    reactionMs: 240,
    aimSpread: 0.024,
    turnSpeed: 9.5,
    fireBurst: 7,
    strafeCombat: true,
    headshotChance: 0.42,
    canShoot: true
  },
  {
    id: 4,
    name: 'Эксперт (Киберспорт)',
    reactionMs: 135,
    aimSpread: 0.011,
    turnSpeed: 14.0,
    fireBurst: 9,
    strafeCombat: true,
    headshotChance: 0.68,
    canShoot: true
  }
];

const CT_BOT_NAMES = ['Phoenix_CT', 'Alpha', 'Guardian', 'Sokol', 'Vanguard', 'Titan', 'Spectre', 'Bizon'];
const T_BOT_NAMES = ['Mirage_T', 'Kobra', 'baron', 'Shakal', 'DustKing', 'Scorpion', 'Vortex', 'Nomad'];

// Dust 2 Tactical Navigation Graph mapped directly to map-dust2.js corridors & elevations
export const DUST2_WAYPOINTS = [
  // T-Spawn (0..3)
  { id: 0,  x: 0,    y: 0.0,  z: 43,  tag: 't_spawn', edges: [1, 2, 3] },
  { id: 1,  x: -16,  y: 0.0,  z: 41,  tag: 't_west',  edges: [0, 4] },
  { id: 2,  x: 16,   y: 0.0,  z: 41,  tag: 't_east',  edges: [0, 5] },
  { id: 3,  x: -1,   y: 0.0,  z: 31,  tag: 'suicide', edges: [0, 12] },

  // Outside Long -> Long Doors -> Long A -> Pit -> A-Ramp -> A-Site (4..11)
  { id: 4,  x: -35,  y: 0.0,  z: 33,  tag: 'b_tun_entry', edges: [1, 22] },
  { id: 5,  x: 27,   y: 0.0,  z: 33,  tag: 'out_long',    edges: [2, 6, 13] },
  { id: 6,  x: 27,   y: 0.0,  z: 20,  tag: 'long_doors',  edges: [5, 7] },
  { id: 7,  x: 29,   y: 0.0,  z: 8,   tag: 'long_south',  edges: [6, 8, 9] },
  { id: 8,  x: 41,   y: -1.7, z: 20,  tag: 'pit',         edges: [7] },
  { id: 9,  x: 34,   y: 0.0,  z: -6,  tag: 'long_north',  edges: [7, 10, 19] },
  { id: 10, x: 35,   y: 1.4,  z: -21, tag: 'a_ramp',      edges: [9, 11] },
  { id: 11, x: 31,   y: 2.6,  z: -35, tag: 'site_a',      edges: [10, 16, 29] },

  // Mid -> Catwalk -> Short A Bridge -> A-Site (12..16)
  { id: 12, x: -1,   y: 0.0,  z: 18,  tag: 'top_mid',     edges: [3, 13, 14] },
  { id: 13, x: 11,   y: 0.2,  z: 23,  tag: 'cat_entry',   edges: [5, 12, 15] },
  { id: 14, x: -2,   y: 0.0,  z: 0,   tag: 'mid_xbox',    edges: [12, 17, 24] },
  { id: 15, x: 11,   y: 1.8,  z: 6,   tag: 'catwalk',     edges: [13, 16] },
  { id: 16, x: 12,   y: 2.6,  z: -18, tag: 'short_a',     edges: [15, 11] },

  // Mid Doors -> CT Mid -> CT Spawn Underpass -> CT Cross (17..21)
  { id: 17, x: -1,   y: 0.0,  z: -8,  tag: 'mid_doors_s', edges: [14, 18] },
  { id: 18, x: -3,   y: 0.0,  z: -17, tag: 'ct_mid',      edges: [17, 20, 26, 28] },
  { id: 19, x: 30,   y: 0.0,  z: -15, tag: 'ct_cross',    edges: [9, 21, 10] },
  { id: 20, x: 6,    y: -1.2, z: -16, tag: 'ct_spawn_w',  edges: [18, 21] },
  { id: 21, x: 19,   y: -1.2, z: -16, tag: 'ct_spawn_e',  edges: [20, 19] },

  // Upper B Tunnels -> Lower B Tunnels -> B Bombsite -> B Doors / Window (22..29)
  { id: 22, x: -36,  y: 0.0,  z: 16,  tag: 'upper_tun_s', edges: [4, 23] },
  { id: 23, x: -34,  y: 0.0,  z: 0,   tag: 'upper_tun_m', edges: [22, 24, 25] },
  { id: 24, x: -16,  y: 0.0,  z: 0,   tag: 'lower_tun',   edges: [23, 14] },
  { id: 25, x: -37,  y: 0.0,  z: -17, tag: 'b_tun_exit',  edges: [23, 27] },
  { id: 26, x: -13,  y: 0.0,  z: -24, tag: 'outside_b',   edges: [18, 27, 28] },
  { id: 27, x: -33,  y: 0.0,  z: -32, tag: 'site_b',      edges: [25, 26, 30] },
  { id: 28, x: -12,  y: 0.0,  z: -35, tag: 'ct_mid_n',    edges: [18, 26] },
  { id: 29, x: 23,   y: 2.6,  z: -41, tag: 'site_a_back', edges: [11] },
  { id: 30, x: -41,  y: 0.0,  z: -38, tag: 'site_b_back', edges: [27] }
];

const wpById = new Map(DUST2_WAYPOINTS.map((w) => [w.id, w]));

function nearestWaypoint(x, y, z) {
  let best = DUST2_WAYPOINTS[0];
  let bestScore = Infinity;
  for (const w of DUST2_WAYPOINTS) {
    const dy = Math.abs(w.y - y) * 3.2; // Penalize wrong floor (e.g. Short Bridge vs CT Underpass!)
    const d = Math.hypot(w.x - x, w.z - z) + dy;
    if (d < bestScore) {
      bestScore = d;
      best = w;
    }
  }
  return best;
}

export function findWaypointPath(startPos, goalWpId) {
  const startWp = nearestWaypoint(startPos.x, startPos.y, startPos.z);
  if (startWp.id === goalWpId) return [startWp];

  const dist = new Map();
  const prev = new Map();
  const visited = new Set();
  for (const w of DUST2_WAYPOINTS) dist.set(w.id, Infinity);
  dist.set(startWp.id, 0);

  while (visited.size < DUST2_WAYPOINTS.length) {
    let u = null;
    let bestD = Infinity;
    for (const [id, d] of dist.entries()) {
      if (!visited.has(id) && d < bestD) {
        bestD = d;
        u = id;
      }
    }
    if (u === null || u === goalWpId) break;
    visited.add(u);

    const node = wpById.get(u);
    for (const nbId of node.edges) {
      if (visited.has(nbId)) continue;
      const nb = wpById.get(nbId);
      const stepCost = Math.hypot(nb.x - node.x, nb.y - node.y, nb.z - node.z);
      const alt = bestD + stepCost;
      if (alt < dist.get(nbId)) {
        dist.set(nbId, alt);
        prev.set(nbId, u);
      }
    }
  }

  const path = [];
  let cur = goalWpId;
  while (cur !== undefined) {
    path.unshift(wpById.get(cur));
    if (cur === startWp.id) break;
    cur = prev.get(cur);
  }
  return path.length > 0 ? path : [wpById.get(goalWpId)];
}

export function createBotEntity(index, team) {
  const pool = team === 'CT' ? CT_BOT_NAMES : T_BOT_NAMES;
  const baseName = pool[index % pool.length];
  return {
    id: `bot_${team.toLowerCase()}_${index}_${Math.random().toString(36).slice(2, 6)}`,
    name: `[БОТ] ${baseName}`,
    isBot: true,
    team,
    alive: true,
    hp: 100,
    armor: 0,
    hasHelmet: false,
    hasDefuser: false,
    hasC4: false,
    money: 800,
    kills: 0,
    deaths: 0,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: 0,
    eyeHeight: 1.62,
    onGround: true,
    isCrouching: false,
    isScoped: false,
    staminaPenalty: 0,
    activeWeapon: team === 'CT' ? 'usps' : 'glock',
    inventory: {
      primary: null,
      secondary: team === 'CT' ? 'usps' : 'glock',
      melee: 'knife',
      grenades: []
    },
    ammo: {},
    reserve: {},
    flashedUntil: 0,
    ai: {
      path: [],
      goalWpId: null,
      repathAt: 0,
      targetId: null,
      firstSeenAt: 0,
      nextShotAt: 0,
      burstRemaining: 0,
      strafeDir: 1,
      nextStrafeFlip: 0,
      stuckCheckAt: 0,
      lastX: 0,
      lastZ: 0,
      plantOrDefuseStartedAt: 0
    }
  };
}

export function botPerformBuy(bot, difficultyIdx) {
  // Smart CS2 round economy buy
  if (bot.money >= 1000 && (!bot.hasHelmet || bot.armor < 60)) {
    bot.money -= 1000;
    bot.armor = 100;
    bot.hasHelmet = true;
  } else if (bot.money >= 650 && bot.armor < 50) {
    bot.money -= 650;
    bot.armor = 100;
  }

  if (bot.team === 'CT' && !bot.hasDefuser && bot.money >= 1400) {
    bot.money -= 400;
    bot.hasDefuser = true;
  }

  if (!bot.inventory.primary) {
    if (difficultyIdx >= 3 && bot.money >= 4750 && Math.random() < 0.24) {
      bot.money -= 4750;
      bot.inventory.primary = 'awp';
    } else if (bot.team === 'T' && bot.money >= 2700) {
      bot.money -= 2700;
      bot.inventory.primary = 'ak47';
    } else if (bot.team === 'CT' && bot.money >= 2900) {
      bot.money -= 2900;
      bot.inventory.primary = 'm4a1s';
    } else if (bot.money >= 1700 && Math.random() < 0.35) {
      bot.money -= 1700;
      bot.inventory.primary = 'ssg08';
    } else if (bot.money >= 1250) {
      bot.money -= 1250;
      bot.inventory.primary = 'mp9';
    } else if (bot.money >= 700 && bot.inventory.secondary !== 'deagle' && difficultyIdx >= 2) {
      bot.money -= 700;
      bot.inventory.secondary = 'deagle';
    }
  }

  // Refill magazines
  for (const slot of ['primary', 'secondary']) {
    const wid = bot.inventory[slot];
    if (wid && WEAPONS[wid]) {
      bot.ammo[wid] = WEAPONS[wid].magSize;
      bot.reserve[wid] = WEAPONS[wid].reserveAmmo;
    }
  }
  bot.activeWeapon = bot.inventory.primary || bot.inventory.secondary || 'knife';
}

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function computeBotInput(bot, ctx, nowMs, dt) {
  const out = {
    forward: 0,
    strafe: 0,
    jump: false,
    crouch: false,
    wantsFire: false,
    wantsPlant: false,
    wantsDefuse: false
  };

  if (!bot.alive || ctx.roundPhase === 'freeze') return out;

  const diff = BOT_DIFFICULTIES[ctx.botDifficulty] || BOT_DIFFICULTIES[2];
  const ai = bot.ai;

  // Flashed blindness behavior
  if (nowMs < (bot.flashedUntil || 0)) {
    out.strafe = ai.strafeDir * 0.5;
    out.crouch = true;
    return out;
  }

  // Auto-reload / switch weapon if magazine empty
  const curWep = WEAPONS[bot.activeWeapon] || WEAPONS.knife;
  if (curWep.magSize > 0 && (bot.ammo[bot.activeWeapon] ?? curWep.magSize) <= 0) {
    if ((bot.reserve[bot.activeWeapon] ?? 0) > 0) {
      if (!bot.reloadUntil) {
        bot.reloadUntil = nowMs + curWep.reloadTime * 1000;
      } else if (nowMs >= bot.reloadUntil) {
        const take = Math.min(curWep.magSize, bot.reserve[bot.activeWeapon]);
        bot.ammo[bot.activeWeapon] = take;
        bot.reserve[bot.activeWeapon] -= take;
        bot.reloadUntil = 0;
      }
    } else if (bot.inventory.secondary && bot.activeWeapon !== bot.inventory.secondary) {
      bot.activeWeapon = bot.inventory.secondary;
    }
  }

  // 1. Bomb Plant / Defuse Priority Objectives
  if (bot.team === 'T' && bot.hasC4 && !ctx.bomb.planted && ctx.roundPhase === 'live') {
    const siteA = ctx.world.bombsites.A;
    const siteB = ctx.world.bombsites.B;
    const inA = bot.x >= siteA.minX && bot.x <= siteA.maxX && bot.z >= siteA.minZ && bot.z <= siteA.maxZ && bot.y > 1.8;
    const inB = bot.x >= siteB.minX && bot.x <= siteB.maxX && bot.z >= siteB.minZ && bot.z <= siteB.maxZ;
    if (inA || inB) {
      out.crouch = true;
      out.wantsPlant = true;
      return out;
    }
  }

  if (bot.team === 'CT' && ctx.bomb.planted && !ctx.bomb.exploded && !ctx.bomb.defused) {
    const distToBomb = Math.hypot(bot.x - ctx.bomb.x, bot.y - ctx.bomb.y, bot.z - ctx.bomb.z);
    if (distToBomb < 2.2) {
      // Check if an enemy is right in front of us; otherwise defuse!
      out.crouch = true;
      out.wantsDefuse = true;
      const dx = ctx.bomb.x - bot.x;
      const dz = ctx.bomb.z - bot.z;
      bot.yaw = Math.atan2(-dx, -dz);
      bot.pitch = -0.45;
      return out;
    }
  }

  // 2. Scan for visible enemy (respecting walls & CS2 Smoke clouds!)
  let visibleEnemy = null;
  let visibleDist = Infinity;
  const eyeOrigin = { x: bot.x, y: bot.y + bot.eyeHeight, z: bot.z };

  for (const other of ctx.allCharacters) {
    if (!other.alive || other.hp <= 0 || other.team === bot.team) continue;
    const tx = other.x - eyeOrigin.x;
    const ty = (other.y + (other.isCrouching ? 0.9 : 1.35)) - eyeOrigin.y;
    const tz = other.z - eyeOrigin.z;
    const d = Math.hypot(tx, ty, tz);
    if (d > 78 || d >= visibleDist) continue;

    // FOV check (wider awareness if close or already engaged)
    const desiredYaw = Math.atan2(-tx, -tz);
    const angleDiff = Math.abs(normalizeAngle(desiredYaw - bot.yaw));
    if (d > 14 && angleDiff > 1.75 && ai.targetId !== other.id) continue;

    const dir = { x: tx / d, y: ty / d, z: tz / d };
    const blocked = raycastWorld(eyeOrigin, dir, d - 0.35, ctx.world, true, ctx.activeSmokes);
    if (!blocked) {
      visibleEnemy = other;
      visibleDist = d;
    }
  }

  if (visibleEnemy) {
    if (ai.targetId !== visibleEnemy.id) {
      ai.targetId = visibleEnemy.id;
      ai.firstSeenAt = nowMs;
    }

    // Aim smoothly toward target chest or head
    const aimHead = Math.random() < diff.headshotChance;
    const targetY = visibleEnemy.y + (visibleEnemy.isCrouching ? (aimHead ? 1.04 : 0.72) : (aimHead ? 1.56 : 1.18));
    const dx = visibleEnemy.x - eyeOrigin.x;
    const dy = targetY - eyeOrigin.y;
    const dz = visibleEnemy.z - eyeOrigin.z;
    const horiz = Math.max(0.01, Math.hypot(dx, dz));
    const targetYaw = Math.atan2(-dx, -dz);
    const targetPitch = Math.atan2(dy, horiz);

    const yawDelta = normalizeAngle(targetYaw - bot.yaw);
    const maxStep = diff.turnSpeed * dt;
    bot.yaw += Math.max(-maxStep, Math.min(maxStep, yawDelta));
    bot.pitch += (targetPitch - bot.pitch) * Math.min(1, diff.turnSpeed * dt);

    // Combat movement (strafe / counter-strafe)
    if (diff.strafeCombat) {
      if (nowMs > ai.nextStrafeFlip) {
        ai.strafeDir = Math.random() > 0.5 ? 1 : -1;
        ai.nextStrafeFlip = nowMs + 550 + Math.random() * 650;
      }
      out.strafe = visibleDist > 7 ? ai.strafeDir * 0.75 : ai.strafeDir;
      if (visibleDist > 26 && diff.id >= 3) {
        out.crouch = true;
        out.strafe = 0; // Counter-strafe crouch peek!
      }
    }

    // Fire once reaction time has elapsed and crosshair is reasonably aligned
    if (diff.canShoot && !bot.reloadUntil && nowMs - ai.firstSeenAt >= diff.reactionMs && Math.abs(yawDelta) < 0.26) {
      bot.isScoped = Boolean(curWep.hasScope && visibleDist > 12);
      out.wantsFire = true;
      bot.botAimSpreadOverride = diff.aimSpread;
    }
  } else {
    ai.targetId = null;
    bot.isScoped = false;
  }

  // 3. Tactical Navigation Goal Selection & Path Following
  const needRepath = nowMs >= ai.repathAt || !ai.path || ai.path.length === 0;
  if (needRepath) {
    ai.repathAt = nowMs + 3200 + Math.random() * 1800;
    let goalWp = 14;

    if (ctx.bomb.planted) {
      // Everyone converges on planted C4 site!
      const distA = Math.hypot(ctx.bomb.x - 31, ctx.bomb.z - (-35));
      goalWp = distA < 22 ? 11 : 27;
    } else if (bot.team === 'T') {
      if (ctx.droppedC4 && !ctx.anyTHasC4) {
        goalWp = nearestWaypoint(ctx.droppedC4.x, ctx.droppedC4.y, ctx.droppedC4.z).id;
      } else {
        // Coordinated T attack site (ctx.tAttackTarget is 'A' or 'B' chosen per round)
        if (ctx.tAttackTarget === 'B') {
          goalWp = Math.random() < 0.75 ? 27 : 26; // B via Upper Tunnel or Mid-to-B split!
        } else {
          goalWp = Math.random() < 0.55 ? 11 : 16; // A via Long A or Short A!
        }
      }
    } else {
      // CT Defensive holds: A-Site (11), Long A (9), Short A (16), Mid Doors (18), B-Site (27)
      const ctPosts = [11, 27, 9, 18, 16, 30];
      goalWp = ctPosts[(bot.slotIndex || 0) % ctPosts.length];
      // After 25s into round, CTs patrol between sites if quiet
      if (Math.random() < 0.35) {
        goalWp = ctPosts[Math.floor(Math.random() * ctPosts.length)];
      }
    }

    ai.goalWpId = goalWp;
    ai.path = findWaypointPath(bot, goalWp);
  }

  if (ai.path && ai.path.length > 0) {
    const wp = ai.path[0];
    const dx = wp.x - bot.x;
    const dz = wp.z - bot.z;
    const distXZ = Math.hypot(dx, dz);

    if (distXZ < 1.65) {
      ai.path.shift();
    } else if (!visibleEnemy || visibleDist > 18) {
      const moveYaw = Math.atan2(-dx, -dz);
      if (!visibleEnemy) {
        const yd = normalizeAngle(moveYaw - bot.yaw);
        bot.yaw += Math.max(-6 * dt, Math.min(6 * dt, yd));
        bot.pitch += (0 - bot.pitch) * Math.min(1, 5 * dt);
      }
      // Project desired world movement direction into bot's current yaw basis
      const sinY = Math.sin(bot.yaw);
      const cosY = Math.cos(bot.yaw);
      const fwdX = -sinY;
      const fwdZ = -cosY;
      const rightX = cosY;
      const rightZ = -sinY;
      const dirX = dx / distXZ;
      const dirZ = dz / distXZ;
      out.forward = dirX * fwdX + dirZ * fwdZ;
      out.strafe = (dirX * rightX + dirZ * rightZ) + (visibleEnemy ? out.strafe * 0.4 : 0);

      // Unstuck check (jump if blocked by low step/crate)
      if (nowMs > ai.stuckCheckAt) {
        const moved = Math.hypot(bot.x - ai.lastX, bot.z - ai.lastZ);
        if (moved < 0.25 && ai.stuckCheckAt > 0) {
          out.jump = true;
          ai.strafeDir *= -1;
        }
        ai.lastX = bot.x;
        ai.lastZ = bot.z;
        ai.stuckCheckAt = nowMs + 950;
      }
    }
  }

  return out;
}
