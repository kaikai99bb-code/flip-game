// 翻身 FLIP — 主程式：輸入、鏡頭、特效、劇情與介面
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('cv'), ctx = cv.getContext('2d', { alpha: false });
  Art.init(ctx);
  // 章節：各自的關卡、存檔、時鐘（起始分鐘、總長分鐘）
  var CHS = [
    { name: '第一章　加班夜', short: '加班夜', level: Level1, clock: [23 * 60 + 47, 371] },
    { name: '第二章　颱風夜', short: '颱風夜', level: Level2, clock: [19 * 60 + 40, 258] },
    { name: '第三章　玻璃帷幕', short: '玻璃帷幕', level: Level3, clock: [1 * 60 + 10, 228] },
    { name: '第四章　發表會', short: '發表會', level: Level4, clock: [8 * 60 + 12, 48] },
    { name: '第五章　量產前夜', short: '量產前夜', level: Level5, clock: [2 * 60 + 40, 200] },
    { name: '最終章　翻身', short: '翻身', level: Level6, clock: [5 * 60 + 20, 218] }
  ];
  var chIdx = 0;
  CHS[0].L = Sim.indexLevel(Level1.build());
  var L = CHS[0].L;

  var g = Sim.newGame(L);
  var state = 'title';          // title | intro | play | pause | end
  var time = 0, acc = 0, last = 0, scale = 1, playTime = 0, deadT = 0, winT = 0;
  var cam = { x: -400, y: -470, ty: -470, look: 0, shake: 0, hi: 0, gy: 0, punch: 0 };
  var fx = newFx();
  var keys = { l: false, r: false, jump: false }, touch = { l: false, r: false, jump: false };
  var msgQ = [], msgCur = null, zoneCard = null, zonesSeen = {};
  var lastSec = -1;
  var quality = 1, slowT = 0, frameAvg = 1 / 60, wantResize = false;   // 裝置跑不動時自動降低解析度
  // 試玩模式：從存檔點選單直接跳到某一段，不寫存檔也不算紀錄。公開網址要在網址後面加 ?test 才看得到選單。
  var testOK = /[?&#]test\b/.test(location.search + location.hash) || !/github\.io$/.test(location.hostname);
  var testMode = false;
  var frozen = false;           // 測試用：停住不動，只看畫面
  var hitStop = 0;              // 借力、撿到稀有晶片的瞬間，畫面頓一下
  var calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  // 連續借力不落地，尾巴的顏色一路變：青 → 綠 → 金 → 粉 → 白
  var COMBO = ['#5ff2ff', '#5ff2ff', '#7dffc8', '#ffe066', '#ff9ae0', '#ffffff'];
  function comboCol() { return COMBO[Math.min(fx.combo, COMBO.length - 1)]; }

  function newFx() {
    return { parts: [], back: [], springSq: {}, anim: { face: 1, sx: 1, sy: 1, phase: 0, rot: 0, tuck: 0, spinT: -1, spinDur: 0.46, spinTurns: 1 }, ghosts: [], baseY: null, lanyard: null, flash: 0, flashCol: null, fade: 0, trail: 0, progShown: null, nodePop: {}, gatePop: {}, portPop: {}, flipT: 0, combo: 0, glitch: 0, clock: '' };
  }

  // ---------- 劇情文字 ----------
  var WHO = {
    boss: { name: '王經理', col: '#ff5a4a', tag: '王' },
    ai: { name: '靈犀', col: '#5ff2ff', tag: '犀' },
    mom: { name: '媽', col: '#ffd24a', tag: '媽' },
    chen: { name: '同事小陳', col: '#7dff9a', tag: '陳' },
    vc: { name: '方董', col: '#c9a0ff', tag: '方' }
  };
  var MSG = {
    boss1: [['boss', '報告再改一版，明早九點前放我桌上。']],
    goal: [['ai', '目標：黎明創業大賽報名處，06:00 截止。末班捷運已離站，建議路線：屋頂。']],
    node: [['ai', '偵測到可以連線的裝置。在空中靠近它，等鎖定環變白時再按一次跳躍，就能借力翻身。']],
    climb: [['ai', '隔壁那棟比較高。踩著冷氣機往上，最後兩個訊號點要一左一右接起來。']],
    drop: [['ai', '路在下面。往下跳之前先看落點，有時候不能跳太遠。']],
    shaft: [['ai', '這條天井直通樓下。在半空中左右閃開漏電線；底下那兩個訊號點可以輪流借力，等電弧熄掉。']],
    mom: [['mom', '吃飯了沒？不要又加班到半夜，身體要顧。']],
    once: [['ai', '冒紫色火花的裝置快壞了，借力一次就會斷電，幾秒後才恢復。']],
    crumble: [['ai', '前方鐵皮鏽蝕嚴重。踩上去就快走。']],
    boss2: [['boss', '在嗎？'], ['boss', '已讀不回是什麼意思？']],
    drone: [['ai', '外送無人機也能借力。看準它的位置再跳。']],
    fan: [['ai', '紅色的東西都別碰。抽風扇尤其不要。']],
    spring: [['ai', '夜市的遮雨棚彈性很好，跳上去試試。']],
    flame: [['ai', '快炒店的爐火有節奏。等火滅了再過。']],
    tea: [['ai', '偵測到流落在外的靈犀晶片。非必要，但每一片都是你熬夜做出來的。']],
    ladder: [['ai', '訊號點一左一右往上排。每借力一次就往另一邊靠，中間的小平台可以喘口氣。']],
    c2go: [['ai', '目標：海景飯店頂樓，午夜前。巷子淹水了，水裡有漏電——別掉下去。'], ['ai', '今晚的風會幫你，也會害你。看風的線條往哪邊飄。']],
    c2well: [['boss', '聽說你到處在找錢？巨塔隨時歡迎你回來——當約聘。'], ['ai', '已讀。不回。']],
    c2scaf: [['mom', '颱風天不要亂跑！到了打給我，有沒有吃飯？']],
    c2sign: [['ai', '招牌區停電中，燈一亮一暗。暗的時候借不到力。']],
    c2roof: [['vc', '還有二十分鐘。我的車已經在樓下了。']],
    c2final: [['ai', '最後一段。風向會一直變，順著它跳。頂樓的燈還亮著。']],
    c3go: [['ai', '目標：巨塔科技總部 88 樓機房，天亮前。門禁卡被停用了，保全系統全開。'], ['ai', '紅色的都是雷射：會轉的、會擺的、會掃的，碰到就出局。先看它怎麼動再走。']],
    c3office: [['boss', '那份原始碼從你寫下第一行開始，就是公司的。你告不贏。'], ['ai', '已讀。存證。']],
    c3shaft: [['ai', '電梯井。貨梯還在跑，搭上去。井裡會掉碎玻璃，記得抬頭。']],
    c3server: [['mom', '這麼晚還沒睡？不要太累，身體比較重要。']],
    c3wall: [['vc', '董事會明早九點。拿得出證據，我就挺你到底。'], ['ai', '外面風很大。玻璃一踩就碎，不要停。']],
    c3final: [['ai', '最後三層。88 樓機房的燈還亮著。']],
    c4go: [['ai', '目標：主舞台，九點前。工作證被停用了，從卸貨碼頭繞進去。'], ['ai', '發綠光的環會把你彈出去，前面那串小點是大概會飛的路。不用按跳，穿過去就好。']],
    c4truss: [['vc', '董事會開始了。王經理人不在這裡，他在你那邊的後台。'], ['ai', '燈光桁架。紅色的光束一樣碰不得，等它掃開再走。']],
    c4expo: [['ai', '展場的全像平台分青色和洋紅兩面，只有「現在這一面」是實體。'], ['ai', '借力到菱形的切換招牌，就會換成它的顏色。漩渦是傳送口，鑽進去會從虛線另一頭出來。']],
    c4led: [['boss', '保全！後台有人，把他攔下來！'], ['ai', 'LED 牆在測試升降。外框一閃就是要砸下來了，等它收回去再過。']],
    c4stage: [['mom', '我在看直播，怎麼還沒看到你？'], ['ai', '主舞台就在前面。全場的機關都開著，一樣一樣來。']],
    c5go: [['ai', '目標：六點前把光罩送到最上面的產線入口。門禁被改成全區警戒，從廠務管廊繞進去。'], ['ai', '監視器看到你，半秒後就會朝你開一槍。黃色是在找人，變紅就是瞄準了：不要停下來，或是躲到機台後面。']],
    c5litho: [['vc', '產線的時段是我談下來的，合約寫得清清楚楚。門禁是巨塔的人動的手腳。'], ['ai', '黃光區。在刷卡機上借力一下，洋紅色的平台會變成實體、青色的光柵會關掉，只有幾秒。平台上那條白線是剩下的時間。']],
    c5amhs: [['mom', '這麼晚還在工廠？記得吃點東西。'], ['ai', '天車只往一個方向開，開到終點就不見了。別搭過頭。']],
    c5etch: [['boss', '林哲宇，你以為拿著一片光罩就贏了？'], ['ai', '蝕刻區。電漿柱是定時噴的，等它停。綠色的彈力牆一碰就會把你彈出去，按住方向就好。']],
    c5ship: [['ai', '出貨區。全廠的機關都擠在這一段，產線入口在最上面。'], ['vc', '我在入口等你。五點五十八分以前。']],
    c6go: [['ai', '目標：九點前上到最上面的敲鐘台。電梯全鎖了，從老街的騎樓繞進去。'], ['ai', '這一章沒有新機關，全部是你走過的。五十個打卡點，每十個難一級。']],
    c6scaf: [['mom', '今天要上電視對不對？我跟隔壁阿姨都在等。'], ['ai', '施工鷹架。彈力牆、風、一踩就垮的板子，都是老朋友。']],
    c6floor: [['ai', '第二級。交易大廳的保全是第三章那一套：雷射、定時亮的玻璃、電扶梯，再加上會開槍的監視器。']],
    c6shaft: [['vc', '董事都到了，就等你。巨塔的人也在樓下，別讓他們看笑話。'], ['ai', '電梯井。換面的全像平台和天車混在一起，先看清楚現在是哪一面。']],
    c6gallery: [['ai', '第三級。上市展示廳，沖壓機、加速環、傳送口都搬來了。會砸下來的東西，看它收回去再過。']],
    c6ticker: [['boss', '林哲宇，上市又怎樣？九點一過，你的公司就是我的。'], ['ai', '行情牆後台。不用理他，時間還夠。']],
    c6data: [['ai', '第四級。資料中心的監視器比晶圓廠還多：黃色是在找人，變紅就是瞄準了。刷卡機開的門只有兩秒多。']],
    c6cool: [['vc', '我在敲鐘台上看得到你那一層的燈。慢慢來，比較快。'], ['ai', '冷卻機房。風是一陣一陣的，等它停了再跳。']],
    c6wall: [['ai', '第五級，最後十個打卡點。外牆上只有擦窗吊籠和玻璃，高樓風會把你往外吹。'], ['mom', '不管有沒有敲到鐘，晚上回家吃飯。']],
    c6bell: [['boss', '……你到底是怎麼上來的。'], ['ai', '跳上來的。敲鐘台就在前面，哲宇，最後一段。']],
    low: [['ai', '頭上有漏電線。輕點一下跳躍只會小跳，按久一點才會跳高。']],
    wheel: [['ai', '轉輪會繞著軸心轉。看準它轉開的空檔再過。']],
    lanes: [['ai', '火球分上下兩層。看清楚哪一層有空檔，隨時換層。']],
    boost: [['ai', '發綠光的會把你往箭頭方向彈出去。']],
    temple: [['mom', '我今天去廟裡幫你求了平安符。工作順利最重要。']],
    colleague: [['chen', '欸你真的跑了喔？經理在群組整個爆氣。']],
    arc: [['ai', '高壓電弧有固定節拍。數拍子，等它熄了再過。']],
    fired: [['boss', '你明天不用來了！'], ['ai', '正合我意。']],
    final: [['ai', '報名處就在樓頂。天快亮了。']]
  };
  var INTRO1 = [
    ['23:47　巨塔科技，十七樓。', '林哲宇，二十八歲，韌體工程師。\n今天是他連續加班的第十九天。'],
    ['抽屜裡躺著一片晶片。', '那是他熬了半年夜做出來的 AI 晶片「靈犀」。\n主管只看了一眼：「沒有市場。」'],
    ['黎明創業大賽，清晨六點截止報名。', '末班捷運已經開走。\n剩下的路，只有屋頂。']
  ];
  var INTRO2 = [
    ['三個月後。19:40，車庫。', '林哲宇辭職後的第九十一天。\n公司只有一張摺疊桌、一台示波器，和撐不到月底的存款。'],
    ['唯一肯見面的投資人，明天一早離開台灣。', '方董的班機取消了，人困在港邊的海景飯店。\n「午夜前到得了，我就給你十分鐘。」'],
    ['颱風登陸。', '馬路淹了，捷運停了。\n剩下的路在巷子裡：天井、鷹架、招牌，一格一格繞上頂樓。']
  ];
  var INTRO3 = [
    ['又過了三個月。01:10，信義區。', '靈犀拿到第一筆資金的第九十天。\n巨塔科技宣布：明天早上要發表一款「自行研發」的 AI 助理。'],
    ['一模一樣的介面，一模一樣的錯字。', '那是林哲宇離職前留在公司伺服器裡的原始碼。\n誰動過它，紀錄只有一份，在總部 88 樓的機房。'],
    ['門禁卡早就被停用了。', '保全雷射全開，電梯鎖住。\n剩下的路只有一條：從一樓大廳，一層一層爬上去。']
  ];
  var INTRO4 = [
    ['同一天早上。08:12，南港展覽館。', '巨塔科技的發表會九點開始。\n王經理要在三千人面前，發表那款「自行研發」的 AI 助理。'],
    ['林哲宇的工作證在門口被刷掉了。', '「名單上沒有你。」\n方董只回了一行：「董事會我來開。發表會那邊，你自己上台。」'],
    ['卸貨碼頭的鐵捲門還開著。', '從後台繞進去：燈光桁架、展場攤位、LED 牆的背面。\n主舞台在正中央。']
  ];
  var INTRO5 = [
    ['三個月後。02:40，新竹。', '發表會之後，靈犀的訂單排到了明年。\n要讓它跑在每個人的手機裡，得有自己的晶片：靈犀一號。'],
    ['產線只剩今晚這一個時段。', '方董談下來了，合約白紙黑字。\n但是晶圓廠的保全系統，半夜被人改成了全區警戒。'],
    ['光罩在林哲宇的背包裡。', '六點前沒送到產線入口，時段就會被巨塔買走。\n廠務管廊的門沒有鎖。']
  ];
  var INTRO6 = [
    ['一年後。05:20，港都。', '靈犀一號出貨滿一年。\n今天早上九點，靈犀科技在港都金融塔掛牌上市，敲鐘的人是林哲宇。'],
    ['凌晨四點，大樓的系統被人動了手腳。', '電梯全部鎖住，保全系統開到最高。\n巨塔科技的最後一招：九點沒有人敲鐘，掛牌就得延後，延後的這段時間夠他們出手收購。'],
    ['敲鐘台在最上面。', '從老街的騎樓開始，鷹架、交易大廳、電梯井、機房、外牆。\n這三年學會的每一招，今天全部用得上。']
  ];
  var INTRO = INTRO1;
  CHS[0].intro = INTRO1; CHS[1].intro = INTRO2; CHS[2].intro = INTRO3; CHS[3].intro = INTRO4; CHS[4].intro = INTRO5; CHS[5].intro = INTRO6;
  CHS[0].end = ['第一章〈加班夜〉完', '05:58，報名完成。林哲宇把訊息傳了出去：「王經理，報告我不改了。我要去改變世界。」天亮了。', '第二章〈颱風夜〉已開放：在巷弄裡上下左右繞，還要跟颱風的風打交道。'];
  CHS[1].end = ['第二章〈颱風夜〉完', '23:58，頂樓酒吧。林哲宇把濕透的背包放上桌，原型機亮了。方董看了十分鐘，只說一句：「明天把合約帶來。」', '第三章〈玻璃帷幕〉已開放：潛進一棟玻璃帷幕大樓一路往上爬，雷射、電扶梯、碎玻璃都是新的。'];
  CHS[2].end = ['第三章〈玻璃帷幕〉完', '04:58，88 樓機房。存取紀錄一筆一筆跳出來：帳號是王經理的，時間是林哲宇離職那一晚。靈犀把備份傳給方董，只附了一句話：「明天九點，董事會見。」', '第四章〈發表會〉已開放：加速環、傳送口、會換面的全像平台，還有砸下來的 LED 牆。'];
  CHS[3].end = ['第四章〈發表會〉完', '09:00，主舞台。王經理的簡報才翻到第二頁，大螢幕就被切走了：存取紀錄、帳號、時間，一筆一筆打在三千人面前。台下很安靜。林哲宇拿起麥克風：「大家好，這才是靈犀。」', '第五章〈量產前夜〉已開放：會開槍的監視器、只往一個方向開的天車、限時的刷卡機，還有彈力牆。'];
  CHS[4].end = ['第五章〈量產前夜〉完', '05:58，產線入口。方董接過光罩，機台的燈一盞一盞亮起來。第一批晶圓編號 LOT 001，上面刻著兩個字：靈犀。', '最終章〈翻身〉已開放：五十個打卡點，前面五章的機關全部混在一起，每十個打卡點難一級。'];
  CHS[5].end = ['最終章〈翻身〉完', '09:00，敲鐘台。鐘聲響的時候，行情牆上第一筆成交價跳了出來。三年前那個連續加班十九天的韌體工程師，現在站在港都最高的地方。媽媽傳來訊息：「電視上那個是你嗎？記得吃早餐。」林哲宇把抽屜裡那片最早的靈犀放在鐘旁邊。翻身，不是一步登天，是一步一步跳上來的。', '六個章節全部完成。每一章都還有藏在岔路盡頭的稀有晶片，最終章有兩片。'];

  // ---------- 存檔與遊玩紀錄 ----------
  // 全部紀錄放在同一份資料裡：每一章的進行中進度、最佳成績、累計數字，加上最近的通關紀錄。
  // 先存在這台裝置（localStorage）；網頁版登入後會再同步一份到個人的雲端空間，換裝置也接得上。
  var STORE_KEY = 'flip.save.v5';
  function blankStore() { return { v: 5, updated: 0, chapter: 0, ch: {}, total: { time: 0, deaths: 0, clears: 0 }, log: [] }; }
  function num(v, d) { v = Number(v); return isFinite(v) && v >= 0 ? v : (d || 0); }
  function ints(a, max) { var o = [], seen = {}; if (Array.isArray(a)) for (var i = 0; i < a.length && o.length < 200; i++) { var v = Math.floor(Number(a[i])); if (v >= 0 && v < (max || 1e4) && !seen[v]) { seen[v] = 1; o.push(v); } } return o; }
  // 外來的資料（舊存檔、雲端）一律重新整理成乾淨的格式
  function cleanStore(raw) {
    var st = blankStore(); if (!raw || typeof raw !== 'object') return st;
    st.updated = num(raw.updated); st.chapter = Math.min(CHS.length - 1, Math.floor(num(raw.chapter)));
    var t = raw.total || {}; st.total = { time: num(t.time), deaths: Math.floor(num(t.deaths)), clears: Math.floor(num(t.clears)) };
    for (var i = 0; i < CHS.length; i++) {
      var c = raw.ch && raw.ch[i]; if (!c || typeof c !== 'object') continue;
      var o = { lv: String(c.lv || '').slice(0, 40), run: null, runAt: num(c.runAt), best: null, clears: Math.floor(num(c.clears)), time: num(c.time), deaths: Math.floor(num(c.deaths)), teas: ints(c.teas), minDeaths: c.minDeaths == null ? null : Math.floor(num(c.minDeaths)) };
      if (c.best && typeof c.best === 'object') o.best = { time: num(c.best.time), deaths: Math.floor(num(c.best.deaths)), teas: Math.floor(num(c.best.teas)), hidden: Math.floor(num(c.best.hidden)) };
      if (c.run && typeof c.run === 'object') o.run = { lv: String(c.run.lv || '').slice(0, 40), at: num(c.run.at), cp: Math.floor(num(c.run.cp)), deaths: Math.floor(num(c.run.deaths)), time: num(c.run.time), teas: ints(c.run.teas), trig: Math.floor(num(c.run.trig)), zones: (Array.isArray(c.run.zones) ? c.run.zones : []).filter(function (z) { return typeof z === 'string' && z.length < 4; }).slice(0, 12) };
      if (o.run && !o.runAt) o.runAt = o.run.at;
      st.ch[i] = o;
    }
    if (Array.isArray(raw.log)) st.log = raw.log.filter(function (e) { return e && typeof e === 'object'; }).map(function (e) {
      return { t: num(e.t), ch: Math.min(CHS.length - 1, Math.floor(num(e.ch))), time: num(e.time), deaths: Math.floor(num(e.deaths)), teas: Math.floor(num(e.teas)), hidden: Math.floor(num(e.hidden)) };
    }).sort(function (a, b) { return b.t - a.t; }).slice(0, 20);
    return st;
  }
  // 兩份紀錄合併：成績取較好的、累計取較大的、進行中的進度取較新的
  function mergeStore(a, b) {
    var st = blankStore(), i;
    st.updated = Math.max(a.updated, b.updated); st.chapter = a.updated >= b.updated ? a.chapter : b.chapter;
    st.total = { time: Math.max(a.total.time, b.total.time), deaths: Math.max(a.total.deaths, b.total.deaths), clears: Math.max(a.total.clears, b.total.clears) };
    for (i = 0; i < CHS.length; i++) {
      var x = a.ch[i], y = b.ch[i]; if (!x && !y) continue;
      if (!x || !y) { st.ch[i] = x || y; continue; }
      var newer = x.runAt >= y.runAt ? x : y; // 「重新開始」或通關把進度清掉也算一次更新，所以比的是最後動到進度的時間
      st.ch[i] = {
        lv: x.lv, run: newer.run, runAt: newer.runAt,
        best: !x.best ? y.best : !y.best ? x.best : (x.best.time <= y.best.time ? x.best : y.best),
        clears: Math.max(x.clears, y.clears), time: Math.max(x.time, y.time), deaths: Math.max(x.deaths, y.deaths),
        teas: ints(x.teas.concat(y.teas)),
        minDeaths: x.minDeaths == null ? y.minDeaths : y.minDeaths == null ? x.minDeaths : Math.min(x.minDeaths, y.minDeaths)
      };
    }
    var seen = {};
    st.log = a.log.concat(b.log).filter(function (e) { var k = e.t + ':' + e.ch; if (seen[k]) return false; seen[k] = 1; return true; }).sort(function (p, q) { return q.t - p.t; }).slice(0, 20);
    return st;
  }
  var store = blankStore();
  (function () {
    try { store = cleanStore(JSON.parse(localStorage.getItem(STORE_KEY) || 'null')); } catch (e) { }
  })();
  // 成績只跟同一張地圖比：地圖改版後（例如第一章從 110 段改回 56 段），那一章的最佳成績、最少失誤、
  // 晶片和進行中的進度都歸零，累計的遊玩時間與通關次數留著。沒有版本記號的舊紀錄只有第一章算舊地圖。
  function tagOf(lv) { return lv.cps.length + '.' + lv.teas.length + '.' + lv.nodes.length; }
  function fitStore(st) {
    for (var i = 0; i < CHS.length; i++) {
      var r = st.ch[i]; if (!r) continue;
      var c = CHS[i], tag = tagOf(c.L || (c.L = Sim.indexLevel(c.level.build())));
      if ((r.lv || (i === 0 ? 'old' : tag)) !== tag) { r.best = null; r.minDeaths = null; r.teas = []; r.run = null; }
      r.lv = tag;
    }
    return st;
  }
  fitStore(store);
  function rec() { return store.ch[chIdx] || (store.ch[chIdx] = { lv: tagOf(L), run: null, runAt: 0, best: null, clears: 0, time: 0, deaths: 0, teas: [], minDeaths: null }); }
  function levelTag() { return tagOf(L); }
  function savedRun() { var r = store.ch[chIdx] && store.ch[chIdx].run; return r && r.cp > 0 && r.lv === levelTag() ? r : null; }
  function persist() {
    store.updated = Date.now(); store.chapter = chIdx;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) { }
    cloudPush();
  }
  // 把這一輪新增的時間與失誤記進累計數字
  var flushT = 0, flushD = 0;
  function flushTotals() {
    if (testMode) return;
    var r = rec(), dT = Math.max(0, playTime - flushT), dD = Math.max(0, g.deaths - flushD);
    flushT = playTime; flushD = g.deaths;
    r.time += dT; r.deaths += dD; store.total.time += dT; store.total.deaths += dD;
    for (var i = 0; i < g.teaGot.length; i++) if (g.teaGot[i] && r.teas.indexOf(i) < 0) r.teas.push(i);
  }
  function saveProgress() {
    if (testMode) return;
    var teas = [];
    for (var i = 0; i < g.teaGot.length; i++) if (g.teaGot[i]) teas.push(i);
    flushTotals();
    rec().runAt = Date.now();
    rec().run = g.won ? null : { lv: levelTag(), at: Date.now(), cp: g.cp, deaths: g.deaths, time: playTime, teas: teas, trig: g.nextTrig, zones: Object.keys(zonesSeen) };
    persist();
  }

  // 雲端同步（只有發佈成網頁、而且登入時才有；沒有就只存在這台裝置）
  var cloud = { doc: null, ready: false, dirty: false, busy: false, last: 0, timer: 0, state: 'local' };
  function cloudInit(tries) {
    if (cloud.doc || cloud.asked) return;
    if (!window.claude || typeof window.claude.use !== 'function') { if ((tries || 0) < 4) setTimeout(function () { cloudInit((tries || 0) + 1); }, 1500); return; }
    cloud.asked = true;
    Promise.all([window.claude.use('db'), window.claude.use('user')]).then(function (r) {
      var db = r[0], user = r[1]; if (!db || !user) return null;
      return Promise.resolve(user.id()).then(function (id) {
        if (!id) return;
        cloud.doc = db.doc('data/users/' + id + '/flip');
        cloud.state = 'loading'; cloudRead(0);
        // 十秒內沒有回應就先當成只存在這台裝置（之後有回應還是會接上）
        setTimeout(function () { if (!cloud.ready && cloud.state === 'loading') { cloud.state = 'local'; if ($('records').classList.contains('show')) renderRecords(); } }, 10000);
      });
    }).catch(function () { cloud.state = 'local'; });
  }
  function fresh(snap) { return snap && !(snap.metadata && snap.metadata.fromCache); }
  function keepLocal() { try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) { } }
  function cloudRead(tries) {
    cloud.doc.get().then(function (snap) {
      // 只有伺服器真的回答過，才知道雲端有沒有資料；在那之前不寫入，免得蓋掉別台裝置的紀錄
      if (!fresh(snap)) { if (tries < 4) setTimeout(function () { cloudRead(tries + 1); }, 2500); else cloud.state = 'local'; return; }
      var remote = snap.exists ? fitStore(cleanStore(snap.data())) : null;
      if (remote) {
        store = mergeStore(store, remote); keepLocal();
        cloud.dirty = JSON.stringify(store) !== JSON.stringify(remote);
      } else cloud.dirty = store.updated > 0;
      cloud.ready = true; cloud.state = 'synced';
      if (state === 'title') { refreshTitle(); if ($('records').classList.contains('show')) renderRecords(); }
      if (cloud.dirty) cloudPush();
    }).catch(function () { cloud.state = 'local'; });
  }
  function cloudPush() {
    cloud.dirty = true;
    if (!cloud.ready || cloud.busy || cloud.timer) return;
    var wait = Math.max(0, 4000 - (Date.now() - cloud.last));
    cloud.timer = setTimeout(function () {
      cloud.timer = 0; if (!cloud.dirty) return;
      cloud.dirty = false; cloud.busy = true; cloud.last = Date.now();
      // 寫入前先讀一次：別台裝置在這段時間存的紀錄要先合併進來，不能整份蓋掉
      cloud.doc.get().then(function (snap) {
        if (!fresh(snap)) throw new Error('offline');
        if (snap.exists) { store = mergeStore(store, fitStore(cleanStore(snap.data()))); keepLocal(); }
        return cloud.doc.set(JSON.parse(JSON.stringify(store)));
      }).then(function () { cloud.busy = false; cloud.state = 'synced'; if (cloud.dirty) cloudPush(); })
        .catch(function () { cloud.busy = false; cloud.dirty = true; cloud.state = 'error'; });
    }, wait);
  }

  // ---------- 版面 ----------
  function resize() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var portrait = vh > vw * 1.1;
    var cw = vw, ch = vh;
    if (portrait) ch = Math.min(Math.round(vh * 0.6), Math.round(vw * 0.72));
    else { var asp = cw / ch; if (asp > 2.4) cw = Math.round(ch * 2.4); else if (asp < 1.3) ch = Math.round(cw / 1.3); }
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    while (cw * dpr * ch * dpr > 2.4e6 && dpr > 1) dpr -= 0.25;
    dpr *= quality;
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    var stage = $('stage');
    stage.style.width = cw + 'px'; stage.style.height = ch + 'px';
    // 小螢幕（手機）把鏡頭拉近一點，角色看起來比較大
    var LH = ch < 520 ? 600 : 720;
    scale = cv.height / LH;
    Art.size(cv.width / scale, LH);
    document.body.classList.toggle('portrait', portrait);
    // 介面文字跟著畫面高度縮放
    stage.style.fontSize = Math.max(11, ch / 45) + 'px';
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 200); });

  // ---------- 輸入 ----------
  var KEYMAP = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'jump', KeyZ: 'jump', ArrowUp: 'jump', KeyW: 'jump', KeyK: 'jump', KeyX: 'jump' };
  // 瀏覽器規定要先點一下才能出聲：標題畫面隨便點哪裡，音樂就開始。手機要等手指離開才算數，所以放開時也叫一次
  ['pointerdown', 'pointerup', 'touchend'].forEach(function (t) { window.addEventListener(t, function () { Sfx.init(); }, { capture: true, passive: true }); });
  window.addEventListener('keydown', function (e) {
    var k = KEYMAP[e.code];
    if (k) { keys[k] = true; e.preventDefault(); }
    if (e.repeat) return;
    Sfx.init();
    if (state === 'title' && (e.code === 'Space' || e.code === 'Enter')) { startOrContinue(); }
    else if (state === 'intro' && (e.code === 'Space' || e.code === 'Enter')) nextIntro();
    else if (state === 'end' && e.code === 'Enter') restart();
    else if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
    else if (e.code === 'KeyR' && state === 'play') killPlayer();
    else if (e.code === 'KeyM') toggleMute();
    else if (testMode && state === 'play' && (e.code === 'BracketLeft' || e.code === 'PageUp')) stepTest(-1);
    else if (testMode && state === 'play' && (e.code === 'BracketRight' || e.code === 'PageDown')) stepTest(1);
  });
  window.addEventListener('keyup', function (e) { var k = KEYMAP[e.code]; if (k) { keys[k] = false; e.preventDefault(); } });
  window.addEventListener('blur', function () { keys.l = keys.r = keys.jump = false; touch.l = touch.r = touch.jump = false; if (state === 'play') togglePause(); });

  // 觸控：左邊是可以滑動切換方向的搖桿墊，右邊是跳躍鍵
  function bindPad() {
    var pad = $('pad'), jump = $('jump'), padId = null;
    function padSet(e) {
      var r = pad.getBoundingClientRect(), x = e.clientX - (r.left + r.width / 2);
      var dead = r.width * 0.06;
      touch.l = x < -dead; touch.r = x > dead;
      pad.classList.toggle('L', touch.l); pad.classList.toggle('R', touch.r);
    }
    pad.addEventListener('pointerdown', function (e) { e.preventDefault(); Sfx.init(); padId = e.pointerId; try { pad.setPointerCapture(padId); } catch (_) { } padSet(e); });
    pad.addEventListener('pointermove', function (e) { if (e.pointerId === padId) { e.preventDefault(); padSet(e); } });
    function padEnd(e) { if (e.pointerId !== padId) return; padId = null; touch.l = touch.r = false; pad.classList.remove('L', 'R'); }
    pad.addEventListener('pointerup', padEnd); pad.addEventListener('pointercancel', padEnd);
    var jumpIds = {};
    jump.addEventListener('pointerdown', function (e) { e.preventDefault(); Sfx.init(); jumpIds[e.pointerId] = 1; try { jump.setPointerCapture(e.pointerId); } catch (_) { } touch.jump = true; jump.classList.add('on'); });
    function jEnd(e) { delete jumpIds[e.pointerId]; if (!Object.keys(jumpIds).length) { touch.jump = false; jump.classList.remove('on'); } }
    jump.addEventListener('pointerup', jEnd); jump.addEventListener('pointercancel', jEnd);
    window.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') document.body.classList.add('touch'); }, true);
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
    document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    // 手機上連點、長按按鍵時，瀏覽器會想選取、放大或跳出選單：全部擋掉
    var stop = function (e) { if (e.cancelable) e.preventDefault(); };
    ['touchstart', 'touchmove', 'touchend'].forEach(function (t) { $('touch').addEventListener(t, stop, { passive: false }); $('cv').addEventListener(t, stop, { passive: false }); });
    document.addEventListener('selectstart', stop);
    document.addEventListener('dblclick', stop);
    document.addEventListener('dragstart', stop);
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  }

  function show(id, on) { $(id).classList.toggle('show', !!on); }
  var picked = false; // 在標題畫面點選過章節
  function pickChapter(i) { picked = true; if (i !== chIdx) setChapter(i); else setState('title'); }
  function setState(s) {
    state = s;
    show('title', s === 'title'); if (s !== 'title') { show('records', false); show('picker', false); } show('intro', s === 'intro'); show('pause', s === 'pause'); show('end', s === 'end');
    document.body.classList.toggle('playing', s === 'play'); document.body.classList.remove('sizing');
    if (s === 'play') picked = false;
    Sfx.scene(s === 'pause' ? 'pause' : s === 'end' || (s === 'title' && !picked) ? 'title' : 'c' + (chIdx + 1), s !== 'play'); // 配樂：標題一首、每一章各一首；在標題點了哪一章，就換成那一章的曲子；暫停時壓小聲
  }

  // ---------- 流程 ----------
  var introIdx = 0, typeT = 0;
  function startOrContinue() { if (savedRun()) continueRun(); else newRun(); }
  function setTest(on) { testMode = on; document.body.classList.toggle('testing', on); $('pQuit').textContent = on ? '結束試玩，回標題' : '存檔並回標題'; }
  function newRun() {
    Sfx.init(); Sfx.play('ui'); setTest(false);
    rec().run = null; rec().runAt = Date.now(); persist();
    g = Sim.newGame(L); fx = newFx(); playTime = 0; flushT = 0; flushD = 0; msgQ = []; msgCur = null; zonesSeen = {}; lastSec = -1; winT = 0;
    if (L.cpMsg && L.cpMsg[0]) (MSG[L.cpMsg[0]] || []).forEach(function (m) { msgQ.push(m); });
    snapCam();
    introIdx = 0; typeT = 0; setState('intro'); renderIntro();
  }
  function continueRun() {
    Sfx.init(); Sfx.play('ui'); setTest(false);
    var r = savedRun(); if (!r) { newRun(); return; }
    g = Sim.newGame(L); fx = newFx();
    g.cp = Math.min(r.cp, L.cps.length - 1); g.deaths = r.deaths || 0; g.nextTrig = r.trig || 0; playTime = r.time || 0;
    flushT = playTime; flushD = g.deaths;
    (r.teas || []).forEach(function (i) { if (i < g.teaGot.length) { g.teaGot[i] = 1; g.teaCount++; } });
    zonesSeen = {}; (r.zones || []).forEach(function (z) { zonesSeen[z] = 1; });
    Sim.respawn(g); msgQ = []; msgCur = null; lastSec = g.sec; winT = 0;
    snapCam(); beginPlay();
  }
  function beginPlay() { setState('play'); acc = 0; }
  // ---------- 存檔點選單（試玩用） ----------
  var pkCh = 0;
  function levelOf(i) { var c = CHS[i]; return c.L || (c.L = Sim.indexLevel(c.level.build())); }
  function renderPicker() {
    var chs = $('pkCh'), grid = $('pkGrid'), lv = levelOf(pkCh), forks = {}, i;
    chs.textContent = ''; grid.textContent = '';
    CHS.forEach(function (c, k) {
      var b = el('button', 'chip' + (k === pkCh ? ' on' : ''), c.name);
      b.addEventListener('click', function (e) { e.preventDefault(); pkCh = k; renderPicker(); });
      chs.appendChild(b);
    });
    for (i = 0; i < lv.teas.length; i++) if (lv.teas[i].hidden) forks[lv.teas[i].sec] = 1;
    for (i = 0; i < lv.cps.length; i++) (function (n) {
      var b = el('button', 'pk' + (forks[n] ? ' fork' : ''), String(n + 1));
      b.title = forks[n] ? '這一段有隱藏岔路' : '';
      b.addEventListener('click', function (e) { e.preventDefault(); Sfx.init(); startTest(pkCh, n); });
      grid.appendChild(b);
    })(i);
  }
  function openPicker() { pkCh = chIdx; renderPicker(); show('picker', true); }
  function startTest(ch, cp) {
    if (ch !== chIdx) setChapter(ch);
    setTest(true);
    g = Sim.newGame(L); fx = newFx(); playTime = 0; flushT = 0; flushD = 0; msgQ = []; msgCur = null; zoneCard = null; winT = 0; deadT = 0;
    g.cp = Math.max(0, Math.min(cp, L.cps.length - 1));
    // 前面段落的劇情訊息不要一次全部跳出來
    while (g.nextTrig < L.trigs.length && L.trigs[g.nextTrig].x < L.cps[g.cp].x - 60) g.nextTrig++;
    zonesSeen = {}; for (var z in L.zones) zonesSeen[z] = 1;
    Sim.respawn(g); lastSec = g.sec; snapCam(); beginPlay();
  }
  function stepTest(d) { if (!testMode) return; var n = g.cp + d; if (n < 0 || n >= L.cps.length) return; startTest(chIdx, n); }
  function renderIntro() {
    $('introHead').textContent = INTRO[introIdx][0];
    $('introBody').textContent = ''; typeT = 0;
    $('introDots').textContent = (introIdx + 1) + ' / ' + INTRO.length;
  }
  function nextIntro() {
    var full = INTRO[introIdx][1];
    if ($('introBody').textContent.length < full.length) { typeT = 1e6; return; }
    Sfx.play('ui');
    introIdx++;
    if (introIdx >= INTRO.length) beginPlay(); else renderIntro();
  }
  function togglePause() {
    if (state === 'play') setState('pause');
    else if (state === 'pause') { setState('play'); acc = 0; }
  }
  // 觸控按鍵的大小：小／中／大，記在這台裝置上
  // 手機按鍵大小：左右鍵和跳躍鍵各一條滑桿（70%～220%），拉的時候按鍵會直接顯示在畫面上
  var btnPct = { p: 120, j: 100 };
  try { var bs0 = JSON.parse(localStorage.getItem('flip.btn2') || 'null'); if (bs0 && bs0.p >= 70 && bs0.p <= 220 && bs0.j >= 70 && bs0.j <= 220) btnPct = { p: +bs0.p, j: +bs0.j }; } catch (e) { }
  function applyBtnSize() {
    document.documentElement.style.setProperty('--tp', btnPct.p / 100); document.documentElement.style.setProperty('--tj', btnPct.j / 100);
    $('pPad').value = btnPct.p; $('pJump').value = btnPct.j; $('pPadV').textContent = btnPct.p + '%'; $('pJumpV').textContent = btnPct.j + '%';
  }
  function bindBtnSize(id, key) {
    $(id).addEventListener('input', function () {
      btnPct[key] = Math.max(70, Math.min(220, parseInt(this.value, 10) || 100)); document.body.classList.add('sizing');
      try { localStorage.setItem('flip.btn2', JSON.stringify(btnPct)); } catch (e) { }
      applyBtnSize();
    });
  }
  function toggleMute() {
    Sfx.mute(!Sfx.muted);
    $('btnMute').classList.toggle('off', Sfx.muted); $('pMute').textContent = Sfx.muted ? '聲音：關' : '聲音：開';
  }
  function killPlayer() { if (!g.p.dead && !g.won) { g.p.dead = true; g.deaths++; g.killBy = ''; onDie(); } }
  function restart() { setTest(false); rec().run = null; rec().runAt = Date.now(); persist(); setState('title'); refreshTitle(); g = Sim.newGame(L); fx = newFx(); snapCam(); }
  function refreshTitle() {
    var has = !!savedRun(), r = store.ch[chIdx];
    $('tContinue').style.display = has ? '' : 'none';
    if (has) $('tContinue').textContent = '繼續遊玩';
    $('tStart').textContent = has ? '重新開始' : '開始';
    $('tStart').classList.toggle('ghost', has);
    var b = r && r.best;
    $('tBest').textContent = b ? '最佳紀錄　' + fmtTime(b.time) + '　失誤 ' + b.deaths + ' 次' : '';
  }
  // 遊玩紀錄：通關過的章節才列出晶片、失誤這些數字
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function fmtLong(t) { var h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60); return h ? h + ' 小時 ' + m + ' 分' : m ? m + ' 分 ' + Math.floor(t % 60) + ' 秒' : Math.floor(t) + ' 秒'; }
  function fmtDate(ms) { var d = new Date(ms), z = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '/' + z(d.getMonth() + 1) + '/' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()); }
  function renderRecords() {
    var box = $('recBody'); box.textContent = '';
    var sum = el('div', 'rec-sum');
    [['總遊玩時間', fmtLong(store.total.time)], ['通關次數', store.total.clears + ' 次']].forEach(function (p) { var d = el('div'); d.appendChild(el('dt', null, p[0])); d.appendChild(el('dd', null, p[1])); sum.appendChild(d); });
    box.appendChild(sum);
    for (var i = 0; i < CHS.length; i++) {
      var c = CHS[i], r = store.ch[i], card = el('div', 'rec-ch');
      card.appendChild(el('h3', null, c.name));
      if (!r || (!r.clears && !r.time)) card.appendChild(el('p', 'rec-dim', '還沒開始'));
      else if (!r.clears) {
        card.appendChild(el('p', null, (r.run ? '進行中，已自動存檔' : '尚未通關') + '　累計遊玩 ' + fmtLong(r.time)));
        card.appendChild(el('p', 'rec-dim', '通關之後，這裡會列出時間、失誤與晶片的完整紀錄。'));
      } else {
        var lv = c.L || (c.L = Sim.indexLevel(c.level.build())), all = 0, hAll = 0, got = 0, hGot = 0;
        for (var k = 0; k < lv.teas.length; k++) { var hd = lv.teas[k].hidden, have = r.teas.indexOf(k) >= 0; if (hd) { hAll++; if (have) hGot++; } else { all++; if (have) got++; } }
        var rows = [['最佳時間', r.best ? fmtTime(r.best.time) : '—'], ['最少失誤', r.minDeaths == null ? '—' : r.minDeaths + ' 次'], ['通關', r.clears + ' 次'], ['晶片', got + ' / ' + all], ['稀有晶片', hGot + ' / ' + hAll], ['累計遊玩', fmtLong(r.time)], ['累計失誤', r.deaths + ' 次']];
        var dl = el('dl', 'rec-grid');
        rows.forEach(function (p) { var d = el('div'); d.appendChild(el('dt', null, p[0])); d.appendChild(el('dd', null, p[1])); dl.appendChild(d); });
        card.appendChild(dl);
        if (r.run) card.appendChild(el('p', 'rec-dim', '另有一輪進行中，已自動存檔。'));
      }
      box.appendChild(card);
    }
    if (store.log.length) {
      var lg = el('div', 'rec-ch'); lg.appendChild(el('h3', null, '最近的通關'));
      store.log.slice(0, 8).forEach(function (e) {
        lg.appendChild(el('p', 'rec-log', fmtDate(e.t) + '　' + CHS[e.ch].short + '　' + fmtTime(e.time) + '　失誤 ' + e.deaths + '　晶片 ' + e.teas + (e.hidden ? '（含稀有 ' + e.hidden + '）' : '')));
      });
      box.appendChild(lg);
    }
    $('recSync').textContent = cloud.state === 'synced' ? '紀錄已同步到你的帳號，換裝置也能接著玩。' : cloud.state === 'loading' ? '正在讀取雲端紀錄…' : cloud.state === 'error' ? '雲端同步暫時失敗，紀錄仍存在這台裝置。' : '紀錄存在這台裝置的瀏覽器裡。';
  }
  // 換章節：換關卡、換存檔、回到標題
  function setChapter(i) {
    chIdx = i; var c = CHS[i];
    if (!c.L) c.L = Sim.indexLevel(c.level.build());
    L = c.L; INTRO = c.intro;
    g = Sim.newGame(L); fx = newFx(); playTime = 0; flushT = 0; flushD = 0; msgQ = []; msgCur = null; zoneCard = null; zonesSeen = {}; lastSec = -1; winT = 0;
    snapCam();
    $('tSeal').textContent = c.name;
    for (var k = 0; k < CHS.length; k++) $('ch' + (k + 1)).classList.toggle('on', k === i);
    store.chapter = i; try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) { }
    setState('title'); refreshTitle();
  }
  function fmtTime(t) { var m = Math.floor(t / 60), s = Math.floor(t % 60), c = Math.floor((t * 10) % 10); return m + ':' + (s < 10 ? '0' : '') + s + '.' + c; }
  function clockAt(prog) { var ck = CHS[chIdx].clock, mins = ck[0] + Math.round(prog * ck[1]); mins %= 1440; var h = Math.floor(mins / 60), m = mins % 60; return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; }

  function finish() {
    if (testMode) { setTest(false); g = Sim.newGame(L); fx = newFx(); snapCam(); setState('title'); refreshTitle(); openPicker(); return; }
    var tt = teaTally(), r = rec(), now = { time: playTime, deaths: g.deaths, teas: g.teaCount, hidden: tt.hGot };
    var better = !r.best || now.time < r.best.time;
    if (better) r.best = now;
    flushTotals();
    r.clears++; store.total.clears++; r.run = null; r.runAt = Date.now();
    r.minDeaths = r.minDeaths == null ? g.deaths : Math.min(r.minDeaths, g.deaths);
    store.log.unshift({ t: Date.now(), ch: chIdx, time: playTime, deaths: g.deaths, teas: g.teaCount, hidden: tt.hGot }); store.log.length = Math.min(store.log.length, 20);
    persist();
    var rank = g.deaths <= 10 ? '準時下班傳說' : g.deaths <= 40 ? '屋頂通勤達人' : g.deaths <= 100 ? '責任制倖存者' : '不屈的社畜';
    $('eTime').textContent = fmtTime(playTime); $('eDeaths').textContent = g.deaths; $('eTeas').textContent = tt.got + ' / ' + tt.all + '　稀有 ' + tt.hGot + ' / ' + tt.hAll;
    $('eRank').textContent = rank; $('eNew').style.display = better ? '' : 'none';
    var en = CHS[chIdx].end; $('eHead').textContent = en[0]; $('eStory').textContent = en[1]; $('eNext').textContent = en[2];
    $('eNextBtn').style.display = chIdx + 1 < CHS.length ? '' : 'none';
    setState('end');
  }

  // ---------- 特效 ----------
  function spawn(list, o) { if (list.length < 500) list.push(o); }
  function burst(x, y, n, col, speed, life, size, add) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Art.TAU, s = speed * (0.3 + Math.random() * 0.7);
      spawn(fx.parts, { x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 500, life: life * (0.5 + Math.random() * 0.5), max: life, r: size * (0.6 + Math.random() * 0.8), col: col, shrink: true, add: add });
    }
  }
  function dust(x, y, n, dir) {
    for (var i = 0; i < n; i++) spawn(fx.back, { x: x + (Math.random() - 0.5) * 16, y: y - 2, vx: (Math.random() - 0.5) * 120 + (dir || 0) * 60, vy: -Math.random() * 70, g: 120, life: 0.35 + Math.random() * 0.2, max: 0.55, r: 5 + Math.random() * 4, col: 'rgba(200,212,240,0.55)', shrink: true });
  }
  // 往外噴的光絲
  function sparks(x, y, n, col, speed, life) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Art.TAU, sp = speed * (0.55 + Math.random() * 0.6);
      spawn(fx.parts, { kind: 'spark', x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0, life: life * (0.6 + Math.random() * 0.5), max: life, r: 2.4, col: col });
    }
  }
  function ring(x, y, r, grow, col, life) { spawn(fx.parts, { kind: 'ring', x: x, y: y, vx: 0, vy: 0, g: 0, life: life, max: life, r: r, grow: grow, col: col }); }
  function floatText(x, y, text, col, size) { spawn(fx.parts, { kind: 'text', x: x, y: y, vx: 0, vy: -46, g: 0, life: 1.3, max: 1.3, r: size || 22, col: col, text: text }); }
  var _np = { x: 0, y: 0 };

  function onDie() {
    var p = g.p;
    Sfx.play('die', g.killBy); cam.shake = 14; fx.flash = 0.4; fx.flashCol = '255,60,130'; deadT = 0; fx.combo = 0; if (!calm) fx.glitch = 0.3; hitStop = 0.05;
    sparks(p.x, p.y - 26, 14, '#ff5a7a', 620, 0.3);
    burst(p.x, p.y - 26, 26, '#5ff2ff', 420, 0.7, 7, true); burst(p.x, p.y - 26, 12, '#ffffff', 300, 0.5, 5, true);
    spawn(fx.parts, { kind: 'ring', x: p.x, y: p.y - 26, vx: 0, vy: 0, g: 0, life: 0.45, max: 0.45, r: 8, grow: 90, col: '#5ff2ff' });
  }

  // 翻身：在空中轉 turns 圈
  function flip(turns, dur) { var a = fx.anim; a.spinT = 0; a.spinDur = dur; a.spinTurns = turns; }

  function handleEvents() {
    var ev = g.ev, p = g.p, a = fx.anim;
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i];
      if (e === 'jump') { Sfx.play('jump'); dust(p.x, p.y, 5, -p.face); a.sx = 0.82; a.sy = 1.2; }
      else if (e === 'land') {
        if (fx.combo >= 3) { // 連續借力三次以上才落地：落地有一圈震波
          Sfx.play('landBig'); dust(p.x, p.y, 16, 0); ring(p.x, p.y - 4, 10, 90 + fx.combo * 14, comboCol(), 0.45); sparks(p.x, p.y - 4, 8 + fx.combo * 2, comboCol(), 420, 0.3); cam.shake = Math.max(cam.shake, 5); a.sx = 1.32; a.sy = 0.7;
        } else { Sfx.play('land'); dust(p.x, p.y, 6, 0); a.sx = 1.2; a.sy = 0.8; }
        fx.combo = 0;
      }
      else if (e === 'node') {
        var ni = ev[++i], n = L.nodes[ni]; Sim.posOf(n, g.t, _np);
        var col = n.set !== undefined ? Art.TOGC[n.set] : Art.COL[n.type];
        Sfx.play(n.type === 'boost' ? 'boost' : 'node');
        fx.combo++; fx.nodePop[ni] = 1;
        var cc = comboCol(), cb = Math.min(fx.combo, 6);
        ring(_np.x, _np.y, 14, 70 + cb * 12, col, 0.4); if (fx.combo >= 3) ring(_np.x, _np.y, 6, 120 + cb * 14, cc, 0.5);
        burst(_np.x, _np.y, n.type === 'once' ? 16 : 9, col, 300, 0.5, 6, true);
        sparks(_np.x, _np.y, 7 + cb * 2, fx.combo >= 3 ? cc : col, 560 + cb * 40, 0.26);
        hitStop = n.type === 'boost' ? 0.07 : 0.04; cam.punch = Math.min(0.06, 0.026 + cb * 0.005);
        a.sx = 0.84; a.sy = 1.18; fx.trail = n.type === 'boost' ? 0.7 : 0.45;
        if (n.type === 'boost') flip(2, 0.6); else flip(1, 0.46);
      }
      else if (e === 'gate') { // 加速環
        var gi = ev[++i], go = L.gates[gi]; fx.gatePop[gi] = 1; Sfx.play(go.skin === 'pad' ? 'pad' : 'gate');
        ring(go.x, go.y, 16, 120, '#c8ff5a', 0.4); sparks(go.x, go.y, 12, '#c8ff5a', 620, 0.3);
        a.sx = 0.8; a.sy = 1.22; fx.trail = 0.7; hitStop = 0.05; cam.punch = 0.04; flip(1, 0.5);
      }
      else if (e === 'port') { // 傳送口
        var qi = ev[++i], po = L.ports[qi], pc = ['#b98cff', '#ffd24a', '#5ff2ff'][qi % 3]; fx.portPop[qi] = 1; Sfx.play('port');
        ring(po.x, po.y, 34, 8, pc, 0.3); ring(po.tx, po.ty, 12, 110, pc, 0.4); burst(po.tx, po.ty, 12, pc, 320, 0.5, 6, true);
        fx.ghosts.length = 0; a.sx = 0.7; a.sy = 1.3; fx.trail = 0.5;
      }
      else if (e === 'flip') { ++i; fx.flipT = 1; Sfx.play('flip'); }
      else if (e === 'spot') { ++i; Sfx.play('spot'); } // 監視器看到人了
      else if (e === 'shot') { var ci = ev[++i], co = L.cams[ci]; Sfx.play('shot'); ring(co.x, co.y, 10, 70, '#ff8a3c', 0.25); sparks(co.x, co.y, 6, '#ffd24a', 420, 0.2); }
      else if (e === 'spring') { var k = ev[++i]; fx.springSq[k] = 1; Sfx.play('spring'); a.sx = 0.8; a.sy = 1.25; dust(p.x, p.y, 4, 0); flip(1, 0.7); }
      else if (e === 'crumble') { var cri = ev[++i]; Sfx.play((L.crumbles[cri] || {}).skin === 'glass' ? 'glass' : 'crumble'); }
      else if (e === 'die') onDie();
      else if (e === 'cp') {
        var ci = ev[++i], c = L.cps[ci]; Sfx.play('cp'); ring(c.x, c.y - 80, 12, 130, '#5ff2ff', 0.5); for (var up = 0; up < 14; up++) spawn(fx.parts, { kind: 'spark', x: c.x + (Math.random() - 0.5) * 30, y: c.y - 90, vx: (Math.random() - 0.5) * 60, vy: -360 - Math.random() * 420, g: 0, life: 0.5, max: 0.5, r: 2.4, col: '#5ff2ff' }); floatText(c.x, c.y - 120, testMode ? '第 ' + (ci + 1) + ' 段' : '打卡成功，已存檔', '#5ff2ff', 24); burst(c.x, c.y - 80, 14, '#5ff2ff', 240, 0.6, 6, true); saveProgress();
        if (L.cpMsg && L.cpMsg[ci]) (MSG[L.cpMsg[ci]] || []).forEach(function (m) { msgQ.push(m); });
      }
      else if (e === 'tea') {
        var t = L.teas[ev[++i]];
        if (t.hidden) { // 稀有晶片：金光、頓一下、一圈一圈往外散
          Sfx.play('rare'); floatText(t.x, t.y - 44, '稀有晶片！', '#ffe08a', 30); burst(t.x, t.y, 34, '#ffd45a', 380, 1.0, 7, true); sparks(t.x, t.y, 26, '#fff2b0', 760, 0.45);
          ring(t.x, t.y, 12, 150, '#ffd45a', 0.6); ring(t.x, t.y, 6, 260, '#fff2b0', 0.8); fx.flash = 0.55; fx.flashCol = '255,214,110'; hitStop = 0.14; cam.punch = 0.06;
        } else { Sfx.play('tea'); floatText(t.x, t.y - 30, '晶片 +1', '#dfeaff', 22); burst(t.x, t.y, 12, '#cfe0ff', 240, 0.6, 6, true); sparks(t.x, t.y, 8, '#5ff2ff', 460, 0.28); ring(t.x, t.y, 8, 60, '#dfeaff', 0.35); }
      }
      else if (e === 'msg') { var list = MSG[ev[++i]] || []; for (var q = 0; q < list.length; q++) msgQ.push(list[q]); }
      else if (e === 'win') { Sfx.play('win'); winT = 0.001; burst(p.x, p.y - 30, 40, '#ffd27a', 460, 1.2, 8, true); }
    }
  }

  // ---------- 環境聲：角色附近有什麼，就聽到什麼 ----------
  // 風帶有風聲、漏電的地方滋滋響、雷射嗡嗡叫、風扇有馬達聲、沖壓機砸下來有悶響、站上輸送帶有滾動聲、颱風夜有雨聲和雷聲
  var ELEC = { zap: 1, arc: 1, wire: 1, flood: 1, grid: 1, togbar: 1 };
  var snd = null, sndL = null, _sp = { x: 0, y: 0 }, stepAcc = 0, thunderT = 0;
  var AMB0 = { wind: 0, lowg: 0, hum: 0, laser: 0, saw: 0, belt: 0, rain: 0 };
  function sndList() { // 這一關會出聲的危險物先挑出來，之後每一格只看這些
    snd = []; sndL = L;
    for (var i = 0; i < L.hazards.length; i++) {
      var h = L.hazards[i], c = ELEC[h.skin] ? 'hum' : (h.skin === 'beam' || h.skin === 'scan' || h.skin === 'trip') ? 'laser' : h.skin === 'fan' ? 'saw' : h.skin === 'press' ? 'press' : '';
      if (c) snd.push({ h: h, c: c, on: true, px: null, py: 0, mv: false });
    }
  }
  function near(d, range) { var v = 1 - d / range; return v > 0 ? v * v : 0; } // 越近越大聲，超過 range 就聽不到
  function ambience(dt) {
    if (sndL !== L) sndList();
    var p = g.p, px = p.x, py = p.y - 30, lv = AMB0, i, d, v;
    lv.wind = lv.lowg = lv.hum = lv.laser = lv.saw = lv.belt = 0; lv.rain = L.rain ? 1 : 0;
    for (i = 0; i < L.winds.length; i++) {
      var w = L.winds[i]; if (!Sim.timedOn(w, g.t)) continue;
      v = near(Math.hypot(Math.max(w.x - px, 0, px - w.x - w.w), Math.max(w.y - py, 0, py - w.y - w.h)), 300);
      if (!v) continue;
      if (w.lowg) lv.lowg = Math.max(lv.lowg, v); else lv.wind = Math.max(lv.wind, v * (w.fall ? 0.55 : 1));
    }
    for (i = 0; i < snd.length; i++) {
      var s = snd[i], h = s.h, hx = h.x, hy = h.y;
      var live = Sim.timedOn(h, g.t) && (h.tog === undefined || h.tog === g.flip);
      if (h.kind === 'rect') {
        if (h.period) { Sim.posOf(h, g.t, _sp); hx = _sp.x; hy = _sp.y; }
        d = Math.hypot(Math.max(hx - px, 0, px - hx - h.w), Math.max(hy - py, 0, py - hy - h.h));
      } else if (h.kind === 'beam') { // 雷射：算到光束那條線段的距離
        var ang = Sim.beamAngle(h, g.t), ca = Math.cos(ang), sa = Math.sin(ang), u = Math.max(h.r0 || 0, Math.min(h.len, (px - h.x) * ca + (py - h.y) * sa));
        d = Math.hypot(h.x + ca * u - px, h.y + sa * u - py);
      } else { Sim.posOf(h, g.t, _sp); d = Math.max(0, Math.hypot(_sp.x - px, _sp.y - py) - h.r); }
      if (s.c === 'press') { // 沖壓機：剛才還在動、現在停在壓到底的位置，就是砸下來了
        if (s.px !== null) {
          var mv = Math.abs(hx - s.px) + Math.abs(hy - s.py) > 0.8;
          if (s.mv && !mv && Math.abs(hx - h.bx) + Math.abs(hy - h.by) < 8 && (v = near(d, 640))) Sfx.play('slam', v);
          s.mv = mv;
        }
        s.px = hx; s.py = hy; continue;
      }
      if (h.on) { if (live && !s.on && (v = near(d, 520))) Sfx.play(s.c === 'laser' ? 'laserOn' : 'zapOn', v); s.on = live; } // 定時的電弧、雷射：打開的瞬間有一聲提示
      if (!live) continue;
      v = near(d, s.c === 'saw' ? 420 : s.c === 'laser' ? 330 : 380);
      if (v > lv[s.c]) lv[s.c] = v;
    }
    if (p.dead || g.won) { lv.wind *= 0.4; lv.hum *= 0.4; lv.laser = lv.saw = lv.belt = lv.lowg = 0; }
    else {
      if (p.ground && p.conv) lv.belt = 1;
      if (p.ground && Math.abs(p.vx) > 140) { stepAcc += Math.abs(p.vx) * dt; if (stepAcc > 92) { stepAcc = 0; Sfx.play('step', L.rain ? 'wet' : L.maze ? 'metal' : ''); } } else stepAcc = 70;
    }
    if (L.rain) { var lt = time % 13; if (lt < thunderT) Sfx.play('thunder'); thunderT = lt; } // 跟畫面上的閃電同一個時間點
    Sfx.amb(lv);
  }

  function snapCam() {
    var p = g.p, W = Art.W, H = Art.H;
    if (L.maze) { cam.look = 0; cam.x = p.x - W * 0.5; cam.ty = p.y - H * 0.56; clampCam(); cam.y = cam.ty; cam.hi = cam.gy = p.y; }
    else { cam.look = 110; cam.x = p.x - W * 0.4 + cam.look; cam.ty = p.y - H * 0.62; clampCam(); cam.y = cam.ty; cam.hi = cam.gy = p.y; }
    fx.baseY = L.secs[g.sec].maxY - H * 0.62;
    fx.lanyard = null;
  }
  function clampCam() {
    var W = Art.W, H = Art.H;
    if (L.maze) { // 格狀地圖：鏡頭不超出整張地圖太多
      var b = L.bounds;
      cam.x = Math.max(b.x0 - 90, Math.min(cam.x, b.x1 + 90 - W));
      cam.ty = Math.max(b.y0 - 90, Math.min(cam.ty, b.y1 + 60 - H));
      return;
    }
    var sec = L.secs[g.sec], maxY = sec.killY - 90 - H;
    if (cam.ty > maxY) cam.ty = maxY;
  }

  function stepGame() {
    var p = g.p, W = Art.W, H = Art.H, DT = Sim.DT;
    var inp = { l: keys.l || touch.l, r: keys.r || touch.r, jump: keys.jump || touch.jump };
    if (g.won) inp = { l: false, r: false, jump: false };
    Sim.step(g, inp);
    handleEvents();
    if (!g.won && !p.dead) playTime += DT;
    if (p.dead) {
      deadT += DT;
      if (deadT > 0.42) fx.fade = Math.min(1, fx.fade + DT * 9);
      if (deadT > 0.62) { Sim.respawn(g); Sfx.resetCombo(); deadT = 0; snapCam(); }
    } else if (fx.fade > 0) fx.fade = Math.max(0, fx.fade - DT * 5);
    p = g.p;
    if (g.won) { winT += DT; if (winT > 2.2 && state === 'play') finish(); }

    // 角色動畫
    var a = fx.anim; a.face = p.face;
    if (p.ground) a.phase += Math.abs(p.vx) * DT * 0.052;
    a.sx += (1 - a.sx) * 0.2; a.sy += (1 - a.sy) * 0.2;
    if (a.spinT >= 0) {
      a.spinT += DT;
      var su = a.spinT / a.spinDur;
      if (su >= 1 || p.ground || p.dead) { a.spinT = -1; a.rot = 0; a.tuck = 0; }
      else {
        a.rot = a.spinTurns * Art.TAU * (1 - Math.pow(1 - su, 1.7));
        a.tuck = Math.min(1, Math.sin(su * Math.PI) * 1.8);
        if (g.frame % 3 === 0 && fx.ghosts.length < 12) fx.ghosts.push({ x: p.x, y: p.y, rot: a.rot, face: p.face, life: 0.22 + Math.min(fx.combo, 5) * 0.03, max: 0.22 + Math.min(fx.combo, 5) * 0.03, col: comboCol() });
      }
    }
    if (fx.trail > 0 && !p.dead) { fx.trail -= DT; spawn(fx.back, { x: p.x + (Math.random() - 0.5) * 14, y: p.y - 10 - Math.random() * 36, vx: 0, vy: 0, g: 0, life: 0.3, max: 0.3, r: 7 + Math.min(fx.combo, 5), col: comboCol(), shrink: true, add: true }); }
    if (p.ground && Math.abs(p.vx) > 250 && g.frame % 9 === 0) dust(p.x - p.face * 8, p.y, 1, -p.face);

    // 掛繩
    var ax = p.x - p.face * 3, ay = p.y - 44, lp = fx.lanyard, i;
    if (!lp) { lp = fx.lanyard = []; for (i = 0; i < 7; i++) lp.push({ x: ax - p.face * i * 5, y: ay + i * 2, px: ax - p.face * i * 5, py: ay + i * 2 }); }
    lp[0].x = ax; lp[0].y = ay;
    for (i = 1; i < lp.length; i++) {
      var pt = lp[i], vx = (pt.x - pt.px) * 0.9, vy = (pt.y - pt.py) * 0.9;
      pt.px = pt.x; pt.py = pt.y; pt.x += vx - p.face * 0.25; pt.y += vy + 0.32 + Math.sin(time * 9 + i) * 0.12;
    }
    for (var it = 0; it < 2; it++) for (i = 1; i < lp.length; i++) {
      var A = lp[i - 1], B = lp[i], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 0.001, k = (d - 6.5) / d;
      B.x -= dx * k; B.y -= dy * k;
    }

    // 鏡頭
    if (!p.dead && L.maze) { // 格狀地圖：上下左右都跟著角色，往前、往移動的方向多看一點
      if (Math.abs(p.vx) > 30) cam.look += (p.face * Math.min(120, W * 0.09) - cam.look) * 0.03;
      cam.x += ((p.x - W * 0.5 + cam.look) - cam.x) * 0.1;
      var vl = Art.clamp(p.vy * 0.16, -90, 130);
      // 往下走的格子：鏡頭往下偏，先看到下面有什麼
      var dcell = L.dirs && L.dirs[Math.floor(p.x / 1500) + ',' + Math.floor((1 - p.y) / 900)];
      fx.camBias = (fx.camBias || 0.56) + (((dcell && (dcell.out === 'B' || dcell['in'] === 'T')) ? 0.36 : 0.56) - (fx.camBias || 0.56)) * 0.04;
      cam.ty += ((p.y - H * fx.camBias + vl) - cam.ty) * 0.08;
      if (p.y - cam.ty < H * 0.22) cam.ty = p.y - H * 0.22; if (p.y - cam.ty > H * 0.8) cam.ty = p.y - H * 0.8;
      clampCam();
      cam.y += (cam.ty - cam.y) * 0.16;
    } else if (!p.dead) {
      var moving = Math.abs(p.vx) > 30;
      if (moving) cam.look += (p.face * Math.min(150, W * 0.1) - cam.look) * 0.035;
      var tx = p.x - W * 0.4 + cam.look;
      cam.x += (tx - cam.x) * 0.14;
      if (p.ground) { cam.ty += ((p.y - H * 0.62) - cam.ty) * 0.25; cam.hi = cam.gy = p.y; }
      else {
        if (p.y < cam.hi) cam.hi = p.y;
        var fallen = p.y - cam.hi, risen = cam.gy - p.y, lf = 0;
        if (fallen > 150 && p.vy > 0) lf = 0.62 - 0.27 * Math.min(1, (fallen - 150) / 160);       // 往下掉：把落點留在畫面裡
        else if (risen > 200 && p.vy < 0) lf = 0.62 + 0.09 * Math.min(1, (risen - 200) / 160);     // 一路往上：多看上面
        if (lf) cam.ty += ((p.y - H * lf) - cam.ty) * 0.14;
        if (p.y - cam.ty < H * 0.24) cam.ty = p.y - H * 0.24; if (p.y - cam.ty > H * 0.76) cam.ty = p.y - H * 0.76;
      }
      clampCam();
      cam.y += (cam.ty - cam.y) * 0.12;
    }
    if (cam.shake > 0) cam.shake = Math.max(0, cam.shake - DT * 40);
    if (p.ground && !p.dead) fx.combo = 0;

    // 進入新區域
    if (g.sec !== lastSec) {
      lastSec = g.sec; var sec = L.secs[g.sec];
      if (!zonesSeen[sec.zone]) { zonesSeen[sec.zone] = 1; zoneCard = { zone: L.zones[sec.zone], t: 0 }; }
    }
    var wantBase = L.secs[g.sec].maxY - H * 0.62;
    fx.baseY = fx.baseY == null ? wantBase : fx.baseY + (wantBase - fx.baseY) * 0.02;
    Sfx.intensity(Art.clamp((L.maze ? g.cp / L.cps.length : p.x / L.width) * 1.15, 0, 1));
  }

  function updateFx(dt) {
    var lists = [fx.parts, fx.back];
    for (var q = 0; q < 2; q++) {
      var ps = lists[q];
      for (var i = ps.length - 1; i >= 0; i--) {
        var p = ps[i]; p.life -= dt;
        if (p.life <= 0) { ps[i] = ps[ps.length - 1]; ps.pop(); continue; }
        p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      }
    }
    for (var gi = fx.ghosts.length - 1; gi >= 0; gi--) { fx.ghosts[gi].life -= dt; if (fx.ghosts[gi].life <= 0) fx.ghosts.splice(gi, 1); }
    for (var k in fx.springSq) { fx.springSq[k] -= dt * 4; if (fx.springSq[k] <= 0) delete fx.springSq[k]; }
    if (fx.flash > 0) fx.flash = Math.max(0, fx.flash - dt * 3);
    if (fx.glitch > 0) fx.glitch = Math.max(0, fx.glitch - dt);
    if (cam.punch > 0) cam.punch = Math.max(0, cam.punch - dt * 0.3);
    for (var gp in fx.gatePop) { fx.gatePop[gp] -= dt * 4; if (fx.gatePop[gp] <= 0) delete fx.gatePop[gp]; }
    for (var pp2 in fx.portPop) { fx.portPop[pp2] -= dt * 3.5; if (fx.portPop[pp2] <= 0) delete fx.portPop[pp2]; }
    if (fx.flipT > 0) fx.flipT = Math.max(0, fx.flipT - dt * 4);
    for (var np in fx.nodePop) { fx.nodePop[np] -= dt * 4.5; if (fx.nodePop[np] <= 0) delete fx.nodePop[np]; }
    // 訊息佇列
    if (state === 'play') {
      if (msgCur) { msgCur.t += dt; if (msgCur.t > msgCur.dur) msgCur = null; }
      else if (msgQ.length) { var m = msgQ.shift(); msgCur = { who: WHO[m[0]], text: m[1], t: 0, dur: Math.max(3, 1.6 + m[1].length * 0.11) }; Sfx.play('msg'); }
      if (zoneCard) { zoneCard.t += dt; if (zoneCard.t > 3.6) zoneCard = null; }
    }
    if (state === 'intro') {
      typeT += dt * 26;
      var full = INTRO[introIdx][1], n = Math.min(full.length, Math.floor(typeT));
      if ($('introBody').textContent.length !== n) $('introBody').textContent = full.slice(0, n);
    }
  }

  // ---------- 畫面上的資訊（HUD） ----------
  // 晶片分成一般的和藏起來的稀有款
  function teaTally() {
    var o = { got: 0, all: 0, hGot: 0, hAll: 0 };
    for (var i = 0; i < L.teas.length; i++) {
      if (L.teas[i].hidden) { o.hAll++; if (g.teaGot[i]) o.hGot++; }
      else { o.all++; if (g.teaGot[i]) o.got++; }
    }
    return o;
  }
  // 遊玩中只顯示劇情訊息和區域標題；進度、晶片、失誤都等整章跑完才在結算畫面公布
  function hud() {
    var W = Art.W, c = ctx, i;
    // 切角的框、紅藍錯位的字（和選單同一套賽博龐克樣式）
    function cut(x, y, w, h, k) { c.beginPath(); c.moveTo(x + k, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h - k); c.lineTo(x + w - k, y + h); c.lineTo(x, y + h); c.lineTo(x, y + k); c.closePath(); }
    function split(text, x, y, col, d) { var ga = c.globalAlpha; c.globalAlpha = ga * 0.75; c.fillStyle = '#ff2e97'; c.fillText(text, x - d, y); c.fillStyle = '#5a6cff'; c.fillText(text, x + d, y); c.globalAlpha = ga; c.fillStyle = col; c.fillText(text, x, y); }
    c.textBaseline = 'middle'; c.textAlign = 'left';
    // 訊息通知
    if (msgCur) {
      // 畫面夠寬就放在正上方，太窄就往下挪，避開左上資訊框與右上按鈕
      var m = msgCur, a = Math.min(1, m.t / 0.25, (m.dur - m.t) / 0.3), cw = Math.min(600, W - 40);
      var cx = W / 2 - cw / 2, cy = (W >= 980 ? 22 : 84) - (1 - a) * 30;
      c.font = '500 22px ' + Art.SANS;
      var lines = Art.wrapText(m.text, cw - 100), ch = 50 + lines.length * 30;
      c.globalAlpha = Math.max(0, a);
      var ma = c.globalAlpha;
      c.fillStyle = 'rgba(10,6,34,0.93)'; cut(cx, cy, cw, ch, 16); c.fill();
      c.save(); cut(cx, cy, cw, ch, 16); c.clip(); // 框裡面：一點發話者的顏色、細掃描線
      c.globalAlpha = ma * 0.1; c.fillStyle = m.who.col; c.fillRect(cx, cy, cw, ch);
      c.globalAlpha = ma; c.fillStyle = 'rgba(0,0,0,0.24)'; for (i = 0; i < ch; i += 4) c.fillRect(cx, cy + i, cw, 1);
      c.restore();
      c.strokeStyle = m.who.col; c.lineWidth = 2; cut(cx, cy, cw, ch, 16); c.stroke();
      c.fillStyle = '#ff2e97'; c.fillRect(cx - 6, cy + 16, 4, ch - 16);
      c.fillStyle = '#fcee0a'; c.fillRect(cx + cw - 46, cy + ch - 3, 30, 3);
      c.fillStyle = m.who.col; cut(cx + 18, cy + 18, 48, 48, 11); c.fill();
      c.fillStyle = '#0a0620'; c.font = '400 31px ' + Art.SERIF; c.textAlign = 'center'; c.fillText(m.who.tag, cx + 42, cy + 43);
      c.textAlign = 'left'; c.font = '400 22px ' + Art.SERIF; split(m.who.name, cx + 82, cy + 24, m.who.col, 1.2);
      c.textAlign = 'right'; c.globalAlpha = ma * 0.6; c.fillStyle = m.who.col; c.font = '700 12px ' + Art.MONO; c.fillText('// MSG', cx + cw - 16, cy + 17); c.globalAlpha = ma;
      c.textAlign = 'left'; c.fillStyle = '#f3f6ff'; c.font = '500 22px ' + Art.SANS;
      for (i = 0; i < lines.length; i++) c.fillText(lines[i], cx + 82, cy + 54 + i * 30);
      c.globalAlpha = 1;
    }
    // 試玩模式：標出現在是第幾章第幾段，回報時直接講這個編號
    if (testMode) {
      var tl = '試玩　' + CHS[chIdx].name.replace('　', ' ') + '　第 ' + (g.cp + 1) + ' / ' + L.cps.length + ' 段';
      c.font = '400 21px ' + Art.SERIF; var tw = c.measureText(tl).width + 44;
      c.fillStyle = 'rgba(10,6,34,0.86)'; cut(16, 16, tw, 36, 10); c.fill();
      c.strokeStyle = '#fcee0a'; c.lineWidth = 1.5; cut(16, 16, tw, 36, 10); c.stroke();
      c.fillStyle = '#ff2e97'; c.fillRect(16, 26, 4, 26);
      c.fillStyle = '#fcee0a'; c.textAlign = 'left'; c.fillText(tl, 34, 35);
    }
    // 區域標題
    if (zoneCard) {
      var t = zoneCard.t, za = Math.min(1, t / 0.6, (3.6 - t) / 0.8), y = Art.H * 0.44;
      c.globalAlpha = Math.max(0, za); c.textAlign = 'center';
      var lw = Math.min(1, t / 0.9) * 230;
      c.fillStyle = '#ff2e97'; c.fillRect(W / 2 - lw, y - 52, lw * 2, 2); c.fillStyle = '#5ff2ff'; c.fillRect(W / 2 - lw, y + 76, lw * 2, 2);
      c.fillStyle = '#fcee0a'; c.fillRect(W / 2 - lw, y - 60, 28, 8); c.fillRect(W / 2 + lw - 28, y + 78, 28, 8);
      c.font = '400 78px ' + Art.SERIF; split(zoneCard.zone.name, W / 2, y, '#ffffff', 3);
      c.fillStyle = '#fcee0a'; c.font = '700 18px ' + Art.MONO; c.fillText(zoneCard.zone.sub || '', W / 2, y + 52);
      c.globalAlpha = 1; c.textAlign = 'left';
    }
  }

  function render() {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    var sx = 0, sy = 0;
    if (cam.shake > 0) { sx = (Math.random() - 0.5) * cam.shake; sy = (Math.random() - 0.5) * cam.shake; }
    var c = { x: Math.round(cam.x + sx), y: Math.round(cam.y + sy) };
    if (state === 'title' || state === 'intro') { c.x = Math.round((L.maze ? 30 : -520) + Math.sin(time * 0.1) * 40); c.y = L.maze ? -300 - Art.H * 0.6 : -Art.H * 0.66; }
    fx.show = state === 'title' || state === 'intro'; // 標題與開場：背景維持全亮當門面，遊玩中才壓暗
    fx.clock = L.maze ? '' : clockAt(Art.clamp(g.p.x / L.width, 0, 1));
    // 借力的瞬間鏡頭往前頂一下
    var z = calm ? 1 : 1 + (cam.punch || 0);
    if (z > 1) ctx.setTransform(scale * z, 0, 0, scale * z, -cv.width * (z - 1) / 2, -cv.height * (z - 1) / 2);
    Art.world(g, c, fx, time);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (fx.glitch > 0) { // 出局的瞬間畫面錯位
      var ga = fx.glitch / 0.3;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (!document.body.classList.contains('touch')) for (var gk = 0; gk < 7; gk++) { var gy = Math.random() * cv.height, gh = 5 + Math.random() * cv.height * 0.07, gx = (Math.random() - 0.5) * 70 * ga * scale; ctx.drawImage(cv, 0, gy, cv.width, gh, gx, gy, cv.width, gh); }
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,40,120,' + 0.1 * ga + ')'; ctx.fillRect(0, Math.random() * cv.height, cv.width, cv.height * 0.12);
      ctx.fillStyle = 'rgba(40,230,255,' + 0.08 * ga + ')'; ctx.fillRect(0, Math.random() * cv.height, cv.width, cv.height * 0.08);
      ctx.globalCompositeOperation = 'source-over';
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    }
    if (state === 'play' || state === 'pause') hud();
    if (fx.fade > 0) { ctx.fillStyle = 'rgba(6,8,26,' + fx.fade + ')'; ctx.fillRect(0, 0, Art.W, Art.H); }
    if (g.won && winT > 1.2) { ctx.fillStyle = 'rgba(255,236,200,' + Math.min(1, (winT - 1.2)) * 0.9 + ')'; ctx.fillRect(0, 0, Art.W, Art.H); }
  }

  function tick(now) {
    requestAnimationFrame(tick);
    var dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; time += dt;
    frameAvg += (dt - frameAvg) * 0.05;
    if (state === 'play' && frameAvg > 0.024) { slowT += dt; if (slowT > 2 && quality > 0.5) { quality -= 0.15; slowT = 0; frameAvg = 1 / 60; wantResize = true; } } else slowT = 0;
    if (wantResize && (fx.fade >= 0.99 || state !== 'play')) { wantResize = false; resize(); }
    if (state === 'play' && !frozen) {
      if (hitStop > 0) hitStop -= dt;
      else {
        acc += dt; var n = 0;
        while (acc >= Sim.DT && n < 5 && hitStop <= 0) { stepGame(); acc -= Sim.DT; n++; }
        if (n === 5) acc = 0;
      }
    }
    if (state === 'play') ambience(dt);
    updateFx(dt);
    render();
  }

  // ---------- 按鈕 ----------
  function tap(id, fn) { $(id).addEventListener('click', function (e) { e.preventDefault(); Sfx.init(); fn(); }); }
  tap('tStart', newRun); tap('tContinue', continueRun);
  tap('introNext', nextIntro);
  $('intro').addEventListener('click', function (e) { if (e.target.id !== 'introNext') nextIntro(); });
  tap('btnPause', togglePause); tap('btnMute', toggleMute);
  tap('pResume', togglePause); tap('pRetry', function () { togglePause(); killPlayer(); });
  bindBtnSize('pPad', 'p'); bindBtnSize('pJump', 'j'); applyBtnSize();
  tap('pMute', toggleMute); tap('pQuit', function () { saveProgress(); if (testMode) { setTest(false); g = Sim.newGame(L); fx = newFx(); snapCam(); } setState('title'); refreshTitle(); });
  tap('tTest', openPicker); tap('pkClose', function () { show('picker', false); });
  tap('pPrev', function () { stepTest(-1); }); tap('pNext', function () { stepTest(1); });
  tap('pPick', function () { setTest(false); g = Sim.newGame(L); fx = newFx(); snapCam(); setState('title'); refreshTitle(); openPicker(); });
  if (testOK) $('tTest').style.display = '';
  tap('eAgain', restart);
  tap('eNextBtn', function () { pickChapter(chIdx + 1); });
  tap('tRecords', function () { renderRecords(); show('records', true); });
  tap('recClose', function () { show('records', false); });
  tap('ch1', function () { pickChapter(0); }); tap('ch2', function () { pickChapter(1); }); tap('ch3', function () { pickChapter(2); }); tap('ch4', function () { pickChapter(3); }); tap('ch5', function () { pickChapter(4); }); tap('ch6', function () { pickChapter(5); });
  tap('btnFull', function () {
    var el = document.documentElement;
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (el.requestFullscreen) el.requestFullscreen().then(function () { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () { }); }).catch(function () { });
    } catch (e) { }
  });

  // 切到別的分頁、關掉頁面時也存一次
  document.addEventListener('visibilitychange', function () { if (document.hidden && (state === 'play' || state === 'pause') && !g.won) saveProgress(); });
  // 試玩中切走分頁會自動暫停，暫停選單裡可以換段
  window.addEventListener('pagehide', function () { if ((state === 'play' || state === 'pause') && !g.won) saveProgress(); });

  bindPad(); resize(); refreshTitle(); setState('title');
  if (store.chapter > 0) setChapter(store.chapter);
  cloudInit();
  requestAnimationFrame(tick);

  // 測試用
  window.FLIP = {
    get g() { return g; }, get L() { return L; }, get store() { return store; }, get cloud() { return cloud.state; }, win: function () { g.won = true; winT = 3; finish(); }, chapter: setChapter, state: function () { return state; },
    test: startTest,
    peek: function (x, y) { frozen = true; g.p.x = x; g.p.y = y; g.p.vx = g.p.vy = 0; g.p.dead = false; snapCam(); render(); }, unfreeze: function () { frozen = false; },
    warp: function (i) { g.cp = i; Sim.respawn(g); snapCam(); if (state !== 'play') beginPlay(); },
    // 手動推進 n 格（自動測試用，不靠瀏覽器的畫面更新）
    advance: function (n, inp) { if (inp) { keys.l = !!inp.l; keys.r = !!inp.r; keys.jump = !!inp.jump; } for (var i = 0; i < n; i++) { stepGame(); time += Sim.DT; updateFx(Sim.DT); } render(); },
    quiet: function () { msgQ = []; msgCur = null; zoneCard = null; }
  };
})();
