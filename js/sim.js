// 翻身 FLIP — 物理與遊戲規則核心（不碰畫面，瀏覽器與 Node 都能跑）
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Sim = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DT = 1 / 60;
  var COL = 400; // 空間分格寬度

  // 手感參數
  var P = {
    w: 24, h: 52,
    run: 330, gAcc: 3200, aAcc: 2300, gFric: 3600, aFric: 1300, overDrag: 350,
    gUp: 2300, gDown: 2700, maxFall: 980,
    jumpV: 790, nodeV: 800, cut: 0.45,
    coyote: 0.1, buffer: 0.13,
    springV: 1150,
    nodeR: 26,       // 訊號點可借力的距離（到角色外框）
    hurtInset: 5,    // 受傷判定比外框小一圈
    hazPad: 0,       // 危險物額外膨脹（自動通關驗證用）
    crumbleHold: 0.45, crumbleBack: 2.8,
    cdNode: 0.9, cdOnce: 4.0, cdBoost: 0.7
  };

  function wave(t, period, phase) {
    return 0.5 - 0.5 * Math.cos(2 * Math.PI * (t / period + (phase || 0)));
  }

  // 沖壓的節奏：很快砸下去、停一下、慢慢收回去、再等一下
  function slam(t, period, phase) {
    var u = t / period + (phase || 0); u -= Math.floor(u);
    return u < 0.1 ? u / 0.1 : u < 0.3 ? 1 : u < 0.75 ? 1 - (u - 0.3) / 0.45 : 0;
  }

  // 會沿路徑來回移動的物件位置（平台、無人機、風扇共用）
  function posOf(o, t, out) {
    if (o.orbit) {
      var a = 2 * Math.PI * (t / o.period + (o.phase || 0));
      out.x = o.x + Math.cos(a) * o.orbit;
      out.y = o.y + Math.sin(a) * o.orbit;
    } else if (o.swing) { // 鐘擺：掛在 (x,y) 的繩子長 len，左右擺 swing 弧度
      var b = o.swing * Math.sin(2 * Math.PI * (t / o.period + (o.phase || 0)));
      out.x = o.x + Math.sin(b) * o.len;
      out.y = o.y + Math.cos(b) * o.len;
    } else if (o.period) {
      // loop：天車那種單向循環的（從起點開到終點，再從起點重新出現）
      var s = o.loop ? (((t / o.period + (o.phase || 0)) % 1) + 1) % 1 : o.slam ? slam(t, o.period, o.phase) : wave(t, o.period, o.phase);
      out.x = o.x + (o.bx - o.x) * s;
      out.y = o.y + (o.by - o.y) * s;
    } else { out.x = o.x; out.y = o.y; }
    return out;
  }

  function timedOn(h, t) {
    if (!h.on) return true;
    var c = h.on + h.off;
    var u = (t + (h.phase || 0)) % c;
    return u < h.on;
  }
  // 距離下一次啟動還有幾秒（給預警特效用）
  function timedUntilOn(h, t) {
    if (!h.on) return 0;
    var c = h.on + h.off;
    var u = (t + (h.phase || 0)) % c;
    return u < h.on ? 0 : c - u;
  }

  // 雷射光束的角度（弧度；0 朝右、90 度朝下）：有 a1 的是在 a0～a1 之間來回擺，沒有的是繞著轉
  function beamAngle(h, t) {
    if (h.a1 !== undefined) return h.a0 + (h.a1 - h.a0) * wave(t, h.period, h.phase);
    return (h.a0 || 0) + 2 * Math.PI * (t / h.period + (h.phase || 0));
  }

  // 訊息彈幕：回傳目前所有子彈的位置
  function shotList(h, t, out) {
    out.length = 0;
    var D = h.gap * h.speed;
    var n = Math.ceil(h.span / D);
    var base = ((t + (h.phase || 0)) % h.gap) * h.speed;
    for (var j = 0; j < n; j++) {
      var d = base + j * D;
      if (d <= h.span) out.push((h.vert ? h.y : h.x) + h.dir * d, d);
    }
    return out;
  }

  function bbox(kind, o) {
    var a, b;
    switch (kind) {
      case 'solids': case 'oneways': case 'crumbles': case 'springs': return [o.x, o.x + o.w];
      case 'movers': return o.orbit ? [o.x - o.orbit, o.x + o.orbit + o.w] : [Math.min(o.x, o.bx), Math.max(o.x, o.bx) + o.w];
      case 'gates': return [o.x - o.r - 30, o.x + o.r + 30];
      case 'cams': return [o.x - o.range, o.x + o.range];
      case 'ports': return [Math.min(o.x, o.tx) - 60, Math.max(o.x, o.tx) + 60];
      case 'nodes':
        if (o.orbit) return [o.x - o.orbit - 50, o.x + o.orbit + 50];
        if (o.swing) return [o.x - o.len - 50, o.x + o.len + 50];
        if (o.period) return [Math.min(o.x, o.bx) - 50, Math.max(o.x, o.bx) + 50];
        return [o.x - 50, o.x + 50];
      case 'hazards':
        if (o.kind === 'rect') return o.period ? [Math.min(o.x, o.bx) - 10, Math.max(o.x, o.bx) + o.w + 10] : [o.x - 10, o.x + o.w + 10];
        if (o.kind === 'beam') return [o.x - o.len - 10, o.x + o.len + 10];
        if (o.kind === 'circ') {
          if (o.orbit) return [o.x - o.orbit - o.r - 10, o.x + o.orbit + o.r + 10];
          if (o.swing) return [o.x - o.len - o.r - 10, o.x + o.len + o.r + 10];
          if (o.period) return [Math.min(o.x, o.bx) - o.r - 10, Math.max(o.x, o.bx) + o.r + 10];
          return [o.x - o.r - 10, o.x + o.r + 10];
        }
        if (o.vert) return [o.x - 50, o.x + 50];
        a = o.x; b = o.x + o.dir * o.span;
        return [Math.min(a, b) - 40, Math.max(a, b) + 40];
      case 'teas': return [o.x - 40, o.x + 40];
      case 'cps': return [o.x - Math.max(130, (o.wide || 0) + 30), o.x + Math.max(130, (o.wide || 0) + 30)];
      case 'decos': return [o.x - 80, o.x + 80];
      case 'winds': return [o.x, o.x + o.w];
    }
    return [o.x, o.x];
  }

  var KINDS = ['solids', 'oneways', 'movers', 'crumbles', 'springs', 'nodes', 'hazards', 'teas', 'cps', 'decos', 'winds', 'gates', 'ports', 'cams'];

  function indexLevel(L) {
    var grid = {};
    KINDS.forEach(function (k) {
      var arr = L[k] || (L[k] = []);
      for (var i = 0; i < arr.length; i++) {
        var bb = bbox(k, arr[i]);
        arr[i].minX = bb[0]; arr[i].maxX = bb[1];
        var c0 = Math.floor(bb[0] / COL), c1 = Math.floor(bb[1] / COL);
        for (var c = c0; c <= c1; c++) {
          var cell = grid[c] || (grid[c] = {});
          (cell[k] || (cell[k] = [])).push(i);
        }
      }
    });
    L.grid = grid;
    // 監視器：先記下視線範圍內有哪些牆（擋視線用）
    L.cams.forEach(function (c) {
      if (!c._sol) c._sol = L.solids.filter(function (s) { return s.x < c.x + c.range && s.x + s.w > c.x - c.range && s.y < c.y + c.range && s.y + s.h > c.y - c.range; });
    });
    L.trigs = (L.trigs || []).slice().sort(function (a, b) { return a.x - b.x; });
    return L;
  }

  // 只取出 x0..x1 之間的物件，做成一個小關卡（自動通關驗證用）
  function sliceLevel(L, x0, x1, cpA, cpB, y0, y1) {
    var S = { secs: L.maze ? [L.secs[Math.min(cpA, L.secs.length - 1)]] : L.secs.filter(function (s) { return s.x1 > x0 && s.x0 < x1; }), trigs: [], goal: null, maze: L.maze };
    KINDS.forEach(function (k) {
      if (k === 'cps') return;
      S[k] = L[k].filter(function (o) { return o.maxX >= x0 && o.minX <= x1 && (y0 === undefined || (o.y + (o.h || 0) >= y0 && o.y <= y1)); }).map(function (o) {
        var c = {}; for (var key in o) c[key] = o[key]; return c;
      });
    });
    S.cps = [{ x: L.cps[cpA].x, y: L.cps[cpA].y }];
    if (cpB < L.cps.length) S.cps.push({ x: L.cps[cpB].x, y: L.cps[cpB].y });
    else S.goal = L.goal;
    if (cpB >= L.cps.length && L.goal) S.goal = { x: L.goal.x, y: L.goal.y };
    return indexLevel(S);
  }

  function newGame(L) {
    var g = {
      level: L, t: 0, frame: 0, cp: 0, sec: 0, deaths: 0, won: false, teaCount: 0, nextTrig: 0,
      flipLeft: 0, flipHold: 0, // 限時通行證：還剩幾秒就換回青色（0 = 不限時）
      camSince: new Float64Array(L.cams.length), camLast: new Float64Array(L.cams.length), camCool: new Float64Array(L.cams.length), shots: [], // 監視器：從什麼時候開始連續看到人、上次看到、冷卻到什麼時候；飛行中的子彈
      flip: 0, // 全像平台現在是哪一面：0 青色、1 洋紅（借力到切換招牌才會換；打卡和重來都回到青色）
      nodeReady: new Float64Array(L.nodes.length),
      crumT: new Float64Array(L.crumbles.length),
      teaGot: new Uint8Array(L.teas.length),
      ev: [],
      p: null
    };
    g.crumT.fill(-1e9); g.camLast.fill(-1e9);
    g.p = spawnPlayer(L.cps[0]);
    return g;
  }

  function spawnPlayer(cp) {
    return { x: cp.x, y: cp.y, vx: 0, vy: 0, ground: false, coy: 0, buf: 0, pj: false, cut: false, face: 1, dead: false, ride: -1, air: 0, conv: 0, gcd: 0, pcd: 0 };
  }

  function respawn(g) {
    var keep = g.p.pj;
    g.p = spawnPlayer(g.level.cps[g.cp]);
    g.p.pj = keep;
    g.nodeReady.fill(0);
    g.crumT.fill(-1e9);
    g.flip = 0; g.flipLeft = 0;
    g.camSince.fill(0); g.camLast.fill(-1e9); g.camCool.fill(0); g.shots.length = 0;
    g.sec = g.level.maze ? Math.min(g.cp, g.level.secs.length - 1) : findSec(g.level, g.p.x, g.sec);
  }

  function findSec(L, x, hint) {
    var i = hint || 0, secs = L.secs;
    if (i >= secs.length) i = secs.length - 1;
    while (i < secs.length - 1 && x > secs[i].x1) i++;
    while (i > 0 && x < secs[i].x0) i--;
    return i;
  }

  function approach(v, target, d) {
    return v < target ? Math.min(v + d, target) : Math.max(v - d, target);
  }

  // 踩了就壞的地板；玻璃（o.hold 比較短）碎得更快
  function crumbleSolid(g, i) {
    var d = g.t - g.crumT[i], o = g.level.crumbles[i];
    return d < (o.hold || P.crumbleHold) || d > P.crumbleBack;
  }
  function crumbleIdle(g, i) { return g.t - g.crumT[i] > P.crumbleBack; }

  var _a = { x: 0, y: 0 }, _b = { x: 0, y: 0 }, _shots = [];

  // 監視器現在朝哪個方向（弧度）：有 a1 的來回擺，沒有的固定
  function camAngle(c, t) { return c.a1 !== undefined ? c.a0 + (c.a1 - c.a0) * wave(t, c.period, c.phase) : c.a0; }
  // 從監視器到 (x, y) 的視線有沒有被牆擋住
  function clearLine(c, x, y) {
    var list = c._sol, dx = x - c.x, dy = y - c.y;
    for (var i = 0; i < list.length; i++) {
      var s = list[i], t0 = 0, t1 = 1, a, b, lo, hi;
      if (Math.abs(dx) < 1e-6) { if (c.x <= s.x || c.x >= s.x + s.w) continue; }
      else { a = (s.x - c.x) / dx; b = (s.x + s.w - c.x) / dx; lo = Math.min(a, b); hi = Math.max(a, b); if (lo > t0) t0 = lo; if (hi < t1) t1 = hi; if (t0 >= t1) continue; }
      if (Math.abs(dy) < 1e-6) { if (c.y <= s.y || c.y >= s.y + s.h) continue; }
      else { a = (s.y - c.y) / dy; b = (s.y + s.h - c.y) / dy; lo = Math.min(a, b); hi = Math.max(a, b); if (lo > t0) t0 = lo; if (hi < t1) t1 = hi; if (t0 >= t1) continue; }
      return false;
    }
    return true;
  }
  // 視線往 ang 方向最遠看得到多遠（畫視野用）
  function camReach(c, ang) {
    var list = c._sol, dx = Math.cos(ang) * c.range, dy = Math.sin(ang) * c.range, best = 1;
    for (var i = 0; i < list.length; i++) {
      var s = list[i], t0 = 0, t1 = best, a, b, lo, hi;
      if (Math.abs(dx) < 1e-6) { if (c.x <= s.x || c.x >= s.x + s.w) continue; }
      else { a = (s.x - c.x) / dx; b = (s.x + s.w - c.x) / dx; lo = Math.min(a, b); hi = Math.max(a, b); if (lo > t0) t0 = lo; if (hi < t1) t1 = hi; if (t0 >= t1) continue; }
      if (Math.abs(dy) < 1e-6) { if (c.y <= s.y || c.y >= s.y + s.h) continue; }
      else { a = (s.y - c.y) / dy; b = (s.y + s.h - c.y) / dy; lo = Math.min(a, b); hi = Math.max(a, b); if (lo > t0) t0 = lo; if (hi < t1) t1 = hi; if (t0 >= t1) continue; }
      best = t0;
    }
    return best * c.range;
  }

  function kill(g, by) { // by：被什麼弄的（危險物的 skin、'shot'、'fall'），只給音效用
    if (g.p.dead) return;
    g.p.dead = true; g.deaths++; g.killBy = by || '';
    g.ev.push('die');
  }

  function cellsFor(L, x, fn) {
    var c0 = Math.floor((x - 80) / COL), c1 = Math.floor((x + 80) / COL);
    for (var c = c0; c <= c1; c++) { var cell = L.grid[c]; if (cell) fn(cell); }
  }

  function step(g, inp) {
    var L = g.level, p = g.p;
    g.ev.length = 0;
    if (p.dead || g.won) { g.t += DT; g.frame++; return; }
    var t0 = g.t, t1 = g.t + DT;
    var hw = P.w / 2;
    if (g.flipLeft > 0) { g.flipLeft -= DT; if (g.flipLeft <= 0) { g.flipLeft = 0; g.flip = 0; g.ev.push('flip', 0); } } // 通行證到期

    var pressed = inp.jump && !p.pj; p.pj = !!inp.jump;
    if (pressed) p.buf = P.buffer; else if (p.buf > 0) p.buf -= DT;
    if (p.ground) { p.coy = P.coyote; p.air = 0; } else { if (p.coy > 0) p.coy -= DT; p.air += DT; }

    // 水平
    var dir = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
    if (dir) p.face = dir;
    var target = dir * P.run;
    if (p.ground) p.vx = approach(p.vx, target, (dir ? P.gAcc : P.gFric) * DT);
    else if (dir && Math.abs(p.vx) > P.run && (p.vx > 0) === (dir > 0)) p.vx = approach(p.vx, target, P.overDrag * DT);
    else p.vx = approach(p.vx, target, (dir ? P.aAcc : P.aFric) * DT);

    // 跳躍 / 節點借力
    if (p.buf > 0) {
      if (p.ground || p.coy > 0) {
        p.vy = -P.jumpV; p.ground = false; p.coy = 0; p.buf = 0; p.cut = true;
        g.ev.push('jump');
      } else {
        var best = -1, bestD = 1e9;
        var cx = p.x, top = p.y - P.h, bot = p.y;
        cellsFor(L, p.x, function (cell) {
          var list = cell.nodes; if (!list) return;
          for (var k = 0; k < list.length; k++) {
            var i = list[k], n = L.nodes[i];
            if (g.nodeReady[i] > t0 || (n.on && !timedOn(n, t0))) continue; // 閃爍的招牌：暗的時候借不到力
            posOf(n, t0, _a);
            var qx = Math.max(cx - hw, Math.min(_a.x, cx + hw));
            var qy = Math.max(top, Math.min(_a.y, bot));
            var dd = Math.hypot(_a.x - qx, _a.y - qy);
            if (dd < P.nodeR && dd < bestD) { bestD = dd; best = i; }
          }
        });
        if (best >= 0) {
          var nd = L.nodes[best];
          if (nd.type === 'boost') { p.vx = nd.vx; p.vy = nd.vy; p.cut = false; g.nodeReady[best] = t0 + P.cdBoost; }
          else { p.vy = -P.nodeV; p.cut = true; g.nodeReady[best] = t0 + (nd.type === 'once' ? P.cdOnce : P.cdNode); }
          p.buf = 0; p.coy = 0;
          if (nd.set !== undefined) { // 切換招牌：借力之後全像平台換到它那一面；有 hold 的是限時的（刷卡機）
            if (g.flip !== nd.set) { g.flip = nd.set; g.ev.push('flip', nd.set); }
            g.flipLeft = g.flipHold = nd.hold || 0;
          }
          g.ev.push('node', best);
        }
      }
    }

    if (p.cut && p.vy < 0 && !inp.jump) { p.vy *= P.cut; p.cut = false; }
    if (p.vy >= 0) p.cut = false;
    p.vy += (p.vy < 0 ? P.gUp : P.gDown) * DT;
    if (p.vy > P.maxFall) p.vy = P.maxFall;

    // 被移動平台帶著走
    var cdx = 0, cdy = 0;
    // 風：在風帶裡會被吹著走（站在地上只受三分之一），上升氣流會把人往上托
    var wSeen = -1;
    if (L.winds.length) cellsFor(L, p.x, function (cell) {
      var list = cell.winds; if (!list) return;
      for (var k = 0; k < list.length; k++) {
        var w = L.winds[list[k]], my = p.y - P.h / 2;
        // 同一個風帶可能登記在相鄰兩格；風帶之間不重疊，所以記住上一個就夠了
        if (list[k] === wSeen || p.x < w.x || p.x > w.x + w.w || my < w.y || my > w.y + w.h || !timedOn(w, t0)) continue;
        wSeen = list[k];
        if (w.vx) cdx += w.vx * DT * (p.ground ? 0.34 : 1);
        if (w.ay && !p.ground && p.vy > (w.vmax || -560)) p.vy += w.ay * DT;
        if (w.fall && p.vy > w.fall) p.vy = Math.max(w.fall, p.vy - 6000 * DT); // 滑翔：風托著，掉得很慢
      }
    });
    if (p.ground && p.conv) cdx += p.conv * DT; // 電扶梯、輸送帶：站在上面會被帶著走
    if (p.ride >= 0) {
      var rm = L.movers[p.ride];
      posOf(rm, t0, _a); posOf(rm, t1, _b);
      cdx = _b.x - _a.x; cdy = _b.y - _a.y;
      if (rm.loop && Math.abs(cdx) + Math.abs(cdy) > 40) { cdx = 0; cdy = 0; } // 天車開到終點、從起點重新出現：人不會跟著被帶回去
    }

    // X 軸
    var dx = p.vx * DT + cdx;
    p.x += dx;
    cellsFor(L, p.x, function (cell) {
      var list = cell.solids; if (!list) return;
      for (var k = 0; k < list.length; k++) {
        var s = L.solids[list[k]];
        if (p.x + hw > s.x && p.x - hw < s.x + s.w && p.y > s.y && p.y - P.h < s.y + s.h) {
          if (p.y - s.y <= 8) { p.y = s.y; continue; }  // 邊角寬容：差一點點就幫你踩上去
          if (dx > 0) p.x = s.x - hw;
          else if (dx < 0) p.x = s.x + s.w + hw;
          else p.x = (p.x < s.x + s.w / 2) ? s.x - hw : s.x + s.w + hw;
          p.vx = 0;
        }
      }
    });

    // Y 軸
    var prevFeet = p.y;
    var wasGround = p.ground;
    var dy = p.vy * DT + cdy;
    p.y += dy;
    p.ground = false;
    var prevRide = p.ride; p.ride = -1;
    var bounced = false, conv = 0;
    cellsFor(L, p.x, function (cell) {
      var list = cell.solids, k, s;
      if (list) for (k = 0; k < list.length; k++) {
        s = L.solids[list[k]];
        if (p.x + hw > s.x && p.x - hw < s.x + s.w && p.y > s.y && p.y - P.h < s.y + s.h) {
          if (dy >= 0 && prevFeet <= s.y + 20) { p.y = s.y; p.vy = 0; p.ground = true; conv = s.conv || 0; }
          else if (dy < 0) { p.y = s.y + s.h + P.h; if (p.vy < 0) p.vy = 0; }
          else { p.y = s.y; p.vy = 0; p.ground = true; conv = s.conv || 0; }
        }
      }
    });
    if (p.vy >= 0) cellsFor(L, p.x, function (cell) {
      var list, k, o, i;
      list = cell.oneways;
      if (list) for (k = 0; k < list.length; k++) {
        o = L.oneways[list[k]];
        if (o.on && !timedOn(o, t1)) continue; // 定時亮起的平台：暗的時候踩不到
        if (o.tog !== undefined && o.tog !== g.flip) continue; // 全像平台：不是現在這一面就踩不到
        if (p.x + hw > o.x && p.x - hw < o.x + o.w && prevFeet <= o.y + 0.01 && p.y >= o.y) { p.y = o.y; p.vy = 0; p.ground = true; }
      }
      list = cell.crumbles;
      if (list) for (k = 0; k < list.length; k++) {
        i = list[k]; o = L.crumbles[i];
        if (!crumbleSolid(g, i)) continue;
        if (p.x + hw > o.x && p.x - hw < o.x + o.w && prevFeet <= o.y + 0.01 && p.y >= o.y) {
          p.y = o.y; p.vy = 0; p.ground = true;
          if (crumbleIdle(g, i)) { g.crumT[i] = t0; g.ev.push('crumble', i); }
        }
      }
      list = cell.movers;
      if (list) for (k = 0; k < list.length; k++) {
        i = list[k]; o = L.movers[i];
        posOf(o, t0, _a); posOf(o, t1, _b);
        if (o.loop && Math.abs(_b.x - _a.x) + Math.abs(_b.y - _a.y) > 40) continue; // 天車從終點跳回起點的那一格：不算掃過去，不會把人接走
        if (p.x + hw > _b.x && p.x - hw < _b.x + o.w && prevFeet <= _a.y + 0.5 && p.y >= _b.y) { p.y = _b.y; p.vy = 0; p.ground = true; p.ride = i; }
      }
      list = cell.springs;
      if (list && !p.ground) for (k = 0; k < list.length; k++) {
        o = L.springs[list[k]];
        if (p.x + hw > o.x && p.x - hw < o.x + o.w && prevFeet <= o.y + 0.01 && p.y >= o.y) {
          p.y = o.y; p.vy = -P.springV; p.cut = false; bounced = true;
          g.ev.push('spring', list[k]);
        }
      }
    });
    p.conv = p.ground ? conv : 0;
    if (p.ground && !wasGround && !bounced && prevRide < 0) g.ev.push('land');

    // 危險物
    var hi = P.hurtInset, pad = P.hazPad;
    var hx0 = p.x - hw + hi, hx1 = p.x + hw - hi, hy0 = p.y - P.h + hi, hy1 = p.y - 2;
    cellsFor(L, p.x, function (cell) {
      var list = cell.hazards; if (!list || p.dead) return;
      for (var k = 0; k < list.length; k++) {
        var h = L.hazards[list[k]];
        if (h.kind === 'rect') {
          if (!timedOn(h, t1)) continue;
          if (h.tog !== undefined && h.tog !== g.flip) continue; // 跟著全像平台換面的光柵
          var rx = h.x, ry = h.y;
          if (h.period) { posOf(h, t1, _a); rx = _a.x; ry = _a.y; } // 會來回移動的掃描線
          if (hx1 > rx - pad && hx0 < rx + h.w + pad && hy1 > ry - pad && hy0 < ry + h.h + pad) { kill(g, h.skin); return; }
        } else if (h.kind === 'beam') {
          if (!timedOn(h, t1)) continue;
          var ang = beamAngle(h, t1), ca = Math.cos(ang), sa = Math.sin(ang), bp = pad + 3;
          for (var bd = h.r0 || 0; bd <= h.len; bd += 6) {
            var px = h.x + ca * bd, py = h.y + sa * bd;
            if (px > hx0 - bp && px < hx1 + bp && py > hy0 - bp && py < hy1 + bp) { kill(g, h.skin); return; }
          }
        } else if (h.kind === 'circ') {
          posOf(h, t1, _a);
          var qx = Math.max(hx0, Math.min(_a.x, hx1)), qy = Math.max(hy0, Math.min(_a.y, hy1));
          if (Math.hypot(_a.x - qx, _a.y - qy) < h.r + pad) { kill(g, h.skin); return; }
        } else {
          shotList(h, t1, _shots);
          for (var j = 0; j < _shots.length; j += 2) {
            var sx = _shots[j];
            if (h.vert ? (hx1 > h.x - h.hw - pad && hx0 < h.x + h.hw + pad && hy1 > sx - h.hh - pad && hy0 < sx + h.hh + pad)
              : (hx1 > sx - h.hw - pad && hx0 < sx + h.hw + pad && hy1 > h.y - h.hh - pad && hy0 < h.y + h.hh + pad)) { kill(g, h.skin); return; }
          }
        }
      }
    });

    // 監視器：連續看到人 lock 秒就朝他開一槍；牆擋得住視線，離開視線就重新計時
    if (L.cams.length && !p.dead) {
      var ccx = p.x, ccy = p.y - P.h / 2, cdone = [];
      cellsFor(L, p.x, function (cell) {
        var list = cell.cams; if (!list) return;
        for (var k = 0; k < list.length; k++) {
          var ci = list[k]; if (cdone.indexOf(ci) >= 0) continue; cdone.push(ci);
          var c = L.cams[ci], ddx = ccx - c.x, ddy = ccy - c.y, dist = Math.hypot(ddx, ddy);
          if (dist > c.range || dist < 1) continue;
          var da = Math.atan2(ddy, ddx) - camAngle(c, t1); da = Math.atan2(Math.sin(da), Math.cos(da));
          if (Math.abs(da) > c.fov || !clearLine(c, ccx, ccy)) continue;
          if (g.camLast[ci] < t0 - DT * 1.5) { g.camSince[ci] = t0; g.ev.push('spot', ci); }
          g.camLast[ci] = t1;
          if (t1 - g.camSince[ci] >= c.lock && t1 >= g.camCool[ci]) {
            g.shots.push({ x: c.x + ddx / dist * 26, y: c.y + ddy / dist * 26, vx: ddx / dist * c.speed, vy: ddy / dist * c.speed, life: (c.range + 260) / c.speed });
            g.camCool[ci] = t1 + c.cool; g.camSince[ci] = t1; g.ev.push('shot', ci);
          }
        }
      });
    }
    // 子彈：直線飛，撞到牆就沒了
    for (var si = g.shots.length - 1; si >= 0; si--) {
      var sh = g.shots[si], gone = false; sh.x += sh.vx * DT; sh.y += sh.vy * DT; sh.life -= DT;
      if (sh.life <= 0) gone = true;
      else {
        var sgc = L.grid[Math.floor(sh.x / COL)], sgl = sgc && sgc.solids;
        if (sgl) for (var sk = 0; sk < sgl.length; sk++) { var ss = L.solids[sgl[sk]]; if (sh.x > ss.x && sh.x < ss.x + ss.w && sh.y > ss.y && sh.y < ss.y + ss.h) { gone = true; break; } }
      }
      if (!gone && !p.dead && sh.x > hx0 - 6 - pad && sh.x < hx1 + 6 + pad && sh.y > hy0 - 6 - pad && sh.y < hy1 + 6 + pad) { kill(g, 'shot'); gone = true; }
      if (gone) g.shots.splice(si, 1);
    }

    // 加速環：穿過去就被彈出去（不用按鍵）；傳送口：鑽進去從另一頭出來，速度不變
    if (p.gcd > 0) p.gcd -= DT;
    if (p.pcd > 0) p.pcd -= DT;
    if (!p.dead && (L.gates.length || L.ports.length)) {
      var pcx = p.x, pcy = p.y - P.h / 2;
      cellsFor(L, p.x, function (cell) {
        var list = cell.gates, k, o;
        if (list && p.gcd <= 0) for (k = 0; k < list.length; k++) {
          o = L.gates[list[k]];
          if (Math.abs(o.x - pcx) < (o.rw || o.r) && Math.abs(o.y - pcy) < (o.rh || o.r)) { p.vx = o.vx; p.vy = o.vy; p.cut = false; p.ground = false; p.ride = -1; p.gcd = 0.3; g.ev.push('gate', list[k]); break; }
        }
        list = cell.ports;
        if (list && p.pcd <= 0) for (k = 0; k < list.length; k++) {
          o = L.ports[list[k]];
          if (Math.abs(o.x - pcx) < o.r && Math.abs(o.y - pcy) < o.r + 8) { p.x += o.tx - o.x; p.y += o.ty - o.y; p.ground = false; p.ride = -1; p.pcd = 0.5; g.ev.push('port', list[k]); break; }
        }
      });
    }

    // 掉出畫面
    g.sec = L.maze ? Math.min(g.cp, L.secs.length - 1) : findSec(L, p.x, g.sec);
    if (!p.dead && p.y - P.h > L.secs[g.sec].killY) kill(g, 'fall');

    if (!p.dead) {
      cellsFor(L, p.x, function (cell) {
        var list = cell.teas, k, i, o;
        if (list) for (k = 0; k < list.length; k++) {
          i = list[k]; if (g.teaGot[i]) continue; o = L.teas[i];
          if (Math.abs(o.x - p.x) < 34 && o.y > p.y - P.h - 26 && o.y < p.y + 22) { g.teaGot[i] = 1; g.teaCount++; g.ev.push('tea', i); }
        }
        list = cell.cps;
        if (list) for (k = 0; k < list.length; k++) {
          i = list[k]; o = L.cps[i];
          if (i > g.cp && ((p.ground && Math.abs(o.x - p.x) < (o.r || 60) && Math.abs(o.y - p.y) < 3) || (o.wide && Math.abs(o.x - p.x) < o.wide && p.y > o.y - 110 && p.y < o.y + 70))) { g.cp = i; g.flip = 0; g.flipLeft = 0; g.ev.push('cp', i); }
        }
      });
      while (g.nextTrig < L.trigs.length && p.x >= L.trigs[g.nextTrig].x) { g.ev.push('msg', L.trigs[g.nextTrig].id); g.nextTrig++; }
      if (L.goal && p.ground && p.x >= L.goal.x && (!L.maze || p.x < L.goal.x + 200) && Math.abs(p.y - L.goal.y) < 3) { g.won = true; g.ev.push('win'); }
    }

    g.t = t1; g.frame++;
  }

  return {
    DT: DT, COL: COL, P: P,
    indexLevel: indexLevel, sliceLevel: sliceLevel, newGame: newGame, respawn: respawn, step: step,
    posOf: posOf, beamAngle: beamAngle, timedOn: timedOn, timedUntilOn: timedUntilOn, shotList: shotList,
    crumbleSolid: crumbleSolid, crumbleIdle: crumbleIdle, wave: wave, slam: slam, findSec: findSec, camAngle: camAngle, camReach: camReach
  };
});
