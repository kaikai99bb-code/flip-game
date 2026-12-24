// 翻身 FLIP — 第一章〈加班夜〉關卡資料
// 每一段（section）從一個打卡鐘開始，到下一個打卡鐘結束。
// 座標用「游標」相對描述：R(間隔, 高低差, 寬度) 代表從上一個平台右緣往右接一棟屋頂。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Level1 = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var ZONES = {
    A: { name: '巨塔科技・頂樓', sub: 'GIANT TOWER TECH — ROOFTOP', skin: 'office', ledge: 'ledge' },
    B: { name: '鐵皮屋街區', sub: 'TIN ROOF BLOCKS', skin: 'tin', ledge: 'pipe' },
    C: { name: '招牌巷', sub: 'SIGNBOARD ALLEY', skin: 'old', ledge: 'sign' },
    D: { name: '熱炒夜市', sub: 'NIGHT MARKET', skin: 'market', ledge: 'sign' },
    E: { name: '老廟埕', sub: 'OLD TEMPLE COURT', skin: 'temple', ledge: 'eave' },
    F: { name: '鷹架工地', sub: 'SCAFFOLD SITE', skin: 'site', ledge: 'beam' },
    G: { name: '高壓電塔', sub: 'HIGH VOLTAGE', skin: 'pylon', ledge: 'beam' },
    H: { name: '黎明前', sub: 'BEFORE DAWN', skin: 'tower', ledge: 'ledge' }
  };

  var DEPTH = 2600;

  function Builder(L) {
    this.L = L; this.ox = 0; this.oy = 0; this.cx = 0; this.cy = 0; this.last = null;
    this.skin = 'office'; this.maxY = 0; this.minY = 0;
  }
  var B = Builder.prototype;
  B._y = function (y) { if (y > this.maxY) this.maxY = y; if (y < this.minY) this.minY = y; };
  // 屋頂（一路往下延伸的建築）
  B.R = function (gap, dy, w, skin) {
    var o = { x: this.cx + gap, y: this.cy + dy, w: w, h: DEPTH, skin: skin || this.skin, roof: true };
    this.L.solids.push(o); this.last = o; this.cx = o.x + w; this.cy = o.y; this._y(o.y);
    this.L.wps.push({ x: o.x, y: o.y, w: w, sec: this.sec });
    return o;
  };
  // 屋頂上的實心方塊（水塔、冷氣、風管）
  B.blk = function (xl, w, h, skin) {
    this.L.solids.push({ x: this.last.x + xl, y: this.last.y - h, w: w, h: h, skin: skin || 'ac' });
  };
  // 可從下方穿過的薄平台
  B.T = function (gap, dy, w, skin) {
    var o = { x: this.cx + gap, y: this.cy + dy, w: w, skin: skin || 'sign' };
    this.L.oneways.push(o); this.cx = o.x + w; this.cy = o.y; this._y(o.y); return o;
  };
  B.thinOn = function (xl, dy, w, skin) {
    this.L.oneways.push({ x: this.last.x + xl, y: this.last.y + dy, w: w, skin: skin || 'sign' });
  };
  // 會崩落的鐵皮 / 木板
  B.C = function (gap, dy, w) {
    var o = { x: this.cx + gap, y: this.cy + dy, w: w };
    this.L.crumbles.push(o); this.cx = o.x + w; this.cy = o.y; this._y(o.y); return o;
  };
  B.cOn = function (xl, dy, w) { this.L.crumbles.push({ x: this.last.x + xl, y: this.last.y + dy, w: w }); };
  // 遮雨棚（彈跳）
  B.S = function (gap, dy, w) {
    var o = { x: this.cx + gap, y: this.cy + dy, w: w };
    this.L.springs.push(o); this.cx = o.x + w; this.cy = o.y; this._y(o.y); return o;
  };
  // 移動平台（吊籃）
  B.M = function (gap, dy, w, tx, ty, period, phase) {
    var x = this.cx + gap, y = this.cy + dy;
    this.L.movers.push({ x: x, y: y, w: w, bx: x + tx, by: y + ty, period: period, phase: phase || 0 });
    this.cx = x + Math.max(tx, 0) + w; this.cy = y + ty; this._y(y); this._y(y + ty);
  };
  // 節點
  B.N = function (dx, dy) { this.L.nodes.push({ x: this.cx + dx, y: this.cy + dy, type: 'node', z: this.nz }); };
  B.O = function (dx, dy) { this.L.nodes.push({ x: this.cx + dx, y: this.cy + dy, type: 'once', z: this.nz }); };
  B.Bo = function (dx, dy, vx, vy) { this.L.nodes.push({ x: this.cx + dx, y: this.cy + dy, type: 'boost', vx: vx, vy: vy, z: this.nz }); };
  B.D = function (dx, dy, tx, ty, period, phase) {
    var x = this.cx + dx, y = this.cy + dy;
    this.L.nodes.push({ x: x, y: y, bx: x + tx, by: y + ty, period: period, phase: phase || 0, type: 'node', drone: true, z: this.nz });
  };
  // 危險物
  B.zap = function (xl, w) { this.L.hazards.push({ kind: 'rect', x: this.last.x + xl, y: this.last.y - 16, w: w, h: 16, skin: 'zap' }); };
  B.flame = function (xl, H, on, off, phase) {
    this.L.hazards.push({ kind: 'rect', x: this.last.x + xl - 18, y: this.last.y - H, w: 36, h: H, on: on, off: off, phase: phase || 0, skin: 'flame' });
  };
  B.arc = function (xl, H, on, off, phase) {
    this.L.hazards.push({ kind: 'rect', x: this.last.x + xl - 10, y: this.last.y - H, w: 20, h: H, on: on, off: off, phase: phase || 0, skin: 'arc' });
  };
  B.Hf = function (dx, dy, w, h, on, off, phase, skin) {
    this.L.hazards.push({ kind: 'rect', x: this.cx + dx, y: this.cy + dy, w: w, h: h, on: on, off: off, phase: phase || 0, skin: skin || 'arc' });
  };
  B.Fan = function (dx, dy, r, tx, ty, period, phase) {
    var x = this.cx + dx, y = this.cy + dy;
    var o = { kind: 'circ', x: x, y: y, r: r, skin: 'fan' };
    if (period) { o.bx = x + tx; o.by = y + ty; o.period = period; o.phase = phase || 0; }
    this.L.hazards.push(o);
  };
  B.fanOn = function (xl, r, tx, period, phase) {
    var x = this.last.x + xl, y = this.last.y - r + 12;
    var o = { kind: 'circ', x: x, y: y, r: r, skin: 'fan' };
    if (period) { o.bx = x + tx; o.by = y; o.period = period; o.phase = phase || 0; }
    this.L.hazards.push(o);
  };
  B.Orb = function (dx, dy, r, R, period, phase) {
    this.L.hazards.push({ kind: 'circ', x: this.cx + dx, y: this.cy + dy, r: r, orbit: R, period: period, phase: phase || 0, skin: 'fan' });
  };
  // skin：'msg'（老闆的訊息，預設）、'fire'（火球）、'spark'（火花）
  B.shotsOn = function (xl, dy, dir, span, speed, gap, phase, skin) {
    this.L.hazards.push({ kind: 'shot', x: this.last.x + xl, y: this.last.y + dy, dir: dir, span: span, speed: speed, gap: gap, phase: phase || 0, hw: 30, hh: 15, skin: skin || 'msg' });
  };
  B.Shots = function (dx, dy, dir, span, speed, gap, phase, skin) {
    this.L.hazards.push({ kind: 'shot', x: this.cx + dx, y: this.cy + dy, dir: dir, span: span, speed: speed, gap: gap, phase: phase || 0, hw: 30, hh: 15, skin: skin || 'msg' });
  };
  // 屋頂上一段會定時發燙的地板
  B.heat = function (xl, w, on, off, phase) {
    this.L.hazards.push({ kind: 'rect', x: this.last.x + xl, y: this.last.y - 16, w: w, h: 16, on: on, off: off, phase: phase || 0, skin: 'heat' });
  };
  // 晶片（程式裡沿用 tea 這個名字）
  B.tea = function (dx, dy) { this.L.teas.push({ x: this.cx + dx, y: this.cy + dy }); };
  B.teaOn = function (xl, dy) { this.L.teas.push({ x: this.last.x + xl, y: this.last.y + dy }); };
  // 劇情訊息
  B.msg = function (id, dx) { this.L.trigs.push({ x: this.ox + (dx == null ? -40 : dx), id: id }); };
  // 出口平台（下一個打卡鐘站在這上面）
  B.X = function (gap, dy, w, skin) {
    var o = this.R(gap, dy, w || 300, skin);
    return { x: o.x + 110, y: o.y };
  };

  // ---- 絕對座標版本：以本段起點（打卡鐘那棟屋頂的右緣、屋頂高度）為原點，適合上下縱向的段落 ----
  B.at = function (x, y) { this.cx = this.ax + x; this.cy = this.ay + y; return this; };
  B.W = function (o) { this.L.wps.push({ x: o.x, y: o.y, w: o.w, sec: this.sec }); return o; };
  B.aR = function (x, y, w, skin) { this.at(x, y); return this.R(0, 0, w, skin); };
  B.aT = function (x, y, w, skin) { this.at(x, y); return this.W(this.T(0, 0, w, skin || this.ledge)); };
  B.aC = function (x, y, w) { this.at(x, y); return this.C(0, 0, w); };
  B.aS = function (x, y, w) { this.at(x, y); return this.S(0, 0, w); };
  B.aM = function (x, y, w, tx, ty, period, phase) { this.at(x, y); this.M(0, 0, w, tx, ty, period, phase); };
  B.aN = function (x, y) { this.at(x, y); this.N(0, 0); };
  B.aO = function (x, y) { this.at(x, y); this.O(0, 0); };
  B.aBo = function (x, y, vx, vy) { this.at(x, y); this.Bo(0, 0, vx, vy); };
  B.aD = function (x, y, tx, ty, period, phase) { this.at(x, y); this.D(0, 0, tx, ty, period, phase); };
  B.aH = function (x, y, w, h, on, off, phase, skin) { this.at(x, y); this.Hf(0, 0, w, h, on, off, phase, skin); };
  B.aFan = function (x, y, r, tx, ty, period, phase) { this.at(x, y); this.Fan(0, 0, r, tx, ty, period, phase); };
  B.aOrb = function (x, y, r, R, period, phase) { this.at(x, y); this.Orb(0, 0, r, R, period, phase); };
  B.aShots = function (x, y, dir, span, speed, gap, phase, skin) { this.at(x, y); this.Shots(0, 0, dir, span, speed, gap, phase, skin); };
  B.aTea = function (x, y) { this.at(x, y); this.tea(0, 0); };
  B.aX = function (x, y, w, skin) { this.at(x, y); return this.X(0, 0, w, skin); };
  // 一段外露的漏電線（任意方向的長條）
  B.aZ = function (x, y, w, h) { this.L.hazards.push({ kind: 'rect', x: this.ax + x, y: this.ay + y, w: w, h: h, skin: 'wire' }); };
  // 有限高度的牆（下面可以留空）
  B.aWall = function (x, y, w, h) { this.L.solids.push({ x: this.ax + x, y: this.ay + y, w: w, h: h, skin: 'wall' }); };
  // 不算在主要路線上的薄平台（藏東西用）
  B.aL = function (x, y, w, skin) { this.at(x, y); return this.T(0, 0, w, skin || this.ledge); };
  // 隱藏的珍奶。wp 記下「從這一段的第幾個落腳處出發去拿」，給驗證程式用
  B.aSecret = function (x, y) {
    this.L.teas.push({ x: this.ax + x, y: this.ay + y, hidden: true, sec: this.sec, z: this.zone });
  };
  // 岔路：一條有盡頭的支線（盡頭放隱藏珍奶）。fn 裡用 aT / W 登記的落腳處另外記在這條支線上，
  // 驗證程式會從岔路口一步一步走到盡頭、拿到珍奶，再確認回得到主線。支線裡不要用 aR（屋頂會一路往下延伸擋住主線）。
  B.branch = function (fn) {
    var L = this.L, n = 0, i;
    for (i = 0; i < L.wps.length; i++) if (L.wps[i].sec === this.sec) n++;
    var sv = { cx: this.cx, cy: this.cy, last: this.last }, main = L.wps;
    var br = { sec: this.sec, from: n, wps: [] };
    L.wps = br.wps; fn(this); L.wps = main;
    this.cx = sv.cx; this.cy = sv.cy; this.last = sv.last;
    L.branches.push(br);
  };
  // 岔路口的指示牌
  B.aFork = function (x, y, dir) { this.L.decos.push({ x: this.ax + x, y: this.ay + y, kind: 'fork', dir: dir || 'up' }); };
  // 把原點移到目前最後一棟屋頂的右緣（一段裡接好幾組機關時用）
  B.re = function () { this.ax = this.last.x + this.last.w; this.ay = this.last.y; this.cx = this.ax; this.cy = this.ay; return this; };
  // 一小串閃光，暗示附近藏了東西
  B.aGlint = function (x, y) { this.L.decos.push({ x: this.ax + x, y: this.ay + y, kind: 'glint' }); };
  // 指路的箭頭燈
  B.aArrow = function (x, y, dir) { this.L.decos.push({ x: this.ax + x, y: this.ay + y, kind: 'arrow', dir: dir }); };

  function zig(b, x, y, n, dx, m) { for (var i = 0; i < n; i++) b[m || 'aN'](x + (i % 2 ? dx : 0), y - 105 * i); }

  var SECS = [], ZCOUNT = {};
  // pos：在該區裡的排序位置。沒給的話依序是 10、20、30…；後來加的段落用 15、25 這類數字插在中間。
  function S(zone, fn, pos) {
    if (pos == null) { ZCOUNT[zone] = (ZCOUNT[zone] || 0) + 1; pos = ZCOUNT[zone] * 10; }
    SECS.push({ zone: zone, fn: fn, pos: pos, n: SECS.length, added: arguments.length > 2 });
  }
  function ordered() {
    return SECS.slice().sort(function (a, b) {
      return 'ABCDEFGH'.indexOf(a.zone) - 'ABCDEFGH'.indexOf(b.zone) || a.pos - b.pos || a.n - b.n;
    });
  }

  // ================= A 巨塔科技・頂樓：跑、跳、節點入門 =================
  S('A', function (b) {
    b.msg('boss1', -10); b.msg('goal', 230);
    b.R(110, 0, 420); b.blk(170, 90, 44, 'ac');
    b.R(140, -30, 380);
    b.R(160, 0, 380); b.blk(150, 110, 70, 'tank');
    b.R(170, 30, 300);
    return b.X(150, 0);
  });
  S('A', function (b) {
    b.R(130, 0, 500); b.blk(200, 110, 80, 'tank'); b.blk(310, 110, 160, 'tank');
    b.R(50, -200, 320);
    b.R(170, 120, 420); b.thinOn(150, -95, 130, 'pipe'); b.teaOn(215, -205);
    b.R(180, -40, 300);
    return b.X(160, 0);
  });
  S('A', function (b) {
    b.msg('node', -40);
    b.N(200, -60); b.R(400, 0, 380);
    b.N(200, -60); b.N(410, -60); b.R(610, 0, 360);
    // 沿著一整面招牌牆往上爬三層，爬上去正對著創業大賽的倒數看板，再從高樓一躍而下
    b.L.decos.push({ kind: 'board', x: b.cx + 600, y: b.cy - 650, w: 440, h: 160 });
    b.N(170, -70); b.N(325, -170); b.N(480, -270); b.R(640, -300, 340);
    return b.X(170, 200);
  });
  S('A', function (b) { // 鄰棟外牆：第一次往上爬
    b.msg('climb', -40);
    b.aR(110, 0, 420);
    b.aT(390, -105, 130); b.aT(190, -210, 130); b.aT(390, -315, 130);
    b.aN(330, -450); b.aN(440, -550); b.aTea(190, -420);
    b.aR(530, -560, 420);
    b.aR(1100, -330, 260); b.zap(100, 80);
    return b.aX(1520, -140);
  });
  S('A', function (b) {
    b.R(150, 0, 320); b.blk(200, 120, 90, 'duct');
    b.N(190, -150); b.N(400, -150); b.tea(400, -290); b.N(610, -110); b.R(790, 40, 400);
    b.blk(160, 90, 50, 'ac');
    b.R(170, -60, 300);
    return b.X(160, 0);
  });
  S('A', function (b) { // 天井：第一次往下跳
    b.msg('drop', -40);
    b.aR(130, 0, 280);
    b.aArrow(485, 70, 'down');
    b.aR(560, 380, 460); b.zap(0, 110); b.zap(350, 110);
    b.aArrow(1085, 450, 'down');
    b.aR(1150, 760, 420); b.zap(170, 120);
    b.aS(1690, 800, 140);
    return b.aX(1910, 560);
  });

  // ================= B 鐵皮屋街區：漏電、一次性節點、崩落鐵皮 =================
  S('B', function (b) {
    b.msg('mom', -40);
    b.R(140, 20, 520); b.zap(210, 110);
    b.R(160, -40, 560); b.zap(150, 90); b.zap(370, 90);
    b.R(150, 30, 300);
    b.N(200, -60); b.N(400, -60);
    b.R(40, 70, 520); b.zap(0, 520);
    b.R(30, -70, 320);
    return b.X(150, 0);
  });
  S('B', function (b) {
    b.msg('once', -40);
    b.O(200, -60); b.O(410, -60); b.O(620, -60); b.R(800, 0, 320); b.blk(130, 90, 80, 'tank');
    b.N(190, -80); b.O(350, -170); b.O(550, -170); b.N(760, -120); b.R(930, -60, 360);
    b.zap(150, 90);
    return b.X(160, 30);
  });
  S('B', function (b) {
    b.msg('crumble', -40);
    b.C(120, 0, 110); b.C(140, 0, 110); b.C(140, -40, 110); b.C(140, -40, 110); b.R(140, 0, 340); b.zap(130, 80);
    b.C(150, -60, 100); b.N(190, -60); b.tea(190, -210); b.C(380, 0, 100); b.R(150, -30, 300);
    return b.X(150, 0);
  });
  S('B', function (b) { // 鐵皮天梯：崩落鐵皮加一次性訊號點
    b.aR(120, 0, 640);
    b.aC(480, -100, 100); b.aC(300, -200, 100);
    b.aT(470, -300, 130);
    b.aZ(430, -480, 90, 14);
    b.aO(660, -430); b.aO(560, -540); b.aN(680, -650);
    b.aR(760, -660, 380); b.zap(200, 90);
    return b.aX(1290, -600);
  });
  S('B', function (b) {
    b.R(150, -60, 380); b.blk(110, 100, 60, 'ac'); b.zap(215, 85);
    b.O(180, -70); b.N(380, -110); b.tea(380, -255); b.C(560, -60, 110);
    b.R(150, 0, 380); b.zap(140, 100);
    return b.X(170, -30);
  });
  S('B', function (b) { // 鐵皮天井：直直往下掉
    b.msg('shaft', -40);
    b.aWall(260, -230, 70, 960);
    b.aArrow(130, 70, 'down');
    b.aZ(0, 240, 118, 14);
    b.aZ(142, 500, 118, 14);
    b.aN(70, 640); b.aN(190, 640);
    b.aH(0, 742, 260, 16, 0.8, 1.6, 0, 'arc');
    b.aR(0, 900, 760); b.zap(430, 90);
    return b.aX(910, 840);
  });

  // ================= C 招牌巷：往上爬、外送無人機、抽風扇 =================
  S('C', function (b) {
    b.msg('boss2', -40);
    b.R(120, 0, 420);
    b.thinOn(40, -100, 120, 'sign'); b.thinOn(220, -200, 120, 'sign'); b.thinOn(40, -300, 120, 'sign'); b.thinOn(220, -400, 120, 'sign');
    b.R(0, -480, 420); b.zap(180, 100);
    b.R(170, 60, 300);
    b.N(200, -20); b.N(420, 60); b.R(600, 140, 340);
    return b.X(160, 0);
  });
  S('C', function (b) {
    b.msg('drone', -40);
    b.D(140, -60, 150, 0, 2.4, 0); b.R(395, 0, 300);
    b.D(190, -30, 0, -150, 2.4, 0); b.R(350, -130, 300);
    b.D(190, -40, 0, -140, 2.4, 0); b.D(370, -130, 0, -140, 2.4, 0); b.R(540, -220, 320);
    return b.X(170, 80);
  });
  S('C', function (b) {
    b.msg('fan', -40);
    b.R(150, 40, 320);
    b.N(200, -60); b.Fan(310, 50, 36); b.N(420, -60); b.R(610, 0, 340); b.fanOn(170, 32);
    b.T(150, -50, 120, 'sign'); b.Fan(75, -250, 32); b.T(150, -50, 120, 'sign'); b.R(160, 60, 300);
    return b.X(160, 0);
  });
  S('C', function (b) { // 招牌天梯
    b.aR(120, 0, 620);
    b.aT(560, -105, 120); b.aT(330, -205, 120); b.aT(560, -310, 120);
    b.aFan(390, -400, 30);
    b.aD(500, -425, 0, -150, 2.4, 0);
    b.aT(560, -540, 120);
    b.aFan(700, -640, 28, -160, 0, 2.4, 0);
    b.aN(440, -680); b.aN(570, -775);
    b.aR(740, -770, 380); b.zap(170, 90);
    return b.aX(1270, -710);
  });
  S('C', function (b) {
    b.R(140, 0, 300);
    b.N(170, -90); b.N(60, -200); b.N(170, -310); b.Fan(-40, -130, 32); b.Fan(290, -220, 32); b.tea(0, -350);
    b.R(290, -400, 340);
    b.T(140, 60, 110, 'sign'); b.T(130, 70, 110, 'sign'); b.R(140, 60, 320);
    return b.X(160, 0);
  });
  S('C', function (b) { // 外送航線：踩著無人機往下
    b.aR(120, 0, 260);
    b.aArrow(470, 20, 'down');
    b.aD(520, 60, 220, 0, 2.4, 0);
    b.aT(780, 190, 130);
    b.aFan(1000, 360, 32);
    b.aD(1090, 170, 0, 150, 2.4, 0.5);
    b.aR(1290, 420, 320); b.fanOn(190, 30);
    return b.aX(1760, 420);
  });
  S('C', function (b) { // 招牌迷宮：先往上、再踩無人機往下
    b.aR(120, 0, 300);
    b.aT(520, -100, 120); b.aT(700, -200, 120);
    b.aFan(610, -330, 30, 200, 0, 2.4, 0);
    b.aN(900, -300); b.aN(1090, -360);
    b.aR(1230, -420, 300); b.zap(110, 80);
    b.aArrow(1600, -360, 'down');
    b.aD(1680, -380, 0, 260, 2.4, 0);
    b.aFan(1820, -200, 30);
    b.aD(1900, -100, 180, 0, 2.4, 0.5);
    b.aR(2170, 20, 320);
    return b.aX(2640, 20);
  });

  // ================= D 熱炒夜市：遮雨棚彈跳、快炒噴火 =================
  S('D', function (b) {
    b.msg('spring', -40);
    b.S(120, 60, 120); b.R(120, -260, 300);
    b.S(140, 200, 120); b.S(200, 0, 120); b.tea(-60, -335); b.R(140, -240, 320);
    return b.X(160, 40);
  });
  S('D', function (b) {
    b.msg('flame', -40);
    b.R(130, 0, 700); b.flame(180, 150, 1.2, 1.2, 0); b.flame(360, 150, 1.2, 1.2, 1.2); b.flame(540, 150, 1.2, 1.2, 0);
    b.R(160, -40, 560); b.flame(140, 150, 0.8, 0.8, 0); b.flame(260, 150, 0.8, 0.8, 1.2); b.flame(380, 150, 0.8, 0.8, 0.8);
    return b.X(160, 0);
  });
  S('D', function (b) {
    b.S(130, 80, 120); b.N(140, -230); b.N(340, -230); b.R(520, -240, 300);
    b.R(170, 40, 440); b.flame(150, 150, 1.2, 1.2, 0); b.flame(290, 150, 1.2, 1.2, 0.6);
    b.S(140, 120, 110); b.R(130, -250, 300);
    return b.X(160, 0);
  });
  S('D', function (b) { // 遮雨棚天梯
    b.aR(120, 0, 300);
    b.aS(480, 40, 120);
    b.aT(670, -200, 130);
    b.aS(860, -160, 110);
    b.aT(650, -400, 130);
    b.aS(470, -360, 110);
    b.aT(640, -600, 130);
    b.aN(880, -690);
    b.aR(1000, -700, 420); b.flame(150, 150, 1.2, 1.2, 0); b.flame(290, 150, 1.2, 1.2, 1.2);
    return b.aX(1570, -660);
  });
  S('D', function (b) {
    b.msg('tea', -40);
    b.R(140, 0, 560); b.fanOn(150, 30, 260, 2.4, 0);
    b.S(150, 160, 120); b.Fan(110, -200, 34, 0, 160, 2.4, 0); b.S(220, 0, 120); b.tea(110, -330); b.R(150, -230, 320);
    return b.X(160, 0);
  });
  S('D', function (b) { // 排煙管：一層一層往下
    b.aR(120, 0, 520); b.flame(180, 150, 1.2, 1.2, 0); b.flame(330, 150, 1.2, 1.2, 0.6);
    b.aArrow(715, 60, 'down');
    b.aR(790, 330, 320); b.zap(0, 100);
    b.aS(1250, 620, 120);
    b.aR(1480, 440, 300);
    b.aC(1880, 540, 100); b.aC(2050, 650, 100);
    return b.aX(2230, 720);
  });
  S('D', function (b) { // 夜市大樓梯：彈上去，再一層層彈下來
    b.aR(120, 0, 460); b.flame(170, 150, 0.8, 0.8, 0); b.flame(310, 150, 0.8, 0.8, 0.8);
    b.aS(660, 60, 120);
    b.aC(860, -180, 100); b.aC(1020, -260, 100);
    b.aS(1200, -200, 110);
    b.aT(1400, -440, 130);
    b.aN(1640, -480); b.aFan(1640, -660, 28);
    b.aR(1780, -480, 300); b.flame(150, 150, 1.2, 1.2, 0);
    b.aArrow(2130, -440, 'down');
    b.aC(2180, -380, 100); b.aC(2350, -270, 100);
    b.aS(2540, -130, 120);
    b.aR(2760, -300, 300);
    return b.aX(3210, -300);
  });

  // ================= E 老廟埕：彈射節點、金爐、風火輪 =================
  S('E', function (b) {
    b.msg('boost', -40);
    b.Bo(190, -60, 520, -900); b.R(430, -150, 340);
    b.Bo(190, -60, 760, -560); b.R(500, 0, 360);
    b.Bo(150, -70, 0, -1150); b.T(90, -270, 140, 'eave'); b.R(120, -60, 320);
    return b.X(160, 60);
  });
  S('E', function (b) {
    b.Bo(190, -60, 560, -820); b.N(470, -170); b.Bo(690, -170, 560, -820); b.R(920, -220, 340);
    b.Bo(170, -60, 0, -1100); b.N(260, -330); b.tea(260, -480); b.N(450, -370); b.R(620, -380, 320);
    return b.X(170, 100);
  });
  S('E', function (b) {
    b.msg('temple', -40);
    b.R(140, 0, 640); b.flame(170, 150, 1.2, 1.2, 0); b.blk(280, 90, 80, 'censer'); b.flame(480, 150, 1.2, 1.2, 1.2);
    b.D(190, -50, 0, -150, 2.4, 0); b.N(380, -130); b.R(560, -150, 320);
    return b.X(160, 0);
  });
  S('E', function (b) { // 寶塔：一層一層往上彈
    b.aR(120, 0, 560);
    b.aBo(260, -70, 0, -1100);
    b.aT(340, -270, 150);
    b.aBo(600, -350, 0, -1100); b.aOrb(600, -350, 20, 110, 4.8, 0);
    b.aT(380, -540, 150);
    b.aBo(250, -615, 0, -1100); b.aOrb(250, -615, 20, 110, 4.8, 0.5);
    b.aT(340, -810, 190);
    b.aN(640, -905);
    b.aR(760, -860, 360); b.blk(150, 90, 80, 'censer');
    return b.aX(1270, -800);
  });
  S('E', function (b) {
    b.N(200, -60); b.Orb(200, -60, 20, 110, 4.8, 0);
    b.N(410, -90);
    b.N(620, -60); b.Orb(620, -60, 20, 110, 4.8, 0.5);
    b.R(790, 0, 360); b.zap(190, 90);
    return b.X(160, 0);
  });
  S('E', function (b) { // 香火下行
    b.aR(120, 0, 420); b.blk(160, 90, 80, 'censer'); b.flame(330, 150, 1.2, 1.2, 0);
    b.aArrow(615, 50, 'down');
    b.aR(690, 260, 420); b.flame(120, 150, 0.8, 0.8, 0); b.flame(260, 150, 0.8, 0.8, 0.8);
    b.aN(1250, 330); b.aOrb(1250, 330, 22, 120, 4.8, 0);
    b.aR(1420, 520, 380); b.zap(130, 90);
    return b.aX(1950, 700);
  });
  S('E', function (b) { // 金爐迴廊：連續彈射
    b.aR(120, 0, 520); b.flame(180, 150, 1.2, 1.2, 0); b.blk(280, 90, 80, 'censer'); b.flame(440, 150, 1.2, 1.2, 1.2);
    b.aBo(830, -60, 560, -820);
    b.aN(1110, -170); b.aOrb(1110, -170, 20, 110, 4.8, 0.25);
    b.aBo(1330, -170, 560, -820);
    b.aR(1560, -220, 340); b.zap(130, 90);
    b.aArrow(1960, -170, 'down');
    b.aT(2020, -100, 140);
    b.aBo(2280, -40, 640, -620);
    b.aR(2620, 80, 360); b.flame(190, 150, 0.8, 0.8, 0);
    return b.aX(3130, 80);
  });

  // ================= F 鷹架工地：吊籃、圓鋸、鬆動木板 =================
  S('F', function (b) {
    b.msg('colleague', -40);
    b.Fan(340, -8, 26); b.Fan(560, -8, 26);
    b.M(120, 0, 120, 460, 0, 4.8, 0);
    b.R(110, 0, 300);
    b.M(110, 0, 110, 0, -300, 4.8, 0);
    b.R(110, 0, 300);
    return b.X(160, 0);
  });
  S('F', function (b) {
    b.C(120, -50, 100); b.C(110, -80, 100); b.C(110, -80, 100); b.R(120, -50, 320); b.fanOn(170, 28);
    b.C(150, 30, 100); b.Fan(65, -170, 26, 0, 200, 2.4, 0); b.C(130, 0, 100); b.Fan(65, 30, 26, 0, -200, 2.4, 0); b.C(130, 0, 100); b.R(130, -20, 300);
    return b.X(160, 0);
  });
  S('F', function (b) {
    b.M(120, 0, 110, 300, -120, 4.8, 0);
    b.O(190, -60); b.O(390, -60); b.tea(290, -230);
    b.M(560, 0, 110, 0, 160, 2.4, 0);
    b.R(120, -200, 300);
    return b.X(160, 0);
  });
  S('F', function (b) { // 鷹架升降：坐吊籃往上，圓鋸會橫掃
    b.aR(120, 0, 300);
    b.aM(470, 0, 120, 0, -420, 4.8, 0);
    b.aFan(390, -160, 26, 290, 0, 2.4, 0);
    b.aFan(680, -300, 26, -290, 0, 2.4, 0.25);
    b.aT(650, -420, 130);
    b.aC(470, -520, 100); b.aC(300, -620, 100);
    b.aT(470, -720, 130);
    b.aO(650, -850); b.aO(760, -955);
    b.aR(850, -980, 360); b.fanOn(190, 28, 110, 2.4, 0);
    return b.aX(1360, -940);
  });
  S('F', function (b) {
    b.R(130, 0, 460);
    b.cOn(60, -100, 110); b.cOn(250, -190, 110); b.cOn(60, -280, 110); b.cOn(250, -370, 110);
    b.R(0, -450, 380); b.fanOn(190, 30, 120, 2.4, 0);
    b.R(170, 120, 320);
    return b.X(160, 0);
  });
  S('F', function (b) { // 吊鉤：一路往下盪
    b.aR(120, 0, 260);
    b.aArrow(470, 30, 'down');
    b.aN(560, 80); b.aN(760, 220); b.aN(960, 360);
    b.aFan(660, 20, 26, 0, 220, 2.4, 0);
    b.aM(1100, 520, 120, 240, 0, 4.8, 0);
    b.aFan(1290, 432, 26);
    return b.aX(1560, 520);
  });
  S('F', function (b) { // 鷹架迴圈：爬上去，再坐吊籃下來
    b.aR(120, 0, 300);
    b.aC(500, -90, 100); b.aC(660, -180, 100); b.aC(820, -270, 100);
    b.aFan(740, -420, 26, 0, 110, 2.4, 0);
    b.aT(1000, -360, 130);
    b.aN(1240, -430); b.aN(1430, -490);
    b.aR(1560, -540, 300); b.fanOn(170, 28, 90, 2.4, 0);
    b.aM(1960, -540, 120, 0, 380, 4.8, 0);
    b.aFan(1880, -350, 26, 280, 0, 2.4, 0);
    b.aR(2190, -160, 320);
    return b.aX(2660, -160);
  });

  // ================= G 高壓電塔：有節奏的電弧 =================
  S('G', function (b) {
    b.msg('arc', -40);
    b.R(140, 0, 640); b.arc(200, 230, 0.8, 0.8, 0); b.arc(420, 230, 0.8, 0.8, 0.8);
    b.N(200, -60); b.Hf(295, -260, 20, 330, 0.8, 0.8, 0, 'arc'); b.N(410, -60); b.Hf(505, -260, 20, 330, 0.8, 0.8, 0.8, 'arc'); b.N(620, -60); b.R(800, 0, 340);
    return b.X(160, 0);
  });
  S('G', function (b) {
    b.O(200, -60); b.N(400, -100); b.O(600, -60); b.N(800, -100); b.O(1000, -60);
    b.Hf(250, -240, 500, 18, 1.2, 1.2, 0, 'arc');
    b.R(1180, 0, 340);
    return b.X(160, -40);
  });
  S('G', function (b) {
    b.Bo(190, -60, 820, -620); b.Hf(400, -300, 20, 400, 0.8, 0.8, 0, 'arc'); b.R(560, 0, 300);
    b.Bo(170, -60, 0, -1100); b.Hf(60, -240, 220, 18, 1.2, 1.2, 0, 'arc'); b.T(100, -280, 140, 'beam'); b.R(120, -40, 300);
    return b.X(160, 80);
  });
  S('G', function (b) { // 電塔攀升：數拍子穿過電弧
    b.aR(120, 0, 540);
    b.aT(470, -105, 130); b.aT(260, -210, 130);
    b.aH(120, -296, 540, 16, 1.2, 1.2, 0, 'arc');
    b.aT(470, -315, 130); b.aT(260, -420, 130);
    b.aH(120, -506, 540, 16, 1.2, 1.2, 1.2, 'arc');
    b.aT(470, -525, 130);
    b.aBo(400, -640, 560, -860);
    b.aR(670, -700, 380); b.arc(190, 230, 0.8, 0.8, 0);
    return b.aX(1200, -660);
  });
  S('G', function (b) {
    b.D(190, -40, 0, -140, 2.4, 0); b.Hf(280, -330, 20, 400, 1.2, 1.2, 0, 'arc'); b.N(370, -130); b.R(540, -150, 340);
    b.zap(140, 90);
    return b.X(170, 60);
  });
  S('G', function (b) { // 一路往下：電弧閘門
    b.aR(120, 0, 300); b.arc(170, 230, 0.8, 0.8, 0);
    b.aArrow(480, 30, 'down');
    b.aT(520, 110, 120);
    b.aH(680, -120, 20, 440, 0.8, 0.8, 0.8, 'arc');
    b.aT(760, 230, 120);
    b.aO(980, 300); b.aH(1070, 60, 20, 460, 1.2, 1.2, 0, 'arc'); b.aO(1170, 380);
    b.aR(1330, 480, 360); b.zap(140, 90);
    return b.aX(1840, 620);
  });
  S('G', function (b) { // 變電所：電弧閘門之間的連續借力
    b.aR(120, 0, 420); b.arc(150, 230, 0.8, 0.8, 0); b.arc(280, 230, 0.8, 0.8, 0.8);
    b.aBo(700, -70, 0, -1100);
    b.aT(780, -300, 130);
    b.aH(960, -560, 20, 330, 1.2, 1.2, 0, 'arc');
    b.aO(1050, -380); b.aO(1240, -430);
    b.aH(1335, -640, 20, 330, 1.2, 1.2, 1.2, 'arc');
    b.aO(1430, -390);
    b.aR(1580, -380, 320); b.zap(120, 90);
    b.aArrow(1960, -330, 'down');
    b.aT(2020, -250, 120);
    b.aH(2165, -420, 20, 440, 0.8, 0.8, 0, 'arc');
    b.aT(2210, -120, 120);
    b.aR(2400, 0, 320);
    return b.aX(2870, 0);
  });

  // ================= H 黎明前：老闆的訊息彈幕 =================
  S('H', function (b) {
    b.msg('fired', -40);
    b.R(140, 0, 900); b.shotsOn(880, -20, -1, 860, 260, 1.6, 0);
    b.R(160, -30, 900); b.shotsOn(880, -88, -1, 860, 260, 2.4, 0); b.shotsOn(880, -20, -1, 860, 260, 2.4, 1.2);
    return b.X(160, 0);
  });
  S('H', function (b) {
    b.N(200, -60); b.N(400, -60); b.N(600, -60); b.N(800, -60);
    b.Shots(980, -185, -1, 930, 200, 2.4, 0);
    b.R(970, 0, 340);
    return b.X(160, 0);
  });
  S('H', function (b) { // 玻璃帷幕：在訊息彈幕之間往上爬
    b.aR(120, 0, 640);
    b.aT(560, -105, 140); b.aT(300, -210, 140); b.aT(560, -315, 140); b.aT(300, -420, 140); b.aT(560, -525, 140);
    b.aShots(760, -184, -1, 640, 220, 2.4, 0);
    b.aShots(120, -394, 1, 640, 220, 2.4, 1.2);
    b.aN(450, -655); b.aN(600, -750);
    b.aR(760, -800, 400); b.shotsOn(390, -20, -1, 380, 240, 2.4, 0);
    return b.aX(1310, -760);
  });
  S('H', function (b) {
    b.C(130, 0, 100); b.O(190, -60); b.C(380, -40, 100);
    b.Bo(180, -60, 700, -800); b.R(430, -120, 420); b.arc(160, 230, 0.8, 0.8, 0); b.arc(290, 230, 0.8, 0.8, 0.8);
    b.S(140, 140, 120); b.N(160, -250); b.D(360, -250, 0, -100, 2.4, 0); b.R(540, -330, 340);
    return b.X(160, 0);
  });
  S('H', function (b) { // 碎玻璃階梯：往下
    b.aR(120, 0, 300);
    b.aArrow(480, 40, 'down');
    b.aC(520, 120, 100); b.aC(700, 240, 100); b.aC(880, 360, 100);
    b.aShots(1060, 274, -1, 440, 240, 2.4, 1.2);
    b.aS(1060, 520, 120);
    b.aO(1290, 250);
    b.aR(1430, 300, 320); b.arc(160, 230, 0.8, 0.8, 0);
    return b.aX(1900, 420);
  });
  S('H', function (b) { // 已讀不回：彈幕底下的最後一段
    b.aR(120, 0, 560); b.shotsOn(540, -20, -1, 520, 260, 1.6, 0);
    b.aBo(850, -60, 0, -1100);
    b.aT(930, -310, 140);
    b.aShots(1700, -455, -1, 800, 240, 2.4, 0);
    b.aN(1180, -370); b.aN(1370, -370); b.aN(1560, -370);
    b.aR(1700, -310, 300);
    b.aArrow(2050, -260, 'down');
    b.aC(2110, -200, 100); b.aC(2280, -90, 100);
    b.aShots(2600, -170, -1, 620, 240, 2.4, 1.2);
    b.aS(2470, 60, 120);
    b.aO(2700, -210);
    b.aR(2840, -160, 320); b.arc(160, 230, 0.8, 0.8, 0);
    return b.aX(3310, -160);
  });
  S('H', function (b) {
    b.msg('final', -40);
    b.R(140, 0, 420);
    b.Bo(-250, -70, 0, -1100); b.thinOn(110, -280, 130, 'beam');
    b.N(-90, -390);
    return b.X(0, -470, 760, 'tower');
  });


  // =====================================================================
  // 兩條隱藏岔路（b.branch）。第三個參數是排在該區裡的位置（主線的段落是 10、20、30…）。
  // 路比主線難很多、沒有任何標示，盡頭是死路，拿到珍奶之後跳下來回主線。
  // 第三版加長用的 54 段在第六版拿掉了（使用者覺得重複），備份在 backup/level1-v5-110段.js。
  // =====================================================================
  S('H', function (b) { // 玻璃走廊：主線從底下的屋頂走。上面那排踩了就碎的玻璃是岔路（沒有標示），盡頭藏著珍奶
    b.aR(120, 0, 560);
    b.branch(function () {
      b.aT(250, -105, 120); b.aT(440, -205, 120);
      b.W(b.aC(720, -250, 110)); b.aC(960, -310, 110); b.W(b.aC(1200, -250, 110));
      b.aO(1510, -330);
      b.W(b.aC(1660, -360, 110)); b.aC(1900, -300, 110);
      b.aShots(2150, -270, -1, 1400, 260, 1.6, 0);
      b.aShots(2150, -380, -1, 1400, 260, 2.4, 1.2);
      b.aT(2170, -250, 130);
      b.aSecret(2235, -295);
    });
    b.aR(900, 0, 420); b.fanOn(210, 28, 150, 2.4, 0);
    b.aT(1470, 70, 130); b.aT(1740, 20, 130);
    b.aR(2000, 0, 300);
    return b.aX(2460, 0);
  }, 35);

  S('C', function (b) { // 岔路一：招牌頂端。只能借力一次的霓虹燈 + 轉輪 + 無人機 + 火線，一路往上沒有地方喘氣
    b.aR(120, 0, 560);
    b.branch(function () {
      b.aT(300, -105, 120);
      b.aO(530, -215); b.aO(640, -320); b.aO(530, -425);
      b.aOrb(585, -320, 20, 115, 4.8, 0);
      b.aT(620, -495, 110);
      b.aD(850, -555, 0, -150, 2.4, 0);
      b.aT(940, -715, 110);
      zig(b, 1160, -825, 3, 110);
      b.aShots(1660, -880, -1, 820, 230, 2.4, 0);
      b.aT(1250, -1105, 130);
      b.aSecret(1315, -1150);
    });
    b.aR(840, 0, 760); b.fanOn(520, 30);
    b.aT(1740, -100, 130); b.aN(1970, -210); b.aN(2080, -315);
    b.aR(2180, -380, 360);
    return b.aX(2700, -320);
  }, 46);

  // 把一串段落蓋成一整關。兩章共用。
  function make(ORD, ZONES, opt) {
    var L = { solids: [], oneways: [], movers: [], crumbles: [], springs: [], nodes: [], hazards: [], teas: [], cps: [], trigs: [], secs: [], decos: [], wps: [], branches: [], zones: ZONES };
    for (var key in opt) L[key] = opt[key];
    var b = new Builder(L);
    // 起點那棟的頂樓，左邊是樓梯間
    var start = { x: -560, y: 0, w: 750, h: DEPTH, skin: opt.startSkin || 'office', roof: true };
    L.solids.push(start);
    L.wps.push({ x: start.x, y: start.y, w: start.w, sec: -1 });
    L.solids.push({ x: -560, y: -260, w: 150, h: 260, skin: 'stair' });
    var ox = 0, oy = 0, prevRoof = start;
    for (var i = 0; i < ORD.length; i++) {
      var s = ORD[i];
      b.ox = ox; b.oy = oy; b.cx = prevRoof.x + prevRoof.w; b.cy = oy; b.last = prevRoof;
      b.skin = ZONES[s.zone].skin; b.ledge = ZONES[s.zone].ledge; b.zone = s.zone; b.nz = ZONES[s.zone].node || s.zone; b.sec = i;
      b.ax = b.cx; b.ay = oy; b.maxY = oy; b.minY = oy;
      L.cps.push({ x: ox, y: oy });
      var end = s.fn(b);
      prevRoof = b.last;
      L.secs.push({ zone: s.zone, x0: ox - 110, x1: end.x - 110, killY: b.maxY + 470, minY: b.minY, maxY: b.maxY, first: i === 0 || ORD[i - 1].zone !== s.zone, added: s.added });
      ox = end.x; oy = end.y;
    }
    L.secs[0].x0 = -1e6;
    L.secs[L.secs.length - 1].x1 = 1e9;
    L.goal = { x: ox + 420, y: oy };
    L.width = ox + 650;
    // 終點右邊的牆
    L.solids.push({ x: prevRoof.x + prevRoof.w - 60, y: oy - 300, w: 60, h: 300, skin: 'stair' });
    return L;
  }
  function build() { return make(ordered(), ZONES, { ch: 1, goalText: ['黎明創業大賽', '報名處 →'] }); }

  return { build: build, make: make, zig: zig, Builder: Builder, ZONES: ZONES, count: SECS.length };
});
