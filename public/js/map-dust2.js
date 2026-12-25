// Classic Counter-Strike 1.2 (GoldSrc WAD Pixel-Crisp Graphics) — 100% Canonical de_dust2 Layout
// Reimagined with Futuristic Panoramic Glass Curtain-Wall Architecture, Cyber-Metropolis Skyline & Insane Wall Graffiti Murals

import * as THREE from '/vendor/three.module.js';

function createWadTexture(w, h, drawFn, repeatX = 1, repeatY = 1, transparent = false) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  // Authentic CS 1.2 / Half-Life GoldSrc crisp WAD texel filtering
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.generateMipmaps = true;
  return tex;
}

// Seeded deterministic PRNG so procedural WAD noise & wild graffiti look crisp and consistent
function makeRng(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawSpraySplatter(ctx, cx, cy, radius, color, count, rng, drips = true) {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.pow(rng(), 0.55) * radius;
    const px = Math.round(cx + Math.cos(a) * r);
    const py = Math.round(cy + Math.sin(a) * r);
    const sz = rng() > 0.78 ? 3 : (rng() > 0.35 ? 2 : 1);
    ctx.fillRect(px, py, sz, sz);
  }
  if (drips) {
    const numDrips = 3 + Math.floor(rng() * 5);
    for (let d = 0; d < numDrips; d++) {
      const dx = Math.round(cx + (rng() - 0.5) * radius * 1.3);
      const dy = Math.round(cy + (rng() - 0.2) * radius * 0.6);
      const len = Math.round(10 + rng() * 34);
      ctx.fillRect(dx, dy, 2, len);
      ctx.fillRect(dx - 1, dy + len, 4, 3);
    }
  }
}

export function createDust2Materials() {
  const rng = makeRng(10212);

  // 1. Futuristic Neo-Brutalist Titanium/Concrete WAD Panel (with GoldSrc bevel seams & baked lightmap gradient)
  const wallBase = createWadTexture(128, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#445063');
    grad.addColorStop(0.5, '#384355');
    grad.addColorStop(1, '#28313f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Pixelated GoldSrc concrete/alloy dither grain
    for (let i = 0; i < 1100; i++) {
      const x = Math.floor(rng() * w);
      const y = Math.floor(rng() * h);
      ctx.fillStyle = rng() > 0.5 ? 'rgba(200,225,255,0.09)' : 'rgba(10,14,22,0.16)';
      ctx.fillRect(x, y, 2, 2);
    }

    // Architectural modular panel seams (64x64 WAD brush look)
    ctx.strokeStyle = '#1a202b';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);
    ctx.beginPath();
    ctx.moveTo(0, 64); ctx.lineTo(w, 64);
    ctx.moveTo(64, 0); ctx.lineTo(64, 64);
    ctx.moveTo(32, 64); ctx.lineTo(32, h);
    ctx.moveTo(96, 64); ctx.lineTo(96, h);
    ctx.stroke();

    // GoldSrc highlight bevels
    ctx.fillStyle = 'rgba(165, 210, 255, 0.16)';
    ctx.fillRect(2, 2, w - 4, 2);
    ctx.fillRect(2, 66, w - 4, 2);

    // Glowing cyan/magenta micro-conduit strip along lower baseboard
    ctx.fillStyle = '#131922';
    ctx.fillRect(0, h - 16, w, 16);
    ctx.fillStyle = '#00e5ff';
    ctx.fillRect(0, h - 13, w, 2);
    ctx.fillStyle = '#ff2a85';
    for (let x = 8; x < w; x += 32) {
      ctx.fillRect(x, h - 9, 12, 3);
    }
  });

  // 2. Wild Graphic Wall Variant (Futuristic panel pre-splashed with crazy geometric wave graphics!)
  const wallGraphic = createWadTexture(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#2d3646';
    ctx.fillRect(0, 0, w, h);

    // Diagonal cyber-hazard & synthwave shards
    const palette = ['#00f0ff', '#ff1e8a', '#b8ff00', '#ff8800', '#7b2cff'];
    for (let i = 0; i < 22; i++) {
      ctx.fillStyle = palette[i % palette.length];
      ctx.beginPath();
      const x0 = Math.floor(rng() * w);
      const y0 = Math.floor(rng() * h);
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + Math.floor((rng() - 0.3) * 95), y0 + Math.floor((rng() - 0.5) * 70));
      ctx.lineTo(x0 + Math.floor((rng() - 0.5) * 70), y0 + Math.floor((rng() - 0.2) * 95));
      ctx.closePath();
      ctx.fill();
    }

    // Bold black GoldSrc comic/graffiti outlines & halftone grid
    ctx.strokeStyle = '#0e121a';
    ctx.lineWidth = 3;
    for (let x = -64; x < w + 64; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 42, h);
      ctx.stroke();
    }

    // Halftone pixel dots
    ctx.fillStyle = 'rgba(12, 16, 24, 0.42)';
    for (let y = 6; y < h; y += 12) {
      for (let x = 6; x < w; x += 12) {
        ctx.fillRect(x, y, 3, 3);
      }
    }

    // Framing steel ribs top & bottom
    ctx.fillStyle = '#1b222e';
    ctx.fillRect(0, 0, w, 10);
    ctx.fillRect(0, h - 12, w, 12);
    ctx.fillStyle = '#00f0ff';
    ctx.fillRect(0, 9, w, 2);
    ctx.fillStyle = '#ff1e8a';
    ctx.fillRect(0, h - 13, w, 2);
  });

  // 3. Panoramic Armored Glass Curtain-Wall Texture (Translucent CS 1.2 Sky-Glass with Titanium Mullions)
  const panoramicGlassTex = createWadTexture(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    // Translucent cyan-azure futuristic architectural glass tint
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, 'rgba(65, 195, 245, 0.42)');
    g.addColorStop(0.5, 'rgba(24, 118, 178, 0.30)');
    g.addColorStop(1, 'rgba(90, 225, 255, 0.46)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Classic GoldSrc diagonal pixel reflection streaks
    ctx.fillStyle = 'rgba(220, 250, 255, 0.34)';
    ctx.beginPath();
    ctx.moveTo(14, 0); ctx.lineTo(34, 0); ctx.lineTo(0, 34); ctx.lineTo(0, 14);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(76, 0); ctx.lineTo(90, 0); ctx.lineTo(0, 90); ctx.lineTo(0, 76);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 110, 210, 0.16)';
    ctx.beginPath();
    ctx.moveTo(w, 38); ctx.lineTo(w, 56); ctx.lineTo(56, h); ctx.lineTo(38, h);
    ctx.closePath();
    ctx.fill();

    // Titanium panoramic window mullions & structural corner brackets
    ctx.fillStyle = 'rgba(18, 25, 36, 0.94)';
    ctx.fillRect(0, 0, w, 6);
    ctx.fillRect(0, h - 6, w, 6);
    ctx.fillRect(0, 0, 6, h);
    ctx.fillRect(w - 6, 0, 6, h);
    // Thin inner transom bar
    ctx.fillStyle = 'rgba(28, 42, 58, 0.78)';
    ctx.fillRect(0, h - 34, w, 3);
    // Glowing cyan edge seal
    ctx.fillStyle = 'rgba(0, 240, 255, 0.65)';
    ctx.fillRect(6, 6, w - 12, 1);
    ctx.fillRect(6, h - 7, w - 12, 1);
  }, 1, 1, true);

  // 4. Futuristic Plaza Floor Tile (Crisp GoldSrc WAD Slate/Alloy Hex & Grid Pavers)
  const cyberFloor = createWadTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#525c6c';
    ctx.fillRect(0, 0, w, h);

    const step = 32;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#586375' : '#4b5565';
        ctx.fillRect(c * step + 1, r * step + 1, step - 2, step - 2);
        // Bevel highlight
        ctx.fillStyle = 'rgba(220,235,255,0.12)';
        ctx.fillRect(c * step + 1, r * step + 1, step - 2, 1);
        ctx.fillRect(c * step + 1, r * step + 1, 1, step - 2);
      }
    }

    // Dithered GoldSrc grit speckles
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(15,20,28,0.13)';
      ctx.fillRect(Math.floor(rng() * w), Math.floor(rng() * h), 2, 2);
    }

    // Subtle recessed expansion joints
    ctx.strokeStyle = '#29303c';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(i * step, 0); ctx.lineTo(i * step, h);
      ctx.moveTo(0, i * step); ctx.lineTo(w, i * step);
      ctx.stroke();
    }
  }, 24, 24);

  // 5. Elevated Catwalk / Bombsite Tech Deck Tile
  const deckTile = createWadTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#3d4859';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#202733';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.beginPath();
    ctx.moveTo(64, 0); ctx.lineTo(64, h);
    ctx.moveTo(0, 64); ctx.lineTo(w, 64);
    ctx.stroke();

    // Anti-slip GoldSrc diamond tread pixels
    ctx.fillStyle = 'rgba(180, 215, 250, 0.16)';
    for (let y = 8; y < h; y += 16) {
      for (let x = 8; x < w; x += 16) {
        ctx.fillRect(x, y, 4, 2);
        ctx.fillRect(x + 6, y + 6, 2, 4);
      }
    }
    // Warning yellow/amber edge stripe
    ctx.fillStyle = '#eab308';
    for (let x = 0; x < w; x += 16) {
      ctx.fillRect(x, 4, 8, 3);
    }
  }, 4, 4);

  // 6. Authentic CS 1.2 GoldSrc Wooden WAD Crate (128x128 crisp pixel art!)
  const woodCrate = createWadTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#b48246';
    ctx.fillRect(0, 0, w, h);

    // Horizontal wood planks + pixel grain
    for (let y = 0; y < h; y += 2) {
      if (rng() > 0.55) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255,220,165,0.12)' : 'rgba(85,50,18,0.16)';
        ctx.fillRect(0, y, w, 1);
      }
    }
    ctx.fillStyle = '#5c3a16';
    for (let i = 1; i < 5; i++) {
      ctx.fillRect(14, i * 25, w - 28, 2);
    }

    // Iconic Half-Life / CS 1.2 diagonal cross brace & thick bevelled outer frame
    ctx.strokeStyle = '#8b5d2b';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, w - 14, h - 14);
    ctx.beginPath();
    ctx.moveTo(12, 12);
    ctx.lineTo(w - 12, h - 12);
    ctx.stroke();

    // Dark pixel outline around frame (classic WAD look)
    ctx.strokeStyle = '#3d240d';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);
    ctx.strokeRect(14, 14, w - 28, h - 28);

    // Corner metal brackets + stencil
    ctx.fillStyle = '#2d3136';
    for (const [cx, cy] of [[2, 2], [w - 14, 2], [2, h - 14], [w - 14, h - 14]]) {
      ctx.fillRect(cx, cy, 12, 12);
      ctx.fillStyle = '#9aa3ad';
      ctx.fillRect(cx + 4, cy + 4, 3, 3);
      ctx.fillStyle = '#2d3136';
    }
    ctx.fillStyle = 'rgba(35, 18, 6, 0.78)';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('CS1.2-WAD', 20, h - 20);
  });

  // 7. Classic CS 1.2 Olive Military WAD Crate (Bombsite A/B & Xbox)
  const metalCrate = createWadTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#4c5c43';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#394632';
    for (let y = 18; y < h - 18; y += 14) {
      ctx.fillRect(16, y, w - 32, 7);
    }
    ctx.strokeStyle = '#2b3625';
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.strokeStyle = '#192015';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);
    // Classic yellow hazard stencil bar
    ctx.fillStyle = '#e5b83b';
    ctx.fillRect(18, 18, 36, 9);
    ctx.fillStyle = '#1c2218';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('C4-HZ', 20, 26);
  });

  // 8. Futuristic Neo-Brutalist Titanium Blast Door WAD Panel (Crisp CS 1.2 GoldSrc Pixel Art)
  const dustDoor = createWadTexture(128, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#4f5b6e');
    grad.addColorStop(0.5, '#3e4859');
    grad.addColorStop(1, '#2f3746');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Pixelated GoldSrc titanium dither grain
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = rng() > 0.5 ? 'rgba(205,230,255,0.08)' : 'rgba(10,14,22,0.16)';
      ctx.fillRect(Math.floor(rng() * w), Math.floor(rng() * h), 2, 1);
    }

    // Recessed upper & lower armored tactical bays
    ctx.fillStyle = '#343e4d';
    ctx.fillRect(10, 10, w - 20, 46);
    ctx.fillRect(10, 72, w - 20, 46);

    ctx.strokeStyle = '#181e28';
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, w - 20, 46);
    ctx.strokeRect(10, 72, w - 20, 46);

    // Crisp GoldSrc WAD bevel highlights
    ctx.strokeStyle = 'rgba(185, 225, 255, 0.26)';
    ctx.lineWidth = 1;
    ctx.strokeRect(12, 12, w - 24, 42);
    ctx.strokeRect(12, 74, w - 24, 42);

    // Central horizontal reinforcement rib + cyber micro-conduit
    ctx.fillStyle = '#1e2531';
    ctx.fillRect(4, 60, w - 8, 8);
    ctx.fillStyle = 'rgba(0, 240, 255, 0.45)';
    ctx.fillRect(8, 63, w - 16, 2);

    // Pixel hex bolts at armor bay corners
    ctx.fillStyle = '#9aa8ba';
    for (const bx of [16, w - 19]) {
      for (const by of [16, 48, 78, 110]) {
        ctx.fillRect(bx, by, 3, 3);
      }
    }

    ctx.strokeStyle = '#141922';
    ctx.lineWidth = 3;
    ctx.strokeRect(1, 1, w - 2, h - 2);
  });

  // 8b. Matte Dark Titanium Portal Frame WAD Texture
  const doorFrameTex = createWadTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#29313e';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#171c25';
    for (let y = 16; y < h; y += 32) {
      ctx.fillRect(0, y, w, 3);
    }
    ctx.strokeStyle = 'rgba(180, 215, 250, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#7e8ea3';
    for (let y = 8; y < h; y += 32) {
      ctx.fillRect(8, y, 5, 3);
      ctx.fillRect(w - 13, y, 5, 3);
    }
  });

  // 8c. Translucent Cyber Holographic Scanline & Chevron Energy Curtain WAD Texture
  const holoCurtainTex = createWadTexture(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(0, 240, 255, 0.62)');
    g.addColorStop(0.22, 'rgba(0, 240, 255, 0.16)');
    g.addColorStop(0.5, 'rgba(0, 240, 255, 0.06)');
    g.addColorStop(0.78, 'rgba(0, 240, 255, 0.16)');
    g.addColorStop(1, 'rgba(0, 240, 255, 0.62)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Crisp GoldSrc horizontal scanlines
    ctx.fillStyle = 'rgba(150, 252, 255, 0.34)';
    for (let y = 0; y < h; y += 4) {
      ctx.fillRect(0, y, w, 1);
    }

    // Holographic chevron grid lines
    ctx.strokeStyle = 'rgba(0, 245, 255, 0.38)';
    ctx.lineWidth = 1.5;
    for (let y = -h; y < h * 2; y += 20) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w * 0.5, y + 14);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }, 1, 1, true);

  // 9. Dark Tunnel Structural Ribbed Concrete
  const tunnelStone = createWadTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#2a3240';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1b212b';
    for (let y = 0; y < h; y += 16) {
      ctx.fillRect(0, y, w, 3);
    }
    ctx.fillStyle = '#00d9ff';
    ctx.fillRect(0, 62, w, 2);
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(Math.floor(rng() * w), Math.floor(rng() * h), 2, 2);
    }
  }, 2, 2);

  return {
    wall: new THREE.MeshLambertMaterial({ map: wallBase }),
    wallGraphic: new THREE.MeshLambertMaterial({ map: wallGraphic }),
    trim: new THREE.MeshLambertMaterial({ color: 0x222b38 }),
    neonCyan: new THREE.MeshBasicMaterial({ color: 0x00f0ff }),
    neonMagenta: new THREE.MeshBasicMaterial({ color: 0xff1e8a }),
    neonLime: new THREE.MeshBasicMaterial({ color: 0xb8ff00 }),
    glass: new THREE.MeshPhongMaterial({
      map: panoramicGlassTex,
      transparent: true,
      opacity: 0.56,
      shininess: 95,
      specular: new THREE.Color(0x9beeff),
      side: THREE.DoubleSide,
      depthWrite: false
    }),
    floor: new THREE.MeshLambertMaterial({ map: cyberFloor }),
    tile: new THREE.MeshLambertMaterial({ map: deckTile }),
    crate: new THREE.MeshLambertMaterial({ map: woodCrate }),
    metalCrate: new THREE.MeshLambertMaterial({ map: metalCrate }),
    door: new THREE.MeshLambertMaterial({ map: dustDoor }),
    doorFrame: new THREE.MeshLambertMaterial({ map: doorFrameTex }),
    doorDarkTrim: new THREE.MeshLambertMaterial({ color: 0x1e2531 }),
    holoCurtainTex,
    tunnel: new THREE.MeshLambertMaterial({ map: tunnelStone }),
    blueCar: new THREE.MeshLambertMaterial({ color: 0x1e64b4 }),
    bombsiteDecal: new THREE.MeshBasicMaterial({
      color: 0xff2a55,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2
    })
  };
}

// =========================================================================
// PROCEDURAL INSANE WALL GRAFFITI & CYBER STREET-ART WAD MURALS (CS 1.2 PIXEL ART)
// =========================================================================
function createGraffitiMaterials() {
  const rng = makeRng(90912);
  const mkMural = (w, h, fn) => {
    const tex = createWadTexture(w, h, fn, 1, 1, true);
    return new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3
    });
  };

  // 1. Iconic GOOSE 1.2 Wildstyle Punk Mural
  const goose = mkMural(256, 160, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    drawSpraySplatter(ctx, 128, 82, 95, 'rgba(255, 20, 138, 0.72)', 520, rng, true);
    drawSpraySplatter(ctx, 90, 74, 70, 'rgba(0, 240, 255, 0.75)', 380, rng, true);
    drawSpraySplatter(ctx, 175, 86, 65, 'rgba(184, 255, 0, 0.72)', 340, rng, true);

    // Wildstyle jagged backing plate
    ctx.fillStyle = '#111520';
    ctx.beginPath();
    ctx.moveTo(14, 95); ctx.lineTo(38, 22); ctx.lineTo(126, 36);
    ctx.lineTo(222, 16); ctx.lineTo(244, 96); ctx.lineTo(205, 142);
    ctx.lineTo(44, 138); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Pixelated Punk Cyber-Goose silhouette on left
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(36, 66, 34, 24); // body
    ctx.fillRect(58, 38, 13, 34); // neck
    ctx.fillRect(54, 30, 24, 14); // head
    ctx.fillStyle = '#ff8800';
    ctx.fillRect(78, 34, 18, 8);  // beak
    ctx.fillStyle = '#ff1e8a';
    ctx.fillRect(58, 18, 14, 12); // mohawk!
    ctx.fillStyle = '#00f0ff';
    ctx.fillRect(64, 33, 10, 5);  // cyber visor

    // Bold Wildstyle "GOOSE" text
    ctx.font = '900 44px monospace';
    ctx.fillStyle = '#b8ff00';
    ctx.fillText('GOOSE', 98, 84);
    ctx.strokeStyle = '#ff1e8a';
    ctx.lineWidth = 2;
    ctx.strokeText('GOOSE', 96, 82);

    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = '#00f0ff';
    ctx.fillText('CS 1.2 // SECTOR A', 48, 120);
  });

  // 2. Bombsite A Explosive Wildstyle Mural
  const siteA = mkMural(256, 160, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    drawSpraySplatter(ctx, 128, 80, 96, 'rgba(255, 72, 0, 0.78)', 540, rng, true);
    drawSpraySplatter(ctx, 138, 76, 75, 'rgba(255, 230, 0, 0.72)', 380, rng, true);

    ctx.strokeStyle = '#11141c';
    ctx.lineWidth = 10;
    ctx.strokeRect(24, 20, w - 48, h - 40);
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 20, w - 48, h - 40);

    ctx.fillStyle = '#10141d';
    ctx.fillRect(30, 26, w - 60, h - 52);

    ctx.font = '900 66px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff2a55';
    ctx.fillText('[ A ]', 128, 96);
    ctx.strokeStyle = '#ffe600';
    ctx.lineWidth = 3;
    ctx.strokeText('[ A ]', 126, 94);

    ctx.font = 'bold 16px monospace';
    ctx.fillStyle = '#00f0ff';
    ctx.fillText('BOMB TARGET // PLANT', 128, 124);
  });

  // 3. Bombsite B Acid Vortex Mural
  const siteB = mkMural(256, 160, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    drawSpraySplatter(ctx, 128, 80, 98, 'rgba(155, 30, 255, 0.78)', 550, rng, true);
    drawSpraySplatter(ctx, 118, 84, 76, 'rgba(0, 245, 212, 0.75)', 400, rng, true);

    // Concentric cyber target rings
    for (const [r, col] of [[66, '#121622'], [58, '#ff1e8a'], [46, '#121622'], [38, '#b8ff00']]) {
      ctx.beginPath();
      ctx.arc(128, 78, r, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
    }

    ctx.font = '900 68px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#111520';
    ctx.fillText('B', 131, 103);
    ctx.fillStyle = '#00f0ff';
    ctx.fillText('B', 128, 100);

    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('RUSH B // NO STOP', 128, 148);
  });

  // 4. Cyber-Skull 1337 Krew Mural (Mid / Suicide / Tunnels)
  const cyberSkull = mkMural(256, 160, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    // Sunburst fractal rays
    const cx = 128;
    const cy = 78;
    const cols = ['#ff1e8a', '#00f0ff', '#ffe600', '#8b2cff'];
    for (let i = 0; i < 16; i++) {
      const a1 = (i / 16) * Math.PI * 2;
      const a2 = ((i + 0.55) / 16) * Math.PI * 2;
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a1) * 118, cy + Math.sin(a1) * 74);
      ctx.lineTo(cx + Math.cos(a2) * 118, cy + Math.sin(a2) * 74);
      ctx.closePath();
      ctx.fill();
    }
    drawSpraySplatter(ctx, cx, cy, 88, 'rgba(15, 19, 28, 0.55)', 360, rng, true);

    // Pixelated GoldSrc Cyber-Skull in center
    ctx.fillStyle = '#10141f';
    ctx.fillRect(88, 26, 80, 74);
    ctx.fillRect(100, 100, 56, 24);
    ctx.fillStyle = '#f0f6ff';
    ctx.fillRect(94, 32, 68, 62);
    ctx.fillRect(106, 94, 44, 22);
    // Glowing green CS 1.2 Leet shades!
    ctx.fillStyle = '#111622';
    ctx.fillRect(98, 52, 26, 16);
    ctx.fillRect(132, 52, 26, 16);
    ctx.fillStyle = '#39ff14';
    ctx.fillRect(102, 56, 18, 8);
    ctx.fillRect(136, 56, 18, 8);
    // Teeth bars
    ctx.fillStyle = '#111622';
    for (let tx = 112; tx <= 142; tx += 8) {
      ctx.fillRect(tx, 98, 4, 16);
    }

    ctx.font = '900 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe600';
    ctx.fillText('DE_DUST2 // 1337', 128, 146);
  });

  // 5. Wildstyle Acid Chrome Street-Art Piece ("HYPER STRIKE 1.2")
  const wildstyle = mkMural(320, 140, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    drawSpraySplatter(ctx, 85, 70, 70, 'rgba(0, 240, 255, 0.8)', 420, rng, true);
    drawSpraySplatter(ctx, 165, 68, 76, 'rgba(255, 30, 138, 0.82)', 450, rng, true);
    drawSpraySplatter(ctx, 245, 72, 68, 'rgba(184, 255, 0, 0.8)', 400, rng, true);

    // Jagged lightning bolts
    ctx.fillStyle = '#121622';
    ctx.beginPath();
    ctx.moveTo(12, 72); ctx.lineTo(58, 16); ctx.lineTo(148, 30);
    ctx.lineTo(205, 12); ctx.lineTo(308, 34); ctx.lineTo(286, 114);
    ctx.lineTo(176, 126); ctx.lineTo(42, 118); ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#b8ff00';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.font = '900 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#00f0ff';
    ctx.fillText('STRIKE 1.2', 162, 74);
    ctx.fillStyle = '#ff1e8a';
    ctx.fillText('STRIKE 1.2', 158, 70);

    ctx.font = 'bold 17px monospace';
    ctx.fillStyle = '#ffe600';
    ctx.fillText('>>> GLASS SKYLINE EDITION <<<', 160, 104);
  });

  // 6. Psychedelic Glitch Geometry & Tactical Arrows Mural
  const cyberArrows = mkMural(256, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    // Neon glitch blocks
    const cols = ['#00f0ff', '#ff1e8a', '#b8ff00', '#ff7700', '#9d4edd'];
    for (let i = 0; i < 28; i++) {
      ctx.fillStyle = cols[i % cols.length];
      ctx.fillRect(
        Math.floor(rng() * (w - 50)),
        Math.floor(rng() * (h - 18)),
        Math.floor(16 + rng() * 64),
        Math.floor(6 + rng() * 20)
      );
    }
    ctx.fillStyle = 'rgba(12, 16, 24, 0.84)';
    ctx.fillRect(18, 28, w - 36, 72);
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 28, w - 36, 72);

    // Bold chevrons
    ctx.font = '900 36px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#b8ff00';
    ctx.fillText('>> A / MID >>', 128, 76);
  });

  return { goose, siteA, siteB, cyberSkull, wildstyle, cyberArrows };
}

// =========================================================================
// BUILD 100% CANONICAL CS 1.2 DE_DUST2 + FUTURISTIC PANORAMIC GLASS WORLD
// =========================================================================
export function buildDust2Map(scene) {
  const mats = createDust2Materials();
  const graf = createGraffitiMaterials();
  const mapGroup = new THREE.Group();
  scene.add(mapGroup);

  const world = {
    defaultFloorY: -4.5,
    solids: [],
    ramps: [],
    doors: [],
    bombsites: {
      A: { name: 'A', minX: 22, maxX: 40, minZ: -44, maxZ: -28, y: 2.6, center: { x: 30.5, y: 2.6, z: -35.5 } },
      B: { name: 'B', minX: -43, maxX: -25, minZ: -43, maxZ: -27, y: 0.0, center: { x: -34.0, y: 0.0, z: -35.0 } }
    },
    spawns: {
      // Canonical Elevated T-Spawn Balcony (y = +2.2m) facing North down Suicide!
      T: [
        { x: -1.5, y: 2.2, z: 42.5, yaw: 0 },
        { x: -6.5, y: 2.2, z: 43.0, yaw: 0 },
        { x: 3.5,  y: 2.2, z: 43.0, yaw: 0 },
        { x: -12.0, y: 2.2, z: 42.5, yaw: 0 },
        { x: 8.5,  y: 2.2, z: 42.5, yaw: 0 },
        { x: -17.5, y: 2.2, z: 44.0, yaw: 0 },
        { x: 12.0, y: 2.2, z: 44.0, yaw: 0 },
        { x: -4.0, y: 2.2, z: 46.2, yaw: 0 },
        { x: -22.0, y: 2.2, z: 43.0, yaw: 0 }
      ],
      // Canonical Sunken CT-Spawn Underpass (y = -1.6m) directly beneath Short A Skybridge!
      CT: [
        { x: 11.0, y: -1.6, z: -21.5, yaw: Math.PI * 0.5 },
        { x: 14.0, y: -1.6, z: -19.0, yaw: Math.PI * 0.5 },
        { x: 17.5, y: -1.6, z: -23.5, yaw: -Math.PI * 0.5 },
        { x: 18.8, y: -1.6, z: -19.5, yaw: -Math.PI * 0.5 },
        { x: 12.0, y: -1.6, z: -24.2, yaw: Math.PI * 0.5 },
        { x: 15.2, y: -1.6, z: -21.5, yaw: Math.PI * 0.5 },
        { x: 10.2, y: -1.6, z: -18.5, yaw: Math.PI * 0.5 },
        { x: 18.5, y: -1.6, z: -24.5, yaw: -Math.PI * 0.5 },
        { x: 15.0, y: -1.6, z: -24.8, yaw: 0 }
      ]
    },
    radarWalls: []
  };

  function addBox(minX, maxX, minY, maxY, minZ, maxZ, mat, tag = 'wall', opts = {}) {
    const w = maxX - minX;
    const h = maxY - minY;
    const d = maxZ - minZ;
    if (w <= 0 || h <= 0 || d <= 0) return null;

    let useMat = mat;
    if ((mat === mats.wall || mat === mats.wallGraphic || mat === mats.glass) && (w > 3.5 || d > 3.5 || h > 3.5)) {
      useMat = mat.clone();
      useMat.map = mat.map.clone();
      useMat.map.needsUpdate = true;
      const span = Math.max(w, d);
      const unitW = mat === mats.wallGraphic ? 8.0 : (mat === mats.glass ? 4.2 : 4.0);
      const unitH = mat === mats.glass ? 3.8 : 4.0;
      useMat.map.repeat.set(Math.max(1, Math.round(span / unitW)), Math.max(1, Math.round(h / unitH)));
    }

    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, useMat);
    mesh.position.set((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
    mesh.castShadow = !opts.noShadow && mat !== mats.glass;
    mesh.receiveShadow = mat !== mats.glass;
    mapGroup.add(mesh);

    if (!opts.visualOnly) {
      world.solids.push({
        minX, maxX, minY, maxY, minZ, maxZ, tag,
        noCollide: Boolean(opts.noCollide),
        noRaycast: Boolean(opts.noRaycast)
      });
    }

    if (opts.onRadar !== false && (tag === 'wall' || tag === 'glass_wall') && h >= 1.8 && minY <= 2.6) {
      world.radarWalls.push({ minX, maxX, minZ, maxZ });
    }
    return mesh;
  }

  // Builds a futuristic CS 1.2 panoramic wall: solid tactical concrete/graffiti base + armored panoramic glass upper facade + titanium mullions
  function addPanoramicWall(minX, maxX, baseY, waistY, topY, minZ, maxZ, opts = {}) {
    const baseMat = opts.graphicBase ? mats.wallGraphic : mats.wall;
    if (waistY > baseY) {
      addBox(minX, maxX, baseY, waistY, minZ, maxZ, baseMat, 'wall', { onRadar: opts.onRadar });
      // Neon sill accent strip right below the panoramic glass!
      addBox(minX - 0.03, maxX + 0.03, waistY - 0.10, waistY + 0.04, minZ - 0.03, maxZ + 0.03, opts.neonMat || mats.neonCyan, 'trim', { visualOnly: true, noShadow: true });
    }
    // Bulletproof panoramic glass upper section (solid collider so grenades/players stay in-bounds, while 100% see-through!)
    if (topY > waistY) {
      addBox(minX, maxX, waistY, topY, minZ, maxZ, mats.glass, 'glass_wall', {
        onRadar: waistY <= baseY && opts.onRadar !== false,
        noShadow: true
      });
      // Top titanium header beam
      addBox(minX - 0.05, maxX + 0.05, topY, topY + 0.35, minZ - 0.05, maxZ + 0.05, mats.trim, 'trim', { visualOnly: true });

      // Periodic vertical titanium structural mullions along the panoramic glass span
      const alongX = (maxX - minX) >= (maxZ - minZ);
      const span = alongX ? (maxX - minX) : (maxZ - minZ);
      const steps = Math.max(1, Math.floor(span / 7.5));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        if (alongX) {
          const mx = minX + t * (maxX - minX);
          addBox(mx - 0.16, mx + 0.16, baseY, topY + 0.35, minZ - 0.06, maxZ + 0.06, mats.trim, 'trim', { visualOnly: true });
        } else {
          const mz = minZ + t * (maxZ - minZ);
          addBox(minX - 0.06, maxX + 0.06, baseY, topY + 0.35, mz - 0.16, mz + 0.16, mats.trim, 'trim', { visualOnly: true });
        }
      }
    }
  }

  function addRamp(minX, maxX, minZ, maxZ, yAtMin, yAtMax, axis, mat, addStairSteps = false) {
    world.ramps.push({ minX, maxX, minZ, maxZ, yAtMin, yAtMax, axis });

    const baseY = Math.min(yAtMin, yAtMax) - 0.45;
    const shapeGeo = new THREE.BufferGeometry();
    const y00 = yAtMin;
    const y10 = axis === 'x' ? yAtMax : yAtMin;
    const y11 = yAtMax;
    const y01 = axis === 'x' ? yAtMin : yAtMax;

    const pos = [
      // Top sloped surface
      minX, y00, minZ,  minX, y01, maxZ,  maxX, y11, maxZ,
      minX, y00, minZ,  maxX, y11, maxZ,  maxX, y10, minZ,
      // West side
      minX, baseY, minZ, minX, baseY, maxZ, minX, y01, maxZ,
      minX, baseY, minZ, minX, y01, maxZ,   minX, y00, minZ,
      // East side
      maxX, baseY, maxZ, maxX, baseY, minZ, maxX, y10, minZ,
      maxX, baseY, maxZ, maxX, y10, minZ,   maxX, y11, maxZ,
      // North side
      minX, baseY, minZ, maxX, y10, minZ,   maxX, baseY, minZ,
      minX, baseY, minZ, minX, y00, minZ,   maxX, y10, minZ,
      // South side
      minX, baseY, maxZ, maxX, baseY, maxZ, maxX, y11, maxZ,
      minX, baseY, maxZ, maxX, y11, maxZ,   minX, y01, maxZ
    ];
    shapeGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    shapeGeo.computeVertexNormals();
    const uvs = [];
    for (let i = 0; i < pos.length; i += 3) {
      uvs.push(pos[i] * 0.25, pos[i + 2] * 0.25);
    }
    shapeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    const mesh = new THREE.Mesh(shapeGeo, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    mapGroup.add(mesh);

    // Optional visual GoldSrc 3D stair steps on top of smooth physics ramp (for Short A Stairs & Tunnel Stairs!)
    if (addStairSteps) {
      const steps = 8;
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps;
        const t1 = (i + 1) / steps;
        const sy = Math.min(yAtMin, yAtMax) + ((i + 0.5) / steps) * Math.abs(yAtMax - yAtMin);
        if (axis === 'z') {
          const z0 = minZ + t0 * (maxZ - minZ);
          const z1 = minZ + t1 * (maxZ - minZ);
          const stepY = yAtMin + ((t0 + t1) * 0.5) * (yAtMax - yAtMin);
          addBox(minX + 0.04, maxX - 0.04, stepY - 0.14, stepY + 0.03, z0, z1, mats.tile, 'stair_vis', { visualOnly: true, noShadow: true });
        } else {
          const x0 = minX + t0 * (maxX - minX);
          const x1 = minX + t1 * (maxX - minX);
          const stepY = yAtMin + ((t0 + t1) * 0.5) * (yAtMax - yAtMin);
          addBox(x0, x1, stepY - 0.14, stepY + 0.03, minZ + 0.04, maxZ - 0.04, mats.tile, 'stair_vis', { visualOnly: true, noShadow: true });
        }
        void sy;
      }
    }
  }

  function sampleGroundAtWorldXZ(wx, wz, fallbackY) {
    let gy = fallbackY;
    for (const ramp of world.ramps) {
      if (wx >= ramp.minX && wx <= ramp.maxX && wz >= ramp.minZ && wz <= ramp.maxZ) {
        const t = ramp.axis === 'x'
          ? (wx - ramp.minX) / Math.max(0.001, ramp.maxX - ramp.minX)
          : (wz - ramp.minZ) / Math.max(0.001, ramp.maxZ - ramp.minZ);
        const clamped = Math.max(0, Math.min(1, t));
        gy = ramp.yAtMin + (ramp.yAtMax - ramp.yAtMin) * clamped;
      }
    }
    return gy;
  }

  function addDoubleDoors(cx, cz, floorY, rotY, opts = {}) {
    const openingWidth = typeof opts === 'object' ? (opts.openingWidth || 6.0) : 6.0;
    const openingHeight = typeof opts === 'object' ? (opts.openingHeight || 3.45) : 3.45;
    const wallDepth = typeof opts === 'object' ? (opts.wallDepth || 1.4) : 1.4;
    const doorId = typeof opts === 'object' && opts.id ? opts.id : `door_${world.doors.length + 1}`;

    const jambW = 0.48;
    const headerH = 0.34;
    const frameDepth = wallDepth + 0.16;
    const clearWidth = openingWidth - jambW * 2; // ~4.84m - 5.54m wide clear passage!
    const clearHeight = openingHeight - headerH;
    const leafW = clearWidth * 0.5 + 0.04;
    const leafH = clearHeight + 0.04;
    const leafT = 0.30;
    const maxSlide = clearWidth * 0.5 - 0.04;

    const doorGroup = new THREE.Group();
    doorGroup.position.set(cx, floorY, cz);
    doorGroup.rotation.y = rotY;
    mapGroup.add(doorGroup);

    // Per-door dynamic LED & hologram materials (Amber standby -> Neon Cyan active)
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xff9c2a });
    const ledGlowMat = new THREE.MeshBasicMaterial({
      color: 0xff9c2a,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const holoTex = mats.holoCurtainTex.clone();
    holoTex.needsUpdate = true;
    holoTex.wrapS = THREE.RepeatWrapping;
    holoTex.wrapT = THREE.RepeatWrapping;
    const holoCurtainMat = new THREE.MeshBasicMaterial({
      map: holoTex,
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const jambHoloMat = new THREE.MeshBasicMaterial({
      map: holoTex,
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const scanBeamMat = new THREE.MeshBasicMaterial({
      color: 0xa4fbff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const floorPulseMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    // 1. Fixed Neo-Brutalist Titanium Portal Frame (Jambs, Clamps, Header & Threshold)
    for (const side of [-1, 1]) {
      const jx = side * (openingWidth * 0.5 - jambW * 0.5);
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(jambW, openingHeight, frameDepth), mats.doorFrame);
      jamb.position.set(jx, openingHeight * 0.5, 0);
      jamb.castShadow = true;
      jamb.receiveShadow = true;
      doorGroup.add(jamb);

      // Industrial wall-anchor clamps wrapping the archway (visible from both sides)
      for (const cy of [0.58, openingHeight * 0.5, openingHeight - 0.56]) {
        const clamp = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.24, frameDepth + 0.08),
          mats.doorDarkTrim
        );
        clamp.position.set(side * (openingWidth * 0.5 + 0.04), cy, 0);
        doorGroup.add(clamp);
      }

      // Upper 45-degree armored corner gussets
      const gusset = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.42, frameDepth - 0.04),
        mats.doorDarkTrim
      );
      gusset.position.set(side * (clearWidth * 0.5 - 0.08), clearHeight - 0.08, 0);
      gusset.rotation.z = Math.PI * 0.25;
      doorGroup.add(gusset);

      // Static AABB collider for each titanium side jamb so closed leaves seal 100% flush
      const jambSolid = { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0, tag: 'wall' };
      setDoorSolidFromLocalBox(
        jambSolid, cx, floorY, cz, rotY,
        jx - jambW * 0.5, jx + jambW * 0.5,
        0, openingHeight,
        -frameDepth * 0.5, frameDepth * 0.5
      );
      world.solids.push(jambSolid);
    }

    // Top Titanium Header Beam
    const header = new THREE.Mesh(
      new THREE.BoxGeometry(openingWidth + 0.24, headerH, frameDepth + 0.06),
      mats.doorFrame
    );
    header.position.set(0, openingHeight - headerH * 0.5, 0);
    header.castShadow = true;
    header.receiveShadow = true;
    doorGroup.add(header);

    // Threshold metallic track plate flush with floor
    const threshold = new THREE.Mesh(
      new THREE.BoxGeometry(clearWidth + 0.2, 0.026, 0.48),
      mats.doorDarkTrim
    );
    threshold.position.set(0, 0.013, 0);
    threshold.receiveShadow = true;
    doorGroup.add(threshold);

    // 2. Dual-Sided Overhead & Floor Proximity Sensors (Mounted on BOTH front +Z and back -Z sides!)
    const floorPulses = [];
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const sensorDist = wallDepth * 0.5 + 0.68;
    const sensorSpan = clearWidth * 0.74;
    const segCount = 7;
    const segW = sensorSpan / segCount;

    for (const faceDir of [-1, 1]) {
      // Overhead sensor pod + LED bar + additive halo on BOTH faces of the header
      const podZ = faceDir * (frameDepth * 0.5 + 0.055);
      const pod = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 0.10), mats.doorDarkTrim);
      pod.position.set(0, openingHeight - headerH * 0.5, podZ);
      doorGroup.add(pod);

      const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.078, 0.03), ledMat);
      topBar.position.set(0, openingHeight - headerH * 0.5, podZ + faceDir * 0.048);
      doorGroup.add(topBar);

      const topHalo = new THREE.Mesh(new THREE.PlaneGeometry(2.25, 0.32), ledGlowMat);
      topHalo.position.set(0, openingHeight - headerH * 0.5, podZ + faceDir * 0.068);
      if (faceDir < 0) topHalo.rotation.y = Math.PI;
      doorGroup.add(topHalo);

      // Continuous slope-hugging Floor Proximity Sensor Bar on BOTH sides of the doorway!
      const stripZ = faceDir * sensorDist;
      for (let i = 0; i < segCount; i++) {
        const x0 = -sensorSpan * 0.5 + i * segW;
        const x1 = x0 + segW;
        const xm = (x0 + x1) * 0.5;
        const y0 = sampleGroundAtWorldXZ(cx + cosR * x0 + sinR * stripZ, cz - sinR * x0 + cosR * stripZ, floorY) - floorY;
        const y1 = sampleGroundAtWorldXZ(cx + cosR * x1 + sinR * stripZ, cz - sinR * x1 + cosR * stripZ, floorY) - floorY;
        const ym = (y0 + y1) * 0.5;
        const dy = y1 - y0;
        const segLen = Math.hypot(segW, dy);
        const tiltZ = Math.atan2(dy, segW);

        const bezel = new THREE.Mesh(
          new THREE.BoxGeometry(segLen + 0.012, 0.022, 0.18),
          mats.doorDarkTrim
        );
        bezel.position.set(xm, ym + 0.011, stripZ);
        bezel.rotation.z = tiltZ;
        doorGroup.add(bezel);

        const stripLed = new THREE.Mesh(
          new THREE.BoxGeometry(segLen + 0.008, 0.028, 0.072),
          ledMat
        );
        stripLed.position.set(xm, ym + 0.015, stripZ);
        stripLed.rotation.z = tiltZ;
        doorGroup.add(stripLed);
      }

      // Expanding floor proximity scan pulse plane on each side
      const centerWx = cx + sinR * stripZ;
      const centerWz = cz + cosR * stripZ;
      const centerLocalY = sampleGroundAtWorldXZ(centerWx, centerWz, floorY) - floorY;
      const pulsePlane = new THREE.Mesh(new THREE.PlaneGeometry(sensorSpan * 1.05, 0.40), floorPulseMat);
      pulsePlane.rotation.x = -Math.PI * 0.5;
      pulsePlane.position.set(0, centerLocalY + 0.032, stripZ);
      doorGroup.add(pulsePlane);
      floorPulses.push({ mesh: pulsePlane, baseZ: stripZ, faceDir });
    }

    // 3. Sliding Interlocking Chevron Armored Leaves (Left & Right)
    const createDoorLeaf = (side) => {
      const leafGroup = new THREE.Group();
      const baseX = side * (clearWidth * 0.25);
      leafGroup.position.set(baseX, 0, 0);

      // Main armored titanium WAD slab
      const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, leafT), mats.door);
      bodyMesh.position.set(side * 0.02, leafH * 0.5, 0);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      leafGroup.add(bodyMesh);

      // Inner vertical leading-edge dark titanium seal bar
      const seamLocalX = -side * (clearWidth * 0.25);
      const edgeTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, leafH - 0.04, leafT + 0.03),
        mats.doorDarkTrim
      );
      edgeTrim.position.set(seamLocalX + side * 0.055, leafH * 0.5, 0);
      leafGroup.add(edgeTrim);

      // Glowing seam edge strip visible inside the portal when door opens
      const edgeLed = new THREE.Mesh(
        new THREE.BoxGeometry(0.028, leafH * 0.84, 0.15),
        ledMat
      );
      edgeLed.position.set(seamLocalX + side * 0.005, leafH * 0.5, 0);
      leafGroup.add(edgeLed);

      // Sculpted Interlocking Chevron / Hexagon Lock Housing & Vertical LED Bars on BOTH faces (+Z & -Z)
      const lockCenterY = leafH * 0.5;
      for (const faceDir of [-1, 1]) {
        const fz = faceDir * (leafT * 0.5 + 0.028);

        const hexHalf = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.78, 0.055),
          mats.doorDarkTrim
        );
        hexHalf.position.set(seamLocalX + side * 0.22, lockCenterY, fz);
        leafGroup.add(hexHalf);

        if (side === 1) {
          const tongue = new THREE.Mesh(
            new THREE.BoxGeometry(0.24, 0.44, 0.07),
            mats.doorFrame
          );
          tongue.position.set(seamLocalX + 0.02, lockCenterY, fz + faceDir * 0.008);
          tongue.rotation.z = Math.PI * 0.25;
          leafGroup.add(tongue);
        } else {
          for (const dy of [-0.34, 0.34]) {
            const jaw = new THREE.Mesh(
              new THREE.BoxGeometry(0.28, 0.14, 0.068),
              mats.doorFrame
            );
            jaw.position.set(seamLocalX - 0.14, lockCenterY + dy, fz + faceDir * 0.006);
            leafGroup.add(jaw);
          }
        }

        // Upper & Lower Vertical Glowing LED Lock Strips flanking the center seam
        for (const barY of [lockCenterY + 0.78, lockCenterY - 0.78]) {
          const vLed = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.54, 0.026), ledMat);
          vLed.position.set(seamLocalX + side * 0.13, barY, fz + faceDir * 0.022);
          leafGroup.add(vLed);

          const vHalo = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.70), ledGlowMat);
          vHalo.position.set(seamLocalX + side * 0.13, barY, fz + faceDir * 0.036);
          if (faceDir < 0) vHalo.rotation.y = Math.PI;
          leafGroup.add(vHalo);
        }
      }

      doorGroup.add(leafGroup);
      return { group: leafGroup, baseX };
    };

    const leftLeaf = createDoorLeaf(-1);
    const rightLeaf = createDoorLeaf(1);

    // 4. Futuristic Holographic Energy Curtain, Laser Unlock Scan Beams & Inner Jamb Holograms
    const holoCurtain = new THREE.Mesh(
      new THREE.PlaneGeometry(clearWidth, clearHeight),
      holoCurtainMat
    );
    holoCurtain.position.set(0, clearHeight * 0.5, 0);
    holoCurtain.visible = false;
    doorGroup.add(holoCurtain);

    const scanBeamUp = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.058, leafT + 0.20),
      scanBeamMat
    );
    const scanBeamDown = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.058, leafT + 0.20),
      scanBeamMat
    );
    scanBeamUp.visible = false;
    scanBeamDown.visible = false;
    doorGroup.add(scanBeamUp, scanBeamDown);

    const jambHolos = [];
    for (const side of [-1, 1]) {
      const jh = new THREE.Mesh(new THREE.PlaneGeometry(0.40, clearHeight * 0.86), jambHoloMat);
      jh.position.set(side * (clearWidth * 0.5 - 0.20), clearHeight * 0.5, 0);
      jh.visible = false;
      doorGroup.add(jh);
      jambHolos.push(jh);
    }

    // 5. Dynamic AABB Colliders in world.solids for Left & Right Sliding Leaves
    const leftSolid = { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0, tag: 'door' };
    const rightSolid = { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0, tag: 'door' };
    world.solids.push(leftSolid, rightSolid);

    const doorObj = {
      id: doorId,
      cx,
      cz,
      floorY,
      rotY,
      openingWidth,
      openingHeight,
      clearWidth,
      clearHeight,
      leafW,
      leafH,
      leafT,
      maxSlide,
      openProgress: 0,
      easedOpen: 0,
      targetOpen: 0,
      holdTimer: 0,
      lightMix: 0,
      scanTimer: 0,
      isTriggered: false,
      wasMovingOpen: false,
      wasMovingClose: false,
      leftLeaf,
      rightLeaf,
      leftSolid,
      rightSolid,
      ledMat,
      ledGlowMat,
      holoTex,
      holoCurtain,
      holoCurtainMat,
      scanBeamUp,
      scanBeamDown,
      scanBeamMat,
      jambHolos,
      jambHoloMat,
      floorPulses,
      floorPulseMat
    };

    syncDoorPoseAndColliders(doorObj, 0);
    world.doors.push(doorObj);
    return doorObj;
  }

  function addWallMural(x, y, z, w, h, rotY, mat) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    mapGroup.add(m);
  }

  // =========================================================================
  // 1. EXACT 7-STRIP BASE GROUND PARTITION (ZERO GAPS, 3 SUNKEN ZONES)
  //    Sunken 1: CT Spawn Underpass x[3.5, 25.5], z[-27, -16], y = -1.60m
  //    Sunken 2: Lower B Tunnels    x[-25, -8],   z[-4.5, 4.5], y = -0.50m
  //    Sunken 3: Pit ("Яма")        x[36, 46],    z[8, 28],     y = -2.10m
  // =========================================================================
  addBox(-52, 52,   -2.8, 0.0, -52.0, -27.0, mats.floor, 'floor', { onRadar: false, noShadow: true });
  addBox(-52, 3.5,  -2.8, 0.0, -27.0, -16.0, mats.floor, 'floor', { onRadar: false, noShadow: true });
  addBox(25.5, 52,  -2.8, 0.0, -27.0, -16.0, mats.floor, 'floor', { onRadar: false, noShadow: true });
  addBox(-52, 52,   -2.8, 0.0, -16.0, -4.5,  mats.floor, 'floor', { onRadar: false, noShadow: true });
  addBox(-52, -25,  -2.8, 0.0, -4.5,  4.5,   mats.floor, 'floor', { onRadar: false, noShadow: true });
  addBox(-8, 52,    -2.8, 0.0, -4.5,  4.5,   mats.floor, 'floor', { onRadar: false, noShadow: true });
  addBox(-52, 52,   -2.8, 0.0, 4.5,   8.0,   mats.floor, 'floor', { onRadar: false, noShadow: true });
  addBox(-52, 36,   -2.8, 0.0, 8.0,   28.0,  mats.floor, 'floor', { onRadar: false, noShadow: true });
  addBox(46, 52,    -2.8, 0.0, 8.0,   28.0,  mats.floor, 'floor', { onRadar: false, noShadow: true });
  addBox(-52, 52,   -2.8, 0.0, 28.0,  52.0,  mats.floor, 'floor', { onRadar: false, noShadow: true });

  // Sunken Floor 1: CT Spawn Underpass ("База КТ") y = -1.60m + East/West Ramps
  addBox(3.5, 25.5, -3.5, -1.60, -27.0, -16.0, mats.tile, 'floor', { onRadar: false, noShadow: true });
  addRamp(3.5, 9.5,   -26.8, -16.2, 0.0, -1.60, 'x', mats.tile);   // CT Mid -> CT Spawn West Ramp
  addRamp(19.5, 25.5, -26.8, -16.2, -1.60, 0.0, 'x', mats.tile);   // CT Spawn -> CT Cross East Ramp
  // Low retaining curbs framing CT Spawn Underpass North & South edges
  addBox(3.5, 25.5, -1.60, 0.25, -16.3, -15.8, mats.trim, 'wall', { onRadar: false });
  addBox(3.5, 21.5, -1.60, 0.25, -27.2, -26.7, mats.trim, 'wall', { onRadar: false });

  // Sunken Floor 2: Lower B Tunnels ("Тёмка / Нижний туннель") y = -0.50m
  addBox(-25.0, -8.0, -3.2, -0.50, -4.5, 4.5, mats.tile, 'floor', { onRadar: false, noShadow: true });
  addRamp(-25.0, -18.0, -4.2, 4.2, 1.10, -0.50, 'x', mats.tile, true); // Upper B -> Lower B Staircase!
  addRamp(-11.5, -8.0,  -3.6, 3.6, -0.50, 0.0,  'x', mats.tile);       // Lower B -> Mid Exit Ramp!

  // Sunken Floor 3: Pit ("Яма") at Long A South-East y = -2.10m
  addBox(36.0, 46.5, -3.8, -2.10, 8.0, 28.0, mats.floor, 'floor', { onRadar: false, noShadow: true });
  addRamp(36.2, 45.8, 8.0, 17.5, 0.0, -2.10, 'z', mats.floor); // Long A -> Pit Slope!

  // =========================================================================
  // 2. OUTER PANORAMIC GLASS PERIMETER CURTAIN WALLS (LOOKING INTO CYBER CITY!)
  // =========================================================================
  // South Panoramic Glass Wall behind T-Spawn Balcony (floor-to-ceiling glass from y=2.9m to y=10.5m!)
  addPanoramicWall(-50, 50, -2.0, 2.9, 10.5, 49.2, 50.6, { neonMat: mats.neonMagenta });
  // North Panoramic Glass Wall behind A-Site, CT-Mid & B-Site
  addPanoramicWall(-50, 50, -2.0, 3.2, 10.5, -50.6, -48.5, { graphicBase: true, neonMat: mats.neonCyan });
  // West Panoramic Glass Wall along B-Site & Upper B Tunnels (huge glass windows starting at y=1.8m!)
  addPanoramicWall(-50.6, -48.5, -2.0, 1.85, 10.5, -49.0, 49.5, { neonMat: mats.neonLime });
  // East Panoramic Glass Wall along Long A, Pit & A-Site (panoramic boulevard windows starting at y=1.9m!)
  addPanoramicWall(48.5, 50.6, -2.5, 1.95, 10.5, -49.0, 49.5, { graphicBase: true, neonMat: mats.neonCyan });

  // =========================================================================
  // 3. CANONICAL T-SPAWN ELEVATED BALCONY (+2.2m), SUICIDE, T-RAMP & T-WEST
  // =========================================================================
  // Main T-Spawn Balcony Platform: x[-34, +14], z[+37, +49.2], y = +2.20m
  addBox(-34.0, 14.0, 0.0, 2.20, 37.0, 49.2, mats.tile, 'floor', { onRadar: false });
  // Panoramic glass safety parapet along T-Spawn front balcony (leaving Suicide & West ramp open!)
  addBox(-26.0, -4.8, 2.20, 3.25, 36.7, 37.1, mats.glass, 'glass_rail', { onRadar: false, noShadow: true });
  addBox(1.8, 13.8,   2.20, 3.25, 36.7, 37.1, mats.glass, 'glass_rail', { onRadar: false, noShadow: true });

  // SUICIDE ("Суицид") Alley directly North of T-Spawn center (x[-4.5, +1.5]) — FULL AWP SIGHTLINE TO MID DOORS!
  addRamp(-4.5, 1.5, 29.0, 37.0, 0.50, 2.20, 'z', mats.tile);
  addBox(-4.5, 1.5, 0.0, 0.50, 22.0, 29.0, mats.tile, 'floor', { onRadar: false });
  addRamp(-4.5, 1.5, 18.5, 22.0, 0.0, 0.50, 'z', mats.tile);
  // Suicide side crate (classic CS 1.2 T-Sniper step/cover crate on Suicide East edge)
  addBox(0.1, 1.45, 0.50, 1.65, 25.2, 27.2, mats.crate, 'crate', { onRadar: false });

  // Building West of Suicide (separating T-Spawn/Suicide from Outside Tunnels): x[-29, -4.5], z[+21, +37]
  addPanoramicWall(-29.0, -4.5, 0.0, 3.4, 9.2, 21.0, 37.0, { graphicBase: true, neonMat: mats.neonMagenta });

  // Building East of Suicide (separating Suicide from T-Ramp, leaving Top-Mid <-> Outside Long connector at z[+19, +25]!):
  addPanoramicWall(1.5, 17.5, 0.0, 3.4, 9.2, 25.5, 37.0, { graphicBase: true, neonMat: mats.neonCyan });

  // T-RAMP (East of T-Spawn): slopes from x=+14 (y=+2.2m) down to Outside Long x=+25.5 (y=0.0m) across z[+37, +48.5]
  addRamp(14.0, 25.5, 37.0, 48.5, 2.20, 0.0, 'x', mats.tile);

  // T-WEST RAMP (West of T-Spawn): slopes from z=+37 (y=+2.2m) Northward down to Outside Tunnels z=+27 (y=+1.1m) across x[-48.5, -29.0]
  addBox(-48.5, -34.0, 0.0, 2.20, 37.0, 49.2, mats.tile, 'floor', { onRadar: false });
  addRamp(-48.5, -29.0, 27.0, 37.0, 1.10, 2.20, 'z', mats.tile);
  // Outside Tunnels Courtyard Floor: x[-48.5, -25.0], z[+18.0, +27.0], y = +1.10m
  addBox(-48.5, -25.0, 0.0, 1.10, 18.0, 27.0, mats.tile, 'floor', { onRadar: false });

  // =========================================================================
  // 4. LONG HOUSE ("Коробка"), LONG DOUBLE DOORS, PIT ("Яма") & LONG A
  // =========================================================================
  // Building block separating Catwalk/Top-Mid from Outside Long & Long House: x[+11.5, +20.0], z[+5.0, +19.5]
  addPanoramicWall(11.5, 20.0, 0.0, 3.6, 9.5, 5.0, 19.5, { graphicBase: true });

  // Long House ("Коробка") Chamber: x[+20.0, +35.8], z[+8.5, +22.5], floor y = 0.0m
  // South Wall of Long House (z = +22.5) with wide CS 1.2 archway at x[+23.0, +28.8]
  addPanoramicWall(20.0, 23.0, 0.0, 3.6, 7.8, 21.3, 22.8, {});
  addPanoramicWall(28.8, 48.5, 0.0, 3.6, 8.8, 27.8, 29.5, { graphicBase: true }); // South wall behind Pit!
  addPanoramicWall(28.8, 36.0, 0.0, 3.6, 7.8, 21.3, 22.8, {});
  addBox(23.0, 28.8, 3.8, 7.8, 21.3, 22.8, mats.wall, 'wall', { onRadar: false }); // South arch lintel

  // Interior CS 1.2 dogleg partial wall + wooden crate inside Long House
  addBox(20.0, 24.4, 0.0, 4.2, 14.2, 15.6, mats.wallGraphic, 'wall');
  addBox(32.0, 34.4, 0.0, 1.55, 16.5, 19.0, mats.crate, 'crate');

  // East Wall of Long House separating chamber from Pit Slope (x = +34.6..+36.0, z[+8.5, +22.8])
  addPanoramicWall(34.6, 36.0, -2.2, 3.6, 7.8, 8.5, 22.8, {});

  // North Exit of Long House onto Long A (z = +8.8) with ICONIC LONG DOUBLE DOORS at x = +28.5!
  addPanoramicWall(20.0, 25.4, 0.0, 3.6, 7.8, 8.2, 9.6, {});
  addPanoramicWall(31.6, 36.0, 0.0, 3.6, 7.8, 8.2, 9.6, {});
  addBox(25.4, 31.6, 3.45, 7.8, 8.2, 9.6, mats.wall, 'wall', { onRadar: false });
  addDoubleDoors(28.5, 8.9, 0.0, 0, {
    id: 'long_doors',
    openingWidth: 6.2,
    openingHeight: 3.45,
    wallDepth: 1.4
  });

  // Futuristic Panoramic Glass Skylight Roof over Long House!
  addBox(20.0, 35.8, 7.4, 7.8, 8.5, 22.6, mats.glass, 'ceiling', { onRadar: false, noShadow: true });

  // Central East Building separating Short A / CT Spawn from Long A: x[+21.5, +27.5], z[-15.5, +8.5]
  addPanoramicWall(21.5, 27.5, 0.0, 3.8, 10.0, -15.5, 8.5, { graphicBase: true, neonMat: mats.neonMagenta });

  // Iconic Blue Container at Long Doors Peek Corner (x[+25.5, +28.8], z[+1.5, +5.2])
  addBox(25.6, 28.8, 0.0, 2.25, 1.5, 5.2, mats.blueCar, 'crate');
  // Pit Cover Crates & Pit Side Plat Crate
  addBox(42.5, 45.5, -2.10, -0.45, 22.5, 25.5, mats.crate, 'crate');
  addBox(46.2, 48.3, 0.0, 1.45, 12.5, 15.0, mats.metalCrate, 'crate');
  // Classic CS 1.2 Long A East Crates / Cyber-Car Position (x[+44.0, +48.2], z[-10.5, -3.5])
  addBox(44.2, 48.2, 0.0, 1.15, -10.0, -3.5, mats.blueCar, 'car');
  addBox(44.6, 47.9, 1.15, 1.85, -8.4, -4.8, mats.glass, 'car_glass', { noShadow: true });
  addBox(45.2, 48.2, 0.0, 1.55, -13.2, -10.4, mats.crate, 'crate');

  // =========================================================================
  // 5. MIDDLE, TOP MID, CATWALK ("Парапет"), XBOX & TRUE ZIG-ZAG SHORT A ("Зига")
  // =========================================================================
  // West Wall of Middle (separating Mid from Upper/Lower B Tunnels, leaving Lower B exit open at z[-3.8, +3.8]!):
  addPanoramicWall(-10.5, -8.0, 0.0, 3.5, 9.2, 3.8, 21.0, { graphicBase: true });
  addPanoramicWall(-10.5, -8.0, 0.0, 3.5, 9.2, -12.5, -3.8, { graphicBase: true });

  // Top Mid Classic Crate (x[+1.6, +4.1], z[+15.5, +18.0])
  addBox(1.6, 4.1, 0.0, 1.45, 15.5, 18.0, mats.metalCrate, 'crate');

  // CATWALK ("Парапет / Лодочка") running open directly along the East edge of Middle!
  // South Catwalk Access Ramp from Top Mid (z=+17.5, y=0.0m -> z=+8.5, y=+1.65m) along x[+4.5, +11.5]
  addRamp(4.5, 11.5, 8.5, 17.5, 1.65, 0.0, 'z', mats.tile);
  // Catwalk Elevated Ledge overlooking Mid: x[+4.5, +11.5], z[-5.0, +8.5], top y = +1.65m
  addBox(4.5, 11.5, 0.0, 1.65, -5.0, 8.5, mats.tile, 'floor', { onRadar: false });

  // ICONIC XBOX CRATE in Middle right at Catwalk corner & Mid Doors (jump from Mid -> Xbox -> Catwalk!)
  addBox(1.6, 4.5, 0.0, 1.18, -6.2, -3.2, mats.metalCrate, 'crate');
  addBox(2.0, 4.3, 0.0, 0.58, -3.2, -1.7, mats.crate, 'crate', { onRadar: false }); // Smooth step crate

  // TRUE ZIG-ZAG SHORT A ("Зига") — 90° East Turn -> 90° North Climb up Short Stairs -> Bridge over CT Spawn!
  // 1) North blocker wall forcing the 90° East turn at end of Catwalk (z = -5.0 -> -12.0):
  addPanoramicWall(4.5, 13.5, 1.65, 4.6, 9.5, -15.8, -11.8, { graphicBase: true });
  // 2) Zig-Zag East Elbow Platform (x[+4.5, +21.5], z[-11.8, -5.0], top y = +1.65m)
  addBox(4.5, 21.5, 0.0, 1.65, -11.8, -5.0, mats.tile, 'floor', { onRadar: false });
  // Wall closing East side of Catwalk elbow (already bounded by x=+21.5 Long A divider!) & South elbow wall:
  addPanoramicWall(11.5, 21.5, 1.65, 4.8, 9.5, -5.0, 5.0, { graphicBase: true });
  // 3) SHORT A STAIRS ("Лестница на Зиге"): climbs Northward from z=-11.8 (y=+1.65m) to z=-16.0 (y=+2.60m) across x[+13.5, +21.5]!
  addRamp(13.5, 21.5, -16.0, -11.8, 2.60, 1.65, 'z', mats.tile, true);
  // 4) SHORT A SKYBRIDGE spanning directly ABOVE Sunken CT Spawn Underpass (z[-27.0, -16.0])!
  //    Deck y in [+2.25m, +2.60m], CT Spawn floor y = -1.60m -> 3.85m headroom underneath!
  addBox(13.5, 21.5, 2.25, 2.60, -27.0, -16.0, mats.tile, 'bridge', { onRadar: false });
  // Futuristic Panoramic Glass Parapet Railings along Short A Skybridge!
  addBox(13.3, 13.8, 2.60, 3.65, -27.0, -15.8, mats.glass, 'glass_rail', { onRadar: false, noShadow: true });
  addBox(21.2, 21.7, 2.60, 3.65, -27.0, -15.8, mats.glass, 'glass_rail', { onRadar: false, noShadow: true });
  // Bridge support columns flanking CT Spawn
  addBox(13.5, 14.6, -1.60, 2.25, -26.8, -25.6, mats.trim, 'wall', { onRadar: false });
  addBox(13.5, 14.6, -1.60, 2.25, -17.2, -16.0, mats.trim, 'wall', { onRadar: false });
  // Short A Ninja / Stairs Peek Crate
  addBox(18.8, 21.1, 2.60, 4.05, -23.5, -21.2, mats.crate, 'crate');

  // MID DOUBLE DOORS ("Двери на Миду") at z = -12.0, centered on Suicide sightline x = -1.5!
  addPanoramicWall(-8.0, -4.4, 0.0, 3.6, 8.8, -12.6, -11.4, {});
  addPanoramicWall(1.4, 4.5,   0.0, 3.6, 8.8, -12.6, -11.4, {});
  addBox(-4.4, 1.4, 3.45, 8.8, -12.6, -11.4, mats.glass, 'glass_wall', { onRadar: false, noShadow: true });
  addDoubleDoors(-1.5, -12.0, 0.0, 0, {
    id: 'mid_doors',
    openingWidth: 5.8,
    openingHeight: 3.45,
    wallDepth: 1.2
  });

  // =========================================================================
  // 6. ELEVATED BOMBSITE A (+2.60m), A-LONG RAMP, ELEVATOR & GOOSE ("Гусь")
  // =========================================================================
  // Bombsite A Platform: x[+15.0, +48.5], z[-48.5, -27.0], top y = +2.60m
  addBox(15.0, 48.5, 0.0, 2.60, -48.5, -27.0, mats.tile, 'floor', { onRadar: false });
  // A-Long Ramp rising from Long A (z=-14.0, y=0.0m) up to A-Site / Goose (z=-27.0, y=+2.60m) across x[+33.0, +48.5]
  addRamp(33.0, 48.5, -27.0, -14.0, 2.60, 0.0, 'z', mats.tile);
  // Retaining wall separating A-Long Ramp from CT Cross
  addBox(31.8, 33.0, 0.0, 2.85, -27.0, -15.0, mats.trim, 'wall');

  // West Divider Wall separating CT Mid from A-Site (North of Short A entry): x[+13.5, +15.5], z[-48.5, -27.0]
  addPanoramicWall(13.5, 15.5, 0.0, 4.2, 10.0, -48.5, -27.0, { graphicBase: true });

  // Elevator Crates at CT Spawn / A-Site Cliff ("Элеватор")
  addBox(23.0, 25.4, 0.0, 1.50, -27.0, -24.6, mats.crate, 'crate');

  // Classic CS 1.2 Bombsite A Default & Triple Crates (on y = +2.60m platform!)
  addBox(27.2, 30.0, 2.60, 4.30, -37.2, -34.4, mats.metalCrate, 'crate');
  addBox(30.0, 32.5, 2.60, 4.10, -37.2, -34.8, mats.crate, 'crate');
  addBox(27.8, 30.2, 4.30, 5.65, -36.9, -34.7, mats.crate, 'crate'); // Stacked A crate
  // A-Plat Long-Peek Crate
  addBox(35.8, 38.4, 2.60, 4.05, -32.8, -30.2, mats.crate, 'crate');
  // Goose Corner Framing Block (creates the authentic recessed "Гусь" pocket at x[+38..+48.5], z[-48.5..-39]!)
  addPanoramicWall(44.2, 48.5, 2.60, 5.4, 10.2, -38.5, -27.5, { graphicBase: true });

  // =========================================================================
  // 7. UPPER B TUNNELS (+1.10m), LOWER B TUNNELS (-0.50m) & TUNNEL VAULT
  // =========================================================================
  // Upper B Tunnels Platform: x[-48.5, -25.0], z[-11.0, +18.0], top y = +1.10m
  addBox(-48.5, -25.0, 0.0, 1.10, -11.0, 18.0, mats.tile, 'floor', { onRadar: false });
  // South Entrance Wall into Upper B from Outside Tunnels (z = +18.0, wide doorway x[-40.5, -32.0])
  addPanoramicWall(-48.5, -40.5, 1.10, 4.5, 8.5, 17.2, 18.8, {});
  addPanoramicWall(-32.0, -25.0, 1.10, 4.5, 8.5, 17.2, 18.8, {});
  addBox(-40.5, -32.0, 4.6, 8.5, 17.2, 18.8, mats.wall, 'wall', { onRadar: false });

  // East Wall of Upper B Tunnels (x = -25.0), leaving Tunnel Staircase opening to Lower B at z[-4.2, +4.2]!
  addBox(-26.2, -24.6, 1.10, 6.2, 4.2, 18.0, mats.tunnel, 'wall');
  addBox(-26.2, -24.6, 1.10, 6.2, -13.5, -4.2, mats.tunnel, 'wall');

  // Lower B Tunnel ("Тёмка") North & South Corridor Walls (x[-25.0, -10.0], z = ±4.5) + Ceiling
  addBox(-25.0, -10.0, -0.60, 5.2, 4.2, 5.8, mats.tunnel, 'wall');
  addBox(-25.0, -10.0, -0.60, 5.2, -5.8, -4.2, mats.tunnel, 'wall');
  addBox(-25.0, -8.5,  4.4, 5.2, -5.2, 5.2, mats.glass, 'ceiling', { onRadar: false, noShadow: true });

  // Upper B Tunnel Pillars & Crate Cover
  addBox(-38.2, -35.8, 1.10, 6.0, 7.2, 9.6, mats.tunnel, 'wall');
  addBox(-36.2, -33.8, 1.10, 6.0, -3.6, -1.2, mats.tunnel, 'wall');
  addBox(-47.8, -45.2, 1.10, 2.65, 1.5, 4.2, mats.crate, 'crate');

  // Upper B Tunnel North Choke & Ramp into Bombsite B (z: -11.0 -> -15.5, y: +1.10m -> 0.0m, doorway x[-41.5, -34.0])
  addRamp(-41.5, -34.0, -15.5, -11.0, 0.0, 1.10, 'z', mats.tile);
  addPanoramicWall(-48.5, -41.5, 0.0, 4.6, 8.8, -15.5, -11.0, {});
  addPanoramicWall(-34.0, -17.5, 0.0, 4.6, 8.8, -15.5, -11.0, { graphicBase: true });
  // Futuristic Panoramic Glass Vaulted Ceiling over Upper B Tunnels!
  addBox(-48.5, -25.0, 6.0, 6.5, -13.0, 18.0, mats.glass, 'ceiling', { onRadar: false, noShadow: true });

  // =========================================================================
  // 8. BOMBSITE B ("Плент Б"), B DOORS, B WINDOW, BACK PLAT & CLOSET
  // =========================================================================
  // East Wall separating B-Site from CT Mid (x[-18.8, -17.0], z[-48.5, -14.5]):
  //   - B DOUBLE DOORS at z[-26.5, -20.0]
  //   - Jumpable B WINDOW ("Окно Б") at z[-38.5, -32.5]
  addPanoramicWall(-18.8, -17.0, 0.0, 3.8, 9.2, -20.0, -14.0, {});
  addPanoramicWall(-18.8, -17.0, 0.0, 3.8, 9.2, -32.5, -26.5, { graphicBase: true });
  addPanoramicWall(-18.8, -17.0, 0.0, 3.8, 9.2, -48.5, -38.5, {});
  // Lintel above B Doors
  addBox(-18.8, -17.0, 3.45, 9.2, -26.5, -20.0, mats.glass, 'glass_wall', { onRadar: false, noShadow: true });
  addDoubleDoors(-17.9, -23.25, 0.0, Math.PI * 0.5, {
    id: 'b_doors',
    openingWidth: 6.5,
    openingHeight: 3.45,
    wallDepth: 1.8
  });

  // B WINDOW ("Окно Б"): sill y = 0.98m, lintel y = 3.25m + step crates on both sides!
  addBox(-18.8, -17.0, 0.0, 0.98, -38.5, -32.5, mats.wallGraphic, 'window_sill');
  addBox(-18.8, -17.0, 3.25, 9.2, -38.5, -32.5, mats.glass, 'glass_wall', { onRadar: false, noShadow: true });
  addBox(-17.0, -15.2, 0.0, 0.52, -37.6, -33.4, mats.crate, 'step', { onRadar: false });
  addBox(-20.6, -18.8, 0.0, 0.52, -37.6, -33.4, mats.crate, 'step', { onRadar: false });

  // Outside B / CT-Mid Scaffolding Crate (classic CS 1.2 Mid-to-B cover crate)
  addBox(-10.5, -7.8, 0.0, 1.65, -30.5, -27.8, mats.crate, 'crate');

  // B-Site Raised Back Plat ("Задняя платформа Б"): x[-48.5, -38.5], z[-48.5, -35.0], y = +0.80m + Ramp
  addBox(-48.5, -38.5, 0.0, 0.80, -48.5, -35.0, mats.tile, 'floor', { onRadar: false });
  addRamp(-45.5, -38.5, -35.0, -32.2, 0.80, 0.0, 'z', mats.tile);
  addBox(-45.2, -42.0, 0.80, 2.35, -43.8, -40.6, mats.crate, 'crate'); // Big Box on Back Plat

  // B-Site Central Plant Pillar & Classic CS 1.2 Double-Stack Crates
  addBox(-35.6, -32.4, 0.0, 1.80, -36.2, -33.0, mats.metalCrate, 'crate');
  addBox(-32.4, -29.8, 0.0, 1.50, -36.0, -33.4, mats.crate, 'crate');
  addBox(-35.3, -32.7, 1.80, 3.25, -35.9, -33.3, mats.crate, 'crate');
  // B-Site Closet / Car Cover near Tunnel Exit
  addBox(-47.5, -43.5, 0.0, 1.35, -24.5, -18.5, mats.blueCar, 'car');
  addBox(-47.1, -43.9, 1.35, 1.95, -23.2, -19.8, mats.glass, 'car_glass', { noShadow: true });

  // =========================================================================
  // 9. INSANE WALL GRAFFITI MURALS & BOMBSITE DECALS ACROSS ALL ZONES
  // =========================================================================
  const addFloorDecal = (x, y, z, w, h) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mats.bombsiteDecal);
    m.position.set(x, y, z);
    m.rotation.x = -Math.PI / 2;
    mapGroup.add(m);
  };
  addFloorDecal(30.5, 2.63, -35.5, 14, 12); // Bombsite A Target Zone
  addFloorDecal(-34.0, 0.03, -35.0, 14, 12); // Bombsite B Target Zone

  // Mount 20+ vivid CS 1.2 pixel-art street-art & cyber-graffiti murals across key tactical walls!
  // Goose & Bombsite A
  addWallMural(40.5, 4.4, -48.42, 6.4, 3.8, 0, graf.goose);                  // Iconic GOOSE 1.2 mural!
  addWallMural(27.5, 4.3, -48.42, 6.2, 3.6, 0, graf.siteA);                  // Bombsite A back wall
  addWallMural(15.58, 4.3, -37.5, 6.8, 3.4, Math.PI / 2, graf.wildstyle);    // A-Site West wall
  // Long A, Pit & Long House
  addWallMural(27.58, 2.2, -3.5,  7.5, 3.2, Math.PI / 2, graf.wildstyle);    // Long A West wall
  addWallMural(29.5,  2.1, -13.9, 4.2, 2.5, 0, graf.siteA);                  // CT Cross / A-Ramp sign
  addWallMural(37.5,  1.8, 27.72, 6.4, 3.4, Math.PI, graf.cyberSkull);       // Back of Pit wall!
  addWallMural(34.52, 2.1, 15.5,  5.6, 3.0, -Math.PI / 2, graf.cyberArrows); // Inside Long House
  // T-Spawn, Suicide, Middle & Catwalk
  addWallMural(-15.5, 4.0, 37.08, 7.6, 3.3, 0, graf.wildstyle);              // T-Spawn Balcony mural
  addWallMural(-4.42, 2.1, 28.5,  5.5, 2.8, Math.PI / 2, graf.cyberSkull);   // Suicide alley wall
  addWallMural(-7.92, 2.0, 12.0,  7.2, 3.1, Math.PI / 2, graf.wildstyle);    // Top-Mid West wall
  addWallMural(-7.92, 2.0, -7.5,  5.2, 2.8, Math.PI / 2, graf.cyberArrows);  // Mid Doors West wall
  addWallMural(11.42, 3.3, 0.5,   6.4, 2.9, -Math.PI / 2, graf.cyberSkull);  // Catwalk East wall!
  addWallMural(9.0,   3.3, -11.72, 5.4, 2.8, 0, graf.cyberArrows);           // Zig-Zag Short turn wall!
  // CT Spawn & CT Mid
  addWallMural(14.5,  0.2, -15.72, 6.2, 2.4, Math.PI, graf.wildstyle);       // CT Spawn Underpass wall
  addWallMural(-7.5,  2.0, -48.42, 7.8, 3.4, 0, graf.wildstyle);             // CT Mid North atrium
  addWallMural(-16.92, 2.1, -17.0, 4.4, 2.8, Math.PI / 2, graf.siteB);       // Outside B Doors sign
  // Upper/Lower B Tunnels & Bombsite B
  addWallMural(-26.28, 3.1, 11.0, 6.2, 3.0, -Math.PI / 2, graf.cyberSkull);  // Upper B Tunnel wall
  addWallMural(-17.5,  1.6, -4.12, 5.6, 2.4, 0, graf.wildstyle);             // Lower B ("Тёмка") wall
  addWallMural(-34.0,  2.1, -48.42, 6.8, 3.6, 0, graf.siteB);                // Bombsite B North wall
  addWallMural(-26.0,  2.1, -15.58, 6.0, 3.0, Math.PI, graf.cyberSkull);     // Bombsite B South wall

  // =========================================================================
  // 10. FUTURISTIC CYBER-METROPOLIS SKYLINE OUTSIDE THE PANORAMIC WINDOWS!
  // =========================================================================
  const rng = makeRng(77112);
  const towerTex = createWadTexture(64, 128, (ctx, w, h) => {
    ctx.fillStyle = '#121826';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#1e2b42';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);
    // Illuminated pixel skyscraper window grid
    const winColors = ['#00f0ff', '#ff1e8a', '#ffe600', '#3a86ff', '#1b263b'];
    for (let y = 6; y < h - 6; y += 6) {
      for (let x = 5; x < w - 5; x += 7) {
        const pick = rng();
        ctx.fillStyle = pick > 0.42 ? winColors[Math.floor(rng() * 4)] : '#182235';
        ctx.fillRect(x, y, 4, 3);
      }
    }
  }, 1, 2);

  const towerMat = new THREE.MeshBasicMaterial({ map: towerTex });
  const spireMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff1e8a, side: THREE.DoubleSide });

  const skyscrapers = [
    [-68, -66, 14, 58], [-32, -74, 16, 72], [8, -78, 18, 84], [46, -70, 15, 64], [74, -56, 14, 60],
    [76, -16, 16, 76], [72, 22, 15, 68], [68, 62, 16, 62],
    [32, 74, 17, 70], [-6, 78, 19, 82], [-42, 72, 15, 64], [-72, 56, 14, 58],
    [-76, 14, 16, 74], [-74, -26, 15, 66],
    [-98, -95, 22, 105], [96, -92, 24, 112], [98, 92, 22, 98], [-96, 94, 22, 102]
  ];

  for (const [tx, tz, width, height] of skyscrapers) {
    const base = -22;
    const hTotal = height - base;
    const bldg = new THREE.Mesh(new THREE.BoxGeometry(width, hTotal, width), towerMat);
    bldg.position.set(tx, base + hTotal / 2, tz);
    mapGroup.add(bldg);

    // Glowing roof trim & GoldSrc antenna spire
    const cap = new THREE.Mesh(new THREE.BoxGeometry(width + 0.8, 0.9, width + 0.8), spireMat);
    cap.position.set(tx, height + 0.45, tz);
    mapGroup.add(cap);

    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.45, 11, 6), spireMat);
    spire.position.set(tx, height + 5.5, tz);
    mapGroup.add(spire);
  }

  // Elevated Panoramic Glass Sky-Bridges & Neon Monorail Tracks spanning between exterior skyscrapers!
  const skybridgeMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.45 });
  const bridges = [
    [0, 26, -74, 150, 2.2, 3.5],
    [0, 32, 74, 150, 2.2, 3.5],
    [74, 22, 0, 3.5, 2.2, 140],
    [-74, 28, 0, 3.5, 2.2, 140]
  ];
  for (const [bx, by, bz, bw, bh, bd] of bridges) {
    const br = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), skybridgeMat);
    br.position.set(bx, by, bz);
    mapGroup.add(br);
  }

  // Colossal Orbital Holographic Halo Arch in the CS 1.2 Skybox!
  const halo = new THREE.Mesh(new THREE.TorusGeometry(92, 1.15, 8, 48), ringMat);
  halo.position.set(0, 36, -65);
  halo.rotation.x = 0.42;
  mapGroup.add(halo);

  // =========================================================================
  // 11. CLASSIC CS 1.2 GOLDSRC CRISP LIGHTING & ATMOSPHERIC SKYBOX
  // =========================================================================
  // Crisp GoldSrc high-altitude twilight-azure cyber sky (bright enough that all textures, glass & players pop cleanly!)
  scene.background = new THREE.Color(0x1b2d48);
  scene.fog = new THREE.Fog(0x1b2d48, 85, 235);

  // GoldSrc-style balanced ambient radiosity + sharp directional sun keylight
  const ambient = new THREE.AmbientLight(0xd6e6ff, 1.15);
  scene.add(ambient);

  const hemi = new THREE.HemisphereLight(0x9be8ff, 0x3b3348, 0.55);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff4dc, 1.45);
  sun.position.set(34, 68, 28);
  sun.castShadow = true;
  sun.shadow.mapSize.width = 2048;
  sun.shadow.mapSize.height = 2048;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 175;
  const d = 58;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  return world;
}

// =========================================================================
// 12. AUTOMATIC DUAL-SENSOR FUTURISTIC DOORS: PROXIMITY, FX & COLLIDERS
// =========================================================================
const DOOR_OPEN_RADIUS = 7.6;   // Triggers well in advance (~1.25s ahead at sprint speed)
const DOOR_CLOSE_RADIUS = 8.6;  // Hysteresis margin so doors never chatter on boundary
const DOOR_HOLD_SEC = 0.85;     // Hold open briefly after everyone exits sensor zone
const COLOR_STANDBY_AMBER = new THREE.Color(0xff9c2a);
const COLOR_ACTIVE_CYAN = new THREE.Color(0x00f0ff);

function easeOutCubic(t) {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutCubic(t) {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function setDoorSolidFromLocalBox(solid, cx, floorY, cz, rotY, lxMin, lxMax, lyMin, lyMax, lzMin, lzMax) {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const x0 = cx + c * lxMin + s * lzMin;
  const x1 = cx + c * lxMin + s * lzMax;
  const x2 = cx + c * lxMax + s * lzMin;
  const x3 = cx + c * lxMax + s * lzMax;

  const z0 = cz - s * lxMin + c * lzMin;
  const z1 = cz - s * lxMin + c * lzMax;
  const z2 = cz - s * lxMax + c * lzMin;
  const z3 = cz - s * lxMax + c * lzMax;

  solid.minX = Math.min(x0, x1, x2, x3);
  solid.maxX = Math.max(x0, x1, x2, x3);
  solid.minY = floorY + lyMin;
  solid.maxY = floorY + lyMax;
  solid.minZ = Math.min(z0, z1, z2, z3);
  solid.maxZ = Math.max(z0, z1, z2, z3);
}

function syncDoorPoseAndColliders(door, easedOpen) {
  door.easedOpen = easedOpen;
  const slide = easedOpen * door.maxSlide;

  const leftGroupX = door.leftLeaf.baseX - slide;
  const rightGroupX = door.rightLeaf.baseX + slide;
  door.leftLeaf.group.position.x = leftGroupX;
  door.rightLeaf.group.position.x = rightGroupX;

  const halfW = door.leafW * 0.5;
  const halfT = door.leafT * 0.5;

  setDoorSolidFromLocalBox(
    door.leftSolid,
    door.cx, door.floorY, door.cz, door.rotY,
    leftGroupX - 0.02 - halfW,
    leftGroupX - 0.02 + halfW,
    0,
    door.leafH,
    -halfT,
    halfT
  );

  setDoorSolidFromLocalBox(
    door.rightSolid,
    door.cx, door.floorY, door.cz, door.rotY,
    rightGroupX + 0.02 - halfW,
    rightGroupX + 0.02 + halfW,
    0,
    door.leafH,
    -halfT,
    halfT
  );
}

export function resetDust2Doors(world) {
  if (!world || !world.doors) return;
  for (const door of world.doors) {
    door.openProgress = 0;
    door.targetOpen = 0;
    door.holdTimer = 0;
    door.lightMix = 0;
    door.scanTimer = 0;
    door.isTriggered = false;
    door.wasMovingOpen = false;
    door.wasMovingClose = false;
    door.ledMat.color.copy(COLOR_STANDBY_AMBER);
    door.ledGlowMat.color.copy(COLOR_STANDBY_AMBER);
    door.ledGlowMat.opacity = 0.28;
    door.holoCurtain.visible = false;
    door.scanBeamUp.visible = false;
    door.scanBeamDown.visible = false;
    door.floorPulseMat.opacity = 0;
    for (const jh of door.jambHolos) jh.visible = false;
    syncDoorPoseAndColliders(door, 0);
  }
}

export function updateDust2Doors(world, entities, dt, timeSec = 0, onDoorSound = null) {
  if (!world || !world.doors || world.doors.length === 0) return;

  for (const door of world.doors) {
    const cosR = Math.cos(door.rotY);
    const sinR = Math.sin(door.rotY);
    const radiusThreshold = door.isTriggered ? DOOR_CLOSE_RADIUS : DOOR_OPEN_RADIUS;
    const maxLateral = door.openingWidth * 0.5 + 2.4;

    let detected = false;

    if (entities && entities.length > 0) {
      for (const ent of entities) {
        if (!ent || !ent.alive || (ent.hp !== undefined && ent.hp <= 0)) continue;

        // Vertical floor check so elevated Catwalk / Skybridge players don't trigger ground-level doors
        const relY = ent.y - door.floorY;
        const maxJumpY = ent.onGround === false ? 2.45 : 1.45;
        if (relY > maxJumpY || relY < -1.85) continue;

        const dx = ent.x - door.cx;
        const dz = ent.z - door.cz;

        // Symmetric dual-sided local coordinates (+localPerp = front sensor, -localPerp = back sensor)
        const localAlong = cosR * dx - sinR * dz;
        const localPerp = sinR * dx + cosR * dz;

        // Anti-pinch safety directly inside threshold
        if (Math.abs(localPerp) < 1.45 && Math.abs(localAlong) < door.clearWidth * 0.5 + 0.5) {
          detected = true;
          break;
        }

        // Dual-sided proximity sensor cone from EITHER side of the doorway
        const dist2D = Math.hypot(localAlong, localPerp);
        if (dist2D <= radiusThreshold && Math.abs(localAlong) <= maxLateral) {
          detected = true;
          break;
        }
      }
    }

    if (detected) {
      if (!door.isTriggered) {
        door.isTriggered = true;
        if (door.openProgress < 0.85) {
          door.scanTimer = 0.34;
        }
      }
      door.holdTimer = DOOR_HOLD_SEC;
      door.targetOpen = 1;
    } else {
      if (door.holdTimer > 0) {
        door.holdTimer = Math.max(0, door.holdTimer - dt);
        door.targetOpen = 1;
      } else {
        door.isTriggered = false;
        door.targetOpen = 0;
      }
    }

    // Trigger spatial sci-fi sound once per opening / closing transition
    if (door.targetOpen === 1 && door.openProgress < 0.96 && !door.wasMovingOpen) {
      door.wasMovingOpen = true;
      door.wasMovingClose = false;
      if (onDoorSound) {
        onDoorSound(true, { x: door.cx, y: door.floorY + 1.6, z: door.cz });
      }
    } else if (door.targetOpen === 0 && door.openProgress > 0.04 && !door.wasMovingClose) {
      door.wasMovingClose = true;
      door.wasMovingOpen = false;
      if (onDoorSound) {
        onDoorSound(false, { x: door.cx, y: door.floorY + 1.6, z: door.cz });
      }
    }

    if (door.openProgress >= 0.999) door.wasMovingOpen = false;
    if (door.openProgress <= 0.001) door.wasMovingClose = false;

    // Advance sliding door kinematics (~0.58s brisk futuristic open, ~0.76s smooth seal close)
    const prevProgress = door.openProgress;
    if (door.openProgress < door.targetOpen) {
      door.openProgress = Math.min(1, door.openProgress + dt / 0.58);
    } else if (door.openProgress > door.targetOpen) {
      door.openProgress = Math.max(0, door.openProgress - dt / 0.76);
    }

    const eased = door.targetOpen === 1
      ? easeOutCubic(door.openProgress)
      : easeInOutCubic(door.openProgress);

    if (Math.abs(door.openProgress - prevProgress) > 1e-5) {
      syncDoorPoseAndColliders(door, eased);
    }

    // Smooth Amber -> Neon Cyan LED color & glow transition
    const desiredLight = (door.targetOpen === 1 || door.openProgress > 0.12) ? 1 : 0;
    door.lightMix += (desiredLight - door.lightMix) * Math.min(1, dt * 9.5);
    door.ledMat.color.lerpColors(COLOR_STANDBY_AMBER, COLOR_ACTIVE_CYAN, door.lightMix);
    door.ledGlowMat.color.copy(door.ledMat.color);
    const idlePulse = 0.24 + 0.07 * Math.sin(timeSec * 3.4 + door.cx);
    door.ledGlowMat.opacity = idlePulse + door.lightMix * 0.24;

    // Futuristic Effect 1: Twin Laser Unlock Scan Beams & Dual-Sided Floor Sensor Ripple
    if (door.scanTimer > 0) {
      door.scanTimer = Math.max(0, door.scanTimer - dt);
      const scanNorm = 1 - door.scanTimer / 0.34;
      const fade = Math.sin(scanNorm * Math.PI);
      const midY = door.clearHeight * 0.5;
      const spreadY = scanNorm * (door.clearHeight * 0.48);

      door.scanBeamUp.visible = true;
      door.scanBeamDown.visible = true;
      door.scanBeamUp.position.set(0, midY + spreadY, 0);
      door.scanBeamDown.position.set(0, midY - spreadY, 0);
      door.scanBeamMat.opacity = 0.88 * fade;

      door.floorPulseMat.opacity = 0.68 * (1 - scanNorm);
      for (const fp of door.floorPulses) {
        fp.mesh.visible = true;
        fp.mesh.position.z = fp.baseZ + fp.faceDir * scanNorm * 0.95;
        fp.mesh.scale.set(1 + scanNorm * 0.18, 1 + scanNorm * 2.4, 1);
      }
    } else {
      door.scanBeamUp.visible = false;
      door.scanBeamDown.visible = false;
      door.floorPulseMat.opacity = 0;
      for (const fp of door.floorPulses) {
        fp.mesh.visible = false;
      }
    }

    // Futuristic Effect 2: Scrolling Holographic Energy Curtain dissolving as leaves part
    if (eased > 0.008 && eased < 0.97) {
      door.holoCurtain.visible = true;
      door.holoTex.offset.y = (timeSec * 0.85) % 1;
      const curtainAlpha = Math.sin(eased * Math.PI) * (1 - eased * 0.42) * 0.58;
      door.holoCurtainMat.opacity = Math.max(0, curtainAlpha);
    } else {
      door.holoCurtain.visible = false;
    }

    // Futuristic Effect 3: Translucent Neon Cyan Inner Jamb Holograms while passage is open
    if (eased > 0.25) {
      const holoAlpha = ((eased - 0.25) / 0.75) * (0.36 + 0.08 * Math.sin(timeSec * 5.2));
      door.jambHoloMat.opacity = holoAlpha;
      door.holoTex.offset.y = (timeSec * 0.45) % 1;
      for (const jh of door.jambHolos) jh.visible = true;
    } else {
      for (const jh of door.jambHolos) jh.visible = false;
    }
  }
}

// Canonical CS 1.2 de_dust2 Tactical Callout Lookup for HUD Radar
export function getDust2Callout(x, y, z) {
  if (z >= 36 && x >= -34 && x <= 15) return 'База Т (T-Spawn)';
  if (z >= 19 && z < 37 && x >= -5 && x <= 2) return 'Суицид (Suicide)';
  if (x > 14 && z >= 34) return 'Т-Рампа (T-Ramp)';
  if (x < -25 && z >= 18) return 'Перед туннелем (Outside B)';
  if (x >= 38 && z <= -38 && y > 1.5) return 'Гусь (Goose)';
  if (x >= 15 && z <= -27 && y > 1.5) return 'Плент А (Bombsite A)';
  if (x < -18 && z < -15) return 'Плент Б (Bombsite B)';
  if (x >= 35.5 && z >= 8 && z <= 29) return 'Яма (Pit)';
  if (x >= 19.5 && x < 36 && z >= 8 && z <= 23) return 'Коробка (Long Doors)';
  if (x >= 19 && z > 23 && z < 37) return 'Перед Длиной (Outside Long)';
  if (x >= 25.2 && z >= -27 && z < 8) return 'Длина А (Long A)';
  if (x >= 4.2 && x <= 22 && z >= -27 && z <= -5 && y > 1.3) return 'Зига / Шорт (Short A)';
  if (x >= 4.2 && x <= 12 && z > -5 && z <= 17 && y > 0.8) return 'Парапет (Catwalk)';
  if (x >= 3.5 && x <= 25.5 && z >= -27 && z <= -16 && y < -0.3) return 'База КТ (CT-Spawn)';
  if (x < -24.5 && z >= -15 && z < 18) return 'Верхний туннель (Upper B)';
  if (x >= -25 && x <= -8 && z >= -5 && z <= 5) return 'Тёмка (Lower B Tunnel)';
  if (x >= -18 && x <= 4.5 && z < -12) return 'КТ-Мид (CT Mid)';
  if (x >= -9 && x <= 8 && z >= -12 && z <= 25) return 'Мид (Middle)';
  return 'Сектор Dust2 (Outside)';
}
