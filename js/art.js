// 翻身 FLIP — 畫面繪製（全部用 Canvas 程式繪圖，沒有外部圖片）
var Art = (function () {
  'use strict';
  var ctx, W = 1280, H = 720;
  var TAU = Math.PI * 2;
  var SERIF = '"Noto Serif TC","Songti TC","PMingLiU","MingLiU",serif';
  var SANS = '"Noto Sans TC","PingFang TC","Microsoft JhengHei","Heiti TC",sans-serif';
  var MONO = '"Consolas","Menlo","Courier New",monospace';

  var COL = {
    node: '#5ff2ff', once: '#b993ff', boost: '#c8ff5a', danger: '#ff4b3a', fire: '#ff9a2e',
    arc: '#ff4fd8', ink: '#0a0d24', paper: '#f3ead7', seal: '#d8362b', gold: '#e8b04a'
  };

  function hash(a, b) { var s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mixHex(a, b, t) {
    var pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    var r = Math.round(lerp(pa >> 16, pb >> 16, t)), g = Math.round(lerp((pa >> 8) & 255, (pb >> 8) & 255, t)), bl = Math.round(lerp(pa & 255, pb & 255, t));
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }
  function rr(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }

  // ---------- 發光貼圖（取代昂貴的 shadowBlur） ----------
  var glows = {};
  function glowSprite(color) {
    if (glows[color]) return glows[color];
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, color); gr.addColorStop(0.25, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    // 中心往外淡出
    g.globalCompositeOperation = 'destination-in';
    var a = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    a.addColorStop(0, 'rgba(0,0,0,0.9)'); a.addColorStop(0.3, 'rgba(0,0,0,0.35)'); a.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = a; g.fillRect(0, 0, 128, 128);
    glows[color] = c; return c;
  }
  function glow(x, y, r, color, alpha) {
    var prev = ctx.globalAlpha;
    ctx.globalAlpha = prev * (alpha == null ? 1 : alpha);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(glowSprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = prev;
  }

  // ---------- 遠景圖層（預先畫好，之後平鋪捲動） ----------
  var layers = null;
  var NEONS = ['#22e6d6', '#ff3fa4', '#ff8a3c', '#9d6bff', '#ffd24a', '#5ff2ff'];
  var SIGN_FAR = ['麵', '茶', '酒', '當', '藥', '宿', '網', '電', '夜', '市', '肉', '飯', '冰', '樂', '星', '雲'];
  function buildLayers() {
    var TW = 2048, g, i, x0, w, h, k, top, wy, wx, hv, by, sc, sx, sy, sh;
    function mk(hh) { var c = document.createElement('canvas'); c.width = TW; c.height = hh; return c; }
    function halo(x, y, rx, ry, col, a) { // 預先畫在圖層上的柔光
      g.save(); g.translate(x, y); g.scale(1, ry / rx); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a;
      g.drawImage(glowSprite(col), -rx, -rx, rx * 2, rx * 2); g.restore();
    }
    // 最遠：霧裡的超高樓群
    var m = mk(520); g = m.getContext('2d'); x0 = 0; i = 0;
    while (x0 < TW - 60) {
      w = 70 + Math.floor(hash(i, 21) * 120); h = 180 + Math.floor(hash(i, 22) * 320); if (x0 + w > TW) w = TW - x0;
      top = 520 - h;
      g.fillStyle = '#1c1146'; g.fillRect(x0, top, w, h);
      if (hash(i, 23) > 0.4) { g.fillRect(x0 + w * 0.2, top - 26, w * 0.6, 26); g.fillRect(x0 + w * 0.42, top - 70, w * 0.16, 44); }
      for (wy = top + 10; wy < 512; wy += 14) for (wx = x0 + 6; wx < x0 + w - 6; wx += 10) {
        hv = hash(wx * 0.31 + i, wy * 0.77);
        if (hv > 0.9) { g.fillStyle = hv > 0.97 ? 'rgba(255,120,200,0.5)' : hv > 0.94 ? 'rgba(90,240,230,0.5)' : 'rgba(255,200,140,0.35)'; g.fillRect(wx, wy, 3, 4); }
      }
      if (hash(i, 24) > 0.45) { g.globalAlpha = 0.5; g.fillStyle = NEONS[Math.floor(hash(i, 25) * 3)]; for (k = 0; k < 3; k++) g.fillRect(x0, top + 30 + k * (40 + hash(i, 26) * 60), w, 2); g.globalAlpha = 1; }
      x0 += w + Math.floor(hash(i, 27) * 50); i++;
    }
    // 遠方天際線：樓層之間一青一橘的燈帶、直式霓虹、屋頂的紅色警示燈
    var s = mk(520); g = s.getContext('2d'); x0 = 0; i = 0;
    while (x0 < TW - 40) {
      w = 44 + Math.floor(hash(i, 1) * 90); h = 110 + Math.floor(hash(i, 2) * 300); if (x0 + w > TW) w = TW - x0;
      top = 520 - h;
      g.fillStyle = hash(i, 4) > 0.5 ? '#0f0b2c' : '#130d34'; g.fillRect(x0, top, w, h);
      var tc = NEONS[Math.floor(hash(i, 6) * NEONS.length)];
      for (wy = top + 8; wy < 512; wy += 12) for (wx = x0 + 5; wx < x0 + w - 5; wx += 9) {
        hv = hash(wx * 0.37 + i, wy * 0.91);
        if (hv > 0.8) { g.fillStyle = hv > 0.95 ? 'rgba(80,240,230,0.85)' : hv > 0.91 ? 'rgba(255,100,180,0.8)' : 'rgba(255,200,130,0.7)'; g.fillRect(wx, wy, 4, 5); }
      }
      if (hash(i, 5) > 0.35) for (k = 0; k < 4; k++) {
        by = top + 24 + k * Math.max(40, h / 5); if (by > 500) break;
        g.fillStyle = tc; g.globalAlpha = 0.85; g.fillRect(x0, by, w, 2); g.globalAlpha = 0.5; g.fillStyle = '#ff8a3c'; g.fillRect(x0, by + 4, w, 1.5); g.globalAlpha = 1;
        halo(x0 + w / 2, by, w * 0.7, 14, tc, 0.35);
      }
      if (hash(i, 7) > 0.5) { g.fillStyle = '#130d34'; g.fillRect(x0 + w * 0.5, top - 40, 2, 40); g.fillStyle = '#ff4a5a'; g.fillRect(x0 + w * 0.5 - 1, top - 43, 4, 4); halo(x0 + w * 0.5, top - 41, 12, 12, '#ff4a5a', 0.7); }
      if (hash(i, 8) > 0.55 && w > 60) {
        sc = NEONS[Math.floor(hash(i, 9) * NEONS.length)]; sx = x0 + (hash(i, 10) > 0.5 ? 4 : w - 16); sy = top + 30 + hash(i, 11) * 60; sh = 50 + hash(i, 12) * 70;
        g.fillStyle = '#05040f'; g.fillRect(sx, sy, 12, sh); g.fillStyle = sc; for (k = 0; k + 12 < sh; k += 13) g.fillRect(sx + 3, sy + 4 + k, 6, 8);
        halo(sx + 6, sy + sh / 2, 30, sh * 0.8, sc, 0.5);
      }
      x0 += w + Math.floor(hash(i, 3) * 14); i++;
    }
    // 節節高升的高塔剪影，每一節都鑲著燈
    var tx = 1180; g.fillStyle = '#1a1250';
    for (var seg = 0; seg < 8; seg++) { var sw = 54 - seg * 2; g.beginPath(); g.moveTo(tx - sw / 2 + 5, 480 - seg * 40); g.lineTo(tx + sw / 2 - 5, 480 - seg * 40); g.lineTo(tx + sw / 2, 440 - seg * 40); g.lineTo(tx - sw / 2, 440 - seg * 40); g.closePath(); g.fill(); }
    g.fillRect(tx - 30, 480, 60, 40); g.fillRect(tx - 3, 90, 6, 80); g.fillRect(tx - 9, 140, 18, 30);
    for (seg = 0; seg < 8; seg++) { g.fillStyle = seg % 2 ? 'rgba(255,90,180,0.9)' : 'rgba(80,240,230,0.9)'; g.fillRect(tx - 16, 456 - seg * 40, 32, 2.5); halo(tx, 457 - seg * 40, 34, 10, seg % 2 ? '#ff3fa4' : '#22e6d6', 0.5); }
    g.fillStyle = 'rgba(255,90,70,0.95)'; g.fillRect(tx - 2, 86, 4, 4); halo(tx, 88, 14, 14, '#ff4a5a', 0.8);
    // 中景：老公寓加蓋成的霓虹大樓，有字的直式招牌和整面的全像看板
    var mid = mk(680); g = mid.getContext('2d'); x0 = 0; i = 0;
    while (x0 < TW - 80) {
      w = 120 + Math.floor(hash(i, 7) * 160); h = 220 + Math.floor(hash(i, 8) * 380); if (x0 + w > TW) w = TW - x0;
      top = 680 - h;
      g.fillStyle = hash(i, 9) > 0.5 ? '#0b0822' : '#0e0a28'; g.fillRect(x0, top, w, h);
      g.fillStyle = '#1d1548'; g.fillRect(x0, top, w, 4);
      var ac = NEONS[Math.floor(hash(i, 19) * NEONS.length)];
      for (wy = top + 22; wy < 670; wy += 34) for (wx = x0 + 12; wx < x0 + w - 22; wx += 28) {
        hv = hash(wx * 0.13 + i * 3, wy * 0.71);
        g.fillStyle = hv > 0.92 ? 'rgba(70,235,225,0.6)' : hv > 0.86 ? 'rgba(255,95,175,0.5)' : hv > 0.68 ? 'rgba(255,190,120,0.42)' : 'rgba(255,255,255,0.03)';
        g.fillRect(wx, wy, 14, 18);
        if (hv > 0.4 && hv < 0.5) { g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(wx - 2, wy + 18, 18, 3); }
      }
      if (hash(i, 20) > 0.3) for (k = 0; k < 5; k++) {
        by = top + 40 + k * 102 + hash(i, 21) * 30; if (by > 660) break;
        g.globalAlpha = 0.8; g.fillStyle = ac; g.fillRect(x0, by, w, 3); g.globalAlpha = 0.45; g.fillStyle = '#ff8a3c'; g.fillRect(x0, by + 6, w, 2); g.globalAlpha = 1;
        halo(x0 + w / 2, by + 2, w * 0.6, 22, ac, 0.3);
      }
      if (hash(i, 22) > 0.5) { g.fillStyle = ac; g.globalAlpha = 0.7; g.fillRect(x0 + 2, top + 10, 2, h); g.globalAlpha = 1; }
      if (hash(i, 10) > 0.35) { var tx2 = x0 + 20 + hash(i, 11) * (w - 60); g.fillStyle = '#0b0822'; g.fillRect(tx2, top - 30, 26, 24); g.fillRect(tx2 + 2, top - 6, 3, 6); g.fillRect(tx2 + 21, top - 6, 3, 6); g.fillStyle = '#1d1548'; g.fillRect(tx2, top - 32, 26, 3); }
      if (hash(i, 12) > 0.5) { var ax = x0 + w * hash(i, 13); g.fillStyle = '#0b0822'; g.fillRect(ax, top - 60, 2, 60); g.fillRect(ax - 8, top - 52, 18, 2); g.fillRect(ax - 5, top - 44, 12, 2); g.fillStyle = '#ff4a5a'; g.fillRect(ax - 1, top - 63, 4, 4); halo(ax + 1, top - 61, 12, 12, '#ff4a5a', 0.7); }
      if (hash(i, 14) > 0.3) {
        sc = NEONS[Math.floor(hash(i, 15) * NEONS.length)]; var nch = 2 + Math.floor(hash(i, 16) * 3);
        sx = x0 + (hash(i, 17) > 0.5 ? w - 30 : 8); sy = top + 40 + hash(i, 18) * 90; sh = nch * 24 + 10;
        g.fillStyle = '#05040f'; g.fillRect(sx, sy, 24, sh); g.strokeStyle = sc; g.lineWidth = 1.5; g.strokeRect(sx + 2, sy + 2, 20, sh - 4);
        g.fillStyle = sc; g.font = '700 17px ' + SANS; g.textAlign = 'center'; g.textBaseline = 'middle';
        for (k = 0; k < nch; k++) g.fillText(SIGN_FAR[Math.floor(hash(i * 3 + k, 31) * SIGN_FAR.length)], sx + 12, sy + 17 + k * 24);
        halo(sx + 12, sy + sh / 2, 46, sh * 0.75, sc, 0.55);
      }
      if (hash(i, 33) > 0.7 && w > 170) {
        var bw = w - 50, bh = 60, bx = x0 + 25, bby = top + 50 + hash(i, 34) * 60; sc = NEONS[Math.floor(hash(i, 35) * 3)];
        g.globalAlpha = 0.22; g.fillStyle = sc; g.fillRect(bx, bby, bw, bh); g.globalAlpha = 0.9; g.strokeStyle = sc; g.lineWidth = 2; g.strokeRect(bx, bby, bw, bh);
        g.globalAlpha = 0.6; for (k = 0; k < 4; k++) g.fillRect(bx + 10, bby + 12 + k * 11, (bw - 20) * (0.35 + hash(i, 40 + k) * 0.6), 4); g.globalAlpha = 1;
        halo(bx + bw / 2, bby + bh / 2, bw * 0.8, 70, sc, 0.4);
      }
      x0 += w + 6 + Math.floor(hash(i, 18.5) * 40); i++;
    }
    layers = { m: m, s: s, mid: mid, TW: TW };
  }

  function tile(img, offX, y, alpha) {
    var TW = img.width, x = -((offX % TW) + TW) % TW;
    ctx.globalAlpha = alpha;
    for (; x < W; x += TW) ctx.drawImage(img, x, y);
    ctx.globalAlpha = 1;
  }

  // 夜空偏紫、地平線是整座城市映上來的洋紅色；越接近黎明越暖
  var SKY = [
    ['#04030f', '#0e0a2e', '#2a1052', '#5a1a66'],
    ['#07041a', '#1b0d40', '#48175e', '#8e2c6c'],
    ['#161040', '#46246e', '#b64c7c', '#ffa56e']
  ];
  // 第二章：颱風夜，一路黑到深夜，雲底被霓虹映成青色
  var SKY2 = [
    ['#0b0f1e', '#141c36', '#1e2c4c', '#2c4a60'],
    ['#070a18', '#0e1630', '#162646', '#21405c'],
    ['#04060f', '#090f22', '#0f1c38', '#16304c']
  ];
  function drawRain(cam, time, light) {
    ctx.strokeStyle = light ? 'rgba(170,200,255,0.15)' : 'rgba(190,212,255,0.3)'; ctx.lineWidth = light ? 1.1 : 1.5; ctx.beginPath();
    var RW = W + 300, RH = H + 100, n = light ? 56 : 110, slant = light ? 3 : 9, drift = light ? 50 : 260, len = light ? 22 : 30;
    for (var i = 0; i < n; i++) {
      var sp = 900 + hash(i, 7) * 500;
      var x = ((hash(i, 5) * RW - cam.x * 0.6 - time * drift) % RW + RW) % RW - 150;
      var y = ((hash(i, 6) * RH + time * sp - cam.y * 0.6) % RH + RH) % RH - 50;
      ctx.moveTo(x, y); ctx.lineTo(x - slant, y + len);
    }
    ctx.stroke();
    if (light) return;
    var lt = time % 13; // 偶爾打雷
    if (lt < 0.09 || (lt > 0.2 && lt < 0.26)) { ctx.fillStyle = 'rgba(200,220,255,0.09)'; ctx.fillRect(0, 0, W, H); }
  }
  // 遠方飛過的飛行載具：拖著尾巴的小光點，有遠有近
  function drawTraffic(cam, time, a) {
    for (var i = 0; i < 10; i++) {
      var dir = i % 2 ? 1 : -1, sp = 40 + hash(i, 51) * 90, depth = 0.03 + hash(i, 52) * 0.13, span = W + 400;
      var x = ((hash(i, 53) * span + time * sp * dir - cam.x * depth) % span + span) % span - 200;
      var y = 50 + hash(i, 54) * H * 0.45 + Math.sin(time * 0.4 + i) * 6;
      var col = i % 3 === 0 ? '#ff5a7a' : i % 3 === 1 ? '#5ff2ff' : '#ffd24a', len = 24 + depth * 260;
      var gr = ctx.createLinearGradient(x, 0, x - dir * len, 0); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = a * (0.35 + depth * 3.5); ctx.strokeStyle = gr; ctx.lineWidth = 1.4 + depth * 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - dir * len, y); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1.2, y - 1.2, 2.5, 2.5);
      glow(x, y, 10 + depth * 70, col, 0.6);
    }
    ctx.globalAlpha = 1;
  }
  function drawSky(cam, prog, time, baseY, rain) {
    var ry = clamp(cam.y - (baseY || 0), -1500, 420);
    var a = prog < 0.6 ? 0 : 1, t = prog < 0.6 ? prog / 0.6 : (prog - 0.6) / 0.4;
    var A = (rain ? SKY2 : SKY)[a], B = (rain ? SKY2 : SKY)[a + 1];
    var gr = ctx.createLinearGradient(0, 0, 0, H), k;
    gr.addColorStop(0, mixHex(A[0], B[0], t)); gr.addColorStop(0.45, mixHex(A[1], B[1], t));
    gr.addColorStop(0.78, mixHex(A[2], B[2], t)); gr.addColorStop(1, mixHex(A[3], B[3], t));
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    // 星星（城市太亮，只剩幾顆）
    var sa = rain ? 0 : clamp(1 - prog * 1.25, 0, 1) * 0.7;
    if (sa > 0.02) {
      ctx.fillStyle = '#dfe9ff';
      for (var i = 0; i < 50; i++) {
        var x = ((hash(i, 1) * 2400 - cam.x * 0.012) % (W + 40) + W + 40) % (W + 40) - 20, y = hash(i, 2) * H * 0.5;
        var tw = 0.5 + 0.5 * Math.sin(time * (1 + hash(i, 3) * 2) + i);
        ctx.globalAlpha = sa * (0.25 + 0.6 * tw) * (1 - y / (H * 0.56));
        var sz = hash(i, 4) > 0.85 ? 2.4 : 1.5; ctx.fillRect(x, y, sz, sz);
      }
      ctx.globalAlpha = 1;
    }
    // 月亮（越接近黎明越低），隔著一層霧
    var mx = W * 0.74 - cam.x * 0.004, my = lerp(120, 330, prog) - ry * 0.03;
    glow(mx, my, 230, '#c8b6ff', (rain ? 0.14 : 0.3) * (1 - prog * 0.5));
    if (rain) ctx.globalAlpha = 0.35;
    ctx.fillStyle = mixHex('#f1ecf6', '#ffd9c0', prog); ctx.beginPath(); ctx.arc(mx, my, 46, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(160,150,200,0.22)'; ctx.beginPath(); ctx.arc(mx - 14, my - 8, 9, 0, TAU); ctx.arc(mx + 12, my + 14, 6, 0, TAU); ctx.arc(mx + 16, my - 16, 4, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    // 黎明地平線
    var dawn = rain ? 0 : clamp((prog - 0.62) / 0.38, 0, 1), na = 1 - dawn * 0.65;
    if (dawn > 0) glow(W * 0.62, H + 40, 620, '#ffb06a', 0.55 * dawn);
    var by = -ry * 0.05;
    // 整座城市的霓虹映在霧裡：一團洋紅、一團青綠、一團紫，跟著鏡頭慢慢移動
    var span = W + 1400;
    glow(((W * 0.15 - cam.x * 0.02) % span + span) % span - 700, H - 150 + by, 640, '#ff2f9a', 0.46 * na);
    glow(((W * 0.95 - cam.x * 0.035) % span + span) % span - 700, H - 110 + by, 720, '#12d8d0', 0.4 * na);
    glow(((W * 1.7 - cam.x * 0.027) % span + span) % span - 700, H - 240 + by, 520, '#7a3cff', 0.34 * na);
    // 探照燈
    ctx.globalCompositeOperation = 'lighter';
    for (k = 0; k < 3; k++) {
      var lx = ((W * (0.15 + k * 0.37) - cam.x * 0.06) % (W + 300) + W + 300) % (W + 300) - 150;
      var an = -Math.PI / 2 + Math.sin(time * (0.11 + k * 0.03) + k * 2.1) * 0.55, ln = H * 1.1, hw = 0.05, ly = H - 110;
      gr = ctx.createLinearGradient(lx, ly, lx + Math.cos(an) * ln, ly + Math.sin(an) * ln);
      gr.addColorStop(0, k === 1 ? 'rgba(255,120,210,' + 0.16 * na + ')' : 'rgba(120,235,255,' + 0.15 * na + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + Math.cos(an - hw) * ln, ly + Math.sin(an - hw) * ln); ctx.lineTo(lx + Math.cos(an + hw) * ln, ly + Math.sin(an + hw) * ln); ctx.closePath(); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    tile(layers.m, cam.x * 0.03, H - 540 + by, 0.85);
    gr = ctx.createLinearGradient(0, H - 460, 0, H - 200); gr.addColorStop(0, 'rgba(90,26,120,0)'); gr.addColorStop(1, 'rgba(90,26,120,' + (0.3 + prog * 0.05) + ')');
    ctx.fillStyle = gr; ctx.fillRect(0, H - 460, W, 460);
    drawTraffic(cam, time, na);
    tile(layers.s, cam.x * 0.1, H - 510 + by * 2, 1);
    gr = ctx.createLinearGradient(0, H - 380, 0, H - 160); gr.addColorStop(0, 'rgba(46,16,92,0)'); gr.addColorStop(1, 'rgba(46,16,92,0.3)');
    ctx.fillStyle = gr; ctx.fillRect(0, H - 380, W, 380);
    tile(layers.mid, cam.x * 0.28, H - 610 - ry * 0.2, 1);
    var hz = ctx.createLinearGradient(0, H * 0.35, 0, H);
    hz.addColorStop(0, 'rgba(40,14,84,0)'); hz.addColorStop(1, 'rgba(52,16,92,0.55)');
    ctx.fillStyle = hz; ctx.fillRect(0, H * 0.35, W, H * 0.65);
  }

  // ---------- 建築與平台 ----------
  var SK = {
    office: { top: '#aeb9d6', lip: '#e6ecfa', body: '#16153f', body2: '#121136', win: 1, neon: '#22e6d6' },
    tin: { top: '#3f9482', lip: '#8fe0c9', body: '#201a3a', body2: '#1a1530', win: 2, neon: '#ff3fa4' },
    old: { top: '#8d96b4', lip: '#cfd6ec', body: '#1e1b44', body2: '#18153a', win: 2, neon: '#9d6bff' },
    market: { top: '#c4473d', lip: '#ffd9c8', body: '#2a1a38', body2: '#22152e', win: 3, neon: '#ffd24a' },
    temple: { top: '#d86a2c', lip: '#ffc56a', body: '#5e1c24', body2: '#4c161d', win: 4 },
    site: { top: '#9c9c96', lip: '#deded6', body: '#1c3a3a', body2: '#173131', win: 5 },
    pylon: { top: '#7f8ca8', lip: '#c9d6ef', body: '#151a36', body2: '#151a36', win: 6 },
    tower: { top: '#bfe4ff', lip: '#ffffff', body: '#10224a', body2: '#0d1c40', win: 7, neon: '#5ff2ff' },
    // 第二章
    hill: { top: '#b5523a', lip: '#ffd9a8', body: '#3a2233', body2: '#2f1b2a', win: 2, neon: '#ff8a3c' },
    rail: { top: '#6f7a8c', lip: '#ffd24a', body: '#1b2130', body2: '#1b2130', win: 6 },
    port: { top: '#3f7fa8', lip: '#bfe9ff', body: '#1a2a3c', body2: '#162434', win: 3, neon: '#22e6d6' },
    cargo: { top: '#c8702c', lip: '#ffd0a0', body: '#1d2538', body2: '#1d2538', win: 8 }
  };
  var SIGNS = ['牛肉麵', '珍珠奶茶', '機車行', '當舖', '卡拉OK', '便當', '藥局', '彩券行', '豆漿', '熱炒', '檳榔', '手機維修', '網咖', '理髮', '鹹酥雞', '滷味', '電器行', '旅社', '麻將', '修改衣服', '排骨飯', '冰果室'];
  var NEON = ['#ff3fa4', '#ffd24a', '#ff8a3c', '#22e6d6', '#ff6b6b', '#b98cff'];
  var TOGC = ['#22e6d6', '#ff3fa4'], TOGRGB = ['34,230,214', '255,63,164']; // 全像平台的兩面：青、洋紅
  // 橫向的一條光：中間最亮、上下淡出
  function band(x, y, w, h, color, alpha) {
    var prev = ctx.globalAlpha; ctx.globalAlpha = prev * alpha; ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(glowSprite(color), 60, 0, 8, 128, x, y, w, h);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = prev;
  }

  function vSign(x, y, w, text, color, alpha) {
    var h = text.length * 30 + 16;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#3a3566'; ctx.fillRect(x - 8, y + 12, 8, 3.5); ctx.fillRect(x - 8, y + h - 16, 8, 3.5);
    ctx.fillStyle = '#07061a'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
    ctx.fillStyle = color; ctx.font = '700 24px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (var i = 0; i < text.length; i++) ctx.fillText(text[i], x + w / 2, y + 24 + i * 30);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (i = 0; i < text.length; i++) ctx.fillText(text[i], x + w / 2, y + 24 + i * 30);
    ctx.globalAlpha = 1;
    glow(x + w / 2, y + h / 2, h * 0.85, color, 0.3 * alpha);
    return h;
  }

  function drawRoof(s, cam, time) {
    var k = SK[s.skin] || SK.office;
    var x = s.x - cam.x, y = s.y - cam.y, w = s.w;
    if (x > W || x + w < 0 || y > H) return;
    var vx0 = Math.max(x, 0), vx1 = Math.min(x + w, W), bot = H;
    var seed = Math.floor(s.x * 0.37);
    // 屋頂背景剪影（水塔、天線、晒衣繩），顏色刻意壓暗，表示不能踩
    if (w >= 280 && k.win <= 3) {
      ctx.fillStyle = '#0e1330';
      if (hash(seed, 1) > 0.3) { var tx = x + 40 + hash(seed, 2) * (w - 120); ctx.fillRect(tx, y - 64, 44, 44); ctx.fillRect(tx - 3, y - 68, 50, 5); ctx.fillRect(tx + 4, y - 20, 4, 20); ctx.fillRect(tx + 36, y - 20, 4, 20); }
      if (hash(seed, 3) > 0.4) { var ax = x + 20 + hash(seed, 4) * (w - 40); ctx.fillRect(ax, y - 96, 3, 96); ctx.fillRect(ax - 12, y - 86, 27, 2); ctx.fillRect(ax - 8, y - 74, 19, 2); }
    }
    // 牆身
    ctx.fillStyle = k.body; ctx.fillRect(x, y + 12, w, bot - y);
    var edge = ctx.createLinearGradient(x, 0, x + w, 0);
    edge.addColorStop(0, 'rgba(0,0,0,0.28)'); edge.addColorStop(Math.min(0.12, 30 / w), 'rgba(0,0,0,0)'); edge.addColorStop(1 - Math.min(0.12, 30 / w), 'rgba(0,0,0,0)'); edge.addColorStop(1, 'rgba(255,255,255,0.05)');
    ctx.fillStyle = edge; ctx.fillRect(x, y + 12, w, bot - y);
    var wy, wx, hv, r0;
    if (k.win === 1 || k.win === 7) { // 辦公大樓 / 玻璃塔：整齊的窗格
      for (wy = y + 34; wy < bot; wy += 46) for (wx = x + 14; wx < x + w - 30; wx += 38) {
        if (wx + 26 < 0 || wx > W) continue;
        hv = hash(Math.floor(wx + cam.x) * 0.11, Math.floor(wy + cam.y) * 0.07 + seed);
        ctx.fillStyle = k.win === 7 ? (hv > 0.7 ? 'rgba(120,235,255,0.5)' : 'rgba(120,200,255,0.1)') : (hv > 0.82 ? 'rgba(255,206,130,0.85)' : hv > 0.74 ? 'rgba(70,235,225,0.75)' : hv > 0.69 ? 'rgba(255,95,175,0.7)' : 'rgba(255,255,255,0.045)');
        ctx.fillRect(wx, wy, 26, 30);
      }
      if (k.win === 7) { ctx.fillStyle = 'rgba(120,240,255,0.35)'; for (wx = x + 8; wx < x + w; wx += 76) ctx.fillRect(wx, y + 14, 2, bot - y); }
    } else if (k.win === 2 || k.win === 3) { // 老公寓：鐵窗、冷氣、招牌
      for (wy = y + 40; wy < bot; wy += 78) for (wx = x + 18; wx < x + w - 44; wx += 64) {
        if (wx + 40 < 0 || wx > W) continue;
        hv = hash(Math.floor(wx + cam.x) * 0.13, Math.floor(wy + cam.y) * 0.05 + seed);
        ctx.fillStyle = hv > 0.76 ? 'rgba(255,200,125,0.8)' : hv > 0.66 ? 'rgba(70,235,225,0.6)' : hv > 0.6 ? 'rgba(255,95,175,0.6)' : 'rgba(255,255,255,0.04)';
        ctx.fillRect(wx, wy, 36, 40);
        ctx.fillStyle = 'rgba(8,10,28,0.55)'; for (var b = 0; b < 36; b += 7) ctx.fillRect(wx + b, wy, 2, 40);
        ctx.fillRect(wx - 3, wy + 40, 42, 4);
        if (hv < 0.2) { ctx.fillStyle = '#39406a'; ctx.fillRect(wx + 4, wy + 46, 28, 16); ctx.fillStyle = '#1a1f40'; ctx.fillRect(wx + 7, wy + 50, 22, 2); ctx.fillRect(wx + 7, wy + 55, 22, 2); }
      }
      if (w > 200) { r0 = Math.floor(hash(seed, 5) * SIGNS.length); var fk = Math.sin(time * 1.7 + seed) > 0.96 && Math.sin(time * 43) > 0 ? 0.45 : 0.92; vSign(x + w - 52, y + 50, 40, SIGNS[r0], NEON[r0 % NEON.length], fk); }
      if (k.win === 3) { // 夜市：一串燈泡
        for (wx = Math.max(x + 10, -20); wx < Math.min(x + w, W + 20); wx += 34) { var sag = Math.sin((wx - x) / w * Math.PI) * 12; ctx.fillStyle = '#ffe49a'; ctx.fillRect(wx, y + 22 + sag, 4, 5); glow(wx + 2, y + 24 + sag, 14, '#ffd27a', 0.5); }
      }
    } else if (k.win === 4) { // 廟：紅牆、金柱、圓窗
      ctx.fillStyle = k.body2; ctx.fillRect(x, y + 12, w, 26);
      ctx.fillStyle = COL.gold; ctx.fillRect(x, y + 38, w, 3);
      for (wx = x + 26; wx < x + w - 10; wx += 110) { ctx.fillStyle = '#8f2a2e'; ctx.fillRect(wx, y + 41, 16, bot - y); ctx.fillStyle = 'rgba(232,176,74,0.7)'; ctx.fillRect(wx, y + 41, 16, 6); }
      for (wx = x + 81; wx < x + w - 40; wx += 110) { ctx.strokeStyle = 'rgba(232,176,74,0.55)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(wx, y + 110, 22, 0, TAU); ctx.stroke(); ctx.fillStyle = 'rgba(255,190,110,0.22)'; ctx.fill(); }
    } else if (k.win === 5) { // 工地：綠色防護網 + 竹鷹架
      ctx.strokeStyle = 'rgba(210,180,110,0.55)'; ctx.lineWidth = 3; ctx.beginPath();
      for (wx = x + 4; wx <= x + w; wx += 56) { ctx.moveTo(wx, y + 12); ctx.lineTo(wx, bot); }
      for (wy = y + 60; wy < bot; wy += 64) { ctx.moveTo(vx0, wy); ctx.lineTo(vx1, wy); }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(210,180,110,0.25)'; ctx.lineWidth = 2; ctx.beginPath();
      for (wx = x + 4; wx < x + w - 50; wx += 112) for (wy = y + 60; wy < bot; wy += 128) { ctx.moveTo(wx, wy); ctx.lineTo(wx + 56, wy + 64); }
      ctx.stroke();
    } else if (k.win === 8) { // 貨櫃：一層一層疊起來
      var CC = ['#a8452f', '#2f6f8c', '#3f7d52', '#b98a2b', '#6a4a86', '#8c8f96'];
      for (wy = y + 12, r0 = 0; wy < bot; wy += 88, r0++) {
        for (wx = x - (r0 % 2) * 60; wx < x + w; wx += 196) {
          var q0 = Math.max(wx, x), q1 = Math.min(wx + 192, x + w); if (q1 - q0 < 6 || q1 < 0 || q0 > W) continue;
          ctx.fillStyle = CC[Math.floor(hash(seed + r0 * 7, Math.round(wx - x)) * CC.length)]; ctx.globalAlpha = 0.5; ctx.fillRect(q0, wy, q1 - q0, 84);
          ctx.globalAlpha = 0.2; ctx.fillStyle = '#000'; for (var qq = q0 + 6; qq < q1 - 2; qq += 12) ctx.fillRect(qq, wy + 6, 3, 72);
        }
      }
      ctx.globalAlpha = 1;
    } else { // 電塔：鋼構交叉
      ctx.strokeStyle = 'rgba(150,170,215,0.35)'; ctx.lineWidth = 3; ctx.beginPath();
      for (wy = y + 12; wy < bot; wy += 90) { ctx.moveTo(x + 6, wy); ctx.lineTo(x + w - 6, wy + 90); ctx.moveTo(x + w - 6, wy); ctx.lineTo(x + 6, wy + 90); ctx.moveTo(x, wy); ctx.lineTo(x + w, wy); }
      ctx.moveTo(x + 6, y + 12); ctx.lineTo(x + 6, bot); ctx.moveTo(x + w - 6, y + 12); ctx.lineTo(x + w - 6, bot);
      ctx.stroke();
    }
    // 樓層之間的霓虹燈帶（上面一條亮的、下面一條橘的），整棟樓的輪廓靠它撐起來
    if (k.neon && w >= 200 && vx1 > vx0) {
      var nb = hash(seed, 21);
      if (nb > 0.2) for (wy = y + 170 + nb * 110; wy < bot; wy += 310) {
        band(vx0, wy - 20, vx1 - vx0, 44, k.neon, 0.5);
        ctx.fillStyle = k.neon; ctx.globalAlpha = 0.9; ctx.fillRect(vx0, wy, vx1 - vx0, 3);
        ctx.fillStyle = '#ff8a3c'; ctx.globalAlpha = 0.5; ctx.fillRect(vx0, wy + 8, vx1 - vx0, 2); ctx.globalAlpha = 1;
      }
      if (x > -6 && x < W) { ctx.fillStyle = k.neon; ctx.globalAlpha = 0.6; ctx.fillRect(x + 3, y + 16, 2, bot - y); ctx.globalAlpha = 1; }
    }
    // 屋頂面（可以站的地方一律是亮邊），邊緣底下透出一點光
    if (k.neon && vx1 > vx0) band(vx0, y + 2, vx1 - vx0, 40, k.neon, 0.28);
    drawTop(x, y, w, s.skin, k);
  }

  function drawTop(x, y, w, skin, k) {
    if (skin === 'temple') {
      ctx.fillStyle = k.top; ctx.fillRect(x - 6, y, w + 12, 14);
      ctx.fillStyle = '#b8521f'; for (var tx = x - 4; tx < x + w + 4; tx += 12) ctx.fillRect(tx, y + 4, 2, 10);
      ctx.fillStyle = k.lip; ctx.fillRect(x - 6, y, w + 12, 3);
      // 燕尾翹脊
      ctx.fillStyle = k.top; ctx.beginPath(); ctx.moveTo(x - 6, y + 14); ctx.quadraticCurveTo(x - 22, y + 10, x - 30, y - 8); ctx.lineTo(x - 22, y - 2); ctx.quadraticCurveTo(x - 14, y + 2, x - 6, y); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + w + 6, y + 14); ctx.quadraticCurveTo(x + w + 22, y + 10, x + w + 30, y - 8); ctx.lineTo(x + w + 22, y - 2); ctx.quadraticCurveTo(x + w + 14, y + 2, x + w + 6, y); ctx.closePath(); ctx.fill();
    } else if (skin === 'tin') {
      ctx.fillStyle = k.top; ctx.fillRect(x - 3, y, w + 6, 12);
      ctx.fillStyle = 'rgba(0,0,0,0.22)'; for (var cx = x; cx < x + w; cx += 10) ctx.fillRect(cx, y + 3, 4, 9);
      ctx.fillStyle = k.lip; ctx.fillRect(x - 3, y, w + 6, 2.5);
    } else if (skin === 'market') {
      for (var sx = x - 4, n = 0; sx < x + w + 4; sx += 22, n++) { ctx.fillStyle = n % 2 ? '#f4efe6' : k.top; ctx.fillRect(sx, y, Math.min(22, x + w + 4 - sx), 13); }
      ctx.fillStyle = k.lip; ctx.fillRect(x - 4, y, w + 8, 2.5);
    } else {
      ctx.fillStyle = k.top; ctx.fillRect(x - 2, y, w + 4, 13);
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x - 2, y + 9, w + 4, 4);
      ctx.fillStyle = k.lip; ctx.fillRect(x - 2, y, w + 4, 2.5);
    }
  }

  var curG = null, curT = 0, curFx = null;
  function drawBlock(s, cam) {
    var x = s.x - cam.x, y = s.y - cam.y, w = s.w, h = s.h;
    if (x > W || x + w < 0 || y > H || y + h < 0) return;
    var gr;
    if (s.skin === 'mz') { drawMazeBlock(s, x, y, w, h); return; }
    if (s.skin === 'belt') { // 電扶梯／輸送帶：箭頭往哪邊跑，人就被往哪邊帶
      var bt = (curG ? curG.t : 0) * s.conv, bd = s.conv > 0 ? 1 : -1, bx;
      ctx.fillStyle = '#1a2040'; rr(ctx, x - 4, y, w + 8, h, 8); ctx.fill();
      ctx.fillStyle = '#2c3566'; ctx.fillRect(x, y + 14, w, h - 22);
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, 14); ctx.clip();
      ctx.fillStyle = '#0d1126'; ctx.fillRect(x, y, w, 14);
      ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 3; ctx.lineCap = 'butt'; ctx.beginPath();
      for (bx = x - 30 + (((bt % 26) + 26) % 26); bx < x + w + 30; bx += 26) { ctx.moveTo(bx - 5 * bd, y + 2); ctx.lineTo(bx + 4 * bd, y + 7); ctx.lineTo(bx - 5 * bd, y + 12); }
      ctx.stroke(); ctx.restore();
      ctx.fillStyle = '#eef3fb'; ctx.fillRect(x, y, w, 2);
      ctx.fillStyle = '#8f9bb8'; disc(x + 3, y + 7, 7); ctx.fill(); disc(x + w - 3, y + 7, 7); ctx.fill();
      ctx.fillStyle = '#39406a'; disc(x + 3, y + 7, 3); ctx.fill(); disc(x + w - 3, y + 7, 3); ctx.fill();
      return;
    }
    if (s.skin === 'tank') { // 不鏽鋼水塔
      gr = ctx.createLinearGradient(x, 0, x + w, 0);
      gr.addColorStop(0, '#6f7f9c'); gr.addColorStop(0.3, '#e4edf8'); gr.addColorStop(0.55, '#a9b8d0'); gr.addColorStop(1, '#55627f');
      ctx.fillStyle = gr; rr(ctx, x, y, w, h, 7); ctx.fill();
      ctx.fillStyle = 'rgba(40,52,84,0.4)'; for (var by = y + 18; by < y + h - 6; by += 22) ctx.fillRect(x, by, w, 2);
      ctx.fillStyle = '#f4f8ff'; ctx.fillRect(x + 4, y, w - 8, 3);
    } else if (s.skin === 'ac') { // 冷氣室外機
      ctx.fillStyle = '#c9d0de'; rr(ctx, x, y, w, h, 4); ctx.fill();
      ctx.fillStyle = '#8b94aa'; ctx.fillRect(x, y + h - 8, w, 8);
      ctx.fillStyle = '#3a4260'; ctx.beginPath(); ctx.arc(x + Math.min(w * 0.36, h * 0.5), y + h / 2, Math.min(h, w) * 0.33, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#99a3bd'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + Math.min(w * 0.36, h * 0.5), y + h / 2, Math.min(h, w) * 0.2, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#69728c'; for (var vy = y + 8; vy < y + h - 10; vy += 7) ctx.fillRect(x + w * 0.66, vy, w * 0.26, 3);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 2, y, w - 4, 2.5);
    } else if (s.skin === 'duct') { // 風管
      gr = ctx.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#b8c3d6'); gr.addColorStop(1, '#5d6883');
      ctx.fillStyle = gr; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(30,38,66,0.5)'; for (var dx = x + 28; dx < x + w - 4; dx += 30) ctx.fillRect(dx, y, 2, h);
      ctx.fillStyle = '#eef3fb'; ctx.fillRect(x, y, w, 3);
    } else if (s.skin === 'censer') { // 金爐
      ctx.fillStyle = '#8f2a2e'; ctx.fillRect(x, y + 10, w, h - 10);
      ctx.fillStyle = COL.gold; ctx.fillRect(x - 5, y, w + 10, 12); ctx.fillRect(x, y + h - 10, w, 4);
      ctx.fillStyle = '#2a0f12'; rr(ctx, x + w / 2 - 16, y + 30, 32, 34, 14); ctx.fill();
      glow(x + w / 2, y + 48, 34, '#ff9a2e', 0.8);
      ctx.fillStyle = '#fff3c4'; ctx.fillRect(x - 5, y, w + 10, 2.5);
    } else if (s.skin === 'wall') { // 隔間牆（下面可能是空的）
      var y0 = Math.max(y, -20), y1 = Math.min(y + h, H + 20);
      ctx.fillStyle = '#1a2146'; ctx.fillRect(x, y0, w, y1 - y0);
      ctx.fillStyle = '#2a3157'; ctx.fillRect(x + w * 0.28, y0, 5, y1 - y0); ctx.fillRect(x + w * 0.64, y0, 3, y1 - y0);
      ctx.fillStyle = 'rgba(255,255,255,0.05)'; for (var ly = y + 40; ly < y + h - 20; ly += 64) if (ly > -10 && ly < H) ctx.fillRect(x + 5, ly, w - 10, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x, y0, 6, y1 - y0);
      ctx.fillStyle = '#aeb9d6'; ctx.fillRect(x - 2, y, w + 4, 10); ctx.fillStyle = '#e6ecfa'; ctx.fillRect(x - 2, y, w + 4, 2.5);
      ctx.fillStyle = '#0d1230'; ctx.fillRect(x - 2, y + h - 10, w + 4, 10); ctx.fillStyle = '#56607e'; ctx.fillRect(x - 2, y + h - 2.5, w + 4, 2.5);
    } else { // 樓梯間 / 牆
      ctx.fillStyle = '#2a3157'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#1b2145'; ctx.fillRect(x, y + 14, w, h - 14);
      ctx.fillStyle = '#aeb9d6'; ctx.fillRect(x - 2, y, w + 4, 12); ctx.fillStyle = '#e6ecfa'; ctx.fillRect(x - 2, y, w + 4, 2.5);
      if (h > 150) {
        ctx.fillStyle = '#0d1230'; ctx.fillRect(x + w / 2 - 22, y + h - 92, 44, 92);
        ctx.fillStyle = 'rgba(255,214,140,0.9)'; ctx.fillRect(x + w / 2 - 14, y + h - 114, 28, 9);
        glow(x + w / 2, y + h - 96, 60, '#ffd27a', 0.5);
        ctx.fillStyle = '#7dff9a'; ctx.font = '700 13px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('出口', x + w / 2, y + h - 109);
      }
    }
  }

  // 第二章的牆與平台：整格的是大樓、細長的是隔牆，只有亮邊的平台才是給人站的
  var curL = null;
  var WINC = ['34,230,214', '255,63,164', '255,196,110', '157,107,255'];
  function zoneNeon(z) { var zn = curL && curL.zones[z]; return (zn && (zn.neon || zn.tint)) || '#5ff2ff'; }
  // 一條霓虹燈管：外面一圈柔光、中間一條亮線
  function tube(x, y, w, col, a) {
    var x0 = Math.max(x, -10), x1 = Math.min(x + w, W + 10);
    if (x1 <= x0 || y < -20 || y > H + 20) return;
    band(x0, y - 13, x1 - x0, 28, col, a);
    ctx.globalAlpha = Math.min(1, a * 1.6); ctx.fillStyle = col; ctx.fillRect(x0, y - 1, x1 - x0, 2); ctx.globalAlpha = 1;
  }
  // 直的燈管（不加柔光，省一點）
  function vtube(x, y, h, col, a) {
    var y0 = Math.max(y, -10), y1 = Math.min(y + h, H + 10);
    if (y1 <= y0 || x < -10 || x > W + 10) return;
    ctx.fillStyle = col; ctx.globalAlpha = a * 0.3; ctx.fillRect(x - 3, y0, 8, y1 - y0); ctx.globalAlpha = Math.min(1, a * 1.5); ctx.fillRect(x, y0, 2, y1 - y0); ctx.globalAlpha = 1;
  }
  // 從燈具打出去的一道光
  function cone(lx, ly, ang, len, hw, rgb, a) {
    var ex = lx + Math.cos(ang) * len, ey = ly + Math.sin(ang) * len;
    if (Math.max(lx, ex) < -200 || Math.min(lx, ex) > W + 200) return;
    var gr = ctx.createLinearGradient(lx, ly, ex, ey);
    gr.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(lx, ly);
    ctx.lineTo(lx + Math.cos(ang - hw) * len, ly + Math.sin(ang - hw) * len); ctx.lineTo(lx + Math.cos(ang + hw) * len, ly + Math.sin(ang + hw) * len);
    ctx.closePath(); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
  }
  function bgSign(x, y, text, col, a) { if (x > W + 40 || x < -80 || y > H + 20 || y + text.length * 30 + 16 < -20) return; vSign(x, y, 34, text, col, a); }

  function drawMazeBlock(s, x, y, w, h) {
    var x0 = Math.max(x, -4), y0 = Math.max(y, -4), x1 = Math.min(x + w, W + 4), y1 = Math.min(y + h, H + 4);
    var zn = zoneNeon(s.z);
    if (s.lip) { // 平台：白色亮邊、底下一圈這一區的霓虹
      ctx.fillStyle = '#1d2148'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x, y + h - 8, w, 8);
      band(x0, y - 14, x1 - x0, 50, zn, 0.55);
      ctx.fillStyle = mixHex(zn, '#ffffff', 0.45); ctx.fillRect(x - 2, y, w + 4, 9);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 2, y, w + 4, 2.5);
      ctx.fillStyle = 'rgba(255,255,255,0.05)'; for (var bx = x + 14; bx < x + w - 6; bx += 26) ctx.fillRect(bx, y + 14, 12, h - 26);
      ctx.fillStyle = zn; ctx.globalAlpha = 0.75; ctx.fillRect(x, y + h - 3, w, 2); ctx.fillRect(x, y + 9, 2, h - 12); ctx.fillRect(x + w - 2, y + 9, 2, h - 12); ctx.globalAlpha = 1;
      return;
    }
    if (w >= 600 && h >= 600) { // 整格填滿：一棟大樓的立面，窗戶亮著青、洋紅、橘
      ctx.fillStyle = '#0d1028'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      var c0 = Math.max(0, Math.floor((x0 - x - 40) / 94)), c1 = Math.min(Math.floor((w - 60) / 94), Math.floor((x1 - x) / 94));
      var r0 = Math.max(0, Math.floor((y0 - y - 50) / 104)), r1 = Math.min(Math.floor((h - 70) / 104), Math.floor((y1 - y) / 104));
      for (var c = c0; c <= c1; c++) for (var r = r0; r <= r1; r++) {
        var hv = hash(s.x * 0.01 + c * 3.1, s.y * 0.01 + r * 1.7), wx = x + 34 + c * 94, wy = y + 40 + r * 104;
        ctx.fillStyle = hv > 0.74 ? 'rgba(' + WINC[Math.floor(hv * 131) % 3] + ',0.34)' : 'rgba(120,120,200,0.07)';
        ctx.fillRect(wx, wy, 40, 52);
        ctx.fillStyle = 'rgba(8,8,24,0.5)'; ctx.fillRect(wx + 19, wy, 2, 52);
      }
      for (var fb = Math.max(1, Math.ceil((y0 - y) / 312)); fb * 312 < Math.min(h, y1 - y); fb++) tube(x, y + fb * 312 - 8, w, fb % 2 ? '#22e6d6' : '#ff3fa4', 0.3);
      var sgl = curL && curL.ch === 4 ? SIGN4 : curL && curL.ch === 5 ? SIGN5 : curL && curL.ch === 6 ? SIGN6 : curL && curL.ch === 3 ? null : SIGN3; // 第三章是大樓裡面，不掛街上的招牌
      if (sgl) {
        bgSign(x + 150 + hash(s.x, 3) * 500, y + 130, sgl[Math.floor(hash(s.x, s.y) * sgl.length)], NEON[Math.floor(hash(s.y, 7) * NEON.length)], 0.55);
        bgSign(x + 860 + hash(s.x, 5) * 400, y + 520, sgl[Math.floor(hash(s.x + 9, s.y) * sgl.length)], NEON[Math.floor(hash(s.y, 11) * NEON.length)], 0.55);
      }
      return;
    }
    // 隔牆：兩側各一條霓虹燈管
    ctx.fillStyle = '#141838'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    if (w > h) for (var sx = Math.floor((x0 - x) / 120) * 120 + x + 20; sx < x1; sx += 120) ctx.fillRect(sx, y + 12, 60, h - 24);
    else for (var sy = Math.floor((y0 - y) / 120) * 120 + y + 20; sy < y1; sy += 120) ctx.fillRect(x + 12, sy, w - 24, 60);
    ctx.fillStyle = zn;
    if (w > h) { ctx.globalAlpha = 0.16; ctx.fillRect(x0, y + 1, x1 - x0, 8); ctx.fillRect(x0, y + h - 9, x1 - x0, 8); ctx.globalAlpha = 0.8; ctx.fillRect(x0, y + 4, x1 - x0, 2); ctx.fillRect(x0, y + h - 6, x1 - x0, 2); }
    else { ctx.globalAlpha = 0.16; ctx.fillRect(x + 1, y0, 8, y1 - y0); ctx.fillRect(x + w - 9, y0, 8, y1 - y0); ctx.globalAlpha = 0.8; ctx.fillRect(x + 4, y0, 2, y1 - y0); ctx.fillRect(x + w - 6, y0, 2, y1 - y0); }
    ctx.globalAlpha = 1;
  }
  // 每一格後面的牆：底色壓暗，上面是這一區的霓虹佈景（燈管、亮著的窗、直式招牌、舞台燈）
  var EXPO_TXT = ['AI', '晶片', '雲端', '機器人', '量子', '5G', '無人機', '全像'];
  function drawMazeBack(L, cam, time) {
    var CWd = 1500, CHt = 900, b = L.bounds;
    var c0 = Math.max(0, Math.floor(cam.x / CWd)), c1 = Math.min(Math.round(b.x1 / CWd) - 1, Math.floor((cam.x + W) / CWd));
    var r0 = Math.max(0, Math.floor(-(cam.y + H) / CHt)), r1 = Math.min(Math.round(-b.y0 / CHt) - 1, Math.floor(-cam.y / CHt));
    for (var c = c0; c <= c1; c++) for (var r = r0; r <= r1; r++) {
      var z = L.cells[c + ',' + r]; if (!z) continue;
      var bk = (L.zones[z] && L.zones[z].back) || z, zn = zoneNeon(z);
      var x = c * CWd - cam.x, y = -(r + 1) * CHt - cam.y, k, q, hv, px, py;
      var x0 = Math.max(x, 0), y0 = Math.max(y, 0), x1 = Math.min(x + CWd, W), y1 = Math.min(y + CHt, H);
      if (x1 <= x0 || y1 <= y0) continue;
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
      ctx.fillStyle = bk === 'E' || bk === 'sky' ? 'rgba(10,8,30,0.7)' : bk.length > 1 ? 'rgba(9,8,28,0.93)' : 'rgba(10,8,30,0.86)'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      ctx.lineWidth = 2;
      if (bk === 'lobby') { // 大廳：落地窗、帶燈條的大理石柱、牆上發光的公司標誌
        ctx.strokeStyle = 'rgba(130,190,220,0.14)'; ctx.beginPath();
        for (k = 0; k <= 10; k++) { ctx.moveTo(x + k * 150, y); ctx.lineTo(x + k * 150, y + CHt); }
        ctx.moveTo(x, y + 300); ctx.lineTo(x + CWd, y + 300); ctx.moveTo(x, y + 600); ctx.lineTo(x + CWd, y + 600); ctx.stroke();
        for (k = 0; k < 10; k += 2) { hv = hash(c * 3.3 + k, r * 5.1); ctx.fillStyle = 'rgba(' + WINC[Math.floor(hv * 97) % 3] + ',0.05)'; ctx.fillRect(x + k * 150 + 6, y + 6, 138, CHt - 12); }
        for (k = 0; k < 3; k++) { px = x + 190 + k * 520; ctx.fillStyle = 'rgba(18,20,50,0.72)'; ctx.fillRect(px, y, 70, CHt); vtube(px + 8, y, CHt, zn, 0.55); vtube(px + 60, y, CHt, zn, 0.55); }
        glow(x + 750, y + 420, 230, '#ffd27a', 0.2);
        ctx.strokeStyle = 'rgba(255,214,140,0.34)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x + 750, y + 420, 150, 0, TAU); ctx.stroke(); ctx.lineWidth = 2;
        ctx.fillStyle = 'rgba(255,214,140,0.3)'; ctx.font = '900 84px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('巨塔', x + 750, y + 424);
        tube(x, y + 300, CWd, zn, 0.22); tube(x, y + 600, CWd, '#ff3fa4', 0.18);
      } else if (bk === 'office') { // 辦公樓層：天花板的燈管、一排一排亮著的螢幕
        for (q = 0; q < 3; q++) {
          tube(x + 30, y + 96 + q * 300, CWd - 60, q === 1 ? '#22e6d6' : zn, 0.3);
          for (k = 0; k < 9; k++) {
            hv = hash(c * 6.1 + k, r * 4.7 + q); px = x + 50 + k * 165; py = y + 250 + q * 300;
            ctx.fillStyle = 'rgba(120,130,190,0.09)'; ctx.fillRect(px, py, 120, 44); ctx.fillRect(px + 4, py - 70, 6, 70);
            if (hv > 0.5) { ctx.fillStyle = 'rgba(' + WINC[Math.floor(hv * 131) % 4] + ',' + (0.3 + 0.06 * Math.sin(time * 3 + hv * 40)) + ')'; ctx.fillRect(px + 30, py - 52, 60, 40); ctx.fillStyle = 'rgba(8,8,24,0.5)'; ctx.fillRect(px + 36, py - 44, 34, 3); ctx.fillRect(px + 36, py - 36, 46, 3); ctx.fillRect(px + 36, py - 28, 26, 3); }
            else { ctx.fillStyle = 'rgba(120,130,190,0.07)'; ctx.fillRect(px + 30, py - 52, 60, 40); }
          }
        }
        bgSign(x + 1410, y + 110, '研發部', zn, 0.5);
      } else if (bk === 'shaft') { // 電梯井：軌道、鋼纜、一閃一閃的警示燈、漆在牆上的樓層
        ctx.fillStyle = 'rgba(255,138,60,0.13)'; ctx.font = '900 150px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText((r * 13 + 9) + 'F', x + 750, y + 450);
        ctx.strokeStyle = 'rgba(255,190,110,0.2)'; ctx.beginPath();
        for (k = 0; k < 4; k++) { q = x + 180 + k * 380; ctx.moveTo(q, y); ctx.lineTo(q, y + CHt); ctx.moveTo(q + 26, y); ctx.lineTo(q + 26, y + CHt); }
        for (k = 0; k < 6; k++) { ctx.moveTo(x, y + k * 180 + 40); ctx.lineTo(x + CWd, y + k * 180 + 40); }
        for (k = 0; k < 4; k++) for (q = 0; q < 5; q++) if (hash(c * 3.1 + k, r * 5.3 + q) > 0.5) { ctx.moveTo(x + 206 + k * 380, y + q * 180 + 40); ctx.lineTo(x + 560 + k * 380, y + q * 180 + 220); }
        ctx.stroke();
        ctx.strokeStyle = 'rgba(220,225,240,0.1)'; ctx.lineWidth = 1.2; ctx.beginPath();
        for (k = 0; k < 6; k++) { q = x + 90 + k * 250; ctx.moveTo(q, y); ctx.lineTo(q, y + CHt); ctx.moveTo(q + 7, y); ctx.lineTo(q + 7, y + CHt); } ctx.stroke(); ctx.lineWidth = 2;
        for (k = 0; k < 4; k++) for (q = 0; q < 5; q++) { hv = hash(c * 2.3 + k * 1.9, r * 3.7 + q); if (hv > 0.55) { px = x + 193 + k * 380; py = y + q * 180 + 40; if (px > -30 && px < W + 30 && py > -30 && py < H + 30) glow(px, py, 22, '#ff8a3c', 0.25 + 0.4 * Math.max(0, Math.sin(time * 3 + hv * 30))); } }
      } else if (bk === 'server') { // 機房：一櫃一櫃的伺服器，櫃頂一條燈管，小燈一閃一閃
        for (k = 0; k < 9; k++) {
          q = x + 40 + k * 162; if (q > W + 10 || q + 120 < -10) continue;
          ctx.fillStyle = 'rgba(20,70,80,0.2)'; ctx.fillRect(q, y + 60, 120, CHt - 120);
          ctx.strokeStyle = 'rgba(34,230,214,0.2)'; ctx.strokeRect(q, y + 60, 120, CHt - 120);
          tube(q, y + 60, 120, k % 3 === 1 ? '#ff3fa4' : zn, 0.35);
          for (hv = 0; hv < 18; hv++) {
            py = y + 80 + hv * 42; if (py < -10 || py > H + 10) continue;
            ctx.fillStyle = 'rgba(34,230,214,0.07)'; ctx.fillRect(q + 8, py, 104, 3);
            var lh = hash(c * 9.3 + k * 1.7, r * 2.1 + hv);
            if (lh > 0.4) { ctx.fillStyle = Math.sin(time * (1.5 + lh * 4) + lh * 40) > 0 ? (lh > 0.85 ? 'rgba(255,63,164,0.7)' : 'rgba(110,255,220,0.6)') : 'rgba(110,255,200,0.1)'; ctx.fillRect(q + 12 + lh * 70, py + 10, 5, 4); ctx.fillRect(q + 24 + lh * 70, py + 10, 5, 4); }
          }
        }
      } else if (bk === 'sky') { // 帷幕外牆：一格一格的玻璃，映著城市的霓虹
        band(x0, y + CHt - 260, x1 - x0, 260, '#ff3fa4', 0.14); band(x0, y - 40, x1 - x0, 240, '#22e6d6', 0.1);
        ctx.strokeStyle = 'rgba(170,190,240,0.17)'; ctx.beginPath();
        for (k = 0; k <= 12; k++) { ctx.moveTo(x + k * 125, y); ctx.lineTo(x + k * 125, y + CHt); }
        for (k = 0; k <= 6; k++) { ctx.moveTo(x, y + k * 150); ctx.lineTo(x + CWd, y + k * 150); }
        ctx.stroke();
        for (k = 0; k < 12; k++) for (q = 0; q < 6; q++) {
          hv = hash(c * 4.9 + k, r * 7.7 + q);
          if (hv > 0.74) { ctx.fillStyle = 'rgba(' + WINC[Math.floor(hv * 131) % 3] + ',0.13)'; ctx.fillRect(x + k * 125 + 4, y + q * 150 + 4, 117, 142); }
          else if (hv < 0.25) { ctx.fillStyle = 'rgba(190,210,255,0.06)'; ctx.beginPath(); ctx.moveTo(x + k * 125 + 10, y + q * 150 + 140); ctx.lineTo(x + k * 125 + 70, y + q * 150 + 10); ctx.lineTo(x + k * 125 + 100, y + q * 150 + 10); ctx.lineTo(x + k * 125 + 40, y + q * 150 + 140); ctx.fill(); }
        }
      } else if (bk === 'util') { // 廠務管廊：一排一排的彩色管線、閥門、壓力錶
        var PIPEC = ['34,230,214', '255,138,60', '157,107,255', '255,210,74', '120,150,220'];
        for (k = 0; k < 9; k++) {
          hv = hash(c * 3.7 + k, r * 5.1); py = y + 70 + k * 92 + hv * 30; var pw2 = 8 + Math.floor(hv * 3) * 5, prgb = PIPEC[(k + c) % 5];
          if (py > H + 20 || py < -30) continue;
          ctx.fillStyle = 'rgba(' + prgb + ',0.16)'; ctx.fillRect(x0, py, x1 - x0, pw2);
          ctx.fillStyle = 'rgba(' + prgb + ',0.4)'; ctx.fillRect(x0, py, x1 - x0, 2);
          for (q = 0; q < 5; q++) { px = x + 120 + q * 300 + hv * 140; if (px < -20 || px > W + 20) continue; ctx.fillStyle = 'rgba(190,200,230,0.24)'; ctx.fillRect(px, py - 3, 10, pw2 + 6); }
          if (k % 3 === 1) { px = x + 380 + hv * 700; ctx.strokeStyle = 'rgba(' + prgb + ',0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py - 16, 13, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(px, py - 16); ctx.lineTo(px + Math.cos(time * 0.7 + hv * 9) * 9, py - 16 + Math.sin(time * 0.7 + hv * 9) * 9); ctx.stroke(); }
        }
        ctx.fillStyle = 'rgba(255,210,74,0.2)'; ctx.font = '900 64px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('CUB-' + (c + 1), x + 750, y + 450);
      } else if (bk === 'litho') { // 黃光區：整區琥珀色的燈、一櫃一櫃的光罩、機台的觀察窗
        ctx.fillStyle = 'rgba(255,196,60,0.05)'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
        for (k = 0; k < 6; k++) tube(x + 40 + k * 245, y + 64, 190, '#ffd24a', 0.34);
        for (k = 0; k < 5; k++) {
          px = x + 60 + k * 290; if (px > W + 10 || px + 230 < -10) continue;
          ctx.fillStyle = 'rgba(40,34,20,0.6)'; ctx.fillRect(px, y + 330, 230, 470); ctx.strokeStyle = 'rgba(255,210,74,0.28)'; ctx.lineWidth = 2; ctx.strokeRect(px, y + 330, 230, 470);
          ctx.fillStyle = 'rgba(255,210,74,' + (0.14 + 0.05 * Math.sin(time * 1.3 + k * 2 + c)) + ')'; ctx.fillRect(px + 26, y + 380, 178, 120);
          ctx.fillStyle = 'rgba(255,255,255,0.14)'; for (q = 0; q < 5; q++) ctx.fillRect(px + 34 + q * 34, y + 392, 22, 96);
          ctx.fillStyle = 'rgba(255,210,74,0.3)'; ctx.font = '700 20px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('SCN-' + (c * 5 + k + 1), px + 115, y + 550);
          ctx.fillStyle = (Math.sin(time * 2 + k * 1.7) > 0 ? 'rgba(110,255,170,0.6)' : 'rgba(110,255,170,0.15)'); ctx.fillRect(px + 18, y + 600, 8, 8);
        }
        bgSign(x + 1380, y + 110, '黃光區', '#ffd24a', 0.5);
      } else if (bk === 'amhs') { // 天車走道：天花板的軌道、掛著的搬運盒剪影、地上的走道線
        ctx.strokeStyle = 'rgba(160,180,225,0.2)'; ctx.lineWidth = 3; ctx.beginPath();
        for (q = 0; q < 3; q++) { ctx.moveTo(x, y + 90 + q * 270); ctx.lineTo(x + CWd, y + 90 + q * 270); }
        for (k = 0; k < 8; k++) { ctx.moveTo(x + 90 + k * 190, y); ctx.lineTo(x + 90 + k * 190, y + 90); }
        ctx.stroke();
        for (q = 0; q < 3; q++) for (k = 0; k < 4; k++) {
          hv = hash(c * 5.3 + k, r * 2.9 + q); px = x + ((k * 420 + hv * 300 + time * (18 + q * 9) * (q % 2 ? -1 : 1)) % 1600 + 1600) % 1600 - 60; py = y + 96 + q * 270;
          if (px < -80 || px > W + 20) continue;
          ctx.fillStyle = 'rgba(24,30,66,0.8)'; ctx.fillRect(px, py + 14, 56, 44); ctx.fillStyle = 'rgba(95,242,255,0.22)'; ctx.fillRect(px + 6, py + 22, 44, 12); ctx.fillStyle = 'rgba(160,180,225,0.3)'; ctx.fillRect(px + 24, py, 8, 14);
        }
        for (k = 0; k < 10; k++) { ctx.fillStyle = k % 2 ? 'rgba(20,18,40,0.5)' : 'rgba(255,210,74,0.2)'; ctx.fillRect(x + k * 150, y + CHt - 52, 150, 8); }
        ctx.fillStyle = 'rgba(95,242,255,0.16)'; ctx.font = '900 110px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('BAY ' + (r * 7 + c + 1), x + 750, y + 470);
      } else if (bk === 'etch') { // 蝕刻區：一台一台的機台，觀察窗裡是電漿的光
        for (k = 0; k < 4; k++) {
          px = x + 70 + k * 360; hv = hash(c * 4.1 + k, r * 6.7); var prg = k % 2 ? '255,63,164' : '157,107,255';
          if (px > W + 10 || px + 290 < -10) continue;
          ctx.fillStyle = 'rgba(22,20,50,0.75)'; ctx.fillRect(px, y + 250, 290, 590); ctx.strokeStyle = 'rgba(190,195,240,0.2)'; ctx.lineWidth = 2; ctx.strokeRect(px, y + 250, 290, 590);
          var pg = 0.45 + 0.25 * Math.sin(time * (2.2 + hv * 2) + hv * 30) + 0.1 * Math.sin(time * 17 + k);
          ctx.fillStyle = 'rgba(' + prg + ',' + (0.2 * pg + 0.06) + ')'; ctx.beginPath(); ctx.arc(px + 145, y + 400, 78, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(' + prg + ',0.55)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(px + 145, y + 400, 78, 0, TAU); ctx.stroke();
          if (px + 145 > -120 && px + 145 < W + 120) glow(px + 145, y + 400, 150, 'rgb(' + prg + ')', 0.16 * pg);
          ctx.fillStyle = 'rgba(190,195,240,0.12)'; for (q = 0; q < 6; q++) ctx.fillRect(px + 30, y + 540 + q * 44, 230, 6);
          ctx.fillStyle = 'rgba(' + prg + ',0.4)'; ctx.font = '700 22px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('ETCH-' + (c * 4 + k + 1), px + 145, y + 290);
        }
        tube(x + 40, y + 70, CWd - 80, '#9d6bff', 0.28);
      } else if (bk === 'vault') { // 出貨區：一格一格的晶圓保管櫃、斜紋的出貨線
        for (k = 0; k < 10; k++) for (q = 0; q < 5; q++) {
          hv = hash(c * 6.3 + k, r * 3.3 + q); px = x + 30 + k * 146; py = y + 60 + q * 150;
          if (px > W + 10 || px + 130 < -10) continue;
          ctx.fillStyle = 'rgba(20,26,58,0.7)'; ctx.fillRect(px, py, 130, 132); ctx.strokeStyle = 'rgba(34,230,214,0.2)'; ctx.lineWidth = 1.5; ctx.strokeRect(px, py, 130, 132);
          if (hv > 0.45) { ctx.fillStyle = 'rgba(' + (hv > 0.85 ? '255,210,74' : '34,230,214') + ',0.2)'; ctx.fillRect(px + 20, py + 34, 90, 64); ctx.fillStyle = 'rgba(255,255,255,0.16)'; for (var vq = 0; vq < 6; vq++) ctx.fillRect(px + 26, py + 42 + vq * 9, 78, 2); }
          ctx.fillStyle = hv > 0.45 ? 'rgba(110,255,170,0.6)' : 'rgba(255,75,58,0.35)'; ctx.fillRect(px + 112, py + 10, 7, 7);
        }
        for (k = 0; k < 13; k++) { ctx.fillStyle = k % 2 ? 'rgba(20,18,40,0.6)' : 'rgba(255,210,74,0.3)'; ctx.fillRect(x + k * 120, y + CHt - 56, 120, 12); }
        ctx.fillStyle = 'rgba(34,230,214,0.24)'; ctx.font = '900 100px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('LOT 001', x + 750, y + 440);
      } else if (bk === 'dock') { // 卸貨碼頭：鐵捲門、疊起來的器材箱、鈉燈
        tube(x + 60, y + 70, CWd - 120, '#ff8a3c', 0.34);
        for (k = 0; k < 2; k++) {
          px = x + 180 + k * 700;
          ctx.fillStyle = 'rgba(40,34,60,0.55)'; ctx.fillRect(px, y + 150, 440, 330); ctx.strokeStyle = 'rgba(255,170,90,0.22)'; ctx.strokeRect(px, y + 150, 440, 330);
          ctx.fillStyle = 'rgba(255,170,90,0.07)'; for (q = 0; q < 10; q++) ctx.fillRect(px + 6, y + 162 + q * 32, 428, 4);
          for (q = 0; q < 11; q++) { ctx.fillStyle = q % 2 ? 'rgba(20,18,40,0.7)' : 'rgba(255,210,74,0.4)'; ctx.fillRect(px + q * 40, y + 468, 40, 12); }
          ctx.fillStyle = 'rgba(255,170,90,0.3)'; ctx.font = '900 54px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('B' + (c * 2 + k + 1), px + 220, y + 300);
        }
        for (k = 0; k < 8; k++) {
          hv = hash(c * 5.7 + k, r * 3.1); var bw = 130 + hv * 70, bh = 96 + hash(k, c + 2) * 60; px = x + 40 + k * 184; py = y + CHt - 40 - bh;
          if (px > W + 10 || px + bw < -10) continue;
          for (q = 0; q < (hv > 0.5 ? 2 : 1); q++) {
            ctx.fillStyle = 'rgba(24,22,48,0.9)'; ctx.fillRect(px, py - q * (bh + 4), bw, bh);
            ctx.strokeStyle = 'rgba(' + (q ? '34,230,214' : '255,138,60') + ',0.4)'; ctx.strokeRect(px + 2, py - q * (bh + 4) + 2, bw - 4, bh - 4);
            ctx.fillStyle = 'rgba(200,205,230,0.3)'; ctx.fillRect(px, py - q * (bh + 4), 10, 10); ctx.fillRect(px + bw - 10, py - q * (bh + 4), 10, 10); ctx.fillRect(px, py - q * (bh + 4) + bh - 10, 10, 10); ctx.fillRect(px + bw - 10, py - q * (bh + 4) + bh - 10, 10, 10);
            ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.font = '700 15px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(hv > 0.6 ? 'GT TECH' : hv > 0.3 ? 'FRAGILE' : 'STAGE ' + (k + 1), px + bw / 2, py - q * (bh + 4) + bh / 2);
          }
        }
      } else if (bk === 'truss') { // 燈光桁架：鋁架、一排吊著的舞台燈，各打各的顏色
        ctx.strokeStyle = 'rgba(255,225,150,0.24)'; ctx.lineWidth = 2; ctx.beginPath();
        for (q = 0; q < 2; q++) { py = y + 110 + q * 420; ctx.moveTo(x, py); ctx.lineTo(x + CWd, py); ctx.moveTo(x, py + 46); ctx.lineTo(x + CWd, py + 46); for (k = 0; k < 33; k++) { ctx.moveTo(x + k * 46, py + (k % 2 ? 0 : 46)); ctx.lineTo(x + k * 46 + 46, py + (k % 2 ? 46 : 0)); } }
        for (q = 0; q < 2; q++) { px = x + 170 + q * 1110; ctx.moveTo(px, y); ctx.lineTo(px, y + CHt); ctx.moveTo(px + 46, y); ctx.lineTo(px + 46, y + CHt); for (k = 0; k < 20; k++) { ctx.moveTo(px + (k % 2 ? 0 : 46), y + k * 46); ctx.lineTo(px + (k % 2 ? 46 : 0), y + k * 46 + 46); } }
        ctx.stroke();
        for (q = 0; q < 2; q++) for (k = 0; k < 6; k++) {
          hv = hash(c * 3.9 + k, r * 6.1 + q); px = x + 150 + k * 240 + hv * 60; py = y + 160 + q * 420;
          if (px < -420 || px > W + 420) continue;
          var rgb = WINC[(k + q + c) % 4];
          ctx.fillStyle = '#2a2850'; ctx.fillRect(px - 3, py - 4, 6, 14); ctx.fillStyle = '#3a3870'; ctx.fillRect(px - 13, py + 8, 26, 20);
          ctx.fillStyle = 'rgba(' + rgb + ',0.9)'; ctx.fillRect(px - 9, py + 26, 18, 4);
          cone(px, py + 28, Math.PI / 2 + Math.sin(time * (0.35 + hv * 0.3) + hv * 20) * 0.38, 380, 0.17, rgb, 0.2);
        }
      } else if (bk === 'expo') { // 展場攤位：一格一格的攤位、發光的海報、垂下來的布旗
        for (k = 0; k < 4; k++) {
          hv = hash(c * 4.3 + k, r * 2.7); px = x + 50 + k * 365; py = y + 470; var rgb2 = WINC[(k + c + r) % 4], word = EXPO_TXT[Math.floor(hv * 53 + k + c) % EXPO_TXT.length];
          if (px > W + 10 || px + 320 < -10) continue;
          ctx.strokeStyle = 'rgba(190,195,240,0.2)'; ctx.strokeRect(px, py, 320, 390);
          ctx.fillStyle = 'rgba(' + rgb2 + ',0.5)'; ctx.fillRect(px, py, 320, 6);
          band(px, py - 14, 320, 36, 'rgb(' + rgb2 + ')', 0.4);
          ctx.fillStyle = 'rgba(' + rgb2 + ',0.12)'; ctx.fillRect(px + 30, py + 50, 260, 210);
          ctx.fillStyle = 'rgba(8,8,24,0.28)'; for (q = 0; q < 26; q++) ctx.fillRect(px + 30, py + 50 + q * 8 + ((time * 14) % 8), 260, 2);
          ctx.fillStyle = 'rgba(' + rgb2 + ',0.6)'; ctx.font = '900 ' + (word.length > 2 ? 50 : 76) + 'px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(word, px + 160, py + 155);
          ctx.fillStyle = 'rgba(40,40,80,0.55)'; ctx.fillRect(px + 40, py + 300, 240, 90);
        }
        for (k = 0; k < 5; k++) {
          hv = hash(c * 7.1 + k, r * 3.9); px = x + 120 + k * 290 + hv * 60; var rgb3 = WINC[(k + c * 2 + r) % 4];
          ctx.fillStyle = 'rgba(' + rgb3 + ',0.18)'; ctx.fillRect(px, y, 70, 250 + hv * 110);
          ctx.fillStyle = 'rgba(' + rgb3 + ',0.55)'; ctx.fillRect(px, y + 250 + hv * 110 - 4, 70, 4); ctx.fillRect(px, y, 2, 250 + hv * 110); ctx.fillRect(px + 68, y, 2, 250 + hv * 110);
          ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.font = '900 34px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          var bt = hv > 0.5 ? '科技展' : '未來館'; for (q = 0; q < 3; q++) ctx.fillText(bt[q], px + 35, y + 70 + q * 52);
        }
      } else if (bk === 'led') { // LED 牆的背面：一塊一塊的面板輪流亮，後面拉著成束的纜線
        for (k = 0; k < 12; k++) {
          px = x + k * 125; if (px > W || px + 125 < 0) continue;
          for (q = 0; q < 6; q++) {
            hv = hash(c * 3.3 + k, r * 5.9 + q); var ph = Math.sin(time * 0.9 + k * 0.55 + q * 0.8 + hv * 3);
            ctx.fillStyle = 'rgba(' + WINC[(k + q * 2 + Math.floor(time * 0.5 + hv * 4)) % 4] + ',' + (0.04 + 0.09 * Math.max(0, ph)) + ')';
            ctx.fillRect(px + 3, y + q * 150 + 3, 119, 144);
          }
        }
        ctx.strokeStyle = 'rgba(10,8,26,0.9)'; ctx.lineWidth = 3; ctx.beginPath();
        for (k = 0; k <= 12; k++) { ctx.moveTo(x + k * 125, y); ctx.lineTo(x + k * 125, y + CHt); }
        for (k = 0; k <= 6; k++) { ctx.moveTo(x, y + k * 150); ctx.lineTo(x + CWd, y + k * 150); }
        ctx.stroke(); ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(255,63,164,0.2)'; ctx.beginPath();
        for (k = 0; k < 4; k++) { px = x + 220 + k * 360; ctx.moveTo(px, y); ctx.bezierCurveTo(px + 60, y + 300, px - 70, y + 600, px + 20, y + CHt); }
        ctx.stroke();
      } else if (bk === 'stage') { // 主舞台：布幕、來回掃的舞台燈、正中央的全像標誌
        for (k = 0; k < 15; k++) { ctx.fillStyle = k % 2 ? 'rgba(157,107,255,0.1)' : 'rgba(110,60,220,0.05)'; ctx.fillRect(x + k * 100, y, 100, CHt); }
        for (k = 0; k < 5; k++) { hv = hash(c * 2.9 + k, r * 4.3); px = x + 150 + k * 300; cone(px, y + 20, Math.PI / 2 + Math.sin(time * (0.4 + hv * 0.4) + hv * 20) * 0.5, 820, 0.11, WINC[(k + c) % 4], 0.2); ctx.fillStyle = '#3a3870'; ctx.fillRect(px - 14, y + 4, 28, 18); }
        glow(x + 750, y + 430, 300, '#9d6bff', 0.18);
        ctx.fillStyle = 'rgba(200,170,255,' + (0.2 + 0.04 * Math.sin(time * 2)) + ')'; ctx.font = '900 190px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(L.ch === 6 ? '靈犀' : '巨塔', x + 750, y + 420);
        ctx.fillStyle = 'rgba(95,242,255,0.38)'; ctx.font = '700 26px ' + MONO; ctx.fillText(L.ch === 6 ? 'LINGXI  ·  IPO  09:00' : 'GT TECH  ·  AI LAUNCH  09:00', x + 750, y + 560);
        ctx.fillStyle = 'rgba(8,8,24,0.22)'; for (q = 0; q < 40; q++) ctx.fillRect(x + 380, y + 300 + q * 7 + ((time * 10) % 7), 740, 2);
        tube(x + 100, y + CHt - 60, CWd - 200, '#ff3fa4', 0.3);
      } else if (bk === 'A') { // 巷子：鐵捲門上面一條燈管、牆上的直式招牌、水管
        ctx.strokeStyle = 'rgba(120,190,220,0.17)'; ctx.fillStyle = 'rgba(120,170,200,0.06)';
        for (k = 0; k < 5; k++) { q = x + 60 + k * 300; ctx.fillRect(q, y + 520, 190, 380); ctx.strokeRect(q, y + 520, 190, 380); for (hv = 0; hv < 8; hv++) ctx.fillRect(q + 6, y + 540 + hv * 44, 178, 3); }
        ctx.beginPath(); ctx.moveTo(x, y + 150); ctx.lineTo(x + CWd, y + 150); ctx.moveTo(x, y + 172); ctx.lineTo(x + CWd, y + 172);
        for (k = 0; k < 4; k++) { ctx.moveTo(x + 220 + k * 370, y + 172); ctx.lineTo(x + 220 + k * 370, y + 520); }
        ctx.stroke();
        for (k = 0; k < 5; k++) tube(x + 60 + k * 300, y + 510, 190, (k + c) % 2 ? '#ff3fa4' : '#22e6d6', 0.4);
        for (k = 0; k < 3; k++) { hv = hash(c * 3.7 + k, r * 6.1); bgSign(x + 268 + k * 470 + hv * 40, y + 210, SIGN3[Math.floor(hv * 97 + k * 3) % SIGN3.length], NEON[(k + c + r) % NEON.length], 0.55); }
      } else if (bk === 'B') { // 天井：鐵窗，有幾戶還亮著燈，牆上一塊旅社的招牌
        for (k = 0; k < 7; k++) for (q = 0; q < 4; q++) {
          hv = hash(c * 7.1 + k, r * 3.3 + q); var wx = x + 70 + k * 205, wy = y + 70 + q * 210;
          if (wx > W || wx + 96 < 0) continue;
          ctx.fillStyle = hv > 0.66 ? 'rgba(' + WINC[Math.floor(hv * 131) % 4] + ',0.19)' : 'rgba(130,120,180,0.06)'; ctx.fillRect(wx, wy, 96, 120);
          ctx.strokeStyle = 'rgba(170,160,230,0.2)'; ctx.strokeRect(wx, wy, 96, 120);
          ctx.beginPath(); for (var bb = 1; bb < 4; bb++) { ctx.moveTo(wx + bb * 24, wy); ctx.lineTo(wx + bb * 24, wy + 120); } ctx.stroke();
          if (hv < 0.3) { ctx.fillStyle = 'rgba(150,140,200,0.14)'; ctx.fillRect(wx + 14, wy + 128, 68, 34); }
        }
        bgSign(x + 180, y + 300, '大旅社', '#9d6bff', 0.55); bgSign(x + 1210, y + 480, '洗衣店', '#22e6d6', 0.5);
        tube(x + 40, y + CHt - 46, CWd - 80, zn, 0.22);
      } else if (bk === 'C') { // 鷹架：鋼管、綠色防護網、一閃一閃的警示燈
        ctx.strokeStyle = 'rgba(255,215,120,0.2)'; ctx.beginPath();
        for (k = 0; k <= 10; k++) { ctx.moveTo(x + k * 150, y); ctx.lineTo(x + k * 150, y + CHt); }
        for (k = 0; k <= 6; k++) { ctx.moveTo(x, y + k * 150); ctx.lineTo(x + CWd, y + k * 150); }
        for (k = 0; k < 10; k++) for (q = 0; q < 6; q++) if (hash(c * 5.3 + k, r * 2.9 + q) > 0.72) { ctx.moveTo(x + k * 150, y + q * 150); ctx.lineTo(x + k * 150 + 150, y + q * 150 + 150); }
        ctx.stroke();
        ctx.fillStyle = 'rgba(40,200,150,0.1)'; for (k = 0; k < 10; k += 3) ctx.fillRect(x + k * 150 + 4, y + ((k * 7 + c) % 4) * 150 + 4, 292, 292);
        for (k = 1; k < 10; k += 2) for (q = 1; q < 6; q += 2) { hv = hash(c * 4.1 + k, r * 7.3 + q); if (hv > 0.45) { px = x + k * 150; py = y + q * 150; if (px > -30 && px < W + 30 && py > -30 && py < H + 30) glow(px, py, 20, '#ffd24a', 0.2 + 0.45 * Math.max(0, Math.sin(time * 2.5 + hv * 30))); } }
        bgSign(x + 640, y + 320, '施工中', '#ffd24a', 0.55);
      } else if (bk === 'D') { // 招牌叢林：密密麻麻的招牌，亮的暗的都有
        for (k = 0; k < 16; k++) {
          var sw2 = 60 + hash(k, c * 9 + r) * 70, sh2 = 150 + hash(k + 20, c + r * 4) * 190, sx2 = x + 40 + (k % 8) * 185 + hash(k, 3) * 50, sy2 = y + 50 + Math.floor(k / 8) * 420 + hash(k, 5) * 120;
          if (sx2 > W || sx2 + sw2 < 0) continue;
          var nc = NEON[(k + c + r) % NEON.length], lit2 = hash(k * 1.3, c * 5 + r * 3) > 0.55;
          ctx.globalAlpha = lit2 ? 0.5 : 0.16; ctx.fillStyle = '#05060f'; ctx.fillRect(sx2, sy2, sw2, sh2); ctx.strokeStyle = nc; ctx.strokeRect(sx2 + 4, sy2 + 4, sw2 - 8, sh2 - 8);
          ctx.fillStyle = nc; ctx.font = '900 ' + Math.round(sw2 * 0.5) + 'px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          var st = SIGN3[(k * 5 + c * 3 + r) % SIGN3.length]; for (q = 0; q < 3 && (q + 1) * sw2 * 0.62 < sh2; q++) ctx.fillText(st[q], sx2 + sw2 / 2, sy2 + sw2 * 0.45 + q * sw2 * 0.62);
          ctx.globalAlpha = 1;
          if (lit2 && sx2 > -100 && sx2 < W + 100) glow(sx2 + sw2 / 2, sy2 + sh2 / 2, sh2 * 0.6, nc, 0.12);
        }
      } else { // 頂樓：水塔與天線的剪影、遠方城市的光、飯店的大招牌
        band(x0, y + CHt - 300, x1 - x0, 300, '#22e6d6', 0.16); band(x0, y + CHt - 460, x1 - x0, 300, '#ff3fa4', 0.1);
        ctx.fillStyle = 'rgba(8,10,28,0.62)';
        for (k = 0; k < 6; k++) {
          q = x + 90 + k * 250 + hash(k, c + r) * 80; hv = 150 + hash(k + 9, c * 2 + r) * 240;
          ctx.fillRect(q, y + CHt - hv, 120, hv); ctx.fillRect(q + 20, y + CHt - hv - 60, 60, 60); ctx.fillRect(q + 96, y + CHt - hv - 150, 4, 150); ctx.fillRect(q + 82, y + CHt - hv - 130, 32, 3);
        }
        for (k = 0; k < 6; k++) { q = x + 90 + k * 250 + hash(k, c + r) * 80; hv = 150 + hash(k + 9, c * 2 + r) * 240; if (q > -30 && q < W + 30) glow(q + 98, y + CHt - hv - 152, 14, '#ff5a4a', 0.3 + 0.5 * Math.max(0, Math.sin(time * 2 + k))); }
        ctx.strokeStyle = 'rgba(255,63,164,0.4)'; ctx.strokeRect(x + 520, y + 120, 460, 120);
        ctx.fillStyle = 'rgba(255,63,164,0.4)'; ctx.font = '900 74px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(['海景飯店', '頂樓酒吧', '港都之夜'][(c + r * 2) % 3], x + 750, y + 182);
        glow(x + 750, y + 180, 260, '#ff3fa4', 0.12);
      }
      // 往下走的格子：牆上一排往下流動的箭頭，告訴你路在下面
      var dr = L.dirs && L.dirs[c + ',' + r];
      if (dr && L.ch >= 4 && (dr.out === 'B' || dr['in'] === 'T')) {
        ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 6;
        for (k = 0; k < 5; k++) {
          var af = (time * 0.7 + k * 0.2) % 1, ay = y + 150 + k * 150 + af * 40, aa = 0.2 + 0.36 * Math.max(0, Math.sin((time * 2.4 - k * 0.9)));
          if (dr.out !== 'B' && k > 2) break;
          ctx.strokeStyle = 'rgba(200,255,90,' + aa + ')';
          for (q = -1; q <= 1; q += 2) { px = x + 750 + q * 400; ctx.beginPath(); ctx.moveTo(px - 28, ay); ctx.lineTo(px, ay + 28); ctx.lineTo(px + 28, ay); ctx.stroke(); }
        }
      }
      ctx.restore();
    }
  }

  // 第一章：招牌後面的大樓。外牆比能站的屋頂暗很多、沒有亮邊，一看就知道是背景；招牌用側架鎖在這面牆上
  function prepSlabs(L) {
    var ns = L.nodes, groups = [], cur = null, i, n;
    for (i = 0; i < ns.length; i++) {
      n = ns[i];
      if (n.period || n.orbit || n.swing || n.drone) { cur = null; continue; }
      if (cur && Math.abs(n.x - cur.last.x) < 300 && Math.abs(n.y - cur.last.y) < 320) { cur.list.push(n); cur.last = n; }
      else { cur = { list: [n], last: n }; groups.push(cur); }
    }
    var slabs = [];
    groups.forEach(function (gp, gi) {
      var xs = gp.list.slice().sort(function (a, b) { return a.x - b.x; }), k = 0;
      while (k < xs.length) { // 太寬的一群切成好幾棟，高高低低像天際線
        var j = k, x0 = xs[k].x, top = xs[k].y;
        while (j + 1 < xs.length && xs[j + 1].x - x0 < 330) { j++; top = Math.min(top, xs[j].y); }
        var wid = Math.max(190, xs[j].x - x0 + 170), cx = (x0 + xs[j].x) / 2 - 8;
        slabs.push({ x: cx - wid / 2, w: wid, top: top - 130 - hash(gi, k) * 90, seed: gi * 13 + k });
        for (var q = k; q <= j; q++) xs[q]._wall = true;
        k = j + 1;
      }
    });
    L._slabs = slabs.sort(function (a, b) { return a.x - b.x; });
  }
  function drawSlabs(L, cam) {
    if (!L._slabs) prepSlabs(L);
    var sl = L._slabs, c, r, hv;
    for (var i = 0; i < sl.length; i++) {
      var o = sl[i], x = o.x - cam.x, y = o.top - cam.y;
      if (x > W) break; if (x + o.w < 0 || y > H) continue;
      var y0 = Math.max(y, -10), hgt = H - y0, PW = 58, PH = 74;
      ctx.fillStyle = '#15113a'; ctx.fillRect(x, y0, o.w, hgt);
      var r0 = Math.max(0, Math.floor(-y / PH)), r1 = Math.floor((H - y) / PH);
      // 石材的分割線
      ctx.fillStyle = 'rgba(170,160,240,0.07)';
      for (c = 1; c * PW < o.w; c++) ctx.fillRect(x + c * PW, y0, 1.5, hgt);
      for (r = r0; r <= r1; r++) ctx.fillRect(x, y + r * PH, o.w, 1.5);
      // 一格一扇窗，大多暗著
      for (c = 0; c * PW + 50 <= o.w; c++) for (r = r0; r <= r1; r++) {
        hv = hash(o.seed + c * 2.3, r * 1.9 + o.seed);
        ctx.fillStyle = hv > 0.9 ? 'rgba(255,200,130,0.17)' : hv > 0.84 ? 'rgba(70,235,225,0.14)' : 'rgba(120,140,225,0.075)';
        ctx.fillRect(x + 11 + c * PW, y + 16 + r * PH, 37, 44);
        ctx.fillStyle = 'rgba(8,8,26,0.5)'; ctx.fillRect(x + 28.5 + c * PW, y + 16 + r * PH, 2, 44);
      }
      // 側邊的陰影與女兒牆
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x, y0, 6, hgt);
      ctx.fillStyle = 'rgba(190,170,255,0.06)'; ctx.fillRect(x + o.w - 3, y0, 3, hgt);
      if (y > -12) { ctx.fillStyle = '#211a52'; ctx.fillRect(x - 3, y, o.w + 6, 9); ctx.fillStyle = 'rgba(190,170,255,0.12)'; ctx.fillRect(x - 3, y, o.w + 6, 1.5); }
    }
  }

  function drawOneway(o, cam, idx) {
    var x = o.x - cam.x, y = o.y - cam.y, w = o.w;
    if (x > W || x + w < 0 || y > H + 20 || y < -200) return;
    if (o.skin === 'tog') { // 全像平台：現在是它這一面才踩得到；另一面只剩虛線框
      var tc = TOGC[o.tog], ton = (curG ? curG.flip : 0) === o.tog, tpop = (curFx && curFx.flipT) || 0;
      var tleft = curG && curG.flipLeft > 0 ? curG.flipLeft : 0, tblink = tleft > 0 && tleft < 1.1 && Math.sin(curT * 34) > 0;
      ctx.fillStyle = '#39406a'; ctx.fillRect(x - 6, y - 3, 6, 18); ctx.fillRect(x + w, y - 3, 6, 18);
      ctx.fillStyle = tc; ctx.globalAlpha = ton ? 1 : 0.45; ctx.fillRect(x - 5, y + 2, 4, 5); ctx.fillRect(x + w + 1, y + 2, 4, 5); ctx.globalAlpha = 1;
      if (ton) {
        band(x - 6, y - 18 - tpop * 14, w + 12, 48 + tpop * 28, tc, 0.6 + tpop * 0.4);
        ctx.fillStyle = 'rgba(' + TOGRGB[o.tog] + ',0.62)'; ctx.fillRect(x, y, w, 12);
        ctx.fillStyle = 'rgba(255,255,255,0.3)'; for (var tk = x + 8; tk < x + w - 6; tk += 18) { ctx.beginPath(); ctx.moveTo(tk, y + 11); ctx.lineTo(tk + 8, y + 1); ctx.lineTo(tk + 12, y + 1); ctx.lineTo(tk + 4, y + 11); ctx.fill(); }
        ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, w, 3);
        if (tleft > 0) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y - 7, w * Math.min(1, tleft / (curG.flipHold || 1)), 3); if (tblink) { ctx.fillStyle = 'rgba(8,8,24,0.55)'; ctx.fillRect(x, y, w, 12); } }
      } else {
        if (tblink) { ctx.fillStyle = 'rgba(' + TOGRGB[o.tog] + ',0.3)'; ctx.fillRect(x, y, w, 12); }
        ctx.strokeStyle = 'rgba(' + TOGRGB[o.tog] + ',0.5)'; ctx.lineWidth = 1.5; ctx.setLineDash([7, 6]); ctx.strokeRect(x + 1, y + 1, w - 2, 10); ctx.setLineDash([]);
      }
      return;
    }
    if (o.skin === 'holo') { // 霧面玻璃：亮的時候才踩得到；快亮、快暗之前會閃
      var ht = curG ? curG.t : 0, hon = Sim.timedOn(o, ht), hun = Sim.timedUntilOn(o, ht);
      var hleft = hon ? o.on - ((ht + (o.phase || 0)) % (o.on + o.off)) : 0;
      ctx.fillStyle = '#39406a'; ctx.fillRect(x - 5, y - 2, 5, 16); ctx.fillRect(x + w, y - 2, 5, 16);
      if (hon) {
        var ha = hleft < 0.3 ? (Math.sin(curT * 60) > 0 ? 0.95 : 0.4) : 0.95;
        glow(x + w / 2, y + 6, w * 0.7, '#5ff2ff', 0.35 * ha);
        ctx.globalAlpha = ha;
        ctx.fillStyle = 'rgba(150,235,255,0.55)'; ctx.fillRect(x, y, w, 12);
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; for (var hk2 = x + 8; hk2 < x + w - 6; hk2 += 18) { ctx.beginPath(); ctx.moveTo(hk2, y + 11); ctx.lineTo(hk2 + 8, y + 1); ctx.lineTo(hk2 + 12, y + 1); ctx.lineTo(hk2 + 4, y + 11); ctx.fill(); }
        ctx.fillStyle = '#f4ffff'; ctx.fillRect(x, y, w, 3);
        ctx.globalAlpha = 1;
      } else {
        var hw2 = hun < 0.3 && Math.sin(curT * 60) > 0;
        ctx.strokeStyle = hw2 ? 'rgba(150,235,255,0.75)' : 'rgba(130,170,220,0.3)'; ctx.lineWidth = 1.5; ctx.setLineDash([7, 6]); ctx.strokeRect(x + 1, y + 1, w - 2, 10); ctx.setLineDash([]);
      }
      return;
    }
    if (o.skin === 'sign') { // 直式招牌，頂端可以站
      var r0 = Math.floor(hash(o.x * 0.01, o.y * 0.02) * SIGNS.length), tx = SIGNS[r0], col = NEON[r0 % NEON.length];
      var pw = Math.min(w - 26, 56);
      ctx.fillStyle = '#2b3160'; ctx.fillRect(x + w / 2 - 3, y + 8, 6, 12);
      vSign(x + w / 2 - pw / 2, y + 16, pw, tx.slice(0, 4), col, 1);
      ctx.fillStyle = '#cfd6ec'; rr(ctx, x, y, w, 10, 3); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 2, y, w - 4, 2.5);
    } else if (o.skin === 'ledge') { // 掛在外牆的冷氣室外機，頂面可以站
      var nu = w >= 120 ? 2 : 1, uw = (w - 8 - (nu - 1) * 6) / nu;
      for (var u = 0; u < nu; u++) {
        var ux = x + 4 + u * (uw + 6);
        ctx.fillStyle = '#c9d0de'; rr(ctx, ux, y + 5, uw, 42, 4); ctx.fill();
        ctx.fillStyle = '#8b94aa'; ctx.fillRect(ux, y + 39, uw, 8);
        ctx.fillStyle = '#3a4260'; ctx.beginPath(); ctx.arc(ux + uw * 0.38, y + 23, 12, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#99a3bd'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ux + uw * 0.38, y + 23, 7, 0, TAU); ctx.stroke();
        ctx.fillStyle = '#69728c'; for (var lv = 0; lv < 4; lv++) ctx.fillRect(ux + uw * 0.7, y + 12 + lv * 7, uw * 0.22, 3);
      }
      ctx.fillStyle = '#56607e'; ctx.fillRect(x, y + 47, w, 4); ctx.fillRect(x + 6, y + 51, 4, 16); ctx.fillRect(x + w - 10, y + 51, 4, 16);
      ctx.fillStyle = '#e6ecfa'; rr(ctx, x, y, w, 8, 3); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 2, y, w - 4, 2.5);
    } else if (o.skin === 'pipe') {
      ctx.fillStyle = '#56607e'; ctx.fillRect(x + 12, y + 8, 5, 90); ctx.fillRect(x + w - 17, y + 8, 5, 90);
      var gr = ctx.createLinearGradient(0, y, 0, y + 12); gr.addColorStop(0, '#e9eef8'); gr.addColorStop(1, '#6d7896');
      ctx.fillStyle = gr; rr(ctx, x, y, w, 12, 6); ctx.fill();
    } else if (o.skin === 'eave') {
      ctx.fillStyle = '#d86a2c'; ctx.fillRect(x - 4, y, w + 8, 12);
      ctx.fillStyle = '#b8521f'; for (var t = x - 2; t < x + w + 4; t += 12) ctx.fillRect(t, y + 4, 2, 8);
      ctx.fillStyle = '#ffc56a'; ctx.fillRect(x - 4, y, w + 8, 2.5);
      ctx.fillStyle = '#8f2a2e'; ctx.fillRect(x + 10, y + 12, 8, 50); ctx.fillRect(x + w - 18, y + 12, 8, 50);
    } else { // 鋼樑 / 木板
      ctx.fillStyle = '#8f9bb8'; ctx.fillRect(x, y, w, 4); ctx.fillRect(x, y + 10, w, 4);
      ctx.fillStyle = '#5d6883'; ctx.fillRect(x + 4, y + 4, w - 8, 6);
      ctx.fillStyle = '#eef3fb'; ctx.fillRect(x, y, w, 2.5);
    }
  }

  function drawCrumble(o, cam, g, i, time) {
    var x = o.x - cam.x, y = o.y - cam.y, w = o.w;
    if (x > W || x + w < 0) return;
    var d = g.t - g.crumT[i], P = Sim.P, a = 1, oy = 0, ox = 0, hold = o.hold || P.crumbleHold;
    if (o.skin === 'glass') {
      if (y > H + 40 || y < -40) return;
      if (d < hold || d > P.crumbleBack - 0.4) { // 完好（或剛踩上去、正在長回來）
        ctx.globalAlpha = d < hold ? 1 : d < P.crumbleBack ? (d - (P.crumbleBack - 0.4)) / 0.4 * 0.6 : 1;
        ctx.fillStyle = 'rgba(170,225,255,0.3)'; ctx.fillRect(x, y, w, 11);
        ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.beginPath(); ctx.moveTo(x + w * 0.18, y + 11); ctx.lineTo(x + w * 0.3, y); ctx.lineTo(x + w * 0.42, y); ctx.lineTo(x + w * 0.3, y + 11); ctx.fill();
        ctx.fillStyle = '#e9f7ff'; ctx.fillRect(x, y, w, 2.5);
        ctx.strokeStyle = 'rgba(200,235,255,0.7)'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, 10);
        ctx.fillStyle = '#8f9bb8'; ctx.fillRect(x - 3, y - 1, 4, 13); ctx.fillRect(x + w - 1, y - 1, 4, 13);
        if (d < hold) { // 裂開
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.beginPath();
          for (var gk = 0; gk < 4; gk++) { var gx = x + w * (0.15 + gk * 0.23); ctx.moveTo(gx, y); ctx.lineTo(gx + 7, y + 5); ctx.lineTo(gx - 3, y + 11); }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else if (d - hold < 0.6) { // 碎片往下掉
        var gf = d - hold; ctx.globalAlpha = 1 - gf / 0.6; ctx.fillStyle = 'rgba(210,240,255,0.85)';
        for (var gs = 0; gs < 7; gs++) {
          var sx3 = x + w * (gs + 0.5) / 7 + (hash(i, gs) - 0.5) * 30 * gf, sy3 = y + gf * gf * (700 + hash(gs, i) * 500) + gf * 40;
          ctx.save(); ctx.translate(sx3, sy3); ctx.rotate(gf * (4 + gs)); ctx.beginPath(); ctx.moveTo(-7, -4); ctx.lineTo(6, -6); ctx.lineTo(2, 7); ctx.closePath(); ctx.fill(); ctx.restore();
        }
        ctx.globalAlpha = 1;
      }
      return;
    }
    if (d < hold) { ox = Math.sin(time * 90) * 2.2; oy = Math.cos(time * 70) * 1.2; }
    else if (d < P.crumbleBack) { var f = d - hold; if (f < 0.5) { oy = f * f * 900; a = 1 - f * 2; } else if (d > P.crumbleBack - 0.4) { a = (d - (P.crumbleBack - 0.4)) / 0.4 * 0.6; } else return; }
    ctx.globalAlpha = a;
    ctx.fillStyle = '#7a4a34'; ctx.fillRect(x + ox, y + oy, w, 12);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (var c = x + 6; c < x + w; c += 11) ctx.fillRect(c + ox, y + oy + 3, 4, 9);
    ctx.fillStyle = '#e7a877'; ctx.fillRect(x + ox, y + oy, w, 2.5);
    ctx.strokeStyle = 'rgba(20,10,10,0.6)'; ctx.lineWidth = 1.5; ctx.beginPath();
    ctx.moveTo(x + ox + w * 0.3, y + oy); ctx.lineTo(x + ox + w * 0.36, y + oy + 6); ctx.lineTo(x + ox + w * 0.31, y + oy + 12);
    ctx.moveTo(x + ox + w * 0.68, y + oy); ctx.lineTo(x + ox + w * 0.63, y + oy + 7); ctx.lineTo(x + ox + w * 0.7, y + oy + 12); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawSpring(o, cam, sq) {
    var x = o.x - cam.x, y = o.y - cam.y, w = o.w;
    if (x > W || x + w < 0) return;
    var dip = sq * 16;
    ctx.fillStyle = '#56607e'; ctx.fillRect(x + 4, y + 6, 4, 70); ctx.fillRect(x + w - 8, y + 6, 4, 70);
    for (var i = 0, n = Math.round(w / 20); i < n; i++) {
      var x0 = x + i * w / n, x1 = x + (i + 1) * w / n;
      var d0 = Math.sin(i / n * Math.PI) * dip, d1 = Math.sin((i + 1) / n * Math.PI) * dip;
      ctx.fillStyle = i % 2 ? '#f6f1e7' : '#e0453a';
      ctx.beginPath(); ctx.moveTo(x0, y + d0); ctx.lineTo(x1, y + d1); ctx.lineTo(x1, y + d1 + 16); ctx.quadraticCurveTo((x0 + x1) / 2, y + (d0 + d1) / 2 + 24, x0, y + d0 + 16); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x, y + 1);
    for (i = 1; i <= 10; i++) ctx.lineTo(x + w * i / 10, y + 1 + Math.sin(i / 10 * Math.PI) * dip);
    ctx.stroke();
  }

  var _p = { x: 0, y: 0 };
  function drawMover(m, cam, t) {
    Sim.posOf(m, t, _p);
    var x = _p.x - cam.x, y = _p.y - cam.y, w = m.w;
    if (m.loop) { // 天車：掛在軌道上的搬運盒，單向一直開；兩頭是收發站
      var lx0 = m.x - cam.x, ly0 = m.y - cam.y, lx1 = m.bx - cam.x, ly1 = m.by - cam.y, ry = 58;
      if (Math.max(lx0, lx1) + w < -80 || Math.min(lx0, lx1) > W + 80 || Math.min(ly0, ly1) > H + 120 || Math.max(ly0, ly1) < -120) return;
      var ls = (((t / m.period + (m.phase || 0)) % 1) + 1) % 1, la = Math.min(1, ls * 14, (1 - ls) * 14);
      ctx.strokeStyle = 'rgba(160,180,225,0.4)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(lx0 + w / 2, ly0 - ry); ctx.lineTo(lx1 + w / 2, ly1 - ry); ctx.stroke();
      ctx.strokeStyle = 'rgba(95,242,255,0.5)'; ctx.lineWidth = 1.2; ctx.setLineDash([10, 14]); ctx.lineDashOffset = -t * 60 * (lx1 >= lx0 ? 1 : -1); ctx.beginPath(); ctx.moveTo(lx0 + w / 2, ly0 - ry); ctx.lineTo(lx1 + w / 2, ly1 - ry); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
      if (!m._nost) { // 兩頭的收發站（同一條軌道只畫一次）
        ctx.fillStyle = '#20264f'; rr(ctx, lx0 + w / 2 - 34, ly0 - ry - 16, 68, 32, 5); ctx.fill(); rr(ctx, lx1 + w / 2 - 34, ly1 - ry - 16, 68, 32, 5); ctx.fill();
        ctx.fillStyle = '#5ff2ff'; ctx.fillRect(lx0 + w / 2 - 24, ly0 - ry - 3, 48, 3); ctx.fillStyle = '#ff8a3c'; ctx.fillRect(lx1 + w / 2 - 24, ly1 - ry - 3, 48, 3);
      }
      ctx.globalAlpha = la;
      ctx.strokeStyle = '#8f9bb8'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x + 12, y); ctx.lineTo(x + w / 2 - 8, y - ry + 4); ctx.moveTo(x + w - 12, y); ctx.lineTo(x + w / 2 + 8, y - ry + 4); ctx.stroke();
      ctx.fillStyle = '#39406a'; rr(ctx, x + w / 2 - 20, y - ry - 6, 40, 14, 4); ctx.fill();
      band(x - 4, y - 14, w + 8, 46, '#5ff2ff', 0.45);
      ctx.fillStyle = '#1d2148'; rr(ctx, x, y, w, 30, 5); ctx.fill();
      ctx.fillStyle = 'rgba(95,242,255,0.22)'; ctx.fillRect(x + 8, y + 9, w - 16, 14);
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; for (var lk = x + 12; lk < x + w - 12; lk += 9) ctx.fillRect(lk, y + 11, 2, 10);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 2, y, w - 4, 3);
      ctx.globalAlpha = 1;
      return;
    }
    if (m.orbit) { // 旋轉展示台：一根懸臂繞著中心的軸轉
      var ox = m.x + w / 2 - cam.x, oy = m.y + 8 - cam.y;
      if (ox > W + m.orbit + w || ox < -m.orbit - w || oy > H + m.orbit + 40 || oy < -m.orbit - 40) return;
      ctx.strokeStyle = 'rgba(255,210,74,0.16)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 9]); ctx.beginPath(); ctx.arc(ox, oy, m.orbit, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.lineCap = 'round'; ctx.strokeStyle = '#2a3157'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(x + w / 2, y + 8); ctx.stroke();
      ctx.strokeStyle = '#56607e'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(x + w / 2, y + 8); ctx.stroke();
      ctx.fillStyle = '#39406a'; disc(ox, oy, 13); ctx.fill(); ctx.fillStyle = '#ffd24a'; disc(ox, oy, 5); ctx.fill();
      band(x - 4, y - 14, w + 8, 46, '#ffd24a', 0.5);
      ctx.fillStyle = '#1d2148'; rr(ctx, x, y, w, 18, 5); ctx.fill();
      for (var sk = x + 6, sn = 0; sk < x + w - 6; sk += 12, sn++) { ctx.fillStyle = sn % 2 ? '#1b2145' : '#ffd24a'; ctx.fillRect(sk, y + 11, Math.min(12, x + w - 6 - sk), 4); }
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 2, y, w - 4, 3);
      return;
    }
    if (x > W + 50 || x + w < -50) return;
    // 軌道
    ctx.strokeStyle = 'rgba(160,180,225,0.18)'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.moveTo(m.x - cam.x + w / 2, m.y - cam.y + 6); ctx.lineTo(m.bx - cam.x + w / 2, m.by - cam.y + 6); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(190,205,240,0.5)'; ctx.lineWidth = 1.5; ctx.beginPath();
    ctx.moveTo(x + 8, y - 40); ctx.lineTo(x + 8, y - 600); ctx.moveTo(x + w - 8, y - 40); ctx.lineTo(x + w - 8, y - 600); ctx.stroke();
    ctx.strokeStyle = '#8f9bb8'; ctx.lineWidth = 3; ctx.beginPath();
    ctx.moveTo(x + 4, y); ctx.lineTo(x + 4, y - 40); ctx.moveTo(x + w - 4, y); ctx.lineTo(x + w - 4, y - 40); ctx.stroke();
    ctx.fillStyle = '#39406a'; ctx.fillRect(x, y, w, 16);
    for (var s = x, n = 0; s < x + w; s += 14, n++) { ctx.fillStyle = n % 2 ? '#1b2145' : '#f2c84b'; ctx.fillRect(s, y + 10, Math.min(14, x + w - s), 6); }
    ctx.fillStyle = '#eef3fb'; ctx.fillRect(x, y, w, 2.5);
  }

  // ---------- 訊號點：每一區都是場景裡「會亮、會連網」的東西，掛在巷弄的電線上 ----------
  // 青色＝可以重複借力、紫色＝快壞了只能用一次、綠色＝會把人彈出去。靈犀目鏡靠近時會鎖定它。
  var SIGN_CH = ['茶', '麵', '冰', '酒', '飯', '藥', '髮', '當'];
  var SIGN2 = ['滷味', '珍奶', '雞排', '豆花', '麵線', '鍋貼', '剉冰', '燒烤', '當歸', '米糕'];
  var SIGN3 = ['牛肉麵', '機車行', '彩券行', '鹹酥雞', '電器行', '排骨飯', '冰果室', '檳榔攤', '自助餐', '豆漿店', '理髮廳', '五金行', '水電行', '滷肉飯', '手搖飲', '通訊行', '影印店', '夜未眠', '電腦城', '大飯店'];
  // 固定不動、在街區裡的借力點一律是鎖在外牆上的直式招牌
  var SIGN4 = ['新品區', '體驗區', '發表會', '報到處', '媒體區', '後台區', '貴賓席', '直播中', '控制室', '展示區', '服務台', '工作證'];
  var SIGN6 = ['敲鐘', '上市', '掛牌', '行情', '交割', '證券', '金控', '港都', '承銷', '開盤', '漲停', '靈犀'];
  var SIGN5 = ['黃光區', '無塵室', '蝕刻區', '薄膜區', '擴散區', '量測站', '光罩庫', '天車道', '出貨區', '管制區', '氮氣櫃', '純水站'];
  function isSign(n) { return !n.period && !n.orbit && !n.swing && !n.drone && n.set === undefined && 'ABCDSPQRXYabcde'.indexOf(n.z) >= 0 && n.z !== ''; }
  function prepLinks(L) {
    var ns = L.nodes, i;
    for (i = 0; i < ns.length; i++) { ns[i]._sign = isSign(ns[i]); ns[i]._hang = !L.maze && !ns[i].period && ns[i].z !== 'H' && !ns[i]._sign; }
    for (i = 0; i < ns.length - 1; i++) {
      var a = ns[i], b = ns[i + 1];
      if (a._hang && b._hang && Math.abs(b.x - a.x) < 340 && Math.abs(b.x - a.x) > 60 && Math.abs(b.y - a.y) < 190) { a._next = b; b._prev = true; }
    }
    L._links = true;
  }
  function drawCable(n, cam) {
    if (!n._hang) return;
    var ax = n.x - cam.x, ay = n.y - cam.y - 42, gr;
    if (ax < -420 || ax > W + 420 || ay < -260 || ay > H + 260) return;
    ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    if (n._next) {
      var bx = n._next.x - cam.x, by = n._next.y - cam.y - 42;
      ctx.strokeStyle = 'rgba(170,185,225,0.5)'; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + 24, bx, by); ctx.stroke();
    } else {
      gr = ctx.createLinearGradient(ax, 0, ax + 120, 0); gr.addColorStop(0, 'rgba(170,185,225,0.5)'); gr.addColorStop(1, 'rgba(170,185,225,0)');
      ctx.strokeStyle = gr; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(ax + 60, ay + 8, ax + 120, ay - 26); ctx.stroke();
    }
    if (!n._prev) {
      gr = ctx.createLinearGradient(ax, 0, ax - 120, 0); gr.addColorStop(0, 'rgba(170,185,225,0.5)'); gr.addColorStop(1, 'rgba(170,185,225,0)');
      ctx.strokeStyle = gr; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(ax - 60, ay + 8, ax - 120, ay - 26); ctx.stroke();
    }
  }
  function disc(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); }
  // 加速環：穿過去就被彈出去。環面對著彈出去的方向，前面一串小點是大概會飛的路
  function drawGate(o, i, cam, time) {
    var x = o.x - cam.x, y = o.y - cam.y, k;
    if (x > W + 260 || x < -260 || y > H + 260 || y < -260) return;
    var a = Math.atan2(o.vy, o.vx), pop = (curFx && curFx.gatePop && curFx.gatePop[i]) || 0, c = '#c8ff5a';
    if (o.skin === 'pad') { // 彈力牆：直的一塊軟墊，箭頭是彈出去的方向
      var pd = o.vx > 0 ? 1 : -1, sq = 1 - pop * 0.45;
      glow(x, y, 64 + pop * 50, c, 0.32 + pop * 0.5);
      ctx.fillStyle = '#39406a'; ctx.fillRect(x - pd * 20 - 4, y - 52, 8, 104);
      ctx.fillStyle = '#1b2a22'; rr(ctx, x - pd * 16 - (pd > 0 ? 0 : 22 * sq), y - 46, 22 * sq, 92, 8); ctx.fill();
      ctx.strokeStyle = c; ctx.lineWidth = 2.6; rr(ctx, x - pd * 16 - (pd > 0 ? 0 : 22 * sq), y - 46, 22 * sq, 92, 8); ctx.stroke();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 3;
      for (k = 0; k < 3; k++) { var pq = (time * 1.6 + k / 3) % 1; ctx.globalAlpha = 1 - pq; ctx.beginPath(); ctx.moveTo(x + pd * (14 + pq * 34), y - 4 - pq * 26); ctx.lineTo(x + pd * (24 + pq * 34), y - 16 - pq * 26); ctx.lineTo(x + pd * (14 + pq * 34), y - 28 - pq * 26); ctx.stroke(); }
      ctx.globalAlpha = 1;
      return;
    }
    for (k = 1; k <= 7; k++) { // 預告軌跡
      var tt = k * 0.07, dx = o.vx * tt * 0.95, dy = o.vy * tt + 1150 * tt * tt;
      ctx.fillStyle = 'rgba(200,255,90,' + (0.5 - k * 0.055) + ')'; disc(x + dx, y + dy, 3.2 - k * 0.25); ctx.fill();
    }
    glow(x, y, 70 + pop * 60, c, 0.45 + pop * 0.5);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(1 + pop * 0.3, 1 + pop * 0.3);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#2a3157'; ctx.lineWidth = 9; ctx.beginPath(); ctx.ellipse(0, 0, 13, 42, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(0, 0, 13, 42, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(0, 0, 13, 42, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = c; ctx.lineWidth = 3.4;
    for (k = 0; k < 3; k++) { var pp = (time * 1.8 + k / 3) % 1; ctx.globalAlpha = 1 - pp; ctx.beginPath(); ctx.moveTo(-14 + pp * 46, -11); ctx.lineTo(-3 + pp * 46, 0); ctx.lineTo(-14 + pp * 46, 11); ctx.stroke(); }
    ctx.restore(); ctx.globalAlpha = 1;
  }
  // 監視器：視野畫成一片扇形（被牆擋住的地方看不到）。黃色是在掃、紅色是看到你了、灰藍色是剛開完槍在冷卻
  function drawCam(c, i, g, cam, time) {
    var x = c.x - cam.x, y = c.y - cam.y, k;
    if (x > W + c.range || x < -c.range || y > H + c.range || y < -c.range) return;
    var ang = Sim.camAngle(c, g.t), seen = g.camLast[i] >= g.t - 0.04, cool = g.camCool[i] > g.t;
    var lockP = seen && !cool ? Math.min(1, (g.t - g.camSince[i]) / c.lock) : 0;
    var rgb = seen && !cool ? '255,75,58' : cool ? '120,150,220' : '255,210,74';
    ctx.beginPath(); ctx.moveTo(x, y);
    for (k = 0; k <= 12; k++) { var ra = ang - c.fov + (2 * c.fov) * k / 12, rd = Sim.camReach(c, ra); ctx.lineTo(x + Math.cos(ra) * rd, y + Math.sin(ra) * rd); }
    ctx.closePath();
    ctx.fillStyle = 'rgba(' + rgb + ',' + (seen && !cool ? 0.16 + lockP * 0.2 : cool ? 0.06 : 0.1 + 0.03 * Math.sin(time * 5 + i)) + ')'; ctx.fill();
    ctx.strokeStyle = 'rgba(' + rgb + ',' + (seen && !cool ? 0.9 : 0.42) + ')'; ctx.lineWidth = 1.4; ctx.setLineDash(seen && !cool ? [] : [7, 7]); ctx.stroke(); ctx.setLineDash([]);
    if (seen && !cool && curG && !curG.p.dead) { // 瞄準線：越接近開槍越粗
      ctx.strokeStyle = 'rgba(255,75,58,' + (0.35 + lockP * 0.6) + ')'; ctx.lineWidth = 1 + lockP * 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(curG.p.x - cam.x, curG.p.y - 26 - cam.y); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; var rr2 = 30 - lockP * 16; ctx.beginPath(); ctx.arc(curG.p.x - cam.x, curG.p.y - 26 - cam.y, rr2, 0, TAU); ctx.stroke();
    }
    glow(x, y, 46, seen && !cool ? '#ff4b3a' : '#ffd24a', seen && !cool ? 0.7 : 0.35);
    ctx.fillStyle = '#39406a'; ctx.fillRect(x - 4, y - 24, 8, 18); ctx.fillRect(x - 16, y - 28, 32, 6);
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = '#d7deee'; rr(ctx, -16, -10, 34, 20, 5); ctx.fill();
    ctx.fillStyle = '#10142e'; rr(ctx, 10, -8, 12, 16, 3); ctx.fill();
    ctx.fillStyle = 'rgb(' + rgb + ')'; disc(17, 0, 4.5); ctx.fill();
    ctx.fillStyle = '#8f9bb8'; ctx.fillRect(-16, -13, 26, 3);
    ctx.restore();
    if (!cool) { ctx.fillStyle = seen ? '#ff4b3a' : (Math.sin(time * 6 + i) > 0 ? '#ff4b3a' : '#5a3040'); disc(x - 10, y - 15, 2.5); ctx.fill(); }
  }
  function drawShots(g, cam) {
    for (var k = 0; k < g.shots.length; k++) {
      var s = g.shots[k], x = s.x - cam.x, y = s.y - cam.y, d = Math.hypot(s.vx, s.vy) || 1;
      if (x < -60 || x > W + 60 || y < -60 || y > H + 60) continue;
      glow(x, y, 26, '#ff8a3c', 0.9);
      ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,138,60,0.55)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x - s.vx / d * 26, y - s.vy / d * 26); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = '#fff4d8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - s.vx / d * 12, y - s.vy / d * 12); ctx.lineTo(x, y); ctx.stroke();
    }
  }
  // 傳送口：實心的漩渦是入口，空心的環是出口，同一對顏色一樣、中間一條很淡的虛線
  var PORTC = ['#b98cff', '#ffd24a', '#5ff2ff'];
  function drawPort(o, i, cam, time) {
    var x = o.x - cam.x, y = o.y - cam.y, tx = o.tx - cam.x, ty = o.ty - cam.y, c = PORTC[i % PORTC.length], k;
    if (Math.min(x, tx) > W + 80 || Math.max(x, tx) < -80 || Math.min(y, ty) > H + 80 || Math.max(y, ty) < -80) return;
    var pop = (curFx && curFx.portPop && curFx.portPop[i]) || 0;
    ctx.strokeStyle = c; ctx.globalAlpha = 0.22; ctx.lineWidth = 1.5; ctx.setLineDash([3, 11]); ctx.lineDashOffset = -time * 40;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0; ctx.globalAlpha = 1;
    // 入口
    glow(x, y, 66 + pop * 50, c, 0.55 + pop * 0.4);
    ctx.fillStyle = '#0b0820'; ctx.beginPath(); ctx.ellipse(x, y, 24, 38, 0, 0, TAU); ctx.fill();
    ctx.lineCap = 'round'; ctx.strokeStyle = c; ctx.lineWidth = 2.2;
    for (k = 0; k < 3; k++) { var a0 = time * 3.2 + k * TAU / 3, sr = 0.9 - ((time * 0.6 + k / 3) % 1) * 0.6; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.ellipse(x, y, 24 * sr, 38 * sr, 0, a0, a0 + 2.2); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(x, y, 24, 38, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(x, y, 24, 38, 0, 0, TAU); ctx.stroke();
    // 出口
    glow(tx, ty, 46 + pop * 60, c, 0.3 + pop * 0.6);
    ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.setLineDash([9, 7]); ctx.lineDashOffset = time * 30; ctx.beginPath(); ctx.ellipse(tx, ty, 22, 36, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
    var pr = (time * 0.9 + i * 0.3) % 1; ctx.globalAlpha = 0.5 * (1 - pr); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(tx, ty, 22 + pr * 16, 36 + pr * 20, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
  }
  function oval(x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); }

  // 以 (0,0) 為中心畫出訊號點本體；E 是發光色（沒電時是灰色）
  function nodeSprite(n, i, col, time, lit) {
    var E = lit ? col : '#56607e', k, ph, z = n.z;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (n._sign) { // 直式招牌：黑底、霓虹框、直排的字，左邊三支側架鎖在牆上
      var sl3 = 'PQRXY'.indexOf(z) >= 0 ? SIGN4 : 'abcde'.indexOf(z) >= 0 ? SIGN5 : SIGN3, st3 = sl3[(i * 7 + Math.floor(Math.abs(n.x) / 97)) % sl3.length];
      ctx.fillStyle = '#4a4580'; ctx.fillRect(-30, -31, 13, 3.5); ctx.fillRect(-30, -2, 13, 3.5); ctx.fillRect(-30, 27, 13, 3.5);
      ctx.fillStyle = '#07061a'; rr(ctx, -17, -41, 34, 82, 3); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1; rr(ctx, -17, -41, 34, 82, 3); ctx.stroke();
      ctx.strokeStyle = E; ctx.lineWidth = 2.2; rr(ctx, -13.5, -37.5, 27, 75, 2); ctx.stroke();
      ctx.font = '900 19px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var dead = n.type === 'once' && lit && Math.sin(time * 19 + i * 5) > 0.55 ? 1 + (Math.floor(time * 3 + i) % 2) : -1; // 快壞的招牌會有一個字忽明忽暗
      for (k = 0; k < 3; k++) {
        ctx.fillStyle = k === dead ? '#3a3566' : E; ctx.fillText(st3[k], 0, -23 + k * 23.5);
        if (lit && k !== dead) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillText(st3[k], 0, -23 + k * 23.5); }
      }
    } else if (n.hold) { // 刷卡機：借力之後通行證生效幾秒，外圈是倒數
      var hl = curG && curG.flipLeft > 0 ? curG.flipLeft / (curG.flipHold || 1) : 0;
      ctx.fillStyle = '#07061a'; rr(ctx, -22, -30, 44, 60, 7); ctx.fill();
      ctx.strokeStyle = E; ctx.lineWidth = 3; rr(ctx, -22, -30, 44, 60, 7); ctx.stroke();
      ctx.fillStyle = E; rr(ctx, -13, -20, 26, 17, 3); ctx.fill();
      ctx.fillStyle = '#07061a'; ctx.fillRect(-13, -15, 26, 4);
      ctx.strokeStyle = E; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 12, 6, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 12, 11, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke();
      ctx.fillStyle = E; disc(0, 13, 2.4); ctx.fill();
      if (hl > 0) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, 0, 40, -Math.PI / 2, -Math.PI / 2 + TAU * hl); ctx.stroke(); }
    } else if (n.set !== undefined) { // 切換招牌：菱形的全像開關，顏色就是借力之後全像平台會換到的那一面
      var same = curG && curG.flip === n.set;
      ctx.fillStyle = '#07061a'; ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(27, 0); ctx.lineTo(0, 32); ctx.lineTo(-27, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = E; ctx.lineWidth = 3.2; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -25); ctx.lineTo(21, 0); ctx.lineTo(0, 25); ctx.lineTo(-21, 0); ctx.closePath(); ctx.stroke();
      if (same) { ctx.fillStyle = E; ctx.globalAlpha *= 0.8; ctx.fillRect(-12, -3, 24, 6); }
      else { ctx.strokeStyle = E; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.moveTo(-11, -6); ctx.lineTo(11, -6); ctx.moveTo(5, -12); ctx.lineTo(11, -6); ctx.lineTo(5, 0); ctx.moveTo(11, 7); ctx.lineTo(-11, 7); ctx.moveTo(-5, 1); ctx.lineTo(-11, 7); ctx.lineTo(-5, 13); ctx.stroke(); }
    } else if (n.drone) { // 外送無人機，提著一袋手搖飲
      ctx.strokeStyle = '#56607e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-22, -12); ctx.lineTo(22, -12); ctx.stroke();
      var rw = 18 + Math.sin(time * 50) * 7; ctx.fillStyle = 'rgba(220,235,255,0.6)'; ctx.fillRect(-22 - rw / 2, -18, rw, 2.5); ctx.fillRect(22 - rw / 2, -18, rw, 2.5);
      ctx.fillStyle = '#39406a'; ctx.fillRect(-24, -16, 4, 6); ctx.fillRect(20, -16, 4, 6);
      ctx.fillStyle = '#e8eef8'; rr(ctx, -13, -15, 26, 15, 6); ctx.fill();
      ctx.fillStyle = '#10142e'; rr(ctx, -8, -11, 16, 6, 3); ctx.fill(); ctx.fillStyle = E; ctx.fillRect(-5, -9.5, 10, 3);
      ctx.strokeStyle = '#aeb9d6'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(-7, 7); ctx.moveTo(5, 0); ctx.lineTo(7, 7); ctx.stroke();
      ctx.fillStyle = '#f7ead2'; ctx.beginPath(); ctx.moveTo(-9, 7); ctx.lineTo(9, 7); ctx.lineTo(7, 21); ctx.lineTo(-7, 21); ctx.closePath(); ctx.fill();
      ctx.fillStyle = E; ctx.fillRect(-8, 11, 16, 3.5);
    } else if (z === 'T') { // 行人號誌的小綠人
      ctx.fillStyle = '#56607e'; ctx.fillRect(-3, -30, 6, 8);
      ctx.fillStyle = '#10142e'; rr(ctx, -15, -23, 30, 44, 5); ctx.fill();
      ctx.strokeStyle = '#39406a'; ctx.lineWidth = 2; rr(ctx, -15, -23, 30, 44, 5); ctx.stroke();
      ctx.fillStyle = lit ? 'rgba(255,90,70,0.25)' : '#2a1a22'; disc(0, -12, 7); ctx.fill();
      var st = lit ? Math.sin(time * 9 + i) : 0;
      ctx.fillStyle = E; disc(1, 1, 3.4); ctx.fill();
      ctx.strokeStyle = E; ctx.lineWidth = 3; ctx.beginPath();
      ctx.moveTo(0, 5); ctx.lineTo(0, 12); ctx.moveTo(0, 12); ctx.lineTo(-4 - st * 3, 18); ctx.moveTo(0, 12); ctx.lineTo(4 + st * 3, 18);
      ctx.moveTo(-5, 9 + st * 2); ctx.lineTo(5, 7 - st * 2); ctx.stroke();
    } else if (z === 'U') { // 被風吹翻的雨傘
      var tl = Math.sin(time * 4 + i) * 0.12;
      ctx.save(); ctx.rotate(tl);
      ctx.strokeStyle = '#8f9bb8'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 17); ctx.arc(-4, 17, 4, 0, Math.PI); ctx.stroke();
      ctx.fillStyle = '#2a3157'; ctx.beginPath(); ctx.moveTo(-21, -22); ctx.quadraticCurveTo(0, 6, 21, -22); ctx.quadraticCurveTo(10, -14, 0, -18); ctx.quadraticCurveTo(-10, -14, -21, -22); ctx.fill();
      ctx.strokeStyle = E; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-21, -22); ctx.quadraticCurveTo(0, 6, 21, -22); ctx.stroke();
      ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(-21, -22); ctx.moveTo(0, -8); ctx.lineTo(21, -22); ctx.moveTo(0, -8); ctx.lineTo(-9, -15); ctx.moveTo(0, -8); ctx.lineTo(9, -15); ctx.stroke();
      ctx.restore();
    } else if (z === 'W') { // 工地的警示燈
      ctx.fillStyle = '#f2c84b'; rr(ctx, -14, 2, 28, 20, 3); ctx.fill();
      ctx.fillStyle = '#1b1220'; for (k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-12 + k * 9, 22); ctx.lineTo(-6 + k * 9, 2); ctx.lineTo(-2 + k * 9, 2); ctx.lineTo(-8 + k * 9, 22); ctx.closePath(); ctx.fill(); }
      ctx.fillStyle = '#39406a'; ctx.fillRect(-10, -2, 20, 5);
      ctx.fillStyle = lit ? '#f4ffff' : '#39406a'; ctx.beginPath(); ctx.arc(0, -3, 12, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = E; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(0, -3, 12, Math.PI, 0); ctx.stroke();
      if (lit) { ctx.save(); ctx.rotate(time * 3 + i); ctx.globalAlpha *= 0.5; ctx.lineWidth = 2; for (k = 0; k < 4; k++) { ctx.rotate(TAU / 4); ctx.beginPath(); ctx.moveTo(17, -3); ctx.lineTo(24, -3); ctx.stroke(); } ctx.restore(); }
    } else if (z === 'S') { // 掛在牆上的直式招牌
      var tx2 = SIGN2[i % SIGN2.length];
      ctx.fillStyle = '#56607e'; ctx.fillRect(-21, -12, 6, 3); ctx.fillRect(-21, 10, 6, 3);
      ctx.fillStyle = '#120f24'; rr(ctx, -15, -25, 30, 50, 4); ctx.fill();
      ctx.strokeStyle = E; ctx.lineWidth = 2.4; rr(ctx, -12, -22, 24, 44, 3); ctx.stroke();
      ctx.fillStyle = E; ctx.font = '900 17px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(tx2[0], 0, -9.5); ctx.fillText(tx2[1], 0, 10.5);
    } else if (z === 'V') { // 屋頂的通風球
      ctx.fillStyle = '#56607e'; ctx.fillRect(-7, 10, 14, 12); ctx.fillStyle = '#39406a'; ctx.fillRect(-11, 20, 22, 4);
      ctx.fillStyle = '#c9d0de'; oval(0, -3, 17, 15); ctx.fill();
      ctx.save(); oval(0, -3, 17, 15); ctx.clip(); ctx.strokeStyle = '#6d7896'; ctx.lineWidth = 2;
      for (k = 0; k < 6; k++) { var vx2 = ((k / 6 + time * 0.9 + i * 0.13) % 1) * 46 - 23; ctx.beginPath(); ctx.moveTo(vx2 - 5, -19); ctx.quadraticCurveTo(vx2 + 7, -3, vx2 - 5, 13); ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = E; ctx.lineWidth = 2.6; oval(0, 10, 12, 3.6); ctx.stroke();
      ctx.fillStyle = '#eef3fb'; ctx.fillRect(-2, -21, 4, 4);
    } else if (z === 'B') { // 老房子的圓形電表
      ctx.fillStyle = '#39406a'; rr(ctx, -12, 13, 24, 10, 3); ctx.fill();
      ctx.fillStyle = '#c9d0de'; disc(0, 0, 19); ctx.fill();
      ctx.fillStyle = '#10142e'; disc(0, 0, 15.5); ctx.fill();
      ctx.fillStyle = '#f4f8ff'; for (k = 0; k < 4; k++) ctx.fillRect(-10.5 + k * 5.5, -9, 4, 6);
      ctx.fillStyle = E; oval(0, 5.5, 11, 2.8); ctx.fill();
      ctx.fillStyle = '#10142e'; ctx.fillRect(Math.cos(time * 5 + i) * 8.5 - 1.5, 3.5, 3, 4);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 12, -2.7, -1.9); ctx.stroke();
    } else if (z === 'C') { // 圓形霓虹招牌
      ctx.fillStyle = '#56607e'; ctx.fillRect(-2, -26, 4, 8);
      ctx.fillStyle = '#120f24'; disc(0, 0, 20); ctx.fill();
      ctx.strokeStyle = E; ctx.lineWidth = 3; disc(0, 0, 16.5); ctx.stroke();
      ctx.fillStyle = E; ctx.font = '900 19px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(SIGN_CH[i % SIGN_CH.length], 0, 1.5);
    } else if (z === 'D') { // 夜市的燈泡
      ctx.fillStyle = '#39406a'; rr(ctx, -6, -25, 12, 11, 2); ctx.fill(); ctx.fillStyle = '#56607e'; ctx.fillRect(-6, -20, 12, 2);
      ctx.fillStyle = lit ? '#f4ffff' : '#39406a'; ctx.beginPath(); ctx.moveTo(-6, -15); ctx.lineTo(6, -15); ctx.lineTo(10, -8); ctx.lineTo(-10, -8); ctx.closePath(); ctx.fill();
      disc(0, 1, 15); ctx.fill();
      ctx.strokeStyle = E; ctx.lineWidth = 2.4; disc(0, 1, 15); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-6, 6); ctx.lineTo(-3, -3); ctx.lineTo(0, 5); ctx.lineTo(3, -3); ctx.lineTo(6, 6); ctx.stroke();
    } else if (z === 'E') { // 廟裡求來的平安符
      var sw = Math.sin(time * 3 + i) * 1.5;
      ctx.fillStyle = '#fff3c4'; disc(0, -19, 3.5); ctx.fill();
      ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.moveTo(-10, -16); ctx.lineTo(10, -16); ctx.lineTo(14, -9); ctx.lineTo(14, 17); ctx.lineTo(-14, 17); ctx.lineTo(-14, -9); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = E; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = '#10142e'; rr(ctx, -8, -9, 16, 22, 2); ctx.fill();
      ctx.fillStyle = E; ctx.font = '900 15px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('安', 0, 2.5);
      ctx.strokeStyle = E; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 17); ctx.lineTo(0, 23); ctx.moveTo(0, 23); ctx.lineTo(-5 + sw, 32); ctx.moveTo(0, 23); ctx.lineTo(sw, 33); ctx.moveTo(0, 23); ctx.lineTo(5 + sw, 32); ctx.stroke();
    } else if (z === 'I') { // 大廳：電梯的樓層鈕
      ctx.fillStyle = '#c9d0de'; rr(ctx, -15, -22, 30, 44, 5); ctx.fill();
      ctx.fillStyle = '#8b94aa'; ctx.fillRect(-15, 16, 30, 6);
      ctx.fillStyle = '#10142e'; disc(0, -8, 9); ctx.fill(); disc(0, 9, 5.5); ctx.fill();
      ctx.strokeStyle = E; ctx.lineWidth = 2; disc(0, -8, 9); ctx.stroke();
      ctx.fillStyle = E; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(6, -4); ctx.lineTo(-6, -4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#56607e'; ctx.beginPath(); ctx.moveTo(0, 12.5); ctx.lineTo(3.5, 6.5); ctx.lineTo(-3.5, 6.5); ctx.closePath(); ctx.fill();
    } else if (z === 'K') { // 電梯井：樓層顯示器
      ctx.fillStyle = '#39406a'; ctx.fillRect(-3, -30, 6, 10);
      ctx.fillStyle = '#10142e'; rr(ctx, -22, -20, 44, 34, 5); ctx.fill();
      ctx.strokeStyle = '#8f9bb8'; ctx.lineWidth = 2; rr(ctx, -22, -20, 44, 34, 5); ctx.stroke();
      ctx.fillStyle = E; ctx.font = '700 17px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(12 + (i * 7) % 70) + 'F', 0, -2);
      ctx.beginPath(); ctx.moveTo(0, 17); ctx.lineTo(7, 26); ctx.lineTo(-7, 26); ctx.closePath(); ctx.fill();
    } else if (z === 'M') { // 機房：一台伺服器，燈號一直閃
      ctx.fillStyle = '#20253f'; rr(ctx, -21, -17, 42, 34, 4); ctx.fill();
      ctx.strokeStyle = '#8f9bb8'; ctx.lineWidth = 2; rr(ctx, -21, -17, 42, 34, 4); ctx.stroke();
      for (k = 0; k < 3; k++) {
        ctx.fillStyle = '#0d1126'; ctx.fillRect(-17, -13 + k * 10, 34, 7);
        for (ph = 0; ph < 5; ph++) { ctx.fillStyle = lit && Math.sin(time * (5 + ph) + i * 3 + k * 2) > -0.2 ? E : '#39406a'; ctx.fillRect(-14 + ph * 6, -11 + k * 10, 3.5, 3); }
      }
      ctx.fillStyle = '#56607e'; ctx.fillRect(-13, 17, 5, 5); ctx.fillRect(8, 17, 5, 5);
    } else if (z === 'N') { // 帷幕外牆：航空障礙燈
      ctx.fillStyle = '#56607e'; ctx.fillRect(-12, 12, 24, 7); ctx.fillRect(-4, 2, 8, 12);
      ctx.fillStyle = lit ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.06)'; rr(ctx, -11, -20, 22, 24, 9); ctx.fill();
      ctx.strokeStyle = '#c9d0de'; ctx.lineWidth = 2; rr(ctx, -11, -20, 22, 24, 9); ctx.stroke();
      ctx.fillStyle = E; ctx.globalAlpha *= lit ? 0.55 + 0.45 * Math.sin(time * 5 + i) : 1; disc(0, -8, 6.5); ctx.fill();
    } else if (z === 'F') { // 吊車的吊鉤
      ctx.fillStyle = '#f2c84b'; rr(ctx, -12, -27, 24, 17, 4); ctx.fill();
      ctx.fillStyle = '#1b2145'; ctx.fillRect(-7, -27, 4, 17); ctx.fillRect(3, -27, 4, 17);
      ctx.fillStyle = '#10142e'; disc(0, -18.5, 5); ctx.fill(); ctx.fillStyle = E; disc(0, -18.5, 3.2); ctx.fill();
      ctx.strokeStyle = '#c9d0de'; ctx.lineWidth = 5.5; ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, -1); ctx.arc(0, 9, 10, -Math.PI / 2, Math.PI * 0.86); ctx.stroke();
      ctx.strokeStyle = E; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(0, 9, 10, 0.1, Math.PI * 0.8); ctx.stroke();
    } else if (z === 'G') { // 高壓電塔的礙子串
      ctx.strokeStyle = '#56607e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(0, 22); ctx.stroke();
      for (k = 0; k < 4; k++) { var yy = -16 + k * 10; ctx.fillStyle = '#7f8ca8'; oval(0, yy + 2.5, 13, 4.5); ctx.fill(); ctx.fillStyle = '#e4ecf8'; oval(0, yy, 13, 4.5); ctx.fill(); }
      ctx.strokeStyle = E; ctx.lineWidth = 2.6; oval(0, 24, 10, 3.8); ctx.stroke();
      if (lit) bolt(-10, 24, 10, 24, Math.floor(time * 16) + i, 3, 1.3, col);
    } else if (z === 'H') { // 靈犀自己投影出來的全像
      ctx.fillStyle = E; ctx.globalAlpha *= 0.16; disc(0, 0, 19); ctx.fill(); ctx.globalAlpha /= 0.16;
      ctx.strokeStyle = E; ctx.lineWidth = 2.4; disc(0, 0, 15); ctx.stroke();
      ctx.save(); ctx.rotate(time * 0.9 + i); ctx.lineWidth = 2; ctx.setLineDash([9, 7]); disc(0, 0, 21.5); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
      ctx.fillStyle = lit ? '#f4ffff' : E; ctx.font = '900 16px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('犀', 0, 1.5);
    } else { // 辦公大樓的 Wi-Fi 分享器
      ctx.strokeStyle = '#56607e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-11, -2); ctx.lineTo(-16, -22); ctx.moveTo(11, -2); ctx.lineTo(16, -22); ctx.stroke();
      ctx.fillStyle = '#e8eef8'; rr(ctx, -19, -4, 38, 16, 5); ctx.fill();
      ctx.fillStyle = '#aeb9d6'; ctx.fillRect(-15, 8, 30, 3);
      ctx.fillStyle = E; for (k = 0; k < 3; k++) ctx.fillRect(-9 + k * 7, 1, 4, 3);
      if (lit) {
        var ga = ctx.globalAlpha; ctx.strokeStyle = col; ctx.lineWidth = 2.6;
        for (k = 0; k < 3; k++) { ph = ((time * 1.6 + i * 0.37 - k * 0.2) % 1 + 1) % 1; ctx.globalAlpha = ga * (0.25 + 0.75 * Math.max(0, 1 - Math.abs(ph - 0.5) * 2.4)); ctx.beginPath(); ctx.arc(0, -9, 8 + k * 6.5, -Math.PI * 0.76, -Math.PI * 0.24); ctx.stroke(); }
        ctx.globalAlpha = ga;
      }
    }
  }

  function drawNode(n, i, g, cam, time) {
    Sim.posOf(n, g.t, _p);
    var wx = _p.x, wy = _p.y, x = wx - cam.x, y = wy - cam.y;
    if (x > W + 70 || x < -70 || y > H + 70 || y < -70) return;
    var ready = g.nodeReady[i] <= g.t, col = n.set !== undefined ? TOGC[n.set] : COL[n.type], p = g.p, k, a;
    var bob = n.period || n._sign ? 0 : Math.sin(time * 2.2 + i) * 2;
    if (n.swing) { // 掛在繩子上，被風吹得來回擺
      var px = n.x - cam.x, py = n.y - cam.y;
      ctx.strokeStyle = 'rgba(170,185,225,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y - 22); ctx.stroke();
      ctx.fillStyle = '#39406a'; ctx.fillRect(px - 16, py - 5, 32, 8); ctx.fillStyle = '#56607e'; ctx.fillRect(px - 3, py - 5, 6, 12);
    } else if (n.orbit) { // 轉盤的支架
      var hx = n.x - cam.x, hy = n.y - cam.y;
      ctx.strokeStyle = 'rgba(95,242,255,0.1)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 9]); ctx.beginPath(); ctx.arc(hx, hy, n.orbit, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = '#2a3157'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = '#56607e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = '#39406a'; disc(hx, hy, 10); ctx.fill(); ctx.fillStyle = '#8f9bb8'; disc(hx, hy, 4); ctx.fill();
    } else if (n._sign) { // 鎖在牆上的直立軌道（招牌的側架接在這上面）
      ctx.fillStyle = '#2c2758'; ctx.fillRect(x - 46, y - 62, 8, 124);
      ctx.fillStyle = 'rgba(200,190,255,0.25)'; ctx.fillRect(x - 46, y - 62, 2, 124);
      ctx.fillStyle = '#6a64a8'; ctx.fillRect(x - 44, y - 56, 4, 4); ctx.fillRect(x - 44, y - 2, 4, 4); ctx.fillRect(x - 44, y + 52, 4, 4);
    } else if (!n.period && !n.drone && (curL.maze || n._wall)) { // 固定在後面牆上的座子
      ctx.fillStyle = 'rgba(30,38,76,0.85)'; rr(ctx, x - 32, y - 40, 64, 80, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(140,160,215,0.22)'; ctx.lineWidth = 1.5; rr(ctx, x - 32, y - 40, 64, 80, 6); ctx.stroke();
      ctx.fillStyle = 'rgba(140,160,215,0.3)'; ctx.fillRect(x - 27, y - 35, 4, 4); ctx.fillRect(x + 23, y - 35, 4, 4); ctx.fillRect(x - 27, y + 31, 4, 4); ctx.fillRect(x + 23, y + 31, 4, 4);
    }
    if (n.on) { // 閃爍的招牌：暗的時候借不到力，快亮之前會閃兩下
      var un = Sim.timedUntilOn(n, g.t);
      if (!Sim.timedOn(n, g.t)) ready = un < 0.22 && Math.sin(time * 70) > 0.2 ? ready : false;
    }
    var flick = n.type === 'once' ? (Math.sin(time * 31 + i * 7) > -0.55 ? 1 : 0.5) : 1;
    if (n._hang) { ctx.strokeStyle = 'rgba(170,185,225,0.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y - 42); ctx.lineTo(x, y + bob - 24); ctx.stroke(); }
    y += bob;
    var pop = (curFx && curFx.nodePop && curFx.nodePop[i]) || 0; // 剛被借力：整塊招牌彈一下、爆亮
    if (ready || pop > 0) glow(x, y, (n._sign ? 84 : 68) + Math.sin(time * 4 + i) * 6 + pop * 60, col, Math.min(1, 0.62 * flick + pop));
    ctx.save(); ctx.translate(x, y); ctx.scale(1.28 * (1 + pop * 0.22), 1.28 * (1 + pop * 0.22)); ctx.globalAlpha = ready ? 1 : Math.max(n.on ? 0.55 : 0.4, Math.min(1, pop * 1.6));
    nodeSprite(n, i, col, time, ready || pop > 0.25);
    ctx.restore(); ctx.globalAlpha = 1;
    if (!ready) return;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (n.type === 'boost') { // 彈射方向
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(n.vy, n.vx)); ctx.strokeStyle = col; ctx.lineWidth = 3.2;
      for (k = 0; k < 2; k++) { var pp = (time * 1.6 + i * 0.3 + k * 0.5) % 1; ctx.globalAlpha = 1 - pp; ctx.beginPath(); ctx.moveTo(38 + pp * 30, -9); ctx.lineTo(47 + pp * 30, 0); ctx.lineTo(38 + pp * 30, 9); ctx.stroke(); }
      ctx.restore(); ctx.globalAlpha = 1;
    } else if (n.type === 'once') { // 接觸不良的火花
      var fl = Math.floor(time * 14);
      for (k = 0; k < 2; k++) { a = hash(fl + k * 3.1, i + 0.5) * TAU; bolt(x + Math.cos(a) * 20, y + Math.sin(a) * 20, x + Math.cos(a) * 40, y + Math.sin(a) * 40, fl + i + k, 4, 1.4, col); }
    }
    // 靈犀鎖定環：靠近就收緊，進入可借力範圍時變白
    var qx = clamp(wx, p.x - 12, p.x + 12), qy = clamp(wy, p.y - 52, p.y), d = Math.hypot(wx - qx, wy - qy);
    if (!p.dead && d < 150) {
      var inR = d < Sim.P.nodeR && !p.ground, r = 35 + (inR ? 0 : d * 0.1), rot = time * 1.4 + i;
      ctx.strokeStyle = inR ? '#ffffff' : col; ctx.lineWidth = inR ? 3 : 2; ctx.globalAlpha = inR ? 1 : (1 - d / 150) * 0.85;
      for (k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(x, y, r, rot + k * TAU / 4, rot + k * TAU / 4 + 0.75); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
  }

  // 樓頂的全像大看板：創業大賽的倒數。整章跑下來，上面的時間會一直往六點走
  function drawBoard(d, x, y, time) {
    var w = d.w, h = d.h, k;
    if (x > W + 40 || x + w < -40 || y > H + 120 || y + h < -80) return;
    var fl = Math.sin(time * 2.3) > 0.97 && Math.sin(time * 47) > 0 ? 0.55 : 1; // 偶爾閃一下
    // 支架
    ctx.fillStyle = '#2c2758'; ctx.fillRect(x + w * 0.2, y + h, 8, 90); ctx.fillRect(x + w * 0.8 - 8, y + h, 8, 90);
    ctx.strokeStyle = '#2c2758'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + w * 0.2 + 4, y + h + 86); ctx.lineTo(x + w * 0.8 - 4, y + h + 8); ctx.moveTo(x + w * 0.8 - 4, y + h + 86); ctx.lineTo(x + w * 0.2 + 4, y + h + 8); ctx.stroke();
    glow(x + w / 2, y + h / 2, w * 0.85, '#ff3fa4', 0.4 * fl);
    ctx.globalAlpha = fl;
    ctx.fillStyle = 'rgba(16,6,36,0.9)'; ctx.fillRect(x, y, w, h);
    var gr = ctx.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(255,63,164,0.3)'); gr.addColorStop(1, 'rgba(34,230,214,0.2)');
    ctx.fillStyle = gr; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#ff3fa4'; ctx.lineWidth = 3; ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
    ctx.strokeStyle = 'rgba(34,230,214,0.9)'; ctx.lineWidth = 1.5; ctx.strokeRect(x + 8, y + 8, w - 16, h - 16);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff'; ctx.font = '900 ' + Math.round(h * 0.27) + 'px ' + SERIF; ctx.fillText('黎明創業大賽', x + 24, y + h * 0.3);
    ctx.fillStyle = '#5ff2ff'; ctx.font = '700 ' + Math.round(h * 0.13) + 'px ' + SANS; ctx.fillText('報名截止　06:00', x + 26, y + h * 0.58);
    ctx.fillStyle = '#ffd24a'; ctx.font = '700 ' + Math.round(h * 0.13) + 'px ' + SANS; ctx.fillText('現在時間', x + 26, y + h * 0.8);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff'; ctx.font = '700 ' + Math.round(h * 0.36) + 'px ' + MONO;
    var ck = (curFx && curFx.clock) || '23:47';
    ctx.fillText(Math.sin(time * 6.28) > 0 ? ck : ck.replace(':', ' '), x + w - 22, y + h * 0.7);
    // 掃描線
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; for (k = 4; k < h - 4; k += 5) ctx.fillRect(x + 3, y + k, w - 6, 1.5);
    var sy2 = (time * 60) % (h + 40) - 20;
    if (sy2 > 2 && sy2 < h - 8) { ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(x + 3, y + sy2, w - 6, 6); }
    ctx.globalAlpha = 1;
    // 四角的警示燈
    ctx.fillStyle = Math.sin(time * 4) > 0 ? '#ff4a5a' : '#5a1a2a'; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.fillRect(x + w - 3, y - 3, 6, 6);
  }
  // 指路的箭頭燈
  function drawDeco(d, cam, time) {
    var x = d.x - cam.x, y = d.y - cam.y;
    if (d.kind === 'board') { drawBoard(d, x, y, time); return; }
    if (x > W + 60 || x < -60 || y > H + 60 || y < -60) return;
    if (d.kind === 'fork') return; // 岔路不標示
    if (d.kind === 'shield') { // 擋風的帆布：站在後面吹不到風
      var f = d.face || 1, wob = Math.sin(time * 7 + d.x) * 2;
      ctx.strokeStyle = '#56607e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x + 8 * f, y); ctx.lineTo(x + 8 * f, y - 118); ctx.moveTo(x + 104 * f, y); ctx.lineTo(x + 104 * f, y - 118); ctx.stroke();
      ctx.fillStyle = 'rgba(70,130,180,0.3)'; ctx.beginPath(); ctx.moveTo(x + 8 * f, y - 116); ctx.lineTo(x + 104 * f, y - 116); ctx.quadraticCurveTo(x + (100 + wob) * f, y - 60, x + 104 * f, y - 6); ctx.lineTo(x + 8 * f, y - 6); ctx.quadraticCurveTo(x + (4 + wob) * f, y - 60, x + 8 * f, y - 116); ctx.fill();
      ctx.fillStyle = 'rgba(230,240,255,0.14)'; for (var sq = 0; sq < 4; sq++) ctx.fillRect(Math.min(x + (20 + sq * 22) * f, x + (30 + sq * 22) * f), y - 112, 10, 102);
      return;
    }
    if (d.kind === 'glint') { // 一小串閃光：附近藏了東西
      for (var q = 0; q < 4; q++) {
        var tw = 0.5 + 0.5 * Math.sin(time * 3.2 + q * 1.9 + d.x * 0.01), gx = x + Math.sin(q * 2.4 + d.x) * 26, gy = y + q * 22 - 30;
        ctx.globalAlpha = 0.15 + 0.6 * tw * tw; ctx.fillStyle = '#ffe9c2';
        star4(gx, gy, 2 + 3.5 * tw);
      }
      ctx.globalAlpha = 1; return;
    }
    var ang = d.dir === 'down' ? Math.PI / 2 : d.dir === 'up' ? -Math.PI / 2 : d.dir === 'left' ? Math.PI : 0;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.strokeStyle = COL.node; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (var k = 0; k < 3; k++) {
      var ph = ((time * 1.4 - k * 0.2) % 1 + 1) % 1;
      ctx.globalAlpha = 0.14 + 0.5 * Math.max(0, 1 - Math.abs(ph - 0.3) * 3.2);
      ctx.beginPath(); ctx.moveTo(-24 + k * 18, -12); ctx.lineTo(-12 + k * 18, 0); ctx.lineTo(-24 + k * 18, 12); ctx.stroke();
    }
    ctx.restore(); ctx.globalAlpha = 1;
  }

  // ---------- 危險物 ----------
  function bolt(x0, y0, x1, y1, seed, amp, width, color) {
    var n = Math.max(4, Math.round(Math.hypot(x1 - x0, y1 - y0) / 22));
    var nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x0, y0);
    for (var i = 1; i < n; i++) { var t = i / n, o = (hash(seed + i * 7.3, seed * 1.7) - 0.5) * 2 * amp; ctx.lineTo(lerp(x0, x1, t) + nx * o, lerp(y0, y1, t) + ny * o); }
    ctx.lineTo(x1, y1); ctx.stroke();
  }
  var SHOT_TXT = ['在嗎？', '很急', '明天交', '改一下', '加班', '回我', '已讀？', '再一版', '開會', '收到請回'];
  var _sh = [];

  function drawHazard(h, i, g, cam, time) {
    var x, y, t = g.t, fl = Math.floor(time * 18);
    if (h.kind === 'beam') { // 繞著轉／來回擺的雷射
      var bpx = h.x - cam.x, bpy = h.y - cam.y;
      if (bpx > W + h.len + 30 || bpx < -h.len - 30 || bpy > H + h.len + 30 || bpy < -h.len - 30) return;
      var ba = Sim.beamAngle(h, t), bc = Math.cos(ba), bs = Math.sin(ba), br0 = h.r0 || 18;
      // 光束掃得到的範圍，淡淡畫出來
      ctx.strokeStyle = 'rgba(255,90,110,0.13)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 10]); ctx.beginPath();
      if (h.a1 !== undefined) ctx.arc(bpx, bpy, h.len, Math.min(h.a0, h.a1), Math.max(h.a0, h.a1)); else ctx.arc(bpx, bpy, h.len, 0, TAU);
      ctx.stroke(); ctx.setLineDash([]);
      if (h.a1 !== undefined) { ctx.fillStyle = '#39406a'; ctx.fillRect(bpx - 4, bpy - 26, 8, 22); ctx.fillRect(bpx - 20, bpy - 30, 40, 7); }
      var bx1 = bpx + bc * h.len, by1 = bpy + bs * h.len, bx0 = bpx + bc * br0, by0 = bpy + bs * br0;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(255,60,90,0.28)'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(bx0, by0); ctx.lineTo(bx1, by1); ctx.stroke();
      ctx.strokeStyle = '#ff5a78'; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(bx0, by0); ctx.lineTo(bx1, by1); ctx.stroke();
      ctx.strokeStyle = '#fff0f3'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(bx0, by0); ctx.lineTo(bx1, by1); ctx.stroke();
      glow(bx1, by1, 30 + Math.sin(time * 30 + i) * 5, '#ff4b6a', 0.7);
      ctx.fillStyle = '#20253f'; disc(bpx, bpy, 15); ctx.fill();
      ctx.strokeStyle = '#8f9bb8'; ctx.lineWidth = 2.5; disc(bpx, bpy, 15); ctx.stroke();
      ctx.fillStyle = '#ff5a78'; disc(bpx + bc * 6, bpy + bs * 6, 5); ctx.fill();
      return;
    }
    if (h.kind === 'rect') {
      if (h.period) { Sim.posOf(h, t, _p); x = _p.x - cam.x; y = _p.y - cam.y; } else { x = h.x - cam.x; y = h.y - cam.y; }
      if (h.skin === 'togbar') { // 換面光柵：是現在這一面的顏色才會電人，另一面只剩一條細線
        if (y > H + 40 || y + h.h < -40) return;
        if (h.h > h.w) { // 直的光柵：整條從上畫到下（以前只畫了中間一小段，幾乎看不到）
          if (x > W + 40 || x + h.w < -40) return;
          var vx = x + h.w / 2, vy0 = Math.max(y, -20), vy1 = Math.min(y + h.h, H + 20);
          if (vy1 <= vy0) return;
          ctx.fillStyle = '#39406a'; ctx.fillRect(vx - 12, y - 8, 24, 10); ctx.fillRect(vx - 12, y + h.h - 2, 24, 10);
          if (g.flip === h.tog) {
            ctx.fillStyle = 'rgba(' + TOGRGB[h.tog] + ',0.16)'; ctx.fillRect(vx - 20, vy0, 40, vy1 - vy0);
            ctx.fillStyle = 'rgba(' + TOGRGB[h.tog] + ',0.3)'; ctx.fillRect(vx - 9, vy0, 18, vy1 - vy0);
            ctx.fillStyle = TOGC[h.tog]; ctx.fillRect(vx - 3.5, vy0, 7, vy1 - vy0); ctx.fillStyle = '#ffffff'; ctx.fillRect(vx - 1, vy0, 2, vy1 - vy0);
            ctx.fillStyle = 'rgba(255,255,255,0.75)';
            for (var vk = y + ((time * 110) % 70); vk < y + h.h - 16; vk += 70) if (vk > vy0 && vk < vy1 - 16) ctx.fillRect(vx - 5, vk, 10, 16);
          } else {
            ctx.strokeStyle = 'rgba(' + TOGRGB[h.tog] + ',0.34)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 9]); ctx.beginPath(); ctx.moveTo(vx, vy0); ctx.lineTo(vx, vy1); ctx.stroke(); ctx.setLineDash([]);
          }
          return;
        }
        var gc = TOGC[h.tog], gon = g.flip === h.tog, gx0 = Math.max(x, -20), gx1 = Math.min(x + h.w, W + 20), gy = y + h.h / 2;
        if (gx1 <= gx0) return;
        ctx.fillStyle = '#39406a'; ctx.fillRect(x - 8, gy - 12, 10, 24); ctx.fillRect(x + h.w - 2, gy - 12, 10, 24);
        if (gon) {
          band(gx0, gy - 20, gx1 - gx0, 40, gc, 0.7);
          ctx.fillStyle = gc; ctx.fillRect(gx0, gy - 3.5, gx1 - gx0, 7); ctx.fillStyle = '#ffffff'; ctx.fillRect(gx0, gy - 1, gx1 - gx0, 2);
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          for (var gk = Math.floor(gx0 / 70) * 70 + ((time * 110 + cam.x * 0) % 70) - (cam.x % 70); gk < gx1; gk += 70) ctx.fillRect(gk, gy - 5, 16, 10);
        } else {
          ctx.strokeStyle = 'rgba(' + TOGRGB[h.tog] + ',0.34)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 9]); ctx.beginPath(); ctx.moveTo(gx0, gy); ctx.lineTo(gx1, gy); ctx.stroke(); ctx.setLineDash([]);
        }
        return;
      }
      if (h.skin === 'press') { // 沖壓的 LED 牆：砸下來之前外框會閃
        if (x > W + 600 || x + h.w < -600 || y > H + 400 || y + h.h < -400) return;
        var pph = ((t / h.period + (h.phase || 0)) % 1 + 1) % 1, pwarn = pph > 0.84, pdown = pph < 0.3;
        var rx = h.x - cam.x, ry = h.y - cam.y, ex = h.bx - cam.x, ey = h.by - cam.y;
        // 會砸到的範圍
        ctx.fillStyle = 'rgba(255,75,58,' + (pwarn ? 0.16 : 0.06) + ')'; ctx.fillRect(Math.min(rx, ex), Math.min(ry, ey), h.w + Math.abs(ex - rx), h.h + Math.abs(ey - ry));
        ctx.strokeStyle = 'rgba(255,75,58,' + (pwarn ? (Math.sin(time * 40) > 0 ? 0.9 : 0.3) : 0.3) + ')'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 7]); ctx.strokeRect(ex + 1, ey + 1, h.w - 2, h.h - 2); ctx.setLineDash([]);
        // 油壓桿
        ctx.fillStyle = '#39406a';
        if (ey !== ry) { ctx.fillRect(x + h.w * 0.25 - 5, ry - 30, 10, y - ry + 34); ctx.fillRect(x + h.w * 0.75 - 5, ry - 30, 10, y - ry + 34); ctx.fillStyle = '#56607e'; ctx.fillRect(rx - 6, ry - 38, h.w + 12, 12); }
        else { var hx0 = Math.min(rx, x), hx1 = Math.max(rx, x); ctx.fillRect(hx0 + (ex > rx ? -30 : h.w), y + h.h * 0.3 - 5, hx1 - hx0 + 34, 10); ctx.fillRect(hx0 + (ex > rx ? -30 : h.w), y + h.h * 0.7 - 5, hx1 - hx0 + 34, 10); ctx.fillStyle = '#56607e'; ctx.fillRect(ex > rx ? rx - 38 : rx + h.w + 26, ry - 6, 12, h.h + 12); }
        // 面板
        ctx.fillStyle = '#10081c'; ctx.fillRect(x, y, h.w, h.h);
        var pc = pwarn || pdown ? '255,75,58' : '255,63,164';
        for (var py2 = y + 6; py2 < y + h.h - 10; py2 += 16) for (var px2 = x + 6; px2 < x + h.w - 10; px2 += 16) {
          var pl = hash(Math.floor((px2 - x) / 16) + i * 3.7, Math.floor((py2 - y) / 16) + Math.floor(time * 5) * 0.37);
          ctx.fillStyle = 'rgba(' + pc + ',' + (pwarn ? 0.75 : 0.18 + pl * 0.5) + ')'; ctx.fillRect(px2, py2, 11, 11);
        }
        ctx.strokeStyle = 'rgb(' + pc + ')'; ctx.lineWidth = 3; ctx.strokeRect(x + 1.5, y + 1.5, h.w - 3, h.h - 3);
        ctx.fillStyle = '#ffffff'; ctx.globalAlpha = pwarn ? 1 : 0.55;
        if (ey !== ry) ctx.fillRect(x, ey > ry ? y + h.h - 4 : y, h.w, 4); else ctx.fillRect(ex > rx ? x + h.w - 4 : x, y, 4, h.h);
        ctx.globalAlpha = 1;
        if (x + h.w > -80 && x < W + 80) glow(x + h.w / 2, y + h.h / 2, Math.max(h.w, h.h) * 0.8, pwarn || pdown ? '#ff4b3a' : '#ff3fa4', pwarn ? 0.5 : 0.22);
        return;
      }
      if (x > W + 40 || x + h.w < -40) { if (!h.period) return; }
      if (h.skin === 'grid') { // 地板上的保全雷射網：掉下去就出局
        if (y > H + 40 || y < -80) return;
        var g0 = Math.max(x, -20), g1 = Math.min(x + h.w, W + 20);
        if (g1 <= g0) return;
        var gg = ctx.createLinearGradient(0, y - 10, 0, y + 52); gg.addColorStop(0, 'rgba(255,60,90,0)'); gg.addColorStop(0.3, 'rgba(255,60,90,0.2)'); gg.addColorStop(1, 'rgba(40,6,24,0.92)');
        ctx.fillStyle = gg; ctx.fillRect(g0, y - 10, g1 - g0, 62);
        ctx.strokeStyle = 'rgba(255,90,120,' + (0.7 + 0.2 * Math.sin(time * 7)) + ')'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(g0, y + 6); ctx.lineTo(g1, y + 6); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,90,120,0.3)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(g0, y + 20); ctx.lineTo(g1, y + 20); ctx.moveTo(g0, y + 34); ctx.lineTo(g1, y + 34);
        for (var gq = Math.floor((g0 + cam.x) / 60) * 60 - cam.x; gq < g1; gq += 60) { ctx.moveTo(gq, y + 6); ctx.lineTo(gq, y + 50); }
        ctx.stroke();
        return;
      }
      if (h.skin === 'scan' || h.skin === 'trip') { // 掃描線／絆線：兩端是發射器，中間一道光
        if (y > H + 60 || y + h.h < -60 || x > W + 40 || x + h.w < -40) return;
        var lv2 = h.h > h.w, lx0 = lv2 ? x + h.w / 2 : x, ly0 = lv2 ? y : y + h.h / 2, lx1 = lv2 ? lx0 : x + h.w, ly1 = lv2 ? y + h.h : ly0;
        var lon = Sim.timedOn(h, t), lun = Sim.timedUntilOn(h, t);
        if (h.period) { // 移動範圍
          ctx.strokeStyle = 'rgba(255,90,110,0.12)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 10]); ctx.beginPath();
          ctx.moveTo(h.x - cam.x, h.y - cam.y + h.h / 2); ctx.lineTo(h.bx - cam.x, h.by - cam.y + h.h / 2);
          ctx.moveTo(h.x - cam.x + h.w, h.y - cam.y + h.h / 2); ctx.lineTo(h.bx - cam.x + h.w, h.by - cam.y + h.h / 2); ctx.stroke(); ctx.setLineDash([]);
        }
        ctx.fillStyle = '#20253f'; rr(ctx, lx0 - 8, ly0 - 8, 16, 16, 4); ctx.fill(); rr(ctx, lx1 - 8, ly1 - 8, 16, 16, 4); ctx.fill();
        ctx.fillStyle = lon ? '#ff5a78' : '#5a3040'; disc(lx0, ly0, 4); ctx.fill(); disc(lx1, ly1, 4); ctx.fill();
        if (lon) {
          ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(255,60,90,0.28)'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(lx0, ly0); ctx.lineTo(lx1, ly1); ctx.stroke();
          ctx.strokeStyle = '#ff5a78'; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(lx0, ly0); ctx.lineTo(lx1, ly1); ctx.stroke();
          ctx.strokeStyle = '#fff0f3'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(lx0, ly0); ctx.lineTo(lx1, ly1); ctx.stroke();
        } else if (lun < 0.35 && Math.sin(time * 60) > 0) {
          ctx.strokeStyle = 'rgba(255,90,120,0.5)'; ctx.lineWidth = 2; ctx.setLineDash([5, 7]); ctx.beginPath(); ctx.moveTo(lx0, ly0); ctx.lineTo(lx1, ly1); ctx.stroke(); ctx.setLineDash([]);
        }
        return;
      }
      if (x > W + 40 || x + h.w < -40) return;
      if (h.skin === 'flood') { // 淹水的地面：水裡有漏電
        if (y > H + 40 || y < -80) return;
        var f0 = Math.max(x, -20), f1 = Math.min(x + h.w, W + 20);
        var wg = ctx.createLinearGradient(0, y, 0, y + 56); wg.addColorStop(0, 'rgba(60,150,190,0.62)'); wg.addColorStop(1, 'rgba(12,30,62,0.95)');
        ctx.fillStyle = wg; ctx.fillRect(f0, y + 4, f1 - f0, 52);
        ctx.strokeStyle = 'rgba(255,110,90,' + (0.5 + 0.25 * Math.sin(time * 6)) + ')'; ctx.lineWidth = 2.5; ctx.beginPath();
        for (var fx2 = Math.floor(f0 / 24) * 24; fx2 <= f1 + 24; fx2 += 24) { var fy = y + 4 + Math.sin((fx2 + cam.x) * 0.05 + time * 3) * 2.5; if (fx2 === Math.floor(f0 / 24) * 24) ctx.moveTo(fx2, fy); else ctx.lineTo(fx2, fy); }
        ctx.stroke();
        for (var fk2 = 0; fk2 < 2; fk2++) { var fs = f0 + hash(fl + fk2 * 5.1, i) * Math.max(10, f1 - f0 - 110); bolt(fs, y + 6, fs + 100, y + 8, fl + i + fk2, 6, 1.6, '#ffe9a8'); }
        glow((f0 + f1) / 2, y + 10, Math.min(520, (f1 - f0) * 0.5), '#ff4b3a', 0.13);
        return;
      }
      if (h.skin === 'zap') { // 漏電的裸線
        for (var s = x, n = 0; s < x + h.w; s += 12, n++) { ctx.fillStyle = n % 2 ? '#1b1220' : '#f2c84b'; ctx.fillRect(s, y + 10, Math.min(12, x + h.w - s), 6); }
        bolt(x, y + 6, x + h.w, y + 6, fl + i * 13, 7, 4, 'rgba(255,75,58,0.55)');
        bolt(x, y + 6, x + h.w, y + 6, fl + i * 13, 7, 1.6, '#ffe9a8');
        bolt(x, y + 3, x + h.w, y + 8, fl * 3 + i, 5, 1.2, '#ff7a5c');
        glow(x + h.w / 2, y + 4, Math.max(40, h.w * 0.55), '#ff4b3a', 0.42);
      } else if (h.skin === 'wire') { // 外露的漏電線，可以是橫的也可以是直的
        var wv = h.h > h.w, wx0 = wv ? x + h.w / 2 : x, wy0 = wv ? y : y + h.h / 2, wx1 = wv ? wx0 : x + h.w, wy1 = wv ? y + h.h : wy0;
        if (y > H + 60 || y + h.h < -60) return;
        ctx.strokeStyle = '#2a1a22'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(wx0, wy0); ctx.lineTo(wx1, wy1); ctx.stroke();
        ctx.fillStyle = '#f2c84b'; rr(ctx, wx0 - 7, wy0 - 7, 14, 14, 3); ctx.fill(); rr(ctx, wx1 - 7, wy1 - 7, 14, 14, 3); ctx.fill();
        ctx.fillStyle = '#1b1220'; ctx.fillRect(wx0 - 2.5, wy0 - 2.5, 5, 5); ctx.fillRect(wx1 - 2.5, wy1 - 2.5, 5, 5);
        bolt(wx0, wy0, wx1, wy1, fl + i * 13, 7, 4, 'rgba(255,75,58,0.55)');
        bolt(wx0, wy0, wx1, wy1, fl + i * 13, 7, 1.6, '#ffe9a8');
        bolt(wx0, wy0, wx1, wy1, fl * 3 + i, 5, 1.2, '#ff7a5c');
        glow((wx0 + wx1) / 2, (wy0 + wy1) / 2, Math.max(40, Math.max(h.w, h.h) * 0.55), '#ff4b3a', 0.42);
      } else if (h.skin === 'heat') { // 定時發燙的地板
        if (y > H + 60 || y + h.h < -60) return;
        var hOn = Sim.timedOn(h, t), hUn = Sim.timedUntilOn(h, t), hWarn = !hOn && hUn < 0.5, gy0 = y + 6;
        ctx.fillStyle = '#1b1220'; ctx.fillRect(x, gy0, h.w, 10);
        for (var hs = x + 3, hn = 0; hs < x + h.w - 4; hs += 13, hn++) {
          ctx.fillStyle = hOn ? (hn % 2 ? '#ffb02e' : '#ff5a1e') : hWarn ? 'rgba(255,150,60,' + (0.35 + 0.4 * Math.sin(time * 40)) + ')' : '#4a3340';
          ctx.fillRect(hs, gy0 + 2, 8, 6);
        }
        if (hOn) {
          glow(x + h.w / 2, y + 4, Math.max(50, h.w * 0.7), '#ff5a1e', 0.6);
          for (var hk = 0; hk < h.w / 16; hk++) {
            var hf = (time * 1.6 + hk * 0.37 + i * 0.11) % 1, hx = x + 8 + hk * 16 + Math.sin(time * 9 + hk) * 3;
            ctx.globalAlpha = 0.75 * (1 - hf); ctx.fillStyle = hf < 0.4 ? '#fff3b0' : '#ff8a2e';
            ctx.beginPath(); ctx.arc(hx, gy0 - hf * 26, 5 * (1 - hf) + 1.5, 0, TAU); ctx.fill();
          }
          ctx.globalAlpha = 1;
        } else if (hWarn) glow(x + h.w / 2, y + 6, Math.max(40, h.w * 0.5), '#ff9a2e', 0.35);
      } else if (h.skin === 'flame') { // 快炒爐噴火
        var on = Sim.timedOn(h, t), until = Sim.timedUntilOn(h, t), cx = x + h.w / 2, base = y + h.h;
        ctx.fillStyle = '#20253f'; rr(ctx, cx - 22, base - 12, 44, 12, 4); ctx.fill();
        ctx.fillStyle = '#56607e'; ctx.fillRect(cx - 9, base - 18, 18, 8);
        if (on) {
          var c2 = h.on + h.off, u = (t + (h.phase || 0)) % c2, grow = Math.min(1, u / 0.1) * (u > h.on - 0.12 ? Math.max(0, (h.on - u) / 0.12) : 1);
          var hh = h.h * grow;
          glow(cx, base - hh * 0.5, hh * 0.9 + 30, '#ff7a1e', 0.7);
          for (var k = 0; k < 9; k++) {
            var f = k / 8, wob = Math.sin(time * 22 + k * 1.7 + i) * 5 * (0.3 + f);
            var r = lerp(21, 7, f) * (0.85 + 0.25 * Math.sin(time * 30 + k));
            ctx.fillStyle = f < 0.35 ? '#fff3b0' : f < 0.7 ? '#ffb02e' : '#ff5a1e';
            ctx.globalAlpha = 0.9 - f * 0.35;
            ctx.beginPath(); ctx.arc(cx + wob, base - 16 - f * (hh - 18), r, 0, TAU); ctx.fill();
          }
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.arc(cx, base - 20, 8, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
        } else {
          var warn = until < 0.5;
          ctx.fillStyle = warn ? '#ffb02e' : '#6ac8ff'; ctx.globalAlpha = warn ? 0.6 + 0.4 * Math.sin(time * 40) : 0.8;
          ctx.beginPath(); ctx.arc(cx, base - 22, warn ? 7 + (0.5 - until) * 14 : 4, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
          if (warn) glow(cx, base - 22, 40, '#ff9a2e', 0.7);
        }
      } else { // 電弧
        var on2 = Sim.timedOn(h, t), un2 = Sim.timedUntilOn(h, t), vert = h.h >= h.w;
        var ax = vert ? x + h.w / 2 : x, ay = vert ? y : y + h.h / 2, bx = vert ? x + h.w / 2 : x + h.w, byy = vert ? y + h.h : y + h.h / 2;
        ctx.fillStyle = '#39406a'; rr(ctx, ax - 9, ay - 9, 18, 18, 4); ctx.fill(); rr(ctx, bx - 9, byy - 9, 18, 18, 4); ctx.fill();
        var hot = on2 || un2 < 0.4;
        ctx.fillStyle = hot ? '#ffd0f4' : '#6a3a66'; ctx.beginPath(); ctx.arc(ax, ay, 4.5, 0, TAU); ctx.arc(bx, byy, 4.5, 0, TAU); ctx.fill();
        if (on2) {
          bolt(ax, ay, bx, byy, fl + i * 5, 11, 7, 'rgba(255,79,216,0.5)');
          bolt(ax, ay, bx, byy, fl + i * 5, 11, 2.4, '#fff0fc');
          bolt(ax, ay, bx, byy, fl * 2 + i, 15, 1.4, '#ff8ae6');
          glow((ax + bx) / 2, (ay + byy) / 2, Math.max(h.w, h.h) * 0.6, '#ff4fd8', 0.35);
        } else if (un2 < 0.4) {
          ctx.strokeStyle = 'rgba(255,79,216,' + (0.25 + 0.3 * Math.sin(time * 50)) + ')'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 7]);
          ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, byy); ctx.stroke(); ctx.setLineDash([]);
          glow(ax, ay, 26, '#ff4fd8', 0.7); glow(bx, byy, 26, '#ff4fd8', 0.7);
        } else {
          ctx.strokeStyle = 'rgba(255,79,216,0.1)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, byy); ctx.stroke();
        }
      }
    } else if (h.kind === 'circ') { // 抽風扇 / 圓鋸
      Sim.posOf(h, t, _p); x = _p.x - cam.x; y = _p.y - cam.y;
      if (h.swing) { // 吊鉤：被風吹得來回掃
        var kx = h.x - cam.x, ky = h.y - cam.y;
        if (Math.min(x, kx) > W + 80 || Math.max(x, kx) < -80 || ky > H + 40 || y < -80) return;
        ctx.strokeStyle = '#6a5a78'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(x, y - h.r + 4); ctx.stroke();
        ctx.fillStyle = '#2a2238'; ctx.fillRect(kx - 14, ky - 5, 28, 9);
        glow(x, y, h.r * 2.2, '#ff4b3a', 0.4);
        ctx.fillStyle = '#f2c84b'; rr(ctx, x - h.r * 0.55, y - h.r, h.r * 1.1, h.r * 0.8, 4); ctx.fill();
        ctx.fillStyle = '#1b1220'; ctx.fillRect(x - h.r * 0.3, y - h.r, 5, h.r * 0.8); ctx.fillRect(x + h.r * 0.12, y - h.r, 5, h.r * 0.8);
        ctx.strokeStyle = '#d9dfec'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y - h.r * 0.2); ctx.lineTo(x, y); ctx.arc(x - 1, y + h.r * 0.42, h.r * 0.46, -Math.PI / 2, Math.PI * 0.9); ctx.stroke();
        ctx.strokeStyle = '#ff5a4a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, h.r, 0, TAU); ctx.stroke();
        return;
      }
      if (x > W + 80 || x < -80 || y > H + 300 || y < -300) return;
      if (h.period && !h.orbit) { ctx.strokeStyle = 'rgba(255,90,70,0.22)'; ctx.lineWidth = 2; ctx.setLineDash([5, 7]); ctx.beginPath(); ctx.moveTo(h.x - cam.x, h.y - cam.y); ctx.lineTo(h.bx - cam.x, h.by - cam.y); ctx.stroke(); ctx.setLineDash([]); }
      if (h.orbit) { // 轉輪：軸心、支架、軌跡
        var ox = h.x - cam.x, oy = h.y - cam.y;
        ctx.strokeStyle = 'rgba(255,90,70,0.2)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 8]); ctx.beginPath(); ctx.arc(ox, oy, h.orbit, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = '#2a2238'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(x, y); ctx.stroke();
        ctx.strokeStyle = '#6a5a78'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(x, y); ctx.stroke();
        ctx.fillStyle = '#2a2238'; ctx.beginPath(); ctx.arc(ox, oy, 9, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ff5a4a'; ctx.beginPath(); ctx.arc(ox, oy, 3.5, 0, TAU); ctx.fill();
      }
      glow(x, y, h.r * 2.1, '#ff4b3a', 0.4);
      ctx.save(); ctx.translate(x, y); ctx.rotate(time * 14 + i);
      ctx.fillStyle = '#1b1426'; ctx.beginPath(); ctx.arc(0, 0, h.r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#d9dfec';
      for (var b = 0; b < 8; b++) { ctx.rotate(TAU / 8); ctx.beginPath(); ctx.moveTo(h.r * 0.25, -3); ctx.lineTo(h.r * 1.02, -h.r * 0.22); ctx.lineTo(h.r * 0.9, h.r * 0.14); ctx.closePath(); ctx.fill(); }
      ctx.restore();
      ctx.strokeStyle = '#ff5a4a'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, h.r, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#ff5a4a'; ctx.beginPath(); ctx.arc(x, y, h.r * 0.22, 0, TAU); ctx.fill();
    } else if (h.vert) { // 從上面掉下來的花盆、瓦片
      x = h.x - cam.x; if (x > W + 60 || x < -60) return;
      var dy0 = h.y - cam.y, dy1 = dy0 + h.span;
      if (dy0 > H || dy1 < 0) return;
      ctx.strokeStyle = 'rgba(255,90,70,0.13)'; ctx.lineWidth = 2; ctx.setLineDash([3, 13]); ctx.beginPath(); ctx.moveTo(x, Math.max(dy0, -10)); ctx.lineTo(x, Math.min(dy1, H + 10)); ctx.stroke(); ctx.setLineDash([]);
      Sim.shotList(h, t, _sh);
      for (var dj = 0; dj < _sh.length; dj += 2) {
        y = _sh[dj] - cam.y; if (y > H + 40 || y < -40) continue;
        var dd = _sh[dj + 1]; ctx.globalAlpha = Math.max(0.2, Math.min(1, dd / 50, (h.span - dd) / 50));
        glow(x, y, 44, '#ff4b3a', 0.45);
        ctx.strokeStyle = 'rgba(255,120,100,0.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 7, y - 24); ctx.lineTo(x - 7, y - 58); ctx.moveTo(x + 7, y - 20); ctx.lineTo(x + 7, y - 46); ctx.stroke();
        if (h.skin === 'shard') {
          ctx.save(); ctx.translate(x, y); ctx.rotate(dd * 0.012 + i);
          ctx.fillStyle = 'rgba(200,238,255,0.9)'; ctx.beginPath(); ctx.moveTo(-15, -17); ctx.lineTo(17, -9); ctx.lineTo(6, 19); ctx.lineTo(-11, 9); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
          ctx.strokeStyle = '#ff5a4a'; ctx.lineWidth = 1.5; disc(0, 0, 23); ctx.stroke();
          ctx.restore(); ctx.globalAlpha = 1; continue;
        }
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(dd * 0.02 + i) * 0.5);
        ctx.fillStyle = '#b5523a'; ctx.beginPath(); ctx.moveTo(-17, -12); ctx.lineTo(17, -12); ctx.lineTo(12, 16); ctx.lineTo(-12, 16); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#d87a58'; ctx.fillRect(-19, -16, 38, 7);
        ctx.strokeStyle = '#ff5a4a'; ctx.lineWidth = 2; ctx.strokeRect(-19, -16, 38, 32);
        ctx.restore(); ctx.globalAlpha = 1;
      }
    } else { // 老闆的訊息彈幕
      var ex = h.x - cam.x, ey = h.y - cam.y;
      if (!(ex > W + 1200 || ex < -1200)) {
        ctx.fillStyle = '#20253f'; rr(ctx, ex - 14, ey - 30, 28, 60, 6); ctx.fill();
        ctx.fillStyle = h.skin === 'fire' ? '#ff9a2e' : h.skin === 'spark' ? '#ff6ae0' : '#ff5a4a'; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 9); rr(ctx, ex - 10, ey - 24, 20, 40, 3); ctx.fill(); ctx.globalAlpha = 1;
        glow(ex, ey, 60, h.skin === 'fire' ? '#ff7a1e' : h.skin === 'spark' ? '#ff4fd8' : '#ff4b3a', 0.5);
      }
      Sim.shotList(h, t, _sh);
      ctx.font = '700 17px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var D = h.gap * h.speed, cyc = Math.floor((t + (h.phase || 0)) / h.gap);
      for (var j = 0; j < _sh.length; j += 2) {
        x = _sh[j] - cam.x; y = h.y - cam.y;
        if (x > W + 60 || x < -60) continue;
        var d = _sh[j + 1], al = Math.min(1, d / 40, (h.span - d) / 40);
        ctx.globalAlpha = Math.max(0.25, al);
        if (h.skin === 'fire') { // 火球
          glow(x, y, 60, '#ff7a1e', 0.55);
          for (var fk = 4; fk >= 0; fk--) {
            var ff = fk / 4, fr = lerp(17, 6, ff) * (0.9 + 0.15 * Math.sin(time * 26 + fk * 2 + j));
            ctx.fillStyle = ff < 0.3 ? '#fff3b0' : ff < 0.65 ? '#ffb02e' : '#ff5a1e';
            ctx.beginPath(); ctx.arc(x - h.dir * ff * 34, y + Math.sin(time * 18 + fk + j) * 3 * ff, fr, 0, TAU); ctx.fill();
          }
          ctx.globalAlpha = 1; continue;
        }
        if (h.skin === 'spark') { // 火花
          glow(x, y, 56, '#ff4fd8', 0.5);
          bolt(x - 30, y - 8, x + 30, y + 8, fl + j * 3, 9, 5, 'rgba(255,79,216,0.55)');
          bolt(x - 30, y + 8, x + 30, y - 8, fl * 2 + j, 9, 2, '#fff0fc');
          ctx.fillStyle = '#fff0fc'; ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.fill();
          ctx.fillStyle = '#ff8ae6'; ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.fill();
          ctx.globalAlpha = 1; continue;
        }
        glow(x, y, 56, '#ff4b3a', 0.35);
        ctx.fillStyle = '#ff4b3a'; rr(ctx, x - 34, y - 17, 68, 34, 12); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x - 30 * h.dir, y + 6); ctx.lineTo(x - 44 * h.dir, y + 15); ctx.lineTo(x - 24 * h.dir, y + 14); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff';
        var id = ((cyc - Math.round(d / D)) % SHOT_TXT.length + SHOT_TXT.length + i) % SHOT_TXT.length;
        ctx.fillText(SHOT_TXT[id], x, y + 1);
        ctx.globalAlpha = 1;
      }
    }
  }

  // ---------- 風：看線條往哪邊飄，就知道風往哪邊吹 ----------
  function drawWind(w, i, g, cam, time) {
    var x = w.x - cam.x, y = w.y - cam.y;
    var x0 = Math.max(x, 0), y0 = Math.max(y, 0), x1 = Math.min(x + w.w, W), y1 = Math.min(y + w.h, H);
    if (x1 <= x0 || y1 <= y0) return;
    if (w.lowg) { // 磁浮區：淡淡的紫光，光點慢慢往上飄
      ctx.fillStyle = 'rgba(150,110,255,0.07)'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      ctx.strokeStyle = 'rgba(180,150,255,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([10, 10]); ctx.strokeRect(x + 1, y + 1, w.w - 2, w.h - 2); ctx.setLineDash([]);
      for (var lk = 0; lk < 60; lk++) {
        var lpx = x + hash(lk, 1.7) * w.w, lph = (time * (0.05 + hash(lk, 9) * 0.07) + hash(lk, 4)) % 1, lpy = y + w.h * (1 - lph);
        if (lpx < -6 || lpx > W + 6 || lpy < -6 || lpy > H + 6) continue;
        ctx.globalAlpha = 0.6 * Math.sin(lph * Math.PI); ctx.fillStyle = lk % 3 ? '#b9a2ff' : '#e9e2ff'; ctx.fillRect(lpx, lpy, 3, 3 + (lk % 4) * 2);
      }
      ctx.globalAlpha = 1;
      return;
    }
    var on = Sim.timedOn(w, g.t), un = Sim.timedUntilOn(w, g.t), warn = !on && un < 0.45;
    if (!on && !warn) return;
    var a = on ? 1 : 0.35 + 0.3 * Math.sin(time * 40), n = Math.min(46, Math.round(w.w * w.h / 11000)) + 4, k, ph, sx, sy, len;
    ctx.lineCap = 'round';
    if (w.vx) { // 橫的風
      var dir = w.vx > 0 ? 1 : -1, sp = 0.7 + Math.abs(w.vx) / 160;
      ctx.fillStyle = 'rgba(200,225,255,' + 0.035 * a + ')'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      ctx.strokeStyle = '#dfeaff'; ctx.lineWidth = 2.6; n += 6;
      for (k = 0; k < n; k++) {
        ph = (hash(k, i + 0.3) + time * sp * (0.7 + hash(k, 9) * 0.6)) % 1; len = 40 + hash(k, 4) * 60;
        sx = x + (dir > 0 ? ph : 1 - ph) * (w.w + len) - (dir > 0 ? len : 0); sy = y + hash(k, i + 2.7) * w.h + Math.sin(time * 5 + k) * 3;
        if (sy < y0 || sy > y1) continue;
        var ex0 = Math.max(x0, Math.min(sx, sx + len * dir)), ex1 = Math.min(x1, Math.max(sx, sx + len * dir)); if (ex1 <= ex0) continue;
        ctx.globalAlpha = a * 0.8 * Math.sin(ph * Math.PI); ctx.beginPath(); ctx.moveTo(ex0, sy); ctx.lineTo(ex1, sy); ctx.stroke();
      }
    } else { // 往上吹的風（上升氣流、滑翔）
      var up = w.fall ? 0.35 : 1.5;
      ctx.fillStyle = 'rgba(120,225,255,' + (w.fall ? 0.03 : 0.06) * a + ')'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      ctx.strokeStyle = '#9ff2ff'; ctx.lineWidth = w.fall ? 1.6 : 2.4;
      for (k = 0; k < n; k++) {
        ph = (hash(k, i + 0.3) + time * up * (0.7 + hash(k, 9) * 0.6)) % 1; len = w.fall ? 22 + hash(k, 4) * 20 : 50 + hash(k, 4) * 70;
        sx = x + hash(k, i + 2.7) * w.w + Math.sin(time * 3 + k) * 4; sy = y + w.h - ph * (w.h + len);
        if (sx < x0 || sx > x1) continue;
        var ey0 = Math.max(y0, sy), ey1 = Math.min(y1, sy + len); if (ey1 <= ey0) continue;
        ctx.globalAlpha = a * (w.fall ? 0.4 : 0.75) * Math.sin(ph * Math.PI); ctx.beginPath(); ctx.moveTo(sx, ey0); ctx.lineTo(sx, ey1); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---------- 打卡鐘、珍奶、終點 ----------
  function drawCheckpoint(c, i, g, cam, time) {
    var x = c.x - cam.x, y = c.y - cam.y;
    if (x > W + 60 || x < -60) return;
    var on = g.cp >= i;
    if (g.cp === i) { // 目前的存檔點：一道往上的光柱
      ctx.globalCompositeOperation = 'lighter';
      var gr = ctx.createLinearGradient(0, y - 460, 0, y - 96); gr.addColorStop(0, 'rgba(95,242,255,0)'); gr.addColorStop(1, 'rgba(95,242,255,' + (0.2 + 0.05 * Math.sin(time * 3)) + ')');
      ctx.fillStyle = gr; ctx.fillRect(x - 14, y - 460, 28, 364); ctx.fillRect(x - 4, y - 460, 8, 364);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.fillStyle = '#56607e'; ctx.fillRect(x - 3, y - 58, 6, 58);
    ctx.fillStyle = '#20253f'; rr(ctx, x - 20, y - 96, 40, 44, 6); ctx.fill();
    ctx.strokeStyle = on ? COL.node : '#69728c'; ctx.lineWidth = 1.5; rr(ctx, x - 20, y - 96, 40, 44, 6); ctx.stroke();
    ctx.fillStyle = on ? '#0c3a3f' : '#3a1418'; ctx.fillRect(x - 15, y - 91, 30, 17);
    ctx.fillStyle = on ? COL.node : '#ff6b5a'; ctx.font = '700 12px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(on ? 'OK' : '--:--', x, y - 82);
    ctx.fillStyle = on ? COL.node : '#69728c'; ctx.fillRect(x - 12, y - 68, 24, 4);
    if (on) glow(x, y - 80, 50 + Math.sin(time * 3) * 4, COL.node, 0.5);
  }
  function star4(gx, gy, r) {
    ctx.beginPath(); ctx.moveTo(gx, gy - r * 2); ctx.lineTo(gx + r * 0.5, gy - r * 0.5); ctx.lineTo(gx + r * 2, gy); ctx.lineTo(gx + r * 0.5, gy + r * 0.5);
    ctx.lineTo(gx, gy + r * 2); ctx.lineTo(gx - r * 0.5, gy + r * 0.5); ctx.lineTo(gx - r * 2, gy); ctx.lineTo(gx - r * 0.5, gy - r * 0.5); ctx.closePath(); ctx.fill();
  }
  // 以 (0,0) 為中心、邊長約 2s 的晶片：四邊各三支接腳，中間是晶粒
  function chipShape(s, body, edge, die, pin, mark) {
    var k;
    ctx.fillStyle = pin;
    for (k = -1; k <= 1; k++) { ctx.fillRect(k * s * 0.52 - 2, -s - 6, 4, 7); ctx.fillRect(k * s * 0.52 - 2, s - 1, 4, 7); ctx.fillRect(-s - 6, k * s * 0.52 - 2, 7, 4); ctx.fillRect(s - 1, k * s * 0.52 - 2, 7, 4); }
    ctx.fillStyle = body; rr(ctx, -s, -s, s * 2, s * 2, 4); ctx.fill();
    ctx.strokeStyle = edge; ctx.lineWidth = 2; rr(ctx, -s + 1, -s + 1, s * 2 - 2, s * 2 - 2, 3); ctx.stroke();
    ctx.fillStyle = die; rr(ctx, -s * 0.58, -s * 0.58, s * 1.16, s * 1.16, 2); ctx.fill();
    ctx.fillStyle = mark; ctx.font = '900 ' + Math.round(s * 0.95) + 'px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('犀', 0, 1);
    ctx.fillStyle = edge; disc(-s + 4.5, -s + 4.5, 1.6); ctx.fill();
  }
  // 晶片（銀色）與稀有晶片（金色，藏在岔路盡頭）。像硬幣一樣慢慢轉
  function drawTea(o, i, g, cam, time) {
    if (g.teaGot[i]) return;
    var x = o.x - cam.x, y = o.y - cam.y + Math.sin(time * 2.6 + i * 2) * 5, k;
    if (x > W + 130 || x < -130) return;
    var sx = 0.3 + 0.7 * Math.abs(Math.cos(time * 2 + i * 1.3));
    if (o.hidden) {
      glow(x, y, 130, '#ffb62e', 0.55); glow(x, y, 64, '#fff2b0', 0.7);
      ctx.save(); ctx.translate(x, y); ctx.rotate(time * 0.5); ctx.globalCompositeOperation = 'lighter';
      for (k = 0; k < 8; k++) { ctx.rotate(TAU / 8); ctx.fillStyle = 'rgba(255,214,110,' + (0.1 + 0.08 * Math.sin(time * 3 + k * 2)) + ')'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(78, -9); ctx.lineTo(78, 9); ctx.closePath(); ctx.fill(); }
      ctx.restore(); ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = 'rgba(255,224,138,' + (0.45 + 0.3 * Math.sin(time * 4 + i)) + ')'; ctx.lineWidth = 2; disc(x, y, 39 + Math.sin(time * 3) * 3); ctx.stroke();
      ctx.save(); ctx.translate(x, y); ctx.scale(sx, 1); chipShape(19, '#e9a81f', '#fff6c8', '#ffd45a', '#ffe9a0', '#7a4a00'); ctx.restore();
      ctx.fillStyle = '#fff6d0';
      for (k = 0; k < 5; k++) { var a = time * 1.3 + k * TAU / 5, rd = 46 + Math.sin(time * 2 + k) * 6, tw = 0.5 + 0.5 * Math.sin(time * 5 + k * 1.7); ctx.globalAlpha = 0.3 + 0.7 * tw; star4(x + Math.cos(a) * rd, y + Math.sin(a) * rd * 0.72, 1.4 + 1.8 * tw); }
      ctx.globalAlpha = 1;
    } else {
      glow(x, y, 56, '#9fc4ff', 0.6);
      ctx.save(); ctx.translate(x, y); ctx.scale(sx, 1); chipShape(14, '#cfd8ee', '#ffffff', '#141a40', '#8f9bb8', '#5ff2ff'); ctx.restore();
      var gl = (time * 0.7 + i * 0.37) % 1; // 偶爾閃一下
      if (gl < 0.18) { ctx.fillStyle = '#ffffff'; ctx.globalAlpha = Math.sin(gl / 0.18 * Math.PI); star4(x + 11 * sx, y - 11, 2.4); ctx.globalAlpha = 1; }
    }
  }
  function drawGoal(L, cam, time) {
    var x = L.goal.x - cam.x, y = L.goal.y - cam.y;
    if (x > W + 300 || x < -300) return;
    ctx.fillStyle = '#12284a'; ctx.fillRect(x - 10, y - 190, 150, 190);
    ctx.fillStyle = '#bfe4ff'; ctx.fillRect(x - 12, y - 192, 154, 8);
    ctx.fillStyle = '#fff6d8'; ctx.fillRect(x + 30, y - 110, 70, 110);
    glow(x + 65, y - 60, 170, '#ffd27a', 0.75);
    ctx.fillStyle = COL.node; ctx.font = '700 22px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText((L.goalText || ['終點', ''])[0], x + 65, y - 160); ctx.font = '700 16px ' + SANS; ctx.fillStyle = '#ffffff'; ctx.fillText((L.goalText || ['終點', ''])[1], x + 65, y - 134);
    ctx.fillStyle = '#56607e'; ctx.fillRect(x + 62, y - 290, 5, 100);
    ctx.fillStyle = '#ff5a4a'; ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * 4); ctx.beginPath(); ctx.arc(x + 64.5, y - 292, 5, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  }

  // ---------- 主角：戴著「靈犀」目鏡的上班族 ----------
  function limb(x0, y0, a1, l1, a2, l2, w, col) {
    var x1 = x0 + Math.sin(a1) * l1, y1 = y0 + Math.cos(a1) * l1, x2 = x1 + Math.sin(a2) * l2, y2 = y1 + Math.cos(a2) * l2;
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    _p.x = x2; _p.y = y2;
  }
  function drawPlayer(p, an, cam, time) {
    var x = p.x - cam.x, y = p.y - cam.y;
    ctx.save(); ctx.translate(x, y); ctx.scale(an.face * an.sx, an.sy);
    if (an.rot) { ctx.translate(0, -27); ctx.rotate(an.rot); ctx.translate(0, 27); }
    var tk = an.tuck || 0;
    var run = p.ground && Math.abs(p.vx) > 40, ph = an.phase, lean = 0, la1, la2, lb1, lb2, aa1, aa2, ab1, ab2, bobY = 0;
    var SUIT = '#22305f', PANTS = '#141b3c';
    if (run) {
      lean = 0.2; var s = Math.sin(ph), c = Math.cos(ph);
      la1 = s * 0.95; la2 = la1 - Math.max(0, c) * 1.5 - 0.15;
      lb1 = -s * 0.95; lb2 = lb1 - Math.max(0, -c) * 1.5 - 0.15;
      aa1 = -s * 1.0; aa2 = aa1 + 1.1; ab1 = s * 1.0; ab2 = ab1 + 1.1; bobY = Math.abs(c) * 2.5;
    } else if (!p.ground) {
      var up = clamp(-p.vy / 700, -1, 1); lean = 0.1 + up * 0.08;
      la1 = 0.55 + up * 0.35; la2 = la1 - 1.3 - up * 0.3; lb1 = -0.35 - up * 0.15; lb2 = lb1 - 0.5 + up * 0.3;
      aa1 = -1.9 - up * 0.7; aa2 = aa1 + 0.5; ab1 = 1.3 + up * 0.9; ab2 = ab1 + 0.7;
      if (tk > 0) { // 翻身時抱膝縮成一團
        lean = lerp(lean, 0.5, tk);
        la1 = lerp(la1, 1.45, tk); la2 = lerp(la2, -0.95, tk); lb1 = lerp(lb1, 1.15, tk); lb2 = lerp(lb2, -1.15, tk);
        aa1 = lerp(aa1, 1.0, tk); aa2 = lerp(aa2, 2.2, tk); ab1 = lerp(ab1, 0.7, tk); ab2 = lerp(ab2, 1.9, tk);
      }
    } else {
      var br = Math.sin(time * 2.4) * 0.04;
      la1 = 0.12; la2 = 0.02; lb1 = -0.12; lb2 = -0.02; aa1 = 0.18 + br; aa2 = 0.1; ab1 = -0.18 - br; ab2 = -0.05; bobY = Math.sin(time * 2.4) * 0.8;
    }
    ctx.translate(0, bobY);
    var hipY = -25, shY = -45, shX = lean * 16, hdX = lean * 24 + 1.5, hdY = -55;
    // 後手、後腳
    limb(shX - 1, shY + 2, ab1, 10, ab2, 10, 5, '#1a2550');
    limb(-1.5, hipY, lb1, 13, lb2, 12, 6.5, '#0f1532'); ctx.fillStyle = '#c9d6ee'; rr(ctx, _p.x - 4, _p.y - 3, 11, 5.5, 2.5); ctx.fill();
    // 後背包（筆電包）
    ctx.save(); ctx.translate(shX * 0.5, 0); ctx.rotate(lean * 0.7);
    ctx.fillStyle = '#141a3a'; rr(ctx, -13, shY - 1, 9, 19, 3); ctx.fill();
    ctx.fillStyle = COL.node; ctx.fillRect(-11, shY + 6, 3, 3);
    // 身體
    ctx.fillStyle = SUIT; rr(ctx, -7, shY - 3, 14, 25, 5); ctx.fill();
    ctx.fillStyle = '#f4f6fb'; ctx.beginPath(); ctx.moveTo(3, shY - 3); ctx.lineTo(7, shY - 3); ctx.lineTo(7, shY + 9); ctx.closePath(); ctx.fill();
    // 領帶（向後飄）
    var fl = run || !p.ground ? Math.sin(time * 16) * 2.5 : 0, tb = run || !p.ground ? -9 : 0;
    ctx.strokeStyle = COL.seal; ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(6, shY - 1); ctx.quadraticCurveTo(6 + tb * 0.4, shY + 6, 5 + tb, shY + 11 + fl); ctx.stroke();
    ctx.restore();
    // 前腳
    limb(1.5, hipY, la1, 13, la2, 12, 6.5, PANTS); ctx.fillStyle = '#f4f8ff'; rr(ctx, _p.x - 4, _p.y - 3, 11, 5.5, 2.5); ctx.fill(); ctx.fillStyle = COL.node; ctx.fillRect(_p.x - 3, _p.y + 1.5, 9, 1.5);
    // 頭
    ctx.fillStyle = '#f0c8a6'; ctx.beginPath(); ctx.arc(hdX, hdY, 8.6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#12142e'; ctx.beginPath(); ctx.arc(hdX - 0.6, hdY - 1.6, 9.2, Math.PI * 0.92, Math.PI * 2.02); ctx.lineTo(hdX + 4, hdY - 5.5); ctx.lineTo(hdX - 7, hdY - 2); ctx.closePath(); ctx.fill();
    ctx.fillRect(hdX - 9.6, hdY - 3, 4, 7);
    // 靈犀目鏡 + 耳機
    glow(hdX + 5, hdY - 0.5, 20, COL.node, 0.75);
    ctx.fillStyle = COL.node; rr(ctx, hdX - 0.5, hdY - 3, 10.5, 4.6, 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(hdX + 5, hdY - 2, 4, 1.6);
    ctx.fillStyle = '#20253f'; ctx.beginPath(); ctx.arc(hdX - 3.6, hdY, 4.2, 0, TAU); ctx.fill();
    ctx.strokeStyle = COL.node; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(hdX - 3.6, hdY, 2.4, 0, TAU); ctx.stroke();
    // 前手
    limb(shX + 1, shY + 2, aa1, 10, aa2, 10, 5, SUIT); ctx.fillStyle = '#f0c8a6'; ctx.beginPath(); ctx.arc(_p.x, _p.y, 3, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // 員工證掛繩（跟在身後飄的光帶）
  function drawLanyard(pts, cam) {
    if (!pts || pts.length < 2) return;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (var pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass ? '#eaffff' : 'rgba(95,242,255,0.45)'; ctx.lineWidth = pass ? 1.8 : 5;
      ctx.beginPath(); ctx.moveTo(pts[0].x - cam.x, pts[0].y - cam.y);
      for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x - cam.x, pts[i].y - cam.y);
      ctx.stroke();
    }
    var e = pts[pts.length - 1], d = pts[pts.length - 2], a = Math.atan2(e.y - d.y, e.x - d.x);
    ctx.save(); ctx.translate(e.x - cam.x, e.y - cam.y); ctx.rotate(a);
    ctx.fillStyle = '#f4f8ff'; rr(ctx, 0, -5, 12, 10, 2); ctx.fill(); ctx.fillStyle = COL.node; ctx.fillRect(2, -3, 4, 4);
    ctx.restore();
  }

  function drawGhosts(gs, cam) {
    if (!gs) return;
    for (var i = 0; i < gs.length; i++) {
      var q = gs[i]; ctx.fillStyle = q.col || COL.node;
      ctx.save(); ctx.translate(q.x - cam.x, q.y - cam.y); ctx.scale(q.face, 1); ctx.translate(0, -27); ctx.rotate(q.rot);
      ctx.globalAlpha = clamp(q.life / q.max, 0, 1) * 0.34;
      rr(ctx, -8, -17, 16, 30, 7); ctx.fill(); ctx.beginPath(); ctx.arc(3, -25, 8.5, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawParticles(ps, cam) {
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i], a = clamp(p.life / p.max, 0, 1), x = p.x - cam.x, y = p.y - cam.y;
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.col; ctx.globalAlpha = a; ctx.lineWidth = 3 * a + 0.5;
        ctx.beginPath(); ctx.arc(x, y, p.r + (1 - a) * p.grow, 0, TAU); ctx.stroke();
      } else if (p.kind === 'spark') { // 光絲：沿著飛行方向拉長
        ctx.strokeStyle = p.col; ctx.globalAlpha = a; ctx.lineWidth = p.r * (0.4 + a * 0.6); ctx.lineCap = 'round'; ctx.globalCompositeOperation = 'lighter';
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - p.vx * 0.045, y - p.vy * 0.045); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
      } else if (p.kind === 'text') {
        ctx.globalAlpha = Math.min(1, a * 2); ctx.fillStyle = p.col; ctx.font = '700 ' + p.r + 'px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(p.text, x, y);
      } else {
        ctx.globalAlpha = a; ctx.fillStyle = p.col;
        if (p.add) { ctx.globalCompositeOperation = 'lighter'; }
        var s = p.r * (p.shrink ? a : 1); ctx.fillRect(x - s / 2, y - s / 2, s, s);
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---------- 一整張遊戲畫面 ----------
  // 樓板上真的開著的洞口：正上方畫一組比較亮、往下流動的箭頭，直接告訴你從哪裡下去（只有路線往下的格子才畫）
  function drawHoleArrows(L, cam, time) {
    if ((!L.holes || !L.holes.length) && (!L.marks || !L.marks.length)) return;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 7;
    for (var k = 0; k < L.holes.length; k++) {
      var hl = L.holes[k], dr = L.dirs[hl.c + ',' + hl.r], q;
      if (!dr || dr.out !== 'B') continue;
      if (hl.y - cam.y < -80 || hl.y - cam.y > H + 260 || hl.x - cam.x < -400 || hl.x - cam.x > W + 400) continue;
      if (!hl.open) { hl.open = []; for (q = -1; q <= 1; q += 2) { var gx = hl.x + q * (hl.land + hl.half) / 2, blocked = false; for (var si = 0; si < L.solids.length; si++) { var so = L.solids[si]; if (!so.thin && so.x <= gx && so.x + so.w >= gx && so.y <= hl.y + 40 && so.y + so.h >= hl.y + 20) { blocked = true; break; } } hl.open.push(!blocked); } }
      for (q = 0; q < 2; q++) if (hl.open[q]) {
        var px = hl.x + (q ? 1 : -1) * (hl.land + hl.half) / 2 - cam.x;
        for (var hk = 0; hk < 3; hk++) {
          var hf = (time * 1.1 + hk / 3) % 1, hy = hl.y - 190 + hf * 150 - cam.y;
          ctx.strokeStyle = 'rgba(200,255,90,' + (0.8 * Math.sin(hf * Math.PI)).toFixed(3) + ')';
          ctx.beginPath(); ctx.moveTo(px - 34, hy); ctx.lineTo(px, hy + 30); ctx.lineTo(px + 34, hy); ctx.stroke();
        }
      }
    }
    for (k = 0; L.marks && k < L.marks.length; k++) {
      var mk = L.marks[k];
      if (mk.y - cam.y < -80 || mk.y - cam.y > H + 260 || mk.x - cam.x < -100 || mk.x - cam.x > W + 100) continue;
      for (var mh = 0; mh < 3; mh++) {
        var mf = (time * 1.1 + mh / 3) % 1, my = mk.y - 190 + mf * 150 - cam.y;
        ctx.strokeStyle = 'rgba(200,255,90,' + (0.8 * Math.sin(mf * Math.PI)).toFixed(3) + ')';
        ctx.beginPath(); ctx.moveTo(mk.x - cam.x - 34, my); ctx.lineTo(mk.x - cam.x, my + 30); ctx.lineTo(mk.x - cam.x + 34, my); ctx.stroke();
      }
    }
    ctx.restore();
  }
  function world(g, cam, fx, time) {
    var L = g.level, prog = L.maze ? clamp(g.cp / Math.max(1, L.cps.length - 1), 0, 1) : clamp(g.p.x / L.width, 0, 1), i;
    if (fx.progShown != null) prog = fx.progShown;
    curL = L; curG = g; curT = time; curFx = fx;
    drawSky(cam, prog, time, fx.baseY, L.rain);
    if (L.maze) { drawMazeBack(L, cam, time); drawHoleArrows(L, cam, time); } else drawSlabs(L, cam);
    var c0 = Math.floor((cam.x - 700) / Sim.COL), c1 = Math.floor((cam.x + W + 700) / Sim.COL);
    var seen = fx._seen || (fx._seen = {}), stamp = 0;
    // 同一個物件可能登記在好幾個分格裡，每一輪只畫一次
    function each(kind, fn) {
      stamp = (fx._stamp = (fx._stamp || 0) + 1);
      for (var c = c0; c <= c1; c++) {
        var cell = L.grid[c]; if (!cell || !cell[kind]) continue;
        var list = cell[kind];
        for (var k = 0; k < list.length; k++) {
          var id = kind + list[k]; if (seen[id] === stamp) continue; seen[id] = stamp;
          var o = L[kind][list[k]];
          if (L.maze && (o.y - cam.y > H + 1000 || o.y + (o.h || 0) - cam.y < -1000)) continue; // 別的樓層不用畫
          fn(o, list[k]);
        }
      }
    }
    each('solids', function (s) { if (s.roof) drawRoof(s, cam, time); });
    each('oneways', function (o, k) { drawOneway(o, cam, k); });
    each('movers', function (m) { drawMover(m, cam, g.t); });
    each('solids', function (s) { if (!s.roof) drawBlock(s, cam); });
    each('crumbles', function (o, k) { drawCrumble(o, cam, g, k, time); });
    each('springs', function (o, k) { drawSpring(o, cam, fx.springSq[k] || 0); });
    each('cps', function (c, k) { drawCheckpoint(c, k, g, cam, time); });
    if (L.goal) drawGoal(L, cam, time);
    each('winds', function (w, k) { drawWind(w, k, g, cam, time); });
    each('ports', function (o, k) { drawPort(o, k, cam, time); });
    each('gates', function (o, k) { drawGate(o, k, cam, time); });
    each('hazards', function (h, k) { drawHazard(h, k, g, cam, time); });
    each('cams', function (c, k) { drawCam(c, k, g, cam, time); });
    if (g.shots && g.shots.length) drawShots(g, cam);
    each('teas', function (o, k) { drawTea(o, k, g, cam, time); });
    if (!L._links) prepLinks(L);
    each('decos', function (d) { drawDeco(d, cam, time); });
    each('nodes', function (n) { drawCable(n, cam); });
    each('nodes', function (n, k) { drawNode(n, k, g, cam, time); });
    drawGhosts(fx.ghosts, cam);
    drawParticles(fx.back, cam);
    if (!g.p.dead) { drawLanyard(fx.lanyard, cam); drawPlayer(g.p, fx.anim, cam, time); }
    drawParticles(fx.parts, cam);
    if (L.rain) drawRain(cam, time); else if (!L.maze && prog < 0.7) drawRain(cam, time, true); // 第一章飄著毛毛雨，天亮前停
    // 巷弄霧氣與暗角
    var mist = ctx.createLinearGradient(0, H - 230, 0, H);
    mist.addColorStop(0, 'rgba(30,12,64,0)'); mist.addColorStop(1, L.maze ? 'rgba(20,12,50,0.2)' : 'rgba(34,12,66,0.82)');
    ctx.fillStyle = mist; ctx.fillRect(0, H - 230, W, 230);
    var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(3,4,18,0.55)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    if (fx.flash > 0) { ctx.fillStyle = 'rgba(' + (fx.flashCol || '255,255,255') + ',' + fx.flash * 0.35 + ')'; ctx.fillRect(0, 0, W, H); }
  }

  function wrapText(text, maxW) {
    var lines = [], cur = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (ch === '\n') { lines.push(cur); cur = ''; continue; }
      if (ctx.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch; } else cur += ch;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  return {
    init: function (c) { ctx = c; buildLayers(); },
    size: function (w, h) { W = w; H = h; },
    get W() { return W; }, get H() { return H; },
    world: world, rr: rr, glow: glow, wrapText: wrapText, hash: hash, clamp: clamp, lerp: lerp,
    COL: COL, TOGC: TOGC, SERIF: SERIF, SANS: SANS, MONO: MONO, TAU: TAU,
    ctx: function () { return ctx; }
  };
})();
