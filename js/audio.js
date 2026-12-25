// 翻身 FLIP — 音效、環境聲與配樂（用 Web Audio 即時合成；只有碎玻璃是真的錄音，放在檔案最後面）
// 對外：init / play(名稱, 參數) / scene(場景) / amb({環境聲音量}) / intensity / mute / muted / resetCombo
var Sfx = (function () {
  'use strict';
  var GLASS; // 碎玻璃錄音，內容在檔案最後面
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
    use(c, graph(c)); loadGlass(c);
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
    grid: function (t) { tone(sfxBus, t, 200, 0.26, 'sine', 0.17, 48, 0.003); tone(sfxBus, t, 420, 0.12, 'triangle', 0.085, 120, 0.003); noise(sfxBus, t, 0.07, 0.128, 900, 0.6, 'lowpass'); noise(sfxBus, t + 0.02, 0.5, 0.272, 3600, 0.7, 'bandpass', 1000, 0.02); }, // 地面雷射網：落地一震，嘶——燒焦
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
    shard: function (t) { glass(t, 1); }, // 碎玻璃
    msg: function (t) { many([0, 0.09, 0.18], function (d) { tone(sfxBus, t + d, 880, 0.07, 'sine', 0.18); tone(sfxBus, t + d, 932, 0.07, 'square', 0.05); }); tone(sfxBus, t + 0.27, 1175, 0.2, 'sine', 0.18, 300); }, // 主管訊息：叮叮叮連發，最後垮掉
    shot: function (t) { noise(sfxBus, t, 0.09, 1.1, 1300, 0.6); tone(sfxBus, t, 700, 0.09, 'square', 0.3, 120); tone(sfxBus, t + 0.06, 2500, 0.36, 'sine', 0.18, 950); }, // 監視器開槍：砰，跳彈
    fall: function (t) { tone(sfxBus, t, 950, 0.55, 'sine', 0.2, 170); noise(sfxBus, t + 0.05, 0.4, 0.05, 1200, 0.8, 'bandpass', 300); } // 掉下去：一路往下的哨音
  };
  // 碎玻璃：真的錄音。解碼要一點點時間，還沒好之前先用一小聲沙沙代替
  var glassBuf = null, glassAt = 0;
  function loadGlass(c) {
    if (glassBuf) return;
    function ok(b) {
      var d = b.getChannelData(0), i, pk = 0;
      for (i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i]));
      for (i = 0; i < d.length && Math.abs(d[i]) < pk * 0.03; i++);
      glassAt = Math.max(0, i / b.sampleRate - 0.002); glassBuf = b; // 每種瀏覽器解出來的開頭空白不一樣長，自己找聲音從哪裡開始
    }
    try {
      var s = atob(GLASS), u = new Uint8Array(s.length), i;
      for (i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
      var p = c.decodeAudioData(u.buffer, ok, function () { }); if (p && p.catch) p.catch(function () { });
    } catch (e) { }
  }
  function glass(t, v) {
    if (!glassBuf) { noise(sfxBus, t, 0.14, 0.12 * v, 6500, 1, 'highpass'); return; }
    var s = ac.createBufferSource(); s.buffer = glassBuf; s.playbackRate.value = 0.96 + Math.random() * 0.08; // 每次高低差一點，連踩才不會一模一樣
    s.connect(mkGain(ac, v, sfxBus)); s.start(t, glassAt);
  }
  function tail(t, v) { tone(sfxBus, t, 196, 0.28, 'sine', 0.144 * v, 98, 0.01); tone(sfxBus, t, 392, 0.14, 'sine', 0.043 * v, 196, 0.01); } // 收尾：低低一聲，像心跳
  function die(t, by) {
    var f = DIE[by], d = by ? 0.24 : 0;
    if (f) f(t); else if (by) { noise(sfxBus, t, 0.09, 0.24, 1500, 0.9); tone(sfxBus, t, 520, 0.16, 'triangle', 0.16, 110); } // 還沒有專屬聲音的：一般撞擊
    // 不管怎麼出局，後面都小聲接同一個往下掉的收尾，認得出「又掛了」；放後面一點才不會蓋掉陷阱自己的聲音
    tail(t + d, by ? 1 : 1.8);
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
      case 'glass': glass(t, 0.7); break; // 踩到玻璃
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
    laser: function (out) { var g = mkGain(ac, 0.7, out); osc('sine', 330, g, 0.5); osc('sine', 440.9, g, 0.35); osc('sine', 660.6, g, 0.16); lfo(1.3, 0.22, g.gain); return 0.073; }, // 雷射：柔和的和聲，輕輕起伏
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

  // 碎玻璃錄音（MP3，已剪短）：「Glass Breaking」by DRAGON-STUDIO，來自 Pixabay（免費商用，不必標註）
  // https://pixabay.com/sound-effects/film-special-effects-glass-breaking-386153/
  GLASS = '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i4El0IlD1Q2CBgFLBmYunWEChnJaZucgZfMTNwuPhA2ZgHC0gZYWmikpCXmOELMUdkkAuEEAM6aqzApqPl4zFhUx8hNRLTgDg04ODh4zpEMyKgMqGJg4MADfTk2V3NZaTRpAzVAMreAiZNUBjEEQ0U/MTNZp33uZEwWTVYcsuqpspcvRXseCBACgqZ7U0tAIDI4BgW1WWoBH0aO1YuOWjHQ0YHxITS4XmnWYKBmHiIcVNdTdRXMGBEKZJahufpP//////////////+8YEDEwDLUmN//////////////+iUBhwiChYWEiS9DO6rKxMkomppy+DgEAAAENEQUX5BqFAFU2OGXcV++0ZZ8rNJ23cAxbGmMwBhOB1aTA0CCl8nCsZkDExIcLKHaM4HrBoot4hQYwcIpwXKC7xnA2IONADwFvQg0iwygyJSJALmxC4ZoAFIBIR0C5DEMshZEF3EwXkzQuFwX4pBQzYWmBggNlFGDYCTC5RFSaNC+Osi5IF86LaIDiyxTxKYsscR01JonyLuOs0HhCYHieQFzjLjTIIaExLiBFS4OYXielkmiLE+omU3NLDMDnGJDhwIk9IIHoDeFqC/A5BkH1Zbf////kwSeg3//////////+o3q6d3aXhnYiUjRJEUAAE6LlNXODUtgzNCESUW8JBo0BTBQOLH4QcGTDRvASg6UCA0LBchID4SeAl4GGUGACReQzFS3UXlOUDBCgcmPAGAuFTjbIJCYAZw+a2acBNsPjpc4GjGWA0Yx0KGd72NqSZ/bQmRcz2l9tYM1BE0AF0UDz0AwFAzXJA/0qpJ0wgUNkxgs6CQEAywz/vUw5iahFBdf+GIqow78HxqJrFgn/+9JkVYAKYYNOdm8gAsYMqj/HvAAeTbUunZeAAgsgJ/+w8AB66ddKXxglGKlVeLCIvg60Tepg0mkz57gCCGk51xQUONEbAihFnQxlOQvU27TlBm7NGalAzeOMis16R2pRKJI6LWYYmH/zlMaxLdMhcWCnBfxTaBZYnMnqrmKR1htyGp/PdiUU1NSxrskgWQySnlFDKqadzgGkjEqlMiij8Llaaxh+f//////////////96I1DEq////////////////p6i0VT1MXLs5krRO/RTuCYTDhwxwloIAfYBbHcS4gg9CcQVKXsNUSkna6UWNsCgqzPr17zeUWqS9pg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';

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
