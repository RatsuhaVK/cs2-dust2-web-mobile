// Authentic 3D Dust 2 (de_dust2) Map Builder with CS2 Lighting, Procedural Sandstone/Crate/Door Textures,
// True 3D Short-A Overpass Bridge above CT Spawn, Pit, Long Doors, Mid Doors, Xbox, Upper/Lower B Tunnels & Bombsites A/B

import * as THREE from '/vendor/three.module.js';

function createCanvasTexture(size, drawFn, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createDust2Materials() {
  // 1. Warm CS2 Moroccan Sandstone Wall
  const wallBase = createCanvasTexture(512, (ctx, s) => {
    const grad = ctx.createLinearGradient(0, 0, 0, s);
    grad.addColorStop(0, '#e3c89e');
    grad.addColorStop(0.55, '#d8b786');
    grad.addColorStop(1, '#c59e6a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);

    // Subtle mortar brick courses
    ctx.strokeStyle = 'rgba(110, 80, 48, 0.24)';
    ctx.lineWidth = 2;
    const rows = 8;
    const rowH = s / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(s, y);
      ctx.stroke();
      const cols = 4;
      const offset = (r % 2) * (s / cols / 2);
      for (let c = 0; c <= cols; c++) {
        const x = (c * (s / cols) + offset) % s;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rowH);
        ctx.stroke();
      }
    }

    // Desert plaster weathering speckles
    for (let i = 0; i < 2400; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,246,225,0.12)' : 'rgba(115,82,44,0.11)';
      ctx.fillRect(x, y, 3, 3);
    }

    // Lower dust trim band
    ctx.fillStyle = 'rgba(130, 96, 58, 0.22)';
    ctx.fillRect(0, s - 36, s, 36);
  });

  // 2. Sunny Sandy Cobblestone Ground
  const sandFloor = createCanvasTexture(512, (ctx, s) => {
    ctx.fillStyle = '#dec398';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 4200; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      const sz = 1 + Math.random() * 3;
      ctx.fillStyle = Math.random() > 0.45 ? 'rgba(250,235,205,0.18)' : 'rgba(154,119,75,0.16)';
      ctx.fillRect(x, y, sz, sz);
    }
    ctx.strokeStyle = 'rgba(135, 102, 62, 0.14)';
    ctx.lineWidth = 2;
    const tile = s / 6;
    for (let i = 0; i <= 6; i++) {
      ctx.beginPath();
      ctx.moveTo(i * tile, 0); ctx.lineTo(i * tile, s);
      ctx.moveTo(0, i * tile); ctx.lineTo(s, i * tile);
      ctx.stroke();
    }
  }, 24, 24);

  // 3. Stone Tile / Catwalk / Bombsite Paving
  const stoneTile = createCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#ccb089';
    ctx.fillRect(0, 0, s, s);
    const g = s / 4;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const shade = (r + c) % 2 === 0 ? 'rgba(255,245,225,0.1)' : 'rgba(110,82,50,0.1)';
        ctx.fillStyle = shade;
        ctx.fillRect(c * g + 2, r * g + 2, g - 4, g - 4);
      }
    }
    ctx.strokeStyle = 'rgba(90,68,42,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(i * g, 0); ctx.lineTo(i * g, s);
      ctx.moveTo(0, i * g); ctx.lineTo(s, i * g);
      ctx.stroke();
    }
  }, 4, 4);

  // 4. Classic CS Wooden Crate
  const woodCrate = createCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#b98548';
    ctx.fillRect(0, 0, s, s);
    // Plank lines
    ctx.strokeStyle = '#6d471e';
    ctx.lineWidth = 3;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(0, (s / 6) * i);
      ctx.lineTo(s, (s / 6) * i);
      ctx.stroke();
    }
    // Outer frame & diagonal brace
    ctx.lineWidth = 18;
    ctx.strokeStyle = '#8c5d2b';
    ctx.strokeRect(9, 9, s - 18, s - 18);
    ctx.beginPath();
    ctx.moveTo(16, 16);
    ctx.lineTo(s - 16, s - 16);
    ctx.stroke();
    // Stencil mark
    ctx.fillStyle = 'rgba(50, 30, 15, 0.55)';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('CS-II // 02', 32, s - 28);
  });

  // 5. Olive / Green Military Metal Crate (A & B Site)
  const metalCrate = createCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#53624a';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#343f2d';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, s - 14, s - 14);
    ctx.fillStyle = '#637459';
    for (let i = 28; i < s - 28; i += 22) {
      ctx.fillRect(24, i, s - 48, 10);
    }
    ctx.fillStyle = 'rgba(235, 185, 75, 0.72)';
    ctx.fillRect(26, 26, 56, 14);
  });

  // 6. Iconic Dust 2 Heavy Double Wooden/Metal Doors
  const dustDoor = createCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#7e5533';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#4a2f19';
    ctx.lineWidth = 4;
    for (let x = 32; x < s; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, s);
      ctx.stroke();
    }
    // Iron cross-straps with rivets
    ctx.fillStyle = '#3a3d40';
    ctx.fillRect(0, 42, s, 20);
    ctx.fillRect(0, s - 64, s, 20);
    ctx.fillStyle = '#8b9196';
    for (let x = 18; x < s; x += 36) {
      ctx.beginPath();
      ctx.arc(x, 52, 4, 0, Math.PI * 2);
      ctx.arc(x, s - 54, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // 7. Dark Tunnel Vaulted Stone
  const tunnelStone = createCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#9c866a';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(55,42,28,0.38)';
    ctx.lineWidth = 3;
    for (let y = 0; y < s; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(s, y); ctx.stroke();
    }
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = 'rgba(60,48,35,0.14)';
      ctx.fillRect(Math.random() * s, Math.random() * s, 3, 3);
    }
  }, 2, 2);

  return {
    wall: new THREE.MeshStandardMaterial({ map: wallBase, roughness: 0.88, metalness: 0.03 }),
    trim: new THREE.MeshStandardMaterial({ color: 0xb59163, roughness: 0.85, metalness: 0.04 }),
    floor: new THREE.MeshStandardMaterial({ map: sandFloor, roughness: 0.94, metalness: 0.02 }),
    tile: new THREE.MeshStandardMaterial({ map: stoneTile, roughness: 0.86, metalness: 0.04 }),
    crate: new THREE.MeshStandardMaterial({ map: woodCrate, roughness: 0.8, metalness: 0.06 }),
    metalCrate: new THREE.MeshStandardMaterial({ map: metalCrate, roughness: 0.58, metalness: 0.35 }),
    door: new THREE.MeshStandardMaterial({ map: dustDoor, roughness: 0.76, metalness: 0.18 }),
    tunnel: new THREE.MeshStandardMaterial({ map: tunnelStone, roughness: 0.92, metalness: 0.03 }),
    blueCar: new THREE.MeshStandardMaterial({ color: 0x2f5d8c, roughness: 0.5, metalness: 0.35 }),
    bombsiteDecal: new THREE.MeshBasicMaterial({ color: 0xc9382b, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
  };
}

function makeSignDecal(letter) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = '#c92a1d';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#d42c1e';
  ctx.font = '900 76px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 64, 68);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
}

export function buildDust2Map(scene) {
  const mats = createDust2Materials();
  const mapGroup = new THREE.Group();
  scene.add(mapGroup);

  const world = {
    defaultFloorY: -4.0,
    solids: [],
    ramps: [],
    bombsites: {
      A: { name: 'A', minX: 20, maxX: 39, minZ: -44, maxZ: -29, y: 2.6, center: { x: 29.5, y: 2.6, z: -36.5 } },
      B: { name: 'B', minX: -43, maxX: -27, minZ: -41, maxZ: -26, y: 0.0, center: { x: -35.0, y: 0.0, z: -33.5 } }
    },
    spawns: {
      T: [
        { x: 0,   y: 0, z: 43, yaw: 0 },
        { x: -6,  y: 0, z: 44, yaw: 0 },
        { x: 6,   y: 0, z: 44, yaw: 0 },
        { x: -12, y: 0, z: 43, yaw: 0 },
        { x: 12,  y: 0, z: 43, yaw: 0 },
        { x: -17, y: 0, z: 45, yaw: 0 },
        { x: 17,  y: 0, z: 45, yaw: 0 },
        { x: -4,  y: 0, z: 47, yaw: 0 },
        { x: 4,   y: 0, z: 47, yaw: 0 }
      ],
      CT: [
        { x: 8.5,  y: -1.2, z: -16.0, yaw: Math.PI * 0.5 },
        { x: 12.5, y: -1.2, z: -13.5, yaw: Math.PI * 0.5 },
        { x: 15.5, y: -1.2, z: -18.5, yaw: -Math.PI * 0.5 },
        { x: 19.5, y: -1.2, z: -15.5, yaw: -Math.PI * 0.5 },
        { x: 11.5, y: -1.2, z: -19.0, yaw: Math.PI * 0.5 },
        { x: 14.5, y: -1.2, z: -15.5, yaw: Math.PI * 0.5 },
        { x: 18.5, y: -1.2, z: -13.2, yaw: -Math.PI * 0.5 },
        { x: 20.5, y: -1.2, z: -18.2, yaw: -Math.PI * 0.5 },
        { x: 9.5,  y: -1.2, z: -13.2, yaw: Math.PI * 0.5 }
      ]
    },
    radarWalls: [] // 2D rectangles for crisp HUD Radar rendering
  };

  function addBox(minX, maxX, minY, maxY, minZ, maxZ, mat, tag = 'wall', opts = {}) {
    const w = maxX - minX;
    const h = maxY - minY;
    const d = maxZ - minZ;
    if (w <= 0 || h <= 0 || d <= 0) return null;

    // Tile wall textures cleanly proportionally to dimensions
    let useMat = mat;
    if (mat === mats.wall && (w > 4 || d > 4)) {
      useMat = mat.clone();
      useMat.map = mat.map.clone();
      useMat.map.needsUpdate = true;
      useMat.map.repeat.set(Math.max(1, Math.round(Math.max(w, d) / 5)), Math.max(1, Math.round(h / 4.5)));
    }

    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, useMat);
    mesh.position.set((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
    mesh.castShadow = !opts.noShadow;
    mesh.receiveShadow = true;
    mapGroup.add(mesh);

    if (!opts.visualOnly) {
      world.solids.push({
        minX, maxX, minY, maxY, minZ, maxZ, tag,
        noCollide: Boolean(opts.noCollide),
        noRaycast: Boolean(opts.noRaycast)
      });
    }

    if (opts.onRadar !== false && tag === 'wall' && h >= 2.0 && minY <= 1.2) {
      world.radarWalls.push({ minX, maxX, minZ, maxZ });
    }
    return mesh;
  }

  function addRamp(minX, maxX, minZ, maxZ, yAtMin, yAtMax, axis, mat) {
    world.ramps.push({ minX, maxX, minZ, maxZ, yAtMin, yAtMax, axis });

    // Build exact 3D wedge geometry for the ramp
    const vertices = new Float32Array([
      // Top sloped quad (2 triangles)
      minX, axis === 'x' ? yAtMin : yAtMin, minZ,
      maxX, axis === 'x' ? yAtMax : yAtMin, minZ,
      maxX, axis === 'x' ? yAtMax : yAtMax, maxZ,

      minX, axis === 'x' ? yAtMin : yAtMin, minZ,
      maxX, axis === 'x' ? yAtMax : yAtMax, maxZ,
      minX, axis === 'x' ? yAtMin : yAtMax, maxZ
    ]);
    const baseY = Math.min(yAtMin, yAtMax) - 0.5;
    // Extrude sides down to baseY so there are never visual gaps underneath ramps
    const shapeGeo = new THREE.BufferGeometry();
    const y00 = yAtMin;
    const y10 = axis === 'x' ? yAtMax : yAtMin;
    const y11 = yAtMax;
    const y01 = axis === 'x' ? yAtMin : yAtMax;

    const pos = [
      // Top
      minX, y00, minZ,  minX, y01, maxZ,  maxX, y11, maxZ,
      minX, y00, minZ,  maxX, y11, maxZ,  maxX, y10, minZ,
      // West side (minX)
      minX, baseY, minZ, minX, baseY, maxZ, minX, y01, maxZ,
      minX, baseY, minZ, minX, y01, maxZ,   minX, y00, minZ,
      // East side (maxX)
      maxX, baseY, maxZ, maxX, baseY, minZ, maxX, y10, minZ,
      maxX, baseY, maxZ, maxX, y10, minZ,   maxX, y11, maxZ,
      // North side (minZ)
      minX, baseY, minZ, maxX, y10, minZ,   maxX, baseY, minZ,
      minX, baseY, minZ, minX, y00, minZ,   maxX, y10, minZ,
      // South side (maxZ)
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
  }

  function addDoubleDoors(cx, cz, floorY, rotY, gapWidth = 0.65) {
    // Classic angled Dust 2 Double Doors with central sniper peek gap!
    const leafW = 1.65;
    const leafH = 3.35;
    const leafT = 0.22;

    for (const side of [-1, 1]) {
      const offset = side * (gapWidth * 0.5 + leafW * 0.5);
      const angle = rotY + side * 0.22;
      const lx = cx + Math.cos(rotY) * offset;
      const lz = cz - Math.sin(rotY) * offset;

      const mesh = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, leafT), mats.door);
      mesh.position.set(lx, floorY + leafH / 2, lz);
      mesh.rotation.y = angle;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mapGroup.add(mesh);

      // Tight AABB collider for each door leaf leaving the central gap open for bullets & movement
      const halfX = Math.abs(Math.cos(angle)) * (leafW * 0.48) + Math.abs(Math.sin(angle)) * (leafT * 0.5);
      const halfZ = Math.abs(Math.sin(angle)) * (leafW * 0.48) + Math.abs(Math.cos(angle)) * (leafT * 0.5);
      world.solids.push({
        minX: lx - halfX, maxX: lx + halfX,
        minY: floorY, maxY: floorY + leafH,
        minZ: lz - halfZ, maxZ: lz + halfZ,
        tag: 'door'
      });
    }
  }

  // =========================================================================
  // 1. BASE FLOORS, SUNKEN ZONES (CT UNDERPASS & PIT) & ELEVATED A-SITE/SHORT
  // =========================================================================
  // Main sandy ground slabs (with exact cutouts for sunken CT Spawn Underpass x[-1,27],z[-22,-10] & Pit x[35,49],z[12,28])
  addBox(-52, -1, -2.5, 0, -52, 52, mats.floor, 'floor', { onRadar: false, noShadow: true });
  addBox(-1, 35, -2.5, 0, -10, 52, mats.floor, 'floor', { onRadar: false, noShadow: true });
  addBox(-1, 52, -2.5, 0, -52, -22, mats.floor, 'floor', { onRadar: false, noShadow: true });
  addBox(27, 52, -2.5, 0, -22, 12, mats.floor, 'floor', { onRadar: false, noShadow: true });
  addBox(35, 52, -2.5, 0, 28, 52, mats.floor, 'floor', { onRadar: false, noShadow: true });

  // Sunken Pit ("Яма") floor at Long A Southeast: x [+35, +49], z [+12, +28], y = -1.7m
  addBox(35, 49, -3.0, -1.7, 12, 28, mats.floor, 'floor', { onRadar: false, noShadow: true });
  // Pit Ramp sloping from Long A (z=12, y=0) down into Pit (z=19, y=-1.7)
  addRamp(35, 48, 12, 19, 0.0, -1.7, 'z', mats.floor);

  // Sunken CT Spawn Underpass ("База КТ") floor: x [-1, +27], z [-22, -10], y = -1.2m
  addBox(-1, 27, -3.0, -1.2, -22, -10, mats.tile, 'floor', { onRadar: false, noShadow: true });
  // CT Spawn Underpass North & South retaining walls
  addBox(-1, 27, -1.2, 0.4, -22.5, -21.8, mats.trim, 'wall', { onRadar: false });
  addBox(-1, 27, -1.2, 0.4, -10.2, -9.5, mats.trim, 'wall', { onRadar: false });
  // CT Spawn West Ramp (rises smoothly from x=+5, y=-1.2 up to CT Mid x=-1, y=0.0)
  addRamp(-1, 5, -21.8, -10.2, 0.0, -1.2, 'x', mats.tile);
  // CT Spawn East Ramp (rises smoothly from x=+21, y=-1.2 up to CT Cross / Long A x=+27, y=0.0)
  addRamp(21, 27, -21.8, -10.2, -1.2, 0.0, 'x', mats.tile);

  // =========================================================================
  // 2. ELEVATED A BOMBSITE (+2.6m) & SHORT A / CATWALK BRIDGE OVER CT SPAWN!
  // =========================================================================
  // A Bombsite Platform ("Плент А"): x [+18, +43], z [-48, -28], top y = +2.6m
  addBox(18, 43, 0.0, 2.6, -48, -28, mats.tile, 'floor', { onRadar: false });
  // A-Long Ramp rising from Long A (z=-14, y=0) up to A-Site Platform (z=-28, y=+2.6)
  addRamp(29, 42, -28, -14, 2.6, 0.0, 'z', mats.tile);
  // Retaining wall beside A-Long Ramp
  addBox(27.8, 29.0, 0, 2.8, -28, -15, mats.trim, 'wall');

  // TRUE 3D SHORT A / CATWALK OVERPASS BRIDGE spanning above CT Spawn!
  // Bridge Deck: x [+6, +18], z [-28, -6], minY = +2.22, maxY = +2.60!
  // Headroom underneath in CT Spawn: 2.22 - (-1.20) = 3.42m! Players walk OVER and UNDER simultaneously!
  addBox(6, 18, 2.22, 2.60, -28, -6, mats.tile, 'bridge', { onRadar: false });
  // Bridge parapet walls (waist-high railings along Short A bridge)
  addBox(5.5, 6.2, 2.6, 3.65, -26, -6, mats.trim, 'wall', { onRadar: false });
  addBox(17.8, 18.5, 2.6, 3.65, -28, -6, mats.trim, 'wall', { onRadar: false });
  // Bridge support arch pillars on edges of CT Spawn
  addBox(6.0, 7.2, -1.2, 2.22, -21.8, -20.4, mats.trim, 'wall', { onRadar: false });
  addBox(6.0, 7.2, -1.2, 2.22, -11.6, -10.2, mats.trim, 'wall', { onRadar: false });
  addBox(16.8, 18.0, -1.2, 2.22, -21.8, -20.4, mats.trim, 'wall', { onRadar: false });
  addBox(16.8, 18.0, -1.2, 2.22, -11.6, -10.2, mats.trim, 'wall', { onRadar: false });

  // Catwalk South Platform & Ramp from Mid / T-Catwalk:
  // Catwalk South Ledge (next to Xbox): x [+6, +15], z [+2, +10], y = +1.75m
  addBox(6, 15, 0.0, 1.75, 2, 10, mats.tile, 'floor', { onRadar: false });
  // Ramp from Catwalk Ledge (z=+2, y=+1.75) up to Short A Bridge (z=-6, y=+2.60)
  addRamp(6, 16, -6, 2, 2.60, 1.75, 'z', mats.tile);
  // T-side Catwalk Access Ramp (from East Mid z=+21, y=0.0 up to Catwalk Ledge z=+10, y=+1.75)
  addRamp(8, 15, 10, 21, 1.75, 0.0, 'z', mats.tile);

  // ICONIC XBOX CRATE in Mid (allows jumping from Mid directly onto Catwalk Ledge!)
  // Main Xbox at x [3.2, 6.0], z [4.5, 7.5], height 1.25m + lower step crate 0.65m
  addBox(3.2, 6.0, 0, 1.22, 4.5, 7.5, mats.metalCrate, 'crate');
  addBox(1.8, 3.2, 0, 0.62, 5.0, 7.2, mats.crate, 'crate');

  // =========================================================================
  // 3. OUTER PERIMETER SANDSTONE WALLS
  // =========================================================================
  addBox(-52, 52, -2, 8.5, 49.5, 52, mats.wall, 'wall');   // South Border (Behind T-Spawn)
  addBox(-52, 52, -2, 8.5, -52, -48, mats.wall, 'wall');   // North Border (Behind A & B Sites)
  addBox(-52, -48, -2, 8.5, -52, 52, mats.wall, 'wall');   // West Border (Behind B & Tunnels)
  addBox(48, 52, -2, 8.5, -52, 52, mats.wall, 'wall');     // East Border (Behind Long A & Pit)

  // =========================================================================
  // 4. MID LANE, MID DOUBLE DOORS & CT MID
  // =========================================================================
  // West Wall of Mid (separates Mid from B Tunnels, leaving Lower Tunnel opening at z [-4, +4]!)
  addBox(-10, -7.5, 0, 6.5, 4, 34, mats.wall, 'wall');     // South-West Mid wall
  addBox(-10, -7.5, 0, 6.5, -12, -4, mats.wall, 'wall');   // North-West Mid wall up to Mid Doors

  // East Wall of Mid (separates Mid from Outside Long, leaving Catwalk entrance at z [+18, +25])
  addBox(5.5, 8.0, 0, 6.5, 25, 34, mats.wall, 'wall');
  addBox(15.0, 18.0, 0, 6.5, -6, 26, mats.wall, 'wall');   // Divider between Catwalk & Long Doors/Long A

  // MID DOUBLE DOORS ("Двери Мид") at z = -12, x [-7.5, +5.5]
  addBox(-7.5, -3.9, 0, 6.5, -12.6, -11.4, mats.wall, 'wall');
  addBox(1.9, 6.0, 0, 6.5, -12.6, -11.4, mats.wall, 'wall');
  addBox(-3.9, 1.9, 3.4, 6.5, -12.6, -11.4, mats.wall, 'wall', { onRadar: false }); // Arch lintel above doors
  addDoubleDoors(-1.0, -12.0, 0, 0, 0.72); // Iconic sniper gap down Mid!

  // North wall of CT Mid (between B Site & A Site)
  addBox(-18, 18, -1.5, 7.5, -48, -43, mats.wall, 'wall');
  // Divider wall between CT Mid and A-Site West edge (North of Short A Bridge)
  addBox(16.5, 18.5, 0, 7.5, -43, -28, mats.wall, 'wall');

  // =========================================================================
  // 5. LONG DOORS ("Коробка"), LONG A, PIT & BLUE CAR
  // =========================================================================
  // Long Doors House walls (x [+18, +35], z [+12, +28]):
  // Entry from Outside Long at South (z=+28, doorway x [+24, +30])
  addBox(18, 24, 0, 6.8, 27, 29, mats.wall, 'wall');
  addBox(30, 48, 0, 6.8, 27, 29, mats.wall, 'wall'); // Wall separating Outside Long from Pit South!
  addBox(24, 30, 3.5, 6.8, 27, 29, mats.wall, 'wall', { onRadar: false });
  addDoubleDoors(27.0, 28.0, 0, 0, 0.85);

  // East wall of Long Doors chamber (separating chamber from Pit, x = +34, z [+14, +27])
  addBox(33.5, 35.5, -2, 6.8, 14, 27, mats.wall, 'wall');
  // North exit of Long Doors onto Long A (z = +13, doorway x [+24, +30])
  addBox(18, 24, 0, 6.8, 12, 14, mats.wall, 'wall');
  addBox(30, 35.5, 0, 6.8, 12, 14, mats.wall, 'wall');
  addBox(24, 30, 3.5, 6.8, 12, 14, mats.wall, 'wall', { onRadar: false });
  addDoubleDoors(27.0, 13.0, 0, 0, 0.85);
  // Long Doors roof for authentic enclosed "Коробка" feel
  addBox(18, 35.5, 6.2, 6.8, 12, 29, mats.tunnel, 'ceiling', { onRadar: false });

  // Inner wall separating Long A from Short A / CT Spawn East (x [+18, +26], z [-10, +12])
  addBox(18, 25.5, 0, 7.0, -10, 12, mats.wall, 'wall');

  // Blue Car Cover on Long A East wall (x [+43.5, +47.5], z [-6, +1])
  addBox(43.8, 47.5, 0, 1.05, -6.5, 0.5, mats.blueCar, 'car');
  addBox(44.2, 47.2, 1.05, 1.72, -4.8, -1.0, mats.blueCar, 'car');
  // Long A Corner Crate & Pit Side Cover
  addBox(25.5, 28.0, 0, 1.55, 2.5, 5.0, mats.crate, 'crate');
  addBox(44.5, 47.8, -1.7, 0.1, 21.5, 25.5, mats.crate, 'crate');

  // =========================================================================
  // 6. A BOMBSITE CRATES & GOOSE
  // =========================================================================
  // Classic A-Site Default & Triple Crates (on y = +2.6m platform!)
  addBox(26.5, 29.2, 2.6, 4.3, -37.5, -34.8, mats.metalCrate, 'crate');
  addBox(29.2, 31.6, 2.6, 4.1, -37.5, -35.2, mats.crate, 'crate');
  addBox(27.2, 29.4, 4.3, 5.6, -37.2, -35.1, mats.crate, 'crate'); // Stacked crate
  // A-Plat Long-peek crate
  addBox(34.5, 37.2, 2.6, 4.0, -33.5, -31.0, mats.crate, 'crate');
  // Goose back corner trim wall (North-East corner of A-Site: x ~41, z ~-46)
  addBox(43, 48, 0, 8.0, -48, -28, mats.wall, 'wall');

  // =========================================================================
  // 7. UPPER & LOWER B TUNNELS ("Верхний и Нижний туннель / Тёмка")
  // =========================================================================
  // T-Spawn West entrance into Upper B Tunnels: doorway at z = +28, x [-39, -31]
  addBox(-48, -39, 0, 6.5, 27, 29, mats.wall, 'wall');
  addBox(-31, -10, 0, 6.5, 27, 29, mats.wall, 'wall');

  // Wall dividing Upper/Lower Tunnels from B-Site South & Mid West:
  // East wall of Upper Tunnel (x = -25), leaving Lower Tunnel hallway at z [-4, +4]!
  addBox(-26, -23.5, 0, 6.0, 4, 28, mats.tunnel, 'wall');
  addBox(-26, -23.5, 0, 6.0, -14, -4, mats.tunnel, 'wall');

  // Lower B Tunnel North & South walls (corridor x [-24, -10], z [-4, +4])
  addBox(-24, -10, 0, 5.0, 4, 6, mats.tunnel, 'wall');
  addBox(-24, -10, 0, 5.0, -6, -4, mats.tunnel, 'wall');
  // Lower B Tunnel Roof
  addBox(-24, -8, 4.3, 5.0, -5, 5, mats.tunnel, 'ceiling', { onRadar: false });

  // Upper B Tunnel North exit into B Bombsite (z = -13, tunnel exit opening x [-41, -33])
  addBox(-48, -41, 0, 6.5, -14, -11.5, mats.tunnel, 'wall');
  addBox(-33, -18, 0, 6.5, -14, -11.5, mats.wall, 'wall');
  // Upper B Tunnel Vaulted Roof & Pillars
  addBox(-48, -24, 4.8, 5.6, -13, 28, mats.tunnel, 'ceiling', { onRadar: false });
  addBox(-37.5, -35.5, 0, 4.8, 7, 9, mats.tunnel, 'wall');
  addBox(-37.5, -35.5, 0, 4.8, -3, -1, mats.tunnel, 'wall');

  // =========================================================================
  // 8. B BOMBSITE ("Плент Б"), B DOORS & B WINDOW
  // =========================================================================
  // East Wall of B Bombsite (x = -18, z [-43, -14]) separating B Site from CT Mid:
  // Features B DOUBLE DOORS at z [-26.5, -20.5] AND jumpable B WINDOW at z [-37.5, -32.5]!
  addBox(-19.2, -17.4, 0, 6.8, -20.5, -13.5, mats.wall, 'wall');   // South of B Doors
  addBox(-19.2, -17.4, 0, 6.8, -32.5, -26.5, mats.wall, 'wall');   // Pillar between B Doors & B Window
  addBox(-19.2, -17.4, 0, 6.8, -43.5, -37.5, mats.wall, 'wall');   // North of B Window
  // Lintel above B Doors
  addBox(-19.2, -17.4, 3.4, 6.8, -26.5, -20.5, mats.wall, 'wall', { onRadar: false });
  addDoubleDoors(-18.3, -23.5, 0, Math.PI * 0.5, 0.85);

  // B WINDOW ("Окно Б"): Sill up to y = 1.02m, lintel above y = 3.1m (2.08m opening so players jump right through!)
  addBox(-19.2, -17.4, 0, 1.02, -37.5, -32.5, mats.trim, 'window_sill');
  addBox(-19.2, -17.4, 3.15, 6.8, -37.5, -32.5, mats.wall, 'wall', { onRadar: false });
  // Step blocks on both CT-Mid side and B-Site side of B Window for smooth mobile/bot entry
  addBox(-17.4, -15.6, 0, 0.52, -36.8, -33.2, mats.crate, 'step', { onRadar: false });
  addBox(-21.0, -19.2, 0, 0.52, -36.8, -33.2, mats.crate, 'step', { onRadar: false });

  // B Bombsite Classic Crates, Double Stack & Car Closet
  addBox(-36.5, -33.5, 0, 1.8, -35.0, -32.0, mats.metalCrate, 'crate'); // Main B Plant Pillar Crate
  addBox(-33.5, -31.0, 0, 1.45, -34.8, -32.4, mats.crate, 'crate');
  addBox(-36.2, -33.8, 1.8, 3.2, -34.7, -32.3, mats.crate, 'crate');    // Double stack
  // Back Plat raised stage on B North-West corner
  addBox(-48, -39, 0, 0.85, -48, -37, mats.tile, 'floor', { onRadar: false });
  addBox(-44.5, -41.8, 0.85, 2.25, -42.5, -39.8, mats.crate, 'crate');
  // B Closet / Car cover near Tunnel exit
  addBox(-46.8, -43.5, 0, 1.4, -22.5, -18.5, mats.blueCar, 'car');
  // T-Spawn center cover wall so T-Spawn isn't 100% exposed across entire width, leaving Suicide Mid lane open!
  addBox(-20, -11, 0, 3.6, 35.5, 37.5, mats.wall, 'wall');
  addBox(9, 17, 0, 3.6, 35.5, 37.5, mats.wall, 'wall');

  // =========================================================================
  // 9. BOMBSITE RED PAINTED BOUNDARIES, 'A' / 'B' WALL SIGNS & SKYLINE PALMS
  // =========================================================================
  const signA = makeSignDecal('A');
  const signB = makeSignDecal('B');

  const addDecalPlane = (x, y, z, w, h, rotX, rotY, mat) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.set(rotX, rotY, 0);
    mapGroup.add(m);
  };

  // Floor target zone outlines on A and B
  addDecalPlane(29.5, 2.63, -36.5, 13, 11, -Math.PI / 2, 0, mats.bombsiteDecal);
  addDecalPlane(-35.0, 0.03, -33.5, 12, 11, -Math.PI / 2, 0, mats.bombsiteDecal);

  // Iconic red circled 'A' and 'B' painted signs
  addDecalPlane(31.0, 5.2, -47.9, 2.6, 2.6, 0, 0, signA);            // Goose / A back wall
  addDecalPlane(28.0, 4.6, -13.9, 2.2, 2.2, 0, 0, signA);            // Long A arrow sign
  addDecalPlane(-35.0, 3.6, -47.9, 2.6, 2.6, 0, 0, signB);           // B back wall
  addDecalPlane(-17.3, 2.8, -28.8, 2.0, 2.0, 0, Math.PI / 2, signB); // Outside B Doors

  // Decorative Desert Skyline (Minaret domes & Palm trees outside walls for authentic CS2 Dust 2 atmosphere)
  const domeMat = new THREE.MeshStandardMaterial({ color: 0xe6cda6, roughness: 0.8 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5738, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x4b7738, roughness: 0.8, side: THREE.DoubleSide });

  const skylineSpots = [
    [-34, -57], [28, -58], [58, -18], [57, 26], [-57, 16], [0, 59]
  ];
  for (const [sx, sz] of skylineSpots) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 14, 12), mats.wall);
    tower.position.set(sx, 7, sz);
    mapGroup.add(tower);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.3, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), domeMat);
    dome.position.set(sx, 14, sz);
    mapGroup.add(dome);
  }

  const palmSpots = [
    [-22, 47], [22, 47], [46, -12], [-45, -45], [14, -46]
  ];
  for (const [px, pz] of palmSpots) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 7.5, 7), trunkMat);
    trunk.position.set(px, 3.75, pz);
    mapGroup.add(trunk);
    for (let f = 0; f < 6; f++) {
      const frond = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), leafMat);
      const ang = (f / 6) * Math.PI * 2;
      frond.position.set(px + Math.cos(ang) * 1.5, 7.3, pz + Math.sin(ang) * 1.5);
      frond.rotation.y = -ang;
      frond.rotation.z = -0.35;
      mapGroup.add(frond);
    }
  }

  // =========================================================================
  // 10. CS2 BRIGHT GOLDEN DESERT LIGHTING & SKY
  // =========================================================================
  scene.background = new THREE.Color(0x9bc7e6);
  scene.fog = new THREE.FogExp2(0xe6d6bc, 0.0052);

  const hemi = new THREE.HemisphereLight(0xdff0ff, 0xd4b07b, 0.92);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff3db, 2.05);
  sun.position.set(38, 64, 32);
  sun.castShadow = true;
  sun.shadow.mapSize.width = 2048;
  sun.shadow.mapSize.height = 2048;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 165;
  const d = 58;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.0006;
  scene.add(sun);

  return world;
}

// Dust 2 Callout Lookup for CS2 Radar HUD ("Местоположение на карте")
export function getDust2Callout(x, y, z) {
  if (z > 33) return 'База Т (T-Spawn)';
  if (x > 20 && z < -27 && y > 1.5) return 'Плент А (A-Site)';
  if (x < -18 && z < -14) return 'Плент Б (B-Site)';
  if (x > 34 && z > 12) return 'Яма (Pit)';
  if (x > 18 && z >= 12 && z <= 29) return 'Коробка (Long Doors)';
  if (x > 24 && z >= -27 && z < 12) return 'Длина А (Long A)';
  if (x >= 5 && x <= 19 && z >= -28 && z <= 12 && y > 1.3) return 'Зига / Шорт (Short A)';
  if (x >= 2 && x <= 26 && z >= -22 && z <= -10 && y < -0.3) return 'База КТ (CT-Spawn)';
  if (x < -23 && z >= -13 && z <= 29) return 'Верхний туннель (Upper B)';
  if (x >= -24 && x <= -8 && z >= -6 && z <= 6) return 'Тёмка / Нижний туннель';
  if (x >= -19 && x <= 4 && z < -12) return 'КТ-Мид (CT Mid)';
  if (x >= -10 && x <= 8 && z >= -12 && z <= 33) return 'Мид (Middle)';
  return 'Окрестности (Outside)';
}
