// 翻身 FLIP — 格狀地圖產生器（第二章起使用）
// 地圖切成一格一格（CW × CH），路線是一串相鄰的格子，可以往右、往左、往上、往下繞。
// 路線沒經過的邊是牆；經過的邊打通，並放上「接點」：
//   左右相鄰 → 交界處一塊門檻平台（頂面在格子頂端往下 DOOR 的高度）
//   上下相鄰 → 交界處正中央一塊平台（頂面就在格線上）
// 每一格的內容由一個函式決定：function (r) {…}，r 的原點是「進入這一格的接點」，
// x 的正方向是前進方向（往左走的格子會自動左右鏡射），所以同一個設計可以左右通用。
// 各種走法的出口位置（以進入點為原點）：
//   橫越（側→側）：(1500, 0)       側進上出：(750, -600)     側進下出：(750, 300)
//   下進側出：(750, -300)           下進上出：(0, -900)
//   上進側出：(750, 600)            上進下出：(0, 900)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Maze = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var CW = 1500, CH = 900, WT = 60, DOOR = 600, LEDGE = 110, LAND = 120;

  function Room(L, ox, oy, mir, env) { this.L = L; this.ox = ox; this.oy = oy; this.m = mir ? -1 : 1; this.env = env; }
  var R = Room.prototype;
  R.X = function (x) { return this.ox + this.m * x; };
  R.XR = function (x, w) { return this.m > 0 ? this.ox + x : this.ox - x - w; };
  R.Y = function (y) { return this.oy + y; };
  // 落腳處（驗證程式照登記的順序一步一步走）
  R.wp = function (o) { (this.env.side || this.L.wps).push({ x: o.x, y: o.y, w: o.w, sec: this.env.sec }); return o; };
  // 空中的落腳處：借到這個借力點就算前進一步（整段不落地的路線用）
  R.air = function (n) { (this.env.side || this.L.wps).push({ x: n.x, y: n.y, w: 0, sec: this.env.sec, air: true }); return n; };
  // 實心平台（亮邊，可以站；從下面跳會撞頭）
  R.plat = function (x, y, w, h, nowp) { var o = { x: this.XR(x, w), y: this.Y(y), w: w, h: h || 40, skin: 'mz', lip: true, z: this.env.zone }; this.L.solids.push(o); return nowp ? o : this.wp(o); };
  // 牆（不算落腳處）
  R.wall = function (x, y, w, h) { var o = { x: this.XR(x, w), y: this.Y(y), w: w, h: h, skin: 'mz', z: this.env.zone }; this.L.solids.push(o); return o; };
  // 可以從下面穿上去的薄平台
  R.thin = function (x, y, w, nowp) { var o = { x: this.XR(x, w), y: this.Y(y), w: w, skin: this.env.ledge }; this.L.oneways.push(o); return nowp ? o : this.wp(o); };
  R.crum = function (x, y, w, wp) { var o = { x: this.XR(x, w), y: this.Y(y), w: w }; this.L.crumbles.push(o); return wp ? this.wp(o) : o; };
  R.spring = function (x, y, w) { var o = { x: this.XR(x, w), y: this.Y(y), w: w }; this.L.springs.push(o); return o; };
  R.mover = function (x, y, w, tx, ty, period, phase) {
    var X = this.XR(x, w), Y = this.Y(y), o = { x: X, y: Y, w: w, bx: X + this.m * tx, by: Y + ty, period: period, phase: phase || 0 };
    this.L.movers.push(o); return o;
  };
  // 借力點：type 'node'（可重複）、'once'（一次）
  R.node = function (x, y, type) { var o = { x: this.X(x), y: this.Y(y), type: type || 'node', z: this.env.nz }; this.L.nodes.push(o); return o; };
  R.once = function (x, y) { return this.node(x, y, 'once'); };
  R.boost = function (x, y, vx, vy) { var o = { x: this.X(x), y: this.Y(y), type: 'boost', vx: this.m * vx, vy: vy, z: this.env.nz }; this.L.nodes.push(o); return o; };
  R.drone = function (x, y, tx, ty, period, phase) {
    var X = this.X(x), Y = this.Y(y), o = { x: X, y: Y, bx: X + this.m * tx, by: Y + ty, period: period, phase: phase || 0, type: 'node', drone: true, z: this.env.nz };
    this.L.nodes.push(o); return o;
  };
  // 繞圈的借力點（掛在轉盤上）
  R.orbn = function (x, y, rad, period, phase, type) {
    var o = { x: this.X(x), y: this.Y(y), orbit: rad, period: this.m * period, phase: this.m > 0 ? (phase || 0) : 0.5 - (phase || 0), type: type || 'node', z: this.env.nz };
    this.L.nodes.push(o); return o;
  };
  // 被風吹得來回擺的借力點（吊在 (x,y)，繩長 len，擺幅 amp 弧度）
  R.swn = function (x, y, len, amp, period, phase, type) {
    var o = { x: this.X(x), y: this.Y(y), len: len, swing: amp, period: period, phase: (phase || 0) + (this.m < 0 ? 0.5 : 0), type: type || 'node', z: this.env.nz };
    this.L.nodes.push(o); return o;
  };
  // 危險物
  R.zap = function (x, y, w) { this.L.hazards.push({ kind: 'rect', x: this.XR(x, w), y: this.Y(y) - 16, w: w, h: 16, skin: 'zap' }); };
  R.bar = function (x, y, w, h, on, off, phase, skin) { this.L.hazards.push({ kind: 'rect', x: this.XR(x, w), y: this.Y(y), w: w, h: h, on: on, off: off, phase: phase || 0, skin: skin || (on ? 'arc' : 'wire') }); };
  R.fan = function (x, y, rad, tx, ty, period, phase) {
    var X = this.X(x), Y = this.Y(y), o = { kind: 'circ', x: X, y: Y, r: rad, skin: 'fan' };
    if (period) { o.bx = X + this.m * tx; o.by = Y + ty; o.period = period; o.phase = phase || 0; }
    this.L.hazards.push(o);
  };
  R.orb = function (x, y, rad, orbit, period, phase) {
    this.L.hazards.push({ kind: 'circ', x: this.X(x), y: this.Y(y), r: rad, orbit: orbit, period: this.m * period, phase: this.m > 0 ? (phase || 0) : 0.5 - (phase || 0), skin: 'fan' });
  };
  // 被風吹得來回擺的吊鉤
  R.hook = function (x, y, len, amp, period, phase, rad) {
    this.L.hazards.push({ kind: 'circ', x: this.X(x), y: this.Y(y), r: rad || 26, len: len, swing: amp, period: period, phase: (phase || 0) + (this.m < 0 ? 0.5 : 0), skin: 'hook' });
  };
  R.shots = function (x, y, dir, span, speed, gap, phase, skin) {
    this.L.hazards.push({ kind: 'shot', x: this.X(x), y: this.Y(y), dir: this.m * dir, span: span, speed: speed, gap: gap, phase: phase || 0, hw: 30, hh: 15, skin: skin || this.env.f });
  };
  // 從上面掉下來的雜物
  R.drops = function (x, y, span, speed, gap, phase) {
    this.L.hazards.push({ kind: 'shot', vert: true, x: this.X(x), y: this.Y(y), dir: 1, span: span, speed: speed, gap: gap, phase: phase || 0, hw: 20, hh: 20, skin: 'drop' });
  };
  // 風帶：vx 是吹著走的速度（正的是順著前進方向），ay 是往上托的加速度（負的往上）；on/off 是陣風
  R.wind = function (x, y, w, h, vx, ay, on, off, phase) {
    var o = { x: this.XR(x, w), y: this.Y(y), w: w, h: h, vx: this.m * (vx || 0), ay: ay || 0, on: on, off: off, phase: phase || 0 };
    this.L.winds.push(o); return o;
  };
  // 滑翔帶：在裡面掉得很慢（每秒 fall）
  R.glide = function (x, y, w, h, fall) { this.L.winds.push({ x: this.XR(x, w), y: this.Y(y), w: w, h: h, vx: 0, ay: 0, fall: fall || 220 }); };
  // 閃爍的招牌借力點：亮 on 秒、暗 off 秒
  R.blink = function (x, y, on, off, phase, type) { var o = this.node(x, y, type); o.on = on; o.off = off; o.phase = phase || 0; return o; };
  // 擋風板（只是佈景：風帶本來就只放在平台之間）
  R.shield = function (x, y) { this.L.decos.push({ x: this.X(x), y: this.Y(y), kind: 'shield', face: this.m }); };
  // ---- 第三章的機關 ----
  // 電扶梯／輸送帶：站在上面會被帶著走（speed 正的是順著前進方向）
  R.belt = function (x, y, w, speed, nowp) { var o = this.plat(x, y, w, 40, true); o.conv = this.m * speed; o.skin = 'belt'; return nowp ? o : this.wp(o); };
  // 定時亮起的平台：亮 on 秒、暗 off 秒，暗的時候踩不到
  R.holo = function (x, y, w, on, off, phase, wp) { var o = { x: this.XR(x, w), y: this.Y(y), w: w, skin: 'holo', on: on, off: off, phase: phase || 0 }; this.L.oneways.push(o); return wp ? this.wp(o) : o; };
  // 玻璃：一踩就碎
  R.glass = function (x, y, w, wp) { var o = this.crum(x, y, w, wp); o.hold = 0.2; o.skin = 'glass'; return o; };
  // 繞著轉的雷射：(x,y) 是發射器，len 是光束長度，period 是轉一圈的秒數（正的是順時針）
  R.laser = function (x, y, len, period, phase, r0) {
    this.L.hazards.push({ kind: 'beam', x: this.X(x), y: this.Y(y), len: len, r0: r0 || 18, period: this.m * period, phase: this.m * (phase || 0), a0: this.m > 0 ? 0 : Math.PI, skin: 'beam' });
  };
  // 來回擺的雷射：在 a0～a1 度之間擺（90 度是正下方、0 度朝前進方向）
  R.sweep = function (x, y, len, a0, a1, period, phase, r0) {
    var k = Math.PI / 180, A0 = a0 * k, A1 = a1 * k;
    if (this.m < 0) { A0 = Math.PI - A0; A1 = Math.PI - A1; }
    this.L.hazards.push({ kind: 'beam', x: this.X(x), y: this.Y(y), len: len, r0: r0 || 18, a0: A0, a1: A1, period: period, phase: phase || 0, skin: 'beam' });
  };
  // 來回移動的掃描線（一條橫的或直的雷射）
  R.scan = function (x, y, w, h, tx, ty, period, phase) {
    var X = this.XR(x, w), Y = this.Y(y);
    this.L.hazards.push({ kind: 'rect', x: X, y: Y, w: w, h: h, bx: X + this.m * tx, by: Y + ty, period: period, phase: phase || 0, skin: 'scan' });
  };
  // 固定的雷射絆線（on/off 有給就是一亮一暗）
  R.trip = function (x, y, w, h, on, off, phase) { this.bar(x, y, w, h, on, off, phase, 'trip'); };
  // 掉下來的碎玻璃
  R.shards = function (x, y, span, speed, gap, phase) { this.drops(x, y, span, speed, gap, phase); this.L.hazards[this.L.hazards.length - 1].skin = 'shard'; };
  // 磁浮區：在裡面跳得又高又遠
  R.lowg = function (x, y, w, h) { this.L.winds.push({ x: this.XR(x, w), y: this.Y(y), w: w, h: h, vx: 0, ay: -1500, vmax: -1e9, lowg: true }); };
  // ---- 第四章的機關 ----
  // 切換招牌：借力之後，全像平台換到 side 那一面（0 青色、1 洋紅）
  R.sw = function (x, y, side) { var o = this.node(x, y); o.set = side ? 1 : 0; return o; };
  // 全像平台：分青色（0）和洋紅（1）兩面，不是現在這一面的踩不到
  R.tog = function (x, y, w, side, wp) { var o = { x: this.XR(x, w), y: this.Y(y), w: w, skin: 'tog', tog: side ? 1 : 0 }; this.L.oneways.push(o); return wp ? this.wp(o) : o; };
  // 跟著換面的光柵：是現在這一面的時候才會傷人
  R.togbar = function (x, y, w, h, side) { this.L.hazards.push({ kind: 'rect', x: this.XR(x, w), y: this.Y(y), w: w, h: h, tog: side ? 1 : 0, skin: 'togbar' }); };
  // 加速環：穿過去就被往 (vx, vy) 彈出去
  R.ring = function (x, y, vx, vy, rad) { var o = { x: this.X(x), y: this.Y(y), r: rad || 36, vx: this.m * vx, vy: vy }; this.L.gates.push(o); return o; };
  // 傳送口：從 (x, y) 鑽進去、從 (tx, ty) 出來，速度不變
  R.port = function (x, y, tx, ty) { var o = { x: this.X(x), y: this.Y(y), tx: this.X(tx), ty: this.Y(ty), r: 30, m: this.m }; this.L.ports.push(o); return o; };
  // 沖壓的 LED 牆：很快砸到 (x+tx, y+ty)、停一下、慢慢收回去
  R.press = function (x, y, w, h, tx, ty, period, phase) {
    var X = this.XR(x, w), Y = this.Y(y);
    this.L.hazards.push({ kind: 'rect', x: X, y: Y, w: w, h: h, bx: X + this.m * tx, by: Y + ty, period: period, phase: phase || 0, slam: true, skin: 'press' });
  };
  // 旋轉展示台：平台繞著 (x, y) 轉圈（x 是平台中心）
  R.spin = function (x, y, w, rad, period, phase) {
    var o = { x: this.X(x) - w / 2, y: this.Y(y), w: w, orbit: rad, period: this.m * period, phase: this.m > 0 ? (phase || 0) : 0.5 - (phase || 0) };
    this.L.movers.push(o); return o;
  };
  // 監視器：a0（度；0 朝右、90 朝下）固定，或在 a0～a1 之間來回掃；連續看到人 lock 秒就朝他開一槍，牆擋得住視線
  R.cam = function (x, y, a0, a1, period, phase, o) {
    o = o || {}; var m = this.m, rad = function (d) { d = d * Math.PI / 180; return m > 0 ? d : Math.PI - d; };
    var c = { x: this.X(x), y: this.Y(y), a0: rad(a0), range: o.range || 460, fov: o.fov || 0.27, lock: o.lock || 0.4, cool: o.cool || 1.4, speed: o.speed || 520 };
    if (a1 !== undefined && a1 !== null) { c.a1 = rad(a1); c.period = period; c.phase = phase || 0; }
    this.L.cams.push(c); return c;
  };
  // 天車：平台從 (x, y) 開到 (x+tx, y+ty)，到終點就從起點重新出現（單向循環）
  R.carrier = function (x, y, w, tx, ty, period, phase) {
    var X = this.XR(x, w), Y = this.Y(y), o = { x: X, y: Y, w: w, bx: X + this.m * tx, by: Y + ty, period: period, phase: phase || 0, loop: true };
    this.L.movers.push(o); return o;
  };
  // 刷卡機：借力之後，全像平台換成洋紅那一面，secs 秒後自動換回青色
  R.pass = function (x, y, secs) { var o = this.node(x, y); o.set = 1; o.hold = secs; return o; };
  // 彈力牆：碰到就被往 dir 那一側斜上方彈出去
  R.pad = function (x, y, dir, vx, vy) { var o = { x: this.X(x), y: this.Y(y), r: 46, rw: 22, rh: 46, vx: this.m * dir * (vx || 560), vy: vy || -820, skin: 'pad' }; this.L.gates.push(o); return o; };
  // 夾層上的洞口：正上方畫往下流動的箭頭（跟樓板的洞一樣），讓人一眼看出從哪裡下去
  R.down = function (x, y) { this.L.marks.push({ x: this.X(x), y: this.Y(y) }); };
  R.tea = function (x, y) { this.L.teas.push({ x: this.X(x), y: this.Y(y) }); };
  R.secret = function (x, y) { this.L.teas.push({ x: this.X(x), y: this.Y(y), hidden: true, sec: this.env.sec, z: this.env.zone }); };

  // spec：{ cols, rows, zones, route: [{ c, r, fn, cp, zone, flip, msg }], hidden: [{ at: 路線上第幾格, c, r, fn }], ... }
  function build(spec) {
    var L = { maze: true, solids: [], oneways: [], movers: [], crumbles: [], springs: [], nodes: [], hazards: [], teas: [], cps: [], trigs: [], secs: [], decos: [], wps: [], branches: [], winds: [], gates: [], ports: [], cams: [], dirs: {}, holes: [], marks: [], zones: spec.zones, cpMsg: {} };
    var key, NC = spec.cols, NR = spec.rows, route = spec.route, i;
    for (key in spec.opt) L[key] = spec.opt[key];
    var open = {}, used = {};
    function ek(a, b) { // 兩格之間那條邊的名字
      if (a.r === b.r) return 'v' + Math.max(a.c, b.c) + ',' + a.r;
      return 'h' + a.c + ',' + Math.max(a.r, b.r);
    }
    for (i = 0; i < route.length; i++) { used[route[i].c + ',' + route[i].r] = route[i].zone; if (i) open[ek(route[i - 1], route[i])] = route[i].zone; }
    (spec.hidden || []).forEach(function (h) { used[h.c + ',' + h.r] = route[h.at].zone; open[ek(route[h.at], h)] = route[h.at].zone; });
    var top = function (r) { return -(r + 1) * CH; };
    var zoneAt = function (c, r) { return used[c + ',' + r] || used[(c - 1) + ',' + r] || used[c + ',' + (r - 1)] || used[(c + 1) + ',' + r] || used[c + ',' + (r + 1)] || route[0].zone; };
    var anchors = {}, c, r, k;
    // 沒用到的格子整格填滿
    for (c = 0; c < NC; c++) for (r = 0; r < NR; r++) if (!used[c + ',' + r]) L.solids.push({ x: c * CW, y: top(r), w: CW, h: CH, skin: 'mz', z: zoneAt(c, r) });
    // 直的邊
    for (c = 0; c <= NC; c++) for (r = 0; r < NR; r++) {
      if (!used[(c - 1) + ',' + r] && !used[c + ',' + r]) continue;
      k = 'v' + c + ',' + r;
      if (open[k]) { anchors[k] = { x: c * CW - LEDGE, y: top(r) + DOOR, w: LEDGE * 2, h: 40, skin: 'mz', lip: true, z: open[k] }; L.solids.push(anchors[k]); }
      else L.solids.push({ x: c * CW - WT / 2, y: top(r) - WT / 2, w: WT, h: CH + WT, skin: 'mz', z: zoneAt(c, r) });
    }
    // 橫的邊
    for (c = 0; c < NC; c++) for (r = 0; r <= NR; r++) {
      if (!used[c + ',' + (r - 1)] && !used[c + ',' + r]) continue;
      k = 'h' + c + ',' + r;
      if (open[k]) {
        anchors[k] = { x: c * CW + CW / 2 - LAND, y: -r * CH, w: LAND * 2, h: 40, skin: 'mz', lip: true, z: open[k] }; L.solids.push(anchors[k]);
        if (spec.hole) { // 樓板只在接點兩側各留一個洞，其他地方是實心的（不然往下走的格子可以從旁邊直接掉到下一層）
          L.solids.push({ x: c * CW - WT / 2, y: -r * CH - WT / 2, w: CW / 2 - spec.hole + WT / 2, h: WT, skin: 'mz', z: open[k] });
          L.solids.push({ x: c * CW + CW / 2 + spec.hole, y: -r * CH - WT / 2, w: CW / 2 - spec.hole + WT / 2, h: WT, skin: 'mz', z: open[k] });
        }
      }
      else L.solids.push({ x: c * CW - WT / 2, y: -r * CH - WT / 2, w: CW + WT, h: WT, skin: 'mz', z: zoneAt(c, r) });
    }
    // 地板積水（漏電）：掉到地上就出局
    for (key in used) {
      c = +key.split(',')[0]; r = +key.split(',')[1];
      var fx0 = c * CW + (open['v' + c + ',' + r] ? 0 : WT / 2), fx1 = (c + 1) * CW - (open['v' + (c + 1) + ',' + r] ? 0 : WT / 2);
      if (open['h' + c + ',' + r]) { // 地板有往下的洞：有樓板的章節，洞以外的地方一樣不能踩
        if (spec.hole) L.holes.push({ c: c, r: r, x: c * CW + CW / 2, y: -r * CH - WT / 2, half: spec.hole, land: LAND });
        if (spec.hole && !spec.holeSafe) { // holeSafe：洞以外的樓板可以踩（掉下去不會出局，走到洞口再往下）
          L.hazards.push({ kind: 'rect', x: fx0, y: -r * CH - WT / 2 - 22, w: c * CW + CW / 2 - spec.hole - fx0, h: 22, skin: spec.floor || 'flood' });
          L.hazards.push({ kind: 'rect', x: c * CW + CW / 2 + spec.hole, y: -r * CH - WT / 2 - 22, w: fx1 - (c * CW + CW / 2 + spec.hole), h: 22, skin: spec.floor || 'flood' });
        }
        continue;
      }
      L.hazards.push({ kind: 'rect', x: fx0, y: -r * CH - WT / 2 - 22, w: fx1 - fx0, h: 22, skin: spec.floor || 'flood' });
    }
    // 起點與終點的平台
    var a0 = route[0], aN = route[route.length - 1];
    var start = { x: a0.c * CW + WT / 2, y: top(a0.r) + DOOR, w: 130, h: 40, skin: 'mz', lip: true, z: a0.zone };
    var end = { x: (aN.c + 1) * CW - WT / 2 - 130, y: top(aN.r) + DOOR, w: 130, h: 40, skin: 'mz', lip: true, z: aN.zone };
    L.solids.push(start, end);
    L.wps.push({ x: start.x, y: start.y, w: start.w, sec: -1 });

    function entry(i) { // 進入第 i 格的接點（世界座標）與方向
      var cur = route[i], prev = route[i - 1];
      if (!prev) return { x: cur.c * CW, y: top(cur.r) + DOOR, side: 'L' };
      if (prev.r === cur.r) return { x: Math.max(prev.c, cur.c) * CW, y: top(cur.r) + DOOR, side: prev.c < cur.c ? 'L' : 'R' };
      return { x: cur.c * CW + CW / 2, y: -Math.max(prev.r, cur.r) * CH, side: prev.r < cur.r ? 'B' : 'T' };
    }
    var sec = -1, lastZone = null;
    for (i = 0; i < route.length; i++) {
      var cell = route[i], next = route[i + 1], e = entry(i), mir;
      if (i === 0 || cell.cp) {
        sec++;
        L.cps.push({ x: i === 0 ? start.x + 60 : e.x, y: e.y, r: i === 0 ? 60 : 100, wide: i && spec.holeSafe && (e.side === 'B' || e.side === 'T') ? spec.hole + 30 : 0 }); // wide：樓板可以踩的章節，從洞口上下經過就算打卡（不一定會踩到正中間的接點）
        L.secs.push({ zone: cell.zone, x0: 0, x1: 0, killY: 400, minY: top(cell.r), maxY: -cell.r * CH, first: cell.zone !== lastZone, room: i });
        if (cell.msg) L.cpMsg[sec] = cell.msg;
        lastZone = cell.zone;
      }
      // 往哪邊走：橫向看出口在哪一側；直上直下的格子用 flip 指定
      if (e.side === 'L') mir = false; else if (e.side === 'R') mir = true;
      else if (next && next.r === cell.r) mir = next.c < cell.c; else mir = !!cell.flip;
      if (!next && e.side !== 'R') mir = false;
      L.dirs[cell.c + ',' + cell.r] = { 'in': e.side, out: !next ? 'R' : next.r === cell.r ? (next.c > cell.c ? 'R' : 'L') : (next.r > cell.r ? 'T' : 'B') };
      var z = spec.zones[cell.zone], env = { sec: sec, zone: cell.zone, nz: z.node || cell.zone, ledge: z.ledge, f: z.f };
      var room = new Room(L, e.x, e.y, mir, env);
      cell.fn(room);
      (spec.hidden || []).forEach(function (h, hi) {
        if (h.at !== i) return;
        var n = 0; L.wps.forEach(function (w) { if (w.sec === sec) n++; });
        // h.back：岔路口不是這一格最後登記的落腳處時，往回數幾個；這種岔路拿完珍奶要回到岔路口本身
        var br = { sec: sec, from: n - (h.back || 0), home: h.back != null, drop: !!h.drop, wps: [] }, henv = { sec: sec, zone: cell.zone, nz: env.nz, ledge: env.ledge, f: env.f, side: br.wps };
        // 隱藏房間的原點是打通的那個接點，x 正方向朝房間裡面
        var hx, hy, hm = false;
        if (h.r === cell.r) { hx = Math.max(h.c, cell.c) * CW; hy = top(cell.r) + DOOR; hm = h.c < cell.c; }
        else { hx = cell.c * CW + CW / 2; hy = -Math.max(h.r, cell.r) * CH; }
        var an = anchors[ek(cell, h)];
        br.wps.push({ x: an.x, y: an.y, w: an.w, sec: sec });
        h.fn(new Room(L, hx, hy, hm, henv));
        L.branches.push(br);
      });
      var ex = next ? anchors[ek(cell, next)] : end;
      L.wps.push({ x: ex.x, y: ex.y, w: ex.w, sec: sec });
    }
    L.goal = { x: end.x + 20, y: end.y };
    L.width = NC * CW;
    L.bounds = { x0: 0, y0: -NR * CH, x1: NC * CW, y1: 0 };
    L.cells = used;
    return L;
  }

  return { build: build, CW: CW, CH: CH, Room: Room };
});
