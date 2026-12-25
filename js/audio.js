// 翻身 FLIP — 音效、環境聲與配樂（全部用 Web Audio 即時合成，沒有音檔）
// 對外：init / play(名稱, 參數) / scene(場景) / amb({環境聲音量}) / intensity / mute / muted / resetCombo
var Sfx = (function () {
  'use strict';
  var ac = null, G = null, master, sfxBus, musBus, ambBus, delay, bright, bassLP, loops;
  var muted = false, timer = null, step = 0, nextT = 0, intensity = 0, combo = 0;
  var want = 'title', wantMenu = true, cur = null, trk = null;
  var MUS = 0.44; // 配樂的基本音量

  function mkGain(c, v, to) { var g = c.createGain(); g.gain.value = v; g.connect(to); return g; }
  function mkFilter(c, type, f, q, to) { var b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || 0.7; if (to) b.connect(to); return b; }
  // 接線：音效、配樂、環境聲三條 → 總音量 → 壓縮器（很多聲音疊在一起也不會破音）→ 喇叭
  function graph(c) {
    var o = { loops: {} };
    o.comp = c.createDynamicsCompressor(); o.comp.threshold.value = -16; o.comp.knee.value = 12; o.comp.ratio.value = 5; o.comp.attack.value = 0.004; o.comp.release.value = 0.2; o.comp.connect(c.destination);
    o.master = mkGain(c, muted ? 0 : 0.85, o.comp);
    o.sfx = mkGain(c, 0.9, o.master); o.mus = mkGain(c, MUS, o.master); o.amb = mkGain(c, 0, o.master);
    o.delay = c.createDelay(1); o.delay.delayTime.value = 0.34;
    var fb = c.createGain(); fb.gain.value = 0.32;
    var lp = mkFilter(c, 'lowpass', 2200, 0.7);
    o.delay.connect(lp); lp.connect(fb); fb.connect(o.delay); lp.connect(o.mus);
    o.bright = mkFilter(c, 'lowpass', 2800, 0.7, o.mus); // 方波、鋸齒波先磨掉刺耳的高頻
    o.bassLP = mkFilter(c, 'lowpass', 520, 0.9, o.mus);
    return o;
  }
  function use(c, o) { ac = c; G = o; if (!o) return; master = o.master; sfxBus = o.sfx; musBus = o.mus; ambBus = o.amb; delay = o.delay; bright = o.bright; bassLP = o.bassLP; loops = o.loops; }

  function wake() { var p = ac.resume(); if (p && p.catch) p.catch(function () { }); } // 手機可能拒絕（不是在點擊當下），下次點擊再試
  function init() {
    if (ac) { if (ac.state !== 'running' && ac.state !== 'closed' && !document.hidden) wake(); return; } // iPhone 接完電話、鎖過螢幕會停在 interrupted，也要叫醒
    var c; try { c = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    use(c, graph(c));
    scene(want, wantMenu);
  }
  // 切到別的分頁就整個停下來，回來再接著播
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', function () {
    if (!ac || !ac.suspend) return;
    if (document.hidden) { var p = ac.suspend(); if (p && p.catch) p.catch(function () { }); } else wake();
  });

  function tone(bus, t, freq, dur, type, vol, slide, attack) {
    var o = ac.createOscillator(), g = ac.createGain();
    g.gain.value = 0; // 排定的音量要到 t 才生效，在那之前先歸零，不然起音的那一個取樣點會以全音量漏出來（喀一聲）
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.03);
    return g;
  }
  function nbuf() {
    if (!G.nbuf) { G.nbuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); var d = G.nbuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    return G.nbuf;
  }
  // 雜訊：freq2 有給的話，濾波頻率會在這段時間內滑過去（風聲、咻一聲）
  function noise(bus, t, dur, vol, freq, q, type, freq2, attack) {
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    g.gain.value = 0; s.buffer = nbuf(); s.loop = true; f.type = type || 'bandpass'; f.frequency.value = freq; f.frequency.setValueAtTime(freq, t); f.Q.value = q || 1;
    if (freq2) f.frequency.exponentialRampToValueAtTime(freq2, t + dur);
    if (attack) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); } else g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }

  // 五聲音階（A 羽調式）：0 3 5 7 10
  var PENTA = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
  function hz(semi) { return 220 * Math.pow(2, semi / 12); }

  // ---------- 音效 ----------
  // 出局的聲音：每一種陷阱各有一種，聽聲音就知道撞到什麼。
  // 手機喇叭幾乎放不出三百赫茲以下，所以低沉的聲音都疊了一層中頻，小喇叭才聽得出差別。
  function crackle(t, n, gap, f, v) { for (var k = 0; k < n; k++) noise(sfxBus, t + k * gap + Math.random() * gap * 0.3, 0.035, v, f + Math.random() * 2000, 1.2, 'highpass'); }
  function many(fs, fn) { fs.forEach(fn); }
  var DIE = {
    // --- 電 ---
    zap: function (t) { crackle(t, 7, 0.04, 4200, 0.26); tone(sfxBus, t, 2300, 0.07, 'square', 0.08, 400); tone(sfxBus, t + 0.12, 1700, 0.06, 'square', 0.06, 300); }, // 漏電裸線：劈啪亂跳
    arc: function (t) { noise(sfxBus, t, 0.06, 0.4, 3000, 0.7, 'highpass'); tone(sfxBus, t, 1500, 0.1, 'sawtooth', 0.16, 180); tone(sfxBus, t + 0.05, 240, 0.4, 'sawtooth', 0.09, 225); tone(sfxBus, t + 0.05, 720, 0.4, 'sawtooth', 0.13, 675); tone(sfxBus, t + 0.05, 741, 0.4, 'square', 0.06, 696); }, // 定時電弧：啪一大聲，拖一條嗡
    wire: function (t) { for (var k = 0; k < 4; k++) { tone(sfxBus, t + k * 0.1, 360, 0.06, 'square', 0.12, 350); tone(sfxBus, t + k * 0.1, 120, 0.07, 'sawtooth', 0.18, 118); noise(sfxBus, t + k * 0.1, 0.03, 0.12, 3600, 1.5); } }, // 外露電線：茲、茲、茲、茲
    flood: function (t) { noise(sfxBus, t, 0.35, 0.32, 1500, 0.6, 'lowpass', 350); many([420, 560, 380, 690], function (f, i) { tone(sfxBus, t + 0.08 + i * 0.075, f, 0.08, 'sine', 0.2, f * 1.9); }); crackle(t + 0.03, 3, 0.09, 5000, 0.12); }, // 漏電的積水：噗通、冒泡
    // --- 雷射 ---
    beam: function (t) { tone(sfxBus, t, 2800, 0.42, 'sine', 0.2, 220); tone(sfxBus, t, 1400, 0.36, 'sawtooth', 0.09, 140); noise(sfxBus, t + 0.04, 0.4, 0.15, 5200, 1, 'highpass'); }, // 旋轉雷射：咻——一路燒下來
    grid: function (t) { many([1760, 1320, 990], function (f, i) { tone(sfxBus, t + i * 0.055, f, 0.11, 'sawtooth', 0.12, f * 0.45); tone(sfxBus, t + i * 0.055, f * 2, 0.07, 'sine', 0.1, f); }); noise(sfxBus, t + 0.1, 0.3, 0.13, 6500, 1.4, 'highpass'); }, // 地面雷射網：啾啾啾，接燒焦聲
    trip: function (t) { tone(sfxBus, t, 3200, 0.1, 'sine', 0.16, 900); many([0.1, 0.24], function (d) { tone(sfxBus, t + d, 1245, 0.09, 'square', 0.1); tone(sfxBus, t + d, 1865, 0.09, 'square', 0.05); }); }, // 雷射絆線：觸動警報，嗶、嗶
    scan: function (t) { tone(sfxBus, t, 500, 0.2, 'triangle', 0.24, 2400); tone(sfxBus, t + 0.2, 2400, 0.22, 'triangle', 0.24, 420); tone(sfxBus, t, 503, 0.4, 'sine', 0.06, 1300); }, // 掃描線：往上掃、往下掃
    togbar: function (t) { many([1047, 523, 1397, 392, 784, 262], function (f, i) { tone(sfxBus, t + i * 0.045, f, 0.042, 'square', 0.13); }); }, // 換面光柵：數位亂碼
    // --- 金屬與重物 ---
    fan: function (t) { for (var k = 0; k < 6; k++) { noise(sfxBus, t + k * 0.05, 0.034, 0.46 - k * 0.05, 2300, 3); tone(sfxBus, t + k * 0.05, 900 - k * 70, 0.035, 'sawtooth', 0.12); } }, // 風扇：葉片連打
    hook: function (t) { many([523, 787, 1231, 1873, 2650], function (f, i) { tone(sfxBus, t, f, 0.75 - i * 0.1, 'sine', 0.15 - i * 0.02); }); noise(sfxBus, t, 0.03, 0.35, 2600, 1); }, // 吊鉤：噹——
    press: function (t) { tone(sfxBus, t, 95, 0.4, 'sine', 0.42, 34); tone(sfxBus, t, 420, 0.16, 'triangle', 0.26, 90); noise(sfxBus, t, 0.2, 0.42, 700, 0.6, 'lowpass'); noise(sfxBus, t + 0.13, 0.22, 0.13, 2900, 5); }, // 沖壓機：砰，再洩一口氣
    drop: function (t) { tone(sfxBus, t, 640, 0.09, 'triangle', 0.36, 380); tone(sfxBus, t + 0.13, 520, 0.07, 'triangle', 0.18, 330); tone(sfxBus, t + 0.22, 470, 0.05, 'triangle', 0.09, 320); }, // 掉下來的東西：叩、叩、叩
    // --- 其他 ---
    flame: function (t) { noise(sfxBus, t, 0.55, 0.42, 420, 0.7, 'bandpass', 2000, 0.07); noise(sfxBus, t + 0.1, 0.4, 0.13, 900, 0.8, 'bandpass', 420); tone(sfxBus, t, 210, 0.3, 'sawtooth', 0.07, 70); }, // 快炒爐：轟的一把火
    heat: function (t) { noise(sfxBus, t, 0.5, 0.18, 7000, 0.8, 'highpass', 3500, 0.02); }, // 發燙的地板：嘶——
    shard: function (t) { many([2100, 2900, 3700, 4500, 3300, 5100], function (f, i) { tone(sfxBus, t + i * 0.03, f * (0.94 + Math.random() * 0.12), 0.18, 'sine', 0.1); }); noise(sfxBus, t, 0.12, 0.2, 6500, 1, 'highpass'); }, // 碎玻璃
    msg: function (t) { many([0, 0.09, 0.18], function (d) { tone(sfxBus, t + d, 880, 0.07, 'sine', 0.18); tone(sfxBus, t + d, 932, 0.07, 'square', 0.05); }); tone(sfxBus, t + 0.27, 1175, 0.2, 'sine', 0.18, 300); }, // 主管訊息：叮叮叮連發，最後垮掉
    shot: function (t) { noise(sfxBus, t, 0.09, 1.1, 1300, 0.6); tone(sfxBus, t, 700, 0.09, 'square', 0.3, 120); tone(sfxBus, t + 0.06, 2500, 0.36, 'sine', 0.18, 950); }, // 監視器開槍：砰，跳彈
    fall: function (t) { tone(sfxBus, t, 950, 0.55, 'sine', 0.2, 170); noise(sfxBus, t + 0.05, 0.4, 0.05, 1200, 0.8, 'bandpass', 300); } // 掉下去：一路往下的哨音
  };
  function die(t, by) {
    var f = DIE[by], v = by ? 0.3 : 1, d = by ? 0.24 : 0;
    if (f) f(t); else if (by) { noise(sfxBus, t, 0.09, 0.24, 1500, 0.9); tone(sfxBus, t, 520, 0.16, 'triangle', 0.16, 110); } // 還沒有專屬聲音的：一般撞擊
    // 不管怎麼出局，後面都小聲接同一個往下掉的收尾，認得出「又掛了」；放後面一點才不會蓋掉陷阱自己的聲音
    tone(sfxBus, t + d, 420, 0.35, 'sawtooth', 0.16 * v, 60); noise(sfxBus, t + d, 0.3, 0.2 * v, 900, 0.5);
  }

  function play(name, arg) {
    if (!ac || muted) return;
    var t = ac.currentTime, v;
    switch (name) {
      case 'jump': tone(sfxBus, t, 300, 0.13, 'triangle', 0.16, 560); break;
      case 'land': combo = 0; noise(sfxBus, t, 0.07, 0.1, 380, 0.7, 'lowpass'); break;
      case 'landBig': combo = 0; tone(sfxBus, t, 150, 0.28, 'sine', 0.34, 46); noise(sfxBus, t, 0.16, 0.16, 300, 0.6, 'lowpass'); tone(delay, t, hz(12), 0.3, 'triangle', 0.07); break;
      case 'rare': [12, 16, 19, 24, 28, 31, 36].forEach(function (s, i) { tone(sfxBus, t + i * 0.055, hz(s), 0.5, 'triangle', 0.17); tone(delay, t + i * 0.055, hz(s + 12), 0.35, 'sine', 0.07); }); noise(sfxBus, t, 0.5, 0.05, 6000, 1.5, 'highpass'); break;
      case 'node': // 連續借力時音高一路往上
        var n = PENTA[Math.min(combo, PENTA.length - 1)]; combo++;
        tone(sfxBus, t, hz(n + 12), 0.32, 'triangle', 0.24); tone(sfxBus, t, hz(n + 24), 0.2, 'sine', 0.1);
        tone(delay, t, hz(n + 12), 0.2, 'triangle', 0.08);
        break;
      case 'boost': combo++; tone(sfxBus, t, 180, 0.3, 'sawtooth', 0.12, 900); noise(sfxBus, t, 0.25, 0.1, 1800, 0.8); break;
      case 'gate': combo++; tone(sfxBus, t, 240, 0.26, 'sawtooth', 0.1, 1200); tone(sfxBus, t, 480, 0.2, 'triangle', 0.1, 1500); noise(sfxBus, t, 0.2, 0.08, 2400, 0.8); break;
      case 'pad': combo++; tone(sfxBus, t, 160, 0.3, 'sine', 0.26, 760); tone(sfxBus, t, 320, 0.22, 'square', 0.05, 1500); noise(sfxBus, t, 0.28, 0.14, 700, 1, 'bandpass', 3600); break; // 彈射板：氣壓噴出去
      case 'port': tone(sfxBus, t, 1200, 0.22, 'sine', 0.14, 300); tone(sfxBus, t + 0.09, 300, 0.25, 'sine', 0.14, 1300); break;
      case 'spot': tone(sfxBus, t, 1320, 0.07, 'square', 0.05, 1320); tone(sfxBus, t + 0.09, 1320, 0.07, 'square', 0.05, 1320); break;
      case 'shot': tone(sfxBus, t, 900, 0.14, 'sawtooth', 0.1, 160); noise(sfxBus, t, 0.1, 0.09, 3200, 0.7); break;
      case 'flip': tone(sfxBus, t, 520, 0.1, 'square', 0.06, 780); tone(sfxBus, t + 0.07, 780, 0.16, 'square', 0.06, 1040); break;
      case 'spring': tone(sfxBus, t, 140, 0.28, 'sine', 0.3, 520); tone(sfxBus, t, 280, 0.2, 'triangle', 0.1, 900); break;
      case 'crumble': noise(sfxBus, t, 0.3, 0.14, 700, 0.6); break;
      case 'glass': // 踩到玻璃：先裂一聲，再碎
        tone(sfxBus, t, 3100, 0.05, 'square', 0.04, 1800);
        [2300, 3000, 3900, 4700].forEach(function (f, i) { tone(sfxBus, t + 0.05 + i * 0.022, f * (0.94 + Math.random() * 0.12), 0.18, 'sine', 0.06); });
        noise(sfxBus, t + 0.04, 0.16, 0.1, 6500, 1, 'highpass'); break;
      case 'die': die(t, arg); break;
      case 'slam': v = arg == null ? 1 : arg; tone(sfxBus, t, 78, 0.32, 'sine', 0.4 * v, 36); noise(sfxBus, t, 0.2, 0.26 * v, 200, 0.6, 'lowpass'); tone(sfxBus, t, 330, 0.05, 'square', 0.05 * v); noise(sfxBus, t, 0.06, 0.08 * v, 2400, 6); break; // 沖壓機砸下來
      case 'zapOn': v = arg == null ? 1 : arg; noise(sfxBus, t, 0.05, 0.16 * v, 4800, 1, 'highpass'); noise(sfxBus, t + 0.06, 0.04, 0.12 * v, 5600, 1, 'highpass'); tone(sfxBus, t, 110, 0.16, 'sawtooth', 0.09 * v, 100); break; // 電弧通電的瞬間
      case 'laserOn': v = arg == null ? 1 : arg; tone(sfxBus, t, 900, 0.12, 'triangle', 0.1 * v, 2000); break; // 定時的雷射亮起來
      case 'thunder': noise(sfxBus, t, 0.16, 0.45, 900, 0.7); noise(sfxBus, t + 0.05, 1.9, 1.4, 170, 0.6, 'lowpass', 60); noise(sfxBus, t + 0.5, 2.6, 0.9, 90, 0.6, 'lowpass'); break;
      case 'step': // 腳步聲：很小聲；雨天帶一點水聲，室內是鋼板
        noise(sfxBus, t, 0.05, 0.3, 420, 0.7, 'lowpass'); tone(sfxBus, t, 170, 0.04, 'sine', 0.04, 90);
        if (arg === 'wet') noise(sfxBus, t, 0.07, 0.03, 3400, 1, 'highpass');
        else if (arg === 'metal') tone(sfxBus, t, 780 + Math.random() * 160, 0.04, 'triangle', 0.018);
        break;
      case 'cp': [0, 7, 12, 19].forEach(function (s, i) { tone(sfxBus, t + i * 0.07, hz(s + 12), 0.3, 'triangle', 0.16); }); break;
      case 'tea': [12, 19, 24].forEach(function (s, i) { tone(sfxBus, t + i * 0.045, hz(s + 12), 0.2, 'square', 0.06); tone(sfxBus, t + i * 0.045, hz(s + 12), 0.22, 'sine', 0.14); }); break;
      case 'msg': tone(sfxBus, t, 880, 0.09, 'sine', 0.12); tone(sfxBus, t + 0.1, 1175, 0.14, 'sine', 0.12); break;
      case 'ui': tone(sfxBus, t, 660, 0.07, 'triangle', 0.12); break;
      case 'win': [0, 3, 7, 12, 15, 19, 24].forEach(function (s, i) { tone(sfxBus, t + i * 0.11, hz(s), 0.6, 'triangle', 0.18); tone(delay, t + i * 0.11, hz(s + 12), 0.4, 'sine', 0.06); }); break;
    }
  }

  // ---------- 環境聲：一直響著的聲音，主程式每一格告訴這裡各種聲音現在該多大聲 ----------
  function loopNoise(type, freq, q) { var s = ac.createBufferSource(); s.buffer = nbuf(); s.loop = true; var f = mkFilter(ac, type, freq, q); s.connect(f); s.start(0, Math.random()); return f; }
  function osc(type, freq, to, vol) { var o = ac.createOscillator(); o.type = type; o.frequency.value = freq; if (vol == null) o.connect(to); else o.connect(mkGain(ac, vol, to)); o.start(); return o; }
  function lfo(freq, depth, param, type) { var o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine'; o.frequency.value = freq; g.gain.value = depth; o.connect(g); g.connect(param); o.start(); }
  var AMB = { // 每一種回傳自己最大聲時的音量
    wind: function (out) { // 風：一陣一陣的呼嘯，上面疊一點尖的哨音
      var a = loopNoise('bandpass', 520, 0.8), b = loopNoise('bandpass', 1700, 3.5), tr = mkGain(ac, 0.75, out);
      a.connect(tr); b.connect(mkGain(ac, 0.2, tr)); lfo(0.19, 250, a.frequency); lfo(0.31, 520, b.frequency); lfo(0.27, 0.25, tr.gain);
      return 0.2;
    },
    rain: function (out) { loopNoise('highpass', 2400, 0.7).connect(mkGain(ac, 0.42, out)); loopNoise('lowpass', 300, 0.7).connect(mkGain(ac, 0.6, out)); return 0.045; },
    hum: function (out) { // 漏電：五十赫茲的嗡嗡聲，被一個很快的方波切得一顫一顫
      var f = mkFilter(ac, 'bandpass', 900, 0.6), tr = mkGain(ac, 0.6, out); f.connect(tr);
      osc('sawtooth', 100, f); osc('square', 50, f, 0.7); lfo(27, 0.38, tr.gain, 'square');
      return 0.1;
    },
    laser: function (out) { osc('sine', 1480, out, 0.5); osc('sine', 1486.5, out, 0.5); osc('sine', 2963, out, 0.14); return 0.018; }, // 雷射：兩個很近的高音互相拍打
    saw: function (out) { // 風扇、鋸片：低沉的馬達聲，葉片一片一片掃過
      var f = mkFilter(ac, 'lowpass', 900, 0.8), tr = mkGain(ac, 0.55, out); f.connect(tr);
      osc('sawtooth', 78, f); loopNoise('bandpass', 1500, 1).connect(mkGain(ac, 0.25, tr)); lfo(21, 0.42, tr.gain);
      return 0.06;
    },
    belt: function (out) { var tr = mkGain(ac, 0.7, out); loopNoise('lowpass', 170, 0.8).connect(tr); lfo(6.5, 0.3, tr.gain); return 0.3; }, // 輸送帶：低低的滾動聲
    lowg: function (out) { osc('sine', 220, out, 0.5); osc('sine', 329.63, out, 0.35); var o = osc('sine', 441.2, out, 0.25); lfo(0.4, 3, o.frequency); return 0.024; } // 磁浮區：飄著的和聲
  };
  function ambSet(name, level) {
    var L = loops[name];
    if (!L) { if (level < 0.01 || !AMB[name]) return; var g = mkGain(ac, 0, ambBus); L = loops[name] = { g: g, vol: AMB[name](g), v: 0 }; }
    if (Math.abs(level - L.v) < 0.01 && !(level === 0 && L.v > 0)) return;
    L.v = level; L.g.gain.setTargetAtTime(level * L.vol, ac.currentTime, 0.14);
  }
  function amb(o) {
    if (!ac) return;
    for (var k in o) ambSet(k, o[k]);
    if (o.hum > 0.25 && !muted && Math.random() < 0.05) noise(ambBus, ac.currentTime, 0.03, 0.07 * o.hum, 4600, 1, 'highpass'); // 靠近漏電的地方，偶爾啪一聲
  }

  // ---------- 配樂 ----------
  // 一小節 16 格。旋律、低音、琶音都寫成 16 個字的字串：「.」是空拍，其餘是音（0–9、a–z 代表 0–35）。
  //   mel  音階上的第幾個音（7 個音一個八度）      bass 相對這一小節和弦根音（0 根音、4 五度、7 高八度）
  //   arp  和弦的第幾個音（0 1 2，3 4 5 是高八度）  鼓   x 是重拍、o 是輕拍
  // root 是音階第 0 個音離 A3 幾個半音；mo/bo/po/ao/so 是旋律、低音、長音、琶音、和弦刺點各自往上下移幾個音。
  // at 是「進度到多少才加進來」：一開始只有旋律，越接近終點越熱鬧。
  var MINOR = [0, 2, 3, 5, 7, 8, 10], MAJOR = [0, 2, 4, 5, 7, 9, 11];
  // 主題：標題畫面用小調慢慢彈；最終章換成大調、加上鼓再出現一次——同一段旋律，翻身了
  var THEME = ['0.3.6.3.7.6.3...', '4.3.0..3..0.....', '6.7.a.7.6.3.6...', '3.0...3.0.....2.', '7.a.d.a.7a7.6...', '6.3.6.7.6.3.....', 'a.7.6.7.a.d.e...', 'd.a.7.6.3...0...'];
  var NONE = '................';
  var TR = {
    // 標題：夜裡的城市，古箏一樣的撥弦慢慢彈，沒有鼓
    title: { spb: 0.2, root: 0, scale: MINOR, bars: 8, chords: [0, 5, 2, 6, 0, 5, 3, 6], mel: THEME, lead: 'pluck', lv: 0.13, dly: 0.5,
      bass: '0...............', bassType: 'sine', bo: -7, bd: 1.8, bv: 0.07, pad: 0.05, po: -7,
      arp: [NONE, '............5...', NONE, '........4.......'], ao: 14, av: 0.03 },
    // 第一章 加班夜：社畜的夜晚。拍子切得很碎、打字聲停不下來、訊息通知和錯誤提示音一直插進來
    c1: { spb: 0.12, root: 0, scale: MINOR, bars: 8, chords: [0, 0, 5, 6, 0, 0, 3, 4],
      mel: ['7.6.7.4...3.4.6.', '7.7.a.9.7...6.4.', '9.7.9.a...9.7.5.', '8.6.8.a.b...a.8.', '7.6.7.4...3.4.6.', 'b.a.9.7.6.7.9...', 'a.9.a.c.a...9.7.', 'b...b.b...a.b...'],
      lead: 'sq', lv: 0.11, ld: 0.17, dly: 0.25,
      bass: ['0..0.0..0.7.0.4.', '0.0..0.7..0.4.0.'], bassType: 'square', bo: -7, bd: 0.1, bv: 0.07,
      arp: '0120120120120123', ao: 7, av: 0.028,
      dr: { i: ['xo.xxo.x.xo.xxo.', 'x.xo.xxo.x.xxo.x'], k: ['x..x..x...x..x..', 'x..x..x..x..x.x.'], s: '....x.......x..x',
        p: [NONE, NONE, NONE, '............x...', NONE, NONE, NONE, '........x.......'], z: [NONE, '..............x.', NONE, NONE, NONE, '......x.........', NONE, '..............xx'] },
      at: { k: 0.08, s: 0.22, arp: 0.4 } },
    // 第二章 颱風夜：風雨裡往上爬。二胡一樣的長音、滾動的鼓、每四小節一陣風掃過
    c2: { spb: 0.14, root: -7, scale: MINOR, bars: 8, chords: [0, 0, 5, 6, 0, 3, 5, 4],
      mel: ['7.......b.......', 'a...9...7.......', '9.......c.......', 'b...a...8.......', '7.......b...e...', 'd...c...a.......', 'c...b...9...7...', '8.......b.a.8...'],
      lead: 'erhu', lv: 0.14, ld: 0.85, dly: 0.3,
      bass: '0.00.00.0.00.070', bo: -7, bd: 0.13, bv: 0.085, pad: 0.045, padType: 'triangle',
      dr: { t: ['x..x..x.x..x..x.', 'x..x..x.x..x..x.', 'x..x..x.x..x..x.', 'x..x..x.x.x.xxxx'], k: 'x.......x.......', s: '....x.......x...', h: 'o.o.o.o.o.o.o.o.', w: [NONE, NONE, NONE, 'x...............'] },
      at: { t: 0.05, k: 0.15, s: 0.3, h: 0.55 } },
    // 第三章 玻璃帷幕：半夜潛進大樓。玻璃一樣的鈴聲琶音、很少的低音、輕輕的敲擊
    c3: { spb: 0.155, root: -5, scale: MINOR, bars: 8, chords: [0, 5, 3, 4, 0, 5, 3, 6],
      mel: ['........b...9...', 'a.......7.......', '........9...a...', 'b.......d...b...', '........e...d...', 'b.......9.......', '........a...9...', '8...........6...'],
      lead: 'bell', lv: 0.09, ld: 0.5, dly: 0.6,
      arp: ['0.2.3.4.3.2.4.3.', '0.2.3.5.4.3.2.3.'], ao: 7, av: 0.045,
      bass: '0.........0.4...', bassType: 'triangle', bo: -7, bd: 0.5, bv: 0.11, pad: 0.035,
      dr: { i: '....x.......x...', k: 'x.........x.....', h: 'o.o.o.o.o.o.o.o.' },
      at: { k: 0.3, h: 0.55 } },
    // 第四章 發表會：舞台、燈光、觀眾。四拍踩到底的電子舞曲，一聽就記得的主旋律
    c4: { spb: 0.117, root: -9, scale: MINOR, bars: 8, chords: [0, 5, 2, 6],
      mel: ['7.7.9.7.b...9.7.', 'c.c.b.9.b.......', '9.9.b.9.d...b.9.', 'd.d.c.b.a...8...', '7.7.9.7.b...9.7.', 'c.c.b.9.b...c.e.', 'g...e...d...b...', 'd.d.c.b.d.......'],
      lead: 'sq', lv: 0.1, ld: 0.2, dly: 0.35, mo: 7,
      bass: '..0.0.7...0.0.7.', bo: -7, bd: 0.12, bv: 0.09,
      stab: 'x..x..x...x..x..', so: 7, arp: '0.3.2.3.0.3.2.3.', ao: 14, av: 0.028,
      dr: { k: 'x...x...x...x...', c: '....x.......x...', o: '..x...x...x...x.', h: 'oooooooooooooooo' },
      at: { c: 0.12, o: 0.22, stab: 0.3, arp: 0.6, h: 0.72 } },
    // 第五章 量產前夜：無塵室和產線。時鐘一樣的滴答、機器的金屬敲擊、一格一格走的低音，倒數的緊張感
    c5: { spb: 0.136, root: -10, scale: MINOR, bars: 8, chords: [0, 0, 5, 6, 0, 0, 3, 4],
      mel: ['7.....7.9.7.....', '........6.7.9...', '9.....9.b.9.....', '........a.9.8...', '7.....7.9.7.....', '........b.a.9...', 'a.....a.c.a.....', 'b...........b.b.'],
      lead: 'saw', lv: 0.1, ld: 0.26, dly: 0.45, mo: 7,
      bass: '0.0.7.0.0.0.7.0.', bassType: 'square', bo: -7, bd: 0.09, bv: 0.06, pad: 0.035,
      arp: '0.3.0.3.2.3.0.3.', ao: 7, av: 0.028,
      dr: { i: 'xoooxoooxoooxooo', m: '....x.......x.x.', k: 'x.....x.x.....x.', s: '....x.......x...' },
      at: { k: 0.18, arp: 0.5, s: 0.62 } },
    // 最終章 翻身：前八小節是往上衝的新旋律，後八小節是標題那段主題——這次是大調、有鼓、有和聲
    c6: { spb: 0.125, root: -9, scale: MAJOR, bars: 16, chords: [0, 4, 5, 3, 0, 4, 3, 4],
      mel: ['b...e...f.g.i...', 'g...f...e.f.b...', 'c...e...f.g.j...', 'i...g...f.e.f...', 'g.g.i...j...i.g.', 'f.f.g...i...g.f.', 'e.f.g.i.j...l...', 'k...i...j.i.g.f.',
        '5.8.b.8.c.b.8...', '9.8.5..8..5.....', 'b.c.f.c.b.8.b...', '8.5...8.5.....7.', 'c.f.i.f.cfc.b...', 'b.8.b.c.b.8.....', 'f.c.b.c.f.i.j...', 'i.f.c.b.8...5...'],
      lead: 'saw', lv: 0.115, ld: 0.32, dly: 0.4,
      bass: '0.0.0.0.0.0.0.4.', bo: -7, bd: 0.11, bv: 0.085, pad: 0.04, padType: 'triangle',
      stab: 'x.....x...x.....', so: 7, arp: '0.1.2.3.2.1.2.3.', ao: 14, av: 0.03,
      dr: { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.', t: [NONE, NONE, NONE, NONE, NONE, NONE, NONE, '............xxxx'] },
      at: { h: 0.1, arp: 0.35 } }
  };

  function val(c) { return c === '.' || c === '' ? -1 : c <= '9' ? +c : c.charCodeAt(0) - 87; }
  function pick(a, bar) { return typeof a === 'string' ? a : a[bar % a.length]; }
  function deg(T, d) { var n = T.scale.length, o = Math.floor(d / n); return T.root + T.scale[d - o * n] + 12 * o; }

  function erhu(t, f, d, v) { // 二胡：音頭滑上去，拉長了才開始抖
    var o = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.972, t); o.frequency.linearRampToValueAtTime(f, t + 0.08);
    l.frequency.value = 5.6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.008, t + 0.35); l.connect(lg); lg.connect(o.frequency);
    g.gain.value = 0; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.42, t + 0.07); g.gain.setValueAtTime(v * 0.42, t + d * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(bright); o.start(t); l.start(t); o.stop(t + d + 0.05); l.stop(t + d + 0.05);
  }
  function lead(T, t, f) {
    var v = T.lv || 0.12, d = T.ld || 0.4, send = T.dly == null ? 0.4 : T.dly;
    switch (T.lead) {
      case 'sq': tone(bright, t, f, d, 'square', v * 0.42); tone(musBus, t, f, d * 0.8, 'triangle', v * 0.5); break;
      case 'saw': tone(bright, t, f, d, 'sawtooth', v * 0.42); tone(bright, t, f * 1.007, d, 'sawtooth', v * 0.3); tone(musBus, t, f, d * 0.7, 'triangle', v * 0.3); break;
      case 'bell': tone(musBus, t, f, d * 1.6, 'sine', v); tone(musBus, t, f * 2, d * 0.8, 'sine', v * 0.3); tone(musBus, t, f * 3.01, d * 0.35, 'sine', v * 0.12); break;
      case 'erhu': erhu(t, f, d, v); break;
      default: tone(musBus, t, f, 0.5, 'triangle', v); tone(musBus, t, f * 2.005, 0.18, 'sine', v * 0.4);
    }
    if (send) tone(delay, t, f, 0.3, 'triangle', v * send);
  }
  function drum(k, t, v, spb) {
    switch (k) {
      case 'k': tone(musBus, t, 125, 0.17, 'sine', 0.22 * v, 42); break;                                                     // 大鼓
      case 's': noise(musBus, t, 0.12, 0.09 * v, 1900, 0.8); tone(musBus, t, 190, 0.08, 'triangle', 0.08 * v, 110); break;   // 小鼓
      case 'h': noise(musBus, t, 0.03, 0.05 * v, 7000, 1.2, 'highpass'); break;                                              // 腳踏鈸
      case 'o': noise(musBus, t, 0.14, 0.04 * v, 6000, 1, 'highpass'); break;                                                // 開鈸
      case 'c': noise(musBus, t, 0.09, 0.08 * v, 1300, 1.2); noise(musBus, t + 0.014, 0.08, 0.06 * v, 1500, 1.2); break;     // 拍手
      case 't': tone(musBus, t, 150, 0.24, 'sine', 0.17 * v, 68); break;                                                     // 中鼓
      case 'm': noise(musBus, t, 0.09, 0.07 * v, 2600, 9); tone(musBus, t, 620, 0.05, 'square', 0.02 * v); break;            // 金屬敲擊
      case 'i': noise(musBus, t, 0.014, 0.04 * v, 5200, 1, 'highpass'); break;                                               // 滴答、打字
      case 'p': tone(musBus, t, 880, 0.09, 'sine', 0.06); tone(musBus, t + 0.1, 1175, 0.14, 'sine', 0.06); tone(delay, t + 0.1, 1175, 0.1, 'sine', 0.03); break; // 訊息通知
      case 'z': tone(bright, t, 440, 0.1, 'square', 0.03); tone(bright, t, 466.16, 0.1, 'square', 0.03); break;              // 錯誤提示：兩個差半音的音擠在一起
      case 'w': noise(musBus, t, spb * 15, 0.06, 300, 1.4, 'bandpass', 2000, spb * 9); break;                                // 一陣風掃過
    }
  }
  var DRUMS = ['k', 's', 'h', 'o', 'c', 't', 'm', 'i', 'p', 'z', 'w'];
  function sched(until) {
    var T = trk; if (!T) return;
    var spb = T.spb, at = T.at || {}, I = intensity, v, k, c;
    while (nextT < until) {
      var bar = Math.floor(step / 16) % T.bars, s = step % 16, t = nextT, cd = T.chords[bar % T.chords.length];
      if (T.mel && I >= (at.mel || 0)) { v = val(pick(T.mel, bar).charAt(s)); if (v >= 0) lead(T, t, hz(deg(T, v + (T.mo || 0)))); }
      if (T.bass && I >= (at.bass || 0)) {
        v = val(pick(T.bass, bar).charAt(s));
        if (v >= 0) { var bf = hz(deg(T, cd + v + (T.bo == null ? -14 : T.bo))); if (T.bassType === 'sine' || T.bassType === 'triangle') tone(musBus, t, bf, T.bd || 0.22, T.bassType, (T.bv || 0.09) * 1.3, 0, 0.012); else tone(bassLP, t, bf, T.bd || 0.22, T.bassType || 'sawtooth', T.bv || 0.09, 0, 0.008); }
      }
      if (T.arp && I >= (at.arp || 0)) {
        v = val(pick(T.arp, bar).charAt(s));
        if (v >= 0) { var af = hz(deg(T, cd + (v % 3) * 2 + (v >= 3 ? 7 : 0) + (T.ao || 0))), av = T.av || 0.04; tone(musBus, t, af, 0.24, 'sine', av); tone(musBus, t, af * 2, 0.1, 'sine', av * 0.3); tone(delay, t, af, 0.15, 'triangle', av * 0.5); }
      }
      if (T.pad && s === 0) for (k = 0; k < 3; k++) tone(musBus, t, hz(deg(T, cd + k * 2 + (T.po || 0))), spb * 16.5, T.padType || 'sine', T.pad * (k ? 0.7 : 1), 0, spb * 4);
      if (T.stab && I >= (at.stab || 0) && pick(T.stab, bar).charAt(s) === 'x') for (k = 0; k < 3; k++) tone(bright, t, hz(deg(T, cd + k * 2 + (T.so || 0))), 0.16, 'sawtooth', 0.03);
      if (T.dr) for (k = 0; k < DRUMS.length; k++) {
        var p = T.dr[DRUMS[k]]; if (!p || I < (at[DRUMS[k]] || 0)) continue;
        c = pick(p, bar).charAt(s); if (c === 'x' || c === 'o') drum(DRUMS[k], t, c === 'x' ? 1 : 0.5, spb);
      }
      nextT += spb; step++;
    }
  }
  function tickMusic() { if (ac && trk && ac.state === 'running') { if (nextT < ac.currentTime - 0.5) nextT = ac.currentTime + 0.05; sched(ac.currentTime + 0.25); } }

  // 換場景：'title'（結算）、'c1'～'c6'（各章）、'pause'（暫停：音樂壓小、環境聲停）
  // menu：在標題或開場字幕，只放那一章的曲子，不放環境聲；按開始之後同一首接著播，不會重來
  function scene(n, menu) {
    want = n; wantMenu = !!menu; if (!ac) return;
    var now = ac.currentTime;
    if (n === 'pause') { musBus.gain.cancelScheduledValues(now); musBus.gain.setTargetAtTime(MUS * 0.22, now, 0.1); ambBus.gain.setTargetAtTime(0, now, 0.08); return; }
    if (!TR[n]) return;
    ambBus.gain.setTargetAtTime(n === 'title' || menu ? 0 : 1, now, 0.15);
    musBus.gain.cancelScheduledValues(now);
    if (n !== cur) {
      cur = n; trk = TR[n]; step = 0; nextT = now + 0.34;
      musBus.gain.setTargetAtTime(0, now, 0.07); musBus.gain.setTargetAtTime(MUS, now + 0.32, 0.2); // 舊的淡出，新的淡入
      delay.delayTime.setTargetAtTime(Math.min(0.9, trk.spb * 3), now + 0.3, 0.02);
      if (menu) intensity = n === 'title' ? 0 : 0.35;
      if (!timer) timer = setInterval(tickMusic, 60);
    } else musBus.gain.setTargetAtTime(MUS, now, 0.15);
  }

  // 自動檢查用：把一首曲子、一種環境聲或一個音效離線算出來，回報音量（不會真的播出聲音）
  function test(what, secs, arg) {
    var OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, c = new OC(1, Math.ceil(44100 * secs), 44100);
    var keep = [ac, G, trk, step, nextT, intensity, muted];
    use(c, graph(c)); muted = false; master.gain.value = 0.85;
    if (TR[what]) { trk = TR[what]; step = 0; nextT = 0.05; intensity = arg == null ? 1 : arg; delay.delayTime.value = Math.min(0.9, trk.spb * 3); sched(secs); }
    else if (AMB[what]) { ambBus.gain.value = 1; ambSet(what, 1); }
    else play(what, arg);
    var pr = c.startRendering().then(function (buf) {
      var d = buf.getChannelData(0), peak = 0, sum = 0, segs = [], n = Math.floor(d.length / 8), i, k, a;
      for (k = 0; k < 8; k++) { a = 0; for (i = k * n; i < (k + 1) * n; i++) { var x = d[i]; a += x * x; if (x > peak) peak = x; else if (-x > peak) peak = -x; } sum += a; segs.push(+Math.sqrt(a / n).toFixed(4)); }
      return { peak: +peak.toFixed(3), rms: +Math.sqrt(sum / (n * 8)).toFixed(4), segs: segs };
    });
    use(keep[0], keep[1]); trk = keep[2]; step = keep[3]; nextT = keep[4]; intensity = keep[5]; muted = keep[6];
    return pr;
  }

  return {
    init: init,
    play: play,
    scene: scene,
    amb: amb,
    music: function () { }, // 舊介面：現在由 scene() 決定播哪一首
    intensity: function (v) { intensity = v; },
    mute: function (m) { muted = m; if (master) master.gain.value = m ? 0 : 0.85; },
    get muted() { return muted; },
    resetCombo: function () { combo = 0; },
    test: test,
    tracks: TR,
    get state() { return { ctx: ac ? ac.state : 'none', scene: cur, want: want, step: step }; } // 檢查用：現在播到哪
  };
})();
