// 翻身 FLIP — 畫面繪製（全部用 Canvas 程式繪圖，沒有外部圖片）
var Art = (function () {
  'use strict';
  var ctx, W = 1280, H = 720;
  var TAU = Math.PI * 2;
  var DISP = '"WDXL Lubrifont TC"'; // 窄長的工業風標題字；載不到時退回原本的字
  var SERIF = DISP + ',"Noto Serif TC","Songti TC","PMingLiU","MingLiU",serif';
  var SANS = '"Noto Sans TC","PingFang TC","Microsoft JhengHei","Heiti TC",sans-serif';
  var MONO = '"Chakra Petch","Consolas","Menlo","Courier New",monospace';
  // 畫在背景裡、但不在招牌清單裡的字（開場一起載好、暖好，進新區域才不會卡）
  var WARM_DISP = '王經理陳同事小腦城第一二三四五六章最終加班夜颱風玻璃帷幕發表會量產前翻身通訊行水電自助餐便當媽舖藥局機車髮廳飯店檳榔熱炒麻將鹹酥雞卡拉牛肉麵網咖手維修豆漿彩券器改衣服排骨珍珠奶茶影印冰果室未眠旅社滷味五金搖飲攤洗施工中鍋貼剉花線頂樓酒吧海景研媒體區展示來館科技黃光天道擴散蝕刻薄膜交易直播報到處後台作證務控制驗管段試玩';
  var WARM_SANS = '報名截止現在時間已讀回我開會收到請嗎很急改一下加班樓機房證據這裡主舞台發表始產線入口光罩送達再版敲鐘上市號攤位無人機雲端全像量子晶片器？　';
  var SIGNF = DISP + ',"Noto Sans TC","PingFang TC","Microsoft JhengHei","Heiti TC",sans-serif';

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
    var g = q2d(c), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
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

  // ---------- 整張畫面的光暈：把很亮的地方抽出來、縮小弄糊、再疊回畫面上 ----------
  // 霓虹、亮著的窗、訊號點會自己暈開，不用每個東西各自畫光圈。網址加 ?nofx 可以關掉來比較。
  var POST = true, bA = null, bB = null;
  var FXO = { dim: ['rgb(146,142,180)', 'rgba(14,12,44,0.32)'], bloom: true, grain: true, bokeh: true, tint: true, holo: true, fore: true };
  try { if (/[?&#]nofx\b/.test(location.search + location.hash)) POST = false; } catch (e) { }
  function bloom() {
    if (!POST || !FXO.bloom) return;
    var cv = ctx.canvas, w = Math.max(32, cv.width >> 2), h = Math.max(18, cv.height >> 2), w2 = Math.max(16, Math.round(w / 3)), h2 = Math.max(9, Math.round(h / 3));
    // 兩張暫存圖刻意開大、只用左上角一塊：太小的畫布瀏覽器不會交給顯示卡，從主畫面抄過去就得整張讀回來，一格要多花好幾毫秒
    var cw = Math.max(w, 640), chh = Math.max(h, 360);
    if (!bA || bA.width !== cw || bA.height !== chh) {
      bA = document.createElement('canvas'); bA.width = cw; bA.height = chh;
      bB = document.createElement('canvas'); bB.width = cw; bB.height = chh;
    }
    var a = q2d(bA), b = q2d(bB);
    // 縮小時平滑品質一定要用 low：用 medium 的話瀏覽器每一格都要替整張主畫面重建一套縮圖，實測一格多花將近十毫秒（60 格掉到 30 幾格）
    a.globalCompositeOperation = 'copy'; a.imageSmoothingQuality = 'low'; a.drawImage(cv, 0, 0, w, h);
    a.globalCompositeOperation = 'multiply'; a.drawImage(cv, 0, 0, w, h); a.drawImage(cv, 0, 0, w, h); a.drawImage(cv, 0, 0, w, h); // 主畫面再乘三次：暗的地方歸零，只剩真的很亮的（不拿暫存圖自己乘自己，那樣每次都要先複製一份）
    b.globalCompositeOperation = 'copy'; b.imageSmoothingQuality = 'low'; b.drawImage(bA, 0, 0, w, h, 0, 0, w2, h2);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 0.55; ctx.drawImage(bB, 0, 0, w2, h2, 0, 0, cv.width, cv.height);
    ctx.globalAlpha = 0.3; ctx.drawImage(bA, 0, 0, w, h, 0, 0, cv.width, cv.height);
    ctx.restore();
  }

  // ================= 手繪感 =================
  // 手畫的線：分成幾小段、每段歪一點，頭尾會超出去一點（像用尺打稿後徒手描）
  function inkLine(g, x0, y0, x1, y1, seed, over) {
    var dx = x1 - x0, dy = y1 - y0, len = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / len, uy = dy / len, n = Math.max(2, Math.round(len / 70)), o = over == null ? 5 : over, i, t, j;
    var a = -o * (0.3 + hash(seed, 1)), b = len + o * (0.3 + hash(seed, 2));
    g.beginPath();
    for (i = 0; i <= n; i++) {
      t = a + (b - a) * i / n; j = (hash(seed + i * 1.7, 3) - 0.5) * 2.4;
      if (i) g.lineTo(x0 + ux * t - uy * j, y0 + uy * t + ux * j); else g.moveTo(x0 + ux * t - uy * j, y0 + uy * t + ux * j);
    }
    g.stroke();
  }
  function inkRect(g, x, y, w, h, seed, over) { inkLine(g, x, y, x + w, y, seed, over); inkLine(g, x + w, y, x + w, y + h, seed + 1.3, over); inkLine(g, x + w, y + h, x, y + h, seed + 2.6, over); inkLine(g, x, y + h, x, y, seed + 3.9, over); }
  // 整張圖刷一遍：顏料不均勻的色塊、陰影裡的排線、乾筆刷過的長痕、噴點。只畫在已經有顏色的地方
  function handPass(g, w, h, seed, k, over) {
    var i, j, x, y, r, n, a, len, gr, c, l2, hx, hy;
    g.save(); g.globalCompositeOperation = over ? 'source-over' : 'source-atop'; g.lineCap = 'round';
    for (i = 0; i < Math.round(w * h / 90000) + 4; i++) {
      x = hash(seed + i, 11) * w; y = hash(seed + i, 12) * h; r = 90 + hash(seed + i, 13) * 260; c = hash(seed + i, 14);
      c = c < 0.2 ? '255,60,180' : c < 0.36 ? '70,80,255' : c < 0.46 ? '255,140,50' : '5,3,26';
      gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(' + c + ',' + (c === '5,3,26' ? 0.2 : 0.085) * k + ')'); gr.addColorStop(1, 'rgba(' + c + ',0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (i = 0; i < Math.round(w * h / 52000) + 3; i++) {
      x = hash(seed + i, 21) * w; y = hash(seed + i, 22) * h; n = 6 + Math.floor(hash(seed + i, 23) * 11); a = hash(seed + i, 24) > 0.5 ? -1.05 : -0.62; len = 26 + hash(seed + i, 25) * 64;
      g.strokeStyle = hash(seed + i, 26) > 0.3 ? 'rgba(6,4,30,' + 0.24 * k + ')' : 'rgba(225,215,255,' + 0.12 * k + ')'; g.lineWidth = 1.5;
      g.beginPath();
      for (j = 0; j < n; j++) { l2 = len * (0.55 + hash(seed + i + j * 0.7, 27) * 0.5); hx = x + j * 6.5; hy = y + (hash(seed + i + j * 0.7, 28) - 0.5) * 6; g.moveTo(hx, hy); g.lineTo(hx + Math.cos(a) * l2, hy + Math.sin(a) * l2); }
      g.stroke();
    }
    for (i = 0; i < Math.round(h / 50) + 2; i++) {
      y = hash(seed + i, 31) * h; x = hash(seed + i, 32) * w; len = 120 + hash(seed + i, 33) * 380;
      g.strokeStyle = 'rgba(235,225,255,' + 0.06 * k + ')'; g.lineWidth = 1 + hash(seed + i, 34) * 2.6;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + len * 0.5, y + (hash(seed + i, 35) - 0.5) * 5); g.lineTo(x + len, y + (hash(seed + i, 36) - 0.5) * 5); g.stroke();
    }
    for (i = 0; i < Math.round(w * h / 2400); i++) {
      g.fillStyle = hash(seed + i, 41) > 0.5 ? 'rgba(4,2,22,' + 0.24 * k + ')' : 'rgba(235,225,255,' + 0.15 * k + ')'; r = 0.7 + hash(seed + i, 42) * 1.5;
      g.fillRect(hash(seed + i, 43) * w, hash(seed + i, 44) * h, r, r);
    }
    g.restore();
  }
  // 貼在第一章大樓牆面上的筆觸（可以平鋪）、整個畫面最上面的顆粒
  var texPat = null, grainPat = null;
  function patterns() {
    var c = document.createElement('canvas'); c.width = c.height = 512; handPass(q2d(c), 512, 512, 7.7, 1, true); texPat = ctx.createPattern(c, 'repeat');
    c = document.createElement('canvas'); c.width = c.height = 200; var q = q2d(c), im = q.createImageData(200, 200), d = im.data, i, v;
    for (i = 0; i < d.length; i += 4) { v = Math.random(); d[i] = d[i + 1] = d[i + 2] = v > 0.62 ? 255 : 0; d[i + 3] = Math.round(Math.abs(v - 0.62) * (v > 0.62 ? 46 : 34)); }
    q.putImageData(im, 0, 0); grainPat = ctx.createPattern(c, 'repeat');
  }
  // 招牌字：窄長的字拉寬成招牌常見的方正字。霓虹字有暈、有白色的芯，外加一點紅藍錯位；燈箱是深色字
  // 加粗的字：同一個字往上下左右各偏一點再畫一次。（原本用描邊，顯示卡要一筆一筆算筆畫外框，
  // 一格背景有八十幾個字，新背景第一次出現就卡好幾十毫秒；這樣畫看起來一樣、快很多。）
  function boldText(g, t, d) { g.fillText(t, -d, 0); g.fillText(t, d, 0); g.fillText(t, 0, -d); g.fillText(t, 0, d); g.fillText(t, 0, 0); }
  // 招牌字的小圖：背景裡每一塊招牌的字都有自己的大小和歪斜角度，顯示卡得替每一個字重新算一次字形，
  // 一格背景兩百多個字，新背景第一次出現就要算好幾十毫秒。所以每個字先畫成一張小圖（整場只算一次），
  // 畫背景時用貼的——貼圖不管放大縮小、歪幾度都很快。只用在預先畫好的背景裡（那裡解析度本來就低，小圖夠清楚）。
  var GEM = 40, gsp = {}, gspN = 0, gspTint = 0, gspSpace = 0, cellText = false;
  // 四種小圖，開場暖機時每個字各做一次（要算字形的只有這一次）：
  //   B 燈箱上的深色字　N 霓虹字的字身（白）　G 霓虹字的光暈（白，模糊的，存小一點就夠）　C 紅藍錯位的邊、字身上的白芯
  // 霓虹字身和光暈要招牌的顏色：給 col 時從白色那張染一張出來（只是填色，很快），用到才做。
  function glyphSprite(ch, kind, col) {
    var key = kind + ch + (col || ''), s = gsp[key], base, tc, tg;
    if (s) return s;
    if (col) {
      base = glyphSprite(ch, kind); tc = document.createElement('canvas'); tc.width = base.cv.width; tc.height = base.cv.height;
      tg = tc.getContext('2d'); tg.drawImage(base.cv, 0, 0); tg.globalCompositeOperation = 'source-in'; tg.fillStyle = col; tg.fillRect(0, 0, tc.width, tc.height);
      gspN++; gspTint++;
      return (gsp[key] = { cv: tc, w: base.w, h: base.h, adv: base.adv, tint: 1 });
    }
    var pad = kind === 'G' ? 38 : 6, sc = kind === 'G' ? 0.4 : 1, bd = GEM * 0.0275;
    var c = document.createElement('canvas'), g = c.getContext('2d'), adv, lw, lh;
    g.font = '400 ' + GEM + 'px ' + SIGNF; adv = g.measureText(ch).width;
    if (!gspSpace) gspSpace = g.measureText(' ').width || GEM * 0.28;
    lw = adv + pad * 2; lh = GEM * 1.25 + pad * 2;
    c.width = Math.ceil(lw * sc); c.height = Math.ceil(lh * sc);
    g = c.getContext('2d'); g.scale(sc, sc); g.font = '400 ' + GEM + 'px ' + SIGNF; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.translate(lw / 2, lh / 2);
    if (kind === 'B') { g.fillStyle = '#180a3c'; boldText(g, ch, Math.max(0.8, GEM * 0.04) / 2); }
    else if (kind === 'N') { g.fillStyle = '#fff'; boldText(g, ch, bd); }
    else if (kind === 'G') { g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = GEM * 0.75 * sc; g.fillText(ch, -bd, 0); g.fillText(ch, bd, 0); } // 光暈畫兩層，跟原本一樣亮
    else {
      g.globalAlpha = 0.55; g.fillStyle = '#ff2e97'; g.fillText(ch, -GEM * 0.036, 0); g.fillStyle = '#5a6cff'; g.fillText(ch, GEM * 0.036, 0);
      g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'; boldText(g, ch, bd); // 被字身蓋住的部分不要
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.5; g.fillStyle = '#fff'; g.fillText(ch, 0, 0);
    }
    gspN++;
    return (gsp[key] = { cv: c, w: lw, h: lh, adv: adv });
  }
  function spriteTrim() { // 每畫完一格背景檢查一次：染色的圖太多就清掉（白色原圖留著，要用時再染很快）
    if (gspTint < 1400) return;
    for (var k in gsp) if (gsp[k].tint) { delete gsp[k]; gspN--; }
    gspTint = 0;
  }
  function spriteOK(fs, col, box) { return cellText && fs <= 70 && (box || (col.charAt(0) === '#' && col.length === 7)); }
  function blitGlyph(g, sp, cx, k) { g.drawImage(sp.cv, (cx - sp.w / 2) * k, -sp.h / 2 * k, sp.w * k, sp.h * k); }
  function signText(g, t, x, y, fs, col, box, sx, flat) {
    var bd, k, i, tot, px, sp, ch;
    g.save(); g.translate(x, y); g.scale(sx || 1.32, 1);
    if (spriteOK(fs, col, box)) { // 預先畫好的背景：用小圖貼
      k = fs / GEM; tot = 0;
      for (i = 0; i < t.length; i++) { ch = t.charAt(i); tot += ch === ' ' ? (gspSpace || glyphSprite('口', 'B') && gspSpace) : glyphSprite(ch, 'B').adv; }
      px = -tot / 2;
      for (i = 0; i < t.length; i++) {
        ch = t.charAt(i); if (ch === ' ') { px += gspSpace; continue; }
        sp = glyphSprite(ch, 'B');
        if (box) blitGlyph(g, sp, px + sp.adv / 2, k);
        else { blitGlyph(g, glyphSprite(ch, 'G', col), px + sp.adv / 2, k); blitGlyph(g, glyphSprite(ch, 'N', col), px + sp.adv / 2, k); blitGlyph(g, glyphSprite(ch, 'C'), px + sp.adv / 2, k); }
        px += sp.adv;
      }
      g.restore(); return;
    }
    g.font = '400 ' + fs + 'px ' + SIGNF; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (box) { g.fillStyle = '#180a3c'; boldText(g, t, Math.max(0.8, fs * 0.04) / 2); }
    else {
      g.globalAlpha *= 0.55; g.fillStyle = '#ff2e97'; g.fillText(t, -1.6, 0); g.fillStyle = '#5a6cff'; g.fillText(t, 1.6, 0); g.globalAlpha /= 0.55;
      bd = Math.max(1, fs * 0.055) / 2; g.fillStyle = col;
      if (!flat) { g.shadowColor = col; g.shadowBlur = fs * 0.45; g.fillText(t, -bd, 0); g.fillText(t, bd, 0); g.shadowBlur = 0; } // 光暈畫兩次，跟原本一樣亮
      boldText(g, t, bd);
      g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillText(t, 0, 0);
    }
    g.restore();
  }
  // ================= 全像投影：遠方樓頂上的大型廣告 =================
  function holoSprite(w, h, draw) {
    var c = document.createElement('canvas'); c.width = w; c.height = h; var g = q2d(c), y;
    g.lineJoin = 'round'; g.lineCap = 'round'; draw(g);
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,0.5)'; for (y = 0; y < h; y += 4) g.fillRect(0, y, w, 1.6);
    return c;
  }
  function buildHolo() {
    var PI = Math.PI;
    var cat = holoSprite(270, 340, function (g) { // 招財貓
      g.fillStyle = 'rgba(255,79,176,0.5)'; g.strokeStyle = '#ffd6ee'; g.lineWidth = 3;
      g.beginPath(); g.ellipse(130, 248, 92, 82, 0, 0, TAU); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(216, 112, 25, 46, 0.25, 0, TAU); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(62, 86); g.lineTo(56, 24); g.lineTo(106, 58); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(198, 86); g.lineTo(204, 24); g.lineTo(154, 58); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(130, 122, 86, 70, 0, 0, TAU); g.fill(); g.stroke();
      g.beginPath(); g.arc(98, 122, 15, PI * 1.1, PI * 1.9); g.stroke(); g.beginPath(); g.arc(160, 122, 15, PI * 1.1, PI * 1.9); g.stroke();
      g.beginPath(); g.moveTo(129, 142); g.lineTo(122, 134); g.lineTo(136, 134); g.closePath(); g.stroke();
      g.beginPath(); g.arc(120, 144, 9, 0, PI); g.stroke(); g.beginPath(); g.arc(138, 144, 9, 0, PI); g.stroke();
      g.lineWidth = 2; g.beginPath(); g.moveTo(70, 136); g.lineTo(30, 128); g.moveTo(70, 146); g.lineTo(32, 152); g.moveTo(190, 136); g.lineTo(230, 128); g.moveTo(190, 146); g.lineTo(228, 152); g.stroke();
      g.lineWidth = 3; g.beginPath(); g.ellipse(130, 190, 62, 12, 0, 0, TAU); g.stroke();
      g.fillStyle = 'rgba(255,210,74,0.85)'; g.beginPath(); g.arc(130, 203, 13, 0, TAU); g.fill();
      rr(g, 96, 228, 68, 90, 30); g.fill(); g.stroke();
      signText(g, '發', 130, 274, 54, '#7a2a00', true, 1.2);
      g.beginPath(); g.arc(216, 78, 9, PI, TAU); g.stroke();
    });
    var txt = holoSprite(150, 336, function (g) { // 直式品牌廣告
      g.strokeStyle = '#ffd08a'; g.lineWidth = 3; g.beginPath();
      g.moveTo(6, 40); g.lineTo(6, 6); g.lineTo(40, 6); g.moveTo(110, 6); g.lineTo(144, 6); g.lineTo(144, 40); g.moveTo(144, 296); g.lineTo(144, 330); g.lineTo(110, 330); g.moveTo(40, 330); g.lineTo(6, 330); g.lineTo(6, 296); g.stroke();
      g.fillStyle = 'rgba(255,160,70,0.14)'; g.fillRect(12, 12, 126, 312);
      signText(g, '靈', 75, 86, 112, '#ffb14a', false, 1.25); signText(g, '犀', 75, 204, 112, '#ffb14a', false, 1.25);
      g.fillStyle = '#ffe2b0'; g.font = '700 21px ' + MONO; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('LINGXI · AI', 75, 294);
    });
    var koi = holoSprite(310, 140, function (g) { // 錦鯉
      g.fillStyle = 'rgba(255,140,60,0.55)'; g.strokeStyle = '#ffe6cc'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(232, 64); g.lineTo(296, 20); g.quadraticCurveTo(274, 66, 298, 118); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(100, 28); g.quadraticCurveTo(140, -8, 176, 26); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(92, 98); g.quadraticCurveTo(112, 136, 146, 104); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(18, 66); g.bezierCurveTo(66, 8, 190, 14, 238, 62); g.bezierCurveTo(190, 116, 66, 122, 18, 66); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.ellipse(96, 56, 28, 15, -0.2, 0, TAU); g.fill(); g.beginPath(); g.ellipse(166, 74, 24, 13, 0.15, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,60,120,0.6)'; g.beginPath(); g.ellipse(134, 50, 16, 9, 0, 0, TAU); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(46, 58, 5, 0, TAU); g.fill();
      g.beginPath(); g.moveTo(22, 70); g.quadraticCurveTo(4, 80, 2, 96); g.stroke();
    });
    return [cat, txt, koi];
  }
  function drawHolo(cam, time, by, na) {
    var hs = layers.holo; if (!hs || !FXO.holo) return;
    var span = 2700, k, x, y, h, fl, cx, gr, rgb;
    ctx.globalCompositeOperation = 'lighter';
    for (k = 0; k < 2; k++) {
      h = hs[k]; x = (((k ? 1650 : 420) - cam.x * 0.13) % span + span) % span - 420;
      if (x > W + 20) continue;
      y = H - (k ? 660 : 640) + by * 2.4 + Math.sin(time * 0.7 + k * 2) * 5;
      fl = (0.62 + 0.1 * Math.sin(time * 3.1 + k * 2)) * (hash(Math.floor(time * 11), k + 70) > 0.94 ? 0.45 : 1) * na;
      cx = x + h.width / 2; rgb = k ? '255,170,80' : '255,80,180';
      gr = ctx.createLinearGradient(0, y + h.height * 0.6, 0, y + h.height + 240); gr.addColorStop(0, 'rgba(' + rgb + ',0)'); gr.addColorStop(1, 'rgba(' + rgb + ',' + 0.24 * fl + ')');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(cx - h.width * 0.5, y + h.height * 0.6); ctx.lineTo(cx + h.width * 0.5, y + h.height * 0.6); ctx.lineTo(cx + 10, y + h.height + 240); ctx.lineTo(cx - 10, y + h.height + 240); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = fl; ctx.drawImage(h, x, y);
      if (hash(Math.floor(time * 7), k + 90) > 0.9) { ctx.globalAlpha = fl * 0.6; ctx.drawImage(h, 0, 120, h.width, 26, x + 14, y + 120, h.width, 26); } // 訊號不穩：一小條錯位
      ctx.globalAlpha = 1;
    }
    h = hs[2]; var sp = W + 900; x = W + 300 - ((time * 16 + cam.x * 0.09) % sp + sp) % sp; y = H - 560 + by * 2 + Math.sin(time * 0.5) * 26;
    ctx.globalAlpha = 0.6 * na; ctx.save(); ctx.translate(x, y); ctx.transform(1, Math.sin(time * 2.2) * 0.07, 0, 1, 0, 0); ctx.drawImage(h, 0, 0); ctx.restore();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  // 鏡頭前面失焦的光斑
  var boks = {}, BOK = ['#ff3fa4', '#ffb14a', '#8a6bff', '#ff6b6b'];
  function bokSprite(col) {
    if (boks[col]) return boks[col];
    var c = document.createElement('canvas'); c.width = c.height = 96; var g = q2d(c), gr = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    gr.addColorStop(0, hexA(col, 0.45)); gr.addColorStop(0.8, hexA(col, 0.55)); gr.addColorStop(0.92, hexA(col, 1)); gr.addColorStop(1, hexA(col, 0));
    g.fillStyle = gr; g.fillRect(0, 0, 96, 96); return (boks[col] = c);
  }
  function drawBokeh(cam, time) {
    var i, sp = W + 400, sv = H + 300, x, y, r, d;
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < 11; i++) {
      d = 0.5 + hash(i, 62) * 0.9;
      x = ((hash(i, 61) * sp - cam.x * d + time * (5 + hash(i, 63) * 9)) % sp + sp) % sp - 200;
      y = ((hash(i, 64) * sv - cam.y * d * 0.6 - time * 4) % sv + sv) % sv - 150; r = 22 + hash(i, 65) * 58;
      ctx.globalAlpha = (0.075 + 0.045 * Math.sin(time * 0.8 + i * 1.7)) * (curFx && curFx.show ? 1 : 0.4); // 遊玩中調淡，不跟機關搶
      ctx.drawImage(bokSprite(BOK[i % 4]), x - r, y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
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
    var m = mk(520); g = q2d(m); x0 = 0; i = 0;
    while (x0 < TW - 60) {
      w = 70 + Math.floor(hash(i, 21) * 120); h = 180 + Math.floor(hash(i, 22) * 320); if (x0 + w > TW) w = TW - x0;
      top = 520 - h;
      g.fillStyle = '#4634a0'; g.fillRect(x0, top, w, h);
      if (hash(i, 23) > 0.4) { g.fillRect(x0 + w * 0.2, top - 26, w * 0.6, 26); g.fillRect(x0 + w * 0.42, top - 70, w * 0.16, 44); }
      for (wy = top + 10; wy < 512; wy += 14) for (wx = x0 + 6; wx < x0 + w - 6; wx += 10) {
        hv = hash(wx * 0.31 + i, wy * 0.77);
        if (hv > 0.9) { g.fillStyle = hv > 0.97 ? 'rgba(255,120,200,0.5)' : hv > 0.94 ? 'rgba(90,240,230,0.5)' : 'rgba(255,200,140,0.35)'; g.fillRect(wx, wy, 3, 4); }
      }
      if (hash(i, 24) > 0.45) { g.globalAlpha = 0.5; g.fillStyle = NEONS[Math.floor(hash(i, 25) * 3)]; for (k = 0; k < 3; k++) g.fillRect(x0, top + 30 + k * (40 + hash(i, 26) * 60), w, 2); g.globalAlpha = 1; }
      x0 += w + Math.floor(hash(i, 27) * 50); i++;
    }
    // 遠方天際線：樓層之間一青一橘的燈帶、直式霓虹、屋頂的紅色警示燈
    var s = mk(520); g = q2d(s); x0 = 0; i = 0;
    while (x0 < TW - 40) {
      w = 44 + Math.floor(hash(i, 1) * 90); h = 110 + Math.floor(hash(i, 2) * 300); if (x0 + w > TW) w = TW - x0;
      top = 520 - h;
      g.fillStyle = hash(i, 4) > 0.5 ? '#2a1f74' : '#30247e'; g.fillRect(x0, top, w, h);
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
      if (hash(i, 7) > 0.5) { g.fillStyle = '#30247e'; g.fillRect(x0 + w * 0.5, top - 40, 2, 40); g.fillStyle = '#ff4a5a'; g.fillRect(x0 + w * 0.5 - 1, top - 43, 4, 4); halo(x0 + w * 0.5, top - 41, 12, 12, '#ff4a5a', 0.7); }
      if (hash(i, 8) > 0.55 && w > 60) {
        sc = NEONS[Math.floor(hash(i, 9) * NEONS.length)]; sx = x0 + (hash(i, 10) > 0.5 ? 4 : w - 16); sy = top + 30 + hash(i, 11) * 60; sh = 50 + hash(i, 12) * 70;
        g.fillStyle = '#05040f'; g.fillRect(sx, sy, 12, sh); g.fillStyle = sc; for (k = 0; k + 12 < sh; k += 13) g.fillRect(sx + 3, sy + 4 + k, 6, 8);
        halo(sx + 6, sy + sh / 2, 30, sh * 0.8, sc, 0.5);
      }
      x0 += w + Math.floor(hash(i, 3) * 14); i++;
    }
    // 節節高升的高塔剪影，每一節都鑲著燈
    var tx = 1180; g.fillStyle = '#34288a';
    for (var seg = 0; seg < 8; seg++) { var sw = 54 - seg * 2; g.beginPath(); g.moveTo(tx - sw / 2 + 5, 480 - seg * 40); g.lineTo(tx + sw / 2 - 5, 480 - seg * 40); g.lineTo(tx + sw / 2, 440 - seg * 40); g.lineTo(tx - sw / 2, 440 - seg * 40); g.closePath(); g.fill(); }
    g.fillRect(tx - 30, 480, 60, 40); g.fillRect(tx - 3, 90, 6, 80); g.fillRect(tx - 9, 140, 18, 30);
    for (seg = 0; seg < 8; seg++) { g.fillStyle = seg % 2 ? 'rgba(255,90,180,0.9)' : 'rgba(80,240,230,0.9)'; g.fillRect(tx - 16, 456 - seg * 40, 32, 2.5); halo(tx, 457 - seg * 40, 34, 10, seg % 2 ? '#ff3fa4' : '#22e6d6', 0.5); }
    g.fillStyle = 'rgba(255,90,70,0.95)'; g.fillRect(tx - 2, 86, 4, 4); halo(tx, 88, 14, 14, '#ff4a5a', 0.8);
    // 中景：老公寓加蓋成的霓虹大樓，有字的直式招牌和整面的全像看板
    var mid = mk(680); g = q2d(mid); x0 = 0; i = 0;
    while (x0 < TW - 80) {
      w = 120 + Math.floor(hash(i, 7) * 160); h = 220 + Math.floor(hash(i, 8) * 380); if (x0 + w > TW) w = TW - x0;
      top = 680 - h;
      g.fillStyle = hash(i, 9) > 0.5 ? '#181248' : '#1c1552'; g.fillRect(x0, top, w, h);
      g.fillStyle = '#4a3ea4'; g.fillRect(x0, top, w, 4); g.fillStyle = 'rgba(190,180,255,0.2)'; g.fillRect(x0, top, 2.5, h);
      g.fillStyle = 'rgba(4,2,26,0.35)'; g.fillRect(x0 + w - 7, top, 7, h);
      for (wy = top + 14; wy < 676; wy += 34) { g.fillStyle = 'rgba(4,2,26,0.3)'; g.fillRect(x0, wy, w, 2); g.fillStyle = 'rgba(200,190,255,0.08)'; g.fillRect(x0, wy - 1.5, w, 1.5); }
      if (hash(i, 61) > 0.55) { g.fillStyle = '#1f6f78'; g.beginPath(); g.moveTo(x0 + 8, top); g.lineTo(x0 + w * 0.5, top - 26); g.lineTo(x0 + w - 8, top); g.fill(); g.fillStyle = 'rgba(160,255,240,0.3)'; g.beginPath(); g.moveTo(x0 + 8, top); g.lineTo(x0 + w * 0.5, top - 26); g.lineTo(x0 + w * 0.5 + 3, top - 24); g.lineTo(x0 + 14, top); g.fill(); }
      var ac = NEONS[Math.floor(hash(i, 19) * NEONS.length)];
      for (wy = top + 22; wy < 670; wy += 34) for (wx = x0 + 12; wx < x0 + w - 22; wx += 28) {
        hv = hash(wx * 0.13 + i * 3, wy * 0.71);
        g.fillStyle = 'rgba(96,84,200,0.5)'; g.fillRect(wx - 2, wy - 2, 18, 22);
        g.fillStyle = hv > 0.95 ? 'rgba(200,205,255,0.9)' : hv > 0.9 ? 'rgba(255,110,185,0.85)' : hv > 0.58 ? 'rgba(255,190,100,0.92)' : 'rgba(12,8,44,0.8)';
        g.fillRect(wx, wy, 14, 18);
        if (hv > 0.58) { g.fillStyle = 'rgba(255,245,210,0.5)'; g.fillRect(wx, wy, 14, 5); g.fillStyle = 'rgba(90,30,60,0.3)'; if (hv > 0.75) g.fillRect(wx, wy, 5, 18); else g.fillRect(wx + 8, wy + 9, 6, 9); }
        else { g.fillStyle = 'rgba(170,160,255,0.16)'; g.beginPath(); g.moveTo(wx, wy + 13); g.lineTo(wx + 9, wy); g.lineTo(wx + 13, wy); g.lineTo(wx, wy + 18); g.fill(); }
        g.fillStyle = 'rgba(10,6,40,0.75)'; g.fillRect(wx + 6, wy, 2, 18); g.fillRect(wx, wy + 6, 14, 1.5);
        g.fillStyle = 'rgba(205,195,255,0.3)'; g.fillRect(wx - 3, wy + 20, 20, 2);
        if (hv < 0.13) { g.fillStyle = '#3e379a'; g.fillRect(wx + 1, wy + 23, 12, 7); g.fillStyle = '#1a1450'; g.fillRect(wx + 3, wy + 25, 4, 4); }
        else if (hv > 0.3 && hv < 0.4) { g.fillStyle = 'rgba(10,6,40,0.7)'; for (k = 0; k < 6; k++) g.fillRect(wx - 2 + k * 3.4, wy + 8, 1.2, 12); g.fillRect(wx - 3, wy + 8, 20, 1.5); }
      }
      if (hash(i, 20) > 0.3) for (k = 0; k < 5; k++) {
        by = top + 40 + k * 102 + hash(i, 21) * 30; if (by > 660) break;
        g.globalAlpha = 0.8; g.fillStyle = ac; g.fillRect(x0, by, w, 3); g.globalAlpha = 0.45; g.fillStyle = '#ff8a3c'; g.fillRect(x0, by + 6, w, 2); g.globalAlpha = 1;
        halo(x0 + w / 2, by + 2, w * 0.6, 22, ac, 0.3);
      }
      if (hash(i, 22) > 0.5) { g.fillStyle = ac; g.globalAlpha = 0.7; g.fillRect(x0 + 2, top + 10, 2, h); g.globalAlpha = 1; }
      if (hash(i, 10) > 0.35) { var tx2 = x0 + 20 + hash(i, 11) * (w - 60); g.fillStyle = '#181248'; g.fillRect(tx2, top - 30, 26, 24); g.fillRect(tx2 + 2, top - 6, 3, 6); g.fillRect(tx2 + 21, top - 6, 3, 6); g.fillStyle = '#4a3ea4'; g.fillRect(tx2, top - 32, 26, 3); }
      if (hash(i, 12) > 0.5) { var ax = x0 + w * hash(i, 13); g.fillStyle = '#181248'; g.fillRect(ax, top - 60, 2, 60); g.fillRect(ax - 8, top - 52, 18, 2); g.fillRect(ax - 5, top - 44, 12, 2); g.fillStyle = '#ff4a5a'; g.fillRect(ax - 1, top - 63, 4, 4); halo(ax + 1, top - 61, 12, 12, '#ff4a5a', 0.7); }
      if (hash(i, 14) > 0.3) {
        sc = NEONS[Math.floor(hash(i, 15) * NEONS.length)]; var nch = 2 + Math.floor(hash(i, 16) * 3);
        sx = x0 + (hash(i, 17) > 0.5 ? w - 30 : 8); sy = top + 40 + hash(i, 18) * 90; sh = nch * 24 + 10;
        g.fillStyle = '#05040f'; g.fillRect(sx, sy, 24, sh); g.strokeStyle = sc; g.lineWidth = 1.5; g.strokeRect(sx + 2, sy + 2, 20, sh - 4);
        g.fillStyle = sc; g.font = '400 20px ' + SIGNF; g.textAlign = 'center'; g.textBaseline = 'middle';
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
    // 天際線與中景之間再加一層：比較近的公寓，看得到一扇一扇小窗、屋頂的水塔與鐵皮加蓋、亮著的燈箱招牌
    var s2 = mk(600); g = q2d(s2); x0 = 0; i = 0;
    while (x0 < TW - 70) {
      w = 96 + Math.floor(hash(i, 71) * 130); h = 170 + Math.floor(hash(i, 72) * 330); if (x0 + w > TW) w = TW - x0;
      top = 600 - h;
      g.fillStyle = hash(i, 73) > 0.5 ? '#221a66' : '#261d70'; g.fillRect(x0, top, w, h);
      g.fillStyle = 'rgba(180,170,255,0.3)'; g.fillRect(x0, top, w, 3); g.fillRect(x0, top, 2, h); g.fillStyle = 'rgba(4,2,26,0.3)'; g.fillRect(x0 + w - 5, top, 5, h);
      for (wy = top + 14; wy < 592; wy += 24) for (wx = x0 + 9; wx < x0 + w - 16; wx += 20) {
        hv = hash(wx * 0.23 + i * 2, wy * 0.61);
        g.fillStyle = 'rgba(90,80,190,0.45)'; g.fillRect(wx - 1.5, wy - 1.5, 13, 16);
        g.fillStyle = hv > 0.94 ? 'rgba(200,205,255,0.85)' : hv > 0.9 ? 'rgba(255,110,185,0.8)' : hv > 0.62 ? 'rgba(255,192,104,0.9)' : 'rgba(14,9,50,0.8)'; g.fillRect(wx, wy, 10, 13);
        g.fillStyle = 'rgba(10,6,40,0.7)'; g.fillRect(wx + 4.2, wy, 1.6, 13);
        if (hv < 0.1) { g.fillStyle = '#3a3390'; g.fillRect(wx + 1, wy + 15, 8, 5); }
      }
      if (hash(i, 74) > 0.45) { var wt = x0 + 10 + hash(i, 75) * (w - 50); g.fillStyle = '#2c2478'; g.fillRect(wt + 3, top - 8, 3, 8); g.fillRect(wt + 22, top - 8, 3, 8); g.fillStyle = '#4c44a8'; g.fillRect(wt, top - 34, 28, 26); g.fillStyle = 'rgba(220,215,255,0.5)'; g.fillRect(wt + 5, top - 34, 5, 26); g.fillStyle = 'rgba(10,6,40,0.4)'; g.fillRect(wt, top - 22, 28, 1.5); }
      if (hash(i, 76) > 0.6) { g.fillStyle = '#1c6470'; g.beginPath(); g.moveTo(x0 + w * 0.45, top); g.lineTo(x0 + w * 0.7, top - 20); g.lineTo(x0 + w - 4, top); g.fill(); }
      if (hash(i, 77) > 0.5) { var ax2 = x0 + w * (0.15 + hash(i, 78) * 0.7); g.fillStyle = '#261d70'; g.fillRect(ax2, top - 50, 1.6, 50); g.fillRect(ax2 - 7, top - 44, 15, 1.6); g.fillRect(ax2 - 5, top - 37, 11, 1.6); }
      if (hash(i, 79) > 0.4) {
        sc = ['#ff3fa4', '#ffd24a', '#ff8a3c', '#b98cff'][Math.floor(hash(i, 80) * 4)]; var nc2 = 2 + Math.floor(hash(i, 81) * 2);
        sx = x0 + (hash(i, 82) > 0.5 ? w - 20 : 4); sy = top + 26 + hash(i, 83) * 70; sh = nc2 * 17 + 6;
        halo(sx + 8, sy + sh / 2, 34, sh * 0.8, sc, 0.5);
        g.fillStyle = sc; g.fillRect(sx, sy, 16, sh); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(sx + 3, sy, 5, sh);
        g.fillStyle = '#180a3c'; g.font = '400 14px ' + SIGNF; g.textAlign = 'center'; g.textBaseline = 'middle';
        for (k = 0; k < nc2; k++) g.fillText(SIGN_FAR[Math.floor(hash(i * 5 + k, 84) * SIGN_FAR.length)], sx + 8, sy + 12 + k * 17);
      }
      x0 += w + 4 + Math.floor(hash(i, 85) * 34); i++;
    }
    // 每一層都罩一層霧：越靠近地面越淡，樓頂的輪廓最清楚
    function hazeOn(cv, rgb, a) { var q = q2d(cv); q.globalCompositeOperation = 'source-atop'; var gr = q.createLinearGradient(0, cv.height * 0.2, 0, cv.height); gr.addColorStop(0, 'rgba(' + rgb + ',0)'); gr.addColorStop(1, 'rgba(' + rgb + ',' + a + ')'); q.fillStyle = gr; q.fillRect(0, 0, cv.width, cv.height); q.globalCompositeOperation = 'source-over'; }
    hazeOn(m, '170,110,230', 0.5); hazeOn(s, '120,70,200', 0.45); hazeOn(s2, '96,56,180', 0.42); hazeOn(mid, '70,40,150', 0.4);
    handPass(q2d(m), TW, m.height, 3.1, 0.7); handPass(q2d(s), TW, s.height, 5.3, 0.8); handPass(q2d(s2), TW, s2.height, 7.9, 0.9); handPass(q2d(mid), TW, mid.height, 9.7, 1);
    // 最靠近鏡頭的一層：屋頂上的水塔、欄杆、天線、冷氣的黑色剪影，貼著畫面底邊捲得比主角還快
    var fg = mk(170), fgm = mk(170); g = q2d(fgm); g.fillStyle = '#000'; x0 = 30; i = 0;
    while (x0 < TW - 240) {
      hv = hash(i, 91); w = 0;
      if (hv < 0.24) { g.fillRect(x0, 78, 64, 60); g.fillRect(x0 - 3, 72, 70, 7); g.fillRect(x0 + 6, 138, 6, 32); g.fillRect(x0 + 52, 138, 6, 32); g.fillRect(x0 + 6, 150, 52, 4); w = 70; }
      else if (hv < 0.46) { w = 150 + Math.floor(hash(i, 92) * 120); g.fillRect(x0, 128, w, 5); g.fillRect(x0, 150, w, 3); for (k = 0; k <= w; k += 15) g.fillRect(x0 + k, 128, 3, 42); }
      else if (hv < 0.6) { g.fillRect(x0 + 20, 26, 4, 144); g.fillRect(x0, 44, 44, 3.5); g.fillRect(x0 + 6, 60, 32, 3.5); g.fillRect(x0 + 12, 76, 20, 3.5); w = 44; }
      else if (hv < 0.76) { g.fillRect(x0, 120, 58, 38); g.fillRect(x0 + 6, 158, 5, 12); g.fillRect(x0 + 47, 158, 5, 12); w = 58; }
      else if (hv < 0.9) { w = 130 + Math.floor(hash(i, 93) * 70); g.beginPath(); g.moveTo(x0, 170); g.lineTo(x0, 132); g.lineTo(x0 + w * 0.5, 104); g.lineTo(x0 + w, 132); g.lineTo(x0 + w, 170); g.fill(); }
      else { g.fillRect(x0 + 8, 56, 7, 114); g.fillRect(x0, 56, 50, 6); g.beginPath(); g.moveTo(x0 + 50, 50); g.lineTo(x0 + 74, 62); g.lineTo(x0 + 50, 70); g.fill(); w = 74; }
      x0 += w + 90 + Math.floor(hash(i, 94) * 260); i++;
    }
    g.fillRect(0, 164, TW, 6);
    g = q2d(fg); g.drawImage(fgm, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#3f3588'; g.fillRect(0, 0, TW, 170); // 上緣一圈很淡的邊（太亮會像可以踩的東西）
    g.globalCompositeOperation = 'source-over'; var fd = q2d(fgm); fd.globalCompositeOperation = 'source-in'; fd.fillStyle = '#08051e'; fd.fillRect(0, 0, TW, 170);
    g.drawImage(fgm, 0, 2.5);
    // 格狀章節：畫面兩側的近景剪影（戶外是樓的轉角、陽台、冷氣；室內是柱子、成束的管線、閥門），上下可以接起來
    function sideTile(indoor) {
      var a = document.createElement('canvas'), bq = document.createElement('canvas'); a.width = bq.width = 170; a.height = bq.height = 900;
      var q = q2d(bq), j; q.fillStyle = '#000';
      if (indoor) {
        q.fillRect(0, 0, 58, 900); q.fillRect(58, 0, 10, 900);
        for (j = 0; j < 3; j++) { q.fillRect(0, j * 300 + 40, 84, 16); q.fillRect(0, j * 300 + 56, 76, 6); }
        q.fillRect(78, 0, 13, 900); q.fillRect(98, 0, 7, 900); q.fillRect(110, 0, 5, 330); q.fillRect(110, 330, 30, 5); q.fillRect(136, 330, 5, 60);
        for (j = 0; j < 6; j++) { q.fillRect(75, j * 150 + 96, 19, 9); q.fillRect(96, j * 150 + 20, 11, 6); }
        q.beginPath(); q.arc(84, 520, 17, 0, 6.2832); q.fill(); q.fillRect(68, 517, 34, 6);
        q.fillRect(58, 690, 70, 7); q.fillRect(120, 690, 6, 34); q.beginPath(); q.moveTo(108, 724); q.lineTo(138, 724); q.lineTo(146, 742); q.lineTo(100, 742); q.fill();
      } else {
        q.fillRect(0, 0, 62, 900); q.fillRect(62, 0, 6, 900);
        for (j = 0; j < 3; j++) { // 陽台：樓板、欄杆、盆栽
          q.fillRect(0, j * 300 + 150, 128, 11); q.fillRect(0, j * 300 + 98, 126, 5);
          for (var b2 = 70; b2 <= 124; b2 += 9) q.fillRect(b2, j * 300 + 98, 3, 54);
          q.beginPath(); q.arc(96 + j * 6, j * 300 + 92, 11, 0, 6.2832); q.arc(110 + j * 4, j * 300 + 88, 9, 0, 6.2832); q.fill();
        }
        q.fillRect(62, 20, 44, 30); q.fillRect(66, 50, 6, 10); q.fillRect(96, 50, 6, 10); q.fillRect(62, 624, 44, 30); q.fillRect(66, 654, 6, 10); q.fillRect(96, 654, 6, 10);
        q.fillRect(74, 0, 6, 98); q.fillRect(74, 161, 6, 239); q.fillRect(74, 461, 6, 239); q.fillRect(74, 761, 6, 139);
        q.fillRect(62, 330, 60, 5); q.fillRect(112, 330, 5, 14); q.fillRect(96, 344, 36, 84);
        q.fillRect(62, 500, 78, 4);
      }
      var z = q2d(a); z.drawImage(bq, 0, 0); z.globalCompositeOperation = 'source-in'; z.fillStyle = 'rgba(180,165,255,0.22)'; z.fillRect(0, 0, 170, 900); z.globalCompositeOperation = 'source-over';
      q.globalCompositeOperation = 'source-in'; q.fillStyle = '#07051c'; q.fillRect(0, 0, 170, 900);
      z.drawImage(bq, -2.5, 0); return a;
    }
    layers = { m: m, s: s, s2: s2, mid: mid, fg: fg, fo: sideTile(false), fi: sideTile(true), TW: TW, holo: buildHolo() };
    patterns();
  }

  function tile(img, offX, y, alpha) {
    var TW = img.width, x = -((offX % TW) + TW) % TW;
    ctx.globalAlpha = alpha;
    for (; x < W; x += TW) ctx.drawImage(img, x, y);
    ctx.globalAlpha = 1;
  }

  // 夜空偏紫、地平線是整座城市映上來的洋紅色；越接近黎明越暖
  var SKY = [
    ['#0d0a30', '#1f1560', '#4a2288', '#96309a'],
    ['#100a38', '#2a1870', '#60268e', '#b83c8e'],
    ['#161040', '#46246e', '#b64c7c', '#ffa56e']
  ];
  // 第二章：颱風夜，一路黑到深夜，雲底被霓虹映成青色
  var SKY2 = [
    ['#141a52', '#2b2c8c', '#5a3cb0', '#3aa8c8'],
    ['#10164a', '#252680', '#5034a4', '#3498bc'],
    ['#0c1240', '#1e2072', '#442c96', '#2c86ac']
  ];
  // 雨絲、水花、漣漪都先畫成小貼圖再一張張貼上去，不用路徑描邊：描邊要顯示卡替每一筆重算遮罩，
  // 實測光是兩筆雨絲就佔掉一格三毫秒多，貼圖則幾乎不花時間，畫出來一樣
  var rainSp = {}, ringSp = null;
  function rainSprite(slant, len, lw, col) {
    var k = slant + '|' + len + '|' + lw + '|' + col; if (rainSp[k]) return rainSp[k];
    var c = document.createElement('canvas'); c.width = Math.ceil((slant + 6) * 2); c.height = Math.ceil((len + 6) * 2);
    var g = q2d(c); g.scale(2, 2); g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(slant + 3, 3); g.lineTo(3, len + 3); g.stroke();
    rainSp[k] = c; return c;
  }
  function ringSprite() { // 一圈扁橢圓：貼的時候 (cx - rx * 1.2, cy - ry * 1.6, rx * 2.4, ry * 3.2)
    if (ringSp) return ringSp;
    var c = document.createElement('canvas'); c.width = 96; c.height = 32; var g = q2d(c);
    g.strokeStyle = 'rgb(225,238,255)'; g.lineWidth = 9; g.beginPath(); g.ellipse(48, 16, 40, 10, 0, 0, TAU); g.stroke();
    ringSp = c; return c;
  }
  function drawRain(cam, time, light) {
    var RW = W + 300, RH = H + 100, n = light ? 56 : 110, slant = light ? 3 : 9, drift = light ? 50 : 260, len = light ? 22 : 30;
    var s0 = rainSprite(slant, len, light ? 1.1 : 1.5, light ? 'rgba(170,200,255,0.15)' : 'rgba(190,212,255,0.3)');
    for (var i = 0; i < n; i++) {
      var sp = 900 + hash(i, 7) * 500;
      var x = ((hash(i, 5) * RW - cam.x * 0.6 - time * drift) % RW + RW) % RW - 150;
      var y = ((hash(i, 6) * RH + time * sp - cam.y * 0.6) % RH + RH) % RH - 50;
      ctx.drawImage(s0, x - slant - 3, y - 3, slant + 6, len + 6);
    }
    if (light) return;
    var s1 = rainSprite(20, 62, 2.4, 'rgba(215,230,255,0.34)'); // 靠近鏡頭的雨：比較粗、比較長、比較快
    for (i = 0; i < 18; i++) {
      sp = 1500 + hash(i, 17) * 500;
      x = ((hash(i, 15) * RW - cam.x * 1.25 - time * 420) % RW + RW) % RW - 150;
      y = ((hash(i, 16) * RH + time * sp - cam.y * 1.25) % RH + RH) % RH - 50;
      ctx.drawImage(s1, x - 23, y - 3, 26, 68);
    }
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
      var tw = 1.4 + depth * 9; ctx.globalAlpha = a * (0.35 + depth * 3.5); ctx.fillStyle = gr; ctx.fillRect(Math.min(x, x - dir * len), y - tw / 2, len, tw);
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
    glow(mx, my, 260, '#c8b6ff', (rain ? 0.3 : 0.4) * (1 - prog * 0.5));
    if (rain) ctx.globalAlpha = 0.45;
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
    drawHolo(cam, time, by, na);
    tile(layers.s2, cam.x * 0.17, H - 560 + by * 3, 1);
    gr = ctx.createLinearGradient(0, H - 330, 0, H - 120); gr.addColorStop(0, 'rgba(40,14,88,0)'); gr.addColorStop(1, 'rgba(40,14,88,0.3)');
    ctx.fillStyle = gr; ctx.fillRect(0, H - 330, W, 330);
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
    for (var i = 0; i < text.length; i++) signText(ctx, text[i], x + w / 2, y + 24 + i * 30, 27, color, false, 1.3, true);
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
    var _tx = function () { if (!texPat) return; ctx.save(); ctx.translate(x, y); ctx.fillStyle = texPat; ctx.fillRect(0, 12, w, bot - y); ctx.restore(); ctx.strokeStyle = 'rgba(5,3,26,0.6)'; ctx.lineWidth = 2; inkLine(ctx, x + 1, y + 10, x + 1, bot, seed + 0.3, 0); inkLine(ctx, x + w - 1, y + 10, x + w - 1, bot, seed + 0.9, 0); };
    var edge = ctx.createLinearGradient(x, 0, x + w, 0);
    edge.addColorStop(0, 'rgba(0,0,0,0.28)'); edge.addColorStop(Math.min(0.12, 30 / w), 'rgba(0,0,0,0)'); edge.addColorStop(1 - Math.min(0.12, 30 / w), 'rgba(0,0,0,0)'); edge.addColorStop(1, 'rgba(255,255,255,0.05)');
    ctx.fillStyle = edge; ctx.fillRect(x, y + 12, w, bot - y);
    if (vx1 > vx0 && y < H - 20) { // 靠近屋頂的地方被天空照亮，越往下越暗
      var sh2 = ctx.createLinearGradient(0, y, 0, y + 560); sh2.addColorStop(0, 'rgba(140,120,255,0.2)'); sh2.addColorStop(0.5, 'rgba(60,40,160,0.04)'); sh2.addColorStop(1, 'rgba(4,2,24,0.34)');
      ctx.fillStyle = sh2; ctx.fillRect(vx0, y + 12, vx1 - vx0, bot - y);
    }
    _tx();
    var wy, wx, hv, r0;
    if (k.win === 1) { // 辦公大樓：一層一層的樓板線、整齊的窗
      for (wy = y + 25; wy < bot; wy += 46) { ctx.fillStyle = 'rgba(210,200,255,0.1)'; ctx.fillRect(vx0, wy, vx1 - vx0, 2); ctx.fillStyle = 'rgba(4,2,26,0.34)'; ctx.fillRect(vx0, wy + 2, vx1 - vx0, 3); }
      for (wy = y + 34; wy < bot; wy += 46) for (wx = x + 14; wx < x + w - 30; wx += 38) {
        if (wx + 46 < 0 || wx - 20 > W) continue;
        hv = hash(Math.floor(wx + cam.x) * 0.11, Math.floor(wy + cam.y) * 0.07 + seed);
        blitWin(winSprite('o', 26, 30, Math.floor(hv * 16), 0.66, 2, 1), wx, wy);
      }
      ctx.fillStyle = 'rgba(4,2,26,0.3)'; for (wx = x + 8; wx < x + w - 8; wx += 114) if (wx > -6 && wx < W) ctx.fillRect(wx, y + 14, 4, bot - y);
    } else if (k.win === 7) { // 玻璃塔
      for (wy = y + 34; wy < bot; wy += 46) for (wx = x + 14; wx < x + w - 30; wx += 38) {
        if (wx + 26 < 0 || wx > W) continue;
        hv = hash(Math.floor(wx + cam.x) * 0.11, Math.floor(wy + cam.y) * 0.07 + seed);
        ctx.fillStyle = k.win === 7 ? (hv > 0.7 ? 'rgba(120,235,255,0.5)' : 'rgba(120,200,255,0.1)') : (hv > 0.82 ? 'rgba(255,206,130,0.85)' : hv > 0.74 ? 'rgba(70,235,225,0.75)' : hv > 0.69 ? 'rgba(255,95,175,0.7)' : 'rgba(255,255,255,0.045)');
        ctx.fillRect(wx, wy, 26, 30);
      }
      if (k.win === 7) { ctx.fillStyle = 'rgba(120,240,255,0.35)'; for (wx = x + 8; wx < x + w; wx += 76) ctx.fillRect(wx, y + 14, 2, bot - y); }
    } else if (k.win === 2 || k.win === 3) { // 老公寓：鐵窗、冷氣、招牌
      for (wy = y + 40; wy < bot; wy += 78) for (wx = x + 18; wx < x + w - 44; wx += 64) {
        if (wx + 64 < 0 || wx - 28 > W) continue;
        hv = hash(Math.floor(wx + cam.x) * 0.13, Math.floor(wy + cam.y) * 0.05 + seed);
        blitWin(winSprite('a', 36, 40, Math.floor(hv * 16), 0.6, 4), wx, wy);
        if (hv < 0.2) { ctx.fillStyle = '#5a629a'; ctx.fillRect(wx + 3, wy + 50, 30, 17); ctx.fillStyle = '#343a70'; ctx.fillRect(wx + 3, wy + 63, 30, 4); ctx.fillStyle = '#1a1f48'; ctx.beginPath(); ctx.arc(wx + 12, wy + 57, 5.5, 0, TAU); ctx.fill(); ctx.fillRect(wx + 21, wy + 53, 9, 1.5); ctx.fillRect(wx + 21, wy + 57, 9, 1.5); ctx.fillStyle = 'rgba(230,225,255,0.5)'; ctx.fillRect(wx + 3, wy + 50, 30, 1.5); }
      }
      for (wy = y + 26; wy < bot; wy += 78) { ctx.fillStyle = 'rgba(4,2,26,0.36)'; ctx.fillRect(vx0, wy + 2, vx1 - vx0, 4); ctx.fillStyle = 'rgba(215,205,255,0.12)'; ctx.fillRect(vx0, wy, vx1 - vx0, 2); }
      if (x + 13 > -8 && x + 13 < W) { ctx.fillStyle = '#4a4690'; ctx.fillRect(x + 9, y + 14, 5, bot - y); ctx.fillStyle = 'rgba(4,2,26,0.4)'; for (wy = y + 60; wy < bot; wy += 78) ctx.fillRect(x + 7, wy, 9, 4); }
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
    // 樓身的窗戶也收暗一點：能踩的只有屋頂那一條，下面的牆面不要搶
    if (vx1 > vx0 && !(curFx && curFx.show)) {
      var fd = ctx.createLinearGradient(0, y + 14, 0, y + 90); fd.addColorStop(0, 'rgba(12,9,38,0.12)'); fd.addColorStop(1, 'rgba(12,9,38,0.46)');
      ctx.fillStyle = fd; ctx.fillRect(vx0, y + 14, vx1 - vx0, bot - y);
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
    } else if (s.skin === 'ac') { // 屋頂的箱型冷氣主機：上面一顆大風扇，下面是散熱的百葉
      gr = ctx.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, '#dfe5f2'); gr.addColorStop(0.55, '#b4bdd2'); gr.addColorStop(1, '#7a84a2');
      ctx.fillStyle = gr; rr(ctx, x, y, w, h - 6, 4); ctx.fill();
      ctx.fillStyle = '#3a4260'; ctx.fillRect(x + 4, y + h - 6, 6, 6); ctx.fillRect(x + w - 10, y + h - 6, 6, 6);
      var fr = (w - 14) / 2; ctx.fillStyle = '#2c3352'; ctx.beginPath(); ctx.arc(x + w / 2, y + 10 + fr, fr, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#8b94aa'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x + w / 2, y + 10 + fr, fr * 0.6, 0, TAU); ctx.moveTo(x + w / 2 - fr, y + 10 + fr); ctx.lineTo(x + w / 2 + fr, y + 10 + fr); ctx.moveTo(x + w / 2, y + 10); ctx.lineTo(x + w / 2, y + 10 + fr * 2); ctx.stroke();
      ctx.fillStyle = '#69728c'; for (var vy = y + 18 + fr * 2; vy < y + h - 12; vy += 7) ctx.fillRect(x + 6, vy, w - 12, 3);
      ctx.fillStyle = 'rgba(20,24,60,0.25)'; ctx.fillRect(x + w - 7, y + 3, 7, h - 9);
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
    if (s.lip) { // 平台：深色的鋼架、白色亮邊、底下一圈這一區的霓虹；影子落在後面的牆上
      var sh = ctx.createLinearGradient(0, y + h, 0, y + h + 38); sh.addColorStop(0, 'rgba(4,2,26,0.55)'); sh.addColorStop(1, 'rgba(4,2,26,0)');
      ctx.fillStyle = sh; ctx.fillRect(x + 8, y + h, w, 38);
      ctx.fillStyle = '#0f0c36'; ctx.beginPath(); ctx.moveTo(x + 8, y + h); ctx.lineTo(x + 8, y + h + 30); ctx.lineTo(x + 42, y + h); ctx.moveTo(x + w - 8, y + h); ctx.lineTo(x + w - 8, y + h + 30); ctx.lineTo(x + w - 42, y + h); ctx.fill();
      ctx.fillStyle = 'rgba(180,170,255,0.3)'; ctx.fillRect(x + 8, y + h, 2, 30); ctx.fillRect(x + w - 10, y + h, 2, 30);
      ctx.fillStyle = '#141040'; ctx.fillRect(x, y + 8, w, h - 8);
      var wg2 = ctx.createLinearGradient(0, y + 8, 0, y + h); wg2.addColorStop(0, 'rgba(130,120,240,0.3)'); wg2.addColorStop(0.55, 'rgba(40,30,120,0.04)'); wg2.addColorStop(1, 'rgba(0,0,20,0.3)');
      ctx.fillStyle = wg2; ctx.fillRect(x, y + 8, w, h - 8);
      for (var bx = x + 26; bx < x + w - 16; bx += 46) {
        ctx.fillStyle = 'rgba(4,2,24,0.8)'; rr(ctx, bx - 12, y + 17, 24, h - 28, 6); ctx.fill();
        ctx.fillStyle = 'rgba(180,170,255,0.25)'; ctx.fillRect(bx - 8, y + h - 12.5, 16, 1.5);
        if (bx + 23 < x + w - 8) { ctx.fillStyle = 'rgba(180,170,255,0.16)'; ctx.fillRect(bx + 22, y + 11, 2, h - 17); }
      }
      ctx.fillStyle = '#3a3496'; ctx.fillRect(x, y + 8, 4, h - 8); ctx.fillRect(x + w - 4, y + 8, 4, h - 8);
      ctx.fillStyle = '#2a2474'; ctx.fillRect(x - 2, y + h - 6, w + 4, 6); ctx.fillStyle = 'rgba(205,195,255,0.3)'; ctx.fillRect(x - 2, y + h - 6, w + 4, 1.5);
      band(x0, y - 16, x1 - x0, 50, zn, 0.45); band(x0, y + h - 12, x1 - x0, 34, zn, 0.4);
      ctx.fillStyle = mixHex(zn, '#ffffff', 0.5); ctx.fillRect(x - 3, y, w + 6, 10);
      ctx.fillStyle = 'rgba(0,0,40,0.28)'; ctx.fillRect(x - 3, y + 7, w + 6, 3);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 3, y, w + 6, 3);
      ctx.fillStyle = zn; ctx.globalAlpha = 0.9; ctx.fillRect(x + 6, y + h, w - 12, 2); ctx.globalAlpha = 1;
      if (curL && curL.rain && y > -10 && y < H + 10) { // 雨打在平台上濺起來
        var rs = ringSprite(); ctx.fillStyle = '#e1eeff';
        for (var si = 0; si * 46 < w; si++) {
          var ph = (curT * 2.4 + hash(s.x + si * 7.3, s.y)) % 1, sx = x + 6 + hash(s.x + si * 3.1, Math.floor(curT * 2.4 + hash(s.x + si * 7.3, s.y))) * (w - 12);
          if (sx < -10 || sx > W + 10) continue;
          var srx = 2 + 7 * ph, sry = 0.8 + 1.6 * ph; ctx.globalAlpha = 0.55 * (1 - ph);
          ctx.drawImage(rs, sx - srx * 1.2, y + 1 - sry * 1.6, srx * 2.4, sry * 3.2); ctx.fillRect(sx - 0.7, y - 4.5 - 7 * Math.sin(ph * Math.PI), 1.4, 3);
        }
        ctx.globalAlpha = 1;
      }
      return;
    }
    if (w >= 600 && h >= 600) { // 整格填滿：一棟大樓的立面，窗戶亮著青、洋紅、橘
      var zb = curL && curL.zones[s.z], ind = !!(zb && zb.back && zb.back.length > 1);
      if (w === 1500 && h === 900) ctx.drawImage(blockBack(ind, Math.round(s.x / 1500), Math.round(-s.y / 900) - 1), x, y, w, h);
      else { ctx.fillStyle = '#0b0926'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); }
      ctx.fillStyle = 'rgba(150,140,255,0.3)'; ctx.fillRect(x, y0, 3, y1 - y0); if (y > -6) ctx.fillRect(x0, y, x1 - x0, 3);
      ctx.fillStyle = 'rgba(0,0,10,0.4)'; ctx.fillRect(x + w - 8, y0, 8, y1 - y0);
      if (ind) return;
      var sgl = curL && curL.ch === 4 ? SIGN4 : curL && curL.ch === 5 ? SIGN5 : curL && curL.ch === 6 ? SIGN6 : curL && curL.ch === 3 ? null : SIGN3; // 第三章是大樓裡面，不掛街上的招牌
      if (sgl) {
        bgSign(x + 150 + hash(s.x, 3) * 500, y + 130, sgl[Math.floor(hash(s.x, s.y) * sgl.length)], BGN[Math.floor(hash(s.y, 7) * BGN.length)], 0.55);
        bgSign(x + 860 + hash(s.x, 5) * 400, y + 520, sgl[Math.floor(hash(s.x + 9, s.y) * sgl.length)], BGN[Math.floor(hash(s.y, 11) * BGN.length)], 0.55);
      }
      return;
    }
    // 隔牆與樓板：影子落在後面的牆上，受光的那一邊有一道亮邊，兩側各一條霓虹燈管
    var ao;
    if (w > h) { ao = ctx.createLinearGradient(0, y + h, 0, y + h + 50); ao.addColorStop(0, 'rgba(4,2,26,0.55)'); ao.addColorStop(1, 'rgba(4,2,26,0)'); ctx.fillStyle = ao; ctx.fillRect(x0, y + h, x1 - x0, 50); }
    else { ao = ctx.createLinearGradient(x + w, 0, x + w + 40, 0); ao.addColorStop(0, 'rgba(4,2,26,0.5)'); ao.addColorStop(1, 'rgba(4,2,26,0)'); ctx.fillStyle = ao; ctx.fillRect(x + w, y0, 40, y1 - y0); }
    ctx.fillStyle = '#100d34'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.fillStyle = 'rgba(4,2,24,0.5)';
    if (w > h) { for (var jx = Math.floor((x0 - x) / 120) * 120 + x; jx < x1; jx += 120) ctx.fillRect(jx, y + 9, 2, h - 18); }
    else { for (var jy = Math.floor((y0 - y) / 120) * 120 + y; jy < y1; jy += 120) ctx.fillRect(x + 9, jy, w - 18, 2); }
    ctx.fillStyle = 'rgba(160,160,255,0.06)';
    if (w > h) for (var sx = Math.floor((x0 - x) / 120) * 120 + x + 20; sx < x1; sx += 120) ctx.fillRect(sx, y + 12, 60, h - 24);
    else for (var sy = Math.floor((y0 - y) / 120) * 120 + y + 20; sy < y1; sy += 120) ctx.fillRect(x + 12, sy, w - 24, 60);
    ctx.fillStyle = zn;
    if (w > h) { ctx.globalAlpha = 0.16; ctx.fillRect(x0, y + 1, x1 - x0, 8); ctx.fillRect(x0, y + h - 9, x1 - x0, 8); ctx.globalAlpha = 0.8; ctx.fillRect(x0, y + 4, x1 - x0, 2); ctx.fillRect(x0, y + h - 6, x1 - x0, 2); }
    else { ctx.globalAlpha = 0.16; ctx.fillRect(x + 1, y0, 8, y1 - y0); ctx.fillRect(x + w - 9, y0, 8, y1 - y0); ctx.globalAlpha = 0.8; ctx.fillRect(x + 4, y0, 2, y1 - y0); ctx.fillRect(x + w - 6, y0, 2, y1 - y0); }
    ctx.globalAlpha = 1;
  }
  // ================= 戶外格子的背景（預先畫好存起來，之後整張貼上去） =================
  // 畫風：夜空是亮的（紫、青的霧光），樓是深色的剪影，窗戶亮著暖黃的燈，招牌是整塊發光的燈箱。
  // 上下相鄰的格子要接得起來，所以樓的左右位置只跟「第幾欄」有關，窗戶與樓板的間距剛好整除一格的高度。
  // 存的時候縮成六成，貼回去會稍微糊一點，剛好跟前面清楚的平台拉開距離。
  var CS = 0.6, backCache = {}, backN = 0, backStamp = 0, backBuilt = 0;
  var BGN = ['#ff3fa4', '#ffd24a', '#ff8a3c', '#b98cff', '#ff6b6b']; // 背景的招牌不用青色：青色只留給可以借力的訊號點
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) document.fonts.ready.then(function () { backCache = {}; backN = 0; });
  // 字級統一：中文的網路字型切成很多小塊，每換一個字級，第一次用都要花好幾毫秒準備，
  // 而招牌的字級有十幾種，進到新區域就卡。所以中文字一律用同一個字級畫，再用縮放調成要的大小：
  // 準備一次就好，而且開場暖機時已經做完。畫出來的樣子不變。
  var QPX = 48, qCache = {}, qN = 0;
  function qfont(f) {
    var e = qCache[f], m;
    if (e !== undefined) return e;
    m = /^(.*?)(\d+(?:\.\d+)?)px\s+(.*)$/.exec(f);
    e = (m && /WDXL|Noto/.test(m[3]) && +m[2] !== QPX && +m[2] > 0) ? { f: m[1] + QPX + 'px ' + m[3], k: +m[2] / QPX } : null;
    if (++qN > 600) { qCache = {}; qN = 0; }
    return (qCache[f] = e);
  }
  function qpatch(g) {
    if (!g || g._q) return g;
    var ft = g.fillText, st = g.strokeText, mt = g.measureText;
    function draw(fn, a) {
      var q = qfont(g.font), lw;
      if (!q || typeof (fn === ft ? g.fillStyle : g.strokeStyle) !== 'string') { if (a.length > 3) fn.call(g, a[0], a[1], a[2], a[3]); else fn.call(g, a[0], a[1], a[2]); return; } // 漸層填色的字照原樣畫
      lw = g.lineWidth; g.save(); g.translate(a[1], a[2]); g.scale(q.k, q.k); g.font = q.f; g.lineWidth = lw / q.k;
      if (a.length > 3) fn.call(g, a[0], 0, 0, a[3] / q.k); else fn.call(g, a[0], 0, 0);
      g.restore();
    }
    try {
      g.fillText = function () { draw(ft, arguments); };
      g.strokeText = function () { draw(st, arguments); };
      g.measureText = function (t) { // 量寬度也用同一個字級（這個遊戲只用到 width）
        var f = g.font, q = qfont(f), w;
        if (!q) return mt.call(g, t);
        g.font = q.f; w = mt.call(g, t).width * q.k; g.font = f;
        return { width: w };
      };
      g._q = 1;
    } catch (err) {}
    return g;
  }
  function q2d(c) { return qpatch(c.getContext('2d')); }
  // 字型暖機：網路字型切成很多小塊，每一塊第一次被用到時要當場解開，會卡一下。
  // 開場就把招牌、對話會用到的字各畫一次（畫在看不到的小圖上，每次只做幾毫秒），之後進新區域就不用等。
  var warmQ = [], warmSeen = {}, warmCv = null, warmOn = false, warmL = null;
  function warm(font, text) {
    if (typeof document === 'undefined' || !text) return;
    var s = '', k, ch;
    for (k = 0; k < text.length; k++) { ch = text.charAt(k); if (ch > ' ' && !warmSeen[font + ch]) { warmSeen[font + ch] = 1; s += ch; } }
    if (!s) return;
    function go() { for (var i = 0; i < s.length; i += 2) warmQ.push([font, s.substr(i, 2)]); if (!warmOn) { warmOn = true; setTimeout(warmStep, 0); } }
    if (document.fonts && document.fonts.load && typeof Promise !== 'undefined') document.fonts.load(font, s).then(go, go); else go();
  }
  // 招牌字的小圖：全部丟掉重做（字型剛載好或補載時），排進暖機佇列慢慢做
  var spriteChars = '', spriteQ = 0;
  function queueSprites() {
    var i, ch, seen = {};
    gsp = {}; gspN = 0; gspTint = 0;
    if (spriteQ > 0) { for (i = warmQ.length - 1; i >= 0; i--) if (warmQ[i][0] === '#') warmQ.splice(i, 1); } // 上一輪還沒做完的不用做了
    spriteQ = 0;
    for (i = 0; i < spriteChars.length; i++) { ch = spriteChars.charAt(i); if (ch > ' ' && !seen[ch]) { seen[ch] = 1; warmQ.push(['#', ch]); spriteQ++; } }
    if (warmQ.length && !warmOn) { warmOn = true; setTimeout(warmStep, 0); }
  }
  function warmStep() {
    var t0 = Date.now(), it, g;
    if (!warmCv) { warmCv = document.createElement('canvas'); warmCv.width = 256; warmCv.height = 48; }
    g = warmCv.getContext('2d');
    while (warmQ.length && Date.now() - t0 < 4) {
      it = warmQ.shift();
      if (it[0] === '#') { spriteQ--; glyphSprite(it[1], 'B'); glyphSprite(it[1], 'N'); glyphSprite(it[1], 'G'); glyphSprite(it[1], 'C'); } // 招牌字的小圖
      else { g.font = it[0]; g.fillText(it[1], 0, 34); }
    }
    if (warmQ.length) setTimeout(warmStep, 12); else warmOn = false;
  }
  // 進到一個新章節：把關卡資料裡所有的中文字（對話、區域名稱）先暖好
  function levelText(L) { // 關卡資料裡所有的中文字
    var s = '', n = 0;
    (function walk(o, d) {
      var k, v;
      for (k in o) {
        if (++n > 80000) return; v = o[k];
        if (typeof v === 'string') { if (/[^\x00-\xff]/.test(v)) s += v; }
        else if (v && typeof v === 'object' && d < 4 && k !== 'grid' && k !== 'cells') walk(v, d + 1);
      }
    })(L, 0);
    return s;
  }
  function warmLevel(L) {
    var s = levelText(L);
    warm('500 ' + QPX + 'px "Noto Sans TC"', s); warm('400 ' + QPX + 'px ' + DISP, s);
  }
  function gHalo(g, x, y, rx, ry, col, a) {
    g.save(); g.translate(x, y); g.scale(1, ry / rx); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a;
    g.drawImage(glowSprite(col), -rx, -rx, rx * 2, rx * 2); g.restore();
  }
  function vgrad(g, y0, y1, a, b) { var gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, a); gr.addColorStop(1, b); return gr; }
  // 一扇窗：有窗框、窗楣、窗格；亮的看得到裡面的窗簾、櫃子、人影，暗的只剩玻璃反光。
  // 外面依住戶不同：直條鐵窗、外推的鐵籠（擺盆栽）、小遮雨棚；窗台下面一道雨水流下來的髒痕。st=1 是辦公大樓的窗（沒有鐵窗）
  function win(g, x, y, w, h, hv, lit, bars, st) {
    var v2 = (hv * 7.13) % 1, v3 = (hv * 13.7) % 1, on = hv > lit, n = bars || 4, b, t, c0, c1;
    g.fillStyle = st ? '#3c3890' : '#4a40a0'; g.fillRect(x - 3, y - 3, w + 6, h + 6);
    if (!st) { g.fillStyle = 'rgba(225,215,255,0.34)'; g.fillRect(x - 6, y - 7, w + 12, 4); g.fillStyle = 'rgba(6,4,30,0.4)'; g.fillRect(x - 5, y - 3, w + 10, 2); }
    if (on) {
      t = (hv - lit) / (1 - lit);
      if (st) { c0 = t < 0.55 ? '#fff0c0' : t < 0.9 ? '#e6ecff' : '#ffc0dc'; c1 = t < 0.55 ? '#ffae58' : t < 0.9 ? '#8c9cf0' : '#e0489a'; }
      else { c0 = t < 0.8 ? '#ffe08a' : t < 0.92 ? '#c4ccff' : '#ff9ccc'; c1 = t < 0.8 ? '#ff9a3c' : t < 0.92 ? '#6a78e0' : '#e0489a'; }
      gHalo(g, x + w / 2, y + h / 2, w * 1.25, h * 1.1, c1, 0.3);
      g.fillStyle = vgrad(g, y, y + h, c0, c1); g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(86,26,58,0.32)';
      if (v2 < 0.3) { g.fillRect(x, y, w * 0.26, h); g.fillRect(x + w * 0.8, y, w * 0.2, h); g.fillRect(x, y, w, h * 0.1); } // 兩側拉開的窗簾
      else if (v2 < 0.52) { g.fillRect(x, y, w, h * 0.36); g.fillStyle = 'rgba(255,240,210,0.3)'; for (b = 0; b < 4; b++) g.fillRect(x, y + h * (0.05 + b * 0.085), w, 1.5); } // 拉下一半的百葉窗
      else if (v2 < 0.74) { g.fillRect(x + w * 0.52, y + h * 0.4, w * 0.4, h * 0.6); g.fillRect(x + w * 0.1, y + h * 0.72, w * 0.3, h * 0.28); g.fillRect(x + w * 0.2, y + h * 0.5, w * 0.1, h * 0.22); } // 櫃子、桌子、檯燈
      else if (v2 < 0.88) { g.beginPath(); g.arc(x + w * 0.6, y + h * 0.5, w * 0.11, 0, TAU); g.fill(); g.fillRect(x + w * 0.46, y + h * 0.61, w * 0.28, h * 0.39); } // 窗邊有人
      else { g.fillRect(x, y + h * 0.8, w, h * 0.2); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(x + w * 0.3, y + h * 0.12, w * 0.4, 3); } // 天花板的日光燈
      g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x, y, w, 2);
    } else {
      g.fillStyle = vgrad(g, y, y + h, '#1c1558', '#0e0a34'); g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(170,160,255,0.13)'; g.beginPath(); g.moveTo(x, y + h * 0.72); g.lineTo(x + w * 0.58, y); g.lineTo(x + w * 0.86, y); g.lineTo(x, y + h); g.closePath(); g.fill();
      if (v2 > 0.6) { g.fillStyle = 'rgba(130,120,210,0.14)'; g.fillRect(x + w * 0.62, y, w * 0.38, h); }
    }
    g.fillStyle = 'rgba(14,9,48,0.88)'; // 窗格
    if (st) { for (b = 1; b < n; b++) g.fillRect(x + w * b / n - 1, y, 2, h); }
    else { g.fillRect(x + w * 0.5 - 1.5, y, 3, h); g.fillRect(x, y + h * 0.3 - 1, w, 2.5); }
    if (!st) {
      if (v3 < 0.34) { // 直條鐵窗，中間一排菱形花
        g.fillStyle = 'rgba(10,6,40,0.78)'; for (b = 0; b <= n + 2; b++) g.fillRect(x + (w - 1.6) * b / (n + 2), y, 1.6, h);
        g.fillRect(x, y + h * 0.56, w, 2); g.fillRect(x, y + h * 0.72, w, 2);
        g.fillStyle = 'rgba(200,190,255,0.3)'; for (b = 0; b < n + 2; b++) { g.beginPath(); g.moveTo(x + w * (b + 0.5) / (n + 2), y + h * 0.58); g.lineTo(x + w * (b + 0.85) / (n + 2), y + h * 0.64); g.lineTo(x + w * (b + 0.5) / (n + 2), y + h * 0.7); g.lineTo(x + w * (b + 0.15) / (n + 2), y + h * 0.64); g.closePath(); g.fill(); }
      } else if (v3 < 0.58) { // 外推的鐵籠：底下一塊板子，上面擺盆栽
        g.fillStyle = 'rgba(10,6,40,0.8)'; g.fillRect(x - 7, y + h * 0.42, w + 14, 2.5); g.fillRect(x - 7, y + h * 0.7, w + 14, 2);
        for (b = 0; b <= 7; b++) g.fillRect(x - 7 + (w + 12) * b / 7, y + h * 0.42, 2, h * 0.58 + 4);
        g.fillStyle = '#231a66'; g.fillRect(x - 9, y + h + 2, w + 18, 6);
        g.fillStyle = '#2f9a84'; g.beginPath(); g.arc(x + w * 0.2, y + h - 6, 7, 0, TAU); g.arc(x + w * 0.34, y + h - 9, 6, 0, TAU); if (v3 > 0.46) g.arc(x + w * 0.8, y + h - 7, 7, 0, TAU); g.fill();
        g.fillStyle = '#c0683c'; g.fillRect(x + w * 0.14, y + h - 3, w * 0.26, 5); if (v3 > 0.46) g.fillRect(x + w * 0.72, y + h - 3, w * 0.16, 5);
      } else if (v3 > 0.84) { // 窗頂一片小遮雨棚
        var ac2 = BGN[Math.floor(v2 * BGN.length)];
        g.fillStyle = ac2; g.globalAlpha = 0.75; g.beginPath(); g.moveTo(x - 4, y - 7); g.lineTo(x + w + 4, y - 7); g.lineTo(x + w + 10, y + 7); g.lineTo(x - 10, y + 7); g.closePath(); g.fill(); g.globalAlpha = 1;
        g.fillStyle = 'rgba(10,6,40,0.4)'; for (b = 0; b < 5; b++) g.fillRect(x - 8 + (w + 16) * b / 5, y - 7, (w + 16) / 10, 14);
      }
      g.fillStyle = '#0e0a34'; g.fillRect(x - 6, y + h + 3, w + 12, 6);
      g.fillStyle = 'rgba(215,205,255,0.3)'; g.fillRect(x - 6, y + h + 3, w + 12, 1.5);
      g.fillStyle = vgrad(g, y + h + 9, y + h + 44, 'rgba(6,4,30,0.34)', 'rgba(6,4,30,0)'); g.fillRect(x + w * (0.08 + v2 * 0.3), y + h + 9, w * 0.2, 35); g.fillRect(x + w * (0.6 + v3 * 0.2), y + h + 9, w * 0.12, 24);
    } else { g.fillStyle = 'rgba(215,205,255,0.2)'; g.fillRect(x - 3, y + h + 3, w + 6, 1.5); }
  }
  // 現場畫的窗戶（第一章的大樓）：先把十六種窗畫成小圖存起來，之後一扇一扇貼上去
  var wsp = {};
  function winSprite(kind, w, h, q, lit, bars, st) {
    var key = kind + q, s = wsp[key]; if (s) return s;
    var m = (q + 0.5) / 16 > lit ? Math.round(w * 0.75) : 11, ex = st ? 4 : 30, c = document.createElement('canvas'); c.width = (w + m * 2) * 2; c.height = (h + m * 2 + ex) * 2; // 暗的窗沒有光暈，圖可以小很多
    var g = q2d(c); g.scale(2, 2); win(g, m, m, w, h, (q + 0.5) / 16, lit, bars, st);
    g.strokeStyle = 'rgba(5,3,26,0.7)'; g.lineWidth = 1.1; inkRect(g, m - 3.5, m - 3.5, w + 7, h + 7, q * 3.1 + w, 3.5);
    return (wsp[key] = { cv: c, m: m, w: w + m * 2, h: h + m * 2 + ex });
  }
  function blitWin(s, x, y, a) { if (a != null) ctx.globalAlpha = a; ctx.drawImage(s.cv, x - s.m, y - s.m, s.w, s.h); if (a != null) ctx.globalAlpha = 1; }
  function acUnit(g, x, y) {
    g.fillStyle = '#5357a6'; g.fillRect(x, y, 40, 25); g.fillStyle = '#34377e'; g.fillRect(x, y + 20, 40, 5);
    g.fillStyle = '#20215a'; g.beginPath(); g.arc(x + 13, y + 11, 8, 0, TAU); g.fill();
    g.fillStyle = 'rgba(220,215,255,0.5)'; g.fillRect(x, y, 40, 1.5);
  }
  // 直式招牌：box 是整塊亮的燈箱（深色字），否則是黑底霓虹字
  function gSign(g, x, y, w, text, col, box) {
    var fs0 = Math.round(w * 0.62), h0 = text.length * (fs0 + 6) + 14, a = (hash(x * 0.37 + y * 0.11, text.length + w) - 0.5) * 0.07;
    g.save(); g.translate(x + w / 2, y + h0 / 2); g.rotate(a); g.translate(-(x + w / 2), -(y + h0 / 2));
    gSign0(g, x, y, w, text, col, box); g.restore(); return h0;
  }
  function gSign0(g, x, y, w, text, col, box) {
    var fs = Math.round(w * 0.62), st = fs + 6, h = text.length * st + 14, i;
    g.fillStyle = '#3a3486'; g.fillRect(x - 12, y + 14, 12, 4); g.fillRect(x - 12, y + h - 18, 12, 4);
    gHalo(g, x + w / 2, y + h / 2, w * 1.7, h * 0.85, col, 0.55);
    if (box) {
      g.fillStyle = col; g.fillRect(x, y, w, h);
      var gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, 'rgba(255,255,255,0.08)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.42)'); gr.addColorStop(1, 'rgba(0,0,30,0.18)');
      g.fillStyle = gr; g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(20,10,60,0.6)'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
    } else {
      g.fillStyle = '#0a0726'; g.fillRect(x, y, w, h);
      g.strokeStyle = col; g.lineWidth = 3; g.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
    }
    for (i = 0; i < text.length; i++) signText(g, text[i], x + w / 2, y + 8 + st / 2 + i * st, Math.round(fs * 1.08), col, box);
    if (!box) { g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1; g.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7); }
    return h;
  }
  // 橫式招牌
  function hSign(g, x, y, w, h, text, col, box) {
    g.save(); g.translate(x + w / 2, y + h / 2); g.rotate((hash(x * 0.23 + y, w) - 0.5) * 0.035); g.translate(-(x + w / 2), -(y + h / 2));
    hSign0(g, x, y, w, h, text, col, box); g.restore();
  }
  function hSign0(g, x, y, w, h, text, col, box) {
    gHalo(g, x + w / 2, y + h / 2, w * 0.75, h * 1.6, col, 0.5);
    if (box) {
      g.fillStyle = col; g.fillRect(x, y, w, h);
      g.fillStyle = vgrad(g, y, y + h, 'rgba(255,255,255,0.4)', 'rgba(0,0,30,0.16)'); g.fillRect(x, y, w, h);
      g.strokeStyle = 'rgba(20,10,60,0.6)'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
    } else {
      g.fillStyle = '#0a0726'; g.fillRect(x, y, w, h);
      g.strokeStyle = col; g.lineWidth = 3; g.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
    }
    var fs = Math.round(Math.min(h * 0.64, (w - 16) / Math.max(1, text.length) * 0.92));
    signText(g, text.split('').join(' '), x + w / 2, y + h / 2 + 1, Math.round(fs * 1.1), col, box, 1.22);
    if (!box) { g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1; g.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7); }
  }
  // 把一格的寬度切成 n 棟樓，中間留縫，讓後面亮著的夜空透出來
  function splitCols(seed, n, gap) {
    var ws = [], gs = [], tot = 0, gt = 0, i, out = [], x = 0;
    for (i = 0; i < n; i++) { ws.push(0.75 + hash(seed, i * 3.1 + 5)); tot += ws[i]; if (i < n - 1) { gs.push(gap * (0.5 + hash(seed, i * 1.7 + 9))); gt += gs[i]; } }
    for (i = 0; i < n; i++) { var w = Math.round(ws[i] / tot * (1500 - gt)); out.push({ x: x, w: i === n - 1 ? 1500 - x : w }); x += w + (gs[i] || 0); }
    return out;
  }
  // 一棟樓的立面：左邊受光、右邊背光，一層一層的樓板線，鐵窗、冷氣、排水管，有的整棟鑲一條霓虹
  function facade(g, x, w, seed, bot, r, o) {
    o = o || {};
    var warm = hash(seed, 1) > 0.5, k, q, hv;
    var gr = g.createLinearGradient(x, 0, x + w, 0);
    gr.addColorStop(0, warm ? '#3a2e8c' : '#2b4288'); gr.addColorStop(0.7, warm ? '#211958' : '#1a2658'); gr.addColorStop(1, '#130e40');
    g.fillStyle = gr; g.fillRect(x, 0, w, bot);
    g.fillStyle = 'rgba(200,190,255,0.34)'; g.fillRect(x, 0, 2.5, bot);
    for (q = 0; q * 150 < bot; q++) { g.fillStyle = 'rgba(6,4,30,0.42)'; g.fillRect(x, q * 150 + 4, w, 5); g.fillStyle = 'rgba(200,190,255,0.12)'; g.fillRect(x, q * 150 + 2, w, 2); }
    var ww = o.ww || 58, wh = o.wh || 76, gx = o.gx || 98, n = Math.max(1, Math.floor((w - 40) / gx)), ox = x + (w - ((n - 1) * gx + ww)) / 2, lit = o.lit == null ? 0.6 : o.lit;
    for (k = 0; k < n; k++) for (q = 0; q * 150 + 34 + wh < bot - 6; q++) {
      hv = hash(seed * 1.7 + k * 5.3 + r * 9.1, q * 3.7 + seed * 0.3);
      win(g, ox + k * gx, q * 150 + 34, ww, wh, hv, lit, 4);
      g.strokeStyle = 'rgba(5,3,26,0.65)'; g.lineWidth = 1.6; inkRect(g, ox + k * gx - 4, q * 150 + 30, ww + 8, wh + 8, hv * 91 + k, 6);
      if (hv < 0.15) acUnit(g, ox + k * gx + 9, q * 150 + 34 + wh + 9);
    }
    var px = x + w - 20; g.fillStyle = '#4a4498'; g.fillRect(px, 0, 6, bot); g.fillStyle = 'rgba(0,0,20,0.35)'; for (q = 0; q * 150 < bot; q++) g.fillRect(px - 2, q * 150 + 76, 10, 5);
    if (hash(seed, 2) > 0.5) { var nc = BGN[Math.floor(hash(seed, 3) * BGN.length)]; gHalo(g, x + 10, bot / 2, 30, bot * 0.62, nc, 0.5); g.fillStyle = nc; g.fillRect(x + 8, 0, 3, bot); g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(x + 9, 0, 1, bot); }
    g.strokeStyle = 'rgba(5,3,26,0.6)'; g.lineWidth = 2.6; inkLine(g, x + 1, 0, x + 1, bot, seed + 0.4, 0); inkLine(g, x + w - 1, 0, x + w - 1, bot, seed + 0.8, 0);
    g.strokeStyle = 'rgba(230,220,255,0.2)'; g.lineWidth = 1.3; for (q = 1; q * 150 < bot; q++) inkLine(g, x, q * 150 + 0.5, x + w, q * 150 + 0.5, seed + q * 2.3, 7);
  }
  // 騎樓店面：上面一條招牌燈箱，下面是拉下來的鐵捲門，或是還亮著燈的店
  function shop(g, x, y, w, seed) {
    var h = 900 - y, col = BGN[Math.floor(hash(seed, 41) * BGN.length)], open = hash(seed, 42) > 0.42, name = SIGN3[Math.floor(hash(seed, 43) * SIGN3.length)], k, j;
    g.fillStyle = '#17124a'; g.fillRect(x, y, w, h);
    g.fillStyle = '#2c2470'; g.fillRect(x, y, 20, h); g.fillRect(x + w - 20, y, 20, h);
    g.fillStyle = 'rgba(200,190,255,0.25)'; g.fillRect(x, y, 2.5, h);
    var ix = x + 28, iw = w - 56, iy = y + 84, ih = h - 84;
    if (open) {
      g.fillStyle = vgrad(g, iy, iy + ih, '#ffe29a', '#ff8a3c'); g.fillRect(ix, iy, iw, ih);
      g.fillStyle = 'rgba(80,24,44,0.6)';
      for (k = 0; k < 2; k++) { g.fillRect(ix + 12, iy + 62 + k * 70, iw - 24, 7); for (j = 0; ix + 20 + j * 36 < ix + iw - 40; j++) if (hash(seed + j * 3.3, k + 50) > 0.3) g.fillRect(ix + 20 + j * 36, iy + 62 + k * 70 - 20 - hash(seed + j, k) * 14, 24, 20 + hash(seed + j, k) * 14); }
      g.fillStyle = 'rgba(56,16,44,0.78)'; g.fillRect(ix, iy + ih - 78, iw, 78);
      g.fillStyle = 'rgba(255,240,200,0.5)'; g.fillRect(ix, iy + ih - 78, iw, 3);
      gHalo(g, x + w / 2, iy + ih * 0.45, w * 0.8, ih * 0.9, '#ff9a3c', 0.42);
    } else {
      g.fillStyle = vgrad(g, iy, iy + ih, '#34348a', '#1e1e58'); g.fillRect(ix, iy, iw, ih);
      for (k = iy + 6; k < iy + ih; k += 14) { g.fillStyle = 'rgba(8,6,36,0.5)'; g.fillRect(ix, k, iw, 4); g.fillStyle = 'rgba(200,200,255,0.12)'; g.fillRect(ix, k + 4, iw, 1.5); }
    }
    hSign(g, x + 12, y + 12, w - 24, 56, name, col, hash(seed, 44) > 0.4);
    g.fillStyle = col; g.fillRect(ix, y + 76, iw, 3); gHalo(g, x + w / 2, y + 78, iw * 0.62, 34, col, 0.55);
  }
  function backAt(c, r) { var z = curL && curL.cells && curL.cells[c + ',' + r]; return z ? ((curL.zones[z] && curL.zones[z].back) || z) : null; }
  // 樓與樓之間凹進去的防火巷：比外牆暗一階，裡面是排水管、通風窗、冷氣
  function recess(g, seed) {
    var k, q;
    g.fillStyle = vgrad(g, 0, 900, '#1c1658', '#130f44'); g.fillRect(0, 0, 1500, 900);
    for (q = 0; q < 6; q++) { g.fillStyle = 'rgba(6,4,30,0.45)'; g.fillRect(0, q * 150 + 4, 1500, 5); g.fillStyle = 'rgba(200,190,255,0.08)'; g.fillRect(0, q * 150 + 2, 1500, 2); }
    for (k = 0; k < 30; k++) {
      g.fillStyle = '#3a3486'; g.fillRect(k * 50 + 12, 0, 5, 900);
      for (q = 0; q < 6; q++) if (hash(seed + k, q) > 0.55) { g.fillStyle = '#0e0a34'; g.fillRect(k * 50 + 22, q * 150 + 50, 22, 30); g.fillStyle = 'rgba(200,190,255,0.2)'; g.fillRect(k * 50 + 22, q * 150 + 50, 22, 2); g.fillStyle = 'rgba(6,4,30,0.6)'; for (var j = 0; j < 4; j++) g.fillRect(k * 50 + 22, q * 150 + 56 + j * 6, 22, 2); }
    }
  }
  function paintCity(g, bk, c, r) {
    var i, k, q, b, sd, hv, bs, x, y, up = backAt(c, r + 1), dn = backAt(c, r - 1);
    var capped = up && up !== 'A' && up !== 'C' && up !== 'E'; // 上面那一格是整面的牆：這一格的樓縫不能再透出遠方的城市
    if (bk === 'A') { // 巷子：三棟老公寓，中間兩道縫看得到遠方的城市；最底下那一層是騎樓店面
      if (capped) recess(g, c * 7 + r);
      bs = splitCols(c * 13 + 3, 3, 170);
      for (i = 0; i < bs.length; i++) {
        b = bs[i]; sd = c * 29 + i * 7 + 1;
        facade(g, b.x, b.w, sd, r === 0 ? 560 : 900, r);
        if (r === 0) shop(g, b.x, 560, b.w, sd);
      }
      for (i = 0; i < bs.length; i++) { // 招牌掛在樓的邊上，伸到巷子上方
        b = bs[i]; sd = c * 31 + r * 17 + i * 5;
        if (i < bs.length - 1) gSign(g, b.x + b.w + 12, 90 + hash(sd, 1) * 200, 46, SIGN3[Math.floor(hash(sd, 2) * SIGN3.length)], BGN[Math.floor(hash(sd, 3) * BGN.length)], hash(sd, 4) > 0.5);
        if (i > 0 && hash(sd, 5) > 0.35) gSign(g, b.x - 60, 330 + hash(sd, 6) * 120, 48, SIGN3[Math.floor(hash(sd, 7) * SIGN3.length)], BGN[Math.floor(hash(sd, 8) * BGN.length)], hash(sd, 9) > 0.5);
      }
    } else if (bk === 'B') { // 天井：四面都是住家的後牆，鐵窗、冷氣、晒衣繩
      g.fillStyle = '#261d6a'; g.fillRect(0, 0, 1500, 900);
      var bg = g.createLinearGradient(0, 0, 1500, 0); bg.addColorStop(0, 'rgba(70,90,200,0.22)'); bg.addColorStop(0.5, 'rgba(0,0,0,0)'); bg.addColorStop(1, 'rgba(8,4,40,0.4)');
      g.fillStyle = bg; g.fillRect(0, 0, 1500, 900);
      for (q = 0; q < 6; q++) { g.fillStyle = 'rgba(6,4,30,0.42)'; g.fillRect(0, q * 150 + 4, 1500, 5); g.fillStyle = 'rgba(200,190,255,0.12)'; g.fillRect(0, q * 150 + 2, 1500, 2); }
      for (k = 0; k < 4; k++) { x = 28 + k * 410 + hash(c, k) * 40; g.fillStyle = '#4a4498'; g.fillRect(x, 0, 7, 900); g.fillStyle = 'rgba(0,0,20,0.35)'; for (q = 0; q < 6; q++) g.fillRect(x - 2, q * 150 + 80, 11, 5); }
      for (k = 0; k < 7; k++) for (q = 0; q < 6; q++) {
        hv = hash(c * 7.1 + k, r * 3.3 + q); x = 78 + k * 205; y = q * 150 + 34;
        win(g, x, y, 100, 84, hv, 0.56, 5);
        if (hv < 0.2) acUnit(g, x + 110, y + 40);
        if (hv > 0.3 && hv < 0.42) { g.fillStyle = 'rgba(12,8,40,0.8)'; g.fillRect(x - 8, y + 60, 116, 4); for (i = 0; i < 9; i++) g.fillRect(x - 6 + i * 14, y + 60, 2.5, 30); g.fillRect(x - 8, y + 90, 116, 4); }
      }
      for (q = 0; q < 3; q++) { // 晒衣繩
        y = 120 + q * 300 + hash(c + q, r) * 60; g.strokeStyle = 'rgba(220,215,255,0.4)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(180, y); g.quadraticCurveTo(480, y + 26, 780, y); g.stroke();
        for (i = 0; i < 6; i++) { hv = hash(c * 3 + i, r + q * 5); x = 230 + i * 90; var cy = y + 10 + Math.sin((x - 180) / 600 * Math.PI) * 13, cw = 26 + hv * 10; g.fillStyle = ['#b9b4f0', '#d8a0d8', '#a8b8f0', '#e0c0a8'][Math.floor(hv * 4)]; g.globalAlpha = 0.5; g.fillRect(x, cy, cw, 30 + hv * 12); g.fillRect(x - 7, cy, cw + 14, 9); g.globalAlpha = 1; }
      }
      gSign(g, 1210, 380, 50, '洗衣店', '#ff3fa4', false); gSign(g, 190, 520, 52, '大旅社', '#b98cff', true);
    } else if (bk === 'C') { // 鷹架：蓋到一半的樓，只有柱子和樓板，後面的夜空整片透進來；外面搭著鷹架、掛著防護網
      for (k = 0; k <= 5; k++) { g.fillStyle = '#231c62'; g.fillRect(k * 300 - 15, 0, 30, 900); g.fillStyle = 'rgba(200,190,255,0.25)'; g.fillRect(k * 300 - 15, 0, 2.5, 900); }
      for (q = 0; q < 3; q++) { g.fillStyle = '#2a2270'; g.fillRect(0, q * 300 + 60, 1500, 26); g.fillStyle = 'rgba(200,190,255,0.3)'; g.fillRect(0, q * 300 + 60, 1500, 2); g.fillStyle = 'rgba(0,0,20,0.4)'; g.fillRect(0, q * 300 + 80, 1500, 6); }
      for (k = 0; k < 5; k++) for (q = 0; q < 3; q++) { // 防護網：一塊一塊的綠色
        hv = hash(c * 5.3 + k, r * 2.9 + q); if (hv < 0.62) continue; x = k * 300 + 15; y = q * 300 + 86;
        g.fillStyle = vgrad(g, y, y + 274, 'rgba(40,150,130,0.36)', 'rgba(20,90,110,0.36)'); g.fillRect(x, y, 270, 274);
        g.strokeStyle = 'rgba(160,255,220,0.16)'; g.lineWidth = 1; g.beginPath(); for (i = 1; i < 9; i++) { g.moveTo(x + i * 30, y); g.lineTo(x + i * 30, y + 274); g.moveTo(x, y + i * 30); g.lineTo(x + 270, y + i * 30); } g.stroke();
        g.fillStyle = 'rgba(0,30,40,0.3)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 90, y); g.lineTo(x + 40, y + 274); g.lineTo(x, y + 274); g.fill();
      }
      g.strokeStyle = 'rgba(200,170,150,0.3)'; g.lineWidth = 3; g.beginPath(); // 鷹架的管子
      for (k = 0; k <= 10; k++) { g.moveTo(k * 150, 0); g.lineTo(k * 150, 900); }
      for (q = 0; q < 6; q++) { g.moveTo(0, q * 150 + 30); g.lineTo(1500, q * 150 + 30); }
      g.stroke();
      g.strokeStyle = 'rgba(200,170,150,0.26)'; g.lineWidth = 3; g.beginPath();
      for (k = 0; k < 10; k++) for (q = 0; q < 6; q++) if (hash(c * 5.3 + k, r * 2.9 + q + 40) > 0.7) { g.moveTo(k * 150, q * 150 + 30); g.lineTo(k * 150 + 150, q * 150 + 180); }
      g.stroke();
      for (k = 1; k < 10; k += 2) for (q = 1; q < 6; q += 2) if (hash(c * 4.1 + k, r * 7.3 + q) > 0.5) { gHalo(g, k * 150, q * 150 + 44, 110, 90, '#ffb050', 0.34); g.fillStyle = '#fff0c0'; g.fillRect(k * 150 - 7, q * 150 + 34, 14, 9); }
      gSign(g, 660, 330, 54, '施工中', '#ffd24a', true);
      for (k = 0; k < 2; k++) { x = 240 + k * 700; for (i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#1a1440' : '#ffd24a'; g.fillRect(x + i * 26, 836, 26, 16); } }
    } else if (bk === 'D') { // 招牌叢林：樓貼得很近，上面掛滿整塊發光的燈箱
      if (capped) recess(g, c * 7 + r);
      bs = splitCols(c * 19 + 7, 4, 70);
      for (i = 0; i < bs.length; i++) facade(g, bs[i].x, bs[i].w, c * 23 + i * 11 + 2, 900, r, { lit: 0.78 });
      for (k = 0; k < 15; k++) {
        sd = c * 9 + r * 5 + k * 1.3; var sw = 50 + Math.floor(hash(sd, 1) * 34), st = SIGN3[Math.floor(hash(sd, 2) * SIGN3.length)];
        x = 40 + (k % 5) * 300 + hash(sd, 3) * 150; y = 30 + Math.floor(k / 5) * 290 + hash(sd, 4) * 90;
        if (hash(sd, 6) > 0.72) hSign(g, x, y, 190, 58, st, BGN[k % BGN.length], hash(sd, 5) > 0.45);
        else gSign(g, x, y, sw, st, BGN[(k + c) % BGN.length], hash(sd, 5) > 0.45);
      }
    } else { // 頂樓：整片夜空，底下是水塔、鐵皮屋、天線的剪影，還有一塊大飯店的招牌
      for (k = 0; k < 5; k++) {
        sd = c * 7 + r * 3 + k; x = 40 + k * 300 + hash(sd, 1) * 80; hv = 170 + hash(sd, 2) * 200;
        g.fillStyle = vgrad(g, 900 - hv, 900, '#2e2680', '#19134c'); g.fillRect(x, 900 - hv, 190, hv);
        g.fillStyle = 'rgba(200,190,255,0.35)'; g.fillRect(x, 900 - hv, 190, 2.5); g.fillRect(x, 900 - hv, 2.5, hv);
        for (i = 0; i < 2; i++) win(g, x + 26 + i * 84, 900 - hv + 34, 56, 60, hash(sd, 9 + i), 0.5, 4);
        if (hash(sd, 3) > 0.35) { // 不鏽鋼水塔
          var tg = g.createLinearGradient(x + 24, 0, x + 84, 0); tg.addColorStop(0, '#5a5fb0'); tg.addColorStop(0.35, '#c4c8ff'); tg.addColorStop(1, '#3a3d88');
          g.fillStyle = '#3a3486'; g.fillRect(x + 30, 900 - hv - 22, 5, 22); g.fillRect(x + 74, 900 - hv - 22, 5, 22);
          g.fillStyle = tg; g.fillRect(x + 24, 900 - hv - 84, 60, 64); g.fillStyle = 'rgba(20,16,70,0.4)'; g.fillRect(x + 24, 900 - hv - 62, 60, 2); g.fillRect(x + 24, 900 - hv - 42, 60, 2);
        }
        if (hash(sd, 4) > 0.4) { g.fillStyle = '#2a2470'; g.fillRect(x + 150, 900 - hv - 150, 4, 150); g.fillRect(x + 134, 900 - hv - 130, 36, 3); g.fillRect(x + 140, 900 - hv - 112, 24, 3); g.fillStyle = '#ff5a6a'; g.fillRect(x + 148, 900 - hv - 156, 8, 8); gHalo(g, x + 152, 900 - hv - 152, 26, 26, '#ff4a5a', 0.8); }
      }
      g.fillStyle = '#2a2470'; g.fillRect(560, 250, 8, 650); g.fillRect(932, 250, 8, 650); g.strokeStyle = '#2a2470'; g.lineWidth = 4; g.beginPath(); for (q = 0; q < 4; q++) { g.moveTo(564, 290 + q * 150); g.lineTo(936, 440 + q * 150); g.moveTo(936, 290 + q * 150); g.lineTo(564, 440 + q * 150); } g.stroke();
      hSign(g, 500, 120, 500, 130, ['海景飯店', '頂樓酒吧', '港都之夜'][(c + r * 2) % 3], '#ff3fa4', true);
    }
    slabEdge(g, up && up !== bk, dn && dn !== bk);
    // 最後整張罩一層紫色的霧，把背景往後推
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = bk === 'D' ? 'rgba(34,22,110,0.5)' : 'rgba(40,26,120,0.34)'; g.fillRect(0, 0, 1500, 900); g.globalCompositeOperation = 'source-over';
  }
  // 上下兩格是不同場景的地方：交界畫一道突出的樓板（上面那格的地板、下面那格的天花板），像是換了一層樓
  function slabEdge(g, top, bot) {
    var k;
    if (top) {
      g.fillStyle = vgrad(g, 0, 34, '#2c2578', '#1a1456'); g.fillRect(0, 0, 1500, 34);
      g.fillStyle = 'rgba(4,2,26,0.5)'; for (k = 0; k < 30; k++) g.fillRect(k * 50 + 20, 22, 26, 12);
      g.fillStyle = 'rgba(220,210,255,0.3)'; g.fillRect(0, 34, 1500, 2);
      g.fillStyle = vgrad(g, 36, 110, 'rgba(4,2,26,0.6)', 'rgba(4,2,26,0)'); g.fillRect(0, 36, 1500, 74);
    }
    if (bot) {
      g.fillStyle = vgrad(g, 862, 900, '#3a3290', '#2c2578'); g.fillRect(0, 862, 1500, 38);
      g.fillStyle = 'rgba(225,215,255,0.5)'; g.fillRect(0, 862, 1500, 2.5);
      g.fillStyle = 'rgba(4,2,26,0.35)'; for (k = 0; k < 13; k++) g.fillRect(k * 120 + 60, 866, 2, 34);
    }
  }
  // 整格填滿的牆（不能進去的地方）：戶外是一棟壓得很暗的大樓，室內是結構牆
  function paintBlock(g, indoor, c, r) {
    var k, q;
    if (indoor) {
      g.fillStyle = vgrad(g, 0, 900, '#1a1650', '#110e3c'); g.fillRect(0, 0, 1500, 900);
      seams(g, 0, 0, 1500, 900, 300, 150);
      g.fillStyle = 'rgba(4,2,24,0.45)'; for (k = 0; k < 5; k++) for (q = 0; q < 6; q++) { g.beginPath(); g.arc(k * 300 + 150, q * 150 + 40, 4, 0, TAU); g.arc(k * 300 + 150, q * 150 + 110, 4, 0, TAU); g.fill(); }
      g.strokeStyle = '#2a2670'; g.lineWidth = 22; g.beginPath(); for (k = 0; k < 2; k++) { g.moveTo(k * 750 + 40, 40); g.lineTo(k * 750 + 710, 860); g.moveTo(k * 750 + 710, 40); g.lineTo(k * 750 + 40, 860); } g.stroke();
      g.strokeStyle = 'rgba(210,200,255,0.16)'; g.lineWidth = 3; g.beginPath(); for (k = 0; k < 2; k++) { g.moveTo(k * 750 + 32, 46); g.lineTo(k * 750 + 702, 866); g.moveTo(k * 750 + 702, 46); g.lineTo(k * 750 + 32, 866); } g.stroke();
      for (k = 0; k < 3; k++) box(g, k * 750 - 26, 0, 52, 900, '#231f66');
      for (k = 0; k < 2; k++) { box(g, k * 750 + 345, 420, 60, 60, '#2e2a78'); g.fillStyle = '#0e0b34'; for (q = 0; q < 4; q++) { g.beginPath(); g.arc(k * 750 + 357 + (q % 2) * 36, 432 + Math.floor(q / 2) * 36, 4, 0, TAU); g.fill(); } }
      g.fillStyle = 'rgba(5,3,28,0.3)'; g.fillRect(0, 0, 1500, 900);
    } else {
      facade(g, 0, 780, c * 37 + r * 11 + 3, 900, r, { lit: 0.86 }); facade(g, 780, 720, c * 41 + r * 13 + 5, 900, r, { lit: 0.86 });
      g.fillStyle = 'rgba(5,3,28,0.58)'; g.fillRect(0, 0, 1500, 900);
    }
  }
  function blockBack(indoor, c, r) { return cached((curL ? curL.ch : 0) + (indoor ? '|I|' : '|O|') + c + '|' + r, function (g) { paintBlock(g, indoor, c, r); }); }
  function cityKey(bk, c, r, zn) { return (curL ? curL.ch : 0) + '|' + bk + '|' + c + '|' + r + (zn || ''); }
  function cityPaint(bk, c, r, zn) { return function (g) { if (zn) paintRoom(g, bk, c, r, zn); else paintCity(g, bk, c, r); }; }
  function cityBack(bk, c, r, zn) { // 有給 zn 的是室內
    return cached(cityKey(bk, c, r, zn), cityPaint(bk, c, r, zn));
  }
  // 一格背景：看得到的那一刻才要的話一次畫完；提前準備的（還在畫面外）分成幾段、一格畫面畫一段，
  // 顯示卡每次只要處理三分之一，不會因為一次算整張而塞住。每一段都是把整張圖重畫一遍、只留那一段（畫法是固定的，接起來沒有縫）。
  var BANDS = 3;
  function backSlot(key, paint) {
    var k, old = null, cv, g, sd = 0, ki;
    if (backN >= 14) { for (k in backCache) if (!old || backCache[k].t < backCache[old].t) old = k; delete backCache[old]; backN--; }
    cv = document.createElement('canvas'); cv.width = Math.round(1500 * CS); cv.height = Math.round(900 * CS);
    g = q2d(cv); g.scale(CS, CS);
    for (ki = 0; ki < key.length; ki++) sd += key.charCodeAt(ki) * (ki + 1);
    backN++;
    return (backCache[key] = { cv: cv, g: g, paint: paint, sd: sd * 0.37, band: 0, part: true, t: ++backStamp });
  }
  function backStep(e, whole) { // 畫下一段；whole：剩下的一次畫完
    var g = e.g, y0 = whole ? e.band * 900 / BANDS : e.band * 900 / BANDS, y1 = whole ? 900 : (e.band + 1) * 900 / BANDS;
    if (e.band < BANDS) {
      g.save(); g.beginPath(); g.rect(0, y0, 1500, y1 - y0); g.clip();
      cellText = true; try { e.paint(g); } finally { cellText = false; }
      g.restore();
      e.band = whole ? BANDS : e.band + 1;
      if (!whole) return;
    }
    handPass(g, 1500, 900, e.sd, 1); // 手繪質感最後整張上一次
    e.part = false; e.g = e.paint = null; backBuilt++;
    spriteTrim();
  }
  function cached(key, paint) {
    var e = backCache[key];
    if (!e) e = backSlot(key, paint);
    if (e.part) backStep(e, true);
    e.t = ++backStamp;
    return e.cv;
  }

  // ================= 室內格子的背景（同樣預先畫好存起來） =================
  // 畫風：整面牆是這一區的顏色（單一色調），中間被燈照亮、兩側暗下去；牆上的東西都畫出結構、厚度與受光面。
  function hexA(hex, a) { var p = parseInt(hex.slice(1), 16); return 'rgba(' + (p >> 16) + ',' + ((p >> 8) & 255) + ',' + (p & 255) + ',' + a + ')'; }
  function hgrad(g, x0, x1, a, b) { var gr = g.createLinearGradient(x0, 0, x1, 0); gr.addColorStop(0, a); gr.addColorStop(1, b); return gr; }
  function box(g, x, y, w, h, col) { // 一塊有厚度的板子：上緣與左緣受光、下緣與右緣背光
    g.fillStyle = col; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(225,220,255,0.26)'; g.fillRect(x, y, w, 2); g.fillRect(x, y, 2, h);
    g.fillStyle = 'rgba(4,2,24,0.42)'; g.fillRect(x, y + h - 3, w, 3); g.fillRect(x + w - 3, y, 3, h);
  }
  function seams(g, x0, y0, x1, y1, pw, ph) { // 牆板的分縫：一條暗線、旁邊一條受光的亮線
    var x, y;
    for (x = x0; x <= x1; x += pw) { g.fillStyle = 'rgba(4,2,24,0.4)'; g.fillRect(x, y0, 2.5, y1 - y0); g.fillStyle = 'rgba(225,220,255,0.1)'; g.fillRect(x + 2.5, y0, 1.5, y1 - y0); }
    for (y = y0; y <= y1; y += ph) { g.fillStyle = 'rgba(4,2,24,0.4)'; g.fillRect(x0, y, x1 - x0, 2.5); g.fillStyle = 'rgba(225,220,255,0.1)'; g.fillRect(x0, y + 2.5, x1 - x0, 1.5); }
  }
  function lampDown(g, x, y, w, len, col, a) { // 一盞往下照的燈：燈具、光暈、打下來的一片光
    var gr = g.createLinearGradient(0, y, 0, y + len); gr.addColorStop(0, hexA(col, a)); gr.addColorStop(1, hexA(col, 0));
    g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x + w / 2, y); g.lineTo(x + w / 2 + len * 0.36, y + len); g.lineTo(x - w / 2 - len * 0.36, y + len); g.closePath(); g.fill(); g.globalCompositeOperation = 'source-over';
    gHalo(g, x, y, w * 0.9, 26, col, 0.6);
    g.fillStyle = '#f6f4ff'; g.fillRect(x - w / 2, y - 3, w, 5);
  }
  function plant(g, x, y, s) { // 盆栽
    var i;
    g.fillStyle = '#1c1650'; g.fillRect(x - 13 * s, y - 26 * s, 26 * s, 26 * s); g.fillStyle = 'rgba(225,220,255,0.25)'; g.fillRect(x - 13 * s, y - 26 * s, 26 * s, 2);
    g.fillStyle = '#1f7f76'; for (i = 0; i < 7; i++) { g.beginPath(); g.ellipse(x + (i - 3) * 7 * s, y - (44 + (i % 3) * 16) * s, 7 * s, 24 * s, (i - 3) * 0.24, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(150,255,220,0.22)'; for (i = 0; i < 7; i += 2) { g.beginPath(); g.ellipse(x + (i - 3) * 7 * s - 2, y - (48 + (i % 3) * 16) * s, 2.5 * s, 16 * s, (i - 3) * 0.24, 0, TAU); g.fill(); }
  }
  function pipeH(g, x0, x1, y, d, rgb) { // 一根橫的管子：上緣反光、下緣背光
    g.fillStyle = 'rgb(' + rgb + ')'; g.fillRect(x0, y, x1 - x0, d);
    g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(x0, y + d * 0.16, x1 - x0, Math.max(1.5, d * 0.16));
    g.fillStyle = 'rgba(4,2,24,0.45)'; g.fillRect(x0, y + d * 0.62, x1 - x0, d * 0.38);
  }
  function stripes(g, y, h) { for (var k = 0; k < 13; k++) { g.fillStyle = k % 2 ? '#1b1838' : '#f2c84b'; g.fillRect(k * 120, y, 120, h); } }
  function paintRoom(g, bk, c, r, zn) {
    var i, k, q, hv, x, y, px, py, t, gr;
    var p0 = parseInt(zn.slice(1), 16); if ((p0 >> 16) < 0x70 && ((p0 >> 8) & 255) > 0xc0 && (p0 & 255) > 0xc0) zn = '#4a78e8'; // 青色只留給訊號點：這幾區的牆改成偏藍
    g.fillStyle = vgrad(g, 0, 900, mixHex(zn, '#1c1660', 0.56), mixHex(zn, '#100c40', 0.8)); g.fillRect(0, 0, 1500, 900);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (bk === 'lobby') { // 大廳：大理石牆、兩扇挑高的拱窗、鑲金線的柱子、正中央發光的公司標誌、櫃台
      seams(g, 0, 0, 1500, 900, 250, 300);
      g.strokeStyle = 'rgba(225,230,255,0.07)'; g.lineWidth = 1.5; g.beginPath();
      for (i = 0; i < 26; i++) { x = hash(c + i, r * 3 + 1) * 1500; y = hash(i, c + r * 7) * 900; g.moveTo(x, y); g.bezierCurveTo(x + 60, y + 30, x + 90, y + 110, x + 170, y + 150); }
      g.stroke();
      for (k = 0; k < 2; k++) {
        x = k ? 1090 : 110;
        g.fillStyle = '#3c4a9a'; g.beginPath(); g.moveTo(x - 12, 700); g.lineTo(x - 12, 250); g.arc(x + 150, 250, 162, Math.PI, 0); g.lineTo(x + 312, 700); g.closePath(); g.fill();
        g.save(); g.beginPath(); g.moveTo(x, 690); g.lineTo(x, 250); g.arc(x + 150, 250, 150, Math.PI, 0); g.lineTo(x + 300, 690); g.closePath(); g.clip();
        g.fillStyle = vgrad(g, 100, 690, '#241a78', '#b8408e'); g.fillRect(x, 100, 300, 600);
        g.fillStyle = 'rgba(20,12,70,0.75)'; for (i = 0; i < 9; i++) { hv = hash(c * 3 + i, r + k * 9); g.fillRect(x + i * 34, 600 - hv * 200, 30, 300); }
        g.fillStyle = 'rgba(255,200,120,0.8)'; for (i = 0; i < 60; i++) { hv = hash(i, c + k * 5 + r); g.fillRect(x + hash(i, 3 + k) * 296, 690 - hv * 250, 3, 4); }
        gHalo(g, x + 150, 690, 260, 150, '#ff5aa8', 0.5);
        g.restore();
        g.fillStyle = '#2a3272'; for (i = 1; i < 4; i++) g.fillRect(x + i * 75 - 3, 100, 6, 590); for (i = 0; i < 4; i++) g.fillRect(x, 250 + i * 110 - 3, 300, 6);
        g.fillStyle = 'rgba(225,230,255,0.3)'; for (i = 1; i < 4; i++) g.fillRect(x + i * 75 - 3, 100, 1.5, 590);
        g.fillStyle = '#18204e'; g.fillRect(x - 6, 596, 312, 7); g.fillRect(x - 6, 684, 312, 8); for (i = 0; i <= 20; i++) g.fillRect(x + i * 15 - 1, 600, 3, 88);
        g.strokeStyle = '#18204e'; g.lineWidth = 2.5; g.beginPath(); for (i = 0; i < 5; i++) { g.moveTo(x + 48 + i * 60, 644); g.arc(x + 30 + i * 60, 644, 18, 0, TAU); } g.stroke();
        g.fillStyle = 'rgba(225,230,255,0.35)'; g.fillRect(x - 6, 596, 312, 1.5);
      }
      for (k = 0; k < 2; k++) {
        x = k ? 990 : 440; g.fillStyle = hgrad(g, x, x + 70, mixHex(zn, '#3a3a8a', 0.5), '#141040'); g.fillRect(x, 0, 70, 900);
        g.fillStyle = '#ffd27a'; g.fillRect(x + 10, 0, 3, 900); g.fillRect(x + 57, 0, 3, 900); gHalo(g, x + 35, 450, 60, 520, '#ffb84a', 0.3);
        box(g, x - 10, 800, 90, 70, '#1a1a4c'); box(g, x - 8, 30, 86, 30, '#1a1a4c');
      }
      gHalo(g, 750, 400, 300, 300, '#ffc060', 0.4);
      g.fillStyle = '#161648'; g.beginPath(); g.arc(750, 400, 168, 0, TAU); g.fill();
      g.strokeStyle = '#ffd27a'; g.lineWidth = 7; g.beginPath(); g.arc(750, 400, 150, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(255,240,200,0.5)'; g.lineWidth = 2; g.beginPath(); g.arc(750, 400, 136, 0, TAU); g.stroke();
      g.fillStyle = '#ffd27a'; g.font = '400 96px ' + SERIF; g.fillText('巨塔', 750, 404);
      box(g, 560, 770, 380, 100, '#1c1c54'); g.fillStyle = '#ffd27a'; g.fillRect(572, 800, 356, 3); gHalo(g, 750, 802, 220, 30, '#ffb84a', 0.5);
      plant(g, 500, 870, 1.5); plant(g, 1000, 870, 1.5);
      for (k = 0; k < 3; k++) lampDown(g, 300 + k * 450, 62, 70, 330, '#ffd9a0', 0.16);
    } else if (bk === 'office') { // 辦公樓層：一格三層，每層有樓板、一排窗（有的拉下百葉窗）、日光燈、一格一格的座位
      for (q = 0; q < 3; q++) {
        y = q * 300;
        g.fillStyle = 'rgba(4,2,24,0.5)'; g.fillRect(0, y, 1500, 16); g.fillStyle = 'rgba(225,220,255,0.16)'; g.fillRect(0, y + 16, 1500, 2);
        for (k = 0; k < 7; k++) {
          x = 40 + k * 207; hv = hash(c * 3.1 + k, r * 5.7 + q);
          g.fillStyle = '#39428e'; g.fillRect(x - 4, y + 44, 178, 118);
          g.fillStyle = vgrad(g, y + 48, y + 158, '#2a2284', '#8a3a96'); g.fillRect(x, y + 48, 170, 110);
          g.fillStyle = 'rgba(16,10,60,0.7)'; for (i = 0; i < 5; i++) { t = 20 + hash(i + k, q + r) * 50; g.fillRect(x + i * 34, y + 158 - t, 28, t); }
          if (hv > 0.45) { t = hv > 0.75 ? 110 : 54; g.fillStyle = 'rgba(190,200,240,0.36)'; g.fillRect(x, y + 48, 170, t); g.fillStyle = 'rgba(10,8,50,0.3)'; for (i = 0; i < t; i += 7) g.fillRect(x, y + 48 + i, 170, 2); }
          g.fillStyle = '#39428e'; g.fillRect(x + 83, y + 48, 4, 110);
          g.fillStyle = 'rgba(225,230,255,0.3)'; g.fillRect(x - 4, y + 162, 178, 2);
        }
        for (k = 0; k < 6; k++) lampDown(g, 125 + k * 250, y + 22, 110, 150, '#dfe6ff', 0.1);
        for (k = 0; k < 9; k++) {
          px = 50 + k * 165; py = y + 250; hv = hash(c * 6.1 + k, r * 4.7 + q);
          box(g, px - 14, py - 62, 148, 112, mixHex(zn, '#1c1a58', 0.72));
          g.fillStyle = '#12103c'; g.fillRect(px + 26, py - 56, 68, 48); g.fillStyle = '#0c0a30'; g.fillRect(px + 30, py - 52, 60, 40); g.fillRect(px + 54, py - 8, 12, 10); g.fillRect(px + 42, py + 2, 36, 3);
          g.fillStyle = mixHex(zn, '#3a3a88', 0.6); g.fillRect(px - 14, py + 4, 148, 6);
          g.fillStyle = '#0e0c34'; rr(g, px + 2 + hv * 60, py + 12, 40, 34, 8); g.fill();
          if (hv < 0.3) { g.fillStyle = '#e8e4d8'; g.fillRect(px + 100, py - 8, 22, 12); g.fillStyle = 'rgba(10,8,50,0.3)'; g.fillRect(px + 100, py - 4, 22, 1.5); }
          else if (hv > 0.8) plant(g, px + 112, py + 4, 0.55);
        }
      }
      gSign(g, 1404, 100, 44, curL && curL.ch === 6 ? '交易室' : '研發部', '#b98cff', true);
    } else if (bk === 'shaft') { // 電梯井：清水模的牆、橫樑、導軌、鋼纜、漆在牆上的樓層、電梯門
      seams(g, 0, 0, 1500, 900, 300, 150);
      g.fillStyle = 'rgba(4,2,24,0.45)'; for (k = 0; k < 5; k++) for (q = 0; q < 6; q++) { g.beginPath(); g.arc(k * 300 + 150, q * 150 + 40, 4, 0, TAU); g.arc(k * 300 + 150, q * 150 + 110, 4, 0, TAU); g.fill(); }
      g.fillStyle = hexA('#ffb060', 0.22); g.font = '900 230px ' + MONO; g.fillText((r * 13 + 9) + 'F', 750, 420);
      for (i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#1a1440' : hexA('#ffd24a', 0.55); g.fillRect(400 + i * 50, 574, 50, 14); }
      for (k = 0; k < 6; k++) box(g, 0, k * 180 + 32, 1500, 16, mixHex(zn, '#2a2a6a', 0.75));
      g.strokeStyle = hexA('#b0a8e0', 0.3); g.lineWidth = 4; g.beginPath();
      for (k = 0; k < 4; k++) for (q = 0; q < 5; q++) if (hash(c * 3.1 + k, r * 5.3 + q) > 0.5) { g.moveTo(206 + k * 380, q * 180 + 48); g.lineTo(560 + k * 380, q * 180 + 212); }
      g.stroke();
      for (k = 0; k < 4; k++) {
        x = 180 + k * 380;
        g.fillStyle = hgrad(g, x, x + 10, '#8a8cc8', '#3a3a80'); g.fillRect(x, 0, 10, 900); g.fillStyle = hgrad(g, x + 26, x + 36, '#8a8cc8', '#3a3a80'); g.fillRect(x + 26, 0, 10, 900);
        for (q = 0; q < 5; q++) { box(g, x - 8, q * 180 + 26, 52, 28, '#23235e'); g.fillStyle = '#0c0a30'; g.fillRect(x + 8, q * 180 + 34, 10, 10); }
      }
      g.fillStyle = 'rgba(8,6,30,0.8)'; for (k = 0; k < 6; k++) { x = 90 + k * 250; g.fillRect(x, 0, 2.5, 900); g.fillRect(x + 7, 0, 2.5, 900); }
      box(g, 620, 640, 260, 230, '#2a2a70'); g.fillStyle = hgrad(g, 632, 868, '#565aa8', '#2c2c78'); g.fillRect(632, 652, 236, 218); g.fillStyle = 'rgba(4,2,24,0.6)'; g.fillRect(748, 652, 4, 218);
      g.fillStyle = '#0c0a30'; g.fillRect(706, 612, 88, 24); g.fillStyle = '#ffb060'; g.font = '700 16px ' + MONO; g.fillText('▲ ' + (r * 13 + 9), 750, 625);
    } else if (bk === 'server') { // 機房：天花板的線槽垂下一束一束的網路線，一櫃一櫃的伺服器，地板的出風口透著冷光
      box(g, 0, 20, 1500, 26, '#1a1a52');
      for (k = 0; k < 9; k++) {
        x = 40 + k * 162;
        g.strokeStyle = ['#d8a03a', '#4a78d8', '#d85a8a'][k % 3]; g.globalAlpha = 0.6; g.lineWidth = 3; g.beginPath(); for (i = 0; i < 4; i++) { g.moveTo(x + 30 + i * 18, 46); g.bezierCurveTo(x + 30 + i * 18, 56, x + 40 + i * 12, 52, x + 40 + i * 12, 62); } g.stroke(); g.globalAlpha = 1;
        g.fillStyle = hgrad(g, x, x + 120, '#20305e', '#0e1236'); g.fillRect(x, 60, 120, 780);
        g.fillStyle = 'rgba(200,230,255,0.3)'; g.fillRect(x, 60, 2, 780); g.fillRect(x, 60, 120, 2); g.fillStyle = 'rgba(4,2,24,0.5)'; g.fillRect(x + 116, 60, 4, 780);
        for (i = 0; i < 18; i++) {
          py = 80 + i * 42;
          g.fillStyle = '#0c1030'; g.fillRect(x + 7, py - 2, 106, 36); g.fillStyle = 'rgba(160,200,240,0.16)'; g.fillRect(x + 7, py - 2, 106, 1.5);
          g.fillStyle = 'rgba(120,170,220,0.2)'; for (q = 0; q < 5; q++) g.fillRect(x + 12, py + 20 + q * 2.6, 62, 1.2);
          g.fillStyle = '#2a3a6c'; g.fillRect(x + 84, py + 6, 22, 4); g.fillRect(x + 84, py + 22, 22, 4);
        }
        box(g, x - 4, 840, 128, 14, '#1a1a52');
      }
      g.globalCompositeOperation = 'lighter'; g.fillStyle = vgrad(g, 680, 870, hexA(zn, 0), hexA(zn, 0.2)); g.fillRect(0, 680, 1500, 190); g.globalCompositeOperation = 'source-over';
      for (k = 0; k < 13; k++) { g.fillStyle = 'rgba(4,2,24,0.5)'; g.fillRect(k * 120, 856, 2, 14); }
    } else if (bk === 'sky') { // 帷幕外牆：一格一格的玻璃映著對面的城市，有幾間辦公室還亮著燈
      for (k = 0; k < 12; k++) for (q = 0; q < 6; q++) { hv = hash(c * 4.9 + k, r * 7.7 + q); g.fillStyle = vgrad(g, q * 150, q * 150 + 150, hv > 0.5 ? '#2e2c90' : '#262480', hv > 0.5 ? '#50349c' : '#40288c'); g.fillRect(k * 125, q * 150, 125, 150); }
      g.fillStyle = 'rgba(16,10,70,0.42)'; for (i = 0; i < 16; i++) { hv = hash(i + c * 7, r * 3 + 2); g.fillRect(i * 96 + hv * 30, 700 - hv * 420, 70 + hv * 30, 700); }
      gHalo(g, 750, 900, 900, 330, '#ff4aa0', 0.34);
      for (k = 0; k < 12; k++) for (q = 0; q < 6; q++) {
        hv = hash(c * 4.9 + k, r * 7.7 + q); x = k * 125; y = q * 150;
        if (hv > 0.84) {
          g.fillStyle = vgrad(g, y, y + 150, '#ffe6a8', '#f09a50'); g.globalAlpha = 0.72; g.fillRect(x + 4, y + 4, 117, 142); g.globalAlpha = 1;
          g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(x + 14, y + 16, 40, 3); g.fillRect(x + 70, y + 16, 40, 3);
          g.fillStyle = 'rgba(90,30,60,0.42)'; g.fillRect(x + 4, y + 114, 117, 32); g.fillRect(x + 20, y + 90, 28, 20); g.fillRect(x + 31, y + 110, 6, 4);
          if (hv > 0.92) { g.beginPath(); g.arc(x + 82, y + 86, 9, 0, TAU); g.fill(); g.fillRect(x + 69, y + 96, 26, 18); } else { g.fillRect(x + 66, y + 4, 55, 34); g.fillStyle = 'rgba(255,240,210,0.3)'; for (i = 0; i < 4; i++) g.fillRect(x + 66, y + 9 + i * 8, 55, 1.5); }
          g.fillStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); g.moveTo(x + 10, y + 140); g.lineTo(x + 70, y + 10); g.lineTo(x + 92, y + 10); g.lineTo(x + 32, y + 140); g.fill();
        } else if (hv < 0.3) { g.fillStyle = 'rgba(200,210,255,0.1)'; g.beginPath(); g.moveTo(x + 10, y + 140); g.lineTo(x + 70, y + 10); g.lineTo(x + 100, y + 10); g.lineTo(x + 40, y + 140); g.fill(); }
      }
      for (k = 0; k <= 12; k++) { g.fillStyle = '#5a5cb4'; g.fillRect(k * 125 - 3, 0, 6, 900); g.fillStyle = 'rgba(230,235,255,0.5)'; g.fillRect(k * 125 - 3, 0, 1.5, 900); g.fillStyle = 'rgba(4,2,24,0.5)'; g.fillRect(k * 125 + 3, 0, 3, 900); }
      for (q = 0; q <= 6; q++) { g.fillStyle = '#4a4ca4'; g.fillRect(0, q * 150 - 3, 1500, 6); g.fillStyle = 'rgba(230,235,255,0.4)'; g.fillRect(0, q * 150 - 3, 1500, 1.5); g.fillStyle = 'rgba(4,2,24,0.5)'; g.fillRect(0, q * 150 + 3, 1500, 3); }
    } else if (bk === 'dock') { // 卸貨碼頭：空心磚牆、兩道鐵捲門（門框是黃黑斜紋）、鈉燈、一疊一疊的器材箱
      g.fillStyle = 'rgba(4,2,24,0.3)'; for (q = 0; q < 30; q++) { g.fillRect(0, q * 30, 1500, 2); for (k = 0; k < 26; k++) g.fillRect(k * 60 + (q % 2) * 30, q * 30, 2, 30); }
      for (k = 0; k < 2; k++) {
        px = 180 + k * 700;
        box(g, px - 22, 128, 484, 370, '#2a2456');
        for (i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#1b1838' : '#f2c84b'; g.fillRect(px - 22, 150 + i * 29, 18, 29); g.fillRect(px + 444, 150 + i * 29, 18, 29); }
        g.fillStyle = vgrad(g, 150, 480, '#5a5486', '#34305e'); g.fillRect(px, 150, 440, 330);
        for (q = 0; q < 22; q++) { g.fillStyle = 'rgba(4,2,24,0.4)'; g.fillRect(px, 150 + q * 15, 440, 4); g.fillStyle = 'rgba(255,230,200,0.14)'; g.fillRect(px, 154 + q * 15, 440, 1.5); }
        g.fillStyle = '#1b1838'; g.fillRect(px + 150, 252, 140, 90); g.fillStyle = '#ffb060'; g.font = '900 64px ' + MONO; g.fillText('B' + (c * 2 + k + 1), px + 220, 300);
        box(g, px - 10, 486, 460, 26, '#14122e');
        lampDown(g, px + 220, 112, 120, 420, '#ffb060', 0.2);
      }
      stripes(g, 846, 10);
      for (k = 0; k < 8; k++) {
        hv = hash(c * 5.7 + k, r * 3.1); t = 130 + hv * 70; var bh = 96 + hash(k, c + 2) * 60; px = 40 + k * 184; py = 860 - bh;
        for (q = 0; q < (hv > 0.5 ? 2 : 1); q++) {
          y = py - q * (bh + 4);
          box(g, px, y, t, bh, q ? '#22264e' : '#2a2248');
          g.fillStyle = 'rgba(4,2,24,0.4)'; for (i = 1; i < 4; i++) g.fillRect(px + 6, y + bh * i / 4, t - 12, 2.5);
          g.fillStyle = '#b8bcd8'; g.fillRect(px, y, 12, 12); g.fillRect(px + t - 12, y, 12, 12); g.fillRect(px, y + bh - 12, 12, 12); g.fillRect(px + t - 12, y + bh - 12, 12, 12);
          g.fillRect(px + t * 0.3, y + bh / 2 - 5, 16, 10); g.fillRect(px + t * 0.7 - 16, y + bh / 2 - 5, 16, 10);
          g.fillStyle = 'rgba(255,255,255,0.5)'; g.font = '700 15px ' + MONO; g.fillText(hv > 0.6 ? 'GT TECH' : hv > 0.3 ? 'FRAGILE' : 'STAGE ' + (k + 1), px + t / 2, y + bh * 0.3);
        }
      }
    } else if (bk === 'truss') { // 燈光桁架：黑色的布幕前面，一節一節的鋁架、吊著的舞台燈、鏈條吊車、垂下來的線
      for (k = 0; k < 20; k++) { g.fillStyle = hgrad(g, k * 75, k * 75 + 75, 'rgba(4,2,24,0.45)', 'rgba(130,120,210,0.1)'); g.fillRect(k * 75, 0, 75, 900); }
      for (i = 0; i < 2; i++) {
        g.strokeStyle = i ? '#a4a2dc' : '#0c0a2c'; g.lineWidth = i ? 3 : 8; g.beginPath();
        for (q = 0; q < 2; q++) { py = 110 + q * 420; g.moveTo(0, py); g.lineTo(1500, py); g.moveTo(0, py + 46); g.lineTo(1500, py + 46); for (k = 0; k < 33; k++) { g.moveTo(k * 46, py + (k % 2 ? 0 : 46)); g.lineTo(k * 46 + 46, py + (k % 2 ? 46 : 0)); } }
        for (q = 0; q < 2; q++) { px = 170 + q * 1110; g.moveTo(px, 0); g.lineTo(px, 900); g.moveTo(px + 46, 0); g.lineTo(px + 46, 900); for (k = 0; k < 20; k++) { g.moveTo(px + (k % 2 ? 0 : 46), k * 46); g.lineTo(px + (k % 2 ? 46 : 0), k * 46 + 46); } }
        g.stroke();
      }
      for (q = 0; q < 2; q++) for (k = 0; k < 6; k++) {
        hv = hash(c * 3.9 + k, r * 6.1 + q); px = 150 + k * 240 + hv * 60; py = 160 + q * 420;
        g.fillStyle = '#56549c'; g.fillRect(px - 3, py - 4, 6, 14); g.fillStyle = '#2c2a70'; rr(g, px - 15, py + 6, 30, 24, 6); g.fill(); g.fillStyle = 'rgba(225,220,255,0.3)'; g.fillRect(px - 13, py + 8, 4, 18);
      }
      g.fillStyle = '#8a88c0'; for (k = 0; k < 2; k++) { x = 420 + k * 660; for (i = 0; i < 12; i++) g.fillRect(x - 2 + (i % 2) * 2, i * 9, 4, 6); box(g, x - 14, 100, 28, 24, '#f2c84b'); }
      g.strokeStyle = '#0a0828'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); for (k = 0; k < 3; k++) { x = 300 + k * 450; g.moveTo(x, 156); g.bezierCurveTo(x + 40, 330, x + 150, 330, x + 190, 156); } g.stroke();
    } else if (bk === 'expo') { // 展場攤位：天花板一排投射燈、垂下來的布旗、有門楣和海報的攤位、接待檯
      seams(g, 0, 0, 1500, 900, 300, 300);
      box(g, 0, 40, 1500, 12, '#2a2a6e'); for (k = 0; k < 12; k++) lampDown(g, 60 + k * 125, 56, 30, 190, '#ffffff', 0.07);
      for (k = 0; k < 5; k++) {
        hv = hash(c * 7.1 + k, r * 3.9); px = 120 + k * 290 + hv * 60; t = 250 + hv * 110; var bc = BGN[(k + c * 2 + r) % BGN.length], bt = hv > 0.5 ? '科技展' : '未來館';
        g.fillStyle = '#8f8fc8'; g.fillRect(px - 6, 52, 82, 4);
        g.fillStyle = hgrad(g, px, px + 70, bc, mixHex(bc, '#1a1050', 0.55)); g.fillRect(px, 56, 70, t - 56); g.beginPath(); g.moveTo(px, t); g.lineTo(px + 35, t + 26); g.lineTo(px + 70, t); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.8)'; g.font = '400 34px ' + SERIF; for (q = 0; q < 3; q++) g.fillText(bt[q], px + 35, 100 + q * 46);
      }
      for (k = 0; k < 4; k++) {
        hv = hash(c * 4.3 + k, r * 2.7); px = 50 + k * 365; py = 470; var ec = BGN[(k + c + r) % BGN.length], word = EXPO_TXT[Math.floor(hv * 53 + k + c) % EXPO_TXT.length];
        g.fillStyle = '#16144a'; g.fillRect(px, py, 320, 400);
        g.fillStyle = hgrad(g, px, px + 14, '#4a4a9a', '#22226a'); g.fillRect(px, py, 14, 400); g.fillStyle = hgrad(g, px + 306, px + 320, '#4a4a9a', '#22226a'); g.fillRect(px + 306, py, 14, 400);
        box(g, px - 6, py - 8, 332, 46, ec); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(px - 6, py - 8, 332, 16);
        g.fillStyle = '#180a3c'; g.font = '900 24px ' + SANS; g.fillText((c * 4 + k + 1) + ' 號攤位', px + 160, py + 16);
        g.fillStyle = vgrad(g, py + 56, py + 266, mixHex(ec, '#ffffff', 0.25), mixHex(ec, '#1a1050', 0.6)); g.fillRect(px + 30, py + 56, 260, 210);
        g.fillStyle = 'rgba(255,255,255,0.22)'; g.beginPath(); g.arc(px + 230, py + 120, 46, 0, TAU); g.fill(); g.fillStyle = 'rgba(20,10,60,0.35)'; g.beginPath(); g.moveTo(px + 30, py + 266); g.lineTo(px + 130, py + 160); g.lineTo(px + 210, py + 266); g.fill();
        g.fillStyle = '#ffffff'; g.font = '900 ' + (word.length > 2 ? 46 : 70) + 'px ' + SANS; g.fillText(word, px + 130, py + 132);
        box(g, px + 40, py + 300, 240, 100, '#262470'); g.fillStyle = ec; g.fillRect(px + 52, py + 330, 216, 4);
        lampDown(g, px + 160, py + 42, 200, 200, '#ffffff', 0.08);
      }
    } else if (bk === 'led') { // LED 牆的背面：一塊一塊的箱體，把手、風扇、電源與訊號接頭、編號，後面拉著成束的纜線
      for (k = 0; k < 12; k++) for (q = 0; q < 6; q++) {
        x = k * 125; y = q * 150; hv = hash(c * 3.3 + k, r * 5.9 + q);
        box(g, x + 3, y + 3, 119, 144, '#161444');
        g.fillStyle = '#2c2a70'; rr(g, x + 14, y + 16, 12, 44, 5); g.fill(); rr(g, x + 99, y + 16, 12, 44, 5); g.fill();
        g.fillStyle = '#0a0828'; g.beginPath(); g.arc(x + 62, y + 52, 24, 0, TAU); g.fill(); g.strokeStyle = 'rgba(160,150,230,0.4)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x + 62, y + 52, 24, 0, TAU); g.moveTo(x + 38, y + 52); g.lineTo(x + 86, y + 52); g.moveTo(x + 62, y + 28); g.lineTo(x + 62, y + 76); g.stroke();
        g.fillStyle = '#0a0828'; g.fillRect(x + 20, y + 100, 26, 20); g.fillRect(x + 54, y + 100, 18, 20); g.fillRect(x + 80, y + 100, 18, 20);
        g.fillStyle = hv > 0.5 ? '#5aff9a' : '#ffb04a'; g.fillRect(x + 100, y + 126, 6, 6);
        g.fillStyle = 'rgba(225,220,255,0.35)'; g.font = '700 10px ' + MONO; g.fillText('P' + (q + 1) + '-' + (k + 1), x + 40, y + 132);
      }
      g.lineCap = 'round'; for (k = 0; k < 4; k++) { px = 220 + k * 360; g.strokeStyle = '#0a0828'; g.lineWidth = 12; g.beginPath(); g.moveTo(px, 0); g.bezierCurveTo(px + 60, 300, px - 70, 600, px + 20, 900); g.stroke(); g.strokeStyle = k % 2 ? '#a83a80' : '#4a48a8'; g.lineWidth = 4; g.beginPath(); g.moveTo(px - 3, 0); g.bezierCurveTo(px + 57, 300, px - 73, 600, px + 17, 900); g.stroke(); }
    } else if (bk === 'stage') { // 主舞台：絨布大幕（一摺一摺的明暗）、上面的橫幔、兩側的音響、台口的腳燈、頂上的燈桿
      for (k = 0; k < 15; k++) { g.fillStyle = hgrad(g, k * 100, k * 100 + 100, mixHex(zn, '#2a1a70', 0.6), '#120a40'); g.fillRect(k * 100, 0, 100, 900); g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(k * 100 + 8, 0, 6, 900); }
      g.fillStyle = mixHex(zn, '#3a2488', 0.5); g.fillRect(0, 0, 1500, 70); for (k = 0; k < 15; k++) { g.beginPath(); g.arc(k * 100 + 50, 70, 50, 0, Math.PI); g.fill(); }
      g.fillStyle = '#ffd27a'; g.fillRect(0, 66, 1500, 3);
      gHalo(g, 750, 430, 520, 300, zn, 0.3);
      for (k = 0; k < 2; k++) { x = k ? 1300 : 60; for (q = 0; q < 6; q++) { box(g, x, 330 + q * 86, 140, 80, '#12103a'); g.fillStyle = '#060518'; g.beginPath(); g.arc(x + 46, 370 + q * 86, 28, 0, TAU); g.arc(x + 108, 370 + q * 86, 16, 0, TAU); g.fill(); g.strokeStyle = 'rgba(170,160,240,0.35)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x + 46, 370 + q * 86, 28, 0, TAU); g.stroke(); } }
      box(g, 0, 842, 1500, 28, '#1a1450'); for (k = 0; k < 15; k++) { g.fillStyle = '#fff0c0'; g.fillRect(k * 100 + 44, 838, 12, 6); gHalo(g, k * 100 + 50, 838, 40, 30, '#ffc060', 0.5); }
      box(g, 0, 8, 1500, 12, '#2a2a6e'); for (k = 0; k < 5; k++) { px = 150 + k * 300; g.fillStyle = '#2c2a70'; g.fillRect(px - 14, 16, 28, 22); g.fillStyle = '#0a0828'; g.fillRect(px - 9, 36, 18, 6); }
    } else if (bk === 'util') { // 廠務管廊：水泥牆上的水漬、一排一排有反光的管線、法蘭、壓力錶、紅色的閥門手輪、流向標示
      seams(g, 0, 0, 1500, 900, 375, 900);
      g.fillStyle = 'rgba(4,2,24,0.26)'; for (i = 0; i < 9; i++) { x = hash(i, c * 3 + r) * 1400; g.fillRect(x, 0, 30 + hash(i, 7) * 50, 200 + hash(i, c) * 500); }
      g.fillStyle = hexA('#ffd24a', 0.28); g.font = '900 84px ' + MONO; g.fillText('CUB-' + (c + 1), 750, 470);
      for (k = 0; k < 4; k++) box(g, 240 + k * 375, 0, 14, 900, '#1a1a4c');
      var PC = ['64,100,140', '140,86,60', '92,78,160', '140,118,62', '78,92,142'];
      for (k = 0; k < 9; k++) {
        hv = hash(c * 3.7 + k, r * 5.1); py = 70 + k * 92 + hv * 30; var pd = 8 + Math.floor(hv * 3) * 5;
        pipeH(g, 0, 1500, py, pd + 6, PC[(k + c) % 5]);
        for (q = 0; q < 5; q++) { px = 120 + q * 300 + hv * 140; g.fillStyle = '#b4b8d8'; g.fillRect(px, py - 4, 10, pd + 14); g.fillStyle = 'rgba(4,2,24,0.4)'; g.fillRect(px + 7, py - 4, 3, pd + 14); }
        if (k % 3 === 1) { px = 380 + hv * 700; g.fillStyle = '#e8e6f4'; g.beginPath(); g.arc(px, py - 16, 14, 0, TAU); g.fill(); g.strokeStyle = '#2a2a6a'; g.lineWidth = 2.5; g.beginPath(); g.arc(px, py - 16, 14, 0, TAU); g.stroke(); }
        if (k % 3 === 2) { px = 700 + hv * 500; g.fillStyle = '#2a2a6a'; g.fillRect(px - 3, py - 22, 6, 22); g.fillStyle = '#d04a4a'; g.fillRect(px - 20, py - 27, 40, 6); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(px - 20, py - 27, 40, 1.5); }
        if (k % 2 === 0) { px = 200 + hv * 900; g.fillStyle = '#f2c84b'; g.fillRect(px, py + 1, 64, pd + 4); g.fillStyle = '#1b1030'; g.beginPath(); g.moveTo(px + 42, py + 3); g.lineTo(px + 56, py + (pd + 6) / 2); g.lineTo(px + 42, py + pd + 3); g.fill(); g.fillRect(px + 10, py + (pd + 6) / 2 - 1.5, 34, 3); }
      }
    } else if (bk === 'litho') { // 黃光區：整區琥珀色的燈，一台一台的曝光機（觀察窗、控制面板、三色警示燈、底下的晶圓盒）
      g.fillStyle = 'rgba(255,190,60,0.1)'; g.fillRect(0, 0, 1500, 900);
      seams(g, 0, 0, 1500, 900, 150, 450);
      box(g, 0, 30, 1500, 22, '#3a3050'); for (k = 0; k < 6; k++) lampDown(g, 135 + k * 245, 64, 190, 260, '#ffc84a', 0.1);
      for (k = 0; k < 5; k++) {
        px = 60 + k * 290;
        g.fillStyle = hgrad(g, px, px + 230, '#5a5068', '#2e2842'); g.fillRect(px, 330, 230, 470);
        g.fillStyle = 'rgba(255,240,200,0.35)'; g.fillRect(px, 330, 230, 2.5); g.fillRect(px, 330, 2.5, 470); g.fillStyle = 'rgba(4,2,24,0.5)'; g.fillRect(px + 225, 330, 5, 470);
        g.fillStyle = '#1a1420'; g.fillRect(px + 20, 374, 190, 132); g.fillStyle = '#3a2c18'; g.fillRect(px + 26, 380, 178, 120);
        g.fillStyle = 'rgba(255,255,255,0.2)'; for (q = 0; q < 5; q++) g.fillRect(px + 34 + q * 34, 392, 22, 96);
        g.fillStyle = '#1a1420'; g.fillRect(px + 40, 530, 96, 56); g.fillStyle = '#ffd24a'; g.font = '700 20px ' + MONO; g.fillText('SCN-' + (c * 5 + k + 1), px + 88, 558);
        for (q = 0; q < 6; q++) { g.fillStyle = ['#d04a4a', '#e8e6f4', '#4ac878'][q % 3]; g.fillRect(px + 150 + (q % 3) * 22, 536 + Math.floor(q / 3) * 26, 14, 14); }
        g.fillStyle = '#1a1420'; g.fillRect(px + 12, 594, 20, 46); g.fillStyle = '#d04a4a'; g.fillRect(px + 16, 626, 12, 10); g.fillStyle = '#f2c84b'; g.fillRect(px + 16, 612, 12, 10);
        for (q = 0; q < 3; q++) { box(g, px + 18 + q * 68, 680, 58, 70, '#221c30'); g.fillStyle = 'rgba(255,210,74,0.3)'; g.fillRect(px + 26 + q * 68, 692, 42, 4); g.fillRect(px + 26 + q * 68, 702, 42, 4); g.fillRect(px + 26 + q * 68, 712, 42, 4); }
        box(g, px - 6, 800, 242, 20, '#221c30');
      }
      gSign(g, 1396, 110, 44, '黃光區', '#ffd24a', true);
      for (k = 0; k < 25; k++) { g.fillStyle = 'rgba(4,2,24,0.4)'; g.fillRect(k * 60, 846, 2, 24); }
    } else if (bk === 'amhs') { // 天車走道：天花板的軌道與吊架、牆上的觀察窗（看得到裡面的機台）、欄杆、地上的走道線
      seams(g, 0, 0, 1500, 900, 150, 300);
      for (q = 0; q < 3; q++) {
        py = 90 + q * 270; for (k = 0; k < 8; k++) { g.fillStyle = '#3a3a80'; g.fillRect(87 + k * 190, q ? py - 60 : 0, 6, q ? 60 : py); }
        box(g, 0, py - 6, 1500, 12, '#8088c0'); g.fillStyle = '#2a2a6a'; g.fillRect(0, py + 6, 1500, 4);
      }
      for (k = 0; k < 5; k++) {
        x = 70 + k * 290; box(g, x - 8, 432, 216, 176, '#22246a');
        g.fillStyle = vgrad(g, 440, 600, '#0e1440', '#1c2a66'); rr(g, x, 440, 200, 160, 14); g.fill();
        g.fillStyle = 'rgba(20,30,90,0.9)'; g.fillRect(x + 20, 512, 60, 88); g.fillRect(x + 100, 492, 80, 108); g.fillStyle = k % 2 ? '#ffb04a' : '#b98cff'; g.fillRect(x + 34, 532, 8, 8); g.fillRect(x + 120, 512, 40, 5);
        g.fillStyle = 'rgba(225,230,255,0.14)'; g.beginPath(); g.moveTo(x + 14, 592); g.lineTo(x + 90, 446); g.lineTo(x + 126, 446); g.lineTo(x + 50, 592); g.fill();
      }
      g.fillStyle = hexA('#b0c0ff', 0.22); g.font = '900 104px ' + MONO; g.fillText('BAY ' + (r * 7 + c + 1), 750, 706);
      box(g, 0, 778, 1500, 8, '#8088c0'); g.fillStyle = '#5a5ea0'; for (k = 0; k < 16; k++) g.fillRect(k * 100 + 46, 786, 5, 62);
      stripes(g, 848, 8);
    } else if (bk === 'etch') { // 蝕刻區：一台一台的機台（圓形的反應室觀察窗鎖著一圈螺栓、射頻電源的散熱孔、氣體管路），往上的排氣管
      seams(g, 0, 0, 1500, 900, 150, 450);
      box(g, 0, 30, 1500, 20, '#2a2460');
      for (k = 0; k < 4; k++) {
        px = 70 + k * 360;
        g.fillStyle = hgrad(g, px + 110, px + 180, '#6a68a8', '#2c2a66'); g.fillRect(px + 110, 50, 70, 200); g.fillStyle = 'rgba(4,2,24,0.4)'; for (q = 0; q < 4; q++) g.fillRect(px + 110, 90 + q * 44, 70, 4);
        g.fillStyle = hgrad(g, px, px + 290, '#4a4488', '#221e52'); g.fillRect(px, 250, 290, 590);
        g.fillStyle = 'rgba(230,225,255,0.35)'; g.fillRect(px, 250, 290, 2.5); g.fillRect(px, 250, 2.5, 590); g.fillStyle = 'rgba(4,2,24,0.5)'; g.fillRect(px + 284, 250, 6, 590);
        g.fillStyle = '#b8b8dc'; g.beginPath(); g.arc(px + 145, 400, 98, 0, TAU); g.fill(); g.fillStyle = '#12103a'; g.beginPath(); g.arc(px + 145, 400, 80, 0, TAU); g.fill();
        g.fillStyle = '#3a3878'; for (q = 0; q < 12; q++) { g.beginPath(); g.arc(px + 145 + Math.cos(q * TAU / 12) * 89, 400 + Math.sin(q * TAU / 12) * 89, 5, 0, TAU); g.fill(); }
        g.fillStyle = '#12103a'; g.fillRect(px + 22, 520, 246, 280); g.fillStyle = 'rgba(200,195,240,0.25)'; for (q = 0; q < 6; q++) g.fillRect(px + 30, 540 + q * 44, 230, 6);
        g.fillStyle = '#e8e6f4'; g.font = '700 20px ' + MONO; g.fillText('ETCH-' + (c * 4 + k + 1), px + 145, 284);
        g.strokeStyle = '#c8a040'; g.lineWidth = 3; g.beginPath(); g.moveTo(px + 250, 250); g.lineTo(px + 250, 180); g.lineTo(px + 330, 180); g.moveTo(px + 262, 250); g.lineTo(px + 262, 196); g.lineTo(px + 330, 196); g.stroke();
        box(g, px - 6, 838, 302, 18, '#1a1848');
      }
    } else if (bk === 'vault') { // 出貨區：一格一格的儲位，有的放著晶圓盒（看得到裡面一片一片的晶圓）；中間是存取機的立柱與天車
      for (k = 0; k < 10; k++) for (q = 0; q < 5; q++) {
        hv = hash(c * 6.3 + k, r * 3.3 + q); px = 30 + k * 146; py = 60 + q * 150;
        g.fillStyle = '#0e0c34'; g.fillRect(px, py, 130, 132); g.fillStyle = 'rgba(4,2,24,0.5)'; g.fillRect(px, py, 130, 16);
        g.fillStyle = '#3a3a80'; g.fillRect(px - 8, py + 132, 146, 9); g.fillStyle = 'rgba(225,225,255,0.4)'; g.fillRect(px - 8, py + 132, 146, 2);
        if (hv > 0.45) {
          g.fillStyle = hv > 0.85 ? '#8a7446' : mixHex(zn, '#4a4e96', 0.72); rr(g, px + 18, py + 40, 94, 92, 8); g.fill(); g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(px + 22, py + 42, 86, 3);
          g.fillStyle = 'rgba(8,6,40,0.55)'; g.fillRect(px + 28, py + 60, 74, 50); g.fillStyle = 'rgba(255,255,255,0.18)'; for (i = 0; i < 6; i++) g.fillRect(px + 32, py + 65 + i * 8, 66, 2);
          g.fillStyle = '#2a2a6a'; g.fillRect(px + 48, py + 30, 34, 10);
        }
        g.fillStyle = hv > 0.45 ? '#5aff9a' : '#d04a4a'; g.fillRect(px + 114, py + 6, 7, 7);
      }
      for (k = 0; k <= 10; k++) { g.fillStyle = hgrad(g, k * 146 + 14, k * 146 + 30, '#6a6cb0', '#2a2a6a'); g.fillRect(k * 146 + 14, 30, 16, 810); }
      box(g, 737, 30, 26, 810, '#b4b8d8'); box(g, 687, 370 + ((c + r) % 3) * 150, 126, 40, '#f2c84b');
      stripes(g, 846, 10);
    } else seams(g, 0, 0, 1500, 900, 300, 300);
    // 燈光：中間亮、兩側暗下去，幾道從上面打下來的光；靠近地板再暗一點，最後整張往後推
    gr = g.createLinearGradient(0, 0, 1500, 0); gr.addColorStop(0, 'rgba(5,3,26,0.6)'); gr.addColorStop(0.2, 'rgba(5,3,26,0.1)'); gr.addColorStop(0.5, 'rgba(5,3,26,0)'); gr.addColorStop(0.8, 'rgba(5,3,26,0.1)'); gr.addColorStop(1, 'rgba(5,3,26,0.6)');
    g.fillStyle = gr; g.fillRect(0, 0, 1500, 900);
    g.globalCompositeOperation = 'lighter';
    for (k = 0; k < 3; k++) { x = 330 + k * 420; gr = g.createLinearGradient(x - 190, 0, x + 190, 0); gr.addColorStop(0, hexA(zn, 0)); gr.addColorStop(0.5, hexA(zn, 0.17)); gr.addColorStop(1, hexA(zn, 0)); g.fillStyle = gr; g.fillRect(x - 190, 0, 380, 900); }
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = vgrad(g, 640, 900, 'rgba(5,3,26,0)', 'rgba(5,3,26,0.36)'); g.fillRect(0, 640, 1500, 260);
    g.fillStyle = 'rgba(24,16,90,0.1)'; g.fillRect(0, 0, 1500, 900);
    slabEdge(g, true, true);
  }

  // 每一格後面的牆：底色壓暗，上面是這一區的霓虹佈景（燈管、亮著的窗、直式招牌、舞台燈）
  var SCRC = ['255,196,110', '157,107,255', '255,63,164', '170,190,255']; // 螢幕與舞台燈的顏色（不用青色）
  var EXPO_TXT = ['AI', '晶片', '雲端', '機器人', '量子', '5G', '無人機', '全像'];
  function drawMazeBack(L, cam, time) {
    var CWd = 1500, CHt = 900, b = L.bounds;
    var built0 = backBuilt;
    var c0 = Math.max(0, Math.floor(cam.x / CWd)), c1 = Math.min(Math.round(b.x1 / CWd) - 1, Math.floor((cam.x + W) / CWd));
    var r0 = Math.max(0, Math.floor(-(cam.y + H) / CHt)), r1 = Math.min(Math.round(-b.y0 / CHt) - 1, Math.floor(-cam.y / CHt));
    for (var c = c0; c <= c1; c++) for (var r = r0; r <= r1; r++) {
      var z = L.cells[c + ',' + r]; if (!z) continue;
      var bk = (L.zones[z] && L.zones[z].back) || z, zn = zoneNeon(z);
      var x = c * CWd - cam.x, y = -(r + 1) * CHt - cam.y, k, q, hv, px, py;
      var x0 = Math.max(x, 0), y0 = Math.max(y, 0), x1 = Math.min(x + CWd, W), y1 = Math.min(y + CHt, H);
      if (x1 <= x0 || y1 <= y0) continue;
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
      var city = bk.length === 1; // 戶外的格子：整張預先畫好的街景
      ctx.drawImage(city ? cityBack(bk, c, r) : cityBack(bk, c, r, zn), x, y, CWd, CHt);
      ctx.lineWidth = 2;
      if (city) {
        if (bk === 'C') for (k = 1; k < 10; k += 2) for (q = 1; q < 6; q += 2) { hv = hash(c * 4.1 + k, r * 7.3 + q); if (hv > 0.5) { px = x + k * 150; py = y + q * 150 + 44; if (px > -60 && px < W + 60 && py > -60 && py < H + 60) glow(px, py, 46, '#ffb050', 0.25 * Math.max(0, Math.sin(time * 2.5 + hv * 30))); } }
      } else if (bk === 'office') { // 以下只畫會動的東西（其他都在預先畫好的背景裡）。辦公室：亮著的螢幕
        for (q = 0; q < 3; q++) for (k = 0; k < 9; k++) {
          hv = hash(c * 6.1 + k, r * 4.7 + q); if (hv <= 0.5) continue; px = x + 50 + k * 165; py = y + 250 + q * 300;
          if (px > W || px + 120 < 0 || py < -20 || py > H + 60) continue;
          ctx.fillStyle = 'rgba(' + SCRC[Math.floor(hv * 131) % 4] + ',' + (0.6 + 0.1 * Math.sin(time * 3 + hv * 40)) + ')'; ctx.fillRect(px + 30, py - 52, 60, 40);
          ctx.fillStyle = 'rgba(8,8,40,0.5)'; ctx.fillRect(px + 36, py - 44, 34, 3); ctx.fillRect(px + 36, py - 36, 46, 3); ctx.fillRect(px + 36, py - 28, 26, 3);
        }
      } else if (bk === 'shaft') { // 電梯井：一閃一閃的警示燈
        for (k = 0; k < 4; k++) for (q = 0; q < 5; q++) { hv = hash(c * 2.3 + k * 1.9, r * 3.7 + q); if (hv > 0.55) { px = x + 193 + k * 380; py = y + q * 180 + 40; if (px > -30 && px < W + 30 && py > -30 && py < H + 30) { var la = Math.max(0, Math.sin(time * 3 + hv * 30)); ctx.fillStyle = 'rgba(255,170,90,' + (0.25 + 0.75 * la) + ')'; ctx.fillRect(px - 5, py - 6, 10, 10); glow(px, py, 30, '#ff8a3c', 0.15 + 0.5 * la); } } }
      } else if (bk === 'server') { // 機房：小燈一閃一閃
        for (k = 0; k < 9; k++) {
          q = x + 40 + k * 162; if (q > W + 10 || q + 120 < -10) continue;
          for (hv = 0; hv < 18; hv++) {
            py = y + 80 + hv * 42; if (py < -10 || py > H + 10) continue;
            var lh = hash(c * 9.3 + k * 1.7, r * 2.1 + hv);
            if (lh > 0.4) { ctx.fillStyle = Math.sin(time * (1.5 + lh * 4) + lh * 40) > 0 ? (lh > 0.85 ? 'rgba(255,63,164,0.9)' : 'rgba(120,255,190,0.85)') : 'rgba(110,255,200,0.14)'; ctx.fillRect(q + 12 + lh * 60, py + 6, 5, 4); ctx.fillRect(q + 24 + lh * 60, py + 6, 5, 4); }
          }
        }
      } else if (bk === 'util') { // 廠務管廊：壓力錶的指針
        ctx.strokeStyle = '#d04a4a'; ctx.lineWidth = 2;
        for (k = 1; k < 9; k += 3) { hv = hash(c * 3.7 + k, r * 5.1); py = y + 70 + k * 92 + hv * 30; px = x + 380 + hv * 700; if (py > H + 20 || py < -30 || px < -20 || px > W + 20) continue; ctx.beginPath(); ctx.moveTo(px, py - 16); ctx.lineTo(px + Math.cos(time * 0.7 + hv * 9) * 10, py - 16 + Math.sin(time * 0.7 + hv * 9) * 10); ctx.stroke(); }
      } else if (bk === 'litho') { // 黃光區：機台觀察窗裡的光、運轉中的綠燈
        for (k = 0; k < 5; k++) {
          px = x + 60 + k * 290; if (px > W + 10 || px + 230 < -10) continue;
          ctx.fillStyle = 'rgba(255,200,70,' + (0.3 + 0.12 * Math.sin(time * 1.3 + k * 2 + c)) + ')'; ctx.fillRect(px + 26, y + 380, 178, 120);
          ctx.fillStyle = (Math.sin(time * 2 + k * 1.7) > 0 ? 'rgba(110,255,170,0.95)' : 'rgba(110,255,170,0.2)'); ctx.fillRect(px + 16, y + 598, 12, 10);
        }
      } else if (bk === 'amhs') { // 天車走道：沿著軌道跑的搬運盒
        for (q = 0; q < 3; q++) for (k = 0; k < 4; k++) {
          hv = hash(c * 5.3 + k, r * 2.9 + q); px = x + ((k * 420 + hv * 300 + time * (18 + q * 9) * (q % 2 ? -1 : 1)) % 1600 + 1600) % 1600 - 60; py = y + 96 + q * 270;
          if (px < -80 || px > W + 20) continue;
          ctx.fillStyle = '#3a3a80'; ctx.fillRect(px + 24, py, 8, 14); ctx.fillStyle = '#1c1c58'; rr(ctx, px, py + 14, 56, 44, 5); ctx.fill();
          ctx.fillStyle = 'rgba(200,210,255,0.3)'; ctx.fillRect(px + 6, py + 22, 44, 12); ctx.fillStyle = 'rgba(225,225,255,0.4)'; ctx.fillRect(px + 2, py + 14, 52, 2);
          ctx.fillStyle = k % 2 ? '#ffb04a' : '#5aff9a'; ctx.fillRect(px + 44, py + 44, 6, 6);
        }
      } else if (bk === 'etch') { // 蝕刻區：反應室裡電漿的光
        for (k = 0; k < 4; k++) {
          px = x + 70 + k * 360; hv = hash(c * 4.1 + k, r * 6.7); var prg = k % 2 ? '255,63,164' : '157,107,255';
          if (px > W + 10 || px + 290 < -10) continue;
          var pg = 0.45 + 0.25 * Math.sin(time * (2.2 + hv * 2) + hv * 30) + 0.1 * Math.sin(time * 17 + k);
          ctx.fillStyle = 'rgba(' + prg + ',' + (0.5 * pg + 0.12) + ')'; ctx.beginPath(); ctx.arc(px + 145, y + 400, 78, 0, TAU); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,' + (0.3 * pg) + ')'; ctx.beginPath(); ctx.arc(px + 145, y + 400, 34, 0, TAU); ctx.fill();
          if (px + 145 > -120 && px + 145 < W + 120) glow(px + 145, y + 400, 150, 'rgb(' + prg + ')', 0.2 * pg);
        }
      } else if (bk === 'truss') { // 燈光桁架：吊著的舞台燈各打各的顏色
        for (q = 0; q < 2; q++) for (k = 0; k < 6; k++) {
          hv = hash(c * 3.9 + k, r * 6.1 + q); px = x + 150 + k * 240 + hv * 60; py = y + 160 + q * 420;
          if (px < -420 || px > W + 420) continue;
          var rgb = SCRC[(k + q + c) % 4];
          ctx.fillStyle = 'rgba(' + rgb + ',0.95)'; ctx.fillRect(px - 10, py + 28, 20, 4);
          cone(px, py + 30, Math.PI / 2 + Math.sin(time * (0.35 + hv * 0.3) + hv * 20) * 0.38, 380, 0.17, rgb, 0.22);
        }
      } else if (bk === 'led') { // LED 牆的背面：一塊一塊的面板輪流透出光
        for (k = 0; k < 12; k++) {
          px = x + k * 125; if (px > W || px + 125 < 0) continue;
          for (q = 0; q < 6; q++) {
            hv = hash(c * 3.3 + k, r * 5.9 + q); var ph = Math.sin(time * 0.9 + k * 0.55 + q * 0.8 + hv * 3);
            if (ph <= 0) continue;
            ctx.fillStyle = 'rgba(' + SCRC[(k + q * 2 + Math.floor(time * 0.5 + hv * 4)) % 4] + ',' + (0.14 * ph) + ')'; ctx.fillRect(px + 3, y + q * 150 + 3, 119, 144);
          }
        }
      } else if (bk === 'stage') { // 主舞台：來回掃的舞台燈、正中央的全像標誌
        for (k = 0; k < 5; k++) { hv = hash(c * 2.9 + k, r * 4.3); px = x + 150 + k * 300; cone(px, y + 40, Math.PI / 2 + Math.sin(time * (0.4 + hv * 0.4) + hv * 20) * 0.5, 800, 0.11, SCRC[(k + c) % 4], 0.22); }
        ctx.fillStyle = 'rgba(235,220,255,' + (0.62 + 0.08 * Math.sin(time * 2)) + ')'; ctx.font = '400 190px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(L.ch === 6 ? '靈犀' : '巨塔', x + 750, y + 420);
        ctx.fillStyle = 'rgba(255,225,150,0.85)'; ctx.font = '700 26px ' + MONO; ctx.fillText(L.ch === 6 ? 'LINGXI  ·  IPO  09:00' : 'GT TECH  ·  AI LAUNCH  09:00', x + 750, y + 560);
        ctx.fillStyle = 'rgba(8,8,40,0.2)'; for (q = 0; q < 40; q++) ctx.fillRect(x + 380, y + 300 + q * 7 + ((time * 10) % 7), 740, 2);
      }
      ctx.restore();
    }
    // 快要走到的格子先畫好。一格背景要畫十幾毫秒，走進新區域那一刻如果同時要畫兩三張就會卡一下；
    // 所以畫面外圍一圈（約一秒多的路程）裡還沒畫的格子，趁現在一格畫面畫一張，等真的走到時已經備好。
    if (backBuilt === built0) {
      var PM = 440, mc = Math.round(b.x1 / CWd) - 1, mr = Math.round(-b.y0 / CHt) - 1, pz, pbk, pzn, pcv, pc, pr;
      var pc0 = Math.max(0, Math.floor((cam.x - PM) / CWd)), pc1 = Math.min(mc, Math.floor((cam.x + W + PM) / CWd));
      var pr0 = Math.max(0, Math.floor(-(cam.y + H + PM) / CHt)), pr1 = Math.min(mr, Math.floor(-(cam.y - PM) / CHt));
      pre: for (pc = pc0; pc <= pc1; pc++) for (pr = pr0; pr <= pr1; pr++) {
        if (pc >= c0 && pc <= c1 && pr >= r0 && pr <= r1) continue;
        pz = L.cells[pc + ',' + pr]; if (!pz) continue;
        pbk = (L.zones[pz] && L.zones[pz].back) || pz; pzn = pbk.length === 1 ? undefined : zoneNeon(pz);
        pcv = backCache[cityKey(pbk, pc, pr, pzn)];
        if (pcv && !pcv.part) { pcv.t = ++backStamp; continue; } // 已經備好的：記成正在用，免得還沒走到就被淘汰
        if (!pcv) pcv = backSlot(cityKey(pbk, pc, pr, pzn), cityPaint(pbk, pc, pr, pzn));
        pcv.t = ++backStamp; backStep(pcv, false); // 一格畫面只畫一段
        ctx.globalAlpha = 0.004; ctx.drawImage(pcv.cv, 0, 0, 2, 2, 0, 0, 2, 2); ctx.globalAlpha = 1; // 讓顯示卡現在就處理這一段（幾乎透明的兩個像素，看不出來）
        break pre;
      }
    }
  }

  // 往下走的箭頭是路標、不是背景：背景壓暗之後才畫，才不會跟著變暗
  function drawDownArrows(L, cam, time) {
    var CWd = 1500, CHt = 900, k, q, px;
    if (L.ch < 4) return;
    var c0 = Math.floor(cam.x / CWd), c1 = Math.floor((cam.x + W) / CWd), r0 = Math.floor(-(cam.y + H) / CHt), r1 = Math.floor(-cam.y / CHt);
    for (var c = c0; c <= c1; c++) for (var r = r0; r <= r1; r++) {
      if (!L.cells[c + ',' + r]) continue;
      var x = c * CWd - cam.x, y = -(r + 1) * CHt - cam.y;
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, CWd, CHt); ctx.clip();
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
  // 背景退到後面去：先整片乘暗（越亮的窗戶、店面、招牌壓得越多），再蓋一層薄薄的夜色把對比收小。
  // 之後才畫平台、機關、訊號點和主角，所以畫面上最亮的東西一定是跟路線有關的。標題畫面（fx.show）不壓。
  function veil() {
    var d = FXO.dim; if (!d) return;
    ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = d[0]; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = d[1]; ctx.fillRect(0, 0, W, H);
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
    // 維修平台後面也要有一面牆給它鎖（附近沒有樓的才補）
    var lg = (L.oneways || []).filter(function (o) { return o.skin === 'ledge'; }).sort(function (a, b) { return a.x - b.x; }), cur2 = null;
    lg.forEach(function (o, oi) {
      for (var q = 0; q < slabs.length; q++) if (!slabs[q].lg && slabs[q].x <= o.x - 16 && slabs[q].x + slabs[q].w >= o.x + o.w + 16 && slabs[q].top < o.y - 80) return;
      if (cur2 && o.x - (cur2.x + cur2.w) < 150) { cur2.w = Math.max(cur2.w, o.x + o.w + 50 - cur2.x); cur2.top = Math.min(cur2.top, o.y - 170); }
      else { cur2 = { x: o.x - 50, w: o.w + 100, top: o.y - 170 - hash(oi, 3) * 60, seed: 500 + oi, lg: true }; slabs.push(cur2); }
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
        if (x + 11 + c * PW > W + 30 || x + 11 + c * PW < -70) continue;
        blitWin(winSprite('s', 37, 44, Math.floor(hv * 16), 0.9, 4), x + 11 + c * PW, y + 16 + r * PH, 0.5);
      }
      // 側邊的陰影與女兒牆
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x, y0, 6, hgt);
      ctx.fillStyle = 'rgba(190,170,255,0.06)'; ctx.fillRect(x + o.w - 3, y0, 3, hgt);
      if (y > -12) { ctx.fillStyle = '#211a52'; ctx.fillRect(x - 3, y, o.w + 6, 9); ctx.fillStyle = 'rgba(190,170,255,0.2)'; ctx.fillRect(x - 3, y, o.w + 6, 1.5); }
      if (y > -90 && o.w > 150) { // 樓頂的水塔剪影
        var wtx = x + 20 + hash(o.seed, 7) * (o.w - 90); ctx.fillStyle = '#1a1446'; ctx.fillRect(wtx + 5, y - 14, 4, 14); ctx.fillRect(wtx + 37, y - 14, 4, 14); ctx.fillRect(wtx, y - 56, 46, 42);
        ctx.fillStyle = 'rgba(190,170,255,0.16)'; ctx.fillRect(wtx, y - 56, 46, 2); ctx.fillRect(wtx + 6, y - 56, 5, 42);
      }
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
    } else if (o.skin === 'ledge') { // 鎖在外牆上的維修平台：鋼格板、兩支斜撐；冷氣室外機吊在平台底下，不是給人踩的
      var sg = ctx.createLinearGradient(0, y + 12, 0, y + 74); sg.addColorStop(0, 'rgba(4,2,26,0.5)'); sg.addColorStop(1, 'rgba(4,2,26,0)');
      ctx.fillStyle = sg; ctx.fillRect(x + 8, y + 12, w, 62);
      ctx.strokeStyle = '#3c456e'; ctx.lineWidth = 4; ctx.lineCap = 'butt'; ctx.beginPath();
      ctx.moveTo(x + 9, y + 10); ctx.lineTo(x + 9, y + 58); ctx.lineTo(x + 44, y + 12); ctx.moveTo(x + w - 9, y + 10); ctx.lineTo(x + w - 9, y + 58); ctx.lineTo(x + w - 44, y + 12); ctx.stroke();
      ctx.fillStyle = '#8f98b8'; ctx.fillRect(x + 6, y + 54, 6, 6); ctx.fillRect(x + w - 12, y + 54, 6, 6);
      var nu = w >= 150 ? 2 : 1;
      for (var u = 0; u < nu; u++) {
        var ux = x + w / 2 - (nu * 46 + (nu - 1) * 8) / 2 + u * 54;
        ctx.fillStyle = '#39406a'; ctx.fillRect(ux + 8, y + 11, 3, 8); ctx.fillRect(ux + 35, y + 11, 3, 8);
        ctx.fillStyle = '#6a7398'; rr(ctx, ux, y + 18, 46, 30, 3); ctx.fill(); ctx.fillStyle = '#4a5278'; ctx.fillRect(ux, y + 42, 46, 6);
        ctx.fillStyle = '#232a50'; ctx.beginPath(); ctx.arc(ux + 16, y + 31, 9, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#8089ac'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(ux + 16, y + 31, 5, 0, TAU); ctx.stroke();
        ctx.fillStyle = '#343c64'; for (var lv = 0; lv < 3; lv++) ctx.fillRect(ux + 30, y + 24 + lv * 6, 11, 2.5);
      }
      ctx.fillStyle = '#56607e'; ctx.fillRect(x, y, w, 12);
      ctx.fillStyle = 'rgba(12,14,40,0.45)'; for (var gx2 = x + 5; gx2 < x + w - 4; gx2 += 7) ctx.fillRect(gx2, y + 5, 3, 5);
      ctx.fillStyle = '#f2c84b'; ctx.fillRect(x, y + 3, 5, 9); ctx.fillRect(x + w - 5, y + 3, 5, 9);
      ctx.fillStyle = '#e6ecfa'; ctx.fillRect(x - 1, y, w + 2, 4);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 1, y, w - 2, 2.5);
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
      ctx.font = '400 19px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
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
      ctx.fillStyle = E; ctx.font = '400 17px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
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
      ctx.fillStyle = E; ctx.font = '400 19px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(SIGN_CH[i % SIGN_CH.length], 0, 1.5);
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
      ctx.fillStyle = E; ctx.font = '400 15px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('安', 0, 2.5);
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
      ctx.fillStyle = lit ? '#f4ffff' : E; ctx.font = '400 16px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('犀', 0, 1.5);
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
    ctx.fillStyle = '#ffffff'; ctx.font = '400 ' + Math.round(h * 0.27) + 'px ' + SERIF; ctx.fillText('黎明創業大賽', x + 24, y + h * 0.3);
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
      if (h.skin === 'flood') { // 颱風夜的積水：一樓是整條巷子淹起來；樓上是樓板上薄薄一層水，吹斷的電線掉在裡面漏電
        if (y > H + 40 || y < -80) return;
        var f0 = Math.max(x, -20), f1 = Math.min(x + h.w, W + 20), gnd = Math.round(-(h.y + 52) / 900) <= 0, wt = gnd ? y + 3 : y + 13, wd = gnd ? 53 : 10, rk, wk;
        var wg = ctx.createLinearGradient(0, wt, 0, wt + wd);
        if (gnd) { wg.addColorStop(0, 'rgba(64,104,200,0.8)'); wg.addColorStop(0.25, 'rgba(34,50,140,0.9)'); wg.addColorStop(1, 'rgba(10,10,54,0.97)'); }
        else { wg.addColorStop(0, 'rgba(120,150,235,0.55)'); wg.addColorStop(1, 'rgba(24,24,90,0.9)'); }
        ctx.fillStyle = wg; ctx.fillRect(f0, wt, f1 - f0, wd);
        ctx.save(); ctx.beginPath(); ctx.rect(f0, wt, f1 - f0, wd); ctx.clip(); // 招牌的光映在水面上，拉成一條一條晃動的色帶
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = gnd ? 0.5 : 0.6;
        for (rk = Math.floor((f0 + cam.x) / 150); rk * 150 - cam.x < f1 + 80; rk++) {
          var rx = rk * 150 - cam.x + hash(rk, 3) * 90 + Math.sin(time * 1.3 + rk) * 4;
          ctx.drawImage(glowSprite(BGN[Math.floor(hash(rk, 5) * BGN.length)]), rx - 26, wt - (gnd ? 34 : 20), 52, gnd ? 150 : 46);
        }
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(235,245,255,0.5)';
        for (rk = Math.floor((f0 + cam.x) / 46); rk * 46 - cam.x < f1; rk++) { var gy = wt + 3 + hash(rk, 9) * (wd - 6), gl = 8 + 22 * Math.abs(Math.sin(time * (0.8 + hash(rk, 11)) + rk)); ctx.fillRect(rk * 46 - cam.x + hash(rk, 7) * 30 - gl / 2, gy, gl, 1.5); }
        ctx.restore();
        ctx.lineCap = 'round'; var rs2 = ringSprite(); // 雨打在水面上的漣漪
        for (rk = Math.floor((f0 + cam.x) / 70); rk * 70 - cam.x < f1; rk++) {
          var rp = (time * 1.9 + hash(rk, 21)) % 1, rpx = rk * 70 - cam.x + hash(rk, Math.floor(time * 1.9 + hash(rk, 21))) * 60;
          var rrx = 3 + 9 * rp, rry = 1 + 1.8 * rp; ctx.globalAlpha = 0.5 * (1 - rp); ctx.drawImage(rs2, rpx - rrx * 1.2, wt + 2 - rry * 1.6, rrx * 2.4, rry * 3.2);
        }
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(190,215,255,0.55)'; ctx.lineWidth = 1.6; ctx.beginPath(); // 水面的亮線
        for (var fx2 = Math.floor(f0 / 24) * 24; fx2 <= f1 + 24; fx2 += 24) { var fy = wt + Math.sin((fx2 + cam.x) * 0.05 + time * 3) * (gnd ? 2.5 : 1.2); if (fx2 === Math.floor(f0 / 24) * 24) ctx.moveTo(fx2, fy); else ctx.lineTo(fx2, fy); }
        ctx.stroke();
        ctx.strokeStyle = '#150c2c'; ctx.lineWidth = 4; ctx.beginPath(); // 掉在水裡的電線
        for (fx2 = Math.floor(f0 / 30) * 30; fx2 <= f1 + 30; fx2 += 30) { fy = wt + 4 + Math.sin((fx2 + cam.x) * 0.021) * 3; if (fx2 === Math.floor(f0 / 30) * 30) ctx.moveTo(fx2, fy); else ctx.lineTo(fx2, fy); }
        ctx.stroke();
        for (wk = Math.ceil((x + 90 + cam.x) / 430); wk * 430 - cam.x < x + h.w - 60; wk++) { // 「有電勿近」的警告牌
          var wpx = wk * 430 - cam.x; if (wpx < -30 || wpx > W + 30) continue;
          ctx.fillStyle = '#2a2050'; ctx.fillRect(wpx - 1.5, wt - 6, 3, 12);
          ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.moveTo(wpx, wt - 34); ctx.lineTo(wpx + 15, wt - 8); ctx.lineTo(wpx - 15, wt - 8); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#1b1030'; ctx.beginPath(); ctx.moveTo(wpx + 2.5, wt - 28); ctx.lineTo(wpx - 4.5, wt - 18); ctx.lineTo(wpx, wt - 18); ctx.lineTo(wpx - 2.5, wt - 11); ctx.lineTo(wpx + 4.5, wt - 21); ctx.lineTo(wpx, wt - 21); ctx.closePath(); ctx.fill();
          var wsx = wpx + 40 + hash(fl, wk) * 120; bolt(wsx, wt + 2, wsx + 70, wt + 4, fl + wk, 6, 1.6, '#ffe9a8'); glow(wsx + 35, wt + 2, 46, '#ff6a3a', 0.3);
        }
        for (var fk2 = 0; fk2 < 2; fk2++) { var fs = f0 + hash(fl + fk2 * 5.1, i) * Math.max(10, f1 - f0 - 110); bolt(fs, wt + 2, fs + 100, wt + 4, fl + i + fk2, 6, 1.6, '#ffe9a8'); }
        glow((f0 + f1) / 2, wt + 6, Math.min(520, (f1 - f0) * 0.5), '#ff4b3a', 0.12);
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
      ctx.fillStyle = '#dfeaff'; n += 6;
      for (k = 0; k < n; k++) {
        ph = (hash(k, i + 0.3) + time * sp * (0.7 + hash(k, 9) * 0.6)) % 1; len = 40 + hash(k, 4) * 60;
        sx = x + (dir > 0 ? ph : 1 - ph) * (w.w + len) - (dir > 0 ? len : 0); sy = y + hash(k, i + 2.7) * w.h + Math.sin(time * 5 + k) * 3;
        if (sy < y0 || sy > y1) continue;
        var ex0 = Math.max(x0, Math.min(sx, sx + len * dir)), ex1 = Math.min(x1, Math.max(sx, sx + len * dir)); if (ex1 <= ex0) continue;
        ctx.globalAlpha = a * 0.8 * Math.sin(ph * Math.PI); ctx.fillRect(ex0, sy - 1.3, ex1 - ex0, 2.6);
      }
    } else { // 往上吹的風（上升氣流、滑翔）
      var up = w.fall ? 0.35 : 1.5;
      ctx.fillStyle = 'rgba(120,225,255,' + (w.fall ? 0.03 : 0.06) * a + ')'; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      ctx.fillStyle = '#9ff2ff'; var lw2 = w.fall ? 1.6 : 2.4;
      for (k = 0; k < n; k++) {
        ph = (hash(k, i + 0.3) + time * up * (0.7 + hash(k, 9) * 0.6)) % 1; len = w.fall ? 22 + hash(k, 4) * 20 : 50 + hash(k, 4) * 70;
        sx = x + hash(k, i + 2.7) * w.w + Math.sin(time * 3 + k) * 4; sy = y + w.h - ph * (w.h + len);
        if (sx < x0 || sx > x1) continue;
        var ey0 = Math.max(y0, sy), ey1 = Math.min(y1, sy + len); if (ey1 <= ey0) continue;
        ctx.globalAlpha = a * (w.fall ? 0.4 : 0.75) * Math.sin(ph * Math.PI); ctx.fillRect(sx - lw2 / 2, ey0, lw2, ey1 - ey0);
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
    ctx.fillStyle = mark; ctx.font = '400 ' + Math.round(s * 0.95) + 'px ' + SERIF; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('犀', 0, 1);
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
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(8,6,40,0.7)'; ctx.lineWidth = w + 2.6; // 深色的描邊：背景不管亮還是暗，手腳都看得清楚
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    _p.x = x2; _p.y = y2;
  }
  function drawPlayer(p, an, cam, time) {
    var x = p.x - cam.x, y = p.y - cam.y;
    glow(x, y - 30, 64, '#cfeeff', 0.3); // 身後一圈柔光，把人從背景裡拉出來
    if (p.ground) { ctx.fillStyle = 'rgba(4,2,26,0.5)'; ctx.beginPath(); ctx.ellipse(x, y + 1.5, 18, 4, 0, 0, TAU); ctx.fill(); }
    ctx.save(); ctx.translate(x, y); ctx.scale(an.face * an.sx, an.sy);
    if (an.rot) { ctx.translate(0, -27); ctx.rotate(an.rot); ctx.translate(0, 27); }
    var tk = an.tuck || 0;
    var run = p.ground && Math.abs(p.vx) > 40, ph = an.phase, lean = 0, la1, la2, lb1, lb2, aa1, aa2, ab1, ab2, bobY = 0;
    var SUIT = '#f2f5ff', PANTS = '#27337a'; // 白襯衫、深色西裝褲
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
    limb(shX - 1, shY + 2, ab1, 10, ab2, 10, 5, '#b9c3ec');
    limb(-1.5, hipY, lb1, 13, lb2, 12, 6.5, '#1a2360'); ctx.fillStyle = '#c9d6ee'; rr(ctx, _p.x - 4, _p.y - 3, 11, 5.5, 2.5); ctx.fill();
    // 後背包（筆電包）
    ctx.save(); ctx.translate(shX * 0.5, 0); ctx.rotate(lean * 0.7);
    ctx.fillStyle = '#1b2260'; rr(ctx, -13, shY - 1, 9, 19, 3); ctx.fill();
    ctx.fillStyle = COL.node; ctx.fillRect(-11, shY + 6, 3, 3);
    // 身體
    ctx.fillStyle = 'rgba(8,6,40,0.7)'; rr(ctx, -8.3, shY - 4.3, 16.6, 27.6, 6); ctx.fill();
    ctx.fillStyle = SUIT; rr(ctx, -7, shY - 3, 14, 25, 5); ctx.fill();
    ctx.fillStyle = 'rgba(120,135,215,0.5)'; rr(ctx, -7, shY - 3, 5, 25, 4); ctx.fill(); // 背光的那一側
    ctx.fillStyle = PANTS; ctx.fillRect(-7, shY + 17, 14, 5); ctx.fillStyle = '#0e1440'; ctx.fillRect(-7, shY + 16, 14, 2);
    // 領帶（向後飄）
    var fl = run || !p.ground ? Math.sin(time * 16) * 2.5 : 0, tb = run || !p.ground ? -9 : 0;
    ctx.strokeStyle = COL.seal; ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(6, shY - 1); ctx.quadraticCurveTo(6 + tb * 0.4, shY + 6, 5 + tb, shY + 11 + fl); ctx.stroke();
    ctx.restore();
    // 前腳
    limb(1.5, hipY, la1, 13, la2, 12, 6.5, PANTS); ctx.fillStyle = '#f4f8ff'; rr(ctx, _p.x - 4, _p.y - 3, 11, 5.5, 2.5); ctx.fill(); ctx.fillStyle = COL.node; ctx.fillRect(_p.x - 3, _p.y + 1.5, 9, 1.5);
    // 頭
    ctx.fillStyle = 'rgba(8,6,40,0.7)'; ctx.beginPath(); ctx.arc(hdX, hdY, 9.9, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f6d2b0'; ctx.beginPath(); ctx.arc(hdX, hdY, 8.6, 0, TAU); ctx.fill();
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
  // ---------- 近景：比主角還靠近鏡頭的黑色剪影，把畫面分成前、中、後三層 ----------
  function drawFore(L, cam) {
    if (!layers.fg || !FXO.fore) return;
    if (!L.maze) { // 第一章：頭頂垂下來的電線、貼著底邊的屋頂雜物
      ctx.strokeStyle = 'rgba(8,5,30,0.85)'; ctx.lineWidth = 2.2; ctx.lineCap = 'butt'; ctx.beginPath();
      var sp = 620, o = ((cam.x * 1.3) % sp + sp) % sp, k, x0;
      for (k = 0; k * sp - o < W; k++) { x0 = k * sp - o; ctx.moveTo(x0, -6); ctx.quadraticCurveTo(x0 + sp / 2, 70, x0 + sp, -6); ctx.moveTo(x0, -16); ctx.quadraticCurveTo(x0 + sp / 2, 40, x0 + sp, -16); }
      ctx.stroke();
      tile(layers.fg, cam.x * 1.5, H - 146, 1);
      return;
    }
    var z = L.cells[Math.floor((cam.x + W / 2) / 1500) + ',' + Math.floor(-(cam.y + H / 2) / 900)];
    var bk = z ? ((L.zones[z] && L.zones[z].back) || z) : 'A', img = bk.length === 1 ? layers.fo : layers.fi;
    var oy = ((cam.y * 1.35) % 900 + 900) % 900, sx = Math.sin(cam.x * 0.0035) * 22;
    var sg = ctx.createLinearGradient(0, 0, 200, 0); sg.addColorStop(0, 'rgba(5,3,24,0.62)'); sg.addColorStop(1, 'rgba(5,3,24,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, 0, 200, H);
    ctx.drawImage(img, -54 + sx, -oy); ctx.drawImage(img, -54 + sx, 900 - oy);
    ctx.save(); ctx.translate(W, 0); ctx.scale(-1, 1);
    ctx.fillStyle = sg; ctx.fillRect(0, 0, 200, H);
    oy = (oy + 430) % 900;
    ctx.drawImage(img, -54 - sx, -oy); ctx.drawImage(img, -54 - sx, 900 - oy);
    ctx.restore();
  }

  // 特效自動升降：跟不上就關掉一級特效（2 全開 → 1 關光暈 → 0 再關顆粒、光斑、色調、全像），
  // 過一陣子再試著開回來。試了還是跟不上就再關、下次隔更久；連續四次都失敗就不再自己試，等玩家切回這個分頁時才再試一次。
  var _pt = 0, _acc = 0, _n = 0, _lvl = 2, _bad = 0, _upAt = 0, _wait = 0, _trial = 0, _fails = 0;
  function paceNow() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }
  function fxStep(up) { // 升或降一級，只動這一級管的開關
    if (up) { _lvl++; if (_lvl === 2) FXO.bloom = true; else FXO.grain = FXO.bokeh = FXO.tint = FXO.holo = true; }
    else { _lvl--; if (_lvl === 1) FXO.bloom = false; else FXO.grain = FXO.bokeh = FXO.tint = FXO.holo = false; }
    _acc = 0; _n = 0; _bad = 0;
  }
  function pace() {
    var now = paceNow(), dt = now - _pt, base = FXO.retry || 20000; _pt = now;
    if (!POST || dt > 200 || dt < 4 || FXO.noauto) return; // 停頓、切換分頁、測試時連續快轉的格都不算
    if (warmOn) { _acc = 0; _n = 0; _bad = 0; return; } // 開場暖機（準備字型、字圖）還在做：這幾秒慢不代表裝置跑不動
    if (_lvl < 2 && !_trial && now >= _upAt) { fxStep(true); _trial = 1; return; } // 時間到：開回一級試試看
    if (_lvl === 0) return; // 已經關到底，沒有東西可以再關，等下次嘗試
    if (dt > 25) _acc++; // 以每秒 60 格為準，超過 25 毫秒就是掉了一拍
    _n++;
    if (_n < 120) return;
    if (_acc > 36) { // 連續兩輪（約四秒）都跟不上才降級：只卡一下（剛進關卡、切回分頁）不算
      if (++_bad >= 2) {
        fxStep(false);
        if (_trial) { _trial = 0; _fails++; _wait = Math.min((_wait || base) * 2, base * 16); } else if (!_wait) _wait = base;
        _upAt = _fails >= 4 ? Infinity : now + _wait;
      }
    } else {
      _bad = 0;
      if (_trial && ++_trial > 4) { // 開回來之後連續四輪（約八秒）都順：算恢復成功，很快再試下一級
        _trial = 0; _fails = 0; _wait = base;
        if (_lvl < 2) _upAt = now + base * 0.3;
      }
    }
    _acc = 0; _n = 0;
  }
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    _acc = 0; _n = 0; _bad = 0; // 切回來：重新算，並且早一點給一次恢復的機會（就算之前已經放棄嘗試）
    if (_lvl < 2 && !_trial) _upAt = Math.min(_upAt, paceNow() + 2000);
  });
  function world(g, cam, fx, time) {
    pace();
    var L = g.level, prog = L.maze ? clamp(g.cp / Math.max(1, L.cps.length - 1), 0, 1) : clamp(g.p.x / L.width, 0, 1), i;
    if (fx.progShown != null) prog = fx.progShown;
    curL = L; curG = g; curT = time; curFx = fx;
    if (warmL !== L) { warmL = L; warmLevel(L); }
    drawSky(cam, prog, time, fx.baseY, L.rain);
    if (L.maze) drawMazeBack(L, cam, time); else drawSlabs(L, cam);
    if (!fx.show) veil();
    if (L.maze) { drawDownArrows(L, cam, time); drawHoleArrows(L, cam, time); }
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
    bloom();
    // 巷弄霧氣與暗角
    var mist = ctx.createLinearGradient(0, H - 230, 0, H);
    mist.addColorStop(0, 'rgba(30,12,64,0)'); mist.addColorStop(1, L.maze ? 'rgba(20,12,50,0.2)' : 'rgba(34,12,66,0.82)');
    ctx.fillStyle = mist; ctx.fillRect(0, H - 230, W, 230);
    drawFore(L, cam);
    if (POST && FXO.bokeh) drawBokeh(cam, time);
    var vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(3,4,18,0.55)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    if (POST) {
      if (FXO.tint) { glow(0, 0, H * 0.95, '#ff2f9a', 0.08); glow(W, H, H * 0.95, '#ff9a3c', 0.06); } // 左上偏洋紅、右下偏琥珀
      if (FXO.grain && grainPat) { ctx.fillStyle = grainPat; ctx.fillRect(0, 0, W, H); }
    }
    if (fx.flash > 0) { ctx.fillStyle = 'rgba(' + (fx.flashCol || '255,255,255') + ',' + fx.flash * 0.35 + ')'; ctx.fillRect(0, 0, W, H); }
  }

  function loadFonts() {
    if (typeof document === 'undefined' || !document.fonts || !document.fonts.load || typeof Promise === 'undefined') return;
    var all = SIGNS.concat(SIGN_FAR, SIGN_CH, SIGN2, SIGN3, SIGN4, SIGN5, SIGN6, EXPO_TXT, SHOT_TXT).join('') + '翻身巨塔靈犀黎明創業大賽出口安號攤位報名截止現在時間終點發研部交易室黃光區洗施海景頂樓吧之科技來館0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ:.-' + WARM_DISP;
    var signAll = all;
    for (var li = 1; li <= 9; li++) if (typeof window !== 'undefined' && window['Level' + li] && typeof window['Level' + li] === 'object') all += levelText(window['Level' + li]); // 六個章節的區域名稱也一起
    var lat = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ:.-/·▲→';
    function again() {
      backCache = {}; backN = 0; if (ctx) buildLayers();
      spriteChars = signAll; queueSprites();
      warm('400 ' + QPX + 'px ' + DISP, all + lat); warm('500 ' + QPX + 'px "Noto Sans TC"', all + lat);
      warm('700 ' + QPX + 'px "Noto Sans TC"', WARM_SANS + lat); warm('900 ' + QPX + 'px "Noto Sans TC"', WARM_SANS + lat);
    }
    Promise.all([document.fonts.load('400 24px ' + DISP, all), document.fonts.load('700 24px "Chakra Petch"', lat), document.fonts.load('700 24px "Noto Sans TC"', WARM_SANS), document.fonts.load('900 24px "Noto Sans TC"', WARM_SANS)]).then(again, again);
    // 之後才補載進來的字：只有背景會用到的那幾種才需要把背景重畫（對話用的字不必，重畫一次要好幾十毫秒）
    if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', function (e) {
      var ff = e && e.fontfaces, i, hit = !ff || !ff.length, fm;
      for (i = 0; ff && i < ff.length; i++) { fm = String(ff[i].family).replace(/["']/g, ''); if (!(fm === 'Noto Sans TC' && (parseInt(ff[i].weight, 10) || 400) < 600)) hit = true; }
      if (hit) { backCache = {}; backN = 0; queueSprites(); }
    });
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
    init: function (c) { ctx = qpatch(c); buildLayers(); loadFonts(); },
    size: function (w, h) { W = w; H = h; },
    get W() { return W; }, get H() { return H; },
    world: world, rr: rr, glow: glow, wrapText: wrapText, hash: hash, clamp: clamp, lerp: lerp,
    stats: function () { return { cells: backN, built: backBuilt, glyphs: gspN, warming: warmQ.length, fxLevel: _lvl, fxTrial: _trial, fxFails: _fails }; }, // 檢查用：背景格與字圖的數量、目前的特效等級
    fxo: FXO, COL: COL, TOGC: TOGC, SERIF: SERIF, SANS: SANS, MONO: MONO, TAU: TAU,
    ctx: function () { return ctx; }
  };
})();
