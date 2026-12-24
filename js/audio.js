// 翻身 FLIP — 音效與配樂（全部用 Web Audio 即時合成，沒有音檔）
var Sfx = (function () {
  'use strict';
  var ac = null, master, sfxBus, musBus, delay, muted = false, playing = false, timer = null;
  var step = 0, nextT = 0, intensity = 0, combo = 0;

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; return; }
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.85; master.connect(ac.destination);
    sfxBus = ac.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
    musBus = ac.createGain(); musBus.gain.value = 0.5; musBus.connect(master);
    delay = ac.createDelay(1); delay.delayTime.value = 0.34;
    var fb = ac.createGain(); fb.gain.value = 0.32;
    var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    delay.connect(lp); lp.connect(fb); fb.connect(delay); lp.connect(musBus);
  }

  function tone(bus, t, freq, dur, type, vol, slide, attack) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.03);
    return g;
  }
  var noiseBuf = null;
  function noise(bus, t, dur, vol, freq, q, type) {
    if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }

  // 五聲音階（A 羽調式）：0 3 5 7 10
  var PENTA = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
  function hz(semi) { return 220 * Math.pow(2, semi / 12); }

  function play(name, arg) {
    if (!ac || muted) return;
    var t = ac.currentTime;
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
      case 'port': tone(sfxBus, t, 1200, 0.22, 'sine', 0.14, 300); tone(sfxBus, t + 0.09, 300, 0.25, 'sine', 0.14, 1300); break;
      case 'spot': tone(sfxBus, t, 1320, 0.07, 'square', 0.05, 1320); tone(sfxBus, t + 0.09, 1320, 0.07, 'square', 0.05, 1320); break;
      case 'shot': tone(sfxBus, t, 900, 0.14, 'sawtooth', 0.1, 160); noise(sfxBus, t, 0.1, 0.09, 3200, 0.7); break;
      case 'flip': tone(sfxBus, t, 520, 0.1, 'square', 0.06, 780); tone(sfxBus, t + 0.07, 780, 0.16, 'square', 0.06, 1040); break;
      case 'spring': tone(sfxBus, t, 140, 0.28, 'sine', 0.3, 520); tone(sfxBus, t, 280, 0.2, 'triangle', 0.1, 900); break;
      case 'crumble': noise(sfxBus, t, 0.3, 0.14, 700, 0.6); break;
      case 'die': tone(sfxBus, t, 420, 0.35, 'sawtooth', 0.16, 60); noise(sfxBus, t, 0.3, 0.2, 900, 0.5); break;
      case 'cp': [0, 7, 12, 19].forEach(function (s, i) { tone(sfxBus, t + i * 0.07, hz(s + 12), 0.3, 'triangle', 0.16); }); break;
      case 'tea': [12, 19, 24].forEach(function (s, i) { tone(sfxBus, t + i * 0.045, hz(s + 12), 0.2, 'square', 0.06); tone(sfxBus, t + i * 0.045, hz(s + 12), 0.22, 'sine', 0.14); }); break;
      case 'msg': tone(sfxBus, t, 880, 0.09, 'sine', 0.12); tone(sfxBus, t + 0.1, 1175, 0.14, 'sine', 0.12); break;
      case 'ui': tone(sfxBus, t, 660, 0.07, 'triangle', 0.12); break;
      case 'win': [0, 3, 7, 12, 15, 19, 24].forEach(function (s, i) { tone(sfxBus, t + i * 0.11, hz(s), 0.6, 'triangle', 0.18); tone(delay, t + i * 0.11, hz(s + 12), 0.4, 'sine', 0.06); }); break;
    }
  }

  // 配樂：四小節一循環的古箏感撥弦旋律 + 電子低音
  var MEL = [
    [0, -1, 2, -1, 4, -1, 2, -1, 5, -1, 4, -1, 2, -1, -1, -1],
    [3, -1, 2, -1, 0, -1, -1, 2, -1, -1, 0, -1, -1, -1, -1, -1],
    [4, -1, 5, -1, 7, -1, 5, -1, 4, -1, 2, -1, 4, -1, -1, -1],
    [2, -1, 0, -1, -1, -1, 2, -1, 0, -1, -1, -1, -1, -1, 1, -1],
    [5, -1, 7, -1, 9, -1, 7, -1, 5, 7, 5, -1, 4, -1, -1, -1],
    [4, -1, 2, -1, 4, -1, 5, -1, 4, -1, 2, -1, -1, -1, -1, -1],
    [7, -1, 5, -1, 4, -1, 5, -1, 7, -1, 9, -1, 10, -1, -1, -1],
    [9, -1, 7, -1, 5, -1, 4, -1, 2, -1, -1, -1, 0, -1, -1, -1]
  ];
  var BASS = [-24, -28, -21, -26, -24, -28, -19, -26]; // A F C G A F D G
  function schedule() {
    if (!ac || !playing) return;
    var spb = 0.15;
    while (nextT < ac.currentTime + 0.25) {
      var bar = Math.floor(step / 16) % 8, s = step % 16, t = nextT;
      var m = MEL[bar][s];
      if (m >= 0) {
        var f = hz(PENTA[m]);
        tone(musBus, t, f, 0.5, 'triangle', 0.13); tone(musBus, t, f * 2.005, 0.18, 'sine', 0.05);
        tone(delay, t, f, 0.3, 'triangle', 0.05);
      }
      if (s % 8 === 0) tone(musBus, t, hz(BASS[bar]), 1.1, 'sawtooth', 0.07, 0, 0.02);
      if (s === 0) { tone(musBus, t, hz(BASS[bar] + 12), 2.3, 'sine', 0.06, 0, 0.3); tone(musBus, t, hz(BASS[bar] + 19), 2.3, 'sine', 0.04, 0, 0.3); }
      if (intensity > 0.12 && s % 4 === 0) tone(musBus, t, 120, 0.16, 'sine', 0.2 * Math.min(1, intensity * 2), 42);
      if (intensity > 0.3 && s % 2 === 1) noise(musBus, t, 0.03, 0.03 + intensity * 0.03, 7000, 1.2, 'highpass');
      if (intensity > 0.55 && s % 4 === 2) tone(musBus, t, hz(BASS[bar] + 12), 0.12, 'square', 0.035);
      if (intensity > 0.75 && s % 2 === 0) tone(musBus, t, hz(PENTA[(s * 3 + bar) % 5] + 24), 0.1, 'sine', 0.035);
      nextT += spb; step++;
    }
  }

  return {
    init: init,
    play: play,
    music: function (on) {
      if (!ac) return;
      if (on && !playing) { playing = true; nextT = ac.currentTime + 0.1; if (!timer) timer = setInterval(schedule, 60); }
      else if (!on) playing = false;
    },
    intensity: function (v) { intensity = v; },
    mute: function (m) { muted = m; if (master) master.gain.value = m ? 0 : 0.85; },
    get muted() { return muted; },
    resetCombo: function () { combo = 0; }
  };
})();
