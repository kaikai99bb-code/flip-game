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
  function buildLayers() {
    var TW = 2048;
    function mk(h) { var c = document.createElement('canvas'); c.width = TW; c.height = h; return c; }
    // 遠山
    var m = mk(360), g = m.getContext('2d');
    for (var k = 0; k < 2; k++) {
      g.fillStyle = k ? '#151c45' : '#1c2556';
      g.beginPath(); g.moveTo(0, 360);
      for (var x = 0; x <= TW; x += 16) {
        var a = x / TW * TAU;
        var y = 150 + k * 70 - (Math.sin(a * 2 + k * 2) * 46 + Math.sin(a * 5 + k) * 22 + Math.sin(a * 11 + k * 3) * 9);
        g.lineTo(x, y);
      }
      g.lineTo(TW, 360); g.closePath(); g.fill();
    }
    // 遠方天際線
    var s = mk(460); g = s.getContext('2d');
    var x0 = 0, i = 0;
    while (x0 < TW - 40) {
      var w = 36 + Math.floor(hash(i, 1) * 70), h = 70 + Math.floor(hash(i, 2) * 200);
      if (x0 + w > TW) w = TW - x0;
      g.fillStyle = '#121a40'; g.fillRect(x0, 460 - h, w, h);
      for (var wy = 460 - h + 8; wy < 452; wy += 12) for (var wx = x0 + 5; wx < x0 + w - 5; wx += 9) {
        var hv = hash(wx * 0.37 + i, wy * 0.91);
        if (hv > 0.82) { g.fillStyle = hv > 0.95 ? 'rgba(150,230,255,0.75)' : 'rgba(255,214,140,0.7)'; g.fillRect(wx, wy, 4, 5); }
      }
      x0 += w + Math.floor(hash(i, 3) * 14); i++;
    }
    // 節節高升的高塔剪影
    var tx = 1180; g.fillStyle = '#18224f';
    for (var seg = 0; seg < 8; seg++) { var sw = 54 - seg * 2; g.beginPath(); g.moveTo(tx - sw / 2 + 5, 420 - seg * 40); g.lineTo(tx + sw / 2 - 5, 420 - seg * 40); g.lineTo(tx + sw / 2, 380 - seg * 40); g.lineTo(tx - sw / 2, 380 - seg * 40); g.closePath(); g.fill(); }
    g.fillRect(tx - 30, 420, 60, 40); g.fillRect(tx - 3, 30, 6, 80); g.fillRect(tx - 9, 80, 18, 30);
    g.fillStyle = 'rgba(120,240,255,0.8)'; for (seg = 0; seg < 8; seg++) g.fillRect(tx - 14, 396 - seg * 40, 28, 2);
    g.fillStyle = 'rgba(255,90,70,0.9)'; g.fillRect(tx - 2, 26, 4, 4);
    // 中景老公寓
    var mid = mk(620); g = mid.getContext('2d'); x0 = 0; i = 0;
    while (x0 < TW - 80) {
      w = 110 + Math.floor(hash(i, 7) * 150); h = 190 + Math.floor(hash(i, 8) * 300);
      if (x0 + w > TW) w = TW - x0;
      var top = 620 - h;
      g.fillStyle = hash(i, 9) > 0.5 ? '#0f1535' : '#111838'; g.fillRect(x0, top, w, h);
      g.fillStyle = '#19224c'; g.fillRect(x0, top, w, 5);
      for (wy = top + 22; wy < 610; wy += 34) for (wx = x0 + 12; wx < x0 + w - 22; wx += 28) {
        hv = hash(wx * 0.13 + i * 3, wy * 0.71);
        g.fillStyle = hv > 0.9 ? 'rgba(130,225,255,0.55)' : hv > 0.68 ? 'rgba(255,205,125,0.5)' : 'rgba(255,255,255,0.03)';
        g.fillRect(wx, wy, 14, 18);
        if (hv > 0.4 && hv < 0.5) { g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(wx - 2, wy + 18, 18, 3); }
      }
      // 屋頂水塔與天線
      if (hash(i, 10) > 0.35) { var tx2 = x0 + 20 + hash(i, 11) * (w - 60); g.fillStyle = '#0f1535'; g.fillRect(tx2, top - 30, 26, 24); g.fillRect(tx2 + 2, top - 6, 3, 6); g.fillRect(tx2 + 21, top - 6, 3, 6); g.fillStyle = '#1b2550'; g.fillRect(tx2, top - 32, 26, 3); }
      if (hash(i, 12) > 0.5) { var ax = x0 + w * hash(i, 13); g.fillStyle = '#0f1535'; g.fillRect(ax, top - 60, 2, 60); g.fillRect(ax - 8, top - 52, 18, 2); g.fillRect(ax - 5, top - 44, 12, 2); }
      // 霓虹招牌光暈
      if (hash(i, 14) > 0.45) {
        var sc = ['rgba(255,95,162,', 'rgba(255,210,74,', 'rgba(255,138,60,', 'rgba(125,255,154,'][Math.floor(hash(i, 15) * 4)];
        var sx = x0 + w - 16, sy = top + 50 + hash(i, 16) * 80, sh = 70 + hash(i, 17) * 60;
        g.fillStyle = sc + '0.16)'; g.fillRect(sx - 10, sy - 10, 34, sh + 20);
        g.fillStyle = sc + '0.55)'; g.fillRect(sx, sy, 14, sh);
        g.fillStyle = 'rgba(10,12,34,0.75)'; for (var q = 0; q < sh - 12; q += 18) g.fillRect(sx + 3, sy + 5 + q, 8, 10);
      }
      x0 += w + 6 + Math.floor(hash(i, 18) * 40); i++;
    }
    layers = { m: m, s: s, mid: mid, TW: TW };
  }

  function tile(img, offX, y, alpha) {
    var TW = img.width, x = -((offX % TW) + TW) % TW;
    ctx.globalAlpha = alpha;
    for (; x < W; x += TW) ctx.drawImage(img, x, y);
    ctx.globalAlpha = 1;
  }

  var SKY = [
    ['#070a24', '#141d52', '#2e3a7c', '#4a4a8c'],
    ['#0a0a2c', '#22205e', '#4a3580', '#7a4a86'],
    ['#191a4e', '#4a3a86', '#b05f86', '#ffb37a']
  ];
  // 第二章：颱風夜，從悶黃的傍晚一路黑到深夜
  var SKY2 = [
    ['#23273a', '#3a3f58', '#5d5868', '#8a6a5c'],
    ['#12162c', '#1f2742', '#303a5a', '#444c6c'],
    ['#070a1a', '#0f172e', '#182442', '#223456']
  ];
  function drawRain(cam, time) {
    ctx.strokeStyle = 'rgba(190,212,255,0.3)'; ctx.lineWidth = 1.5; ctx.beginPath();
    var RW = W + 300, RH = H + 100;
    for (var i = 0; i < 110; i++) {
      var sp = 900 + hash(i, 7) * 500;
      var x = ((hash(i, 5) * RW - cam.x * 0.6 - time * 260) % RW + RW) % RW - 150;
      var y = ((hash(i, 6) * RH + time * sp - cam.y * 0.6) % RH + RH) % RH - 50;
      ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 30);
    }
    ctx.stroke();
    var lt = time % 13; // 偶爾打雷
    if (lt < 0.09 || (lt > 0.2 && lt < 0.26)) { ctx.fillStyle = 'rgba(200,220,255,0.09)'; ctx.fillRect(0, 0, W, H); }
  }
  function drawSky(cam, prog, time, baseY, rain) {
    var ry = clamp(cam.y - (baseY || 0), -1500, 420);
    var a = prog < 0.6 ? 0 : 1, t = prog < 0.6 ? prog / 0.6 : (prog - 0.6) / 0.4;
    var A = (rain ? SKY2 : SKY)[a], B = (rain ? SKY2 : SKY)[a + 1];
    var gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, mixHex(A[0], B[0], t)); gr.addColorStop(0.45, mixHex(A[1], B[1], t));
    gr.addColorStop(0.78, mixHex(A[2], B[2], t)); gr.addColorStop(1, mixHex(A[3], B[3], t));
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    // 星星
    var sa = rain ? 0 : clamp(1 - prog * 1.25, 0, 1);
    if (sa > 0.02) {
      ctx.fillStyle = '#dfe9ff';
      for (var i = 0; i < 70; i++) {
        var x = ((hash(i, 1) * 2400 - cam.x * 0.012) % (W + 40) + W + 40) % (W + 40) - 20, y = hash(i, 2) * H * 0.62;
        var tw = 0.5 + 0.5 * Math.sin(time * (1 + hash(i, 3) * 2) + i);
        ctx.globalAlpha = sa * (0.25 + 0.6 * tw) * (1 - y / (H * 0.7));
        var sz = hash(i, 4) > 0.85 ? 2.4 : 1.5; ctx.fillRect(x, y, sz, sz);
      }
      ctx.globalAlpha = 1;
    }
    // 月亮（越接近黎明越低）
    var mx = W * 0.74 - cam.x * 0.004, my = lerp(120, 330, prog) - ry * 0.03;
    glow(mx, my, 190, '#bcd0ff', (rain ? 0.14 : 0.28) * (1 - prog * 0.5));
    if (rain) ctx.globalAlpha = 0.35;
    ctx.fillStyle = mixHex('#f4f1e2', '#ffd9c0', prog); ctx.beginPath(); ctx.arc(mx, my, 46, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(160,170,200,0.22)'; ctx.beginPath(); ctx.arc(mx - 14, my - 8, 9, 0, TAU); ctx.arc(mx + 12, my + 14, 6, 0, TAU); ctx.arc(mx + 16, my - 16, 4, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    // 黎明地平線
    if (!rain && prog > 0.62) { var d = (prog - 0.62) / 0.38; glow(W * 0.62, H + 40, 620, '#ffb06a', 0.55 * d); }
    var by = -ry * 0.05;
    tile(layers.m, cam.x * 0.03, H - 400 + by, 0.9);
    ctx.fillStyle = 'rgba(40,52,120,' + (0.16 + prog * 0.05) + ')'; ctx.fillRect(0, H - 320, W, 320);
    tile(layers.s, cam.x * 0.1, H - 470 + by * 2, 1);
    ctx.fillStyle = 'rgba(30,40,105,0.25)'; ctx.fillRect(0, H - 260, W, 260);
    tile(layers.mid, cam.x * 0.28, H - 540 - ry * 0.2, 1);
    var hz = ctx.createLinearGradient(0, H * 0.35, 0, H);
    hz.addColorStop(0, 'rgba(20,28,80,0)'); hz.addColorStop(1, 'rgba(22,30,86,0.55)');
    ctx.fillStyle = hz; ctx.fillRect(0, H * 0.35, W, H * 0.65);
  }

  // ---------- 建築與平台 ----------
  var SK = {
    office: { top: '#aeb9d6', lip: '#e6ecfa', body: '#1a2146', body2: '#161c3c', win: 1 },
    tin: { top: '#3f9482', lip: '#8fe0c9', body: '#241f38', body2: '#1e1a30', win: 2 },
    old: { top: '#8d96b4', lip: '#cfd6ec', body: '#23284a', body2: '#1c2040', win: 2 },
    market: { top: '#c4473d', lip: '#ffd9c8', body: '#2a2036', body2: '#231a2e', win: 3 },
    temple: { top: '#d86a2c', lip: '#ffc56a', body: '#5e1c24', body2: '#4c161d', win: 4 },
    site: { top: '#9c9c96', lip: '#deded6', body: '#1c3a3a', body2: '#173131', win: 5 },
    pylon: { top: '#7f8ca8', lip: '#c9d6ef', body: '#151a36', body2: '#151a36', win: 6 },
    tower: { top: '#bfe4ff', lip: '#ffffff', body: '#12284a', body2: '#0f2240', win: 7 },
    // 第二章
    hill: { top: '#b5523a', lip: '#ffd9a8', body: '#3a2233', body2: '#2f1b2a', win: 2 },
    rail: { top: '#6f7a8c', lip: '#ffd24a', body: '#1b2130', body2: '#1b2130', win: 6 },
    port: { top: '#3f7fa8', lip: '#bfe9ff', body: '#1a2a3c', body2: '#162434', win: 3 },
    cargo: { top: '#c8702c', lip: '#ffd0a0', body: '#1d2538', body2: '#1d2538', win: 8 }
  };
  var SIGNS = ['牛肉麵', '珍珠奶茶', '機車行', '當舖', '卡拉OK', '便當', '藥局', '彩券行', '豆漿', '熱炒', '檳榔', '手機維修', '網咖', '理髮', '鹹酥雞', '滷味', '電器行', '旅社', '麻將', '修改衣服', '排骨飯', '冰果室'];
  var NEON = ['#ff5fa2', '#ffd24a', '#ff8a3c', '#7dff9a', '#ff6b6b', '#ffb3e6'];

  function vSign(x, y, w, text, color, alpha) {
    var h = text.length * 30 + 16;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#120f24'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
    ctx.fillStyle = color; ctx.font = '700 24px ' + SANS; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (var i = 0; i < text.length; i++) ctx.fillText(text[i], x + w / 2, y + 24 + i * 30);
    ctx.globalAlpha = 1;
    glow(x + w / 2, y + h / 2, h * 0.8, color, 0.13 * alpha);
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
        ctx.fillStyle = k.win === 7 ? (hv > 0.7 ? 'rgba(120,235,255,0.5)' : 'rgba(120,200,255,0.1)') : (hv > 0.78 ? 'rgba(255,214,140,0.85)' : hv > 0.7 ? 'rgba(150,232,255,0.7)' : 'rgba(255,255,255,0.045)');
        ctx.fillRect(wx, wy, 26, 30);
      }
      if (k.win === 7) { ctx.fillStyle = 'rgba(120,240,255,0.35)'; for (wx = x + 8; wx < x + w; wx += 76) ctx.fillRect(wx, y + 14, 2, bot - y); }
    } else if (k.win === 2 || k.win === 3) { // 老公寓：鐵窗、冷氣、招牌
      for (wy = y + 40; wy < bot; wy += 78) for (wx = x + 18; wx < x + w - 44; wx += 64) {
        if (wx + 40 < 0 || wx > W) continue;
        hv = hash(Math.floor(wx + cam.x) * 0.13, Math.floor(wy + cam.y) * 0.05 + seed);
        ctx.fillStyle = hv > 0.72 ? 'rgba(255,206,130,0.8)' : hv > 0.62 ? 'rgba(140,225,255,0.55)' : 'rgba(255,255,255,0.04)';
        ctx.fillRect(wx, wy, 36, 40);
        ctx.fillStyle = 'rgba(8,10,28,0.55)'; for (var b = 0; b < 36; b += 7) ctx.fillRect(wx + b, wy, 2, 40);
        ctx.fillRect(wx - 3, wy + 40, 42, 4);
        if (hv < 0.2) { ctx.fillStyle = '#39406a'; ctx.fillRect(wx + 4, wy + 46, 28, 16); ctx.fillStyle = '#1a1f40'; ctx.fillRect(wx + 7, wy + 50, 22, 2); ctx.fillRect(wx + 7, wy + 55, 22, 2); }
      }
      if (w > 200) { r0 = Math.floor(hash(seed, 5) * SIGNS.length); vSign(x + w - 52, y + 50, 40, SIGNS[r0], NEON[r0 % NEON.length], 0.5); }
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
    // 屋頂面（可以站的地方一律是亮邊）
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

  var curG = null, curT = 0;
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
  function drawMazeBlock(s, x, y, w, h) {
    var x0 = Math.max(x, -4), y0 = Math.max(y, -4), x1 = Math.min(x + w, W + 4), y1 = Math.min(y + h, H + 4);
    var tint = (curL && curL.zones[s.z] && curL.zones[s.z].tint) || '#5a6a9a';
    if (s.lip) { // 平台
      ctx.fillStyle = '#232a4e'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x, y + h - 8, w, 8);
      ctx.fillStyle = mixHex(tint, '#ffffff', 0.35); ctx.fillRect(x - 2, y, w + 4, 9);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 2, y, w + 4, 2.5);
      ctx.fillStyle = 'rgba(255,255,255,0.06)'; for (var bx = x + 14; bx < x + w - 6; bx += 26) ctx.fillRect(bx, y + 14, 12, h - 26);
      return;
    }
    if (w >= 600 && h >= 600) { // 整格填滿：一棟大樓的立面
      ctx.fillStyle = '#10152e'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      var c0 = Math.max(0, Math.floor((x0 - x - 40) / 94)), c1 = Math.min(Math.floor((w - 60) / 94), Math.floor((x1 - x) / 94));
      var r0 = Math.max(0, Math.floor((y0 - y - 50) / 104)), r1 = Math.min(Math.floor((h - 70) / 104), Math.floor((y1 - y) / 104));
      for (var c = c0; c <= c1; c++) for (var r = r0; r <= r1; r++) {
        var hv = hash(s.x * 0.01 + c * 3.1, s.y * 0.01 + r * 1.7), wx = x + 34 + c * 94, wy = y + 40 + r * 104;
        ctx.fillStyle = hv > 0.86 ? 'rgba(255,214,140,0.42)' : hv > 0.8 ? 'rgba(150,220,255,0.25)' : 'rgba(110,130,185,0.09)';
        ctx.fillRect(wx, wy, 40, 52);
        ctx.fillStyle = 'rgba(8,10,26,0.5)'; ctx.fillRect(wx + 19, wy, 2, 52);
      }
      ctx.fillStyle = mixHex(tint, '#10152e', 0.72); ctx.fillRect(x0, y0, x1 - x0, Math.max(0, Math.min(6, y + 6 - y0)));
      return;
    }
    // 隔牆
    ctx.fillStyle = '#171d3a'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.fillStyle = mixHex(tint, '#171d3a', 0.8);
    if (w > h) { ctx.fillRect(x0, y + 4, x1 - x0, 3); ctx.fillRect(x0, y + h - 7, x1 - x0, 3); }
    else { ctx.fillRect(x + 4, y0, 3, y1 - y0); ctx.fillRect(x + w - 7, y0, 3, y1 - y0); }
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    if (w > h) for (var sx = Math.floor((x0 - x) / 120) * 120 + x + 20; sx < x1; sx += 120) ctx.fillRect(sx, y + 12, 60, h - 24);
    else for (var sy = Math.floor((y0 - y) / 120) * 120 + y + 20; sy < y1; sy += 120) ctx.fillRect(x + 12, sy, w - 24, 60);
  }
  // 第二章每一格後面的牆：顏色壓得很暗，只是讓掛在上面的借力點有個依靠
  function drawMazeBack(L, cam, time) {
    var CWd = 1500, CHt = 900, b = L.bounds;
    var c0 = Math.max(0, Math.floor(cam.x / CWd)), c1 = Math.min(Math.round(b.x1 / CWd) - 1, Math.floor((cam.x + W) / CWd));
    var r0 = Math.max(0, Math.floor(-(cam.y + H) / CHt)), r1 = Math.min(Math.round(-b.y0 / CHt) - 1, Math.floor(-cam.y / CHt));
    for (var c = c0; c <= c1; c++) for (var r = r0; r <= r1; r++) {
      var z = L.cells[c + ',' + r]; if (!z) continue;
      var bk = (L.zones[z] && L.zones[z].back) || z;
      var x = c * CWd - cam.x, y = -(r + 1) * CHt - cam.y, k, q, hv;
      var x0 = Math.max(x, 0), y0 = Math.max(y, 0), x1 = Math.min(x + CWd, W), y1 = Math.min(y + CHt, H);
      if (x1 <= x0 || y1 <= y0) continue;
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
      ctx.fillStyle = bk === 'E' || bk === 'sky' ? 'rgba(9,13,32,0.38)' : 'rgba(9,13,32,0.66)'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      ctx.lineWidth = 2;
      if (bk === 'lobby') { // 大廳：整面落地窗與大理石柱
        ctx.strokeStyle = 'rgba(130,190,220,0.12)'; ctx.beginPath();
        for (k = 0; k <= 10; k++) { ctx.moveTo(x + k * 150, y); ctx.lineTo(x + k * 150, y + CHt); }
        ctx.moveTo(x, y + 300); ctx.lineTo(x + CWd, y + 300); ctx.moveTo(x, y + 600); ctx.lineTo(x + CWd, y + 600); ctx.stroke();
        ctx.fillStyle = 'rgba(150,200,230,0.045)'; for (k = 0; k < 10; k += 2) ctx.fillRect(x + k * 150 + 6, y + 6, 138, CHt - 12);
        ctx.fillStyle = 'rgba(20,26,56,0.5)'; for (k = 0; k < 3; k++) ctx.fillRect(x + 190 + k * 520, y, 70, CHt);
        ctx.strokeStyle = 'rgba(255,214,140,0.1)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x + 750, y + 420, 150, 0, TAU); ctx.stroke(); ctx.lineWidth = 2;
      } else if (bk === 'office') { // 辦公樓層：一排一排的隔板和螢幕，幾台還亮著
        ctx.strokeStyle = 'rgba(150,160,210,0.1)'; ctx.beginPath();
        for (k = 0; k < 3; k++) { ctx.moveTo(x, y + 90 + k * 300); ctx.lineTo(x + CWd, y + 90 + k * 300); } ctx.stroke();
        for (q = 0; q < 3; q++) for (k = 0; k < 9; k++) {
          hv = hash(c * 6.1 + k, r * 4.7 + q); var dx2 = x + 50 + k * 165, dy2 = y + 250 + q * 300;
          ctx.fillStyle = 'rgba(120,130,190,0.07)'; ctx.fillRect(dx2, dy2, 120, 44); ctx.fillRect(dx2 + 4, dy2 - 70, 6, 70);
          ctx.fillStyle = hv > 0.7 ? 'rgba(120,220,255,0.13)' : 'rgba(120,130,190,0.06)'; ctx.fillRect(dx2 + 30, dy2 - 52, 60, 40);
          ctx.fillStyle = 'rgba(255,255,255,0.03)'; ctx.fillRect(dx2 - 10, y + 96 + q * 300, 140, 8);
        }
      } else if (bk === 'shaft') { // 電梯井：軌道、鋼纜、斜撐
        ctx.strokeStyle = 'rgba(200,180,120,0.13)'; ctx.beginPath();
        for (k = 0; k < 4; k++) { q = x + 180 + k * 380; ctx.moveTo(q, y); ctx.lineTo(q, y + CHt); ctx.moveTo(q + 26, y); ctx.lineTo(q + 26, y + CHt); }
        for (k = 0; k < 6; k++) { ctx.moveTo(x, y + k * 180 + 40); ctx.lineTo(x + CWd, y + k * 180 + 40); }
        for (k = 0; k < 4; k++) for (q = 0; q < 5; q++) if (hash(c * 3.1 + k, r * 5.3 + q) > 0.5) { ctx.moveTo(x + 206 + k * 380, y + q * 180 + 40); ctx.lineTo(x + 560 + k * 380, y + q * 180 + 220); }
        ctx.stroke();
        ctx.strokeStyle = 'rgba(220,225,240,0.08)'; ctx.lineWidth = 1.2; ctx.beginPath();
        for (k = 0; k < 6; k++) { q = x + 90 + k * 250; ctx.moveTo(q, y); ctx.lineTo(q, y + CHt); ctx.moveTo(q + 7, y); ctx.lineTo(q + 7, y + CHt); } ctx.stroke(); ctx.lineWidth = 2;
      } else if (bk === 'server') { // 機房：一櫃一櫃的伺服器，小燈一閃一閃
        for (k = 0; k < 9; k++) {
          q = x + 40 + k * 162;
          ctx.fillStyle = 'rgba(40,90,90,0.1)'; ctx.fillRect(q, y + 60, 120, CHt - 120);
          ctx.strokeStyle = 'rgba(90,200,180,0.12)'; ctx.strokeRect(q, y + 60, 120, CHt - 120);
          for (hv = 0; hv < 18; hv++) {
            var ly2 = y + 80 + hv * 42;
            ctx.fillStyle = 'rgba(90,200,180,0.05)'; ctx.fillRect(q + 8, ly2, 104, 3);
            var lh = hash(c * 9.3 + k * 1.7, r * 2.1 + hv);
            if (lh > 0.45) { ctx.fillStyle = Math.sin(time * (1.5 + lh * 4) + lh * 40) > 0 ? 'rgba(110,255,200,0.3)' : 'rgba(110,255,200,0.08)'; ctx.fillRect(q + 12 + lh * 70, ly2 + 10, 5, 4); ctx.fillRect(q + 24 + lh * 70, ly2 + 10, 5, 4); }
          }
        }
      } else if (bk === 'sky') { // 帷幕外牆：一格一格的玻璃，映著城市的光
        ctx.strokeStyle = 'rgba(170,190,230,0.14)'; ctx.beginPath();
        for (k = 0; k <= 12; k++) { ctx.moveTo(x + k * 125, y); ctx.lineTo(x + k * 125, y + CHt); }
        for (k = 0; k <= 6; k++) { ctx.moveTo(x, y + k * 150); ctx.lineTo(x + CWd, y + k * 150); }
        ctx.stroke();
        for (k = 0; k < 12; k++) for (q = 0; q < 6; q++) {
          hv = hash(c * 4.9 + k, r * 7.7 + q);
          if (hv > 0.78) { ctx.fillStyle = 'rgba(255,214,140,0.07)'; ctx.fillRect(x + k * 125 + 4, y + q * 150 + 4, 117, 142); }
          else if (hv < 0.25) { ctx.fillStyle = 'rgba(170,200,255,0.05)'; ctx.beginPath(); ctx.moveTo(x + k * 125 + 10, y + q * 150 + 140); ctx.lineTo(x + k * 125 + 70, y + q * 150 + 10); ctx.lineTo(x + k * 125 + 100, y + q * 150 + 10); ctx.lineTo(x + k * 125 + 40, y + q * 150 + 140); ctx.fill(); }
        }
      } else if (z === 'A') { // 巷子：鐵捲門與水管
        ctx.strokeStyle = 'rgba(120,170,200,0.13)'; ctx.fillStyle = 'rgba(120,170,200,0.05)';
        for (k = 0; k < 5; k++) { q = x + 60 + k * 300; ctx.fillRect(q, y + 520, 190, 380); ctx.strokeRect(q, y + 520, 190, 380); for (hv = 0; hv < 8; hv++) ctx.fillRect(q + 6, y + 540 + hv * 44, 178, 3); }
        ctx.beginPath(); ctx.moveTo(x, y + 150); ctx.lineTo(x + CWd, y + 150); ctx.moveTo(x, y + 172); ctx.lineTo(x + CWd, y + 172);
        for (k = 0; k < 4; k++) { ctx.moveTo(x + 220 + k * 370, y + 172); ctx.lineTo(x + 220 + k * 370, y + 520); }
        ctx.stroke();
      } else if (z === 'B') { // 天井：一格一格的鐵窗
        for (k = 0; k < 7; k++) for (q = 0; q < 4; q++) {
          hv = hash(c * 7.1 + k, r * 3.3 + q); var wx = x + 70 + k * 205, wy = y + 70 + q * 210;
          ctx.fillStyle = hv > 0.82 ? 'rgba(255,214,140,0.11)' : 'rgba(130,120,180,0.05)'; ctx.fillRect(wx, wy, 96, 120);
          ctx.strokeStyle = 'rgba(150,140,200,0.13)'; ctx.strokeRect(wx, wy, 96, 120);
          ctx.beginPath(); for (var bb = 1; bb < 4; bb++) { ctx.moveTo(wx + bb * 24, wy); ctx.lineTo(wx + bb * 24, wy + 120); } ctx.stroke();
          if (hv < 0.3) { ctx.fillStyle = 'rgba(150,140,200,0.1)'; ctx.fillRect(wx + 14, wy + 128, 68, 34); }
        }
      } else if (z === 'C') { // 鷹架
        ctx.strokeStyle = 'rgba(190,175,110,0.14)'; ctx.beginPath();
        for (k = 0; k <= 10; k++) { ctx.moveTo(x + k * 150, y); ctx.lineTo(x + k * 150, y + CHt); }
        for (k = 0; k <= 6; k++) { ctx.moveTo(x, y + k * 150); ctx.lineTo(x + CWd, y + k * 150); }
        for (k = 0; k < 10; k++) for (q = 0; q < 6; q++) if (hash(c * 5.3 + k, r * 2.9 + q) > 0.72) { ctx.moveTo(x + k * 150, y + q * 150); ctx.lineTo(x + k * 150 + 150, y + q * 150 + 150); }
        ctx.stroke();
        ctx.fillStyle = 'rgba(60,110,90,0.09)'; for (k = 0; k < 10; k += 3) ctx.fillRect(x + k * 150 + 4, y + ((k * 7 + c) % 4) * 150 + 4, 292, 292);
      } else if (z === 'D') { // 招牌叢林：一塊一塊沒亮的招牌框
        for (k = 0; k < 16; k++) {
          var sw2 = 60 + hash(k, c * 9 + r) * 70, sh2 = 150 + hash(k + 20, c + r * 4) * 190, sx2 = x + 40 + (k % 8) * 185 + hash(k, 3) * 50, sy2 = y + 50 + Math.floor(k / 8) * 420 + hash(k, 5) * 120;
          var nc = NEON[(k + c + r) % NEON.length];
          ctx.globalAlpha = 0.1; ctx.fillStyle = '#05060f'; ctx.fillRect(sx2, sy2, sw2, sh2); ctx.strokeStyle = nc; ctx.strokeRect(sx2 + 4, sy2 + 4, sw2 - 8, sh2 - 8);
          ctx.globalAlpha = 0.05; ctx.fillStyle = nc; ctx.fillRect(sx2 + 10, sy2 + 10, sw2 - 20, sh2 - 20);
        }
        ctx.globalAlpha = 1;
      } else { // 頂樓：水塔與天線的剪影
        ctx.fillStyle = 'rgba(8,11,28,0.55)';
        for (k = 0; k < 6; k++) { q = x + 90 + k * 250 + hash(k, c + r) * 80; hv = 150 + hash(k + 9, c * 2 + r) * 240; ctx.fillRect(q, y + CHt - hv, 120, hv); ctx.fillRect(q + 20, y + CHt - hv - 60, 60, 60); ctx.fillRect(q + 96, y + CHt - hv - 150, 4, 150); ctx.fillRect(q + 82, y + CHt - hv - 130, 32, 3); }
      }
      ctx.restore();
    }
  }
  // 第一章：借力點後面的大樓（很暗、沒有亮邊，一看就知道是背景）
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
        var wid = Math.max(150, xs[j].x - x0 + 120), cx = (x0 + xs[j].x) / 2;
        slabs.push({ x: cx - wid / 2, w: wid, top: top - 110 - hash(gi, k) * 90, seed: gi * 13 + k });
        for (var q = k; q <= j; q++) xs[q]._wall = true;
        k = j + 1;
      }
    });
    L._slabs = slabs.sort(function (a, b) { return a.x - b.x; });
  }
  function drawSlabs(L, cam) {
    if (!L._slabs) prepSlabs(L);
    var sl = L._slabs;
    for (var i = 0; i < sl.length; i++) {
      var o = sl[i], x = o.x - cam.x, y = o.top - cam.y;
      if (x > W) break; if (x + o.w < 0 || y > H) continue;
      var y0 = Math.max(y, -10);
      var gr = ctx.createLinearGradient(0, y, 0, y + 90); gr.addColorStop(0, 'rgba(20,27,66,0)'); gr.addColorStop(1, 'rgba(20,27,66,0.6)');
      ctx.fillStyle = gr; ctx.fillRect(x, y0, o.w, Math.max(0, y + 90 - y0));
      ctx.fillStyle = 'rgba(20,27,66,0.6)'; ctx.fillRect(x, Math.max(y + 90, 0), o.w, H - Math.max(y + 90, 0));
      ctx.fillStyle = 'rgba(150,170,230,0.05)'; ctx.fillRect(x, Math.max(y + 40, 0), 3, H);
      var r0 = Math.max(0, Math.floor((-y - 70) / 64)), r1 = Math.floor((H - y - 70) / 64);
      for (var c = 0; c * 46 + 40 < o.w; c++) for (var r = r0; r <= r1; r++) {
        var hv = hash(o.seed + c * 2.3, r * 1.9 + o.seed);
        ctx.fillStyle = hv > 0.9 ? 'rgba(255,214,140,0.1)' : 'rgba(140,160,220,0.045)';
        ctx.fillRect(x + 16 + c * 46, y + 70 + r * 64, 22, 30);
      }
    }
  }

  function drawOneway(o, cam, idx) {
    var x = o.x - cam.x, y = o.y - cam.y, w = o.w;
    if (x > W || x + w < 0 || y > H + 20 || y < -200) return;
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
  function prepLinks(L) {
    var ns = L.nodes;
    for (var i = 0; i < ns.length; i++) {
      var a = ns[i], b = ns[i + 1];
      a._hang = !L.maze && !a.period && a.z !== 'H';
      if (a._hang && b && !b.period && b.z !== 'H' && Math.abs(b.x - a.x) < 340 && Math.abs(b.x - a.x) > 60 && Math.abs(b.y - a.y) < 190) { a._next = b; b._prev = true; }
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
  function oval(x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); }

  // 以 (0,0) 為中心畫出訊號點本體；E 是發光色（沒電時是灰色）
  function nodeSprite(n, i, col, time, lit) {
    var E = lit ? col : '#56607e', k, ph, z = n.z;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (n.drone) { // 外送無人機，提著一袋手搖飲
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
    var ready = g.nodeReady[i] <= g.t, col = COL[n.type], p = g.p, k, a;
    var bob = n.period ? 0 : Math.sin(time * 2.2 + i) * 2;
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
    if (ready) glow(x, y, 68 + Math.sin(time * 4 + i) * 6, col, 0.62 * flick);
    ctx.save(); ctx.translate(x, y); ctx.scale(1.28, 1.28); ctx.globalAlpha = ready ? 1 : (n.on ? 0.55 : 0.4);
    nodeSprite(n, i, col, time, ready);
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

  // 指路的箭頭燈
  function drawDeco(d, cam, time) {
    var x = d.x - cam.x, y = d.y - cam.y;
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
        var r = 2 + 3.5 * tw;
        ctx.beginPath(); ctx.moveTo(gx, gy - r * 2); ctx.lineTo(gx + r * 0.5, gy - r * 0.5); ctx.lineTo(gx + r * 2, gy); ctx.lineTo(gx + r * 0.5, gy + r * 0.5);
        ctx.lineTo(gx, gy + r * 2); ctx.lineTo(gx - r * 0.5, gy + r * 0.5); ctx.lineTo(gx - r * 2, gy); ctx.lineTo(gx - r * 0.5, gy - r * 0.5); ctx.closePath(); ctx.fill();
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
    ctx.fillStyle = '#56607e'; ctx.fillRect(x - 3, y - 58, 6, 58);
    ctx.fillStyle = '#20253f'; rr(ctx, x - 20, y - 96, 40, 44, 6); ctx.fill();
    ctx.fillStyle = on ? '#0c3a3f' : '#3a1418'; ctx.fillRect(x - 15, y - 91, 30, 17);
    ctx.fillStyle = on ? COL.node : '#ff6b5a'; ctx.font = '700 12px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(on ? 'OK' : '--:--', x, y - 82);
    ctx.fillStyle = on ? COL.node : '#69728c'; ctx.fillRect(x - 12, y - 68, 24, 4);
    if (on) glow(x, y - 80, 50 + Math.sin(time * 3) * 4, COL.node, 0.5);
  }
  function drawTea(o, i, g, cam, time) {
    if (g.teaGot[i]) return;
    var x = o.x - cam.x, y = o.y - cam.y + Math.sin(time * 2.6 + i * 2) * 5;
    if (x > W + 40 || x < -40) return;
    if (o.hidden) { // 隱藏款：多一圈金色光環
      glow(x, y, 70, '#ffe08a', 0.5);
      ctx.strokeStyle = 'rgba(255,224,138,' + (0.35 + 0.3 * Math.sin(time * 4 + i)) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 30 + Math.sin(time * 3) * 3, 0, TAU); ctx.stroke();
    }
    glow(x, y, 46, '#ffd9a0', 0.55);
    ctx.fillStyle = '#f7ead2'; ctx.beginPath(); ctx.moveTo(x - 13, y - 14); ctx.lineTo(x + 13, y - 14); ctx.lineTo(x + 9, y + 18); ctx.lineTo(x - 9, y + 18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c98a55'; ctx.beginPath(); ctx.moveTo(x - 12, y - 6); ctx.lineTo(x + 12, y - 6); ctx.lineTo(x + 9, y + 18); ctx.lineTo(x - 9, y + 18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2b1a14'; ctx.beginPath(); ctx.arc(x - 4, y + 12, 3, 0, TAU); ctx.arc(x + 4, y + 13, 3, 0, TAU); ctx.arc(x, y + 7, 3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 15, y - 17, 30, 4);
    ctx.strokeStyle = '#ff5fa2'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(x + 3, y - 15); ctx.lineTo(x + 8, y - 32); ctx.stroke();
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
    ctx.fillStyle = COL.node;
    for (var i = 0; i < gs.length; i++) {
      var q = gs[i];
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
  function world(g, cam, fx, time) {
    var L = g.level, prog = L.maze ? clamp(g.cp / Math.max(1, L.cps.length - 1), 0, 1) : clamp(g.p.x / L.width, 0, 1), i;
    if (fx.progShown != null) prog = fx.progShown;
    curL = L; curG = g; curT = time;
    drawSky(cam, prog, time, fx.baseY, L.rain);
    if (L.maze) drawMazeBack(L, cam, time); else drawSlabs(L, cam);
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
    each('hazards', function (h, k) { drawHazard(h, k, g, cam, time); });
    each('teas', function (o, k) { drawTea(o, k, g, cam, time); });
    if (!L._links) prepLinks(L);
    each('decos', function (d) { drawDeco(d, cam, time); });
    each('nodes', function (n) { drawCable(n, cam); });
    each('nodes', function (n, k) { drawNode(n, k, g, cam, time); });
    drawGhosts(fx.ghosts, cam);
    drawParticles(fx.back, cam);
    if (!g.p.dead) { drawLanyard(fx.lanyard, cam); drawPlayer(g.p, fx.anim, cam, time); }
    drawParticles(fx.parts, cam);
    if (L.rain) drawRain(cam, time);
    // 巷弄霧氣與暗角
    var mist = ctx.createLinearGradient(0, H - 230, 0, H);
    mist.addColorStop(0, 'rgba(14,18,54,0)'); mist.addColorStop(1, L.maze ? 'rgba(12,16,50,0.2)' : 'rgba(12,16,50,0.82)');
    ctx.fillStyle = mist; ctx.fillRect(0, H - 230, W, 230);
    var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(3,4,18,0.55)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    if (fx.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + fx.flash * 0.35 + ')'; ctx.fillRect(0, 0, W, H); }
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
    COL: COL, SERIF: SERIF, SANS: SANS, MONO: MONO, TAU: TAU,
    ctx: function () { return ctx; }
  };
})();
