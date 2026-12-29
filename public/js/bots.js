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

// Canonical CS 1.2 de_dust2 Tactical Navigation Graph mapped 1:1 to map-dust2.js corridors, stairs & elevations
export const DUST2_WAYPOINTS = [
  // Elevated T-Spawn Balcony (+2.2m) & Suicide (0..3)
  { id: 0,  x: -1.5,  y: 2.2,  z: 42.5,  tag: 't_spawn_c',       edges: [1, 2, 3] },
  { id: 1,  x: -24.0, y: 2.2,  z: 42.0,  tag: 't_spawn_w',       edges: [0, 4] },
  { id: 2,  x: 11.5,  y: 2.2,  z: 42.5,  tag: 't_spawn_e',       edges: [0, 5] },
  { id: 3,  x: -1.5,  y: 0.5,  z: 25.5,  tag: 'suicide',         edges: [0, 13] },

  // T-West -> Outside Tunnels | T-Ramp -> Outside Long -> Long House -> Pit -> Long A -> A-Site (4..12)
  { id: 4,  x: -36.0, y: 1.1,  z: 23.0,  tag: 'out_tunnels',     edges: [1, 24] },
  { id: 5,  x: 26.5,  y: 0.0,  z: 38.0,  tag: 't_ramp_bot',      edges: [2, 6] },
  { id: 6,  x: 26.0,  y: 0.0,  z: 25.5,  tag: 'out_long',        edges: [5, 7, 14] },
  { id: 7,  x: 27.8,  y: 0.0,  z: 16.0,  tag: 'long_house',      edges: [6, 8] },
  { id: 8,  x: 31.2,  y: 0.0,  z: 5.5,   tag: 'long_doors_out',  edges: [7, 9, 10] },
  { id: 9,  x: 40.5,  y: -2.1, z: 19.5,  tag: 'pit',             edges: [8] },
  { id: 10, x: 36.0,  y: 0.0,  z: -6.0,  tag: 'long_a',          edges: [8, 11, 21] },
  { id: 11, x: 39.0,  y: 1.3,  z: -20.5, tag: 'a_ramp',          edges: [10, 12] },
  { id: 12, x: 31.5,  y: 2.6,  z: -32.0, tag: 'site_a',          edges: [11, 18, 31, 32] },

  // Top Mid -> Catwalk -> Zig-Zag Short A Elbow -> Short Stairs & Skybridge -> A-Site (13..18)
  { id: 13, x: -1.5,  y: 0.0,  z: 19.5,  tag: 'top_mid',         edges: [3, 14, 15, 16] },
  { id: 14, x: 11.0,  y: 0.0,  z: 22.5,  tag: 'mid_long_conn',   edges: [13, 6] },
  { id: 15, x: -2.0,  y: 0.0,  z: 0.0,   tag: 'mid_center',      edges: [13, 19, 26] },
  { id: 16, x: 8.0,   y: 1.65, z: 4.0,   tag: 'catwalk',         edges: [13, 17] },
  { id: 17, x: 17.0,  y: 1.65, z: -8.5,  tag: 'zig_elbow',       edges: [16, 18] },
  { id: 18, x: 16.8,  y: 2.6,  z: -22.0, tag: 'short_a_bridge',  edges: [17, 12, 31] },

  // Mid Double Doors -> CT Mid -> Sunken CT Spawn Underpass (-1.6m) -> CT Cross (19..23)
  { id: 19, x: -1.5,  y: 0.0,  z: -8.0,  tag: 'mid_doors_s',     edges: [15, 20] },
  { id: 20, x: -2.0,  y: 0.0,  z: -19.5, tag: 'ct_mid',          edges: [19, 22, 28, 30] },
  { id: 21, x: 28.5,  y: 0.0,  z: -21.0, tag: 'ct_cross',        edges: [10, 23] },
  { id: 22, x: 10.5,  y: -1.6, z: -21.5, tag: 'ct_spawn_w',      edges: [20, 23] },
  { id: 23, x: 18.5,  y: -1.6, z: -21.5, tag: 'ct_spawn_e',      edges: [22, 21] },

  // Upper B Tunnels (+1.1m) -> Lower B Staircase (-0.5m) -> B Tunnel Exit -> Bombsite B (24..33)
  { id: 24, x: -35.5, y: 1.1,  z: 12.5,  tag: 'upper_b_s',       edges: [4, 25] },
  { id: 25, x: -30.0, y: 1.1,  z: 0.0,   tag: 'upper_b_mid',     edges: [24, 26, 27] },
  { id: 26, x: -15.0, y: -0.5, z: 0.0,   tag: 'lower_b',         edges: [25, 15] },
  { id: 27, x: -37.8, y: 0.2,  z: -15.5, tag: 'b_tun_exit',      edges: [25, 29] },
  { id: 28, x: -13.5, y: 0.0,  z: -23.25,tag: 'outside_b_doors', edges: [20, 29, 30] },
  { id: 29, x: -27.5, y: 0.0,  z: -31.0, tag: 'site_b',          edges: [27, 28, 33] },
  { id: 30, x: -13.5, y: 0.0,  z: -36.0, tag: 'ct_mid_north',    edges: [20, 28] },
  { id: 31, x: 23.5,  y: 2.6,  z: -38.5, tag: 'site_a_plat',     edges: [18, 12] },
  { id: 32, x: 40.5,  y: 2.6,  z: -43.0, tag: 'goose',           edges: [12] },
  { id: 33, x: -41.5, y: 0.8,  z: -39.0, tag: 'site_b_backplat', edges: [29] }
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
  const ctSkins = ['gign', 'sas', 'sas2', '707'];
  const tSkins = ['carrie', 'karachenko', 'lincoln'];
  const skinPool = team === 'CT' ? ctSkins : tSkins;
  return {
    id: `bot_${team.toLowerCase()}_${index}_${Math.random().toString(36).slice(2, 6)}`,
    name: `[БОТ] ${baseName}`,
    isBot: true,
    team,
    skinId: skinPool[index % skinPool.length],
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
  const isCT = bot.team === 'CT';

  // 1. Armor & Helmet (CS 1.6 economy: $1000 Kevlar+Helmet, $350 Helmet upgrade, $650 Kevlar)
  if (bot.armor >= 100 && !bot.hasHelmet && bot.money >= 1350) {
    bot.money -= 350;
    bot.hasHelmet = true;
  } else if (bot.money >= 1000 && (!bot.hasHelmet || bot.armor < 60)) {
    bot.money -= 1000;
    bot.armor = 100;
    bot.hasHelmet = true;
  } else if (bot.money >= 650 && bot.armor < 50) {
    bot.money -= 650;
    bot.armor = 100;
  }

  // 2. CT Defuse Kit ($200 in CS 1.6)
  if (isCT && !bot.hasDefuser && bot.money >= 1200) {
    bot.money -= 200;
    bot.hasDefuser = true;
  }

  // 3. Primary & Secondary Team-Specific CS 1.6 Arsenal
  if (!bot.inventory.primary) {
    const roll = Math.random();
    const buyPrimary = (id) => {
      const w = WEAPONS[id];
      if (!w || bot.money < w.price) return false;
      bot.money -= w.price;
      bot.inventory.primary = id;
      return true;
    };

    if (bot.money >= 5750 && roll < 0.08) {
      buyPrimary('m249');
    } else if (difficultyIdx >= 3 && bot.money >= 5000 && roll < 0.14) {
      buyPrimary(isCT ? 'sg550' : 'g3sg1');
    } else if (difficultyIdx >= 2 && bot.money >= 4750 && roll < 0.24) {
      buyPrimary('awp');
    } else if (bot.money >= 3500 && roll < 0.34) {
      buyPrimary(isCT ? 'aug' : 'sg552');
    } else if (isCT && bot.money >= 3100) {
      buyPrimary('m4a1s');
    } else if (!isCT && bot.money >= 2500) {
      buyPrimary('ak47');
    } else if (bot.money >= 3000 && roll < 0.22) {
      buyPrimary('xm1014');
    } else if (bot.money >= 2750 && roll < 0.25) {
      buyPrimary('ssg08');
    } else if (bot.money >= 2350 && roll < 0.35) {
      buyPrimary('p90');
    } else if (isCT && bot.money >= 2250) {
      buyPrimary('famas');
    } else if (!isCT && bot.money >= 2000) {
      buyPrimary('galil');
    } else if (bot.money >= 1700) {
      buyPrimary(roll < 0.32 ? 'm3' : 'ump45');
    } else if (bot.money >= 1500) {
      buyPrimary('mp5');
    } else if (!isCT && bot.money >= 1400) {
      buyPrimary('mac10');
    } else if (isCT && bot.money >= 1250) {
      buyPrimary('tmp');
    }

    // Eco / Pistol-round upgrade
    if (!bot.inventory.primary && difficultyIdx >= 1) {
      const secPick = (!isCT && bot.money >= 800 && roll < 0.42)
        ? 'elite'
        : (isCT && bot.money >= 750 && roll < 0.42)
          ? 'fiveseven'
          : (bot.money >= 650 && roll < 0.78)
            ? 'deagle'
            : (bot.money >= 600 ? 'p228' : null);
      if (secPick && WEAPONS[secPick] && bot.inventory.secondary !== secPick) {
        bot.money -= WEAPONS[secPick].price;
        bot.inventory.secondary = secPick;
      }
    }
  }

  // Refill magazines
  for (const slot of ['primary', 'secondary']) {
    const wid = bot.inventory[slot];
    if (wid && WEAPONS[wid] && WEAPONS[wid].magSize > 0) {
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

    // Combat movement (strafe / counter-strafe / tactical crouch-peek)
    if (diff.strafeCombat) {
      if (nowMs > ai.nextStrafeFlip) {
        ai.strafeDir = Math.random() > 0.5 ? 1 : -1;
        ai.nextStrafeFlip = nowMs + 550 + Math.random() * 650;
        if (visibleDist > 14 && diff.id >= 2 && Math.random() < 0.38) {
          ai.crouchUntil = nowMs + 650 + Math.random() * 550;
        }
      }
      out.strafe = visibleDist > 7 ? ai.strafeDir * 0.75 : ai.strafeDir;
      if ((ai.crouchUntil && nowMs < ai.crouchUntil) || (visibleDist > 26 && diff.id >= 3)) {
        out.crouch = true;
        out.strafe *= 0.45; // Controlled crouch-peek / crouch-strafe!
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
    let goalWp = 15;

    if (ctx.bomb.planted) {
      // Everyone converges on planted C4 site!
      const distA = Math.hypot(ctx.bomb.x - 31, ctx.bomb.z - (-35));
      goalWp = distA < 24 ? 12 : 29;
    } else if (bot.team === 'T') {
      if (ctx.droppedC4 && !ctx.anyTHasC4) {
        goalWp = nearestWaypoint(ctx.droppedC4.x, ctx.droppedC4.y, ctx.droppedC4.z).id;
      } else {
        // Coordinated T attack site (ctx.tAttackTarget is 'A' or 'B' chosen per round)
        if (ctx.tAttackTarget === 'B') {
          goalWp = Math.random() < 0.72 ? 29 : 28; // B via Upper Tunnel or Mid-to-B split!
        } else {
          goalWp = Math.random() < 0.52 ? 12 : 18; // A via Long A or Zig-Zag Short A!
        }
      }
    } else {
      // CT Defensive holds: A-Site (12), B-Site (29), Long A (10), CT Mid (20), Short A (18), Goose (32)
      const ctPosts = [12, 29, 10, 20, 18, 32];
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
