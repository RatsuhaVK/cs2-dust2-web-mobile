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

export const BUY_CATEGORIES = [
  { id: 'all',         hotkey: '0', name: 'Весь арсенал',            short: 'Все' },
  { id: 'pistols',     hotkey: '1', name: 'Пистолеты',               short: 'Пистолеты' },
  { id: 'shotguns',    hotkey: '2', name: 'Дробовики',               short: 'Дробовики' },
  { id: 'smgs',        hotkey: '3', name: 'Пистолеты-пулемёты (ПП)', short: 'ПП' },
  { id: 'rifles',      hotkey: '4', name: 'Винтовки и снайперские',  short: 'Винтовки' },
  { id: 'machineguns', hotkey: '5', name: 'Пулемёты',                short: 'Пулемёт' },
  { id: 'equipment',   hotkey: '6', name: 'Ближний бой и снаряжение', short: 'Снаряжение' }
];

export const WEAPONS = {
  // =========================================================================
  // MELEE & TACTICAL SHIELD
  // =========================================================================
  knife: {
    id: 'knife',
    name: 'Боевой нож (Knife)',
    shortName: 'Нож',
    proto: 'Knife',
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
    maxSpeed: 6.25,
    baseSpread: 0,
    moveSpread: 0,
    jumpSpread: 0,
    recoilPitch: 0.01,
    recoilYaw: 0.01,
    automatic: false
  },
  shield: {
    id: 'shield',
    name: 'Тактический щит (Tactical Shield)',
    shortName: 'Щит',
    proto: 'Tactical Shield',
    slot: 'primary',
    team: 'CT',
    price: 2200,
    killReward: 600,
    damage: 45,
    armorPen: 0.80,
    rpm: 110,
    range: 2.25,
    magSize: 0,
    reserveAmmo: 0,
    reloadTime: 0,
    maxSpeed: 4.95,
    baseSpread: 0,
    moveSpread: 0,
    jumpSpread: 0,
    recoilPitch: 0.012,
    recoilYaw: 0.008,
    automatic: false,
    isShield: true
  },

  // =========================================================================
  // 1. PISTOLS (ПИСТОЛЕТЫ)
  // =========================================================================
  glock: {
    id: 'glock',
    name: '9x19mm Sidearm (Glock 18)',
    shortName: 'Glock 18',
    proto: 'Glock 18',
    caliber: '9×19mm Parabellum',
    slot: 'secondary',
    team: 'ANY',
    price: 400,
    killReward: 300,
    damage: 28,
    armorPen: 0.52,
    rpm: 400,
    range: 85,
    magSize: 20,
    reserveAmmo: 120,
    reloadTime: 2.1,
    maxSpeed: 6.25,
    baseSpread: 0.007,
    moveSpread: 0.022,
    jumpSpread: 0.09,
    recoilPitch: 0.018,
    recoilYaw: 0.009,
    automatic: false
  },
  usps: {
    id: 'usps',
    name: 'K&M .45 Tactical (USP)',
    shortName: 'USP .45',
    proto: 'USP',
    caliber: '.45 ACP',
    slot: 'secondary',
    team: 'ANY',
    price: 500,
    killReward: 300,
    damage: 34,
    armorPen: 0.51,
    rpm: 352,
    range: 95,
    magSize: 12,
    reserveAmmo: 100,
    reloadTime: 2.2,
    maxSpeed: 6.25,
    baseSpread: 0.0045,
    moveSpread: 0.024,
    jumpSpread: 0.095,
    recoilPitch: 0.02,
    recoilYaw: 0.008,
    automatic: false,
    silenced: true
  },
  p228: {
    id: 'p228',
    name: '228 Compact (P228)',
    shortName: 'P228',
    proto: 'P228',
    caliber: '.357 SIG',
    slot: 'secondary',
    team: 'ANY',
    price: 600,
    killReward: 300,
    damage: 33,
    armorPen: 0.80,
    rpm: 375,
    range: 90,
    magSize: 13,
    reserveAmmo: 52,
    reloadTime: 2.3,
    maxSpeed: 6.25,
    baseSpread: 0.0055,
    moveSpread: 0.025,
    jumpSpread: 0.095,
    recoilPitch: 0.022,
    recoilYaw: 0.009,
    automatic: false
  },
  deagle: {
    id: 'deagle',
    name: 'Night Hawk .50C (Desert Eagle)',
    shortName: 'Deagle',
    proto: 'Desert Eagle',
    caliber: '.50 Action Express',
    slot: 'secondary',
    team: 'ANY',
    price: 650,
    killReward: 300,
    damage: 58,
    armorPen: 0.93,
    rpm: 267,
    range: 112,
    magSize: 7,
    reserveAmmo: 35,
    reloadTime: 2.2,
    maxSpeed: 6.0,
    baseSpread: 0.0035,
    moveSpread: 0.058,
    jumpSpread: 0.18,
    recoilPitch: 0.058,
    recoilYaw: 0.022,
    automatic: false
  },
  elite: {
    id: 'elite',
    name: '.40 Dual Elites (Dual Berettas)',
    shortName: 'Dual Elites',
    proto: 'Dual Berettas',
    caliber: '9×19mm (×2)',
    slot: 'secondary',
    team: 'T',
    price: 800,
    killReward: 300,
    damage: 32,
    armorPen: 0.56,
    rpm: 500,
    range: 88,
    magSize: 30,
    reserveAmmo: 120,
    reloadTime: 3.6,
    maxSpeed: 6.25,
    baseSpread: 0.0075,
    moveSpread: 0.026,
    jumpSpread: 0.10,
    recoilPitch: 0.021,
    recoilYaw: 0.013,
    automatic: false,
    dualWield: true
  },
  fiveseven: {
    id: 'fiveseven',
    name: 'ES Five-Seven (Five-SeveN)',
    shortName: 'Five-SeveN',
    proto: 'Five-SeveN',
    caliber: '5.7×28mm',
    slot: 'secondary',
    team: 'CT',
    price: 750,
    killReward: 300,
    damage: 31,
    armorPen: 0.91,
    rpm: 400,
    range: 96,
    magSize: 20,
    reserveAmmo: 100,
    reloadTime: 2.2,
    maxSpeed: 6.25,
    baseSpread: 0.0048,
    moveSpread: 0.022,
    jumpSpread: 0.09,
    recoilPitch: 0.019,
    recoilYaw: 0.009,
    automatic: false
  },

  // =========================================================================
  // 2. SHOTGUNS (ДРОБОВИКИ)
  // =========================================================================
  m3: {
    id: 'm3',
    name: 'Leone 12 Gauge Super (M3)',
    shortName: 'M3 Super',
    proto: 'M3',
    caliber: '12 Gauge Buckshot',
    slot: 'primary',
    team: 'ANY',
    price: 1700,
    killReward: 900,
    damage: 21,
    pellets: 8,
    falloffRate: 0.78,
    armorPen: 0.55,
    rpm: 68,
    range: 52,
    magSize: 8,
    reserveAmmo: 32,
    reloadTime: 3.1,
    maxSpeed: 5.75,
    baseSpread: 0.052,
    moveSpread: 0.024,
    jumpSpread: 0.075,
    recoilPitch: 0.062,
    recoilYaw: 0.016,
    automatic: false
  },
  xm1014: {
    id: 'xm1014',
    name: 'Leone YG1265 Auto Shotgun (XM1014)',
    shortName: 'XM1014',
    proto: 'XM1014',
    caliber: '12 Gauge Semi-Auto',
    slot: 'primary',
    team: 'ANY',
    price: 3000,
    killReward: 900,
    damage: 17,
    pellets: 7,
    falloffRate: 0.80,
    armorPen: 0.62,
    rpm: 240,
    range: 55,
    magSize: 7,
    reserveAmmo: 32,
    reloadTime: 2.8,
    maxSpeed: 6.0,
    baseSpread: 0.048,
    moveSpread: 0.026,
    jumpSpread: 0.08,
    recoilPitch: 0.044,
    recoilYaw: 0.015,
    automatic: true
  },

  // =========================================================================
  // 3. SUB-MACHINE GUNS (ПИСТОЛЕТЫ-ПУЛЕМЁТЫ / ПП)
  // =========================================================================
  mac10: {
    id: 'mac10',
    name: 'Ingram MAC-10 (MAC-10)',
    shortName: 'MAC-10',
    proto: 'MAC-10',
    caliber: '.45 ACP',
    slot: 'primary',
    team: 'T',
    price: 1400,
    killReward: 600,
    damage: 29,
    armorPen: 0.48,
    rpm: 857,
    range: 72,
    magSize: 30,
    reserveAmmo: 100,
    reloadTime: 2.4,
    maxSpeed: 6.25,
    baseSpread: 0.013,
    moveSpread: 0.024,
    jumpSpread: 0.085,
    recoilPitch: 0.021,
    recoilYaw: 0.016,
    automatic: true
  },
  tmp: {
    id: 'tmp',
    name: 'Schmidt Machine Pistol (TMP)',
    shortName: 'TMP',
    proto: 'TMP',
    caliber: '9×19mm Silenced',
    slot: 'primary',
    team: 'CT',
    price: 1250,
    killReward: 600,
    damage: 26,
    armorPen: 0.50,
    rpm: 857,
    range: 76,
    magSize: 30,
    reserveAmmo: 120,
    reloadTime: 2.1,
    maxSpeed: 6.25,
    baseSpread: 0.010,
    moveSpread: 0.021,
    jumpSpread: 0.08,
    recoilPitch: 0.017,
    recoilYaw: 0.013,
    automatic: true,
    silenced: true
  },
  mp5: {
    id: 'mp5',
    name: 'K&M Sub-Machine Gun (MP5)',
    shortName: 'MP5',
    proto: 'MP5',
    caliber: '9×19mm Parabellum',
    slot: 'primary',
    team: 'ANY',
    price: 1500,
    killReward: 600,
    damage: 28,
    armorPen: 0.56,
    rpm: 750,
    range: 86,
    magSize: 30,
    reserveAmmo: 120,
    reloadTime: 2.35,
    maxSpeed: 6.25,
    baseSpread: 0.0075,
    moveSpread: 0.020,
    jumpSpread: 0.082,
    recoilPitch: 0.018,
    recoilYaw: 0.012,
    automatic: true
  },
  ump45: {
    id: 'ump45',
    name: 'K&M UMP45 (UMP-45)',
    shortName: 'UMP-45',
    proto: 'UMP-45',
    caliber: '.45 ACP',
    slot: 'primary',
    team: 'ANY',
    price: 1700,
    killReward: 600,
    damage: 34,
    armorPen: 0.65,
    rpm: 570,
    range: 88,
    magSize: 25,
    reserveAmmo: 100,
    reloadTime: 2.6,
    maxSpeed: 6.0,
    baseSpread: 0.0085,
    moveSpread: 0.024,
    jumpSpread: 0.085,
    recoilPitch: 0.022,
    recoilYaw: 0.013,
    automatic: true
  },
  p90: {
    id: 'p90',
    name: 'ES C90 (P90)',
    shortName: 'P90',
    proto: 'P90',
    caliber: '5.7×28mm',
    slot: 'primary',
    team: 'ANY',
    price: 2350,
    killReward: 300,
    damage: 26,
    armorPen: 0.76,
    rpm: 857,
    range: 85,
    magSize: 50,
    reserveAmmo: 100,
    reloadTime: 3.1,
    maxSpeed: 6.12,
    baseSpread: 0.009,
    moveSpread: 0.022,
    jumpSpread: 0.088,
    recoilPitch: 0.018,
    recoilYaw: 0.014,
    automatic: true
  },

  // Backward-compatible alias in case legacy packet references mp9
  mp9: {
    id: 'mp9',
    name: 'K&M Sub-Machine Gun (MP5)',
    shortName: 'MP5',
    proto: 'MP5',
    slot: 'primary',
    team: 'ANY',
    price: 1500,
    killReward: 600,
    damage: 28,
    armorPen: 0.56,
    rpm: 750,
    range: 82,
    magSize: 30,
    reserveAmmo: 120,
    reloadTime: 2.2,
    maxSpeed: 6.1,
    baseSpread: 0.009,
    moveSpread: 0.022,
    jumpSpread: 0.085,
    recoilPitch: 0.018,
    recoilYaw: 0.013,
    automatic: true
  },

  // =========================================================================
  // 4. ASSAULT & SNIPER RIFLES (ШТУРМОВЫЕ И СНАЙПЕРСКИЕ ВИНТОВКИ)
  // =========================================================================
  galil: {
    id: 'galil',
    name: 'IDF Defender (Galil)',
    shortName: 'Galil',
    proto: 'Galil',
    caliber: '5.56×45mm NATO',
    slot: 'primary',
    team: 'T',
    price: 2000,
    killReward: 300,
    damage: 31,
    armorPen: 0.775,
    rpm: 666,
    range: 120,
    magSize: 35,
    reserveAmmo: 90,
    reloadTime: 2.55,
    maxSpeed: 5.65,
    baseSpread: 0.0042,
    moveSpread: 0.058,
    jumpSpread: 0.16,
    recoilPitch: 0.026,
    recoilYaw: 0.016,
    automatic: true
  },
  famas: {
    id: 'famas',
    name: 'Clarion 5.56 (FAMAS)',
    shortName: 'FAMAS',
    proto: 'FAMAS',
    caliber: '5.56×45mm NATO',
    slot: 'primary',
    team: 'CT',
    price: 2250,
    killReward: 300,
    damage: 30,
    armorPen: 0.72,
    rpm: 666,
    range: 120,
    magSize: 25,
    reserveAmmo: 90,
    reloadTime: 2.6,
    maxSpeed: 5.65,
    baseSpread: 0.0036,
    moveSpread: 0.054,
    jumpSpread: 0.15,
    recoilPitch: 0.024,
    recoilYaw: 0.014,
    automatic: true
  },
  ak47: {
    id: 'ak47',
    name: 'CV-47 (AK-47)',
    shortName: 'AK-47',
    proto: 'AK-47',
    caliber: '7.62×39mm',
    slot: 'primary',
    team: 'T',
    price: 2500,
    killReward: 300,
    damage: 36,
    armorPen: 0.78, // 1-tap headshot vs helmet
    rpm: 600,
    range: 135,
    magSize: 30,
    reserveAmmo: 90,
    reloadTime: 2.45,
    maxSpeed: 5.52,
    baseSpread: 0.0032,
    moveSpread: 0.068,
    jumpSpread: 0.17,
    recoilPitch: 0.031,
    recoilYaw: 0.019,
    automatic: true
  },
  m4a1s: {
    id: 'm4a1s',
    name: 'Maverick M4A1 Carbine (M4A1)',
    shortName: 'M4A1',
    proto: 'M4A1',
    caliber: '5.56×45mm NATO',
    slot: 'primary',
    team: 'CT',
    price: 3100,
    killReward: 300,
    damage: 34,
    armorPen: 0.72,
    rpm: 666,
    range: 135,
    magSize: 30,
    reserveAmmo: 90,
    reloadTime: 2.4,
    maxSpeed: 5.75,
    baseSpread: 0.0025,
    moveSpread: 0.056,
    jumpSpread: 0.15,
    recoilPitch: 0.023,
    recoilYaw: 0.012,
    automatic: true,
    silenced: true
  },
  ssg08: {
    id: 'ssg08',
    name: 'Schmidt Scout (Scout)',
    shortName: 'Scout',
    proto: 'Scout',
    caliber: '7.62×51mm NATO',
    slot: 'primary',
    team: 'ANY',
    price: 2750,
    killReward: 300,
    damage: 78,
    armorPen: 0.85,
    rpm: 48,
    range: 175,
    magSize: 10,
    reserveAmmo: 90,
    reloadTime: 2.8,
    maxSpeed: 6.5, // Classic CS 1.6 260 u/s sprint sniper!
    scopedSpeed: 5.5,
    baseSpread: 0.028,
    scopedSpread: 0.0006,
    moveSpread: 0.062,
    jumpSpread: 0.045,
    recoilPitch: 0.045,
    recoilYaw: 0.01,
    automatic: false,
    hasScope: true,
    boltAction: true
  },
  sg552: {
    id: 'sg552',
    name: 'Krieg 552 (SG 552)',
    shortName: 'SG 552',
    proto: 'SG 552',
    caliber: '5.56×45mm NATO',
    slot: 'primary',
    team: 'T',
    price: 3500,
    killReward: 300,
    damage: 33,
    armorPen: 0.82,
    rpm: 666,
    scopedRpm: 450,
    range: 145,
    magSize: 30,
    reserveAmmo: 90,
    reloadTime: 2.65,
    maxSpeed: 5.85,
    scopedSpeed: 5.0,
    baseSpread: 0.0030,
    scopedSpread: 0.0012,
    moveSpread: 0.058,
    jumpSpread: 0.16,
    recoilPitch: 0.026,
    recoilYaw: 0.014,
    automatic: true,
    hasScope: true,
    singleZoom: true
  },
  aug: {
    id: 'aug',
    name: 'Bullpup (AUG)',
    shortName: 'AUG',
    proto: 'AUG',
    caliber: '5.56×45mm NATO',
    slot: 'primary',
    team: 'CT',
    price: 3500,
    killReward: 300,
    damage: 32,
    armorPen: 0.82,
    rpm: 666,
    scopedRpm: 450,
    range: 145,
    magSize: 30,
    reserveAmmo: 90,
    reloadTime: 2.8,
    maxSpeed: 5.95,
    scopedSpeed: 5.0,
    baseSpread: 0.0026,
    scopedSpread: 0.0010,
    moveSpread: 0.055,
    jumpSpread: 0.15,
    recoilPitch: 0.023,
    recoilYaw: 0.012,
    automatic: true,
    hasScope: true,
    singleZoom: true
  },
  sg550: {
    id: 'sg550',
    name: 'Krieg 550 Commando (SG 550)',
    shortName: 'SG 550',
    proto: 'SG 550',
    caliber: '5.56×45mm Auto-Sniper',
    slot: 'primary',
    team: 'CT',
    price: 4200,
    killReward: 300,
    damage: 70,
    armorPen: 0.82,
    rpm: 240,
    range: 175,
    magSize: 30,
    reserveAmmo: 90,
    reloadTime: 3.3,
    maxSpeed: 5.25,
    scopedSpeed: 3.75,
    baseSpread: 0.036,
    scopedSpread: 0.0008,
    moveSpread: 0.088,
    jumpSpread: 0.20,
    recoilPitch: 0.036,
    recoilYaw: 0.012,
    automatic: true,
    hasScope: true,
    boltAction: false
  },
  awp: {
    id: 'awp',
    name: 'Magnum Sniper Rifle (AWP)',
    shortName: 'AWP',
    proto: 'AWP',
    caliber: '.338 Lapua Magnum',
    slot: 'primary',
    team: 'ANY',
    price: 4750,
    killReward: 100,
    damage: 118,
    armorPen: 0.975,
    rpm: 41,
    range: 190,
    magSize: 10,
    reserveAmmo: 30,
    reloadTime: 3.5,
    maxSpeed: 5.25,
    scopedSpeed: 3.75,
    baseSpread: 0.065,
    scopedSpread: 0.0004,
    moveSpread: 0.12,
    jumpSpread: 0.24,
    recoilPitch: 0.075,
    recoilYaw: 0.016,
    automatic: false,
    hasScope: true,
    boltAction: true
  },
  g3sg1: {
    id: 'g3sg1',
    name: 'D3/AU-1 (G3SG1)',
    shortName: 'G3SG1',
    proto: 'G3SG1',
    caliber: '7.62×51mm Auto-Sniper',
    slot: 'primary',
    team: 'T',
    price: 5000,
    killReward: 300,
    damage: 80,
    armorPen: 0.84,
    rpm: 240,
    range: 180,
    magSize: 20,
    reserveAmmo: 90,
    reloadTime: 3.5,
    maxSpeed: 5.25,
    scopedSpeed: 3.75,
    baseSpread: 0.038,
    scopedSpread: 0.0009,
    moveSpread: 0.092,
    jumpSpread: 0.21,
    recoilPitch: 0.042,
    recoilYaw: 0.014,
    automatic: true,
    hasScope: true,
    boltAction: false
  },

  // =========================================================================
  // 5. MACHINE GUN (ПУЛЕМЁТ)
  // =========================================================================
  m249: {
    id: 'm249',
    name: 'M249 (M249)',
    shortName: 'M249',
    proto: 'M249',
    caliber: '5.56×45mm Belt (100)',
    slot: 'primary',
    team: 'ANY',
    price: 5750,
    killReward: 300,
    damage: 34,
    armorPen: 0.80,
    rpm: 750,
    range: 130,
    magSize: 100,
    reserveAmmo: 200,
    reloadTime: 4.5,
    maxSpeed: 5.5,
    baseSpread: 0.0052,
    moveSpread: 0.068,
    jumpSpread: 0.19,
    recoilPitch: 0.028,
    recoilYaw: 0.018,
    automatic: true
  }
};

export const BUY_CATALOG = [
  // --- 1. ПИСТОЛЕТЫ (PISTOLS) ---
  {
    id: 'glock',
    officialName: '9x19mm Sidearm',
    protoName: 'Glock 18',
    name: '9x19mm Sidearm (Glock 18)',
    categoryId: 'pistols',
    category: 'Пистолеты',
    price: 400,
    team: 'ANY',
    desc: 'Штатный австрийский пистолет Террористов (20 патр. 9×19мм, доступен обеим командам).'
  },
  {
    id: 'usps',
    officialName: 'K&M .45 Tactical',
    protoName: 'USP',
    name: 'K&M .45 Tactical (USP)',
    categoryId: 'pistols',
    category: 'Пистолеты',
    price: 500,
    team: 'ANY',
    desc: 'Штатный тактический пистолет Спецназа с глушителем (.45 ACP, доступен обеим командам).'
  },
  {
    id: 'p228',
    officialName: '228 Compact',
    protoName: 'P228',
    name: '228 Compact (P228)',
    categoryId: 'pistols',
    category: 'Пистолеты',
    price: 600,
    team: 'ANY',
    desc: 'Компактный швейцарский пистолет с повышенной бронебойностью (.357 SIG, 13 патр.).'
  },
  {
    id: 'deagle',
    officialName: 'Night Hawk .50C',
    protoName: 'Desert Eagle',
    name: 'Night Hawk .50C (Desert Eagle)',
    categoryId: 'pistols',
    category: 'Пистолеты',
    price: 650,
    team: 'ANY',
    desc: 'Тяжёлый пистолет калибра .50 AE — сокрушительный урон и убийство в шлем с 1 пули.'
  },
  {
    id: 'elite',
    officialName: '.40 Dual Elites',
    protoName: 'Dual Berettas',
    name: '.40 Dual Elites (Dual Berettas)',
    categoryId: 'pistols',
    category: 'Пистолеты',
    price: 800,
    team: 'T',
    desc: 'Эксклюзив Террористов: парные итальянские пистолеты (30 патронов и шквальный темп огня).'
  },
  {
    id: 'fiveseven',
    officialName: 'ES Five-Seven',
    protoName: 'Five-SeveN',
    name: 'ES Five-Seven (Five-SeveN)',
    categoryId: 'pistols',
    category: 'Пистолеты',
    price: 750,
    team: 'CT',
    desc: 'Эксклюзив Спецназа: бронебойный бельгийский пистолет 5.7×28мм (20 патронов, высокая точность).'
  },

  // --- 2. ДРОБОВИКИ (SHOTGUNS) ---
  {
    id: 'm3',
    officialName: 'Leone 12 Gauge Super',
    protoName: 'M3',
    name: 'Leone 12 Gauge Super (M3)',
    categoryId: 'shotguns',
    category: 'Дробовики',
    price: 1700,
    team: 'ANY',
    desc: 'Классическое помповое ружьё 12 калибра (8 картечин за выстрел — смертельно вблизи).'
  },
  {
    id: 'xm1014',
    officialName: 'Leone YG1265 Auto Shotgun',
    protoName: 'XM1014',
    name: 'Leone YG1265 Auto Shotgun (XM1014)',
    categoryId: 'shotguns',
    category: 'Дробовики',
    price: 3000,
    team: 'ANY',
    desc: 'Скорострельный самозарядный тактический дробовик для зачистки узких коридоров и туннелей.'
  },

  // --- 3. ПИСТОЛЕТЫ-ПУЛЕМЁТЫ (SMGs / ПП) ---
  {
    id: 'mac10',
    officialName: 'Ingram MAC-10',
    protoName: 'MAC-10',
    name: 'Ingram MAC-10 (MAC-10)',
    categoryId: 'smgs',
    category: 'Пистолеты-пулемёты',
    price: 1400,
    team: 'T',
    desc: 'Эксклюзив Террористов: компактный штурмовой ПП с ураганной скорострельностью 857 выстр/мин.'
  },
  {
    id: 'tmp',
    officialName: 'Schmidt Machine Pistol',
    protoName: 'TMP',
    name: 'Schmidt Machine Pistol (TMP)',
    categoryId: 'smgs',
    category: 'Пистолеты-пулемёты',
    price: 1250,
    team: 'CT',
    desc: 'Эксклюзив Спецназа: бесшумный автоматический пистолет-пулемёт с интегрированным глушителем.'
  },
  {
    id: 'mp5',
    officialName: 'K&M Sub-Machine Gun',
    protoName: 'MP5',
    name: 'K&M Sub-Machine Gun (MP5)',
    categoryId: 'smgs',
    category: 'Пистолеты-пулемёты',
    price: 1500,
    team: 'ANY',
    desc: 'Легендарный немецкий ПП CS 1.6 — эталонная кучность стрельбы на бегу и мягкая отдача.'
  },
  {
    id: 'ump45',
    officialName: 'K&M UMP45',
    protoName: 'UMP-45',
    name: 'K&M UMP45 (UMP-45)',
    categoryId: 'smgs',
    category: 'Пистолеты-пулемёты',
    price: 1700,
    team: 'ANY',
    desc: 'Тяжёлый ПП калибра .45 ACP с высоким останавливающим действием и пробитием брони.'
  },
  {
    id: 'p90',
    officialName: 'ES C90',
    protoName: 'P90',
    name: 'ES C90 (P90)',
    categoryId: 'smgs',
    category: 'Пистолеты-пулемёты',
    price: 2350,
    team: 'ANY',
    desc: 'Штурмовой ПП схемы булл-пап с верхним магазином на 50 бронебойных патронов 5.7×28мм.'
  },

  // --- 4. ШТУРМОВЫЕ И СНАЙПЕРСКИЕ ВИНТОВКИ (RIFLES & SNIPERS) ---
  {
    id: 'galil',
    officialName: 'IDF Defender',
    protoName: 'Galil',
    name: 'IDF Defender (Galil)',
    categoryId: 'rifles',
    category: 'Винтовки и снайперские',
    price: 2000,
    team: 'T',
    desc: 'Эксклюзив Террористов: надёжный штурмовой автомат с увеличенным магазином на 35 патронов.'
  },
  {
    id: 'famas',
    officialName: 'Clarion 5.56',
    protoName: 'FAMAS',
    name: 'Clarion 5.56 (FAMAS)',
    categoryId: 'rifles',
    category: 'Винтовки и снайперские',
    price: 2250,
    team: 'CT',
    desc: 'Эксклюзив Спецназа: французская винтовка булл-пап с высокой точностью и темпом стрельбы.'
  },
  {
    id: 'ak47',
    officialName: 'CV-47',
    protoName: 'AK-47',
    name: 'CV-47 (AK-47)',
    categoryId: 'rifles',
    category: 'Винтовки и снайперские',
    price: 2500,
    team: 'T',
    desc: 'Эксклюзив Террористов: культовый автомат 7.62мм — смертельный ваншот в голову даже через шлем.'
  },
  {
    id: 'm4a1s',
    officialName: 'Maverick M4A1 Carbine',
    protoName: 'M4A1',
    name: 'Maverick M4A1 Carbine (M4A1)',
    categoryId: 'rifles',
    category: 'Винтовки и снайперские',
    price: 3100,
    team: 'CT',
    desc: 'Эксклюзив Спецназа: карабин M4A1 на 30 патронов с тактическим глушителем и высокой кучностью.'
  },
  {
    id: 'ssg08',
    officialName: 'Schmidt Scout',
    protoName: 'Scout',
    name: 'Schmidt Scout (Scout)',
    categoryId: 'rifles',
    category: 'Винтовки и снайперские',
    price: 2750,
    team: 'ANY',
    desc: 'Лёгкая снайперская винтовка с продольно-скользящим затвором, 2× оптикой и максимальной скоростью бега.'
  },
  {
    id: 'sg552',
    officialName: 'Krieg 552',
    protoName: 'SG 552',
    name: 'Krieg 552 (SG 552)',
    categoryId: 'rifles',
    category: 'Винтовки и снайперские',
    price: 3500,
    team: 'T',
    desc: 'Эксклюзив Террористов: швейцарский штурмовой автомат с оптическим зумом и высоким бронепробитием.'
  },
  {
    id: 'aug',
    officialName: 'Bullpup',
    protoName: 'AUG',
    name: 'Bullpup (AUG)',
    categoryId: 'rifles',
    category: 'Винтовки и снайперские',
    price: 3500,
    team: 'CT',
    desc: 'Эксклюзив Спецназа: австрийская винтовка булл-пап с интегрированной оптикой 1.5× для дальних дуэлей.'
  },
  {
    id: 'sg550',
    officialName: 'Krieg 550 Commando',
    protoName: 'SG 550',
    name: 'Krieg 550 Commando (SG 550)',
    categoryId: 'rifles',
    category: 'Винтовки и снайперские',
    price: 4200,
    team: 'CT',
    desc: 'Эксклюзив Спецназа: автоматическая снайперская винтовка (30 патр., стрельба без сброса прицела).'
  },
  {
    id: 'awp',
    officialName: 'Magnum Sniper Rifle',
    protoName: 'AWP',
    name: 'Magnum Sniper Rifle (AWP)',
    categoryId: 'rifles',
    category: 'Винтовки и снайперские',
    price: 4750,
    team: 'ANY',
    desc: 'Тяжёлая снайперская винтовка .338 Lapua Magnum — мгновенная нейтрализация одним попаданием в корпус.'
  },
  {
    id: 'g3sg1',
    officialName: 'D3/AU-1',
    protoName: 'G3SG1',
    name: 'D3/AU-1 (G3SG1)',
    categoryId: 'rifles',
    category: 'Винтовки и снайперские',
    price: 5000,
    team: 'T',
    desc: 'Эксклюзив Террористов: мощная автоматическая снайперская винтовка 7.62×51мм на 20 патронов.'
  },

  // --- 5. ПУЛЕМЁТЫ (MACHINE GUNS) ---
  {
    id: 'm249',
    officialName: 'M249',
    protoName: 'M249',
    name: 'M249 (M249)',
    categoryId: 'machineguns',
    category: 'Пулемёты',
    price: 5750,
    team: 'ANY',
    desc: 'Ручной пулемёт поддержки Para с коробом на 100 патронов 5.56мм для подавления любых проходов.'
  },

  // --- 6. БЛИЖНИЙ БОЙ И СПЕЦСНАРЯЖЕНИЕ (MELEE & EQUIPMENT) ---
  {
    id: 'knife',
    officialName: 'Combat Knife',
    protoName: 'Нож',
    name: 'Боевой нож (Knife)',
    categoryId: 'equipment',
    category: 'Снаряжение',
    price: 0,
    team: 'ANY',
    isStandardGear: true,
    desc: 'Штатный тактический нож обеих команд — максимальная скорость бега и награда $1500 за фраг.'
  },
  {
    id: 'kevlar',
    officialName: 'Kevlar Vest',
    protoName: 'Бронежилет',
    name: 'Бронежилет (Kevlar)',
    categoryId: 'equipment',
    category: 'Снаряжение',
    price: 650,
    team: 'ANY',
    desc: 'Кевларовый жилет (100 ед.) — защищает грудь и живот от пуль и осколков гранат.'
  },
  {
    id: 'kevlar_helmet',
    officialName: 'Kevlar + Helmet',
    protoName: 'Броня + Шлем',
    name: 'Бронежилет и шлем (Kevlar + Helmet)',
    categoryId: 'equipment',
    category: 'Снаряжение',
    price: 1000,
    team: 'ANY',
    desc: 'Полный комплект баллистической защиты корпуса и кевларовый шлем от попаданий в голову.'
  },
  {
    id: 'flash',
    officialName: 'Flashbang',
    protoName: 'Светошумовая',
    name: 'Светошумовая граната (Flashbang)',
    categoryId: 'equipment',
    category: 'Снаряжение',
    price: 200,
    team: 'ANY',
    desc: 'Тактическая светошумовая граната M84 — ослепляет и дезориентирует противников (до 2 шт.).'
  },
  {
    id: 'he',
    officialName: 'HE Grenade',
    protoName: 'Осколочная (HE)',
    name: 'Осколочная граната (HE)',
    categoryId: 'equipment',
    category: 'Снаряжение',
    price: 300,
    team: 'ANY',
    desc: 'Осколочно-фугасная граната M67 — наносит мощный взрывной урон по площади за укрытиями.'
  },
  {
    id: 'smoke',
    officialName: 'Smoke Grenade',
    protoName: 'Дымовая граната',
    name: 'Дымовая граната (Smoke)',
    categoryId: 'equipment',
    category: 'Снаряжение',
    price: 300,
    team: 'ANY',
    desc: 'Тактическая дымовая шашка — создаёт плотную завесу, перекрывающую обзор снайперам и ботам.'
  },
  {
    id: 'nvg',
    officialName: 'Nightvision Goggles',
    protoName: 'ПНВ (NVG)',
    name: 'Прибор ночного видения (NVG)',
    categoryId: 'equipment',
    category: 'Снаряжение',
    price: 1250,
    team: 'ANY',
    desc: 'Бинокулярный ПНВ (клавиша N или кнопка ПНВ) — усиливает контраст в тёмных туннелях и углах.'
  },
  {
    id: 'defuse_kit',
    officialName: 'Defuse Kit',
    protoName: 'Набор сапёра',
    name: 'Набор сапёра (Defuse Kit)',
    categoryId: 'equipment',
    category: 'Снаряжение',
    price: 200,
    team: 'CT',
    desc: 'Эксклюзив Спецназа: электронный дешифратор и кусачки — обезвреживание C4 за 5 сек вместо 10.'
  },
  {
    id: 'shield',
    officialName: 'Tactical Shield',
    protoName: 'Тактический щит',
    name: 'Тактический щит (Tactical Shield)',
    categoryId: 'equipment',
    category: 'Снаряжение',
    price: 2200,
    team: 'CT',
    desc: 'Эксклюзив Спецназа: полноростовой баллистический щит с бронестеклом (отражает фронтальный огонь!).'
  },
  {
    id: 'c4',
    officialName: 'C4 Explosive',
    protoName: 'Бомба C4',
    name: 'Бомба C4 (C4 Explosive)',
    categoryId: 'equipment',
    category: 'Снаряжение',
    price: 0,
    team: 'T',
    isStandardGear: true,
    desc: 'Эксклюзив Террористов: заряд с таймером для подрыва точек А и Б (выдаётся отряду Т на старте раунда).'
  }
];

// Deterministic CS-style T-spray recoil pattern offsets (pitch up, yaw sway)
const AK_SPRAY_YAW = [0, -0.08, 0.05, -0.06, 0.04, 0.14, 0.28, 0.42, 0.48, 0.32, 0.05, -0.25, -0.48, -0.55, -0.40, -0.12, 0.22, 0.45, 0.52, 0.34, 0.08, -0.22, -0.38, -0.28, 0.0, 0.25, 0.32, 0.15, -0.1, -0.2];

export function computeSprayOffset(weapon, shotIndex, isCrouching) {
  const idx = Math.min(shotIndex, AK_SPRAY_YAW.length - 1);
  const crouchMul = isCrouching ? 0.68 : 1.0;
  const climb = Math.min(idx, 9) * weapon.recoilPitch * crouchMul;
  const sway = (AK_SPRAY_YAW[idx] || 0) * weapon.recoilYaw * 2.8 * crouchMul;
  return { pitchOffset: climb, yawOffset: sway };
}

export function computeDamage(weapon, hitZone, targetArmor, targetHasHelmet, distance) {
  const rate = weapon.falloffRate || 0.985;
  const falloff = Math.pow(rate, distance / 12);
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

// Fast 2D point-in-polygon test for shattered glass holes in pane local meters (u, v)
function isPointInGlassHole(glassEl, origin, dir, tHit) {
  if (!glassEl) return false;
  if (glassEl.fullyDestroyed) return true;
  if (!glassEl.holes || glassEl.holes.length === 0) return false;

  // Intersect ray with the exact single-sheet center plane for pixel-accurate oblique shots
  let tPlane = tHit;
  if (glassEl.axis === 'z' && Math.abs(dir.z) > 1e-5) {
    tPlane = (glassEl.planeCoord - origin.z) / dir.z;
  } else if (glassEl.axis === 'x' && Math.abs(dir.x) > 1e-5) {
    tPlane = (glassEl.planeCoord - origin.x) / dir.x;
  } else if (glassEl.axis === 'y' && Math.abs(dir.y) > 1e-5) {
    tPlane = (glassEl.planeCoord - origin.y) / dir.y;
  }
  if (tPlane < 0) tPlane = tHit;

  const px = origin.x + dir.x * tPlane;
  const py = origin.y + dir.y * tPlane;
  const pz = origin.z + dir.z * tPlane;

  let lu;
  let lv;
  if (glassEl.axis === 'z') {
    lu = glassEl.facing === -1 ? (glassEl.uMax - px) : (px - glassEl.uMin);
    lv = glassEl.vMax - py;
  } else if (glassEl.axis === 'x') {
    lu = glassEl.facing === -1 ? (pz - glassEl.uMin) : (glassEl.uMax - pz);
    lv = glassEl.vMax - py;
  } else {
    lu = px - glassEl.uMin;
    lv = pz - glassEl.vMin;
  }

  for (const hole of glassEl.holes) {
    const poly = hole.polyM;
    if (!poly || poly.length < 3) continue;
    // Quick bounding-circle reject before polygon ray-crossing test
    if (!hole.isFullShatter) {
      const du = lu - hole.lu;
      const dv = lv - hole.lv;
      const maxR = hole.radiusM * 1.35;
      if (du * du + dv * dv > maxR * maxR) continue;
    }
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].u;
      const yi = poly[i].v;
      const xj = poly[j].u;
      const yj = poly[j].v;
      const intersect = ((yi > lv) !== (yj > lv)) && (lu < ((xj - xi) * (lv - yi)) / ((yj - yi) || 1e-7) + xi);
      if (intersect) inside = !inside;
    }
    if (inside) return true;
  }
  return false;
}

// Fast analytical Ray vs AABB + Ramps + Smoke intersection for bullets & bot vision (supports shattered glass hole pass-through!)
export function raycastWorld(origin, dir, maxDist, world, checkSmokes = false, activeSmokes = []) {
  let closestT = maxDist;
  let hitNormal = null;
  let hitTag = null;
  let hitSolid = null;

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
        if (s.glassId && world.glassById) {
          const glassEl = world.glassById.get(s.glassId);
          if (glassEl && isPointInGlassHole(glassEl, origin, dir, tHit)) {
            continue; // Bullet / sightline passes cleanly right through the shattered hole in the glass!
          }
        }
        closestT = tHit;
        hitTag = s.tag || 'wall';
        hitSolid = s;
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
            hitSolid = null;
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
          hitSolid = null;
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
    tag: hitTag,
    solid: hitSolid,
    glassId: hitSolid?.glassId || null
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
