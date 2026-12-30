// Counter-Strike 2: Dust 2 Web & Mobile Main Engine
// Unifies 3D Rendering, CS2 Movement/Recoil Physics, Wi-Fi Multiplayer, Bot AI, C4 Bomb, Grenades, Radar & HUD Editor

import * as THREE from '/vendor/three.module.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SoundEngine } from './audio.js';
import {
  WEAPONS,
  BUY_CATEGORIES,
  BUY_CATALOG,
  computeSprayOffset,
  computeDamage,
  stepCharacterPhysics,
  raycastWorld,
  raycastCharacters,
  sampleSupportingFloor
} from './physics-weapons.js';
import { getWeaponShopIcon } from './weapon-icons.js';
import {
  buildDust2Map,
  getDust2Callout,
  updateDust2Doors,
  resetDust2Doors,
  updateDust2Atmosphere,
  computeBulletGlassDamage,
  applyGlassBulletDamage,
  applyGlassExplosionDamage,
  resetDust2Glass
} from './map-dust2.js';
import {
  GUN_SMOKE_TEX,
  OPERATORS,
  TEAM_OPERATORS,
  resolveOperatorId,
  buildWeaponMesh,
  createSoldierMesh,
  preloadCharacterModels,
  whenWeaponGlbsReady,
  updateSoldierPose
} from './models.js';
import { CombatFxPool } from './fx-pool.js';
import { createBotEntity, botPerformBuy, computeBotInput } from './bots.js';
import { TouchControlsAndEditor } from './hud-editor.js';

// Cinematic Overcast Rainy Daylight Color Grading + Built-in Fast Luma FXAA Shader:
// Smooths diagonal/neon/mullion edges with zero extra render pass + delivers crisp overcast contrast & warm lamp highlights
const CINEMATIC_COLOR_GRADING_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uTexelSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    uFxaaEnabled: { value: 1.0 }
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uTexelSize;
    uniform float uFxaaEnabled;
    varying vec2 vUv;

    float randGrain(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    vec3 sampleFxaa(sampler2D tex, vec2 uv, vec2 invRes) {
      vec3 rgbM = texture2D(tex, uv).rgb;
      if (uFxaaEnabled < 0.5) return rgbM;

      vec3 lumaW = vec3(0.299, 0.587, 0.114);
      vec3 rgbNW = texture2D(tex, uv + vec2(-1.0, -1.0) * invRes).rgb;
      vec3 rgbNE = texture2D(tex, uv + vec2( 1.0, -1.0) * invRes).rgb;
      vec3 rgbSW = texture2D(tex, uv + vec2(-1.0,  1.0) * invRes).rgb;
      vec3 rgbSE = texture2D(tex, uv + vec2( 1.0,  1.0) * invRes).rgb;

      float lumaM  = dot(rgbM,  lumaW);
      float lumaNW = dot(rgbNW, lumaW);
      float lumaNE = dot(rgbNE, lumaW);
      float lumaSW = dot(rgbSW, lumaW);
      float lumaSE = dot(rgbSE, lumaW);

      float lumaMin = min(lumaM, min(min(lumaNW, lumaNE), min(lumaSW, lumaSE)));
      float lumaMax = max(lumaM, max(max(lumaNW, lumaNE), max(lumaSW, lumaSE)));
      float contrast = lumaMax - lumaMin;
      if (contrast < max(0.055, lumaMax * 0.12)) return rgbM;

      vec2 dir;
      dir.x = -((lumaNW + lumaNE) - (lumaSW + lumaSE));
      dir.y =  ((lumaNW + lumaSW) - (lumaNE + lumaSE));

      float dirReduce = max((lumaNW + lumaNE + lumaSW + lumaSE) * 0.03125, 0.0078125);
      float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
      dir = clamp(dir * rcpDirMin, vec2(-4.0), vec2(4.0)) * invRes;

      vec3 rgbA = 0.5 * (
        texture2D(tex, uv + dir * (1.0 / 3.0 - 0.5)).rgb +
        texture2D(tex, uv + dir * (2.0 / 3.0 - 0.5)).rgb
      );
      vec3 rgbB = rgbA * 0.5 + 0.25 * (
        texture2D(tex, uv + dir * -0.5).rgb +
        texture2D(tex, uv + dir *  0.5).rgb
      );
      float lumaB = dot(rgbB, lumaW);
      return (lumaB < lumaMin || lumaB > lumaMax) ? rgbA : rgbB;
    }

    void main() {
      vec3 col = clamp(sampleFxaa(tDiffuse, vUv, uTexelSize), 0.0, 1.0);

      // 1. Gentle filmic S-curve contrast (preserves bright overcast visibility while keeping crisp depth)
      vec3 sCurve = col * col * (3.0 - 2.0 * col);
      col = mix(col, sCurve, 0.18);

      // 2. Luminance-weighted Split-Toning:
      //    Shadows -> cool overcast rain slate-blue (no dark crush so enemies in tunnels/corners stay legible)
      //    Highlights -> warm cinema amber/gold on streetlamps, headlights & muzzle flashes
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float shadowWeight = smoothstep(0.46, 0.04, luma);
      float highWeight = smoothstep(0.54, 0.98, luma);

      vec3 coldShadowTint = vec3(0.92, 0.96, 1.06);
      col = mix(col, col * coldShadowTint, shadowWeight * 0.48);
      col += vec3(0.002, 0.006, 0.014) * shadowWeight;

      vec3 warmHighlightGain = vec3(1.06, 1.02, 0.94);
      col = mix(col, col * warmHighlightGain, highWeight * 0.42);

      // 3. Controlled daylight film vibrance (keeps graffiti, neon & player silhouettes crisp)
      float l2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l2), col, 1.09);

      // 4. Subtle lens vignette (soft framing without darkening corners)
      vec2 centered = vUv - 0.5;
      float vig = 1.0 - dot(centered, centered) * 0.20;
      col *= clamp(vig, 0.86, 1.0);

      // 5. Fine film grain (prevents overcast sky / cloud gradient banding)
      float grain = (randGrain(vUv * 512.0 + fract(uTime)) - 0.5) * 0.010;
      col = clamp(col + grain, 0.0, 1.0);

      gl_FragColor = vec4(col, 1.0);
    }
  `
};

// Cross-Device Adaptive Quality Tiers:
// Ultra/High/Medium keep full HDR Bloom + Planar Reflections + Shadows with strictly staggered single-heavy-pass-per-frame pacing;
// Low (Performance) switches to direct ACES render (no HalfFloat composer, no 2nd planar scene pass, no dynamic shadow pass) for rock-solid PC iGPU & mobile smoothness!
const QUALITY_TIERS = [
  // Tier 0: Ultra (Dedicated PC GPU / Apple M-series) — crisp 1080p budget, 448px reflections, interleaved shadow/refl cadence + FXAA
  { name: 'ultra',  maxPixels: 2073600, maxDpr: 1.50, reflSize: 448, reflSkip: 2, shadowSkip: 3, rainDensity: 1.00, fxaa: 1.0, bloomScale: 0.50, bloomStrength: 0.44, useComposer: true,  useReflections: true,  useShadows: true },
  // Tier 1: High (Standard PC / Modern Mobile) — ~1600x900 budget, 352px reflections, interleaved cadence + FXAA
  { name: 'high',   maxPixels: 1450000, maxDpr: 1.35, reflSize: 352, reflSkip: 3, shadowSkip: 3, rainDensity: 0.85, fxaa: 1.0, bloomScale: 0.50, bloomStrength: 0.40, useComposer: true,  useReflections: true,  useShadows: true },
  // Tier 2: Medium (Integrated Laptop GPU / Mid-range Mobile) — ~1366x768 budget, 256px reflections every 4th frame
  { name: 'medium', maxPixels: 1050000, maxDpr: 1.15, reflSize: 256, reflSkip: 4, shadowSkip: 4, rainDensity: 0.65, fxaa: 1.0, bloomScale: 0.45, bloomStrength: 0.36, useComposer: true,  useReflections: true,  useShadows: true },
  // Tier 3: Low / Performance (Weak iGPU / Older PC / Software WebGL) — direct render (zero HalfFloat/reflector/shadow spikes, crisp PBR wet asphalt via envMap!)
  { name: 'low',    maxPixels:  921600, maxDpr: 1.00, reflSize: 192, reflSkip: 6, shadowSkip: 0, rainDensity: 0.45, fxaa: 0.0, bloomScale: 0.35, bloomStrength: 0.00, useComposer: false, useReflections: false, useShadows: false }
];

const GFX_MODE_STORAGE_KEY = 'cs12_dust2_gfx_mode_v1';
const FPS_CAP_STORAGE_KEY = 'cs12_dust2_fps_cap_v2';
const FIXED_PHYSICS_DT = 1 / 120; // 120 Hz fixed physics step + camera alpha interpolation eliminates PC wall-strobe!

// Modern Web Guidance fallback for <dialog closedby="any">
if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e, dialog); });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e, dialog)) dialog.close();
    });
  }
}

for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('close', () => {
    dialog.returnValue = '';
  });
}

// Register PWA Service Worker for offline hotspot support
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

class CS2Dust2Game {
  constructor() {
    this.sound = new SoundEngine();

    // Renderer & Scene (Cross-Device Pixel-Budgeted HDR PBR + Planar Reflections + Half-Res Bloom + FXAA + Color Grading)
    this.canvas = document.getElementById('game-canvas');
    this.isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ||
      (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches && (navigator.maxTouchPoints || 0) > 0);
    this.hasTouchUsed = this.isMobile;
    // antialias:false avoids MSAA backbuffer stalls & integrated-GPU resolves; EffectComposer runs FXAA on Ultra/High/Medium
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false; // Driven on strictly staggered cadence in renderFrame()
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Cross-Device Adaptive Performance Governor & Monitor-Aware Frame Pacing
    // Desktop defaults to Native VSync (0) to eliminate 60Hz/75Hz/144Hz/165Hz software-cap VSync beat judder!
    // Mobile defaults to 60 FPS for thermal stability.
    this.graphicsMode = 'auto';
    this.fpsCap = this.isMobile ? 60 : 0;
    try {
      const savedGfx = localStorage.getItem(GFX_MODE_STORAGE_KEY);
      if (savedGfx && ['auto', 'ultra', 'high', 'medium', 'low'].includes(savedGfx)) {
        this.graphicsMode = savedGfx;
      }
      const savedCapRaw = localStorage.getItem(FPS_CAP_STORAGE_KEY);
      if (savedCapRaw !== null) {
        const savedCap = Number(savedCapRaw);
        if ([0, 60, 90, 120].includes(savedCap)) {
          this.fpsCap = savedCap;
        }
      }
    } catch {}

    // Display VSync & Frame-Time Telemetry Ring Buffer (measures real p95 / p99 / 1% low FPS!)
    this.lastRafTimestamp = 0;
    this.displayVsyncMs = 16.667;
    this.frameCapAccumMs = 0;
    this.frameTimeRing = new Float32Array(120);
    this.frameTimeRingIdx = 0;
    this.frameTimeRingCount = 0;
    this.stutterCount = 0;
    this.cachedPerfStats = { fps: 60, onePercentLowFps: 60, p95Ms: 16.7, p99Ms: 16.7, avgMs: 16.7 };
    this.lastPerfStatsAt = 0;

    // Fixed-timestep Physics & Per-Frame Coalesced Raw Mouse Input State
    this.physicsAccum = 0;
    this.pendingLookX = 0;
    this.pendingLookY = 0;
    this.ignoreNextMouseMove = false;
    this.renderFrameIndex = 0;
    this.autoDowngradeCount = 0;

    this.qualityTierIdx = this.detectInitialQualityTier();
    this.shadowFrameCounter = 0;
    this.shadowSkip = QUALITY_TIERS[this.qualityTierIdx].shadowSkip;
    this.useComposer = QUALITY_TIERS[this.qualityTierIdx].useComposer;
    this.emaFrameMs = 16.7;
    this.perfWarmupFrames = 75;
    this.perfLowSec = 0;
    this.perfHighSec = 0;
    this.perfCooldownSec = 0;

    const initTier = QUALITY_TIERS[this.qualityTierIdx];
    const initDpr = this.computeEffectivePixelRatio(initTier);
    this.renderer.setPixelRatio(initDpr);
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.scene = new THREE.Scene();
    this.scene.userData._renderFrameId = 0;
    this.scene.userData._heavyPassUsedFrame = -1;
    this.scene.userData._reflHideVersion = 1;
    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.08, 280);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Build Canonical Dust 2 Map (Batched Static Geometry + Baked AO/GI, PVS Zone Culling, Overcast Rainy Daylight, Storm Clouds, Lightning, PBR Cracked Asphalt, Planar Reflections & Single-Sheet Shatterable Glass)
    this.world = buildDust2Map(this.scene, this.renderer);
    // Zero-Allocation InstancedMesh Combat FX Pool (pre-allocated BEFORE renderer.compile() so all combat shaders pre-compile!)
    this.fxPool = new CombatFxPool(this.scene, GUN_SMOKE_TEX);

    // Preload rigged GLB operators & core 3D arsenal, then warm up GPU shaders quietly to eliminate mid-fight compile stutters!
    Promise.all([preloadCharacterModels(), whenWeaponGlbsReady()])
      .then(() => this.warmUpAssetShaders())
      .catch(() => {});

    // HDR Post-Processing Composer: RenderPass -> Half-Res UnrealBloomPass -> OutputPass (ACES) -> FXAA + CinematicColorGradingPass
    const rtW = Math.max(2, Math.floor(window.innerWidth * initDpr));
    const rtH = Math.max(2, Math.floor(window.innerHeight * initDpr));
    const composerRT = new THREE.WebGLRenderTarget(rtW, rtH, { type: THREE.HalfFloatType });
    this.composer = new EffectComposer(this.renderer, composerRT);
    this.renderPass = new RenderPass(this.scene, this.camera);
    // Half-resolution Bloom is 4x faster on GPU AND produces a softer, cleaner cinema glow around neon, headlights & lightning!
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(2, Math.floor(window.innerWidth * initTier.bloomScale)), Math.max(2, Math.floor(window.innerHeight * initTier.bloomScale))),
      initTier.bloomStrength,
      0.56,
      1.12
    );
    this.outputPass = new OutputPass();
    this.colorGradingPass = new ShaderPass(CINEMATIC_COLOR_GRADING_SHADER);
    this.colorGradingPass.uniforms.uTexelSize.value.set(1 / rtW, 1 / rtH);
    this.colorGradingPass.uniforms.uFxaaEnabled.value = initTier.fxaa;
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);
    this.composer.addPass(this.colorGradingPass);

    // Apply initial quality tier across reflectors, rain, FX pool, bloom, FXAA & shadow cadence, then pre-compile shaders to prevent first-frame stutters!
    this.applyQualityTier(this.qualityTierIdx, false);
    this.renderer.compile(this.scene, this.camera);

    // First-Person Viewmodel Rig & Dynamic Muzzle Flash Light attached to Camera (hidden from planar reflections!)
    this.viewmodelRig = new THREE.Group();
    this.viewmodelRig.userData.hideInReflection = true;
    this.camera.add(this.viewmodelRig);
    this.muzzleLight = new THREE.PointLight(0xffa84c, 0, 6.2, 2);
    this.muzzleLight.position.set(0.24, -0.16, -0.88);
    this.camera.add(this.muzzleLight);
    this.currentViewWeaponId = null;
    this.viewWeaponMesh = null;
    this.recoilKickPitch = 0;
    this.recoilKickZ = 0;
    this.fpFlashAge = 999;
    this.fpFlashDuration = 0.056;

    // Planted / Dropped C4 3D World Mesh
    this.worldC4Mesh = buildWeaponMesh('c4', 'T', false);
    this.worldC4Mesh.scale.setScalar(1.35);
    this.worldC4Mesh.visible = false;
    this.scene.add(this.worldC4Mesh);

    // Active Dynamic Entities (3rd-person flashes, grenades, smokes, characters; tracers/shells/sparks/shards/decals live in this.fxPool)
    this.activeTpFlashes = [];
    this.activeProjectiles = [];
    this.activeSmokes = [];
    this.characterMeshes = new Map();

    // Match & Multiplayer State
    this.inMatch = false;
    this.isOnline = false;
    this.isHost = true;
    this.ws = null;
    this.myClientId = 'local_player';
    this.roomCode = null;
    this.lanAddresses = [];

    this.settings = {
      botDifficulty: 2,
      ctBots: 4,
      tBots: 5,
      roundTimeSec: 115,
      startMoney: 800,
      friendlyFire: false
    };

    // Persisted Operator Model selection per team (4 CT: GIGN/SAS/SAS 2/707 · 3 T: Carrie/Karachenko/Lincoln)
    this.selectedSkins = { CT: 'gign', T: 'karachenko' };
    try {
      const savedCt = localStorage.getItem('cs12_dust2_skin_ct_v1');
      const savedT = localStorage.getItem('cs12_dust2_skin_t_v1');
      if (savedCt) this.selectedSkins.CT = resolveOperatorId('CT', savedCt);
      if (savedT) this.selectedSkins.T = resolveOperatorId('T', savedT);
    } catch {}

    // Match Entities
    this.localPlayer = this.createHumanEntity(this.myClientId, 'Стрелок', 'CT', this.selectedSkins.CT);
    this.remotePlayers = new Map(); // id -> character state
    this.bots = [];                 // array of bot entities

    // Round Rules State
    this.scores = { CT: 0, T: 0 };
    this.roundNumber = 0;
    this.roundPhase = 'idle'; // 'freeze' | 'live' | 'over'
    this.phaseEndsAt = 0;
    this.tAttackTarget = 'A';

    this.bomb = {
      planted: false,
      exploded: false,
      defused: false,
      site: null,
      x: 0,
      y: 0,
      z: 0,
      explodeAt: 0,
      nextBeepAt: 0,
      plantingBy: null,
      plantProgress: 0,
      defusingBy: null,
      defuseProgress: 0
    };
    this.droppedC4 = null;

    // Local Weapon Firing & Keyboard Input State
    this.keys = new Set();
    this.mouseDown = false;
    this.nextFireAt = 0;
    this.sprayIndex = 0;
    this.lastShotAt = 0;
    this.reloadEndsAt = 0;
    this.scopeLevel = 0; // 0 = none, 1 = 1.5x/2.2x, 2 = 5x
    this.activeBuyCategory = 'all';
    this.nvgActive = false;
    this.dualShotToggle = false;
    this.footstepAccum = 0;
    this.lastSnapshotSentAt = 0;
    this.lastStateSentAt = 0;

    // Touch Controls & Customizable HUD Editor
    this.hudControls = new TouchControlsAndEditor({
      onLookDelta: (dYaw, dPitch) => this.applyLookDelta(dYaw, dPitch),
      onRequestPointerLock: () => this.requestPointerLockIfInMatch(),
      onFireTap: () => this.tryFireWeapon(performance.now()),
      onToggleScope: () => this.toggleScope(),
      onReload: () => this.startReload(performance.now()),
      onOpenBuy: () => this.openBuyDialog(),
      onOpenScoreboard: () => this.openScoreboardDialog(),
      onSelectSlot: (slot) => this.selectWeaponSlot(slot),
      onCloseEditor: () => {
        if (!this.inMatch) {
          document.getElementById('main-menu-screen').hidden = false;
          document.getElementById('touch-controls-layer').hidden = true;
        } else {
          document.getElementById('touch-controls-layer').hidden = !this.hasTouchUsed;
        }
      }
    });

    this.radarCanvas = document.getElementById('radar-canvas');
    this.radarCtx = this.radarCanvas.getContext('2d');

    this.bindUIEvents();
    this.bindKeyboardAndMouse();
    this.connectWebSocket();

    window.addEventListener('resize', () => this.onResize());

    this.lastFrameTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  createHumanEntity(id, name, team, skinId = null) {
    const defaultPistol = team === 'CT' ? 'usps' : 'glock';
    return {
      id,
      name,
      isBot: false,
      team,
      skinId: resolveOperatorId(team, skinId),
      alive: true,
      hp: 100,
      armor: 0,
      hasHelmet: false,
      hasDefuser: false,
      hasNVG: false,
      hasC4: false,
      money: this.settings?.startMoney || 800,
      kills: 0,
      deaths: 0,
      x: 12,
      y: -1.2,
      z: -16,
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
      activeWeapon: defaultPistol,
      inventory: {
        primary: null,
        secondary: defaultPistol,
        melee: 'knife',
        grenades: []
      },
      ammo: { [defaultPistol]: WEAPONS[defaultPistol].magSize },
      reserve: { [defaultPistol]: WEAPONS[defaultPistol].reserveAmmo },
      flashedUntil: 0
    };
  }

  // Smart cross-device GPU tier detection (separates dedicated GPUs, integrated laptop GPUs, mobile GPUs & software renderers)
  detectInitialQualityTier() {
    if (this.graphicsMode === 'ultra') return 0;
    if (this.graphicsMode === 'high') return 1;
    if (this.graphicsMode === 'medium') return 2;
    if (this.graphicsMode === 'low') return 3;

    let rendererStr = '';
    try {
      const gl = this.renderer.getContext();
      const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        rendererStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '').toLowerCase();
      }
    } catch {}

    if (/swiftshader|llvmpipe|software|basic render|microsoft basic/.test(rendererStr)) return 3;
    if (this.isMobile) return 1;
    if (/rtx|gtx|radeon rx|apple m[1-9]|apple gpu|arc\s?a|quadro/.test(rendererStr)) return 0;
    // Laptop integrated GPUs (Intel UHD/Iris, AMD Vega/Radeon(TM) Graphics, Mesa) start at Medium so GPU queue never stalls!
    if (/intel|uhd|iris|hd graphics|vega|radeon\(tm\) graphics|mesa/.test(rendererStr)) return 2;
    const cores = navigator.hardwareConcurrency || 4;
    return cores >= 8 ? 1 : 2;
  }

  // Caps total rendered pixels cleanly per quality tier so 1440p/4K/HiDPI monitors NEVER blow up GPU fill-rate!
  computeEffectivePixelRatio(tier) {
    const rawDpr = Math.min(window.devicePixelRatio || 1, tier.maxDpr);
    const cssPixels = Math.max(1, window.innerWidth * window.innerHeight);
    const maxDprByBudget = Math.sqrt(tier.maxPixels / cssPixels);
    return Math.max(0.62, Math.min(rawDpr, maxDprByBudget));
  }

  // Pre-compiles newly loaded GLB operator & weapon shaders quietly so ANGLE/D3D11 never stalls mid-fight!
  warmUpAssetShaders() {
    if (this._shadersWarmed) return;
    this._shadersWarmed = true;
    const runWarmup = () => {
      try {
        this.renderer.compile(this.scene, this.camera);
        this.scene.userData._reflHideVersion = (this.scene.userData._reflHideVersion || 0) + 1;
      } catch {}
    };
    if (typeof requestIdleCallback === 'function' && !this.inMatch) {
      requestIdleCallback(runWarmup, { timeout: 1200 });
    } else {
      setTimeout(runWarmup, 60);
    }
  }

  applyQualityTier(tierIdx, resizeTargets = true) {
    const idx = Math.max(0, Math.min(QUALITY_TIERS.length - 1, tierIdx));
    this.qualityTierIdx = idx;
    const tier = QUALITY_TIERS[idx];
    this.shadowSkip = tier.shadowSkip;
    this.useComposer = tier.useComposer !== false;

    this.renderer.shadowMap.enabled = tier.useShadows !== false;
    if (tier.useShadows === false) {
      this.renderer.shadowMap.needsUpdate = false;
    } else {
      this.renderer.shadowMap.needsUpdate = true;
    }

    if (resizeTargets) {
      this.onResize();
    }
    if (this.bloomPass) {
      this.bloomPass.strength = tier.bloomStrength;
    }
    if (this.colorGradingPass?.uniforms?.uFxaaEnabled) {
      this.colorGradingPass.uniforms.uFxaaEnabled.value = tier.fxaa;
    }
    if (this.world?.reflectors) {
      for (const refl of this.world.reflectors) {
        if (refl.setEnabled) {
          refl.setEnabled(tier.useReflections !== false);
        } else {
          refl.visible = tier.useReflections !== false;
        }
        if (tier.useReflections !== false && refl.setQuality) {
          refl.setQuality(tier.reflSize, tier.reflSkip);
        }
      }
    }
    if (this.world?.rainSystem?.setDensity) {
      this.world.rainSystem.setDensity(tier.rainDensity);
    }
    if (this.fxPool) {
      this.fxPool.setQualityScale(tier.rainDensity);
    }
  }

  syncGfxSelectors() {
    for (const id of ['lobby-gfx-quality', 'ingame-gfx-quality']) {
      const el = document.getElementById(id);
      if (el && el.value !== this.graphicsMode) el.value = this.graphicsMode;
    }
    for (const id of ['lobby-fps-cap', 'ingame-fps-cap']) {
      const el = document.getElementById(id);
      if (el && el.value !== String(this.fpsCap)) el.value = String(this.fpsCap);
    }
  }

  setGraphicsMode(mode) {
    const valid = ['auto', 'ultra', 'high', 'medium', 'low'].includes(mode) ? mode : 'auto';
    this.graphicsMode = valid;
    try { localStorage.setItem(GFX_MODE_STORAGE_KEY, valid); } catch {}
    const nextTier = this.detectInitialQualityTier();
    this.autoDowngradeCount = 0;
    this.perfLowSec = 0;
    this.perfHighSec = 0;
    this.perfCooldownSec = 2.5;
    this.applyQualityTier(nextTier, true);
    this.syncGfxSelectors();
  }

  setFpsCap(cap) {
    const parsed = Number(cap);
    this.fpsCap = [0, 60, 90, 120].includes(parsed) ? parsed : (this.isMobile ? 60 : 0);
    try { localStorage.setItem(FPS_CAP_STORAGE_KEY, String(this.fpsCap)); } catch {}
    this.frameCapAccumMs = 0;
    this.perfWarmupFrames = 24;
    this.perfLowSec = 0;
    this.perfHighSec = 0;
    this.syncGfxSelectors();
  }

  recordFrameTimeSample(rawDtMs, nowMs) {
    if (!Number.isFinite(rawDtMs) || rawDtMs <= 0.5 || rawDtMs > 250) return;
    this.frameTimeRing[this.frameTimeRingIdx] = rawDtMs;
    this.frameTimeRingIdx = (this.frameTimeRingIdx + 1) % this.frameTimeRing.length;
    if (this.frameTimeRingCount < this.frameTimeRing.length) this.frameTimeRingCount += 1;

    // Count true stutters (> 1.8x target frame budget AND > 28 ms)
    const expectedMs = this.fpsCap > 0 ? Math.max(this.displayVsyncMs, 1000 / this.fpsCap) : this.displayVsyncMs;
    if (this.perfWarmupFrames === 0 && rawDtMs > Math.max(28, expectedMs * 1.85)) {
      this.stutterCount += 1;
    }

    if (nowMs - this.lastPerfStatsAt >= 250 && this.frameTimeRingCount >= 12) {
      this.lastPerfStatsAt = nowMs;
      const n = this.frameTimeRingCount;
      const sorted = Array.from(this.frameTimeRing.subarray(0, n)).sort((a, b) => a - b);
      let sum = 0;
      for (let i = 0; i < n; i++) sum += sorted[i];
      const avgMs = sum / n;
      const p95Ms = sorted[Math.min(n - 1, Math.floor(n * 0.95))];
      const p99Ms = sorted[Math.min(n - 1, Math.floor(n * 0.99))];
      this.cachedPerfStats = {
        fps: avgMs > 0 ? Math.round(1000 / avgMs) : 0,
        onePercentLowFps: p99Ms > 0 ? Math.round(1000 / p99Ms) : 0,
        avgMs: Number(avgMs.toFixed(2)),
        p95Ms: Number(p95Ms.toFixed(2)),
        p99Ms: Number(p99Ms.toFixed(2))
      };
    }
  }

  // Live Performance & Render Budget Telemetry (also used by automated CI / Playwright checks)
  getPerfReport() {
    const tier = QUALITY_TIERS[this.qualityTierIdx] || QUALITY_TIERS[1];
    const pvsStats = this.world?.pvsGroups
      ? Object.values(this.world.pvsGroups).reduce((acc, grp) => {
          acc.total += grp.length;
          for (let i = 0; i < grp.length; i++) {
            if (grp[i].visible) acc.visible += 1;
          }
          return acc;
        }, { visible: 0, total: 0 })
      : { visible: 0, total: 0 };

    return {
      fps: this.cachedPerfStats.fps || (this.emaFrameMs > 0 ? Math.round(1000 / this.emaFrameMs) : 0),
      onePercentLowFps: this.cachedPerfStats.onePercentLowFps,
      emaFrameMs: Number(this.emaFrameMs.toFixed(2)),
      avgFrameMs: this.cachedPerfStats.avgMs,
      p95FrameMs: this.cachedPerfStats.p95Ms,
      p99FrameMs: this.cachedPerfStats.p99Ms,
      stutterCount: this.stutterCount,
      displayHz: Math.round(1000 / Math.max(2, this.displayVsyncMs)),
      qualityTier: tier.name,
      useComposer: this.useComposer,
      useReflections: tier.useReflections !== false,
      useShadows: tier.useShadows !== false,
      graphicsMode: this.graphicsMode,
      fpsCap: this.fpsCap,
      pixelRatio: Number(this.renderer.getPixelRatio().toFixed(2)),
      activePvsZone: this.world?.activePvsZone || 'unknown',
      visiblePvsObjects: pvsStats.visible,
      totalPvsObjects: pvsStats.total,
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      fxPool: this.fxPool ? this.fxPool.getStats() : null
    };
  }

  // Real end-to-end rAF FPS Governor with wide hysteresis & oscillation lock (prevents mid-fight resize stalls!)
  updateAdaptivePerformance(rawDtMs) {
    if (!Number.isFinite(rawDtMs) || rawDtMs <= 0 || rawDtMs > 250) return; // Ignore tab-switch spikes

    if (this.perfWarmupFrames > 0) {
      this.perfWarmupFrames -= 1;
      return;
    }

    this.emaFrameMs = this.emaFrameMs * 0.90 + rawDtMs * 0.10;
    if (this.graphicsMode !== 'auto') return;

    const sec = rawDtMs * 0.001;
    if (this.perfCooldownSec > 0) {
      this.perfCooldownSec -= sec;
      return;
    }

    const p95 = this.cachedPerfStats.p95Ms || this.emaFrameMs;
    // Downgrade on sustained low FPS OR persistent p95 frame-time spikes
    if (this.emaFrameMs > 22.8 || p95 > 27.5) {
      this.perfLowSec += sec;
      this.perfHighSec = 0;
      if (this.perfLowSec >= 2.2 && this.qualityTierIdx < QUALITY_TIERS.length - 1) {
        this.perfLowSec = 0;
        this.perfCooldownSec = 4.5;
        this.autoDowngradeCount += 1;
        this.applyQualityTier(this.qualityTierIdx + 1, true);
      }
    } else if (this.emaFrameMs < 14.5 && p95 < 18.5 && this.autoDowngradeCount < 2) {
      // Only step quality back UP if we haven't already bounced down twice (prevents infinite resize thrashing!)
      this.perfHighSec += sec;
      this.perfLowSec = 0;
      if (this.perfHighSec >= 8.0 && this.qualityTierIdx > 0) {
        this.perfHighSec = 0;
        this.perfCooldownSec = 6.0;
        this.applyQualityTier(this.qualityTierIdx - 1, true);
      }
    } else {
      this.perfLowSec = Math.max(0, this.perfLowSec - sec * 0.45);
      this.perfHighSec = Math.max(0, this.perfHighSec - sec * 0.45);
    }
  }

  onResize() {
    const w = Math.max(2, window.innerWidth);
    const h = Math.max(2, window.innerHeight);
    const tier = QUALITY_TIERS[this.qualityTierIdx] || QUALITY_TIERS[1];
    const dpr = this.computeEffectivePixelRatio(tier);

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);
    if (this.composer && this.useComposer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(w, h);
    }
    if (this.bloomPass && this.useComposer) {
      this.bloomPass.setSize(Math.max(2, Math.floor(w * tier.bloomScale)), Math.max(2, Math.floor(h * tier.bloomScale)));
    }
    if (this.colorGradingPass?.uniforms?.uTexelSize) {
      this.colorGradingPass.uniforms.uTexelSize.value.set(1 / Math.max(2, Math.floor(w * dpr)), 1 / Math.max(2, Math.floor(h * dpr)));
    }
  }

  renderFrame(timeSec = 0) {
    this.renderFrameIndex += 1;
    this.scene.userData._renderFrameId = this.renderFrameIndex;

    // Strictly staggered dynamic shadow-map refresh: marks _heavyPassUsedFrame so WetRoadReflector NEVER runs on the same frame!
    if (this.renderer.shadowMap.enabled && this.shadowSkip > 0) {
      this.shadowFrameCounter += 1;
      if (this.shadowFrameCounter >= this.shadowSkip) {
        this.shadowFrameCounter = 0;
        this.renderer.shadowMap.needsUpdate = true;
        this.scene.userData._heavyPassUsedFrame = this.renderFrameIndex;
      }
    }

    if (this.useComposer && this.composer) {
      if (this.colorGradingPass?.uniforms?.uTime) {
        this.colorGradingPass.uniforms.uTime.value = timeSec;
      }
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  // =========================================================================
  // WEB SOCKET WI-FI MULTIPLAYER CONNECTION & AUTO-DISCOVERY
  // =========================================================================
  connectWebSocket() {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.addEventListener('open', () => {
        // Check if user opened a shared Wi-Fi room link (?room=XXXX)
        const params = new URLSearchParams(window.location.search);
        const urlRoom = params.get('room');
        if (urlRoom && !this.roomCode) {
          document.getElementById('join-code-input').value = urlRoom.toUpperCase();
        }
      });

      ws.addEventListener('message', (ev) => {
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch {
          return;
        }
        this.handleServerMessage(msg);
      });

      ws.addEventListener('close', () => {
        setTimeout(() => {
          if (!this.ws || this.ws.readyState === WebSocket.CLOSED) {
            this.connectWebSocket();
          }
        }, 2500);
      });
    } catch {
      // Offline solo mode continues working seamlessly
    }
  }

  wsSend(payload) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  handleServerMessage(msg) {
    switch (msg.type) {
      case 'welcome': {
        const oldId = this.myClientId;
        this.myClientId = msg.clientId;
        if (!this.inMatch || oldId === 'local_player') {
          this.localPlayer.id = msg.clientId;
        }
        this.lanAddresses = msg.lanAddresses || [];
        break;
      }

      case 'rooms_list': {
        this.renderWifiRoomsList(msg.rooms || []);
        break;
      }

      case 'room_error': {
        const errEl = document.getElementById('wifi-error-msg');
        errEl.textContent = msg.message;
        errEl.hidden = false;
        break;
      }

      case 'room_joined': {
        document.getElementById('wifi-error-msg').hidden = true;
        this.isOnline = true;
        this.isHost = Boolean(msg.isHost);
        this.roomCode = msg.room.code;
        this.localPlayer.id = msg.clientId;
        this.settings = { ...this.settings, ...msg.room.settings };
        this.syncRemoteRoster(msg.room);
        this.renderActiveRoomLobby(msg.room);
        break;
      }

      case 'room_updated': {
        if (!msg.room) break;
        const wasHost = this.isHost;
        this.isHost = msg.room.hostId === this.myClientId;
        this.syncRemoteRoster(msg.room);
        this.renderActiveRoomLobby(msg.room);
        if (!wasHost && this.isHost && this.inMatch && this.roundPhase === 'idle') {
          this.startNewRound(true);
        }
        break;
      }

      case 'room_left': {
        this.isOnline = false;
        this.isHost = true;
        this.roomCode = null;
        this.remotePlayers.clear();
        document.getElementById('wifi-setup-pane').hidden = false;
        document.getElementById('wifi-active-room-pane').hidden = true;
        break;
      }

      case 'settings_updated': {
        this.settings = { ...this.settings, ...msg.settings };
        document.getElementById('ingame-bot-diff').value = String(this.settings.botDifficulty);
        if (this.isHost && this.inMatch) {
          this.reconcileBotCounts();
        }
        if (msg.room) this.renderActiveRoomLobby(msg.room);
        break;
      }

      case 'remote_player_state': {
        const rp = this.remotePlayers.get(msg.id);
        if (rp && msg.state) {
          rp.targetX = msg.state.x;
          rp.targetY = msg.state.y;
          rp.targetZ = msg.state.z;
          rp.yaw = msg.state.yaw;
          rp.pitch = msg.state.pitch;
          rp.vx = msg.state.vx || 0;
          rp.vy = msg.state.vy || 0;
          rp.vz = msg.state.vz || 0;
          if (msg.state.ground !== undefined) rp.onGround = Boolean(msg.state.ground);
          rp.isCrouching = Boolean(msg.state.crouch);
          rp.activeWeapon = msg.state.wep || rp.activeWeapon;
          if (msg.state.skin) {
            rp.skinId = resolveOperatorId(rp.team, msg.state.skin);
          }
          if (msg.state.reload) {
            rp.reloadUntil = Math.max(rp.reloadUntil || 0, performance.now() + 350);
          } else if (msg.state.reload === false) {
            rp.reloadUntil = 0;
          }
        }
        break;
      }

      case 'client_action_for_host': {
        if (this.isHost) {
          this.processClientActionOnHost(msg.fromId, msg.action);
        }
        break;
      }

      case 'world_snapshot': {
        if (!this.isHost && msg.snapshot) {
          this.applyHostSnapshot(msg.snapshot);
        }
        break;
      }

      case 'game_event': {
        this.handleReplicatedEvent(msg.event);
        break;
      }

      default:
        break;
    }
  }

  syncRemoteRoster(roomSummary) {
    const presentIds = new Set();
    for (const p of roomSummary.players || []) {
      presentIds.add(p.id);
      if (p.id === this.myClientId) {
        this.localPlayer.name = p.name;
        this.localPlayer.team = p.team;
        continue;
      }
      if (!this.remotePlayers.has(p.id)) {
        const ent = this.createHumanEntity(p.id, p.name, p.team);
        if (this.isHost && this.inMatch) {
          this.spawnEntityAtTeamBase(ent, roomSummary.players.length);
        }
        this.remotePlayers.set(p.id, ent);
      } else {
        const existing = this.remotePlayers.get(p.id);
        existing.name = p.name;
        existing.team = p.team;
      }
    }

    for (const [id] of this.remotePlayers) {
      if (!presentIds.has(id)) {
        this.remotePlayers.delete(id);
        this.removeCharacterMesh(id);
      }
    }
  }

  renderWifiRoomsList(rooms) {
    const box = document.getElementById('wifi-rooms-list');
    if (!box) return;
    if (!rooms.length) {
      box.innerHTML = '<div style="font-size:0.8rem; color:var(--text-muted);">Пока нет созданных комнат. Если вы Админ точки доступа — нажмите «Я Админ: Создать комнату Wi-Fi».</div>';
      return;
    }

    box.innerHTML = '';
    for (const r of rooms) {
      const row = document.createElement('div');
      row.className = 'wifi-room-item';

      const info = document.createElement('div');
      const badge = r.sameWifi ? '<span class="wifi-tag">Ваша сеть Wi-Fi</span> ' : '';
      info.innerHTML = `
        <div style="font-weight:800; font-size:0.86rem;">${badge}Код: <span style="color:var(--accent-amber);">${r.code}</span> · Хост: ${this.escapeHtml(r.hostName)}</div>
        <div style="font-size:0.74rem; color:var(--text-secondary);">Игроков: ${r.playerCount}/${r.maxPlayers} · Боты: ${r.settings.ctBots} CT / ${r.settings.tBots} T</div>
      `;

      const actions = document.createElement('div');
      actions.style.display = 'flex';
      actions.style.gap = '0.35rem';

      const joinCt = document.createElement('button');
      joinCt.type = 'button';
      joinCt.className = 'btn btn-ct';
      joinCt.style.padding = '0.32rem 0.6rem';
      joinCt.style.fontSize = '0.76rem';
      joinCt.textContent = 'За CT';
      joinCt.addEventListener('click', () => this.joinWifiRoom(r.code, 'CT'));

      const joinT = document.createElement('button');
      joinT.type = 'button';
      joinT.className = 'btn btn-t';
      joinT.style.padding = '0.32rem 0.6rem';
      joinT.style.fontSize = '0.76rem';
      joinT.textContent = 'За T';
      joinT.addEventListener('click', () => this.joinWifiRoom(r.code, 'T'));

      actions.append(joinCt, joinT);
      row.append(info, actions);
      box.appendChild(row);
    }
  }

  renderActiveRoomLobby(room) {
    document.getElementById('wifi-setup-pane').hidden = true;
    document.getElementById('wifi-active-room-pane').hidden = false;
    document.getElementById('active-room-code').textContent = room.code;

    const hint = document.getElementById('lan-ip-hint');
    if (this.lanAddresses.length > 0 && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
      const ip = this.lanAddresses[0].address;
      hint.textContent = `Локальный адрес Wi-Fi (при запуске npm run lan): http://${ip}:${window.location.port || 8080}/?room=${room.code}`;
    } else {
      hint.textContent = `Ссылка для подключения игроков в сети Wi-Fi: ${window.location.origin}/?room=${room.code}`;
    }

    const list = document.getElementById('room-players-list');
    list.innerHTML = '';
    for (const p of room.players || []) {
      const div = document.createElement('div');
      div.style.display = 'flex';
      div.style.justifyContent = 'space-between';
      div.style.padding = '0.28rem 0.35rem';
      div.style.fontSize = '0.82rem';
      const teamColor = p.team === 'CT' ? '#82c0ff' : '#ffd280';
      div.innerHTML = `
        <span><strong>${this.escapeHtml(p.name)}</strong> ${p.isHost ? '<span style="color:var(--accent-amber);">(Админ)</span>' : ''}</span>
        <span style="color:${teamColor}; font-weight:800;">${p.team === 'CT' ? 'Спецназ (CT)' : 'Террористы (T)'}</span>
      `;
      list.appendChild(div);
    }
  }

  joinWifiRoom(code, team) {
    this.sound.init();
    const name = document.getElementById('player-name-input').value.trim() || 'Боец';
    this.selectTeamInLobby(team);
    this.wsSend({ type: 'join_room', code, name, team });
  }

  // =========================================================================
  // UI & KEYBOARD / MOUSE BINDINGS
  // =========================================================================
  bindUIEvents() {
    const btnCt = document.getElementById('pick-team-ct');
    const btnT = document.getElementById('pick-team-t');

    btnCt.addEventListener('click', () => this.selectTeamInLobby('CT'));
    btnT.addEventListener('click', () => this.selectTeamInLobby('T'));
    this.renderOperatorPicker(this.localPlayer.team);

    // Open HUD Editor directly from Main Menu
    document.getElementById('btn-menu-edit-hud').addEventListener('click', () => {
      this.sound.init();
      document.getElementById('main-menu-screen').hidden = true;
      document.getElementById('touch-controls-layer').hidden = false;
      this.hudControls.setEditMode(true);
    });

    // Open HUD Editor from In-Game Scoreboard/Menu
    document.getElementById('btn-ingame-edit-hud').addEventListener('click', () => {
      document.getElementById('scoreboard-dialog').close();
      this.exitPointerLock();
      document.getElementById('touch-controls-layer').hidden = false;
      this.hudControls.setEditMode(true);
    });

    // Graphics Quality & Adaptive FPS Mode selectors (lobby + in-game menu, persisted per device)
    for (const id of ['lobby-gfx-quality', 'ingame-gfx-quality']) {
      const gfxSelect = document.getElementById(id);
      if (gfxSelect) {
        gfxSelect.value = this.graphicsMode;
        gfxSelect.addEventListener('change', () => {
          this.setGraphicsMode(gfxSelect.value);
        });
      }
    }

    // Monitor-Aware VSync / FPS Limiter selectors (lobby + in-game menu, persisted per device)
    for (const id of ['lobby-fps-cap', 'ingame-fps-cap']) {
      const fpsCapSelect = document.getElementById(id);
      if (fpsCapSelect) {
        fpsCapSelect.value = String(this.fpsCap);
        fpsCapSelect.addEventListener('change', () => {
          this.setFpsCap(fpsCapSelect.value);
        });
      }
    }

    // Start Solo Match with Bots
    document.getElementById('btn-start-solo').addEventListener('click', () => {
      this.sound.init();
      if (this.roomCode) {
        this.wsSend({ type: 'leave_room' });
      }
      this.isOnline = false;
      this.isHost = true;
      this.readLobbySettings();
      this.enterMatch();
    });

    // Create Wi-Fi Room as Admin
    document.getElementById('btn-create-wifi-room').addEventListener('click', () => {
      this.sound.init();
      this.readLobbySettings();
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        const err = document.getElementById('wifi-error-msg');
        err.textContent = 'Сервер комнат недоступен в автономном режиме. Запустите сервер или начните игру с ботами.';
        err.hidden = false;
        return;
      }
      this.wsSend({
        type: 'create_room',
        name: this.localPlayer.name,
        team: this.localPlayer.team,
        settings: this.settings
      });
    });

    document.getElementById('btn-refresh-wifi-rooms').addEventListener('click', () => {
      this.wsSend({ type: 'list_rooms' });
    });

    document.getElementById('btn-join-by-code').addEventListener('click', () => {
      const code = document.getElementById('join-code-input').value.trim().toUpperCase();
      if (!code) return;
      this.joinWifiRoom(code, this.localPlayer.team);
    });

    document.getElementById('btn-copy-room-link').addEventListener('click', () => {
      if (!this.roomCode) return;
      const shareUrl = `${window.location.origin}/?room=${this.roomCode}`;
      navigator.clipboard?.writeText(shareUrl).catch(() => {});
      const btn = document.getElementById('btn-copy-room-link');
      btn.textContent = 'Скопировано!';
      setTimeout(() => { btn.textContent = 'Скопировать ссылку'; }, 1600);
    });

    document.getElementById('btn-leave-wifi-room').addEventListener('click', () => {
      this.wsSend({ type: 'leave_room' });
    });

    document.getElementById('btn-room-join-ct').addEventListener('click', () => {
      this.selectTeamInLobby('CT');
      this.wsSend({ type: 'switch_team', team: 'CT' });
    });

    document.getElementById('btn-room-join-t').addEventListener('click', () => {
      this.selectTeamInLobby('T');
      this.wsSend({ type: 'switch_team', team: 'T' });
    });

    document.getElementById('btn-enter-wifi-match').addEventListener('click', () => {
      this.sound.init();
      this.enterMatch();
    });

    // Top Pause/Settings Menu button
    document.getElementById('pause-menu-btn').addEventListener('click', () => {
      this.openScoreboardDialog();
    });

    // Live Bot Manager Controls inside Scoreboard Dialog
    document.getElementById('ingame-bot-diff').addEventListener('change', (e) => {
      const val = Number(e.target.value);
      this.updateMatchSettings({ botDifficulty: val });
    });

    document.getElementById('btn-add-ct-bot').addEventListener('click', () => {
      this.updateMatchSettings({ ctBots: Math.min(8, this.settings.ctBots + 1) });
      this.populateScoreboard();
    });

    document.getElementById('btn-rem-ct-bot').addEventListener('click', () => {
      this.updateMatchSettings({ ctBots: Math.max(0, this.settings.ctBots - 1) });
      this.populateScoreboard();
    });

    document.getElementById('btn-add-t-bot').addEventListener('click', () => {
      this.updateMatchSettings({ tBots: Math.min(8, this.settings.tBots + 1) });
      this.populateScoreboard();
    });

    document.getElementById('btn-rem-t-bot').addEventListener('click', () => {
      this.updateMatchSettings({ tBots: Math.max(0, this.settings.tBots - 1) });
      this.populateScoreboard();
    });

    document.getElementById('btn-switch-to-ct').addEventListener('click', () => this.switchPlayerTeam('CT'));
    document.getElementById('btn-switch-to-t').addEventListener('click', () => this.switchPlayerTeam('T'));

    document.getElementById('btn-restart-round').addEventListener('click', () => {
      if (this.isHost) {
        this.startNewRound(false);
        document.getElementById('scoreboard-dialog').close();
      }
    });

    document.getElementById('btn-exit-to-lobby').addEventListener('click', () => {
      document.getElementById('scoreboard-dialog').close();
      this.exitToMainMenu();
    });

    document.getElementById('buy-nvg-toggle-btn')?.addEventListener('click', () => {
      this.toggleNightvision();
      this.renderBuyCatalog();
    });
  }

  setNightvision(active) {
    const canUse = Boolean(this.inMatch && this.localPlayer?.alive && this.localPlayer?.hasNVG);
    this.nvgActive = Boolean(active && canUse);
    const nvgEl = document.getElementById('nvg-overlay');
    if (nvgEl) nvgEl.hidden = !this.nvgActive;
    this.canvas?.classList.toggle('nvg-active', this.nvgActive);
  }

  toggleNightvision() {
    if (!this.localPlayer.alive || !this.localPlayer.hasNVG) {
      this.setNightvision(false);
      return;
    }
    this.setNightvision(!this.nvgActive);
    this.sound.playNightvisionToggle(this.nvgActive);
  }

  selectTeamInLobby(team) {
    this.localPlayer.team = team;
    this.localPlayer.skinId = resolveOperatorId(team, this.selectedSkins[team]);
    document.getElementById('pick-team-ct').classList.toggle('selected-ct', team === 'CT');
    document.getElementById('pick-team-t').classList.toggle('selected-t', team === 'T');
    this.renderOperatorPicker(team);

    // Auto-adjust default bot counts for balanced 5v5 when switching team in solo setup
    if (!this.isOnline) {
      document.getElementById('lobby-ct-bots').value = team === 'CT' ? '4' : '5';
      document.getElementById('lobby-t-bots').value = team === 'T' ? '4' : '5';
    }
  }

  renderOperatorPicker(team) {
    const grid = document.getElementById('operator-picker-grid');
    if (!grid) return;
    const labelEl = document.getElementById('operator-picker-label');
    const roleEl = document.getElementById('operator-selected-role');
    const descEl = document.getElementById('operator-selected-desc');

    const ids = TEAM_OPERATORS[team] || TEAM_OPERATORS.CT;
    const activeId = resolveOperatorId(team, this.selectedSkins[team]);
    this.selectedSkins[team] = activeId;
    if (this.localPlayer.team === team) {
      this.localPlayer.skinId = activeId;
    }

    if (labelEl) {
      labelEl.textContent = team === 'CT'
        ? `Модель бойца (Спецназ · ${ids.length})`
        : `Модель бойца (Террористы · ${ids.length})`;
    }
    grid.className = `operator-grid ${ids.length === 4 ? 'cols-4' : 'cols-3'}`;
    grid.innerHTML = '';

    for (const id of ids) {
      const op = OPERATORS[id];
      if (!op) continue;
      const isSelected = id === activeId;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `operator-card${isSelected ? (team === 'CT' ? ' selected-ct' : ' selected-t') : ''}`;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(isSelected));
      btn.dataset.skinId = id;
      btn.innerHTML = `
        <img class="operator-portrait" src="${op.portrait}" alt="${this.escapeHtml(op.name)}" loading="eager" />
        <span class="operator-name">${this.escapeHtml(op.name)}</span>
      `;
      btn.addEventListener('click', () => this.selectOperatorInLobby(id));
      grid.appendChild(btn);
    }

    const activeOp = OPERATORS[activeId];
    if (activeOp) {
      if (roleEl) roleEl.textContent = activeOp.role;
      if (descEl) descEl.textContent = activeOp.desc;
    }
  }

  selectOperatorInLobby(skinId) {
    const team = this.localPlayer.team || 'CT';
    const resolved = resolveOperatorId(team, skinId);
    this.selectedSkins[team] = resolved;
    this.localPlayer.skinId = resolved;
    try {
      localStorage.setItem(team === 'CT' ? 'cs12_dust2_skin_ct_v1' : 'cs12_dust2_skin_t_v1', resolved);
    } catch {}
    this.sound?.playUiTone?.();
    this.renderOperatorPicker(team);
  }

  readLobbySettings() {
    this.localPlayer.name = document.getElementById('player-name-input').value.trim() || 'Стрелок';
    this.localPlayer.skinId = resolveOperatorId(this.localPlayer.team, this.selectedSkins[this.localPlayer.team]);
    this.settings.botDifficulty = Number(document.getElementById('lobby-bot-diff').value);
    this.settings.ctBots = Number(document.getElementById('lobby-ct-bots').value);
    this.settings.tBots = Number(document.getElementById('lobby-t-bots').value);
    this.settings.startMoney = Number(document.getElementById('lobby-start-money').value) || 800;
  }

  updateMatchSettings(patch) {
    if (this.isOnline && !this.isHost) return;
    this.settings = { ...this.settings, ...patch };
    if (this.isOnline && this.isHost) {
      this.wsSend({ type: 'update_settings', settings: this.settings });
    }
    if (this.isHost && this.inMatch) {
      this.reconcileBotCounts();
    }
  }

  switchPlayerTeam(team) {
    if (this.localPlayer.team === team) return;
    this.localPlayer.team = team;
    this.localPlayer.skinId = resolveOperatorId(team, this.selectedSkins[team]);
    this.renderOperatorPicker(team);
    if (this.isOnline) {
      this.wsSend({ type: 'switch_team', team });
    }
    if (this.isHost) {
      this.spawnEntityAtTeamBase(this.localPlayer, 0);
      this.resetCharacterLoadoutIfDead(this.localPlayer, true);
    }
    this.equipViewmodel(this.localPlayer.activeWeapon);
    this.populateScoreboard();
  }

  bindKeyboardAndMouse() {
    window.addEventListener('keydown', (e) => {
      if (!this.inMatch || this.hudControls.editMode) return;
      const buyDialog = document.getElementById('buy-dialog');
      if (document.querySelector('dialog[open]')) {
        if (buyDialog?.open) {
          if (e.code === 'KeyB') {
            buyDialog.close();
            return;
          }
          if (e.code === 'KeyN' && this.localPlayer.hasNVG) {
            e.preventDefault();
            this.toggleNightvision();
            this.renderBuyCatalog();
            return;
          }
          const digitMatch = /^(?:Digit|Numpad)([0-6])$/.exec(e.code);
          if (digitMatch) {
            const cat = BUY_CATEGORIES.find((c) => c.hotkey === digitMatch[1]);
            if (cat) {
              e.preventDefault();
              this.activeBuyCategory = cat.id;
              this.sound.playUiTone(620, 0.04);
              this.renderBuyCatalog();
            }
          }
        }
        return;
      }

      this.keys.add(e.code);

      if (e.code === 'KeyB') {
        e.preventDefault();
        this.openBuyDialog();
      } else if (e.code === 'KeyN') {
        e.preventDefault();
        this.toggleNightvision();
      } else if (e.code === 'Tab' || e.code === 'KeyM') {
        e.preventDefault();
        this.openScoreboardDialog();
      } else if (e.code === 'KeyR') {
        this.startReload(performance.now());
      } else if (e.code === 'Digit1') {
        this.selectWeaponSlot('primary');
      } else if (e.code === 'Digit2') {
        this.selectWeaponSlot('secondary');
      } else if (e.code === 'Digit3') {
        this.selectWeaponSlot('melee');
      } else if (e.code === 'Digit4') {
        this.selectWeaponSlot('grenade');
      } else if (e.code === 'Digit5') {
        this.selectWeaponSlot('c4');
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    // Auto-detect touch input on hybrid laptops/tablets so desktop users get a clean clutter-free viewport by default!
    window.addEventListener('touchstart', () => {
      if (!this.hasTouchUsed) {
        this.hasTouchUsed = true;
        if (this.inMatch) {
          document.getElementById('touch-controls-layer').hidden = false;
        }
      }
    }, { passive: true });

    document.addEventListener('pointerlockchange', () => {
      this.pendingLookX = 0;
      this.pendingLookY = 0;
      if (document.pointerLockElement === this.canvas) {
        this.ignoreNextMouseMove = true;
      } else {
        this.mouseDown = false;
      }
    });

    // Coalesce high-polling-rate (500–4000 Hz) PC mouse deltas per frame & reject Chromium Pointer Lock jump spikes!
    document.addEventListener('mousemove', (e) => {
      if (!this.inMatch || document.pointerLockElement !== this.canvas) return;
      if (this.ignoreNextMouseMove) {
        this.ignoreNextMouseMove = false;
        return;
      }
      const mx = e.movementX || 0;
      const my = e.movementY || 0;
      if (Math.abs(mx) > 260 || Math.abs(my) > 260) return; // Reject Chromium pointer-lock hardware spike bug
      this.pendingLookX += mx;
      this.pendingLookY += my;
    });

    window.addEventListener('mousedown', (e) => {
      if (!this.inMatch || this.hudControls.editMode || document.querySelector('dialog[open]')) return;
      if (document.pointerLockElement === this.canvas) {
        if (e.button === 0) {
          this.mouseDown = true;
          this.flushPendingMouseLook();
          this.tryFireWeapon(performance.now());
        } else if (e.button === 2) {
          this.toggleScope();
        }
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDown = false;
    });

    window.addEventListener('contextmenu', (e) => {
      if (this.inMatch) e.preventDefault();
    });
  }

  flushPendingMouseLook() {
    if (this.pendingLookX === 0 && this.pendingLookY === 0) return;
    const sens = 0.0022 * this.hudControls.sensitivity;
    const dx = this.pendingLookX * sens;
    const dy = this.pendingLookY * sens;
    this.pendingLookX = 0;
    this.pendingLookY = 0;
    this.applyLookDelta(dx, dy);
  }

  requestPointerLockIfInMatch() {
    if (!this.inMatch || this.hudControls.editMode || document.querySelector('dialog[open]')) return;
    this.sound.init();
    if (!this.canvas.requestPointerLock) return;
    try {
      // Request Raw Mouse Input (disables OS mouse acceleration on Windows/Linux/Chrome!) with safe fallback
      const lockPromise = this.canvas.requestPointerLock({ unadjustedMovement: true });
      if (lockPromise && typeof lockPromise.catch === 'function') {
        lockPromise.catch(() => {
          try { this.canvas.requestPointerLock(); } catch {}
        });
      }
    } catch {
      try { this.canvas.requestPointerLock(); } catch {}
    }
  }

  exitPointerLock() {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }

  applyLookDelta(dYaw, dPitch) {
    if (!this.localPlayer.alive) return;
    const zoomMul = this.scopeLevel === 2 ? 0.25 : (this.scopeLevel === 1 ? 0.56 : 1.0);
    this.localPlayer.yaw -= dYaw * zoomMul;
    this.localPlayer.pitch = Math.max(-1.46, Math.min(1.46, this.localPlayer.pitch - dPitch * zoomMul));
  }

  snapLocalPlayerInterpolation() {
    const lp = this.localPlayer;
    if (!lp) return;
    lp.prevX = lp.x;
    lp.prevY = lp.y;
    lp.prevZ = lp.z;
    lp.prevEyeHeight = lp.eyeHeight;
    this.physicsAccum = 0;
  }

  // =========================================================================
  // MATCH LIFECYCLE, SPAWNING, ROUNDS & ECONOMY
  // =========================================================================
  enterMatch() {
    this.inMatch = true;
    document.getElementById('main-menu-screen').hidden = true;
    document.getElementById('hud-info-layer').hidden = false;
    // Hide on-screen touch buttons on PC desktop unless touch input was detected (reduces clutter & DOM paint cost!)
    document.getElementById('touch-controls-layer').hidden = !this.hasTouchUsed;
    document.getElementById('ingame-bot-diff').value = String(this.settings.botDifficulty);
    this.syncGfxSelectors();
    this.hudControls.applyAllStyles();

    if (this.isHost) {
      this.scores = { CT: 0, T: 0 };
      this.roundNumber = 0;
      this.localPlayer.money = this.settings.startMoney;
      this.localPlayer.kills = 0;
      this.localPlayer.deaths = 0;
      this.resetCharacterLoadoutIfDead(this.localPlayer, true);
      this.bots = [];
      this.clearAllBotMeshes();
      this.reconcileBotCounts();
      this.startNewRound(true);
    } else {
      // Client joining an active Wi-Fi Host match
      this.spawnEntityAtTeamBase(this.localPlayer, 1);
      this.equipViewmodel(this.localPlayer.activeWeapon);
    }
    this.snapLocalPlayerInterpolation();
  }

  exitToMainMenu() {
    this.inMatch = false;
    this.exitPointerLock();
    this.setScopeLevel(0);
    this.setNightvision(false);
    document.getElementById('hud-info-layer').hidden = true;
    document.getElementById('touch-controls-layer').hidden = true;
    document.getElementById('main-menu-screen').hidden = false;
  }

  clearAllBotMeshes() {
    for (const [id, mesh] of this.characterMeshes) {
      if (id.startsWith('bot_')) {
        this.scene.remove(mesh);
        this.characterMeshes.delete(id);
      }
    }
  }

  removeCharacterMesh(id) {
    const mesh = this.characterMeshes.get(id);
    if (mesh) {
      this.scene.remove(mesh);
      this.characterMeshes.delete(id);
    }
  }

  reconcileBotCounts() {
    if (!this.isHost) return;
    const ctBotsList = this.bots.filter((b) => b.team === 'CT');
    const tBotsList = this.bots.filter((b) => b.team === 'T');

    // Add or remove CT bots
    while (ctBotsList.length < this.settings.ctBots) {
      const b = createBotEntity(ctBotsList.length, 'CT');
      b.slotIndex = ctBotsList.length;
      b.money = Math.max(800, this.settings.startMoney);
      this.spawnEntityAtTeamBase(b, ctBotsList.length + 1);
      botPerformBuy(b, this.settings.botDifficulty);
      this.bots.push(b);
      ctBotsList.push(b);
    }
    while (ctBotsList.length > this.settings.ctBots) {
      const rem = ctBotsList.pop();
      this.bots = this.bots.filter((x) => x.id !== rem.id);
      this.removeCharacterMesh(rem.id);
    }

    // Add or remove T bots
    while (tBotsList.length < this.settings.tBots) {
      const b = createBotEntity(tBotsList.length, 'T');
      b.slotIndex = tBotsList.length;
      b.money = Math.max(800, this.settings.startMoney);
      this.spawnEntityAtTeamBase(b, tBotsList.length + 1);
      botPerformBuy(b, this.settings.botDifficulty);
      this.bots.push(b);
      tBotsList.push(b);
    }
    while (tBotsList.length > this.settings.tBots) {
      const rem = tBotsList.pop();
      if (rem.hasC4) this.assignC4ToRandomT();
      this.bots = this.bots.filter((x) => x.id !== rem.id);
      this.removeCharacterMesh(rem.id);
    }
  }

  getAllCharacters() {
    return [this.localPlayer, ...this.remotePlayers.values(), ...this.bots];
  }

  spawnEntityAtTeamBase(ch, idx = 0) {
    const spawns = this.world.spawns[ch.team] || this.world.spawns.CT;
    const sp = spawns[idx % spawns.length];
    const jitterX = ((idx >= spawns.length) ? ((idx % 3) - 1) * 1.4 : 0);
    ch.x = sp.x + jitterX;
    ch.y = sp.y;
    ch.z = sp.z;
    ch.prevX = ch.x;
    ch.prevY = ch.y;
    ch.prevZ = ch.z;
    ch.prevEyeHeight = ch.eyeHeight ?? 1.62;
    ch.vx = 0;
    ch.vy = 0;
    ch.vz = 0;
    ch.yaw = sp.yaw;
    ch.pitch = 0;
    ch.alive = true;
    ch.hp = 100;
    ch.isCrouching = false;
    ch.isScoped = false;
    if (ch === this.localPlayer) {
      this.physicsAccum = 0;
    }
  }

  resetCharacterLoadoutIfDead(ch, fullReset = false) {
    const defaultSec = ch.team === 'CT' ? 'usps' : 'glock';
    if (fullReset || !ch.alive) {
      ch.armor = 0;
      ch.hasHelmet = false;
      ch.hasDefuser = false;
      ch.hasNVG = false;
      if (ch.id === this.localPlayer?.id) {
        this.setNightvision(false);
      }
      ch.inventory = {
        primary: null,
        secondary: defaultSec,
        melee: 'knife',
        grenades: []
      };
    } else if (!ch.inventory.secondary) {
      ch.inventory.secondary = defaultSec;
    }

    // Refill magazines at start of round
    for (const slot of ['primary', 'secondary']) {
      const wid = ch.inventory[slot];
      if (wid && WEAPONS[wid]) {
        ch.ammo[wid] = WEAPONS[wid].magSize;
        ch.reserve[wid] = WEAPONS[wid].reserveAmmo;
      }
    }
    ch.activeWeapon = ch.inventory.primary || ch.inventory.secondary || 'knife';
  }

  assignC4ToRandomT() {
    const all = this.getAllCharacters();
    for (const c of all) c.hasC4 = false;
    const aliveT = all.filter((c) => c.team === 'T' && c.alive);
    if (aliveT.length > 0) {
      // Prefer giving C4 to a human Terrorist player if one is on T, else random T bot!
      const humanT = aliveT.filter((c) => !c.isBot);
      const carrier = humanT.length > 0
        ? humanT[Math.floor(Math.random() * humanT.length)]
        : aliveT[Math.floor(Math.random() * aliveT.length)];
      carrier.hasC4 = true;
    }
  }

  startNewRound(isFirstRound = false) {
    if (!this.isHost) return;
    const now = performance.now();
    this.roundNumber += 1;
    this.roundPhase = 'freeze';
    this.phaseEndsAt = now + 2800; // Quick 2.8s tactical buy freeze
    this.tAttackTarget = Math.random() < 0.5 ? 'A' : 'B';

    // Reset C4 & Smokes
    this.bomb = {
      planted: false,
      exploded: false,
      defused: false,
      site: null,
      x: 0, y: 0, z: 0,
      explodeAt: 0,
      nextBeepAt: 0,
      plantingBy: null,
      plantProgress: 0,
      defusingBy: null,
      defuseProgress: 0
    };
    this.droppedC4 = null;
    this.worldC4Mesh.visible = false;
    this.clearSmokes();
    resetDust2Doors(this.world);
    resetDust2Glass(this.world);
    this.fxPool?.clearRoundDecals();

    this.reconcileBotCounts();

    let ctIdx = 0;
    let tIdx = 0;
    for (const ch of this.getAllCharacters()) {
      const wasDead = !ch.alive;
      if (isFirstRound) {
        ch.money = this.settings.startMoney;
      }
      this.resetCharacterLoadoutIfDead(ch, isFirstRound || wasDead);
      if (ch.team === 'CT') {
        this.spawnEntityAtTeamBase(ch, ctIdx++);
      } else {
        this.spawnEntityAtTeamBase(ch, tIdx++);
      }
      if (ch.isBot) {
        ch.ai.path = [];
        ch.ai.repathAt = 0;
        botPerformBuy(ch, this.settings.botDifficulty);
      }
    }

    this.assignC4ToRandomT();
    this.setScopeLevel(0);
    this.equipViewmodel(this.localPlayer.activeWeapon);

    this.showBanner(`Раунд ${this.roundNumber}`, 'Фаза закупки — приготовьтесь к бою!', 2400);
    this.broadcastHostEvent({
      kind: 'round_start',
      roundNumber: this.roundNumber,
      scores: this.scores
    });
  }

  endRound(winnerTeam, reasonText, winBonus = 3250) {
    if (!this.isHost || this.roundPhase === 'over') return;
    const now = performance.now();
    this.roundPhase = 'over';
    this.phaseEndsAt = now + 3800;
    this.scores[winnerTeam] += 1;

    for (const ch of this.getAllCharacters()) {
      const add = ch.team === winnerTeam ? winBonus : 1900;
      ch.money = Math.min(16000, (ch.money || 0) + add);
    }

    const title = winnerTeam === 'CT' ? 'Спецназ (CT) победил!' : 'Террористы (T) победили!';
    this.showBanner(title, reasonText, 3500);
    this.broadcastHostEvent({
      kind: 'round_end',
      winnerTeam,
      title,
      reasonText,
      scores: this.scores
    });
  }

  showBanner(title, sub, durationMs = 3000) {
    const box = document.getElementById('round-banner');
    document.getElementById('round-banner-title').textContent = title;
    document.getElementById('round-banner-sub').textContent = sub;
    box.hidden = false;
    clearTimeout(this._bannerTimer);
    this._bannerTimer = setTimeout(() => {
      box.hidden = true;
    }, durationMs);
  }

  // =========================================================================
  // VIEWMODEL, WEAPON SLOTS, BUY MENU, SHOOTING & GRENADES
  // =========================================================================
  equipViewmodel(weaponId) {
    if (!weaponId) weaponId = 'knife';
    this.localPlayer.activeWeapon = weaponId;
    this.reloadEndsAt = 0;
    this.fpFlashDuration = 0;
    this.fpFlashAge = 0;
    if (this.muzzleLight) this.muzzleLight.intensity = 0;
    if (!WEAPONS[weaponId]?.hasScope) {
      this.setScopeLevel(0);
    }

    if (this.currentViewWeaponId !== `${weaponId}_${this.localPlayer.team}`) {
      this.currentViewWeaponId = `${weaponId}_${this.localPlayer.team}`;
      while (this.viewmodelRig.children.length > 0) {
        this.viewmodelRig.remove(this.viewmodelRig.children[0]);
      }
      this.viewWeaponMesh = buildWeaponMesh(weaponId, this.localPlayer.team, true);
      this.viewWeaponMesh.position.set(0.24, -0.22, -0.35);
      this.viewmodelRig.add(this.viewWeaponMesh);
    }
    this.updateSlotButtonsUI();
  }

  selectWeaponSlot(slot) {
    if (!this.localPlayer.alive) return;
    const inv = this.localPlayer.inventory;
    if (slot === 'primary' && inv.primary) {
      this.equipViewmodel(inv.primary);
    } else if (slot === 'secondary' && inv.secondary) {
      this.equipViewmodel(inv.secondary);
    } else if (slot === 'melee') {
      this.equipViewmodel('knife');
    } else if (slot === 'grenade' && inv.grenades.length > 0) {
      // Cycle grenades if already holding one
      const curIdx = inv.grenades.indexOf(this.localPlayer.activeWeapon);
      const nextG = inv.grenades[(curIdx + 1) % inv.grenades.length];
      this.equipViewmodel(nextG);
    } else if (slot === 'c4' && this.localPlayer.hasC4) {
      this.equipViewmodel('c4');
    }
  }

  updateSlotButtonsUI() {
    const inv = this.localPlayer.inventory;
    const cur = this.localPlayer.activeWeapon;
    const pBtn = document.getElementById('slot-btn-primary');
    const sBtn = document.getElementById('slot-btn-secondary');
    const mBtn = document.getElementById('slot-btn-melee');
    const gBtn = document.getElementById('slot-btn-grenade');
    const cBtn = document.getElementById('slot-btn-c4');

    const pWep = inv.primary ? WEAPONS[inv.primary] : null;
    const sWep = inv.secondary ? WEAPONS[inv.secondary] : null;
    pBtn.textContent = pWep ? `1 · ${pWep.shortName || pWep.proto || pWep.name}` : '1 · —';
    sBtn.textContent = sWep ? `2 · ${sWep.shortName || sWep.proto || sWep.name}` : '2 · —';
    gBtn.textContent = inv.grenades.length ? `4 · Гран(${inv.grenades.length})` : '4 · Гран';
    cBtn.hidden = !this.localPlayer.hasC4;

    pBtn.classList.toggle('active-slot', cur === inv.primary);
    sBtn.classList.toggle('active-slot', cur === inv.secondary);
    mBtn.classList.toggle('active-slot', cur === 'knife');
    gBtn.classList.toggle('active-slot', ['he', 'flash', 'smoke'].includes(cur));
    cBtn.classList.toggle('active-slot', cur === 'c4');
  }

  toggleScope() {
    const wep = WEAPONS[this.localPlayer.activeWeapon];
    if (!wep || !wep.hasScope || !this.localPlayer.alive) return;
    const maxLevels = wep.singleZoom ? 2 : 3;
    this.setScopeLevel((this.scopeLevel + 1) % maxLevels);
    this.sound.playScopeClick();
  }

  setScopeLevel(level) {
    this.scopeLevel = level;
    this.localPlayer.isScoped = level > 0;
    const wep = WEAPONS[this.localPlayer.activeWeapon];
    const isTacticalSingleZoom = Boolean(wep?.singleZoom && level > 0);

    if (level === 0) {
      this.camera.fov = 75;
    } else if (isTacticalSingleZoom) {
      // Classic CS 1.6 Krieg 552 / Bullpup AUG 1.5x Combat Zoom (retains crosshair & viewmodel)
      this.camera.fov = 48;
    } else {
      this.camera.fov = level === 2 ? 18 : 36;
    }
    this.camera.updateProjectionMatrix();

    const showSniperMask = level > 0 && !isTacticalSingleZoom;
    document.getElementById('scope-overlay').hidden = !showSniperMask;
    document.getElementById('crosshair').hidden = showSniperMask;
    if (this.viewWeaponMesh) {
      this.viewWeaponMesh.visible = !showSniperMask && this.localPlayer.alive;
    }
  }

  startReload(nowMs) {
    const wid = this.localPlayer.activeWeapon;
    const wep = WEAPONS[wid];
    if (!wep || wep.magSize <= 0 || this.reloadEndsAt > nowMs || !this.localPlayer.alive) return;
    const curAmmo = this.localPlayer.ammo[wid] ?? 0;
    const resAmmo = this.localPlayer.reserve[wid] ?? 0;
    if (curAmmo >= wep.magSize || resAmmo <= 0) return;

    this.setScopeLevel(0);
    this.reloadEndsAt = nowMs + wep.reloadTime * 1000;
    this.sound.playReload(wep.reloadTime);
  }

  syncLocalCameraAndViewmodel(nowMs, renderAlpha = 1.0) {
    const lp = this.localPlayer;
    if (!lp || !lp.alive) return;
    const a = Math.max(0, Math.min(1, renderAlpha));
    const px = lp.prevX !== undefined ? lp.prevX + (lp.x - lp.prevX) * a : lp.x;
    const py = lp.prevY !== undefined ? lp.prevY + (lp.y - lp.prevY) * a : lp.y;
    const pz = lp.prevZ !== undefined ? lp.prevZ + (lp.z - lp.prevZ) * a : lp.z;
    const eye = lp.prevEyeHeight !== undefined ? lp.prevEyeHeight + (lp.eyeHeight - lp.prevEyeHeight) * a : lp.eyeHeight;
    this.camera.position.set(px, py + eye, pz);
    this.camera.rotation.set(lp.pitch, lp.yaw, 0, 'YXZ');

    if (this.viewWeaponMesh) {
      const activeWep = WEAPONS[lp.activeWeapon];
      const showSniperMask = this.scopeLevel > 0 && !activeWep?.singleZoom;
      this.viewWeaponMesh.visible = !showSniperMask;
      const horizSpeed = Math.hypot(lp.vx || 0, lp.vz || 0);
      const bob = lp.onGround ? Math.sin(nowMs * 0.011) * Math.min(0.012, horizSpeed * 0.0022) : 0.008;
      const reloadDip = this.reloadEndsAt > nowMs ? -0.11 : 0;
      this.viewWeaponMesh.position.set(
        0.24 + bob * 0.6,
        -0.22 + Math.abs(bob) + reloadDip,
        -0.35 + this.recoilKickZ
      );
      this.viewWeaponMesh.rotation.x = this.recoilKickPitch + (this.reloadEndsAt > nowMs ? -0.35 : 0);
    }
    this.camera.updateMatrixWorld(true);
  }

  triggerMuzzleBlastGroup(flashGroup, isFirstPerson = true) {
    if (!flashGroup) return;
    const ud = flashGroup.userData || {};
    const roll = Math.random() * Math.PI * 2;
    if (ud.coronaMesh) {
      ud.coronaMesh.rotation.z = roll;
      ud.coronaMesh.scale.setScalar(0.85 + Math.random() * 0.35);
    }
    if (ud.jetGroup) {
      ud.jetGroup.rotation.z = roll * 0.7;
      ud.jetGroup.scale.set(0.88, 0.88, 0.75);
    }
    if (ud.coronaMat) ud.coronaMat.opacity = ud.maxCoronaOpacity ?? 0.95;
    if (ud.jetMat) ud.jetMat.opacity = ud.maxJetOpacity ?? 0.90;
    flashGroup.visible = true;

    if (isFirstPerson) {
      const dur = ud.isSilenced ? 0.038 : 0.058;
      this.fpFlashAge = 0;
      this.fpFlashDuration = dur;
      this.fpFlashPeakLight = ud.isSilenced ? 0.28 : (2.35 * (ud.baseScale || 1));
      if (this.muzzleLight) {
        this.muzzleLight.position.set(flashGroup.position.x + 0.24, -0.15, flashGroup.position.z - 0.32);
        this.muzzleLight.intensity = this.fpFlashPeakLight;
      }
    } else {
      const existing = this.activeTpFlashes.find((x) => x.flash === flashGroup);
      const dur = ud.isSilenced ? 0.042 : 0.062;
      if (existing) {
        existing.age = 0;
        existing.dur = dur;
      } else {
        this.activeTpFlashes.push({ flash: flashGroup, age: 0, dur });
      }
    }
  }

  getShooterMuzzleData(shooter, wep, isLocalShooter, nowMs) {
    const cosP = Math.cos(shooter.pitch || 0);
    const fwd = {
      x: -Math.sin(shooter.yaw || 0) * cosP,
      y: Math.sin(shooter.pitch || 0),
      z: -Math.cos(shooter.yaw || 0) * cosP
    };
    const right = {
      x: Math.cos(shooter.yaw || 0),
      y: 0,
      z: -Math.sin(shooter.yaw || 0)
    };

    if (isLocalShooter) {
      this.syncLocalCameraAndViewmodel(nowMs);
      const sniperScoped = this.scopeLevel > 0 && !wep.singleZoom;
      const mf = this.viewWeaponMesh?.userData?.muzzleFlash;
      if (!sniperScoped && mf) {
        const mPos = new THREE.Vector3();
        mf.getWorldPosition(mPos);
        const ePos = new THREE.Vector3();
        if (this.viewWeaponMesh.userData.ejectPort) {
          this.viewWeaponMesh.userData.ejectPort.getWorldPosition(ePos);
        } else {
          ePos.copy(mPos);
        }
        return {
          muzzlePos: { x: mPos.x, y: mPos.y, z: mPos.z },
          ejectPos: { x: ePos.x, y: ePos.y, z: ePos.z },
          fwd,
          right
        };
      }
      // Scoped sniper bore origin slightly ahead along rifle barrel axis
      const eyeY = shooter.y + (shooter.eyeHeight || 1.62);
      return {
        muzzlePos: {
          x: shooter.x + fwd.x * 0.72 + right.x * 0.04,
          y: eyeY + fwd.y * 0.72 - 0.05,
          z: shooter.z + fwd.z * 0.72 + right.z * 0.04
        },
        ejectPos: null,
        fwd,
        right
      };
    }

    // Third-person bot or remote Wi-Fi player: read exact 3D weapon barrel muzzle node
    const sMesh = this.characterMeshes.get(shooter.id);
    const tpFlash = sMesh?.userData?.thirdPersonFlash;
    if (sMesh && tpFlash) {
      sMesh.updateMatrixWorld(true);
      const mPos = new THREE.Vector3();
      tpFlash.getWorldPosition(mPos);
      return {
        muzzlePos: { x: mPos.x, y: mPos.y, z: mPos.z },
        ejectPos: {
          x: mPos.x - fwd.x * 0.32 + right.x * 0.04,
          y: mPos.y - fwd.y * 0.32 + 0.02,
          z: mPos.z - fwd.z * 0.32 + right.z * 0.04
        },
        fwd,
        right
      };
    }

    return {
      muzzlePos: {
        x: shooter.x + fwd.x * 0.56 + right.x * 0.16,
        y: shooter.y + (shooter.isCrouching ? 0.96 : 1.38) + fwd.y * 0.35,
        z: shooter.z + fwd.z * 0.56 + right.z * 0.16
      },
      ejectPos: null,
      fwd,
      right
    };
  }

  tryFireWeapon(nowMs) {
    if (!this.localPlayer.alive || this.roundPhase === 'freeze') return;
    if (this.reloadEndsAt > nowMs || nowMs < this.nextFireAt) return;

    const wid = this.localPlayer.activeWeapon;

    // Holding C4 -> triggers plant if inside site
    if (wid === 'c4') return;

    // Holding Grenade -> Throw grenade!
    if (['he', 'flash', 'smoke'].includes(wid)) {
      this.throwGrenade(this.localPlayer, wid);
      this.nextFireAt = nowMs + 450;
      return;
    }

    const wep = WEAPONS[wid] || WEAPONS.knife;
    if (wep.magSize > 0) {
      const curAmmo = this.localPlayer.ammo[wid] ?? 0;
      if (curAmmo <= 0) {
        this.sound.playDryFireClick();
        this.startReload(nowMs);
        return;
      }
      this.localPlayer.ammo[wid] = curAmmo - 1;
    }

    const effRpm = (this.scopeLevel > 0 && wep.scopedRpm) ? wep.scopedRpm : wep.rpm;
    this.nextFireAt = nowMs + (60000 / effRpm);
    if (nowMs - this.lastShotAt > 360) {
      this.sprayIndex = 0;
    } else {
      this.sprayIndex += 1;
    }
    this.lastShotAt = nowMs;

    // Position active barrel muzzle BEFORE reading world muzzle coordinates (alternates left/right on Dual Elites!)
    if (this.viewWeaponMesh?.userData?.muzzleFlash && wep.magSize > 0) {
      const mf = this.viewWeaponMesh.userData.muzzleFlash;
      if (wep.dualWield) {
        this.dualShotToggle = !this.dualShotToggle;
        const barrelX = this.dualShotToggle
          ? (this.viewWeaponMesh.userData.muzzleLeftX ?? -0.26)
          : (this.viewWeaponMesh.userData.muzzleRightX ?? 0.07);
        mf.position.x = barrelX;
        if (this.viewWeaponMesh.userData.ejectPort) {
          this.viewWeaponMesh.userData.ejectPort.position.x = barrelX + (this.dualShotToggle ? -0.022 : 0.022);
        }
      }
      this.triggerMuzzleBlastGroup(mf, true);
    }

    // Perform shot raycast, muzzle exhaust & tracer from exact barrel crown
    this.executeCharacterShot(this.localPlayer, wid, true, nowMs);

    // Viewmodel recoil kick applied smoothly after muzzle origin capture
    this.recoilKickPitch = Math.min(0.14, this.recoilKickPitch + wep.recoilPitch * 1.4);
    this.recoilKickZ = Math.min(0.09, this.recoilKickZ + 0.045);

    // Only bolt-action sniper rifles (AWP & Schmidt Scout) unscope after each shot!
    if (wep.boltAction && this.scopeLevel > 0) {
      this.setScopeLevel(0);
    }
  }

  executeCharacterShot(shooter, weaponId, isLocalShooter = false, nowMs = performance.now()) {
    const wep = WEAPONS[weaponId] || WEAPONS.knife;
    const eyeOrigin = {
      x: shooter.x,
      y: shooter.y + (shooter.eyeHeight || 1.62),
      z: shooter.z
    };

    // Compute exact 3D barrel muzzle & ejection port world positions BEFORE recoil camera kick
    const isFirearm = wep.magSize > 0;
    const muzzleData = isFirearm
      ? this.getShooterMuzzleData(shooter, wep, isLocalShooter, nowMs)
      : null;

    // Compute spread from velocity, jump, crouch, scope, or bot override
    const speed = Math.hypot(shooter.vx || 0, shooter.vz || 0);
    let spread = (shooter.isScoped && wep.scopedSpread !== undefined)
      ? wep.scopedSpread
      : wep.baseSpread;
    spread += (speed / Math.max(1, wep.maxSpeed)) * wep.moveSpread;
    if (!shooter.onGround) spread += wep.jumpSpread;
    if (shooter.isCrouching) spread *= 0.65;
    if (shooter.isBot && shooter.botAimSpreadOverride !== undefined) {
      spread = wep.pellets > 1 ? Math.max(wep.baseSpread * 0.85, shooter.botAimSpreadOverride) : shooter.botAimSpreadOverride;
    }

    const spray = isLocalShooter
      ? computeSprayOffset(wep, this.sprayIndex, shooter.isCrouching)
      : { pitchOffset: 0, yawOffset: 0 };

    const listenerPos = { x: this.localPlayer.x, y: this.localPlayer.y + 1.6, z: this.localPlayer.z };
    this.sound.playWeaponFire(weaponId, isLocalShooter ? null : listenerPos, eyeOrigin);

    if (!isLocalShooter && isFirearm) {
      const sMesh = this.characterMeshes.get(shooter.id);
      if (sMesh?.userData?.rigged) {
        sMesh.userData.rigged.recoilTimer = 0.11;
      }
      if (sMesh?.userData?.thirdPersonFlash) {
        this.triggerMuzzleBlastGroup(sMesh.userData.thirdPersonFlash, false);
      }
    }

    // Spawn realistic propellant gas smoke exhaust, incandescent embers & spinning brass shell casing at barrel/port!
    if (isFirearm && muzzleData) {
      this.spawnMuzzleExhaustAndShell(shooter, wep, muzzleData, isLocalShooter);
    }

    const pelletCount = Math.max(1, wep.pellets || 1);
    let triggeredLocalHitmarker = false;
    let localHeadshotHit = false;
    const baseYaw = shooter.yaw;
    const basePitch = shooter.pitch;

    // Subtle camera punch on local player (once per trigger pull, after capturing clean aim & muzzle)
    if (isLocalShooter && wep.recoilPitch > 0) {
      this.localPlayer.pitch = Math.min(1.46, this.localPlayer.pitch + wep.recoilPitch * 0.45);
      this.localPlayer.yaw += spray.yawOffset * 0.15;
    }

    for (let p = 0; p < pelletCount; p++) {
      const finalYaw = baseYaw + spray.yawOffset + (Math.random() - 0.5) * spread * 2;
      const finalPitch = Math.max(-1.5, Math.min(1.5, basePitch + spray.pitchOffset + (Math.random() - 0.5) * spread * 2));

      const cosP = Math.cos(finalPitch);
      const dir = {
        x: -Math.sin(finalYaw) * cosP,
        y: Math.sin(finalPitch),
        z: -Math.cos(finalYaw) * cosP
      };

      const worldHit = raycastWorld(eyeOrigin, dir, wep.range, this.world, false);
      const maxCharDist = worldHit ? worldHit.distance : wep.range;
      const charHit = raycastCharacters(
        eyeOrigin,
        dir,
        maxCharDist,
        shooter.id,
        shooter.team,
        this.settings.friendlyFire,
        this.getAllCharacters()
      );

      const hitDist = charHit ? charHit.distance : (worldHit ? worldHit.distance : wep.range);
      const endPoint = charHit
        ? charHit.point
        : (worldHit ? worldHit.point : {
            x: eyeOrigin.x + dir.x * wep.range,
            y: eyeOrigin.y + dir.y * wep.range,
            z: eyeOrigin.z + dir.z * wep.range
          });

      const tracerStart = muzzleData ? muzzleData.muzzlePos : eyeOrigin;
      if (isFirearm && hitDist >= 1.15) {
        this.spawnBulletTracer(tracerStart, endPoint);
      }

      if (charHit) {
        const hitShieldFront = charHit.target.activeWeapon === 'shield' && charHit.zone !== 'legs';
        this.spawnImpactSpark(charHit.point, hitShieldFront ? 0x66e5ff : 0xd92b2b, pelletCount > 1 ? 3 : 5);
        if (isLocalShooter) {
          triggeredLocalHitmarker = true;
          if (charHit.zone === 'head') localHeadshotHit = true;
        }

        if (this.isHost) {
          this.applyAuthoritativeHit(shooter, charHit.target, weaponId, charHit.zone, charHit.distance);
        } else if (isLocalShooter) {
          this.wsSend({
            type: 'player_action',
            action: {
              kind: 'client_shot',
              weaponId,
              origin: eyeOrigin,
              tracerStart,
              endPoint,
              hitTargetId: charHit.target.id,
              hitZone: charHit.zone,
              distance: charHit.distance
            }
          });
          continue;
        }
      } else if (worldHit && isFirearm) {
        const isGlassHit = Boolean(worldHit.glassId) || worldHit.tag === 'glass_wall' || worldHit.tag === 'glass_rail' || worldHit.tag === 'car_glass' || worldHit.tag === 'glass_obstacle' || worldHit.tag === 'ceiling';
        if (isGlassHit && worldHit.glassId) {
          const glassDmg = computeBulletGlassDamage(wep, worldHit.distance);
          const crackRes = applyGlassBulletDamage(this.world, worldHit.glassId, worldHit.point, worldHit.normal, glassDmg);
          this.spawnGlassShards(worldHit.point, worldHit.normal, crackRes ? crackRes.shardCount : 6);
          const distToLocal = Math.hypot(
            worldHit.point.x - this.localPlayer.x,
            worldHit.point.y - (this.localPlayer.y + 1.4),
            worldHit.point.z - this.localPlayer.z
          );
          this.sound.playGlassBreak(Boolean(crackRes?.shattered || crackRes?.fullyDestroyed), distToLocal);
        } else if (!isGlassHit) {
          this.spawnImpactSpark(worldHit.point, 0xffd24d, pelletCount > 1 ? 3 : 6);
          this.spawnBulletDecal(worldHit.point, worldHit.normal, worldHit.tag);
        }
      }

      if (this.isOnline && p === 0) {
        const evt = { kind: 'fx_shot', shooterId: shooter.id, weaponId, origin: eyeOrigin, tracerStart, endPoint };
        if (this.isHost) this.broadcastHostEvent(evt);
        else if (isLocalShooter) this.wsSend({ type: 'player_action', action: evt });
      }
    }

    if (triggeredLocalHitmarker) {
      this.triggerHitmarker(localHeadshotHit);
    }
  }

  applyAuthoritativeHit(attacker, victim, weaponId, zone, distance) {
    if (!this.isHost || !victim || !victim.alive) return;
    const wep = WEAPONS[weaponId] || WEAPONS.ak47;
    const dmg = computeDamage(wep, zone, victim.armor || 0, Boolean(victim.hasHelmet), distance);

    // CS 1.6 SWAT Tactical Shield Frontal Ballistic Deflection!
    const holdsShield = victim.activeWeapon === 'shield';
    const carriesShield = victim.inventory?.primary === 'shield';
    if ((holdsShield || carriesShield) && attacker && attacker.id !== victim.id) {
      const dx = attacker.x - victim.x;
      const dz = attacker.z - victim.z;
      const dLen = Math.hypot(dx, dz) || 1;
      const vFwdX = -Math.sin(victim.yaw || 0);
      const vFwdZ = -Math.cos(victim.yaw || 0);
      const frontDot = (dx / dLen) * vFwdX + (dz / dLen) * vFwdZ;

      if (holdsShield && frontDot > 0.24 && zone !== 'legs') {
        dmg.healthDamage = Math.max(1, Math.round(dmg.healthDamage * 0.12));
        dmg.armorDamage = 0;
        const listenerPos = { x: this.localPlayer.x, y: this.localPlayer.y + 1.6, z: this.localPlayer.z };
        this.sound.playShieldRicochet(
          victim.id === this.localPlayer.id ? null : listenerPos,
          { x: victim.x, y: victim.y + 1.2, z: victim.z }
        );
      } else if (!holdsShield && carriesShield && frontDot < -0.25 && zone === 'chest') {
        dmg.healthDamage = Math.max(1, Math.round(dmg.healthDamage * 0.55));
      }
    }

    victim.hp = Math.max(0, victim.hp - dmg.healthDamage);
    victim.armor = Math.max(0, (victim.armor || 0) - dmg.armorDamage);

    if (victim.id === this.localPlayer.id) {
      this.flashDamageVignette();
    } else if (this.isOnline) {
      this.broadcastHostEvent({ kind: 'player_damaged', targetId: victim.id, hp: victim.hp, armor: victim.armor });
    }

    if (victim.hp <= 0) {
      this.handleCharacterDeath(attacker, victim, weaponId, zone === 'head');
    }
  }

  handleCharacterDeath(attacker, victim, weaponId, isHeadshot) {
    victim.alive = false;
    victim.hp = 0;
    victim.deaths = (victim.deaths || 0) + 1;

    if (victim.id === this.localPlayer.id) {
      this.setScopeLevel(0);
      this.setNightvision(false);
    }

    // Drop C4 if carrier died!
    if (victim.hasC4 && !this.bomb.planted) {
      victim.hasC4 = false;
      this.droppedC4 = { x: victim.x, y: victim.y + 0.08, z: victim.z };
      this.worldC4Mesh.position.set(this.droppedC4.x, this.droppedC4.y, this.droppedC4.z);
      this.worldC4Mesh.visible = true;
    }

    if (attacker && attacker.id !== victim.id) {
      if (attacker.team !== victim.team) {
        attacker.kills = (attacker.kills || 0) + 1;
        const reward = WEAPONS[weaponId]?.killReward || 300;
        attacker.money = Math.min(16000, (attacker.money || 0) + reward);
      }
    }

    const killEvt = {
      kind: 'kill',
      killerName: attacker ? attacker.name : 'Мир',
      killerTeam: attacker ? attacker.team : 'T',
      victimId: victim.id,
      victimName: victim.name,
      victimTeam: victim.team,
      weaponName: WEAPONS[weaponId]?.name || weaponId,
      isHeadshot
    };
    this.pushKillfeedItem(killEvt);
    if (this.isOnline && this.isHost) {
      this.broadcastHostEvent(killEvt);
    }

    this.checkTeamEliminationWin();
  }

  checkTeamEliminationWin() {
    if (!this.isHost || this.roundPhase !== 'live') return;
    const all = this.getAllCharacters();
    const ctTotal = all.filter((c) => c.team === 'CT');
    const tTotal = all.filter((c) => c.team === 'T');
    if (ctTotal.length === 0 || tTotal.length === 0) return; // Solo practice with 0 enemies

    const ctAlive = ctTotal.filter((c) => c.alive).length;
    const tAlive = tTotal.filter((c) => c.alive).length;

    if (ctAlive === 0) {
      this.endRound('T', 'Весь отряд Спецназа уничтожен', 3250);
    } else if (tAlive === 0 && !this.bomb.planted) {
      this.endRound('CT', 'Все Террористы нейтрализованы', 3250);
    }
  }

  // =========================================================================
  // GRENADES: VOLUMETRIC CS2 SMOKE, FLASHBANG & HE EXPLOSIVE
  // =========================================================================
  throwGrenade(thrower, grenadeType) {
    const idx = thrower.inventory.grenades.indexOf(grenadeType);
    if (idx !== -1) {
      thrower.inventory.grenades.splice(idx, 1);
    }
    if (thrower.id === this.localPlayer.id) {
      const fallback = thrower.inventory.primary || thrower.inventory.secondary || 'knife';
      this.equipViewmodel(fallback);
    }

    const cosP = Math.cos(thrower.pitch);
    const dir = {
      x: -Math.sin(thrower.yaw) * cosP,
      y: Math.sin(thrower.pitch) + 0.16,
      z: -Math.cos(thrower.yaw) * cosP
    };
    const origin = { x: thrower.x, y: thrower.y + 1.5, z: thrower.z };
    const vel = {
      x: dir.x * 17 + (thrower.vx || 0) * 0.4,
      y: dir.y * 15,
      z: dir.z * 17 + (thrower.vz || 0) * 0.4
    };

    this.spawnGrenadeEntity(grenadeType, origin, vel, thrower.id, thrower.team);
    if (this.isOnline) {
      const evt = { kind: 'grenade_thrown', grenadeType, origin, vel, ownerId: thrower.id, team: thrower.team };
      if (this.isHost) this.broadcastHostEvent(evt);
      else this.wsSend({ type: 'player_action', action: evt });
    }
  }

  spawnGrenadeEntity(type, origin, vel, ownerId, team) {
    const mesh = buildWeaponMesh(type, team, false);
    mesh.scale.setScalar(1.35);
    mesh.position.set(origin.x, origin.y, origin.z);
    this.scene.add(mesh);

    this.activeProjectiles.push({
      type,
      x: origin.x,
      y: origin.y,
      z: origin.z,
      vx: vel.x,
      vy: vel.y,
      vz: vel.z,
      ownerId,
      team,
      mesh,
      detonateAt: performance.now() + 1550
    });
  }

  updateProjectilesAndSmokes(nowMs, dt) {
    for (let i = this.activeProjectiles.length - 1; i >= 0; i--) {
      const g = this.activeProjectiles[i];
      g.vy -= 18.5 * dt;

      const nextX = g.x + g.vx * dt;
      const nextY = g.y + g.vy * dt;
      const nextZ = g.z + g.vz * dt;

      // Bounce off walls
      const stepDist = Math.hypot(nextX - g.x, nextY - g.y, nextZ - g.z);
      if (stepDist > 0.001) {
        const hit = raycastWorld(
          { x: g.x, y: g.y, z: g.z },
          { x: (nextX - g.x) / stepDist, y: (nextY - g.y) / stepDist, z: (nextZ - g.z) / stepDist },
          stepDist + 0.08,
          this.world
        );
        if (hit) {
          if (Math.abs(hit.normal.x) > 0.5) g.vx *= -0.48;
          if (Math.abs(hit.normal.z) > 0.5) g.vz *= -0.48;
          if (Math.abs(hit.normal.y) > 0.5) {
            g.vy *= -0.35;
            g.vx *= 0.72;
            g.vz *= 0.72;
          }
        } else {
          g.x = nextX;
          g.y = nextY;
          g.z = nextZ;
        }
      }

      const floorY = sampleSupportingFloor(g.x, g.y, g.z, 0.1, 0.2, this.world);
      if (g.y <= floorY + 0.08) {
        g.y = floorY + 0.08;
        g.vy = Math.abs(g.vy) > 2 ? -g.vy * 0.35 : 0;
        g.vx *= 0.82;
        g.vz *= 0.82;
      }

      g.mesh.position.set(g.x, g.y, g.z);
      g.mesh.rotation.x += dt * 7;

      if (nowMs >= g.detonateAt) {
        this.detonateGrenade(g, nowMs);
        this.scene.remove(g.mesh);
        this.activeProjectiles.splice(i, 1);
      }
    }

    // Update CS2 Volumetric Multi-Puff Smoke Clouds
    for (let i = this.activeSmokes.length - 1; i >= 0; i--) {
      const sm = this.activeSmokes[i];
      const age = (nowMs - sm.bornAt) / 1000;
      if (nowMs >= sm.expiresAt) {
        this.scene.remove(sm.group);
        this.activeSmokes.splice(i, 1);
        continue;
      }
      const grow = Math.min(1, age / 0.65);
      const fadeOut = Math.min(1, (sm.expiresAt - nowMs) / 1800);
      sm.group.scale.setScalar(0.35 + grow * 0.65);
      for (const puff of sm.puffs) {
        puff.mesh.material.opacity = 0.86 * fadeOut;
        puff.mesh.rotation.y += dt * puff.spin;
      }
    }
  }

  detonateGrenade(g, nowMs) {
    const listener = { x: this.localPlayer.x, y: this.localPlayer.y + 1.6, z: this.localPlayer.z };
    this.sound.playExplosion(g.type, listener, g);

    if (g.type === 'smoke') {
      const group = new THREE.Group();
      group.position.set(g.x, g.y, g.z);
      const puffs = [];
      const puffGeo = new THREE.OctahedronGeometry(1.9, 0);
      const offsets = [
        [0, 1.3, 0, 1.35],
        [-1.8, 1.1, 0.9, 1.1],
        [1.8, 1.1, -0.8, 1.1],
        [0.7, 1.0, 1.9, 1.05],
        [-0.9, 1.0, -1.8, 1.05],
        [0, 2.5, 0, 1.15]
      ];
      for (const [ox, oy, oz, sc] of offsets) {
        const mat = new THREE.MeshLambertMaterial({
          color: 0xbac2ca,
          flatShading: true,
          transparent: true,
          opacity: 0.82,
          depthWrite: false
        });
        const m = new THREE.Mesh(puffGeo, mat);
        m.position.set(ox, oy, oz);
        m.scale.setScalar(sc);
        group.add(m);
        puffs.push({ mesh: m, spin: (Math.random() - 0.5) * 0.45 });
      }
      this.scene.add(group);
      this.activeSmokes.push({
        x: g.x, y: g.y, z: g.z,
        radius: 4.4,
        group,
        puffs,
        bornAt: nowMs,
        expiresAt: nowMs + 16500
      });
    } else if (g.type === 'flash') {
      // Check flashbang line of sight to local player & bots
      for (const ch of this.getAllCharacters()) {
        if (!ch.alive) continue;
        const eye = { x: ch.x, y: ch.y + 1.55, z: ch.z };
        const dx = g.x - eye.x;
        const dy = (g.y + 0.3) - eye.y;
        const dz = g.z - eye.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist > 34) continue;
        const blocked = raycastWorld(eye, { x: dx / dist, y: dy / dist, z: dz / dist }, dist - 0.2, this.world);
        if (!blocked) {
          const blindDur = Math.max(700, 2900 * (1 - dist / 36));
          ch.flashedUntil = nowMs + blindDur;
        }
      }
    } else if (g.type === 'he') {
      const blastOrigin = { x: g.x, y: g.y + 0.4, z: g.z };
      this.spawnImpactSpark(blastOrigin, 0xff9338, 22);
      const crackedGlass = applyGlassExplosionDamage(this.world, blastOrigin, 'he', raycastWorld);
      let anyShattered = false;
      for (const hit of crackedGlass) {
        this.spawnGlassShards(hit.point, { x: 0, y: 1, z: 0 }, hit.shardCount);
        if (hit.shattered || hit.fullyDestroyed) anyShattered = true;
      }
      if (crackedGlass.length > 0) {
        const blastDist = Math.hypot(blastOrigin.x - this.localPlayer.x, blastOrigin.y - this.localPlayer.y, blastOrigin.z - this.localPlayer.z);
        this.sound.playGlassBreak(anyShattered, blastDist);
      }
      if (this.isHost) {
        const attacker = this.getAllCharacters().find((c) => c.id === g.ownerId) || null;
        for (const ch of this.getAllCharacters()) {
          if (!ch.alive) continue;
          if (!this.settings.friendlyFire && attacker && ch.team === attacker.team && ch.id !== attacker.id) continue;
          const dist = Math.hypot(ch.x - g.x, (ch.y + 0.9) - g.y, ch.z - g.z);
          if (dist < 8.5) {
            const rawDmg = Math.round(96 * (1 - dist / 8.5));
            const finalDmg = ch.armor > 0 ? Math.round(rawDmg * 0.62) : rawDmg;
            ch.hp = Math.max(0, ch.hp - finalDmg);
            if (ch.id === this.localPlayer.id) this.flashDamageVignette();
            if (ch.hp <= 0) this.handleCharacterDeath(attacker, ch, 'he', false);
          }
        }
      }
    }
  }

  clearSmokes() {
    for (const sm of this.activeSmokes) {
      this.scene.remove(sm.group);
    }
    this.activeSmokes = [];
  }

  // =========================================================================
  // C4 BOMB PLANTING, DEFUSING & COUNTDOWN
  // =========================================================================
  isInsideBombsite(ch) {
    for (const key of ['A', 'B']) {
      const s = this.world.bombsites[key];
      if (ch.x >= s.minX && ch.x <= s.maxX && ch.z >= s.minZ && ch.z <= s.maxZ) {
        if (key === 'A' && ch.y < 1.6) continue;
        return key;
      }
    }
    return null;
  }

  updateBombLogic(nowMs, dt) {
    // Check dropped C4 pickup by any alive Terrorist walking over it
    if (this.isHost && this.droppedC4 && !this.bomb.planted) {
      for (const ch of this.getAllCharacters()) {
        if (ch.alive && ch.team === 'T') {
          if (Math.hypot(ch.x - this.droppedC4.x, ch.y - this.droppedC4.y, ch.z - this.droppedC4.z) < 1.55) {
            ch.hasC4 = true;
            this.droppedC4 = null;
            this.worldC4Mesh.visible = false;
            break;
          }
        }
      }
    }

    // Local Player Use/Plant/Defuse interaction (Hold E or C4 Touch Button)
    const lp = this.localPlayer;
    const siteUnderPlayer = lp.alive ? this.isInsideBombsite(lp) : null;
    const canLocalPlant = lp.alive && lp.team === 'T' && lp.hasC4 && !this.bomb.planted && this.roundPhase === 'live' && Boolean(siteUnderPlayer);
    const canLocalDefuse = lp.alive && lp.team === 'CT' && this.bomb.planted && !this.bomb.exploded && !this.bomb.defused &&
      Math.hypot(lp.x - this.bomb.x, lp.y - this.bomb.y, lp.z - this.bomb.z) < 2.4;

    const useBtn = document.getElementById('ctrl-useAction');
    useBtn?.classList.toggle('highlight-c4', canLocalPlant || canLocalDefuse);

    const holdingUse = this.hudControls.isUsing || this.keys.has('KeyE') || (lp.activeWeapon === 'c4' && (this.hudControls.isFiring || this.mouseDown));
    const progBox = document.getElementById('action-progress-box');
    const progFill = document.getElementById('action-progress-fill');
    const progLabel = document.getElementById('action-progress-label');

    if (canLocalPlant && holdingUse) {
      this._localC4Hold = (this._localC4Hold || 0) + dt;
      const pct = Math.min(100, (this._localC4Hold / 3.1) * 100);
      progBox.hidden = false;
      progLabel.textContent = `Установка C4 на Пленте ${siteUnderPlayer}...`;
      progFill.style.inlineSize = `${pct}%`;
      if (this._localC4Hold >= 3.1) {
        this._localC4Hold = 0;
        progBox.hidden = true;
        this.triggerBombPlanted(lp, siteUnderPlayer);
      }
    } else if (canLocalDefuse && holdingUse) {
      const defTime = lp.hasDefuser ? 5.0 : 10.0;
      this._localC4Hold = (this._localC4Hold || 0) + dt;
      const pct = Math.min(100, (this._localC4Hold / defTime) * 100);
      progBox.hidden = false;
      progLabel.textContent = lp.hasDefuser ? 'Обезвреживание C4 (Набор сапёра — 5с)...' : 'Обезвреживание C4 (10с)...';
      progFill.style.inlineSize = `${pct}%`;
      if (this._localC4Hold >= defTime) {
        this._localC4Hold = 0;
        progBox.hidden = true;
        this.triggerBombDefused(lp);
      }
    } else {
      this._localC4Hold = 0;
      progBox.hidden = true;
    }

    // Planted C4 Countdown & Accelerating Beep
    if (this.bomb.planted && !this.bomb.exploded && !this.bomb.defused) {
      const remSec = Math.max(0, (this.bomb.explodeAt - nowMs) / 1000);
      if (nowMs >= this.bomb.nextBeepAt && remSec > 0) {
        const interval = Math.max(130, Math.min(1000, remSec * 28));
        this.bomb.nextBeepAt = nowMs + interval;
        this.sound.playBombBeep(1 - Math.min(1, remSec / 40));
      }
      if (this.isHost && nowMs >= this.bomb.explodeAt) {
        this.bomb.exploded = true;
        this.sound.playExplosion('c4');
        const c4Origin = { x: this.bomb.x, y: this.bomb.y + 0.6, z: this.bomb.z };
        this.spawnImpactSpark(c4Origin, 0xff6224, 40);
        const crackedGlass = applyGlassExplosionDamage(this.world, c4Origin, 'c4', raycastWorld);
        for (const hit of crackedGlass) {
          this.spawnGlassShards(hit.point, { x: 0, y: 1, z: 0 }, hit.shardCount);
        }
        this.endRound('T', `Бомба C4 взорвалась на точке ${this.bomb.site}!`, 3500);
      }
    }
  }

  triggerBombPlanted(planter, site) {
    if (!this.isHost) {
      this.wsSend({ type: 'player_action', action: { kind: 'plant_c4', site, x: planter.x, y: planter.y, z: planter.z } });
      return;
    }
    if (this.bomb.planted) return;
    planter.hasC4 = false;
    planter.money = Math.min(16000, (planter.money || 0) + 300);
    if (planter.id === this.localPlayer.id) {
      this.equipViewmodel(planter.inventory.primary || planter.inventory.secondary || 'knife');
    }

    const now = performance.now();
    this.bomb.planted = true;
    this.bomb.site = site;
    this.bomb.x = planter.x;
    this.bomb.y = planter.y + 0.06;
    this.bomb.z = planter.z;
    this.bomb.explodeAt = now + 40000; // Classic 40s CS2 C4 timer!
    this.bomb.nextBeepAt = now + 200;

    this.worldC4Mesh.position.set(this.bomb.x, this.bomb.y, this.bomb.z);
    this.worldC4Mesh.visible = true;

    this.showBanner(`БОМБА УСТАНОВЛЕНА (${site})!`, 'До взрыва 40 секунд — Спецназ должен обезвредить C4!', 3400);
    this.broadcastHostEvent({
      kind: 'bomb_planted',
      site,
      x: this.bomb.x,
      y: this.bomb.y,
      z: this.bomb.z
    });
  }

  triggerBombDefused(defuser) {
    if (!this.isHost) {
      this.wsSend({ type: 'player_action', action: { kind: 'defuse_c4' } });
      return;
    }
    if (!this.bomb.planted || this.bomb.defused || this.bomb.exploded) return;
    this.bomb.defused = true;
    defuser.money = Math.min(16000, (defuser.money || 0) + 300);
    this.sound.playUiTone(880, 0.16);
    this.endRound('CT', `Бомба C4 успешно обезврежена (${defuser.name})!`, 3500);
  }

  // =========================================================================
  // BUY MENU & SCOREBOARD DIALOGS
  // =========================================================================
  openBuyDialog() {
    if (!this.inMatch) return;
    this.exitPointerLock();
    const dialog = document.getElementById('buy-dialog');
    this.renderBuyCatalog();
    if (!dialog.open) dialog.showModal();
  }

  getBuyItemState(item, lp) {
    const grenCount = lp.inventory.grenades.filter((g) => g === item.id).length;
    const totalGrens = lp.inventory.grenades.length;
    let effectivePrice = item.price;
    let alreadyOwned = false;
    let statusLabel = '';
    let canEquipOnTap = false;

    if (item.id === 'knife') {
      alreadyOwned = true;
      canEquipOnTap = true;
      statusLabel = lp.activeWeapon === 'knife' ? 'В руках' : 'Штатный';
    } else if (item.id === 'c4') {
      alreadyOwned = Boolean(lp.hasC4);
      canEquipOnTap = Boolean(lp.hasC4);
      statusLabel = lp.hasC4 ? (lp.activeWeapon === 'c4' ? 'В руках' : 'У вас 💣') : 'У союзника';
    } else if (item.id === 'kevlar') {
      alreadyOwned = lp.armor >= 100;
      statusLabel = alreadyOwned ? 'Куплено' : `$${effectivePrice}`;
    } else if (item.id === 'kevlar_helmet') {
      if (lp.armor >= 100 && lp.hasHelmet) {
        alreadyOwned = true;
        statusLabel = 'Куплено';
      } else if (lp.armor >= 100 && !lp.hasHelmet) {
        effectivePrice = 350; // Classic CS 1.6 helmet-only upgrade price
        statusLabel = `$${effectivePrice}`;
      } else {
        statusLabel = `$${effectivePrice}`;
      }
    } else if (item.id === 'defuse_kit') {
      alreadyOwned = Boolean(lp.hasDefuser);
      statusLabel = alreadyOwned ? 'Куплено' : `$${effectivePrice}`;
    } else if (item.id === 'nvg') {
      alreadyOwned = Boolean(lp.hasNVG);
      canEquipOnTap = Boolean(lp.hasNVG);
      statusLabel = alreadyOwned ? (this.nvgActive ? 'ПНВ: ВКЛ' : 'ПНВ: ВЫКЛ') : `$${effectivePrice}`;
    } else if (item.id === 'flash') {
      alreadyOwned = grenCount >= 2 || totalGrens >= 4;
      statusLabel = grenCount >= 2 ? '2/2 Макс' : (totalGrens >= 4 ? 'Слоты 4/4' : `$${effectivePrice}${grenCount > 0 ? ` (${grenCount}/2)` : ''}`);
    } else if (item.id === 'he' || item.id === 'smoke') {
      alreadyOwned = grenCount >= 1 || totalGrens >= 4;
      statusLabel = grenCount >= 1 ? 'В подсумке' : (totalGrens >= 4 ? 'Слоты 4/4' : `$${effectivePrice}`);
    } else if (WEAPONS[item.id]) {
      alreadyOwned = lp.inventory.primary === item.id || lp.inventory.secondary === item.id;
      canEquipOnTap = alreadyOwned;
      statusLabel = alreadyOwned ? (lp.activeWeapon === item.id ? 'В руках' : 'В арсенале') : `$${effectivePrice}`;
    } else {
      statusLabel = `$${effectivePrice}`;
    }

    const cantAfford = !alreadyOwned && !item.isStandardGear && lp.money < effectivePrice;
    const disabled = !lp.alive || (item.id === 'c4' && !lp.hasC4) || (alreadyOwned && !canEquipOnTap) || cantAfford;

    return { effectivePrice, alreadyOwned, statusLabel, cantAfford, canEquipOnTap, disabled };
  }

  buildItemStatBarsHtml(item) {
    const wep = WEAPONS[item.id];
    let rows;
    if (wep && wep.magSize > 0) {
      const totalBurstDmg = wep.damage * (wep.pellets || 1);
      const dmgVal = wep.pellets > 1 ? `${wep.damage}×${wep.pellets}` : String(wep.damage);
      const dmgPct = Math.min(100, Math.round((totalBurstDmg / 118) * 100));
      const penPct = Math.min(100, Math.round((wep.armorPen || 0.5) * 100));
      const ammoVal = `${wep.magSize}/${wep.reserveAmmo}`;
      const rpmPct = Math.min(100, Math.round((wep.rpm / 880) * 100));
      rows = [
        ['Урон', dmgVal, dmgPct],
        ['Броня', `${penPct}%`, penPct],
        ['Запас', ammoVal, Math.max(22, rpmPct)]
      ];
    } else {
      const eqRows = {
        knife:         [['Урон', '55', 65],     ['Бег', '100%', 100],   ['Бонус', '$1500', 100]],
        shield:        [['Защита', '88%', 88],  ['Визор', 'Броня', 95], ['Удар', '45', 55]],
        kevlar:        [['Броня', '100', 100],  ['Торс', '100%', 100],  ['Шлем', 'Нет', 8]],
        kevlar_helmet: [['Броня', '100', 100],  ['Торс', '100%', 100],  ['Шлем', '100%', 100]],
        flash:         [['Вспышка', '2.9с', 96],['Радиус', '34м', 88],  ['Лимит', '2 шт.', 75]],
        he:            [['Взрыв', '96', 86],    ['Радиус', '8.5м', 78], ['Фугас', 'M67', 84]],
        smoke:         [['Завеса', '16.5с', 95],['Радиус', '4.4м', 85], ['Обзор', 'Блок', 100]],
        nvg:           [['Режим', 'ИК-ПНВ', 94],['Тень', '+140%', 95],  ['Кнопка', 'N', 100]],
        defuse_kit:    [['Время', '5.0с', 100], ['Темп', '×2', 100],    ['Отряд', 'CT', 100]],
        c4:            [['Таймер', '40с', 100], ['Плент', 'А / Б', 100],['Отряд', 'T', 100]]
      };
      rows = eqRows[item.id] || [['Класс', 'CS 1.6', 85], ['Эффект', '100%', 90], ['Слот', 'Спец', 80]];
    }

    return `
      <div class="buy-card-stats">
        ${rows.map(([label, val, pct]) => `
          <div class="buy-stat-row">
            <div class="buy-stat-meta">
              <span class="buy-stat-label">${this.escapeHtml(label)}</span>
              <strong class="buy-stat-val">${this.escapeHtml(val)}</strong>
            </div>
            <div class="buy-stat-track"><div class="buy-stat-fill" style="inline-size:${pct}%"></div></div>
          </div>
        `).join('')}
      </div>
    `;
  }

  renderBuyCatalog() {
    const lp = this.localPlayer;
    const isCT = lp.team === 'CT';
    const dialog = document.getElementById('buy-dialog');
    dialog.classList.toggle('team-ct', isCT);
    dialog.classList.toggle('team-t', !isCT);

    const pill = document.getElementById('buy-team-pill');
    if (pill) {
      pill.textContent = isCT ? 'СПЕЦНАЗ · CT' : 'ТЕРРОРИСТЫ · T';
      pill.className = `buy-team-header-pill ${isCT ? 'ct' : 't'}`;
    }

    const titleEl = document.getElementById('buy-dialog-title');
    if (titleEl) {
      titleEl.textContent = isCT
        ? 'Арсенал Спецназа (Counter-Strike 1.6)'
        : 'Оружейный склад Террористов (Counter-Strike 1.6)';
    }

    const nvgBtn = document.getElementById('buy-nvg-toggle-btn');
    if (nvgBtn) {
      nvgBtn.hidden = !lp.hasNVG;
      nvgBtn.textContent = `ПНВ (N): ${this.nvgActive ? 'ВКЛ' : 'ВЫКЛ'}`;
      nvgBtn.classList.toggle('nvg-on', this.nvgActive);
    }

    document.getElementById('buy-dialog-money').textContent = `$${lp.money}`;
    const msgEl = document.getElementById('buy-feedback-msg');
    if (!lp.alive) {
      msgEl.textContent = 'Вы погибли в этом раунде — закупка откроется в начале следующего раунда.';
    } else if (
      !msgEl.textContent.startsWith('Приобретено:') &&
      !msgEl.textContent.startsWith('Экипировано:') &&
      !msgEl.textContent.startsWith('ПНВ ')
    ) {
      msgEl.textContent = '';
    }

    // Strict CS 1.6 team arsenal filtering: shared ('ANY') + team-exclusive ('CT' or 'T')
    const teamItems = BUY_CATALOG.filter((item) => item.team === 'ANY' || item.team === lp.team);

    // 1. Render Left Column Weapon-Category Menu
    const navEl = document.getElementById('buy-categories-nav');
    if (navEl) {
      navEl.innerHTML = '';
      for (const cat of BUY_CATEGORIES) {
        const count = cat.id === 'all'
          ? teamItems.length
          : teamItems.filter((it) => it.categoryId === cat.id).length;

        const cBtn = document.createElement('button');
        cBtn.type = 'button';
        cBtn.className = `buy-cat-btn${this.activeBuyCategory === cat.id ? ' active' : ''}`;
        cBtn.dataset.catId = cat.id;
        cBtn.innerHTML = `
          <span class="buy-cat-left">
            <span class="buy-cat-key">${cat.hotkey}</span>
            <span>${this.escapeHtml(cat.name)}</span>
          </span>
          <span class="buy-cat-count">${count}</span>
        `;
        cBtn.addEventListener('click', () => {
          this.activeBuyCategory = cat.id;
          this.sound.playUiTone(620, 0.035);
          this.renderBuyCatalog();
        });
        navEl.appendChild(cBtn);
      }
    }

    // 2. Render Left Column Current Loadout Summary
    const summaryEl = document.getElementById('buy-loadout-summary');
    if (summaryEl) {
      const pName = lp.inventory.primary ? (WEAPONS[lp.inventory.primary]?.shortName || lp.inventory.primary) : 'Нет';
      const sName = lp.inventory.secondary ? (WEAPONS[lp.inventory.secondary]?.shortName || lp.inventory.secondary) : 'Нет';
      const armorTxt = lp.armor > 0 ? (lp.hasHelmet ? `${lp.armor} + Шлем` : `${lp.armor}`) : 'Нет';
      const gearParts = [];
      if (lp.hasDefuser) gearParts.push('Сапёр');
      if (lp.hasNVG) gearParts.push('ПНВ');
      if (lp.hasC4) gearParts.push('Бомба C4');
      const grenTxt = lp.inventory.grenades.length
        ? lp.inventory.grenades.map((g) => (g === 'he' ? 'HE' : g === 'flash' ? 'Flash' : 'Smoke')).join(', ')
        : 'Нет';

      summaryEl.innerHTML = `
        <div class="buy-loadout-title">ВАШЕ СНАРЯЖЕНИЕ</div>
        <div class="buy-loadout-row"><span>Основное:</span><strong>${this.escapeHtml(pName)}</strong></div>
        <div class="buy-loadout-row"><span>Пистолет:</span><strong>${this.escapeHtml(sName)}</strong></div>
        <div class="buy-loadout-row"><span>Броня:</span><strong>${this.escapeHtml(armorTxt)}</strong></div>
        <div class="buy-loadout-row"><span>Гранаты:</span><strong>${this.escapeHtml(grenTxt)}</strong></div>
        <div class="buy-loadout-row"><span>Спецсредства:</span><strong>${this.escapeHtml(gearParts.join(', ') || 'Штатный нож')}</strong></div>
      `;
    }

    // 3. Render Category Title & Right 3-Column Universal 16:9 Weapon Cards
    const activeCatObj = BUY_CATEGORIES.find((c) => c.id === this.activeBuyCategory) || BUY_CATEGORIES[0];
    const catHeading = document.getElementById('buy-category-heading');
    if (catHeading) {
      catHeading.textContent = `${activeCatObj.name} · ${isCT ? 'Спецназ (CT)' : 'Террористы (T)'}`;
    }

    const visibleItems = this.activeBuyCategory === 'all'
      ? teamItems
      : teamItems.filter((it) => it.categoryId === this.activeBuyCategory);

    const container = document.getElementById('buy-items-container');
    container.innerHTML = '';

    for (const item of visibleItems) {
      const st = this.getBuyItemState(item, lp);
      const wep = WEAPONS[item.id];
      const iconUrl = getWeaponShopIcon(item.id, lp.team);

      const badgeClass = item.team === 'CT' ? 'only-ct' : (item.team === 'T' ? 'only-t' : 'shared');
      const badgeLabel = item.team === 'CT' ? 'Только CT' : (item.team === 'T' ? 'Только T' : 'Общее');
      const priceClass = st.alreadyOwned ? 'owned' : (st.cantAfford ? 'cant-afford' : '');
      const caliberLabel = wep?.caliber || item.category;
      const descText = (item.desc || '').trim();

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `buy-card${st.alreadyOwned ? ' owned-card' : ''}${descText ? '' : ' no-desc'}`;
      btn.dataset.itemId = item.id;
      btn.disabled = st.disabled;

      btn.innerHTML = `
        <div class="buy-card-head">
          <div class="buy-title-inline" title="${this.escapeHtml(item.name)}">
            <span class="buy-official-name">${this.escapeHtml(item.officialName || item.name)}</span>
            <span class="buy-proto-tag">(${this.escapeHtml(item.protoName || wep?.proto || item.id)})</span>
          </div>
          <span class="buy-price ${priceClass}">${this.escapeHtml(st.statusLabel)}</span>
        </div>

        <div class="buy-card-upper">
          ${this.buildItemStatBarsHtml(item)}
          <div class="buy-icon-stage">
            <span class="buy-team-badge ${badgeClass}">${badgeLabel}</span>
            <img class="buy-icon-img" src="${iconUrl}" alt="${this.escapeHtml(item.name)}" loading="eager" />
            <span class="buy-caliber-chip">${this.escapeHtml(caliberLabel)}</span>
          </div>
        </div>

        ${descText ? `<div class="buy-card-footer"><div class="buy-desc">${this.escapeHtml(descText)}</div></div>` : ''}
      `;

      btn.addEventListener('click', () => this.purchaseItem(item));
      container.appendChild(btn);
    }
  }

  purchaseItem(item) {
    const lp = this.localPlayer;
    if (!lp.alive) return;
    const st = this.getBuyItemState(item, lp);

    // Clicking an already owned weapon, knife, C4, or NVG equips/toggles it immediately
    if (st.alreadyOwned && st.canEquipOnTap) {
      if (item.id === 'nvg') {
        this.toggleNightvision();
        document.getElementById('buy-feedback-msg').textContent = `ПНВ ${this.nvgActive ? 'включён' : 'выключен'} (клавиша N)`;
      } else {
        this.equipViewmodel(item.id);
        this.sound.playUiTone(680, 0.05);
        document.getElementById('buy-feedback-msg').textContent = `Экипировано: ${item.name}`;
      }
      this.updateSlotButtonsUI();
      this.renderBuyCatalog();
      return;
    }

    if (st.alreadyOwned || lp.money < st.effectivePrice) return;

    if (['he', 'flash', 'smoke'].includes(item.id)) {
      const sameCount = lp.inventory.grenades.filter((g) => g === item.id).length;
      const maxSame = item.id === 'flash' ? 2 : 1;
      if (sameCount >= maxSame || lp.inventory.grenades.length >= 4) {
        document.getElementById('buy-feedback-msg').textContent = 'Достигнут лимит гранат данного типа.';
        return;
      }
      lp.money -= st.effectivePrice;
      lp.inventory.grenades.push(item.id);
    } else if (item.id === 'kevlar') {
      lp.money -= st.effectivePrice;
      lp.armor = 100;
    } else if (item.id === 'kevlar_helmet') {
      lp.money -= st.effectivePrice;
      lp.armor = 100;
      lp.hasHelmet = true;
    } else if (item.id === 'defuse_kit') {
      lp.money -= st.effectivePrice;
      lp.hasDefuser = true;
    } else if (item.id === 'nvg') {
      lp.money -= st.effectivePrice;
      lp.hasNVG = true;
      this.setNightvision(true);
      this.sound.playNightvisionToggle(true);
    } else if (WEAPONS[item.id]) {
      const wep = WEAPONS[item.id];
      lp.money -= st.effectivePrice;
      lp.inventory[wep.slot] = wep.id;
      if (wep.magSize > 0) {
        lp.ammo[wep.id] = wep.magSize;
        lp.reserve[wep.id] = wep.reserveAmmo;
      }
      this.equipViewmodel(wep.id);
    }

    this.sound.playUiTone(740, 0.06);
    document.getElementById('buy-feedback-msg').textContent = `Приобретено: ${item.name}`;
    this.updateSlotButtonsUI();
    this.renderBuyCatalog();

    if (this.isOnline && !this.isHost) {
      this.wsSend({
        type: 'player_action',
        action: {
          kind: 'sync_buy',
          money: lp.money,
          armor: lp.armor,
          hasHelmet: lp.hasHelmet,
          hasDefuser: lp.hasDefuser,
          hasNVG: lp.hasNVG,
          primary: lp.inventory.primary,
          secondary: lp.inventory.secondary,
          activeWeapon: lp.activeWeapon
        }
      });
    }
  }

  openScoreboardDialog() {
    if (!this.inMatch) return;
    this.exitPointerLock();
    const dialog = document.getElementById('scoreboard-dialog');
    // Only Admin/Host can change bots & round restart in online Wi-Fi rooms
    document.getElementById('live-bot-controls').style.opacity = this.isHost ? '1' : '0.5';
    for (const ctrl of document.querySelectorAll('#live-bot-controls button, #live-bot-controls select, #btn-restart-round')) {
      ctrl.disabled = !this.isHost;
    }
    this.populateScoreboard();
    if (!dialog.open) dialog.showModal();
  }

  populateScoreboard() {
    const tbody = document.getElementById('scoreboard-tbody');
    if (!tbody) return;
    const all = this.getAllCharacters().slice().sort((a, b) => {
      if (a.team !== b.team) return a.team === 'CT' ? -1 : 1;
      return (b.kills || 0) - (a.kills || 0);
    });

    tbody.innerHTML = '';
    for (const ch of all) {
      const tr = document.createElement('tr');
      const isMe = ch.id === this.localPlayer.id;
      const teamColor = ch.team === 'CT' ? '#82c0ff' : '#ffd280';
      const wepName = WEAPONS[ch.activeWeapon]?.name || ch.activeWeapon;
      tr.style.background = isMe ? 'hsla(37, 90%, 50%, 0.12)' : 'transparent';
      tr.innerHTML = `
        <td><strong>${this.escapeHtml(ch.name)}</strong> ${isMe ? '(Вы)' : ''} ${ch.hasC4 ? '💣' : ''}</td>
        <td style="color:${teamColor}; font-weight:800;">${ch.team}</td>
        <td>${ch.alive ? `${ch.hp} HP / ${ch.armor || 0}` : '<span style="color:var(--text-muted);">Погиб</span>'}</td>
        <td>${wepName}</td>
        <td style="color:#67e480;">$${ch.money ?? 800}</td>
        <td><strong>${ch.kills || 0}</strong> / ${ch.deaths || 0}</td>
      `;
      tbody.appendChild(tr);
    }
  }

  // =========================================================================
  // MULTIPLAYER REPLICATION (HOST <-> WI-FI CLIENTS)
  // =========================================================================
  broadcastHostEvent(event) {
    if (this.isOnline && this.isHost) {
      this.wsSend({ type: 'host_event', event });
    }
  }

  processClientActionOnHost(fromId, action) {
    const clientChar = this.remotePlayers.get(fromId);
    if (!clientChar || !action) return;

    switch (action.kind) {
      case 'client_shot': {
        const startPt = action.tracerStart || action.origin;
        this.spawnBulletTracer(startPt, action.endPoint);
        this.sound.playWeaponFire(action.weaponId, this.localPlayer, action.origin);
        const sMesh = this.characterMeshes.get(fromId);
        if (sMesh?.userData?.rigged) sMesh.userData.rigged.recoilTimer = 0.11;
        if (sMesh?.userData?.thirdPersonFlash) this.triggerMuzzleBlastGroup(sMesh.userData.thirdPersonFlash, false);
        const victim = this.getAllCharacters().find((c) => c.id === action.hitTargetId);
        if (victim && victim.alive) {
          this.applyAuthoritativeHit(clientChar, victim, action.weaponId, action.hitZone, action.distance);
        }
        this.broadcastHostEvent({
          kind: 'fx_shot',
          shooterId: fromId,
          weaponId: action.weaponId,
          origin: action.origin,
          tracerStart: startPt,
          endPoint: action.endPoint
        });
        break;
      }
      case 'fx_shot': {
        const startPt = action.tracerStart || action.origin;
        this.spawnBulletTracer(startPt, action.endPoint);
        this.sound.playWeaponFire(action.weaponId, this.localPlayer, action.origin);
        const sMesh = this.characterMeshes.get(fromId);
        if (sMesh?.userData?.rigged) sMesh.userData.rigged.recoilTimer = 0.11;
        if (sMesh?.userData?.thirdPersonFlash) this.triggerMuzzleBlastGroup(sMesh.userData.thirdPersonFlash, false);
        this.broadcastHostEvent(action);
        break;
      }
      case 'grenade_thrown': {
        this.spawnGrenadeEntity(action.grenadeType, action.origin, action.vel, fromId, clientChar.team);
        this.broadcastHostEvent(action);
        break;
      }
      case 'plant_c4': {
        clientChar.x = action.x;
        clientChar.y = action.y;
        clientChar.z = action.z;
        this.triggerBombPlanted(clientChar, action.site);
        break;
      }
      case 'defuse_c4': {
        this.triggerBombDefused(clientChar);
        break;
      }
      case 'sync_buy': {
        clientChar.money = action.money;
        clientChar.armor = action.armor;
        clientChar.hasHelmet = action.hasHelmet;
        clientChar.hasDefuser = action.hasDefuser;
        clientChar.hasNVG = Boolean(action.hasNVG);
        if (clientChar.inventory) {
          if (action.primary !== undefined) clientChar.inventory.primary = action.primary;
          if (action.secondary !== undefined) clientChar.inventory.secondary = action.secondary;
        }
        clientChar.activeWeapon = action.activeWeapon;
        break;
      }
      default:
        break;
    }
  }

  handleReplicatedEvent(ev) {
    if (!ev) return;
    switch (ev.kind) {
      case 'fx_shot': {
        if (ev.shooterId === this.localPlayer.id) return;
        this.spawnBulletTracer(ev.tracerStart || ev.origin, ev.endPoint);
        this.sound.playWeaponFire(ev.weaponId, this.localPlayer, ev.origin);
        const sMesh = this.characterMeshes.get(ev.shooterId);
        if (sMesh?.userData?.rigged) sMesh.userData.rigged.recoilTimer = 0.11;
        if (sMesh?.userData?.thirdPersonFlash) this.triggerMuzzleBlastGroup(sMesh.userData.thirdPersonFlash, false);
        if (ev.origin && ev.endPoint) {
          const dx = ev.endPoint.x - ev.origin.x;
          const dy = ev.endPoint.y - ev.origin.y;
          const dz = ev.endPoint.z - ev.origin.z;
          const dist = Math.hypot(dx, dy, dz);
          if (dist > 0.2) {
            const hit = raycastWorld(ev.origin, { x: dx / dist, y: dy / dist, z: dz / dist }, dist + 0.15, this.world, false);
            if (hit?.glassId) {
              const dmg = computeBulletGlassDamage(WEAPONS[ev.weaponId], hit.distance);
              const res = applyGlassBulletDamage(this.world, hit.glassId, hit.point, hit.normal, dmg);
              this.spawnGlassShards(hit.point, hit.normal, res ? res.shardCount : 5);
            }
          }
        }
        break;
      }
      case 'grenade_thrown': {
        if (ev.ownerId === this.localPlayer.id) return;
        this.spawnGrenadeEntity(ev.grenadeType, ev.origin, ev.vel, ev.ownerId, ev.team);
        break;
      }
      case 'player_damaged': {
        if (ev.targetId === this.localPlayer.id) {
          this.localPlayer.hp = ev.hp;
          this.localPlayer.armor = ev.armor;
          this.flashDamageVignette();
        }
        break;
      }
      case 'kill': {
        if (ev.victimId === this.localPlayer.id) {
          this.localPlayer.alive = false;
          this.localPlayer.hp = 0;
          this.setScopeLevel(0);
        }
        this.pushKillfeedItem(ev);
        break;
      }
      case 'bomb_planted': {
        const now = performance.now();
        this.bomb.planted = true;
        this.bomb.site = ev.site;
        this.bomb.x = ev.x;
        this.bomb.y = ev.y;
        this.bomb.z = ev.z;
        this.bomb.explodeAt = now + 40000;
        this.bomb.nextBeepAt = now + 200;
        this.worldC4Mesh.position.set(ev.x, ev.y, ev.z);
        this.worldC4Mesh.visible = true;
        this.showBanner(`БОМБА УСТАНОВЛЕНА (${ev.site})!`, 'До взрыва 40 секунд!', 3400);
        break;
      }
      case 'round_start': {
        this.roundNumber = ev.roundNumber;
        this.scores = ev.scores;
        this.bomb.planted = false;
        this.bomb.exploded = false;
        this.bomb.defused = false;
        this.worldC4Mesh.visible = false;
        this.clearSmokes();
        resetDust2Doors(this.world);
        resetDust2Glass(this.world);
        this.fxPool?.clearRoundDecals();
        this.resetCharacterLoadoutIfDead(this.localPlayer, false);
        this.spawnEntityAtTeamBase(this.localPlayer, 1);
        this.equipViewmodel(this.localPlayer.activeWeapon);
        this.showBanner(`Раунд ${this.roundNumber}`, 'Приготовьтесь к бою!', 2400);
        break;
      }
      case 'round_end': {
        this.scores = ev.scores;
        this.showBanner(ev.title, ev.reasonText, 3500);
        break;
      }
      default:
        break;
    }
  }

  sendHostWorldSnapshot(nowMs) {
    if (!this.isOnline || !this.isHost || nowMs - this.lastSnapshotSentAt < 48) return;
    this.lastSnapshotSentAt = nowMs;

    const remPhaseMs = Math.max(0, Math.round(this.phaseEndsAt - nowMs));
    const remBombMs = this.bomb.planted ? Math.max(0, Math.round(this.bomb.explodeAt - nowMs)) : 0;

    const chars = this.getAllCharacters().map((c) => ({
      id: c.id,
      name: c.name,
      isBot: c.isBot,
      team: c.team,
      skin: c.skinId,
      alive: c.alive,
      hp: c.hp,
      armor: c.armor,
      money: c.money,
      kills: c.kills || 0,
      deaths: c.deaths || 0,
      hasC4: Boolean(c.hasC4),
      x: Number(c.x.toFixed(2)),
      y: Number(c.y.toFixed(2)),
      z: Number(c.z.toFixed(2)),
      vy: Number((c.vy || 0).toFixed(2)),
      ground: c.onGround !== false,
      yaw: Number((c.yaw || 0).toFixed(2)),
      pitch: Number((c.pitch || 0).toFixed(2)),
      crouch: Boolean(c.isCrouching),
      wep: c.activeWeapon,
      reload: c.id === this.localPlayer.id ? (this.reloadEndsAt > nowMs) : Boolean(c.reloadUntil && c.reloadUntil > nowMs)
    }));

    this.wsSend({
      type: 'world_snapshot',
      snapshot: {
        phase: this.roundPhase,
        remPhaseMs,
        scores: this.scores,
        bombPlanted: this.bomb.planted,
        remBombMs,
        chars
      }
    });
  }

  applyHostSnapshot(snap) {
    const now = performance.now();
    this.roundPhase = snap.phase;
    this.phaseEndsAt = now + snap.remPhaseMs;
    this.scores = snap.scores || this.scores;
    if (snap.bombPlanted) {
      this.bomb.planted = true;
      this.bomb.explodeAt = now + snap.remBombMs;
    }

    const botIdsSeen = new Set();
    for (const sc of snap.chars || []) {
      if (sc.id === this.localPlayer.id) {
        this.localPlayer.alive = sc.alive;
        this.localPlayer.hp = sc.hp;
        this.localPlayer.armor = sc.armor;
        this.localPlayer.money = sc.money;
        this.localPlayer.kills = sc.kills;
        this.localPlayer.deaths = sc.deaths;
        this.localPlayer.hasC4 = sc.hasC4;
        continue;
      }

      if (sc.isBot) {
        botIdsSeen.add(sc.id);
        let b = this.bots.find((x) => x.id === sc.id);
        if (!b) {
          b = { ...sc, skinId: resolveOperatorId(sc.team, sc.skin), vx: 0, vy: sc.vy || 0, vz: 0, onGround: sc.ground !== false };
          this.bots.push(b);
        } else {
          if (sc.skin) b.skinId = resolveOperatorId(sc.team, sc.skin);
          b.targetX = sc.x;
          b.targetY = sc.y;
          b.targetZ = sc.z;
          b.vy = sc.vy || 0;
          b.onGround = sc.ground !== false;
          b.yaw = sc.yaw;
          b.pitch = sc.pitch;
          b.alive = sc.alive;
          b.hp = sc.hp;
          b.armor = sc.armor;
          b.money = sc.money;
          b.kills = sc.kills;
          b.deaths = sc.deaths;
          b.hasC4 = sc.hasC4;
          b.isCrouching = sc.crouch;
          b.activeWeapon = sc.wep;
          b.reloadUntil = sc.reload ? Math.max(b.reloadUntil || 0, now + 350) : 0;
        }
      } else {
        const rp = this.remotePlayers.get(sc.id);
        if (rp) {
          if (sc.skin) rp.skinId = resolveOperatorId(rp.team, sc.skin);
          rp.alive = sc.alive;
          rp.hp = sc.hp;
          rp.armor = sc.armor;
          rp.money = sc.money;
          rp.kills = sc.kills;
          rp.deaths = sc.deaths;
          rp.hasC4 = sc.hasC4;
        }
      }
    }

    // Prune removed bots
    for (let i = this.bots.length - 1; i >= 0; i--) {
      if (!botIdsSeen.has(this.bots[i].id)) {
        this.removeCharacterMesh(this.bots[i].id);
        this.bots.splice(i, 1);
      }
    }
  }

  // =========================================================================
  // VISUAL FX (ZERO-ALLOCATION INSTANCED POOL), KILLFEED, RADAR & HUD UPDATES
  // =========================================================================
  spawnBulletTracer(start, end) {
    this.fxPool?.spawnTracer(start, end, performance.now());
  }

  applyMuzzleBlastEnvelope(flashGroup, progress) {
    if (!flashGroup) return;
    const ud = flashGroup.userData || {};
    const p = Math.max(0, Math.min(1, progress));
    // Rapid supersonic expansion in first 28% of flash, then thermal decay
    const radialExpand = p < 0.28
      ? (0.76 + (p / 0.28) * 0.48)
      : (1.24 - ((p - 0.28) / 0.72) * 0.36);
    const axialStretch = p < 0.34
      ? (0.72 + (p / 0.34) * 0.70)
      : (1.42 - ((p - 0.34) / 0.66) * 0.34);

    if (ud.coronaMesh) {
      ud.coronaMesh.scale.setScalar(radialExpand);
    }
    if (ud.jetGroup) {
      ud.jetGroup.scale.set(radialExpand * 0.94, radialExpand * 0.94, axialStretch);
    }

    const fade = Math.pow(1 - p, 1.45);
    if (ud.coronaMat) {
      ud.coronaMat.opacity = (ud.maxCoronaOpacity ?? 0.95) * fade;
    }
    if (ud.jetMat) {
      ud.jetMat.opacity = (ud.maxJetOpacity ?? 0.90) * Math.pow(1 - p, 1.2);
    }
  }

  spawnMuzzleExhaustAndShell(shooter, wep, muzzleData, isLocalShooter) {
    if (!this.fxPool || !muzzleData || !muzzleData.muzzlePos) return;
    const now = performance.now();
    const mp = muzzleData.muzzlePos;
    const fwd = muzzleData.fwd || { x: 0, y: 0, z: -1 };
    const right = muzzleData.right || { x: 1, y: 0, z: 0 };
    const svx = (shooter.vx || 0) * 0.85;
    const svy = (shooter.vy || 0) * 0.55;
    const svz = (shooter.vz || 0) * 0.85;

    // Skip fine particle emissions for faraway 3rd-person bots (> 28m)
    if (!isLocalShooter) {
      const distSq = (mp.x - this.localPlayer.x) ** 2 + (mp.z - this.localPlayer.z) ** 2;
      if (distSq > 784) return;
    }

    const isSilenced = Boolean(wep.silenced);
    const isHeavy = wep.slot === 'primary' || wep.id === 'deagle';
    const puffScaleMul = isSilenced ? 0.68 : (wep.pellets > 1 ? 1.32 : (isHeavy ? 1.08 : 0.82));

    // 1. Billowing Gunpowder Propellant Smoke Wisps (pre-allocated Sprite pool)
    const smokeCount = isLocalShooter ? (wep.pellets > 1 ? 3 : 2) : 1;
    for (let i = 0; i < smokeCount; i++) {
      const initOpacity = (isSilenced ? 0.22 : 0.34) * (0.85 + Math.random() * 0.3);
      const fwdOffset = 0.04 + i * 0.07;
      const startSize = (0.048 + i * 0.014) * puffScaleMul;
      const endSize = (0.22 + Math.random() * 0.09) * puffScaleMul;
      const jetSpeed = (isSilenced ? 1.7 : 2.9) + Math.random() * 1.8 + i * 0.7;
      this.fxPool.spawnSmokePuff(
        mp.x + fwd.x * fwdOffset,
        mp.y + fwd.y * fwdOffset,
        mp.z + fwd.z * fwdOffset,
        svx + fwd.x * jetSpeed + (Math.random() - 0.5) * 0.45,
        svy + fwd.y * jetSpeed + 0.18 + Math.random() * 0.28,
        svz + fwd.z * jetSpeed + (Math.random() - 0.5) * 0.45,
        startSize,
        endSize,
        initOpacity,
        (isSilenced ? 220 : 295) + Math.random() * 85,
        isSilenced,
        now
      );
    }

    // 2. Incandescent Unburnt Powder Micro-Embers (pooled HDR InstancedMesh)
    if (!isSilenced) {
      const emberCount = isLocalShooter ? (wep.pellets > 1 ? 5 : 3) : 2;
      for (let i = 0; i < emberCount; i++) {
        const spd = 10.5 + Math.random() * 7.5;
        this.fxPool.spawnEmber(
          mp.x + fwd.x * 0.03,
          mp.y + fwd.y * 0.03,
          mp.z + fwd.z * 0.03,
          svx + fwd.x * spd + (Math.random() - 0.5) * 2.8,
          svy + fwd.y * spd + (Math.random() - 0.42) * 2.4,
          svz + fwd.z * spd + (Math.random() - 0.5) * 2.8,
          i === 0,
          now
        );
      }
    }

    // 3. Spinning Brass Shell Casing ejected from receiver port (pooled InstancedMesh)
    if (muzzleData.ejectPos) {
      const ep = muzzleData.ejectPos;
      const ejectDir = (wep.dualWield && this.dualShotToggle && isLocalShooter) ? -1 : 1;
      const sideSpd = (1.25 + Math.random() * 0.65) * ejectDir;
      const upSpd = 1.05 + Math.random() * 0.45;
      this.fxPool.spawnShell(
        ep.x,
        ep.y,
        ep.z,
        svx + right.x * sideSpd - fwd.x * (0.28 + Math.random() * 0.25),
        svy + upSpd,
        svz + right.z * sideSpd - fwd.z * (0.28 + Math.random() * 0.25),
        wep.pellets > 1 || wep.id === 'awp',
        now
      );
    }
  }

  spawnBulletDecal(pt, normal, hitTag = 'wall') {
    if (hitTag === 'door' || hitTag === 'glass_wall' || hitTag === 'glass_rail' || hitTag === 'glass_obstacle' || hitTag === 'car_glass' || hitTag === 'ceiling') return;
    this.fxPool?.spawnBulletDecal(pt, normal);
  }

  spawnImpactSpark(pt, colorHex = 0xffd24d, count = 5) {
    this.fxPool?.spawnImpactSparks(pt, colorHex, count, performance.now());
  }

  spawnGlassShards(pt, normal = { x: 0, y: 1, z: 0 }, count = 7) {
    this.fxPool?.spawnGlassShards(pt, normal, count, performance.now());
  }

  updateVisualFx(nowMs, dt) {
    // 1. Smooth per-frame 1st-person volumetric muzzle flame & dynamic point light decay
    if (this.fpFlashDuration > 0) {
      this.fpFlashAge += dt;
      const mf = this.viewWeaponMesh?.userData?.muzzleFlash;
      if (this.fpFlashAge >= this.fpFlashDuration) {
        this.fpFlashDuration = 0;
        if (mf) mf.visible = false;
        if (this.muzzleLight) this.muzzleLight.intensity = 0;
      } else {
        const p = this.fpFlashAge / this.fpFlashDuration;
        if (mf) this.applyMuzzleBlastEnvelope(mf, p);
        if (this.muzzleLight) {
          this.muzzleLight.intensity = this.fpFlashPeakLight * Math.pow(1 - p, 1.8);
        }
      }
    }

    // 2. Smooth per-frame 3rd-person bot/player muzzle flame decay
    for (let i = this.activeTpFlashes.length - 1; i >= 0; i--) {
      const item = this.activeTpFlashes[i];
      item.age += dt;
      if (!item.flash?.parent || item.age >= item.dur) {
        if (item.flash) item.flash.visible = false;
        this.activeTpFlashes.splice(i, 1);
      } else {
        this.applyMuzzleBlastEnvelope(item.flash, item.age / item.dur);
      }
    }

    // 3. Zero-allocation InstancedMesh Combat FX Pool (tracers, shells, HDR sparks/embers, 3D glass shards, muzzle smoke)
    this.fxPool?.update(nowMs, dt);
  }

  triggerHitmarker(isHeadshot) {
    const hm = document.getElementById('hitmarker');
    hm.classList.toggle('headshot', Boolean(isHeadshot));
    hm.style.opacity = '1';
    this.sound.playHitMarker(isHeadshot);
    clearTimeout(this._hmTimer);
    this._hmTimer = setTimeout(() => { hm.style.opacity = '0'; }, 120);
  }

  flashDamageVignette() {
    const vig = document.getElementById('damage-vignette');
    vig.style.opacity = '0.9';
    clearTimeout(this._vigTimer);
    this._vigTimer = setTimeout(() => { vig.style.opacity = '0'; }, 240);
  }

  pushKillfeedItem({ killerName, killerTeam, victimName, victimTeam, weaponName, isHeadshot }) {
    const feed = document.getElementById('killfeed');
    const div = document.createElement('div');
    div.className = 'kill-item';
    const kClass = killerTeam === 'CT' ? 'ct-name' : 't-name';
    const vClass = victimTeam === 'CT' ? 'ct-name' : 't-name';
    div.innerHTML = `
      <span class="${kClass}">${this.escapeHtml(killerName)}</span>
      <span style="color:var(--text-secondary);">[${this.escapeHtml(weaponName)}]</span>
      ${isHeadshot ? '<span class="hs-tag">HS</span>' : ''}
      <span class="${vClass}">${this.escapeHtml(victimName)}</span>
    `;
    feed.prepend(div);
    while (feed.children.length > 5) {
      feed.removeChild(feed.lastChild);
    }
    setTimeout(() => { div.remove(); }, 6500);
  }

  drawRadar() {
    const ctx = this.radarCtx;
    if (!ctx) return;
    const w = this.radarCanvas.width;
    const h = this.radarCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = 1.55; // pixels per world meter

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, cx - 2, 0, Math.PI * 2);
    ctx.clip();

    // Classic CS 1.2 Translucent Emerald Green Radar Screen
    ctx.fillStyle = 'rgba(6, 44, 16, 0.80)';
    ctx.fillRect(0, 0, w, h);

    // Classic CS 1.2 Green Crosshairs & Range Rings
    ctx.strokeStyle = 'rgba(58, 255, 108, 0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, 0); ctx.lineTo(cx, h);
    ctx.moveTo(0, cy); ctx.lineTo(w, cy);
    ctx.arc(cx, cy, cx * 0.52, 0, Math.PI * 2);
    ctx.stroke();

    // Rotate radar relative to local player's yaw so forward is always UP on radar!
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.localPlayer.yaw);

    const px = this.localPlayer.x;
    const pz = this.localPlayer.z;

    // Draw Canonical de_dust2 Corridors & Glass Walls on CS 1.2 Radar
    ctx.fillStyle = 'rgba(72, 245, 128, 0.34)';
    ctx.strokeStyle = 'rgba(110, 255, 165, 0.55)';
    ctx.lineWidth = 0.8;
    for (const rw of this.world.radarWalls) {
      const rx = (rw.minX - px) * scale;
      const rz = (rw.minZ - pz) * scale;
      const rwW = (rw.maxX - rw.minX) * scale;
      const rwH = (rw.maxZ - rw.minZ) * scale;
      ctx.fillRect(rx, rz, rwW, rwH);
    }

    // Draw live automatic futuristic doors on radar (Amber when sealed, Neon Cyan when sliding/open)
    if (this.world.doors) {
      for (const door of this.world.doors) {
        ctx.fillStyle = door.lightMix > 0.35 ? 'rgba(0, 240, 255, 0.95)' : 'rgba(255, 165, 48, 0.92)';
        for (const s of [door.leftSolid, door.rightSolid]) {
          const sx = (s.minX - px) * scale;
          const sz = (s.minZ - pz) * scale;
          const sw = Math.max(1.5, (s.maxX - s.minX) * scale);
          const sh = Math.max(1.5, (s.maxZ - s.minZ) * scale);
          ctx.fillRect(sx, sz, sw, sh);
        }
      }
    }

    // Bombsite A & B markers
    for (const key of ['A', 'B']) {
      const bs = this.world.bombsites[key].center;
      const bx = (bs.x - px) * scale;
      const bz = (bs.z - pz) * scale;
      ctx.fillStyle = 'rgba(255, 156, 0, 0.90)';
      ctx.fillRect(bx - 6, bz - 6, 12, 12);
      ctx.save();
      ctx.translate(bx, bz);
      ctx.rotate(-this.localPlayer.yaw);
      ctx.fillStyle = '#08180a';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(key, 0, 0.5);
      ctx.restore();
    }

    // Teammates & Spotted Enemies (Classic CS 1.2 Crisp Pixel Squares!)
    for (const ch of this.getAllCharacters()) {
      if (!ch.alive || ch.id === this.localPlayer.id) continue;
      const sameTeam = ch.team === this.localPlayer.team;
      if (!sameTeam) {
        const d = Math.hypot(ch.x - px, ch.z - pz);
        if (d > 26) continue;
      }
      const dx = (ch.x - px) * scale;
      const dz = (ch.z - pz) * scale;
      ctx.fillStyle = sameTeam ? '#52ff7a' : '#ff382e';
      ctx.fillRect(dx - 3, dz - 3, 6, 6);
    }

    // Planted C4 blinking red square
    if (this.bomb.planted) {
      ctx.fillStyle = '#ff2222';
      const bx = (this.bomb.x - px) * scale;
      const bz = (this.bomb.z - pz) * scale;
      ctx.fillRect(bx - 4.5, bz - 4.5, 9, 9);
    }

    ctx.restore();
    ctx.restore();

    // Local Player center crisp CS 1.2 white/green chevron pointing UP
    ctx.fillStyle = '#b8ffca';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5);
    ctx.lineTo(cx - 4, cy + 4);
    ctx.lineTo(cx + 4, cy + 4);
    ctx.closePath();
    ctx.fill();
  }

  updateHUD(nowMs) {
    if (!this._hudCache) {
      this._hudCache = {
        hpEl: document.getElementById('hud-hp'),
        armorEl: document.getElementById('hud-armor'),
        moneyEl: document.getElementById('hud-money'),
        wepEl: document.getElementById('hud-weapon-name'),
        ammoEl: document.getElementById('hud-ammo'),
        ctEl: document.getElementById('score-ct'),
        tEl: document.getElementById('score-t'),
        timerEl: document.getElementById('round-timer-box'),
        calloutEl: document.getElementById('callout-badge'),
        perfBadgeEl: document.getElementById('perf-badge'),
        crosshairEl: document.getElementById('crosshair'),
        flashEl: document.getElementById('flashbang-overlay'),
        prev: {},
        lastRadarAt: 0,
        lastPerfBadgeAt: 0
      };
    }
    const hc = this._hudCache;
    const prev = hc.prev;
    const setText = (key, el, val) => {
      if (el && prev[key] !== val) {
        prev[key] = val;
        el.textContent = val;
      }
    };

    const lp = this.localPlayer;
    setText('hp', hc.hpEl, String(lp.hp));
    const lowHp = lp.hp <= 30;
    if (prev.lowHp !== lowHp) {
      prev.lowHp = lowHp;
      hc.hpEl.classList.toggle('low-hp', lowHp);
    }

    setText('armor', hc.armorEl, lp.hasHelmet ? `${lp.armor}🛡` : String(lp.armor));
    setText('money', hc.moneyEl, `$${lp.money}`);

    const wid = lp.activeWeapon;
    const wep = WEAPONS[wid];
    const wepLabel =
      wid === 'c4' ? 'C4 ВЗРЫВЧАТКА' :
      wid === 'he' ? 'ОСКОЛОЧНАЯ' :
      wid === 'flash' ? 'СВЕТОШУМОВАЯ' :
      wid === 'smoke' ? 'ДЫМОВАЯ' : (wep?.name || wid);
    setText('wep', hc.wepEl, wepLabel);

    let ammoStr = '—';
    if (this.reloadEndsAt > nowMs) {
      ammoStr = 'ПЕРЕЗАР...';
    } else if (wep && wep.magSize > 0) {
      ammoStr = `${lp.ammo[wid] ?? 0} / ${lp.reserve[wid] ?? 0}`;
    }
    setText('ammo', hc.ammoEl, ammoStr);

    setText('ct', hc.ctEl, `CT ${this.scores.CT}`);
    setText('t', hc.tEl, `${this.scores.T} T`);

    const bombActive = Boolean(this.bomb.planted && !this.bomb.exploded && !this.bomb.defused);
    if (prev.bombActive !== bombActive) {
      prev.bombActive = bombActive;
      hc.timerEl.classList.toggle('bomb-active', bombActive);
    }
    if (bombActive) {
      const rem = Math.max(0, Math.ceil((this.bomb.explodeAt - nowMs) / 1000));
      setText('timer', hc.timerEl, `💣 ${rem}с`);
    } else {
      const rem = Math.max(0, Math.ceil((this.phaseEndsAt - nowMs) / 1000));
      const m = Math.floor(rem / 60);
      const s = String(rem % 60).padStart(2, '0');
      setText('timer', hc.timerEl, `${m}:${s}`);
    }

    setText('callout', hc.calloutEl, getDust2Callout(lp.x, lp.y, lp.z));

    // Live 4 Hz Frametime & 1% Low Telemetry Badge (lets PC players verify zero-judder pacing!)
    if (hc.perfBadgeEl && nowMs - hc.lastPerfBadgeAt >= 250) {
      hc.lastPerfBadgeAt = nowMs;
      const st = this.cachedPerfStats;
      const tier = QUALITY_TIERS[this.qualityTierIdx]?.name?.toUpperCase() || 'HIGH';
      const capLabel = this.fpsCap === 0 ? 'VSync' : `${this.fpsCap}`;
      setText('perf', hc.perfBadgeEl, `${st.fps} FPS · 1% ${st.onePercentLowFps} · ${st.p99Ms}ms · ${tier}/${capLabel}`);
    }

    // Dynamic crosshair expansion with speed & recoil (dirty-checked!)
    const speed = Math.hypot(lp.vx || 0, lp.vz || 0);
    const gap = Math.round(5 + speed * 1.4 + this.recoilKickPitch * 65 + (lp.onGround ? 0 : 9));
    if (prev.gap !== gap) {
      prev.gap = gap;
      hc.crosshairEl.style.setProperty('--gap', `${gap}px`);
    }

    // Flashbang whiteout fade
    let flashOp = '0';
    if (nowMs < (lp.flashedUntil || 0)) {
      const rem = (lp.flashedUntil - nowMs) / 2200;
      flashOp = Math.min(0.97, Math.max(0, rem)).toFixed(2);
    }
    if (prev.flashOp !== flashOp) {
      prev.flashOp = flashOp;
      hc.flashEl.style.opacity = flashOp;
    }

    // 20 Hz crisp 2D radar refresh (cuts main-thread Canvas2D redraw overhead by ~67% with zero visual lag!)
    if (nowMs - hc.lastRadarAt >= 50) {
      hc.lastRadarAt = nowMs;
      this.drawRadar();
    }
  }

  // =========================================================================
  // MAIN VSYNC / PHASE-ACCURATE GAME LOOP (120 Hz FIXED PHYSICS + INTERPOLATION)
  // =========================================================================
  loop(nowMs) {
    // Track actual monitor VSync period from raw rAF timestamps
    const rafDeltaMs = this.lastRafTimestamp > 0 ? (nowMs - this.lastRafTimestamp) : 16.667;
    this.lastRafTimestamp = nowMs;
    if (rafDeltaMs >= 2.5 && rafDeltaMs <= 42) {
      this.displayVsyncMs = this.displayVsyncMs * 0.94 + rafDeltaMs * 0.06;
    }

    // Monitor-Aware Phase-Accurate FPS Limiter:
    // - When fpsCap === 0 (PC default: Native VSync) OR when monitor Hz matches/is near fpsCap, NEVER skip VSync!
    // - Only pace frames when display refresh rate is genuinely higher than fpsCap (e.g. 144Hz screen capped at 60 FPS).
    if (this.fpsCap > 0) {
      const targetIntervalMs = 1000 / this.fpsCap;
      if (targetIntervalMs > this.displayVsyncMs * 1.18) {
        this.frameCapAccumMs += Math.min(rafDeltaMs, targetIntervalMs * 2);
        if (this.frameCapAccumMs < targetIntervalMs - this.displayVsyncMs * 0.35) {
          requestAnimationFrame((nt) => this.loop(nt));
          return;
        }
        this.frameCapAccumMs = Math.max(0, Math.min(targetIntervalMs, this.frameCapAccumMs - targetIntervalMs));
      } else {
        this.frameCapAccumMs = 0;
      }
    }

    const rawDtMs = nowMs - this.lastFrameTime;
    const dt = Math.min(0.05, Math.max(0.001, rawDtMs / 1000));
    this.lastFrameTime = nowMs;
    this.recordFrameTimeSample(rawDtMs, nowMs);
    this.updateAdaptivePerformance(rawDtMs);

    if (!this.inMatch) {
      // Cinematic aerial orbit over Rainy Neo-Noire Dust 2 showcasing Wet Road Reflections, Volumetric Lamps & Neon!
      const timeSec = nowMs * 0.001;
      const t = nowMs * 0.00019;
      this.camera.position.set(Math.cos(t) * 32, 13.8, Math.sin(t) * 32);
      this.camera.lookAt(3, 2.4, -9);
      if (this.viewWeaponMesh) this.viewWeaponMesh.visible = false;
      updateDust2Doors(this.world, [], dt, timeSec, null);
      updateDust2Atmosphere(this.world, this.camera, dt, timeSec);
      this.renderFrame(timeSec);
      requestAnimationFrame((nt) => this.loop(nt));
      return;
    }

    // 1. Host Round Phase State Machine
    if (this.isHost) {
      if (this.roundPhase === 'freeze' && nowMs >= this.phaseEndsAt) {
        this.roundPhase = 'live';
        this.phaseEndsAt = nowMs + this.settings.roundTimeSec * 1000;
      } else if (this.roundPhase === 'live' && !this.bomb.planted && nowMs >= this.phaseEndsAt) {
        this.endRound('CT', 'Время раунда истекло — точки А и Б защищены!', 3250);
      } else if (this.roundPhase === 'over' && nowMs >= this.phaseEndsAt) {
        this.startNewRound(false);
      }
    }

    // 2. Complete local weapon reload if finished
    if (this.reloadEndsAt > 0 && nowMs >= this.reloadEndsAt) {
      const wid = this.localPlayer.activeWeapon;
      const wep = WEAPONS[wid];
      if (wep && wep.magSize > 0) {
        const cur = this.localPlayer.ammo[wid] ?? 0;
        const need = wep.magSize - cur;
        const take = Math.min(need, this.localPlayer.reserve[wid] ?? 0);
        this.localPlayer.ammo[wid] = cur + take;
        this.localPlayer.reserve[wid] -= take;
      }
      this.reloadEndsAt = 0;
    }

    // 2b. Update Automatic Dual-Sided Futuristic Doors & Dynamic Colliders for All Players & Bots
    updateDust2Doors(
      this.world,
      this.getAllCharacters(),
      dt,
      nowMs * 0.001,
      (opening, doorPos) => this.sound.playDoorSound(opening, this.localPlayer, doorPos)
    );

    // 3. Apply Coalesced Raw Mouse Input ONCE per frame + 120 Hz Fixed-Timestep Physics & Camera Interpolation
    this.flushPendingMouseLook();
    const lp = this.localPlayer;
    if (lp.alive && !this.hudControls.editMode) {
      const kbFwd = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
      const kbStr = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
      const walkScale = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) ? 0.48 : 1.0;

      const moveInput = {
        forward: this.roundPhase === 'freeze' ? 0 : Math.max(-1, Math.min(1, kbFwd * walkScale + this.hudControls.moveVector.forward)),
        strafe: this.roundPhase === 'freeze' ? 0 : Math.max(-1, Math.min(1, kbStr * walkScale + this.hudControls.moveVector.strafe)),
        jump: this.roundPhase === 'freeze' ? false : (this.keys.has('Space') || this.hudControls.isJumping),
        crouch: this.keys.has('ControlLeft') || this.keys.has('KeyC') || this.hudControls.isCrouching
      };

      if (lp.prevX === undefined) {
        this.snapLocalPlayerInterpolation();
      }
      this.physicsAccum = Math.min(this.physicsAccum + dt, FIXED_PHYSICS_DT * 4);
      let steps = 0;
      while (this.physicsAccum >= FIXED_PHYSICS_DT && steps < 4) {
        lp.prevX = lp.x;
        lp.prevY = lp.y;
        lp.prevZ = lp.z;
        lp.prevEyeHeight = lp.eyeHeight;
        stepCharacterPhysics(lp, moveInput, this.world, FIXED_PHYSICS_DT);
        this.physicsAccum -= FIXED_PHYSICS_DT;
        steps += 1;
      }
      const renderAlpha = Math.max(0, Math.min(1, this.physicsAccum / FIXED_PHYSICS_DT));

      // Footsteps (silent during Shift tactical semi-crouch walk or full crouch)
      const horizSpeed = Math.hypot(lp.vx, lp.vz);
      if (lp.onGround && horizSpeed > 3.1 && !lp.isCrouching) {
        this.footstepAccum += horizSpeed * dt;
        if (this.footstepAccum >= 2.35) {
          this.footstepAccum = 0;
          this.sound.playFootstep();
        }
      }

      // Recoil decay & interpolated camera/viewmodel sync BEFORE firing so barrel muzzle world coords are 100% current
      this.recoilKickPitch += (0 - this.recoilKickPitch) * Math.min(1, dt * 14);
      this.recoilKickZ += (0 - this.recoilKickZ) * Math.min(1, dt * 16);
      this.syncLocalCameraAndViewmodel(nowMs, renderAlpha);

      // Automatic rifle/SMG firing while holding touch Fire or Mouse Left
      const activeWep = WEAPONS[lp.activeWeapon];
      if ((this.hudControls.isFiring || this.mouseDown) && activeWep?.automatic) {
        this.tryFireWeapon(nowMs);
        this.syncLocalCameraAndViewmodel(nowMs, renderAlpha);
      }
    } else if (!lp.alive) {
      // Spectator / Death camera looking from slightly above
      if (this.viewWeaponMesh) this.viewWeaponMesh.visible = false;
      if (this.muzzleLight) this.muzzleLight.intensity = 0;
      this.camera.position.set(lp.x, lp.y + 0.45, lp.z);
      this.camera.rotation.set(-0.15, lp.yaw, 0.18, 'YXZ');
    }

    // 4. Send Local Player State over Wi-Fi WebSocket (24 Hz)
    if (this.isOnline && nowMs - this.lastStateSentAt >= 42) {
      this.lastStateSentAt = nowMs;
      this.wsSend({
        type: 'player_state',
        state: {
          x: Number(lp.x.toFixed(2)),
          y: Number(lp.y.toFixed(2)),
          z: Number(lp.z.toFixed(2)),
          vx: Number((lp.vx || 0).toFixed(2)),
          vy: Number((lp.vy || 0).toFixed(2)),
          vz: Number((lp.vz || 0).toFixed(2)),
          ground: lp.onGround !== false,
          yaw: Number(lp.yaw.toFixed(2)),
          pitch: Number(lp.pitch.toFixed(2)),
          crouch: lp.isCrouching,
          wep: lp.activeWeapon,
          skin: lp.skinId,
          reload: this.reloadEndsAt > nowMs
        }
      });
    }

    // 5. Bot AI Simulation (Authoritative on Host / Solo)
    if (this.isHost) {
      const allChars = this.getAllCharacters();
      const anyTHasC4 = allChars.some((c) => c.alive && c.team === 'T' && c.hasC4);

      for (const bot of this.bots) {
        if (!bot.alive) continue;
        const botInput = computeBotInput(
          bot,
          {
            world: this.world,
            allCharacters: allChars,
            activeSmokes: this.activeSmokes,
            bomb: this.bomb,
            droppedC4: this.droppedC4,
            anyTHasC4,
            tAttackTarget: this.tAttackTarget,
            botDifficulty: this.settings.botDifficulty,
            roundPhase: this.roundPhase
          },
          nowMs,
          dt
        );

        stepCharacterPhysics(bot, botInput, this.world, dt);

        // Bot Firing
        if (botInput.wantsFire) {
          const bw = WEAPONS[bot.activeWeapon] || WEAPONS.glock;
          if (nowMs >= (bot.ai.nextShotAt || 0)) {
            if (bw.magSize === 0 || (bot.ammo[bot.activeWeapon] ?? 1) > 0) {
              if (bw.magSize > 0) bot.ammo[bot.activeWeapon] -= 1;
              bot.ai.nextShotAt = nowMs + Math.max(105, 60000 / bw.rpm) + (4 - this.settings.botDifficulty) * 35;
              this.executeCharacterShot(bot, bot.activeWeapon, false);
            }
          }
        }

        // Bot C4 Planting
        if (botInput.wantsPlant) {
          const site = this.isInsideBombsite(bot);
          if (site) {
            bot.ai.plantTimer = (bot.ai.plantTimer || 0) + dt;
            if (bot.ai.plantTimer >= 3.2) {
              bot.ai.plantTimer = 0;
              this.triggerBombPlanted(bot, site);
            }
          }
        } else {
          bot.ai.plantTimer = 0;
        }

        // Bot C4 Defusing
        if (botInput.wantsDefuse) {
          const need = bot.hasDefuser ? 5.0 : 10.0;
          bot.ai.defuseTimer = (bot.ai.defuseTimer || 0) + dt;
          if (bot.ai.defuseTimer >= need) {
            bot.ai.defuseTimer = 0;
            this.triggerBombDefused(bot);
          }
        } else {
          bot.ai.defuseTimer = 0;
        }
      }

      this.sendHostWorldSnapshot(nowMs);
    } else {
      // Interpolate Bots on non-host Wi-Fi clients (estimate vx/vz so skeletal gait animations blend smoothly!)
      for (const bot of this.bots) {
        if (bot.targetX !== undefined) {
          const dx = bot.targetX - bot.x;
          const dz = bot.targetZ - bot.z;
          bot.vx = dx * 12;
          bot.vz = dz * 12;
          bot.x += dx * Math.min(1, dt * 15);
          bot.y += (bot.targetY - bot.y) * Math.min(1, dt * 15);
          bot.z += dz * Math.min(1, dt * 15);
        }
      }
    }

    // 6. Interpolate Remote Human Wi-Fi Teammates/Opponents & Update Rigged 3D Soldier Skeletons
    for (const [, rp] of this.remotePlayers) {
      if (rp.targetX !== undefined) {
        rp.x += (rp.targetX - rp.x) * Math.min(1, dt * 16);
        rp.y += (rp.targetY - rp.y) * Math.min(1, dt * 16);
        rp.z += (rp.targetZ - rp.z) * Math.min(1, dt * 16);
      }
    }

    const timeSec = nowMs * 0.001;
    const camPos = this.camera.position;
    const updateCharPose = (ch) => {
      const expectedSkin = resolveOperatorId(ch.team, ch.skinId);
      let mesh = this.characterMeshes.get(ch.id);
      if (!mesh || mesh.userData.team !== ch.team || mesh.userData.skinId !== expectedSkin) {
        if (mesh) this.scene.remove(mesh);
        mesh = createSoldierMesh(ch.team, expectedSkin);
        this.scene.add(mesh);
        this.characterMeshes.set(ch.id, mesh);
        this.scene.userData._reflHideVersion = (this.scene.userData._reflHideVersion || 0) + 1;
      }
      updateSoldierPose(mesh, ch, timeSec, dt, camPos);
    };
    for (const rp of this.remotePlayers.values()) updateCharPose(rp);
    for (let i = 0; i < this.bots.length; i++) updateCharPose(this.bots[i]);

    // 7. Update C4 Bomb, Projectiles, Smokes, Rain/Storm Clouds/Lightning/Volumetrics, Tracers & HUD
    this.updateBombLogic(nowMs, dt);
    this.updateProjectilesAndSmokes(nowMs, dt);
    this.updateVisualFx(nowMs, dt);
    updateDust2Atmosphere(this.world, this.camera, dt, timeSec, (intensity) => this.sound.playThunder(intensity));
    this.updateHUD(nowMs);

    this.renderFrame(timeSec);
    requestAnimationFrame((nt) => this.loop(nt));
  }

  escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c]));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.cs2Game = new CS2Dust2Game();
});
