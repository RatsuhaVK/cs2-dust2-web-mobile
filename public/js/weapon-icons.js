// High-Definition Studio Armory Icon Renderer for Counter-Strike 1.6 Weapons & Tactical Gear
// Generates crisp, lifelike 460x184 HiDPI side-profile illustrations with brushed steel gradients,
// laminated wood grain, stamped receiver rivets, translucent magazines, optical lens reflections & drop shadows.

const ICON_CACHE = new Map();

function poly(ctx, pts, fill, stroke = null, lineWidth = 1.2) {
  if (!pts.length) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function rrect(ctx, x, y, w, h, r, fill, stroke = null, lineWidth = 1.1) {
  const rad = Math.min(r, Math.abs(w) * 0.5, Math.abs(h) * 0.5);
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(x, y, w, h, rad);
  } else {
    ctx.rect(x, y, w, h);
  }
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function metalGrad(ctx, y0, y1, dark = '#1a2028', mid = '#4a5564', hi = '#8896a8') {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, mid);
  g.addColorStop(0.24, hi);
  g.addColorStop(0.55, mid);
  g.addColorStop(0.88, dark);
  g.addColorStop(1, '#11151b');
  return g;
}

function chromeGrad(ctx, y0, y1) {
  return metalGrad(ctx, y0, y1, '#39424d', '#9ba7b5', '#eef5ff');
}

function oliveGrad(ctx, y0, y1) {
  return metalGrad(ctx, y0, y1, '#222b1e', '#47583d', '#6d825f');
}

function polymerGrad(ctx, y0, y1) {
  return metalGrad(ctx, y0, y1, '#101317', '#262c35', '#424c5a');
}

function woodGrad(ctx, y0, y1) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#7a3e18');
  g.addColorStop(0.28, '#aa5b28');
  g.addColorStop(0.62, '#7d3f19');
  g.addColorStop(1, '#431f0a');
  return g;
}

function drawWoodGrain(ctx, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = 'rgba(42, 16, 4, 0.36)';
  ctx.lineWidth = 1.1;
  for (let i = -2; i < 9; i++) {
    const yy = y + i * 5.2;
    ctx.beginPath();
    ctx.moveTo(x - 5, yy);
    ctx.bezierCurveTo(x + w * 0.35, yy - 3.5, x + w * 0.68, yy + 4, x + w + 6, yy - 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTriggerAndGuard(ctx, gx, gy, gw = 26, gh = 19, color = '#1c222b') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(gx + 2, gy + gh * 0.78);
  ctx.quadraticCurveTo(gx + gw * 0.5, gy + gh, gx + gw, gy + gh * 0.72);
  ctx.lineTo(gx + gw, gy);
  ctx.stroke();

  // Curved steel trigger
  ctx.strokeStyle = '#9aa6b4';
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(gx + gw * 0.48, gy + 1);
  ctx.quadraticCurveTo(gx + gw * 0.32, gy + gh * 0.56, gx + gw * 0.56, gy + gh * 0.68);
  ctx.stroke();
  ctx.restore();
}

function drawSerrations(ctx, x, y, count, spacing, height, color = 'rgba(10,14,18,0.68)') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < count; i++) {
    const sx = x + i * spacing;
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(sx - 1.5, y + height);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRivets(ctx, pts, r = 1.6) {
  for (const [x, y] of pts) {
    ctx.fillStyle = '#0e1217';
    ctx.beginPath();
    ctx.arc(x, y, r + 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7f8c9b';
    ctx.beginPath();
    ctx.arc(x - 0.3, y - 0.3, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPicatinny(ctx, x, y, len, toothW = 4.2, gap = 2.6, h = 3.5) {
  ctx.fillStyle = '#252c35';
  ctx.fillRect(x, y + h * 0.45, len, h * 0.55);
  for (let px = x; px < x + len - toothW; px += toothW + gap) {
    ctx.fillStyle = '#5c6878';
    ctx.fillRect(px, y, toothW, h);
    ctx.fillStyle = '#151920';
    ctx.fillRect(px + toothW, y + 1, gap, h - 1);
  }
}

function drawTelescopicScope(ctx, cx, y, length, bellR = 11, lensTint = '#2ef2a8') {
  const half = length * 0.5;
  const x0 = cx - half;
  const x1 = cx + half;

  // Scope rings / mounts
  rrect(ctx, cx - length * 0.24, y + 4, 9, 13, 1.5, '#1b2028', '#495463', 1);
  rrect(ctx, cx + length * 0.16, y + 4, 9, 13, 1.5, '#1b2028', '#495463', 1);

  // Main tube
  const tubeG = metalGrad(ctx, y - 6, y + 7, '#141920', '#36404d', '#738296');
  rrect(ctx, x0 + 14, y - 5.5, length - 28, 11, 2, tubeG, '#11161c', 1);

  // Rear eyepiece bell
  poly(ctx, [
    [x0, y - bellR * 0.82],
    [x0 + 16, y - 5.5],
    [x0 + 16, y + 5.5],
    [x0, y + bellR * 0.82]
  ], tubeG, '#10151b', 1);

  // Front objective bell
  poly(ctx, [
    [x1 - 20, y - 5.5],
    [x1, y - bellR],
    [x1, y + bellR],
    [x1 - 20, y + 5.5]
  ], tubeG, '#10151b', 1);

  // Elevation & windage turrets
  rrect(ctx, cx - 6, y - 12, 12, 7, 1.5, '#222933', '#616f82', 1);
  ctx.fillStyle = '#0f141a';
  ctx.fillRect(cx - 4, y - 9, 8, 1.5);

  // Multi-coated glowing front glass lens reflection
  const lg = ctx.createLinearGradient(x1 - 3, y - bellR, x1 + 2, y + bellR);
  lg.addColorStop(0, lensTint);
  lg.addColorStop(0.5, '#102838');
  lg.addColorStop(1, '#58c4ff');
  ctx.fillStyle = lg;
  ctx.fillRect(x1 - 2.6, y - bellR + 1.5, 2.6, bellR * 2 - 3);
}

function drawSuppressor(ctx, x, y, len, h, label = '.45 CAL') {
  const g = metalGrad(ctx, y, y + h, '#12161c', '#333b46', '#677485');
  rrect(ctx, x, y, len, h, 2.5, g, '#0e1217', 1.1);
  // Subtle knurling & baffle seams
  ctx.strokeStyle = 'rgba(15, 20, 26, 0.55)';
  ctx.lineWidth = 1;
  for (let bx = x + 10; bx < x + len - 6; bx += 12) {
    ctx.beginPath();
    ctx.moveTo(bx, y + 1);
    ctx.lineTo(bx, y + h - 1);
    ctx.stroke();
  }
  if (len > 48 && label) {
    ctx.fillStyle = 'rgba(215, 226, 240, 0.42)';
    ctx.font = 'bold 6.5px monospace';
    ctx.fillText(label, x + 9, y + h * 0.66);
  }
}

function drawCurvedMag(ctx, x, y, w, h, bend, grad, ribs = 4) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + bend * 0.45, y + h * 0.55, x + bend, y + h);
  ctx.lineTo(x + bend + w * 0.92, y + h - 3);
  ctx.quadraticCurveTo(x + w + bend * 0.42, y + h * 0.52, x + w, y);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#11161c';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  if (ribs > 0) {
    ctx.clip();
    ctx.strokeStyle = 'rgba(12, 16, 22, 0.5)';
    ctx.lineWidth = 1.4;
    for (let i = 1; i <= ribs; i++) {
      const t = i / (ribs + 1);
      const rx = x + bend * t * 0.7;
      const ry = y + h * t;
      ctx.beginPath();
      ctx.moveTo(rx - 4, ry);
      ctx.lineTo(rx + w + 8, ry - 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPistolGrip(ctx, x, y, w, h, rake, fill, textured = true) {
  const pts = [
    [x, y],
    [x + w, y],
    [x + w - rake, y + h],
    [x - rake - 2, y + h - 2]
  ];
  poly(ctx, pts, fill, '#10141a', 1.2);
  if (textured) {
    poly(ctx, [
      [x + 4, y + 6],
      [x + w - 4, y + 6],
      [x + w - rake - 3, y + h - 6],
      [x - rake + 2, y + h - 7]
    ], 'rgba(12, 15, 20, 0.42)', 'rgba(255,255,255,0.08)', 0.8);
  }
}

// ============================================================================
// INDIVIDUAL LIFELIKE WEAPON & EQUIPMENT ILLUSTRATIONS (460 x 184 CANVAS)
// ============================================================================
const DRAWERS = {
  // 1. PISTOLS
  glock(ctx) {
    ctx.save();
    ctx.translate(18, 6);
    // Grip & polymer frame
    drawPistolGrip(ctx, 150, 74, 42, 74, 18, polymerGrad(ctx, 74, 150));
    rrect(ctx, 150, 65, 132, 16, 3, polymerGrad(ctx, 65, 81), '#0e1217', 1.1);
    drawTriggerAndGuard(ctx, 191, 80, 32, 22, '#181d24');
    // Accessory rail notch
    ctx.fillStyle = '#0e1217';
    ctx.fillRect(252, 77, 18, 3);
    // Matte square Austrian slide
    rrect(ctx, 144, 40, 142, 27, 3, metalGrad(ctx, 40, 67, '#14181e', '#333b46', '#677486'), '#0c1015', 1.3);
    // Ejection port (silver barrel hood)
    rrect(ctx, 202, 43, 30, 11, 1.5, metalGrad(ctx, 43, 54, '#2b323c', '#768394', '#bcc8d8'), '#151a20', 0.9);
    drawSerrations(ctx, 153, 44, 7, 3.6, 19);
    // Barrel muzzle + iron sights
    rrect(ctx, 285, 47, 8, 11, 1.5, '#2b323b', '#0f1318', 1);
    ctx.fillStyle = '#dfe8f5';
    ctx.fillRect(148, 36, 6, 4);
    ctx.fillRect(276, 36, 4, 4);
    // Magazine baseplate
    rrect(ctx, 127, 145, 46, 7, 2, '#14181e', '#3a4350', 1);
    drawRivets(ctx, [[188, 72], [202, 72], [164, 75]], 1.4);
    ctx.restore();
  },

  usps(ctx) {
    ctx.save();
    ctx.translate(-12, 6);
    // Polymer USP frame + checkered grip
    drawPistolGrip(ctx, 130, 76, 44, 72, 14, polymerGrad(ctx, 76, 148));
    rrect(ctx, 126, 66, 128, 16, 3, polymerGrad(ctx, 66, 82), '#0d1116', 1.1);
    drawTriggerAndGuard(ctx, 172, 81, 33, 23, '#171c22');
    // Hammer
    poly(ctx, [[125, 47], [116, 42], [119, 54], [127, 56]], '#5d6978', '#11151b', 1);
    // Two-tone Brushed Stainless Slide (iconic CS 1.6 K&M .45 Tactical)
    rrect(ctx, 124, 39, 132, 28, 3, metalGrad(ctx, 39, 67, '#303843', '#7f8c9e', '#d6e0ee'), '#141920', 1.3);
    rrect(ctx, 182, 42, 28, 12, 1.5, '#1d232b', '#0d1116', 1);
    drawSerrations(ctx, 133, 44, 6, 4, 19, 'rgba(20,26,34,0.65)');
    // Raised suppressor sights
    ctx.fillStyle = '#1b2028';
    ctx.fillRect(129, 33, 7, 6);
    ctx.fillRect(247, 34, 5, 5);
    // Threaded barrel adapter + Knight's .45 Tactical Suppressor
    rrect(ctx, 256, 47, 8, 11, 1, '#39424e');
    drawSuppressor(ctx, 263, 41, 124, 23, 'K&M .45 TACTICAL');
    rrect(ctx, 112, 145, 46, 7, 2, '#14181e', '#444e5c', 1);
    ctx.restore();
  },

  p228(ctx) {
    ctx.save();
    ctx.translate(22, 6);
    // Ergonomic SIG grip
    drawPistolGrip(ctx, 152, 73, 45, 73, 13, polymerGrad(ctx, 73, 146));
    rrect(ctx, 146, 63, 124, 16, 3, metalGrad(ctx, 63, 79, '#171c23', '#313a46', '#566375'), '#0e1217', 1.1);
    drawTriggerAndGuard(ctx, 196, 78, 30, 22, '#222832');
    // Spur hammer & decocker lever
    poly(ctx, [[146, 46], [137, 41], [139, 51], [147, 54]], '#6f7d8f', '#11151b', 1);
    rrect(ctx, 174, 68, 16, 5, 1.5, '#596678', '#11151b', 0.9);
    // Compact Swiss blued-steel slide with stepped profile
    poly(ctx, [
      [144, 39], [268, 39], [272, 44], [272, 64], [144, 64]
    ], metalGrad(ctx, 39, 64, '#1b222c', '#485568', '#8c9db3'), '#0f141a', 1.3);
    rrect(ctx, 198, 42, 27, 11, 1.5, chromeGrad(ctx, 42, 53), '#181e26', 0.9);
    drawSerrations(ctx, 152, 44, 6, 3.8, 17);
    ctx.fillStyle = '#e7effa';
    ctx.fillRect(149, 35, 6, 4);
    ctx.fillRect(262, 35, 4, 4);
    ctx.restore();
  },

  deagle(ctx) {
    ctx.save();
    ctx.translate(10, 4);
    // Heavy combat wrap-around rubber grip
    drawPistolGrip(ctx, 134, 78, 49, 76, 16, polymerGrad(ctx, 78, 154));
    // Brushed Chrome Frame
    rrect(ctx, 128, 66, 152, 17, 3, chromeGrad(ctx, 66, 83), '#1d242d', 1.2);
    drawTriggerAndGuard(ctx, 182, 82, 35, 24, '#596575');
    poly(ctx, [[128, 44], [117, 38], [120, 52], [130, 56]], '#a4b2c2', '#1b212a', 1);
    // Iconic massive .50 AE triangular/stepped Desert Eagle barrel & slide
    poly(ctx, [
      [126, 34], [304, 34], [312, 41], [312, 67], [126, 67]
    ], chromeGrad(ctx, 34, 67), '#1b222c', 1.4);
    // Top scope rib cuts
    for (let rx = 208; rx < 292; rx += 14) {
      ctx.fillStyle = '#252d38';
      ctx.fillRect(rx, 34, 7, 3.5);
    }
    // Black gas piston cutout & open bolt carrier contrast
    poly(ctx, [[192, 41], [235, 41], [229, 55], [192, 55]], '#202630', '#12161c', 1);
    drawSerrations(ctx, 136, 42, 7, 4.2, 20, 'rgba(30,38,48,0.65)');
    // Safety switch
    ctx.fillStyle = '#222832';
    ctx.beginPath();
    ctx.arc(146, 49, 4, 0, Math.PI * 2);
    ctx.fill();
    // Heavy .50 muzzle crown & sights
    ctx.fillStyle = '#181e26';
    ctx.fillRect(132, 29, 8, 5);
    ctx.fillRect(298, 29, 6, 5);
    rrect(ctx, 114, 151, 51, 7, 2, '#252c36', '#697789', 1);
    ctx.restore();
  },

  elite(ctx) {
    // Twin overlapping Dual Beretta 92FS pistols (Silver Inox + Blued Steel)
    const drawBeretta = (ox, oy, isSilver) => {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(0.86, 0.86);
      const slideG = isSilver ? chromeGrad(ctx, 36, 64) : metalGrad(ctx, 36, 64, '#141a24', '#384659', '#778aa3');
      const frameG = isSilver ? metalGrad(ctx, 62, 80, '#444e5b', '#93a0b0', '#dce6f2') : metalGrad(ctx, 62, 80, '#131820', '#2b3442', '#526073');
      drawPistolGrip(ctx, 138, 72, 44, 72, 15, polymerGrad(ctx, 72, 144));
      // Medallion on Beretta grip
      ctx.fillStyle = isSilver ? '#d8b25c' : '#8ea2ba';
      ctx.beginPath();
      ctx.arc(151, 106, 5, 0, Math.PI * 2);
      ctx.fill();
      rrect(ctx, 132, 62, 142, 15, 3, frameG, '#10151c', 1.1);
      drawTriggerAndGuard(ctx, 181, 77, 32, 22, isSilver ? '#6d7a8a' : '#212934');
      // Beretta open-top slide exposing rounded barrel
      rrect(ctx, 186, 39, 92, 13, 4, isSilver ? '#7d8a99' : '#586678', '#141920', 1);
      poly(ctx, [
        [130, 38], [192, 38], [198, 49], [274, 49], [276, 63], [130, 63]
      ], slideG, '#10151c', 1.3);
      // Extended protruding barrel tip
      rrect(ctx, 276, 44, 14, 10, 2, isSilver ? '#c5d1e0' : '#738296', '#141920', 1);
      drawSerrations(ctx, 138, 43, 6, 3.8, 16);
      poly(ctx, [[130, 43], [120, 38], [123, 50], [131, 53]], '#718093', '#12171e', 1);
      ctx.restore();
    };
    drawBeretta(14, -6, false);
    drawBeretta(64, 18, true);
  },

  fiveseven(ctx) {
    ctx.save();
    ctx.translate(18, 6);
    // Ergonomic Belgian polymer lower with textured stippling
    drawPistolGrip(ctx, 146, 74, 44, 74, 13, polymerGrad(ctx, 74, 148));
    rrect(ctx, 140, 63, 142, 17, 4, polymerGrad(ctx, 63, 80), '#0d1116', 1.1);
    drawTriggerAndGuard(ctx, 188, 79, 34, 22, '#222831');
    drawPicatinny(ctx, 236, 78, 38, 4, 2.5, 3);
    // Distinctive tactical grey-olive FN Five-seveN polymer-jacketed slide
    poly(ctx, [
      [138, 39], [276, 39], [286, 46], [286, 64], [138, 64]
    ], metalGrad(ctx, 39, 64, '#232825', '#4c5650', '#86948c'), '#101412', 1.3);
    rrect(ctx, 198, 43, 30, 10, 1.5, chromeGrad(ctx, 43, 53), '#181e24', 0.9);
    drawSerrations(ctx, 147, 44, 6, 3.8, 16);
    drawSerrations(ctx, 255, 45, 5, 3.5, 14);
    // Tall adjustable combat sights
    ctx.fillStyle = '#181d23';
    ctx.fillRect(143, 33, 9, 6);
    ctx.fillRect(272, 34, 5, 5);
    rrect(ctx, 286, 47, 6, 8, 1.5, '#9aa8b8', '#141920', 0.9);
    ctx.restore();
  },

  // 2. SHOTGUNS
  m3(ctx) {
    ctx.save();
    ctx.translate(0, 6);
    // Classic full shotgun buttstock
    poly(ctx, [
      [18, 92], [18, 134], [64, 114], [116, 94], [126, 74], [108, 70], [64, 82]
    ], polymerGrad(ctx, 70, 134), '#0d1116', 1.3);
    // Rubber recoil pad
    rrect(ctx, 14, 91, 6, 44, 2, '#0c0f13');
    // Steel M3 Super 90 Receiver
    poly(ctx, [
      [122, 60], [216, 60], [220, 65], [220, 86], [120, 86]
    ], metalGrad(ctx, 60, 86, '#171d24', '#3d4756', '#7b8a9e'), '#0e1319', 1.3);
    // Chrome bolt carrier in ejection port
    rrect(ctx, 162, 65, 34, 9, 2, chromeGrad(ctx, 65, 74), '#171c23', 0.9);
    drawTriggerAndGuard(ctx, 132, 86, 25, 16, '#1d232c');
    // Long 12-gauge barrel + under-barrel 8-shell magazine tube
    rrect(ctx, 220, 61, 214, 8.5, 1.5, metalGrad(ctx, 61, 70, '#141920', '#3d4857', '#8393a8'), '#0d1117', 1);
    rrect(ctx, 220, 73, 196, 8, 2, metalGrad(ctx, 73, 81, '#12171d', '#313a47', '#667487'), '#0d1117', 1);
    // Barrel clamp & front bead sight
    rrect(ctx, 386, 60, 8, 22, 1.5, '#202730', '#586577', 0.9);
    poly(ctx, [[424, 55], [431, 61], [422, 61]], '#d6e0ee', '#11161d', 0.9);
    // Ribbed Pump-Action Fore-end
    rrect(ctx, 248, 70, 96, 19, 4, woodGrad(ctx, 70, 89), '#1a0e06', 1.2);
    drawWoodGrain(ctx, 248, 70, 96, 19);
    for (let gx = 258; gx < 336; gx += 7) {
      ctx.fillStyle = 'rgba(18, 8, 2, 0.55)';
      ctx.fillRect(gx, 72, 3, 15);
    }
    ctx.restore();
  },

  xm1014(ctx) {
    ctx.save();
    ctx.translate(0, 6);
    // Benelli M4 tactical collapsible skeleton stock + pistol grip
    rrect(ctx, 18, 84, 20, 44, 3, '#14181f', '#39424f', 1.2);
    rrect(ctx, 36, 76, 84, 8, 2, metalGrad(ctx, 76, 84, '#181e26', '#465262', '#8292a6'), '#0e1319', 1);
    poly(ctx, [[36, 108], [96, 84], [102, 89], [38, 118]], '#262e38', '#0e1218', 1);
    drawPistolGrip(ctx, 118, 84, 25, 44, 10, polymerGrad(ctx, 84, 128));
    // Tactical Receiver + Top Picatinny Rail + Ghost-Ring Rear Sight
    poly(ctx, [
      [114, 58], [224, 58], [228, 64], [228, 85], [114, 85]
    ], metalGrad(ctx, 58, 85, '#192028', '#424d5c', '#7c8b9f'), '#0e1218', 1.3);
    drawPicatinny(ctx, 134, 53.5, 76, 4.2, 2.5, 4);
    rrect(ctx, 122, 49, 10, 9, 1.5, '#1d232c', '#5b687a', 1);
    rrect(ctx, 168, 64, 36, 9, 2, chromeGrad(ctx, 64, 73), '#171c22', 0.9);
    drawTriggerAndGuard(ctx, 138, 85, 24, 15, '#1c222a');
    // Semi-auto barrel + magazine tube + ergonomic dual-piece polymer handguard
    rrect(ctx, 228, 60, 198, 9, 1.5, metalGrad(ctx, 60, 69, '#151b22', '#424e5e', '#8b9cb2'), '#0e1319', 1);
    rrect(ctx, 228, 72, 188, 8.5, 2, metalGrad(ctx, 72, 81, '#141920', '#333d4a', '#68768a'), '#0e1319', 1);
    poly(ctx, [
      [228, 68], [336, 68], [344, 75], [336, 88], [232, 88]
    ], polymerGrad(ctx, 68, 88), '#0d1117', 1.2);
    drawSerrations(ctx, 246, 72, 11, 7, 13);
    // Tall winged tactical front sight
    poly(ctx, [[406, 48], [414, 48], [417, 60], [404, 60]], '#202730', '#5c697b', 1);
    ctx.restore();
  },

  // 3. SUB-MACHINE GUNS (SMGs)
  mac10(ctx) {
    ctx.save();
    ctx.translate(34, 4);
    // Folded/extended wire stock
    ctx.strokeStyle = '#536070';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(118, 60);
    ctx.lineTo(44, 60);
    ctx.lineTo(40, 88);
    ctx.stroke();
    // Stamped sheet-steel boxy Ingram receiver
    rrect(ctx, 116, 46, 148, 36, 2.5, metalGrad(ctx, 46, 82, '#141920', '#353f4c', '#6e7d90'), '#0c1016', 1.4);
    // Top charging knob slot & round cocking knob
    rrect(ctx, 184, 37, 12, 10, 2, '#4a5564', '#0f1318', 1);
    rrect(ctx, 174, 53, 30, 10, 1.5, '#191f27', '#0c1015', 1);
    drawRivets(ctx, [[128, 74], [198, 74], [248, 74]], 1.7);
    // Rear grip + long straight 30-rd .45 ACP magazine protruding below grip
    rrect(ctx, 154, 82, 26, 84, 2, metalGrad(ctx, 82, 166, '#12161c', '#2d3642', '#556273'), '#0d1116', 1.2);
    drawPistolGrip(ctx, 148, 80, 38, 52, 4, polymerGrad(ctx, 80, 132));
    drawTriggerAndGuard(ctx, 186, 82, 26, 18, '#1d232c');
    // Stubby threaded barrel + iconic front canvas assault strap
    rrect(ctx, 264, 56, 30, 13, 2, metalGrad(ctx, 56, 69, '#192028', '#465262', '#8293a8'), '#0e1218', 1.1);
    poly(ctx, [[271, 69], [282, 69], [286, 114], [267, 114]], '#3f4739', '#1b2018', 1.1);
    ctx.strokeStyle = '#8b99a8';
    ctx.lineWidth = 2;
    ctx.strokeRect(269, 68, 15, 7);
    ctx.restore();
  },

  tmp(ctx) {
    ctx.save();
    ctx.translate(16, 6);
    // Compact Steyr TMP polymer receiver
    rrect(ctx, 98, 50, 148, 30, 4, polymerGrad(ctx, 50, 80), '#0d1117', 1.3);
    rrect(ctx, 146, 55, 32, 10, 2, metalGrad(ctx, 55, 65, '#262e38', '#627082', '#9aa8ba'), '#11161d', 0.9);
    // Rear charging handle & sights
    rrect(ctx, 88, 55, 12, 8, 2, '#414b58', '#0f1319', 1);
    ctx.fillStyle = '#5a6677';
    ctx.fillRect(104, 45, 8, 5);
    ctx.fillRect(234, 45, 6, 5);
    // Straight magazine inside central grip + forward vertical grip
    rrect(ctx, 140, 80, 24, 82, 2, metalGrad(ctx, 80, 162, '#141920', '#313a46', '#5b687a'), '#0d1116', 1.1);
    drawPistolGrip(ctx, 134, 78, 36, 52, 4, polymerGrad(ctx, 78, 130));
    drawTriggerAndGuard(ctx, 170, 79, 26, 18, '#1e242d');
    // Integrated front vertical foregrip
    rrect(ctx, 218, 79, 20, 44, 4, polymerGrad(ctx, 79, 123), '#0d1117', 1.2);
    // Thick matte black Schmidt TMP suppressor
    drawSuppressor(ctx, 246, 48, 132, 28, 'SCHMIDT 9×19 SILENCED');
    ctx.restore();
  },

  mp5(ctx) {
    ctx.save();
    ctx.translate(4, 4);
    // Fixed HK A2 polymer buttstock
    poly(ctx, [
      [22, 68], [22, 116], [68, 104], [122, 84], [122, 62]
    ], polymerGrad(ctx, 62, 116), '#0d1117', 1.3);
    // Iconic HK MP5 stamped steel upper receiver + diopter drum rear sight
    rrect(ctx, 120, 54, 136, 27, 3, metalGrad(ctx, 54, 81, '#161c24', '#3b4554', '#79889c'), '#0d1218', 1.3);
    rrect(ctx, 126, 44, 14, 11, 2, '#252d37', '#5d6b7d', 1);
    // Fluted receiver ribs
    ctx.fillStyle = 'rgba(15, 20, 26, 0.55)';
    ctx.fillRect(142, 62, 74, 4);
    rrect(ctx, 188, 59, 28, 9, 1.5, chromeGrad(ctx, 59, 68), '#141920', 0.9);
    // Lower trigger housing & pistol grip + red fire selector dot
    drawPistolGrip(ctx, 146, 80, 28, 48, 10, polymerGrad(ctx, 80, 128));
    drawTriggerAndGuard(ctx, 174, 81, 23, 16, '#1c222a');
    ctx.fillStyle = '#e53935';
    ctx.beginPath();
    ctx.arc(162, 84, 2.2, 0, Math.PI * 2);
    ctx.fill();
    // Curved 30-rd 9mm steel magazine
    drawCurvedMag(ctx, 208, 80, 22, 68, 16, metalGrad(ctx, 80, 148, '#141920', '#333d4a', '#647387'), 3);
    // Wide tropical ribbed MP5 handguard + hooded ring front sight + tri-lug barrel
    poly(ctx, [
      [254, 57], [352, 59], [346, 83], [254, 84]
    ], polymerGrad(ctx, 57, 84), '#0c1015', 1.2);
    drawSerrations(ctx, 266, 62, 10, 7.2, 18);
    // Cocking tube + hooded front sight
    rrect(ctx, 254, 51, 108, 8, 2, metalGrad(ctx, 51, 59, '#171d25', '#424e5e', '#7e8fa4'), '#0e1319', 1);
    ctx.strokeStyle = '#4a5666';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(356, 48, 6, 0, Math.PI * 2);
    ctx.stroke();
    rrect(ctx, 362, 59, 34, 8, 1.5, metalGrad(ctx, 59, 67, '#181e26', '#4a5666', '#8d9eb5'), '#0f141a', 1);
    ctx.restore();
  },

  ump45(ctx) {
    ctx.save();
    ctx.translate(4, 4);
    // Skeleton folding polymer stock
    rrect(ctx, 20, 62, 14, 52, 3, '#151920', '#3c4552', 1.2);
    poly(ctx, [[34, 64], [126, 58], [126, 67], [34, 74]], polymerGrad(ctx, 58, 74), '#0e1218', 1.1);
    poly(ctx, [[34, 102], [126, 76], [126, 84], [34, 111]], polymerGrad(ctx, 76, 111), '#0e1218', 1.1);
    // Tall angular HK UMP-45 polymer upper receiver
    poly(ctx, [
      [124, 48], [342, 48], [346, 54], [346, 82], [124, 82]
    ], metalGrad(ctx, 48, 82, '#151a21', '#313a46', '#5c697a'), '#0c1015', 1.3);
    drawPicatinny(ctx, 140, 44, 186, 4.5, 2.8, 4);
    rrect(ctx, 198, 56, 34, 10, 1.5, chromeGrad(ctx, 56, 66), '#141920', 0.9);
    // Cooling vents on handguard + side rail
    for (let vx = 266; vx < 328; vx += 14) {
      rrect(ctx, vx, 55, 9, 5, 1.5, '#101419');
    }
    rrect(ctx, 268, 70, 62, 5, 1, '#1b212a', '#485464', 0.9);
    // Straight vertical .45 ACP 25-rd magazine + pistol grip
    drawPistolGrip(ctx, 148, 82, 28, 50, 8, polymerGrad(ctx, 82, 132));
    drawTriggerAndGuard(ctx, 176, 82, 24, 16, '#1e242d');
    rrect(ctx, 214, 82, 24, 76, 2, polymerGrad(ctx, 82, 158), '#0c1016', 1.2);
    // Witness holes on .45 mag
    for (let wy = 98; wy < 146; wy += 12) {
      ctx.fillStyle = '#d4a347';
      ctx.beginPath();
      ctx.arc(226, wy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    // Barrel & front sight hood
    rrect(ctx, 346, 61, 40, 9, 1.5, metalGrad(ctx, 61, 70, '#181e26', '#465364', '#8697ad'), '#0e1319', 1);
    rrect(ctx, 332, 39, 9, 9, 1.5, '#202630', '#5a6779', 1);
    ctx.restore();
  },

  p90(ctx) {
    ctx.save();
    ctx.translate(18, 8);
    // Iconic futuristic ergonomic FN P90 bullpup monoblock polymer body
    poly(ctx, [
      [38, 58], [336, 58], [352, 68], [352, 92], [326, 114],
      [286, 114], [274, 96], [238, 96], [224, 122], [188, 122],
      [174, 98], [116, 102], [44, 122], [32, 116]
    ], metalGrad(ctx, 58, 122, '#161b22', '#2f3845', '#556375'), '#0c1016', 1.5);

    // Dual ergonomic thumbhole cutouts!
    poly(ctx, [
      [200, 76], [230, 76], [234, 96], [196, 98]
    ], '#0e131a', '#485465', 1.2);
    poly(ctx, [
      [282, 74], [316, 74], [320, 95], [286, 95]
    ], '#0e131a', '#485465', 1.2);

    // Translucent amber top horizontal 50-rd magazine with visible brass 5.7x28mm rounds!
    rrect(ctx, 88, 46, 198, 13, 3, 'rgba(186, 122, 38, 0.58)', '#22190c', 1.2);
    for (let bx = 98; bx < 274; bx += 5.5) {
      ctx.fillStyle = '#e5b85b';
      ctx.fillRect(bx, 49, 3.2, 7.5);
    }

    // Elevated P90 optical reflex sight arch
    poly(ctx, [
      [226, 46], [244, 24], [314, 24], [328, 58], [306, 58], [298, 36], [254, 36], [246, 46]
    ], metalGrad(ctx, 24, 58, '#1a2028', '#3e4959', '#77879c'), '#0e1319', 1.2);
    rrect(ctx, 262, 26, 36, 9, 2, '#1b2430', '#5bc4ff', 1);

    // Flash hider muzzle
    rrect(ctx, 352, 66, 32, 10, 2, metalGrad(ctx, 66, 76, '#1a2028', '#4c596b', '#8d9eb5'), '#0e1319', 1.1);
    drawRivets(ctx, [[64, 76], [142, 76], [336, 74]], 1.8);
    ctx.restore();
  },

  // 4. ASSAULT & SNIPER RIFLES
  galil(ctx) {
    ctx.save();
    ctx.translate(2, 6);
    // Tubular steel skeleton folding stock
    rrect(ctx, 14, 66, 10, 48, 2, '#161b22', '#495463', 1.1);
    rrect(ctx, 24, 68, 96, 6, 2, metalGrad(ctx, 68, 74, '#181e26', '#4a5666', '#8293a8'), '#0e1319', 1);
    poly(ctx, [[24, 104], [120, 82], [120, 88], [24, 111]], '#353f4d', '#0e1319', 1);
    // Milled Israeli Galil steel receiver + upturned charging handle
    poly(ctx, [
      [120, 56], [234, 56], [238, 62], [238, 86], [120, 86]
    ], metalGrad(ctx, 56, 86, '#171d25', '#3b4655', '#768599'), '#0d1218', 1.3);
    rrect(ctx, 186, 46, 9, 14, 2, '#7d8c9f', '#12171e', 1);
    drawPistolGrip(ctx, 134, 86, 25, 46, 10, polymerGrad(ctx, 86, 132));
    drawTriggerAndGuard(ctx, 160, 86, 22, 15, '#1e242d');
    // Long 35-round curved steel 5.56 magazine
    drawCurvedMag(ctx, 198, 85, 25, 74, 22, metalGrad(ctx, 85, 159, '#151a22', '#343e4c', '#647387'), 4);
    // Squared ribbed polymer/wood handguard + gas tube + long barrel & birdcage flash hider
    rrect(ctx, 238, 64, 88, 20, 3, polymerGrad(ctx, 64, 84), '#0c1015', 1.2);
    drawSerrations(ctx, 248, 67, 10, 7.2, 14);
    rrect(ctx, 238, 56, 84, 7, 1.5, '#343e4b', '#0f1319', 1);
    rrect(ctx, 326, 65, 92, 7.5, 1, metalGrad(ctx, 65, 73, '#171d25', '#475464', '#8b9cb2'), '#0e1319', 1);
    poly(ctx, [[322, 46], [330, 46], [334, 65], [320, 65]], '#27303b', '#5a6779', 1);
    rrect(ctx, 418, 63.5, 22, 10.5, 2, '#3c4756', '#0e1319', 1);
    ctx.restore();
  },

  famas(ctx) {
    ctx.save();
    ctx.translate(10, 6);
    // French FAMAS F1 bullpup lower stock, receiver & handguard
    poly(ctx, [
      [24, 64], [346, 64], [352, 72], [346, 90], [220, 90],
      [212, 98], [94, 98], [66, 114], [24, 114]
    ], polymerGrad(ctx, 64, 114), '#0c1016', 1.4);
    // Iconic tall full-length French carry-handle arch!
    poly(ctx, [
      [114, 64], [126, 30], [326, 30], [338, 64],
      [318, 64], [310, 43], [142, 43], [134, 64]
    ], polymerGrad(ctx, 30, 64), '#0c1016', 1.4);
    // Charging lever under carry handle & folded side bipod legs
    rrect(ctx, 206, 46, 26, 7, 2, '#697789', '#12161d', 1);
    rrect(ctx, 228, 70, 104, 5, 2, '#4b5768', '#11151c', 0.9);
    // Central pistol grip + Rear bullpup 25-rd straight/slightly-curved STANAG magazine
    drawPistolGrip(ctx, 186, 90, 26, 48, 10, polymerGrad(ctx, 90, 138));
    drawTriggerAndGuard(ctx, 212, 90, 24, 16, '#1f252e');
    drawCurvedMag(ctx, 84, 98, 25, 62, 6, metalGrad(ctx, 98, 160, '#181e26', '#3c4756', '#6f7f94'), 3);
    // Rifle barrel & grenade-ring flash suppressor
    rrect(ctx, 350, 69, 68, 8, 1.5, metalGrad(ctx, 69, 77, '#181e26', '#4a5768', '#8d9fb5'), '#0e1319', 1);
    rrect(ctx, 416, 67, 18, 12, 2, '#353f4d', '#0e1319', 1);
    ctx.restore();
  },

  ak47(ctx) {
    ctx.save();
    ctx.translate(2, 4);
    // Rich laminated Russian hardwood buttstock
    poly(ctx, [
      [14, 74], [14, 122], [58, 108], [116, 86], [118, 66], [66, 68]
    ], woodGrad(ctx, 66, 122), '#241004', 1.3);
    drawWoodGrain(ctx, 14, 66, 106, 56);
    rrect(ctx, 11, 74, 4, 48, 1, '#181d24');

    // Stamped steel CV-47 / AKM receiver with cover ribs, rivets & selector lever scratch
    poly(ctx, [
      [116, 56], [242, 56], [246, 63], [246, 87], [116, 87]
    ], metalGrad(ctx, 56, 87, '#151a22', '#384250', '#707f93'), '#0c1016', 1.4);
    // Dust cover seam & bolt carrier
    ctx.strokeStyle = '#11161d';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(118, 66);
    ctx.lineTo(238, 66);
    ctx.stroke();
    rrect(ctx, 184, 61, 38, 9, 2, chromeGrad(ctx, 61, 70), '#151a21', 0.9);
    // Selector lever
    rrect(ctx, 156, 70, 48, 5, 2, '#4d5969', '#11151c', 1);
    drawRivets(ctx, [[128, 80], [140, 72], [226, 80], [234, 71]], 1.6);

    // Bakelite/wood pistol grip + iconic deep-curved 7.62x39mm ribbed steel magazine
    drawPistolGrip(ctx, 134, 87, 25, 46, 11, woodGrad(ctx, 87, 133), false);
    drawTriggerAndGuard(ctx, 160, 87, 23, 15, '#1b212a');
    drawCurvedMag(ctx, 198, 86, 28, 76, 30, metalGrad(ctx, 86, 162, '#141920', '#333d4a', '#68778b'), 5);

    // Upper & lower laminated wood handguards with 2 vent slots
    rrect(ctx, 246, 56, 74, 10, 3, woodGrad(ctx, 56, 66), '#241004', 1.1);
    poly(ctx, [[246, 67], [326, 67], [322, 85], [246, 86]], woodGrad(ctx, 67, 86), '#241004', 1.2);
    drawWoodGrain(ctx, 246, 56, 80, 30);
    rrect(ctx, 272, 65, 11, 3.5, 1, '#101318');
    rrect(ctx, 289, 65, 11, 3.5, 1, '#101318');

    // Barrel, 45-degree gas block, cleaning rod & iconic triangular AK front sight + slant brake
    rrect(ctx, 324, 66, 106, 7.5, 1, metalGrad(ctx, 66, 74, '#151b22', '#445162', '#8a9bb2'), '#0d1218', 1);
    rrect(ctx, 326, 75, 86, 2.5, 1, '#556375');
    poly(ctx, [[320, 56], [346, 56], [356, 66], [324, 66]], '#2e3744', '#0e1319', 1.1);
    poly(ctx, [[402, 43], [412, 43], [418, 66], [400, 66]], '#252d38', '#566477', 1.1);
    poly(ctx, [[430, 65], [444, 68], [440, 74], [430, 74]], '#394452', '#0e1319', 1);
    ctx.restore();
  },

  m4a1s(ctx) {
    ctx.save();
    ctx.translate(-2, 4);
    // Collapsible 4-position CAR/LE M4 tactical buttstock + buffer tube
    rrect(ctx, 74, 63, 46, 12, 2, '#28303b', '#0f1319', 1);
    poly(ctx, [
      [14, 60], [78, 60], [80, 86], [56, 86], [30, 112], [14, 112]
    ], polymerGrad(ctx, 60, 112), '#0c1016', 1.3);

    // Forged AR-15 upper & lower receiver + removable M4 carry handle
    poly(ctx, [
      [118, 56], [224, 56], [228, 86], [190, 90], [118, 84]
    ], metalGrad(ctx, 56, 90, '#161c24', '#394352', '#738397'), '#0d1218', 1.3);
    drawPicatinny(ctx, 126, 52, 92, 4, 2.5, 4);
    // M4A1 Carry Handle Arch
    poly(ctx, [
      [126, 52], [134, 35], [210, 35], [216, 52],
      [202, 52], [198, 43], [146, 43], [142, 52]
    ], metalGrad(ctx, 35, 52, '#181e26', '#3e4959', '#77879c'), '#0e1319', 1.2);
    // Ejection port dust cover & magazine well
    rrect(ctx, 168, 62, 34, 9, 1.5, '#556375', '#12171e', 0.9);
    drawPistolGrip(ctx, 132, 85, 25, 47, 11, polymerGrad(ctx, 85, 132));
    drawTriggerAndGuard(ctx, 158, 86, 22, 14, '#1e242d');

    // Grey 30-rd STANAG 5.56 aluminum magazine
    drawCurvedMag(ctx, 190, 88, 26, 68, 12, metalGrad(ctx, 88, 156, '#1e252e', '#495668', '#8394aa'), 3);

    // Cylindrical ribbed M4 carbine handguard + delta ring + A-frame front sight
    rrect(ctx, 226, 57, 8, 27, 1.5, '#252d37', '#566477', 1);
    rrect(ctx, 234, 58, 88, 25, 5, polymerGrad(ctx, 58, 83), '#0c1015', 1.2);
    drawSerrations(ctx, 242, 61, 11, 6.8, 19);
    poly(ctx, [[324, 36], [332, 36], [342, 66], [322, 66]], '#262f3a', '#59677a', 1.1);

    // Carbine barrel + attached Maverick M4A1 Tactical Suppressor
    rrect(ctx, 322, 65, 32, 8, 1, '#4c596b', '#0f141a', 1);
    drawSuppressor(ctx, 352, 59, 102, 20, 'M4A1 5.56 NATO');
    ctx.restore();
  },

  ssg08(ctx) {
    ctx.save();
    ctx.translate(2, 8);
    // Steyr Scout lightweight grey-black polymer sniper chassis with integrated folded bipod fore-end
    poly(ctx, [
      [16, 74], [16, 116], [64, 104], [116, 92], [134, 108], [154, 108],
      [164, 88], [344, 84], [352, 74], [344, 68], [120, 68], [72, 74]
    ], metalGrad(ctx, 68, 116, '#181d24', '#333d4a', '#5d6b7d'), '#0d1117', 1.3);
    // Buttpad spacers
    rrect(ctx, 12, 74, 6, 42, 1.5, '#0c0f13');
    // Bolt-action steel receiver + turned-down bolt knob + 10-rd flush/box mag
    rrect(ctx, 134, 58, 96, 14, 2, metalGrad(ctx, 58, 72, '#171d25', '#445060', '#8394aa'), '#0e1319', 1.1);
    ctx.strokeStyle = '#9aaabb';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(164, 66);
    ctx.lineTo(156, 82);
    ctx.stroke();
    ctx.fillStyle = '#1b212a';
    ctx.beginPath();
    ctx.arc(155, 84, 4.5, 0, Math.PI * 2);
    ctx.fill();
    drawTriggerAndGuard(ctx, 152, 88, 22, 15, '#1d232c');
    rrect(ctx, 188, 88, 26, 20, 2, '#1a2028', '#485464', 1);

    // Long free-floated fluted Scout sniper barrel
    rrect(ctx, 230, 61, 208, 7, 1.5, metalGrad(ctx, 61, 68, '#161c24', '#4a5768', '#95a7bf'), '#0e1319', 1);
    // Forward-mounted / traditional Scout telescopic sniper scope
    drawTelescopicScope(ctx, 212, 42, 126, 10, '#3bf5ff');
    ctx.restore();
  },

  sg552(ctx) {
    ctx.save();
    ctx.translate(4, 6);
    // Swiss SIG SG 552 olive-drab skeleton side-folding stock
    poly(ctx, [
      [18, 66], [28, 66], [120, 62], [120, 70], [32, 76], [32, 104], [120, 82], [120, 90], [18, 114]
    ], oliveGrad(ctx, 62, 114), '#10150e', 1.2);

    // Swiss grey-steel stamped upper & lower receiver
    poly(ctx, [
      [120, 56], [242, 56], [244, 86], [120, 86]
    ], metalGrad(ctx, 56, 86, '#1b2128', '#434f5e', '#7e8ea3'), '#0e1319', 1.3);
    drawPicatinny(ctx, 134, 52, 92, 4, 2.5, 4);
    // Compact Swiss ACOG / 1.5x Combat Optical Scope!
    drawTelescopicScope(ctx, 178, 38, 84, 8.5, '#35ff9d');

    drawPistolGrip(ctx, 134, 86, 25, 46, 10, oliveGrad(ctx, 86, 132));
    drawTriggerAndGuard(ctx, 160, 86, 22, 15, '#1f252e');

    // Translucent smoke-polymer Swiss 30-rd magazine with visible brass cartridges!
    ctx.save();
    drawCurvedMag(ctx, 198, 86, 26, 68, 12, 'rgba(64, 74, 70, 0.72)', 0);
    for (let ry = 94; ry < 146; ry += 5) {
      ctx.fillStyle = 'rgba(222, 178, 84, 0.78)';
      ctx.fillRect(204 + (ry - 94) * 0.14, ry, 14, 3);
    }
    ctx.restore();

    // Ribbed olive-drab SG 552 commando handguard + gas block + flash hider
    poly(ctx, [[242, 58], [344, 60], [340, 83], [242, 85]], oliveGrad(ctx, 58, 85), '#10150e', 1.2);
    drawSerrations(ctx, 254, 62, 10, 7.5, 18);
    rrect(ctx, 342, 64, 64, 8, 1.5, metalGrad(ctx, 64, 72, '#181e26', '#4a5768', '#8c9eb5'), '#0e1319', 1);
    rrect(ctx, 404, 62.5, 22, 11, 2, '#353f4d', '#0e1319', 1);
    ctx.restore();
  },

  aug(ctx) {
    ctx.save();
    ctx.translate(10, 6);
    // Iconic Steyr AUG olive-green bullpup polymer stock & receiver
    poly(ctx, [
      [20, 64], [254, 64], [262, 74], [250, 92], [192, 92],
      [182, 102], [108, 102], [74, 118], [20, 118]
    ], oliveGrad(ctx, 64, 118), '#11160f', 1.4);

    // Metallic receiver rail + integrated angled Swarovski 1.5x optical scope handle!
    poly(ctx, [
      [152, 64], [170, 38], [264, 38], [274, 64],
      [256, 64], [250, 48], [182, 48], [172, 64]
    ], metalGrad(ctx, 38, 64, '#181e26', '#3d4756', '#79899e'), '#0e1319', 1.3);
    // Glowing green lens on Swarovski AUG scope
    ctx.fillStyle = '#40ffa2';
    ctx.fillRect(263, 39, 3, 9);

    // Central pistol grip with full-hand trigger guard + folding front vertical foregrip
    drawPistolGrip(ctx, 176, 90, 25, 48, 9, oliveGrad(ctx, 90, 138));
    poly(ctx, [[198, 90], [222, 90], [216, 134], [192, 134]], 'rgba(0,0,0,0)', '#2b3626', 2.4);
    drawPistolGrip(ctx, 266, 82, 20, 46, 6, oliveGrad(ctx, 82, 128));

    // Rear bullpup waffle-pattern 30-rd translucent/polymer magazine
    drawCurvedMag(ctx, 82, 100, 26, 64, 12, metalGrad(ctx, 100, 164, '#242922', '#4c5446', '#7b8572'), 4);

    // Long Steyr AUG quick-change rifle barrel + gas block + tulip flash hider
    rrect(ctx, 256, 66, 152, 8, 1.5, metalGrad(ctx, 66, 74, '#171d25', '#495667', '#8fa1b8'), '#0e1319', 1);
    rrect(ctx, 274, 58, 28, 9, 2, '#2b333f', '#5a6779', 1);
    rrect(ctx, 406, 64.5, 22, 11, 2, '#353f4d', '#0e1319', 1);
    ctx.restore();
  },

  sg550(ctx) {
    ctx.save();
    ctx.translate(2, 8);
    // Precision Swiss SG 550 Sniper stock with adjustable cheekpiece
    poly(ctx, [
      [12, 70], [12, 116], [56, 106], [116, 88], [116, 64]
    ], polymerGrad(ctx, 64, 116), '#0c1015', 1.3);
    rrect(ctx, 34, 59, 54, 8, 3, '#252d37', '#566477', 1);

    // Long Swiss steel receiver
    rrect(ctx, 116, 58, 120, 27, 2.5, metalGrad(ctx, 58, 85, '#192028', '#424e5e', '#7e8fa4'), '#0e1319', 1.3);
    drawPistolGrip(ctx, 130, 85, 24, 45, 9, polymerGrad(ctx, 85, 130));
    drawTriggerAndGuard(ctx, 155, 85, 21, 14, '#1e242d');
    // 20/30-rd translucent sniper box magazine
    drawCurvedMag(ctx, 192, 85, 24, 54, 7, 'rgba(68, 78, 76, 0.78)', 3);

    // Dual-turret Sniper Scope
    drawTelescopicScope(ctx, 178, 38, 132, 10.5, '#42f5ff');

    // Long precision handguard + folded under-barrel bipod + match sniper barrel
    rrect(ctx, 236, 60, 112, 21, 3, oliveGrad(ctx, 60, 81), '#10150e', 1.2);
    drawSerrations(ctx, 246, 63, 12, 7.5, 15);
    rrect(ctx, 256, 82, 88, 5, 2, '#3a4452', '#0f1319', 1);
    rrect(ctx, 348, 65, 86, 7.5, 1, metalGrad(ctx, 65, 73, '#171d25', '#4c596b', '#93a5bd'), '#0e1319', 1);
    rrect(ctx, 430, 63.5, 18, 10.5, 2, '#323c49', '#0e1319', 1);
    ctx.restore();
  },

  awp(ctx) {
    ctx.save();
    ctx.translate(2, 8);
    // Iconic Accuracy International Arctic Warfare Olive-Green Thumbhole Polymer Chassis!
    poly(ctx, [
      [12, 68], [12, 120], [54, 118], [76, 104], [124, 118], [148, 118],
      [158, 92], [312, 86], [318, 74], [312, 68], [94, 68], [76, 62], [34, 62]
    ], oliveGrad(ctx, 62, 120), '#0f140d', 1.5);
    rrect(ctx, 8, 68, 6, 52, 2, '#0d1014');

    // Thumbhole cutout in AWP stock!
    rrect(ctx, 92, 78, 36, 22, 7, '#0d1218', '#2a3624', 1.4);

    // Heavy steel bolt-action receiver + bolt handle + 10-rd detachable steel box mag
    rrect(ctx, 134, 56, 112, 14, 2, metalGrad(ctx, 56, 70, '#151b22', '#3d4857', '#7b8b9f'), '#0d1218', 1.2);
    ctx.strokeStyle = '#8b9cb2';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(164, 64);
    ctx.lineTo(155, 80);
    ctx.stroke();
    ctx.fillStyle = '#151a21';
    ctx.beginPath();
    ctx.arc(154, 82, 5, 0, Math.PI * 2);
    ctx.fill();

    drawTriggerAndGuard(ctx, 148, 90, 22, 15, '#1b212a');
    rrect(ctx, 188, 89, 34, 26, 2, metalGrad(ctx, 89, 115, '#151a21', '#313b48', '#5c6a7d'), '#0d1117', 1.1);
    // Folded front bipod legs
    rrect(ctx, 258, 86, 68, 6, 2, '#2d3642', '#0e1319', 1);

    // Heavy free-floated .338 Lapua Magnum fluted barrel + large dual-chamber muzzle brake
    rrect(ctx, 246, 59.5, 178, 8.5, 1, metalGrad(ctx, 59, 68, '#151b22', '#475466', '#92a4bc'), '#0d1218', 1.1);
    rrect(ctx, 422, 57, 24, 13.5, 2, metalGrad(ctx, 57, 71, '#1a2028', '#4c596b', '#8697ad'), '#0d1218', 1.2);
    ctx.fillStyle = '#0d1116';
    ctx.fillRect(428, 60, 4, 7.5);
    ctx.fillRect(436, 60, 4, 7.5);

    // Massive Magnum Dual-Zoom Sniper Scope
    drawTelescopicScope(ctx, 196, 36, 152, 12.5, '#35ffb2');
    ctx.restore();
  },

  g3sg1(ctx) {
    ctx.save();
    ctx.translate(2, 8);
    // HK G3SG1 battle-sniper stock with cheek riser + olive/dark furniture
    poly(ctx, [
      [12, 70], [12, 118], [58, 106], [118, 86], [118, 64]
    ], polymerGrad(ctx, 64, 118), '#0c1015', 1.3);
    rrect(ctx, 36, 59, 52, 7, 2.5, '#2b333d', '#586678', 1);

    // Stamped steel HK G3 roller-delayed receiver
    rrect(ctx, 118, 56, 122, 28, 2.5, metalGrad(ctx, 56, 84, '#161c24', '#3b4655', '#76869b'), '#0d1218', 1.3);
    rrect(ctx, 174, 62, 34, 9, 1.5, chromeGrad(ctx, 62, 71), '#151a21', 0.9);
    drawPistolGrip(ctx, 132, 84, 25, 47, 10, polymerGrad(ctx, 84, 131));
    drawTriggerAndGuard(ctx, 158, 84, 22, 15, '#1d232c');

    // Straight 20-rd 7.62x51mm NATO steel waffle box magazine!
    rrect(ctx, 194, 84, 30, 56, 2, metalGrad(ctx, 84, 140, '#181e26', '#3c4756', '#6d7d92'), '#0d1218', 1.2);
    for (let wy = 92; wy < 134; wy += 9) {
      ctx.fillStyle = 'rgba(14, 18, 24, 0.52)';
      ctx.fillRect(198, wy, 22, 3);
    }

    // Claw-mount HK Telescopic Sniper Scope
    drawTelescopicScope(ctx, 178, 36, 136, 11, '#ffc845');

    // Long wide G3 sniper handguard + bipod + cocking tube + long 7.62 barrel & flash hider
    poly(ctx, [[240, 62], [352, 63], [348, 83], [240, 84]], oliveGrad(ctx, 62, 84), '#10150e', 1.2);
    rrect(ctx, 240, 55, 110, 7, 2, '#323c49', '#0e1319', 1);
    rrect(ctx, 264, 84, 82, 5, 2, '#2e3744', '#0e1319', 1);
    rrect(ctx, 350, 65, 74, 8, 1, metalGrad(ctx, 65, 73, '#171d25', '#495667', '#8fa1b8'), '#0e1319', 1);
    rrect(ctx, 422, 63.5, 22, 11, 2, '#353f4d', '#0e1319', 1);
    ctx.restore();
  },

  // 5. MACHINE GUN (M249 PARA)
  m249(ctx) {
    ctx.save();
    ctx.translate(2, 6);
    // Heavy FN Minimi / M249 Para tubular buttstock + shoulder rest
    rrect(ctx, 14, 62, 12, 56, 3, '#161b22', '#4c5869', 1.2);
    rrect(ctx, 26, 65, 86, 7, 2, metalGrad(ctx, 65, 72, '#181e26', '#4a5768', '#8394aa'), '#0e1319', 1);
    rrect(ctx, 26, 98, 86, 7, 2, metalGrad(ctx, 98, 105, '#181e26', '#4a5768', '#8394aa'), '#0e1319', 1);

    // Massive M249 steel LMG receiver + top feed cover + carry handle
    rrect(ctx, 112, 52, 152, 36, 3, metalGrad(ctx, 52, 88, '#151b22', '#3a4554', '#75859a'), '#0c1016', 1.4);
    rrect(ctx, 124, 45, 118, 9, 3, metalGrad(ctx, 45, 54, '#1b222c', '#4c596b', '#8a9bb2'), '#0e1319', 1.1);
    // Top carry handle
    rrect(ctx, 232, 33, 34, 8, 3, '#222933', '#5a6779', 1.1);
    ctx.fillStyle = '#5c6a7d';
    ctx.fillRect(244, 41, 6, 11);
    drawRivets(ctx, [[124, 64], [124, 78], [176, 78], [248, 64], [248, 78]], 1.8);

    drawPistolGrip(ctx, 134, 88, 26, 48, 9, polymerGrad(ctx, 88, 136));
    drawTriggerAndGuard(ctx, 161, 88, 23, 15, '#1e242d');

    // Olive-drab 100-round M249 polymer box magazine + exposed brass 5.56 link belt!
    rrect(ctx, 192, 92, 58, 64, 5, oliveGrad(ctx, 92, 156), '#0f140d', 1.4);
    rrect(ctx, 200, 102, 42, 42, 3, 'rgba(16, 22, 14, 0.36)', 'rgba(255,255,255,0.08)', 1);
    // Visible brass ammo belt feeding up into feed tray!
    for (let i = 0; i < 6; i++) {
      const by = 66 + i * 4.6;
      ctx.fillStyle = '#eab955';
      ctx.fillRect(204, by, 18, 3.2);
      ctx.fillStyle = '#262e38';
      ctx.fillRect(210, by, 5, 3.2);
    }

    // Perforated barrel heatshield + lower handguard + folded bipod + heavy barrel
    rrect(ctx, 264, 53, 98, 14, 2, metalGrad(ctx, 53, 67, '#192028', '#465364', '#7e8fa4'), '#0e1319', 1.1);
    for (let hx = 274; hx < 352; hx += 11) {
      ctx.fillStyle = '#0e1217';
      ctx.fillRect(hx, 57, 6, 5);
    }
    rrect(ctx, 264, 68, 92, 20, 3, polymerGrad(ctx, 68, 88), '#0c1015', 1.2);
    rrect(ctx, 276, 89, 86, 6, 2, '#323c49', '#0e1319', 1);
    rrect(ctx, 362, 59, 64, 9, 1.5, metalGrad(ctx, 59, 68, '#171d25', '#4c596b', '#93a5bd'), '#0e1319', 1.1);
    poly(ctx, [[396, 42], [404, 42], [408, 59], [394, 59]], '#262f3a', '#5a6779', 1.1);
    rrect(ctx, 424, 57.5, 20, 12, 2, '#36404e', '#0e1319', 1);
    ctx.restore();
  },

  // 6. MELEE & SPECIAL EQUIPMENT
  knife(ctx) {
    ctx.save();
    ctx.translate(10, 4);
    ctx.rotate(-0.08);
    // Pommel & ribbed combat rubber handle
    rrect(ctx, 48, 86, 14, 34, 4, metalGrad(ctx, 86, 120, '#1c222b', '#4d5969', '#8a9bb2'), '#0e1319', 1.2);
    rrect(ctx, 60, 88, 98, 30, 6, polymerGrad(ctx, 88, 118), '#0c1015', 1.4);
    for (let gx = 72; gx < 148; gx += 12) {
      rrect(ctx, gx, 89, 6, 28, 2, 'rgba(10, 13, 17, 0.65)');
    }
    // Crossguard
    rrect(ctx, 156, 72, 12, 62, 3, metalGrad(ctx, 72, 134, '#222933', '#5c6a7d', '#9fb0c7'), '#0e1319', 1.3);

    // Classic CS 1.6 Badlands Bowie / Tactical Combat Blade with clip-point & bevel shine!
    poly(ctx, [
      [168, 83], [326, 83], [396, 98], [344, 118], [168, 118]
    ], chromeGrad(ctx, 83, 118), '#1c232d', 1.4);
    // Lower razor bevel
    poly(ctx, [
      [168, 106], [354, 106], [396, 98], [344, 118], [168, 118]
    ], metalGrad(ctx, 98, 118, '#586678', '#b8c6d8', '#ffffff'));
    // Blood fuller groove & spine serrations
    rrect(ctx, 186, 92, 124, 5, 2.5, '#343e4c', 'rgba(255,255,255,0.35)', 0.8);
    for (let sx = 180; sx < 244; sx += 8) {
      poly(ctx, [[sx, 83], [sx + 4, 77], [sx + 7, 83]], '#93a3b8', '#1c232d', 0.9);
    }
    ctx.restore();
  },

  kevlar(ctx, withHelmet = false) {
    ctx.save();
    const ox = withHelmet ? 132 : 168;
    // Tactical Ballistic Plate Carrier Vest
    poly(ctx, [
      [ox + 22, 30], [ox + 44, 30], [ox + 52, 52], [ox + 72, 52], [ox + 80, 30], [ox + 102, 30],
      [ox + 118, 66], [ox + 112, 152], [ox + 12, 152], [ox + 6, 66]
    ], metalGrad(ctx, 30, 152, '#151c24', '#2c3847', '#4b5d73'), '#0c1016', 1.6);

    // Trauma armor plate outline & MOLLE webbing rows
    rrect(ctx, ox + 24, 62, 76, 76, 8, 'rgba(14, 19, 26, 0.45)', '#5c708a', 1.2);
    for (let my = 74; my < 128; my += 14) {
      rrect(ctx, ox + 28, my, 68, 7, 1.5, '#202935', '#10151c', 1);
      for (let mx = ox + 40; mx < ox + 90; mx += 14) {
        ctx.fillStyle = '#4f6075';
        ctx.fillRect(mx, my, 2.5, 7);
      }
    }

    if (withHelmet) {
      // Tactical PASGT / FAST Kevlar Helmet with NVG shroud & visor next to vest
      const hx = 286;
      const hy = 94;
      ctx.beginPath();
      ctx.arc(hx + 44, hy + 18, 44, Math.PI * 1.03, -0.05);
      ctx.lineTo(hx + 90, hy + 28);
      ctx.quadraticCurveTo(hx + 56, hy + 26, hx + 30, hy + 42);
      ctx.lineTo(hx + 2, hy + 36);
      ctx.closePath();
      ctx.fillStyle = metalGrad(ctx, hy - 28, hy + 44, '#18212b', '#364659', '#677d96');
      ctx.fill();
      ctx.strokeStyle = '#0d1218';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Side tactical rail & front NVG mount + chinstrap
      rrect(ctx, hx + 28, hy + 2, 34, 8, 2, '#1d242e', '#58697d', 1);
      rrect(ctx, hx + 76, hy - 6, 10, 16, 2, '#242c38', '#6a7c92', 1);
      ctx.strokeStyle = '#252e3a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(hx + 24, hy + 36);
      ctx.quadraticCurveTo(hx + 46, hy + 64, hx + 70, hy + 28);
      ctx.stroke();
    }
    ctx.restore();
  },

  kevlar_helmet(ctx) {
    DRAWERS.kevlar(ctx, true);
  },

  flash(ctx) {
    ctx.save();
    ctx.translate(184, 18);
    // M84 Stun Grenade: hexagonal cast steel top & bottom + perforated brushed aluminum flash cylinder
    rrect(ctx, 20, 44, 52, 86, 4, chromeGrad(ctx, 44, 130), '#1b222c', 1.4);
    rrect(ctx, 14, 34, 64, 14, 3, metalGrad(ctx, 34, 48, '#232b36', '#566477', '#94a5bc'), '#11161d', 1.3);
    rrect(ctx, 14, 126, 64, 14, 3, metalGrad(ctx, 126, 140, '#232b36', '#566477', '#94a5bc'), '#11161d', 1.3);
    // Cyan/blue tactical identification band + flash emission holes
    ctx.fillStyle = '#29b6f6';
    ctx.fillRect(21, 56, 50, 7);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        ctx.fillStyle = '#12171e';
        ctx.beginPath();
        ctx.arc(31 + c * 15, 76 + r * 18, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Fuse head, safety spoon lever & pull pin ring
    rrect(ctx, 34, 14, 24, 20, 2, '#5c697a', '#141920', 1.2);
    poly(ctx, [[56, 16], [78, 28], [82, 108], [75, 110], [71, 33], [56, 23]], '#4b5945', '#141a12', 1.2);
    ctx.strokeStyle = '#e0e8f5';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(25, 24, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  },

  he(ctx) {
    ctx.save();
    ctx.translate(182, 18);
    // M67 Olive-Drab Fragmentation Sphere Body
    const g = ctx.createRadialGradient(38, 76, 8, 48, 90, 54);
    g.addColorStop(0, '#789161');
    g.addColorStop(0.45, '#465936');
    g.addColorStop(1, '#1c2615');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(48, 92, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#10160c';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Yellow high-explosive stencil band & equatorial seam
    ctx.strokeStyle = '#f5c242';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(4, 78);
    ctx.quadraticCurveTo(48, 88, 92, 78);
    ctx.stroke();

    ctx.fillStyle = '#f5c242';
    ctx.font = 'bold 9px monospace';
    ctx.fillText('COMP B · HE', 19, 104);

    // Steel M213 fuse assembly, green spoon lever & pull ring
    rrect(ctx, 35, 22, 26, 24, 2, metalGrad(ctx, 22, 46, '#28303b', '#697789', '#b8c6d8'), '#141920', 1.2);
    poly(ctx, [[60, 24], [90, 40], [102, 106], [94, 109], [83, 46], [60, 32]], '#556844', '#141a10', 1.2);
    ctx.strokeStyle = '#e5edf8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(24, 32, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  },

  smoke(ctx) {
    ctx.save();
    ctx.translate(184, 16);
    // M18 Cylindrical Tactical Smoke Canister
    rrect(ctx, 18, 38, 58, 108, 5, metalGrad(ctx, 38, 146, '#2c3531', '#5c6b64', '#94a69e'), '#121815', 1.5);
    // Top & bottom rolled steel rims
    rrect(ctx, 15, 35, 64, 7, 2, '#9aa8b6', '#171d24', 1.1);
    rrect(ctx, 15, 141, 64, 7, 2, '#9aa8b6', '#171d24', 1.1);
    // Tactical mint-green / white marking band + stencil text
    ctx.fillStyle = '#a5d6a7';
    ctx.fillRect(19, 60, 56, 18);
    ctx.fillStyle = '#132018';
    ctx.font = 'bold 9.5px monospace';
    ctx.fillText('M18 SMOKE', 22, 73);
    ctx.fillStyle = 'rgba(225, 236, 230, 0.65)';
    ctx.font = 'bold 7.5px monospace';
    ctx.fillText('AN-M18 TAC', 23, 102);

    // M201A1 Fuse, spoon & pin ring
    rrect(ctx, 35, 16, 24, 20, 2, '#697789', '#141920', 1.2);
    poly(ctx, [[58, 18], [82, 30], [86, 122], [79, 124], [75, 35], [58, 25]], '#4a5766', '#12171e', 1.2);
    ctx.strokeStyle = '#e5edf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(25, 25, 9.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  },

  nvg(ctx) {
    ctx.save();
    ctx.translate(106, 20);
    // Head harness straps & top mount bridge
    ctx.strokeStyle = '#2a333d';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(124, 76, 84, Math.PI * 1.08, -0.08);
    ctx.stroke();

    rrect(ctx, 64, 44, 120, 26, 6, polymerGrad(ctx, 44, 70), '#0d1117', 1.4);
    rrect(ctx, 108, 22, 32, 26, 4, metalGrad(ctx, 22, 48, '#1a2028', '#465364', '#7e8fa4'), '#0e1319', 1.2);

    // Dual Binocular Nightvision Tubes with glowing emerald-phosphor objective lenses!
    for (const lx of [84, 164]) {
      rrect(ctx, lx - 24, 58, 48, 56, 10, polymerGrad(ctx, 58, 114), '#0c1015', 1.4);
      // Ribbed focus rings
      rrect(ctx, lx - 26, 74, 52, 12, 3, '#2b3440', '#546275', 1);
      // Outer lens bezel
      ctx.fillStyle = '#141920';
      ctx.beginPath();
      ctx.arc(lx, 104, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5c6b7e';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Glowing CS 1.6 green phosphor NVG lens!
      const lg = ctx.createRadialGradient(lx - 5, 98, 2, lx, 104, 19);
      lg.addColorStop(0, '#c8ffda');
      lg.addColorStop(0.38, '#28f06b');
      lg.addColorStop(0.85, '#0a6328');
      lg.addColorStop(1, '#04240e');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(lx, 104, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },

  defuse_kit(ctx) {
    ctx.save();
    ctx.translate(96, 20);
    // Olive-navy SWAT pouch & electronic C4 bypass decoder unit
    rrect(ctx, 18, 26, 126, 114, 10, metalGrad(ctx, 26, 140, '#16202b', '#2b3d52', '#47617d'), '#0d131a', 1.5);
    // Illuminated cyan/green diagnostic LCD screen
    rrect(ctx, 32, 40, 98, 34, 4, '#09241c', '#3bf5b5', 1.3);
    ctx.fillStyle = '#4bffbe';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('DEFUSE READY', 40, 58);
    ctx.font = 'bold 8px monospace';
    ctx.fillText('BYPASS: 5.0 SEC', 41, 69);

    // Tactile keypad buttons on decoder
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        rrect(ctx, 34 + c * 24, 84 + r * 20, 18, 13, 2.5, '#1d2633', '#60738a', 1);
      }
    }

    // Diagnostic alligator cables curving to insulated SWAT wire cutters!
    ctx.strokeStyle = '#ff5252';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(144, 58);
    ctx.bezierCurveTo(176, 52, 170, 110, 194, 96);
    ctx.stroke();
    ctx.strokeStyle = '#29b6f6';
    ctx.beginPath();
    ctx.moveTo(144, 72);
    ctx.bezierCurveTo(182, 74, 176, 124, 200, 110);
    ctx.stroke();

    // Heavy insulated wire cutters / pliers
    ctx.save();
    ctx.translate(216, 84);
    ctx.rotate(-0.28);
    // Red/blue insulated handles
    poly(ctx, [[-18, 4], [-6, 4], [-18, 58], [-30, 54]], '#d84315', '#1a0b06', 1.2);
    poly(ctx, [[6, 4], [18, 4], [30, 54], [18, 58]], '#1e88e5', '#081a2b', 1.2);
    // Forged steel cutter jaws
    poly(ctx, [[-10, 4], [0, -44], [2, -10]], chromeGrad(ctx, -44, 4), '#171d24', 1.2);
    poly(ctx, [[10, 4], [0, -44], [-2, -10]], chromeGrad(ctx, -44, 4), '#171d24', 1.2);
    ctx.fillStyle = '#26303d';
    ctx.beginPath();
    ctx.arc(0, -4, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();
  },

  shield(ctx) {
    ctx.save();
    ctx.translate(148, 10);
    // Full-height SWAT Tactical Ballistic Riot Shield angled slightly in 3/4 view
    poly(ctx, [
      [24, 12], [134, 12], [148, 28], [148, 146], [132, 162], [24, 162], [12, 146], [12, 28]
    ], metalGrad(ctx, 12, 162, '#11161e', '#263242', '#475970'), '#0a0e13', 1.8);

    // Inner ballistic beveled armor plate
    rrect(ctx, 22, 22, 116, 130, 8, 'rgba(14, 19, 27, 0.48)', '#536782', 1.2);

    // Reinforced polycarbonate armored glass viewport with cyan glare!
    const vg = ctx.createLinearGradient(34, 34, 126, 68);
    vg.addColorStop(0, '#1e425e');
    vg.addColorStop(0.45, '#7de8ff');
    vg.addColorStop(0.6, '#234c6b');
    vg.addColorStop(1, '#102536');
    rrect(ctx, 34, 34, 92, 32, 4, vg, '#9ab0c9', 1.8);

    // Steel viewport bolts
    drawRivets(ctx, [
      [30, 30], [80, 29], [130, 30],
      [30, 70], [80, 71], [130, 70],
      [28, 144], [132, 144]
    ], 2.1);

    // Bold SWAT / COUNTER-TERRORIST stencil
    ctx.fillStyle = 'rgba(232, 241, 255, 0.86)';
    ctx.font = '900 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SWAT · CT', 80, 102);
    ctx.fillStyle = '#4fc3f7';
    ctx.fillRect(38, 110, 84, 3);
    ctx.restore();
  },

  c4(ctx) {
    ctx.save();
    ctx.translate(104, 24);
    // Twin Olive/Tan M112 Military Plastic Explosive Blocks strapped together
    rrect(ctx, 18, 22, 214, 54, 6, metalGrad(ctx, 22, 76, '#4f4632', '#827556', '#ab9c78'), '#1f1b12', 1.4);
    rrect(ctx, 18, 76, 214, 54, 6, metalGrad(ctx, 76, 130, '#463e2c', '#786b4e', '#9e8f6d'), '#1f1b12', 1.4);

    // Black duct-tape / nylon straps binding the C4 bricks
    rrect(ctx, 44, 18, 18, 116, 2, '#171b20', '#38414d', 1);
    rrect(ctx, 188, 18, 18, 116, 2, '#171b20', '#38414d', 1);

    // Red, yellow & green detonator wires looped into bricks
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ff3d3d';
    ctx.beginPath();
    ctx.moveTo(86, 60);
    ctx.bezierCurveTo(34, 44, 34, 98, 86, 94);
    ctx.stroke();
    ctx.strokeStyle = '#ffd54f';
    ctx.beginPath();
    ctx.moveTo(164, 58);
    ctx.bezierCurveTo(214, 42, 218, 104, 164, 96);
    ctx.stroke();

    // Central Digital Detonator Keypad + Red Seven-Segment Timer LCD ("00:40")
    rrect(ctx, 78, 30, 94, 94, 6, metalGrad(ctx, 30, 124, '#14181e', '#2a323d', '#495566'), '#0b0e12', 1.5);
    rrect(ctx, 88, 38, 74, 24, 3, '#1f0606', '#ff5252', 1.2);
    ctx.fillStyle = '#ff3b3b';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('7355608', 93, 55);

    // 3x4 numeric keypad matrix + blinking red armed LED
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        rrect(ctx, 90 + c * 18, 68 + r * 16, 14, 11, 2, '#dce4ef', '#1b222c', 0.9);
      }
    }
    ctx.fillStyle = '#ff1744';
    ctx.beginPath();
    ctx.arc(154, 34, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
};

const ITEM_FRAMING = {
  glock:    { scale: 1.30, dx: -36, dy: 8 },
  usps:     { scale: 1.16, dx: -8,  dy: 12 },
  p228:     { scale: 1.32, dx: -40, dy: 10 },
  deagle:   { scale: 1.24, dx: -24, dy: 8 },
  elite:    { scale: 1.18, dx: -16, dy: 10 },
  fiveseven:{ scale: 1.30, dx: -34, dy: 8 },
  mac10:    { scale: 1.18, dx: -18, dy: 2 },
  tmp:      { scale: 1.16, dx: -14, dy: 4 },
  mp5:      { scale: 1.12, dx: 6,   dy: 8 },
  ump45:    { scale: 1.12, dx: 8,   dy: 6 },
  p90:      { scale: 1.16, dx: -6,  dy: 14 },
  knife:    { scale: 1.18, dx: -8,  dy: 8 },
  kevlar:   { scale: 1.22, dx: -22, dy: 4 },
  kevlar_helmet: { scale: 1.14, dx: -18, dy: 6 },
  flash:    { scale: 1.26, dx: -30, dy: 4 },
  he:       { scale: 1.26, dx: -32, dy: 4 },
  smoke:    { scale: 1.24, dx: -28, dy: 4 },
  nvg:      { scale: 1.20, dx: -18, dy: 10 },
  defuse_kit:{ scale: 1.16, dx: -14, dy: 8 },
  shield:   { scale: 1.20, dx: -20, dy: 4 },
  c4:       { scale: 1.20, dx: -18, dy: 8 }
};

export function getWeaponShopIcon(itemId, team = 'CT') {
  const key = `v2_${itemId}_${team}`;
  if (ICON_CACHE.has(key)) {
    return ICON_CACHE.get(key);
  }
  if (typeof document === 'undefined') {
    return `data:image/png;base64,MOCK_${key}`;
  }

  const W = 520;
  const H = 240;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // 1. Subtle Gun-Metal Studio Armory Spotlight Backdrop
  const bg = ctx.createRadialGradient(W * 0.52, H * 0.52, 18, W * 0.52, H * 0.52, W * 0.54);
  if (team === 'CT') {
    bg.addColorStop(0, 'rgba(62, 114, 175, 0.30)');
    bg.addColorStop(0.65, 'rgba(18, 28, 42, 0.20)');
    bg.addColorStop(1, 'rgba(10, 14, 20, 0.0)');
  } else {
    bg.addColorStop(0, 'rgba(175, 114, 42, 0.30)');
    bg.addColorStop(0.65, 'rgba(36, 25, 16, 0.20)');
    bg.addColorStop(1, 'rgba(14, 12, 10, 0.0)');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle studio crosshair hairlines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(18, H * 0.5);
  ctx.lineTo(W - 18, H * 0.5);
  ctx.moveTo(W * 0.5, 16);
  ctx.lineTo(W * 0.5, H - 16);
  ctx.stroke();

  // 2. Render Lifelike Firearm / Equipment Profile Centered & Zoomed to Fill Showcase
  const frame = ITEM_FRAMING[itemId] || { scale: 1.09, dx: 5, dy: 12 };
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.76)';
  ctx.shadowBlur = 13;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 7;

  ctx.translate(W * 0.5 + frame.dx, H * 0.5 + frame.dy);
  ctx.scale(frame.scale, frame.scale);
  ctx.translate(-230, -92);

  const drawer = DRAWERS[itemId] || DRAWERS.ak47;
  drawer(ctx);
  ctx.restore();

  const url = canvas.toDataURL('image/png');
  ICON_CACHE.set(key, url);
  return url;
}

export const SUPPORTED_SHOP_ICON_IDS = Object.keys(DRAWERS);

