/* =====================================================================
   MiKARAoke — intro.js  (시작 화면 · UX/UI 전용)

   시작 화면은 4단계로 움직여요  (전시장에서 오가는 사람들이 로고를 충분히 볼 수 있게 '머무는 시간'이 있어요)

     ① 켜지기 (boot)   네온 간판처럼 글자 조각(M · 마이크 · K · A · R · A · o · k · e)이 깜빡이며
                       하나씩 켜지고, 완성된 로고 + 슬로건이 나타나요
     ② 머물기 (idle)   로고가 켜진 채로 머물러요. 로고 가장자리를 은은한 분홍빛 2개가 (서로 반대편에서)
                       같은 속도로 돌고, 아래에 '화면을 눌러 시작하기'가 나타나요
     ③ 꺼졌다 켜지기   1분 동안 아무도 안 누르면 네온이 깜빡이며 꺼지고 → 3초 쉬고 → ①부터 다시 시작해요
                       (누를 때까지 계속 반복)
     ④ 시작 (launch)   화면 아무 곳이나 누르면(또는 아무 키나 누르면)
                       글자 몇 개가 불규칙하게 깜빡이고 → 로고 전체가 한 번 크고 부드럽게 밝아졌다가 →
                       로고 + 슬로건이 위쪽 가운데로 줄어들며, '음악 선택'이 아래에서 떠올라요

   ※ 팀원 코드(sketch.js · studio.js · assets.js …)와 ui.js 는 읽지도, 건드리지도 않아요.
     index.html 에 있는 #intro(시작 화면)와 #heroBrand(가운데 로고)만 움직여요.
   ※ 로고 가장자리 빛의 '길'(윤곽선)은 이 파일 안 LOGO_TRACE 에 들어 있어요 (로고 그림을 바꾸면 다시 만들어야 해요).

   ※ 개발할 때 쓰는 주소 옵션
       index.html?nointro          → 시작 화면 건너뛰고 바로 음악 선택
       index.html?introSpeed=0.3   → 켜지기 · 시작 모션을 느리게 보기 (1 = 보통, 0.3 = 3배 느리게)
       index.html?introIdle=8      → '머물기'를 8초로 줄여서 꺼졌다 켜지는 반복을 빨리 확인 (기본 60초)
       index.html?introOff=1       → 꺼져 있는 시간을 1초로 (기본 3초)
   ===================================================================== */
(function () {
  'use strict';

  var body = document.body;
  var intro = document.getElementById('intro');
  var hero = document.getElementById('heroBrand');
  if (!intro) { body.classList.remove('intro-pending', 'intro-running'); return; }

  /* ---------- 타이밍 (ms) — 여기 숫자만 바꾸면 길이 · 속도가 바뀌어요 ---------- */
  var T = {
    /* ① 켜지기 */
    start: 250,          // 첫 글자가 켜지기 전 잠깐의 어둠
    step: 115,           // 글자 조각이 하나씩 켜지는 간격
    flicker: 650,        // 한 조각이 깜빡이며 켜지는 시간
    fullAt: 1380,        // 완성 로고가 겹쳐 나타나기 시작
    fullDur: 380,
    sloganAt: 1520,      // 슬로건이 나타나기 시작
    sloganDur: 700,
    /* ② 머물기 */
    idleAt: 2300,        // 켜지기가 끝나고 '머물기' 시작 (빛이 돌기 시작 · 이때부터 1분을 재요)
    hintAt: 400,         // 머물기 시작 후 '화면을 눌러 시작하기'가 나타나기까지
    hintDur: 900,
    lap: 17000,          // 빛이 로고 가장자리를 한 바퀴 도는 시간 (클수록 느려요)
    traceAt: 1440,       // 빛이 나타나기 시작하는 때 (로고가 '찰칵' 밝아지는 순간 = fullAt + 60)
    traceFade: 1500,     // 빛이 나타나는 데 걸리는 시간 (밝아진 로고가 가라앉는 동안 천천히)
    idle: 60000,         // 머무는 시간 (1분). 이 시간 동안 아무도 안 누르면 꺼져요
    /* ③ 꺼졌다 켜지기 */
    off: 3000,           // 꺼져 있는 시간 (3초)
    /* ④ 시작 */
    pulseAt: 560,        // 누른 뒤, 로고 전체가 밝아지기 시작하기까지 (그 전에는 글자들이 깜빡여요)
    pulseDur: 1100,      // 크고 부드럽게 밝아졌다 가라앉는 시간
    shrinkAfterPulse: 720, // 밝아지기 시작하고 나서 줄어들기 시작하기까지
    shrinkDur: 950,
    riseDelay: 140,      // 줄어들기 시작하고 나서 음악 선택이 떠오르기까지
    riseDur: 900
  };

  /* 켜지는 순서 (0 M · 1 마이크 · 2 K · 3 A · 4 R · 5 A · 6 o · 7 k · 8 e). 마이크를 맨 끝에 둬서 '완성' 느낌을 줘요 */
  var ORDER = [4, 0, 6, 2, 8, 3, 7, 5, 1];

  /* 시작을 눌렀을 때 깜빡이는 글자 수 (9개 중 몇 개, 순서는 매번 무작위) */
  var LAUNCH_FLICKER_COUNT = 5;

  /* 켜진 로고를 '완성 로고 그림' 대신 '글자 조각'으로 보여줄 때(꺼질 때 · 시작할 때)의 빛 세기.
     조각 9장의 빛이 겹치면 완성 그림보다 살짝 더 밝아져서, 그만큼 낮춰 맞춰요 */
  var PIECE_GLOW = 1.0;

  var EASE = 'cubic-bezier(.22,.61,.36,1)';
  var PINK = '237,150,180';

  /* ---------- 주소 옵션 · 접근성 ---------- */
  var params = new URLSearchParams(window.location.search);
  var speed = parseFloat(params.get('introSpeed')) || 1;
  var idleMs = (parseFloat(params.get('introIdle')) || T.idle / 1000) * 1000;
  var offMs = (params.has('introOff') && !isNaN(parseFloat(params.get('introOff'))) ? parseFloat(params.get('introOff')) : T.off / 1000) * 1000;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ms = function (v) { return v / speed; };

  if (params.has('nointro') || reduce || !intro.animate) { finishInstant(); return; }

  var stage = intro.querySelector('.intro-stage');
  var pieces = Array.prototype.slice.call(intro.querySelectorAll('.intro-piece'));
  var full = intro.querySelector('.intro-full');
  var logoBox = intro.querySelector('.intro-logo');
  var introSlogan = intro.querySelector('.intro-slogan');
  var hint = intro.querySelector('.intro-hint');
  var haze = intro.querySelector('.intro-haze');
  var heroLogo = hero && hero.querySelector('.hero-logo');
  var heroSlogan = hero && hero.querySelector('.hero-slogan');
  if (!stage || !pieces.length || !full || !logoBox || !introSlogan || !haze || !hero || !heroLogo || !heroSlogan) { finishInstant(); return; }

  /* 지금 단계: pre(시작 전) → boot → idle → off(꺼지는 중) → dark(꺼져 있음) → boot … / launch → (끝) */
  var state = 'pre';
  var anims = [];          // 지금 돌고 있는 애니메이션들 (단계가 바뀔 때 한꺼번에 정리해요)
  var timers = [];         // 예약된 타이머들
  var trace = null;        // 가장자리를 도는 빛 { svg, anims }
  var launchAt = 0;
  var shrinking = false;
  var sped = false;
  var finished = false;

  function add(a) { anims.push(a); return a; }
  function later(fn, t) { var id = setTimeout(fn, t); timers.push(id); return id; }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }
  function cancelAnims() {
    anims.forEach(function (a) { try { a.cancel(); } catch (err) { /* 무시 */ } });
    anims = [];
  }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* ---------- 빛 번짐(네온) 만들기 ----------
     같은 filter 함수 목록(brightness + drop-shadow 2개)을 모든 프레임에 써야 값이 자연스럽게 이어져요 */
  function glow(k, bright) {
    var a = Math.min(1, .4 * k).toFixed(3);
    var b = Math.min(1, .15 * k).toFixed(3);
    return 'brightness(' + (bright || 1) + ') drop-shadow(0 0 ' + (16 * k).toFixed(1) + 'px rgba(' + PINK + ',' + a + ')) ' +
           'drop-shadow(0 0 ' + (40 * k).toFixed(1) + 'px rgba(' + PINK + ',' + b + '))';
  }

  // 두 가지 깜빡임 모양을 번갈아 써서 '전부 똑같이' 깜빡이는 느낌을 줄여요 (① 켜지기)
  var FLICKER_A = [
    { o: 0,   op: 0,   k: 0,   br: 1,    s: .94 },
    { o: .10, op: 1,   k: 1.7, br: 1.35, s: 1.04 },
    { o: .20, op: .08, k: .25, br: 1,    s: 1 },
    { o: .30, op: .95, k: 1.4, br: 1.2,  s: 1.01 },
    { o: .42, op: .22, k: .4,  br: 1,    s: 1 },
    { o: .56, op: 1,   k: 1.3, br: 1.15, s: 1 },
    { o: .66, op: .65, k: .8,  br: 1,    s: 1 },
    { o: .80, op: 1,   k: 1.1, br: 1.05, s: 1 },
    { o: 1,   op: 1,   k: 1,   br: 1,    s: 1 }
  ];
  var FLICKER_B = [
    { o: 0,   op: 0,   k: 0,   br: 1,    s: .95 },
    { o: .14, op: .9,  k: 1.5, br: 1.3,  s: 1.03 },
    { o: .24, op: .15, k: .3,  br: 1,    s: 1 },
    { o: .38, op: 1,   k: 1.6, br: 1.3,  s: 1.02 },
    { o: .48, op: .5,  k: .7,  br: 1,    s: 1 },
    { o: .60, op: .12, k: .3,  br: 1,    s: 1 },
    { o: .74, op: 1,   k: 1.25, br: 1.1, s: 1 },
    { o: .88, op: .85, k: 1.0, br: 1,    s: 1 },
    { o: 1,   op: 1,   k: 1,   br: 1,    s: 1 }
  ];

  // ③ 꺼질 때: 켜진 상태에서 깜빡이다가 꺼져요 (빛 세기 k 는 켜진 상태 기준 배율)
  var FLICKER_OFF = [
    { o: 0,   op: 1,   k: 1,   br: 1 },
    { o: .12, op: .15, k: .2,  br: 1 },
    { o: .26, op: 1,   k: 1.3, br: 1.2 },
    { o: .40, op: .1,  k: .15, br: 1 },
    { o: .54, op: .7,  k: .9,  br: 1.05 },
    { o: .68, op: .08, k: .1,  br: 1 },
    { o: .80, op: .35, k: .4,  br: 1 },
    { o: 1,   op: 0,   k: 0,   br: 1 }
  ];

  // ④ 시작을 눌렀을 때: 켜진 상태에서 꺼졌다 켜졌다 (끝은 다시 켜진 상태)
  var FLICKER_LAUNCH_A = [
    { o: 0,   op: 1,   k: 1,   br: 1 },
    { o: .14, op: .1,  k: .2,  br: 1 },
    { o: .30, op: 1,   k: 1.6, br: 1.3 },
    { o: .46, op: .15, k: .25, br: 1 },
    { o: .64, op: .95, k: 1.4, br: 1.2 },
    { o: .80, op: .5,  k: .8,  br: 1 },
    { o: 1,   op: 1,   k: 1,   br: 1 }
  ];
  var FLICKER_LAUNCH_B = [
    { o: 0,   op: 1,   k: 1,   br: 1 },
    { o: .20, op: .2,  k: .3,  br: 1 },
    { o: .34, op: 1,   k: 1.5, br: 1.25 },
    { o: .52, op: .08, k: .15, br: 1 },
    { o: .70, op: 1,   k: 1.3, br: 1.15 },
    { o: 1,   op: 1,   k: 1,   br: 1 }
  ];

  // kBase: 켜진 상태의 빛 세기 (조각이 켜져 있을 때 PIECE_GLOW)
  function flickerFrames(shape, kBase) {
    kBase = kBase == null ? 1 : kBase;
    return shape.map(function (f) {
      var fr = {
        offset: f.o,
        opacity: f.op,
        filter: glow(f.k * kBase, f.br)
      };
      if (f.s != null) fr.transform = 'scale(' + f.s + ')';
      return fr;
    });
  }

  /* ---------- 상태를 되돌리는 도우미들 ----------
     '꺼진 상태' = 인라인 스타일을 모두 지워서 intro.css 의 기본값(전부 opacity 0)으로 돌아간 상태 */
  var STYLED = [];
  function styled() {
    if (STYLED.length) return STYLED;
    STYLED = pieces.concat([full, introSlogan, hint, haze, logoBox, stage]).filter(Boolean);
    return STYLED;
  }

  var litK = PIECE_GLOW;     // 지금 켜진 글자 조각의 빛 세기 (숨 쉬던 중이면 그 순간의 세기에 맞춰요)

  function resetAll() {
    stopBreath();
    breathK = 1;
    cancelAnims();
    stopTrace();
    styled().forEach(function (el) {
      el.style.removeProperty('opacity');
      el.style.removeProperty('filter');
      el.style.removeProperty('transform');
    });
  }

  /* 지금 보이는 로고를 '글자 조각 9장이 모두 켜진 상태'로 고정해요 (꺼질 때 · 시작할 때 글자별로 움직이려면 조각이 필요해서요) */
  function freezeLit() {
    var hintNow = hint ? parseFloat(getComputedStyle(hint).opacity) : 0;
    stopBreath();
    litK = PIECE_GLOW * breathK;
    cancelAnims();
    haze.style.opacity = '1';
    introSlogan.style.opacity = '1';
    introSlogan.style.transform = 'none';
    if (hint) hint.style.opacity = isNaN(hintNow) ? '0' : String(hintNow);
    full.style.opacity = '0';
    full.style.removeProperty('filter');
    logoBox.style.removeProperty('filter');
    pieces.forEach(function (p) {
      p.style.opacity = '1';
      p.style.transform = 'none';
      p.style.filter = glow(litK, 1);
    });
  }

  /* ---------- ② 가장자리를 도는 빛 ----------
     로고 바깥 윤곽선(SVG 경로) 위에 '짧은 빛 줄기' 2개를 놓고, 경로 둘레의 딱 절반만큼 떨어뜨려 같은 속도로 돌려요
     → 한쪽이 왼쪽을 지날 때 다른 쪽은 오른쪽, 위를 지날 때 아래 …  (stroke-dasharray 가 '빛 한 줄기, 빈 구간' 패턴을 반복해서 줄기가 2개가 돼요)
     꼬리는 길이가 다른 얇은 선을 여러 겹 쌓아서 '머리는 밝고 꼬리는 서서히 사라지게' 만들었어요. */
  /* 로고 바깥 윤곽선 (가로 1600 × 세로 361 기준 좌표) — logo-full.png 에서 OpenCV findContours 로 따서 부드럽게 다듬은 값이에요.
     로고 그림을 바꾸면 이 값도 다시 만들어야 해요. (다른 파일을 따로 불러오지 않도록 이 파일 안에 넣었어요) */
  var LOGO_TRACE = { w: 1600, h: 361, d: "M2.5 349.5Q5 352 32.5 352Q60 352 63.5 351Q67 350 72 347Q77 344 78 346Q79 348 81.5 350Q84 352 109 352Q134 352 142 348Q150 344 153.5 348Q157 352 184.5 352Q212 352 216.5 350.5Q221 349 224 346.5Q227 344 229.5 344Q232 344 242.5 348.5Q253 353 263 355Q273 357 289.5 358.5Q306 360 321 360Q336 360 352.5 358.5Q369 357 379 355Q389 353 392.5 351.5Q396 350 399 350Q402 350 403.5 351Q405 352 435.5 352Q466 352 470.5 350Q475 348 477 346Q479 344 481 339.5Q483 335 483.5 331Q484 327 485.5 326Q487 325 489 328Q491 331 494 339.5Q497 348 499.5 350Q502 352 560 352Q618 352 623 350Q628 348 633 342.5Q638 337 640 330Q642 323 645 300Q648 277 650.5 274.5Q653 272 656.5 272Q660 272 662 273.5Q664 275 664 278.5Q664 282 659 312.5Q654 343 654.5 346Q655 349 657 350.5Q659 352 687 352Q715 352 720.5 349.5Q726 347 730 349.5Q734 352 762 352Q790 352 794 350.5Q798 349 803 344.5Q808 340 810.5 334Q813 328 814 319Q815 310 816.5 308Q818 306 820.5 308.5Q823 311 833.5 329.5Q844 348 846.5 350Q849 352 906.5 352Q964 352 968 350.5Q972 349 977 344.5Q982 340 984.5 333.5Q987 327 990.5 301.5Q994 276 996.5 274Q999 272 1002.5 272Q1006 272 1008 273.5Q1010 275 1005 308Q1000 341 1000 344Q1000 347 1002.5 349.5Q1005 352 1033 352Q1061 352 1065 350.5Q1069 349 1071.5 347Q1074 345 1076 345.5Q1078 346 1078 348Q1078 350 1079 351Q1080 352 1195.5 352Q1311 352 1315 350.5Q1319 349 1322 346Q1325 343 1328 336Q1331 329 1332.5 330Q1334 331 1340.5 341.5Q1347 352 1456 352Q1565 352 1568 351Q1571 350 1574.5 347Q1578 344 1580.5 338.5Q1583 333 1585 318Q1587 303 1587 298Q1587 293 1586 289.5Q1585 286 1588 279Q1591 272 1595 237Q1599 202 1596.5 195Q1594 188 1591 184.5Q1588 181 1583 178Q1578 175 1573.5 174Q1569 173 1500 173Q1431 173 1428.5 174Q1426 175 1424 177Q1422 179 1417.5 177Q1413 175 1406.5 174.5Q1400 174 1376.5 174Q1353 174 1352 172Q1351 170 1354.5 154Q1358 138 1358 132Q1358 126 1356.5 122.5Q1355 119 1352 116Q1349 113 1345.5 111.5Q1342 110 1312.5 110.5Q1283 111 1281.5 113Q1280 115 1276 143.5Q1272 172 1270.5 174.5Q1269 177 1262 175Q1255 173 1188.5 173Q1122 173 1115 175Q1108 177 1107.5 172Q1107 167 1109 156.5Q1111 146 1110.5 138Q1110 130 1108 126Q1106 122 1102.5 118.5Q1099 115 1093.5 112.5Q1088 110 1015 110Q942 110 940 111.5Q938 113 937.5 116Q937 119 935.5 121Q934 123 929 118.5Q924 114 919 112Q914 110 841 110Q768 110 766.5 111Q765 112 763 116Q761 120 760 120Q759 120 755.5 117Q752 114 747 112Q742 110 669 110Q596 110 593.5 112Q591 114 585.5 112Q580 110 554 110Q528 110 526 111.5Q524 113 520 119.5Q516 126 514 125.5Q512 125 509 120Q506 115 501 112.5Q496 110 467.5 110Q439 110 437.5 111Q436 112 434.5 115.5Q433 119 432.5 127Q432 135 430 144Q428 153 426.5 168Q425 183 416.5 239Q408 295 407 296.5Q406 298 403.5 298Q401 298 392.5 295Q384 292 369.5 290Q355 288 353.5 286.5Q352 285 354 266.5Q356 248 361 244.5Q366 241 369.5 235.5Q373 230 374.5 222Q376 214 379 212.5Q382 211 385.5 210.5Q389 210 396.5 205.5Q404 201 408.5 195.5Q413 190 416 184Q419 178 422 167.5Q425 157 424 148Q423 139 426.5 132Q430 125 430 119.5Q430 114 429 110Q428 106 431.5 99Q435 92 435 85Q435 78 434 74.5Q433 71 435 67Q437 63 437 57.5Q437 52 434.5 45.5Q432 39 428.5 33.5Q425 28 420.5 23Q416 18 410.5 14Q405 10 401 8Q397 6 388 3.5Q379 1 365.5 0.5Q352 0 340.5 3Q329 6 322 10Q315 14 309.5 19Q304 24 297.5 34Q291 44 291 53.5Q291 63 288.5 66Q286 69 284 74.5Q282 80 282 84.5Q282 89 283 92.5Q284 96 281.5 100Q279 104 278 107.5Q277 111 277.5 121Q278 131 276.5 132.5Q275 134 273 139.5Q271 145 270.5 156Q270 167 271.5 172.5Q273 178 276 183Q279 188 288 196.5Q297 205 296.5 216Q296 227 300 233Q304 239 304 243.5Q304 248 301.5 266Q299 284 297.5 285.5Q296 287 282 288.5Q268 290 255.5 293Q243 296 242 295Q241 294 252 220.5Q263 147 263 140Q263 133 262 130Q261 127 258 122.5Q255 118 252.5 116Q250 114 245 112Q240 110 138.5 110Q37 110 35.5 112Q34 114 17 230.5Q0 347 2.5 349.5Z" };

  function buildTrace() {
    var data = LOGO_TRACE;
    if (!data || !data.d) return null;

    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'intro-trace');
    svg.setAttribute('viewBox', '0 0 ' + data.w + ' ' + data.h);
    svg.setAttribute('aria-hidden', 'true');

    var probe = document.createElementNS(NS, 'path');
    probe.setAttribute('d', data.d);
    svg.appendChild(probe);
    logoBox.appendChild(svg);
    var P = probe.getTotalLength();
    svg.removeChild(probe);
    if (!P || !isFinite(P)) { logoBox.removeChild(svg); return null; }

    var half = P / 2;
    var lap = ms(T.lap);

    /* 빛은 '선'이 아니라 '번지는 빛'이어야 해서, 굵기 · 흐림이 다른 겹을 여러 개 포개요.
       가장 바깥 겹은 아주 넓고 많이 흐려서 로고 가장자리 '바깥으로' 부드럽게 번져 나가고,
       안쪽 겹일수록 좁고 밝아요. (stdDeviation = 흐림 정도, w = 굵기, op = 투명도) */
    var BLURS = [
      { id: 'introTraceB1', sd: 16 },    // 바깥으로 크게 번지는 빛
      { id: 'introTraceB2', sd: 7 },     // 가장자리 주변의 부드러운 빛
      { id: 'introTraceB3', sd: 3.2 },   // 꼬리
      { id: 'introTraceB4', sd: 1.8 }    // 중심 (살짝만 흐리게 → 선처럼 또렷하지 않게)
    ];
    var defs = document.createElementNS(NS, 'defs');
    defs.innerHTML = BLURS.map(function (b) {
      return '<filter id="' + b.id + '" filterUnits="userSpaceOnUse" x="-120" y="-120" width="' + (data.w + 240) + '" height="' + (data.h + 240) + '">' +
             '<feGaussianBlur stdDeviation="' + b.sd + '"/></filter>';
    }).join('');
    svg.appendChild(defs);
    var groups = BLURS.map(function (b) {
      var g = document.createElementNS(NS, 'g');
      g.setAttribute('filter', 'url(#' + b.id + ')');
      svg.appendChild(g);
      return g;
    });

    var layers = [];
    layers.push({ L: 520, w: 58, color: '255,140,185', op: .42, g: groups[0] });   // 바깥으로 번지는 큰 빛
    layers.push({ L: 360, w: 28, color: '255,170,205', op: .5,  g: groups[1] });   // 가장자리 주변 빛
    var N = 12;                                                                       // 꼬리: 길이가 다른 겹을 쌓아서 서서히 사라지게
    for (var i = 0; i < N; i++) {
      var t = (N - i) / N;
      layers.push({ L: 120 + 1500 * Math.pow(t, 1.6), w: 13, color: '255,190,214', op: .055, g: groups[2] });
    }
    layers.push({ L: 150, w: 8, color: '255,226,238', op: .55, g: groups[3] });    // 빛의 중심 (은은하게)

    var list = [];
    layers.forEach(function (ly) {
      var p = document.createElementNS(NS, 'path');
      p.setAttribute('d', data.d);
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', 'rgb(' + ly.color + ')');
      p.setAttribute('stroke-opacity', ly.op);
      p.setAttribute('stroke-width', ly.w);
      p.setAttribute('stroke-linecap', 'round');
      p.setAttribute('stroke-linejoin', 'round');
      p.setAttribute('stroke-dasharray', ly.L.toFixed(1) + ' ' + (half - ly.L).toFixed(1));
      p.setAttribute('stroke-dashoffset', ly.L);
      ly.g.appendChild(p);
      list.push({ p: p, L: ly.L });
    });

    svg.style.opacity = '0';
    // 로고가 밝아지는 순간(펄스)에 맞춰 '번지는 빛에서 떨어져 나오듯' 서서히 나타나요 (켜지기 모션과 함께 시작)
    var fade = svg.animate([
      { opacity: 0 },
      { opacity: 1, offset: .4 },
      { opacity: .9 }
    ], { duration: ms(T.traceFade), easing: 'ease-in-out', fill: 'forwards' });

    /* 매 프레임 stroke-dashoffset 을 직접 옮겨요 (브라우저 애니메이션 기능에 기대지 않아서 어떤 브라우저에서도 똑같이 돌아요).
       줄기의 '머리'가 항상 같은 자리에 오도록 offset = L − 이동거리. 둘레 절반만큼 가면 패턴이 똑같이 이어져서 끊김 없이 반복돼요. */
    var t0 = performance.now();
    var period = lap / 2;
    var tr = { svg: svg, fade: fade, raf: 0 };
    function tick(now) {
      var ph = ((now - t0) % period) / period;
      // 빛이 아주 살짝 일렁여요 (진짜 빛처럼 세기가 조금씩 달라져요)
      var sh = .93 + .07 * Math.sin((now - t0) / 700) * Math.sin((now - t0) / 1900 + 1);
      groups[0].setAttribute('opacity', (sh).toFixed(3));
      groups[1].setAttribute('opacity', (1.02 - (sh - .93) * 1.2).toFixed(3));
      for (var i = 0; i < list.length; i++) {
        list[i].p.setAttribute('stroke-dashoffset', (list[i].L - half * ph).toFixed(2));
      }
      tr.raf = requestAnimationFrame(tick);
    }
    tr.raf = requestAnimationFrame(tick);
    return tr;
  }

  function stopTrace() {
    if (!trace) return;
    cancelAnimationFrame(trace.raf);
    try { trace.fade.cancel(); } catch (err) { /* 무시 */ }
    if (trace.svg.parentNode) trace.svg.parentNode.removeChild(trace.svg);
    trace = null;
  }

  /* ---------- ① 켜지기 ---------- */
  function playBoot() {
    resetAll();
    state = 'boot';

    // 은은한 안개
    add(haze.animate([{ opacity: 0 }, { opacity: 1 }], {
      delay: ms(T.start), duration: ms(1300), easing: 'ease-out', fill: 'both'
    }));

    // 글자 조각이 정해진 순서대로 하나씩
    ORDER.forEach(function (pi, n) {
      var el = pieces[pi];
      if (!el) return;
      add(el.animate(flickerFrames(n % 2 ? FLICKER_B : FLICKER_A, 1), {
        delay: ms(T.start + n * T.step), duration: ms(T.flicker), fill: 'both', easing: 'linear'
      }));
      // 완성 로고가 위에 덮인 뒤에는 조각을 치워요(빛이 자연스럽게 사라지도록 짧게 페이드)
      add(el.animate([{ opacity: 1 }, { opacity: 0 }], {
        delay: ms(T.fullAt + T.fullDur), duration: ms(220), fill: 'forwards'
      }));
    });

    // 완성 로고가 겹쳐 나타나고, 살짝 '찰칵' 밝아졌다 가라앉아요
    add(full.animate([{ opacity: 0 }, { opacity: 1 }], {
      delay: ms(T.fullAt), duration: ms(T.fullDur), easing: 'ease-out', fill: 'both'
    }));
    add(logoBox.animate([
      { filter: 'brightness(1)' },
      { filter: 'brightness(1.22)', offset: .38 },
      { filter: 'brightness(1)' }
    ], { delay: ms(T.fullAt + 60), duration: ms(620), easing: 'ease-in-out' }));

    // 슬로건: 아주 살짝 떠오르며 나타나요 (로고보다 약한 빛)
    add(introSlogan.animate([
      { opacity: 0, transform: 'translateY(7px)' },
      { opacity: 1, transform: 'translateY(0)' }
    ], { delay: ms(T.sloganAt), duration: ms(T.sloganDur), easing: EASE, fill: 'both' }));

    // 로고가 한 번 밝아지는 순간에 맞춰 도는 빛이 번지듯 나타나요 (이후 머물기 단계가 이어받아요)
    later(function () {
      try { if (!trace) trace = buildTrace(); } catch (err) { trace = null; if (window.console) console.warn('[intro] 가장자리 빛을 만들지 못했어요', err); }
    }, ms(T.traceAt));

    later(enterIdle, ms(T.idleAt));
  }

  /* ---------- ② 머물기 : 로고 숨쉬기 ----------
     빛 번짐(glow) 세기를 BREATH_MIN ~ BREATH_MAX 배 사이에서 부드럽게 오가요 (한 번 숨 쉬는 데 BREATH_MS) */
  var BREATH_MIN = 1, BREATH_MAX = 1.9, BREATH_MS = 4200;
  var breathK = 1;
  var breathRaf = 0;
  function startBreath() {
    var t0 = performance.now();
    function tick(now) {
      var x = 0.5 - 0.5 * Math.cos(((now - t0) / BREATH_MS) * Math.PI * 2);   // 0 → 1 → 0
      breathK = BREATH_MIN + (BREATH_MAX - BREATH_MIN) * x;
      full.style.filter = glow(breathK, 1);
      breathRaf = requestAnimationFrame(tick);
    }
    breathRaf = requestAnimationFrame(tick);
  }
  function stopBreath() { cancelAnimationFrame(breathRaf); breathRaf = 0; }

  /* ---------- ② 머물기 ---------- */
  function enterIdle() {
    state = 'idle';

    // 가장자리를 도는 빛 (혹시 문제가 생겨도 나머지 모션은 계속돼요)
    try { if (!trace) trace = buildTrace(); } catch (err) { trace = null; if (window.console) console.warn('[intro] 가장자리 빛을 만들지 못했어요', err); }

    // 켜진 로고가 천천히 숨 쉬듯 (빛 번짐이 커졌다 작아졌다)
    startBreath();

    // '화면을 눌러 시작하기' 나타나기 → 은은하게 숨 쉬기
    if (hint) {
      add(hint.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }], {
        delay: ms(T.hintAt), duration: ms(T.hintDur), easing: EASE, fill: 'both'
      }));
      add(hint.animate([{ opacity: 1 }, { opacity: .5 }], {
        delay: ms(T.hintAt + T.hintDur), duration: 2600, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out'
      }));
    }

    // 아무도 안 누르면 → 꺼지기
    later(powerOff, idleMs);
  }

  /* ---------- ③ 꺼졌다 켜지기 ---------- */
  function powerOff() {
    if (state !== 'idle') return;
    state = 'off';
    freezeLit();

    // 글자 조각이 무작위 순서로 깜빡이며 꺼져요
    var order = shuffle(pieces.map(function (_, i) { return i; }));
    order.forEach(function (pi, n) {
      add(pieces[pi].animate(flickerFrames(FLICKER_OFF, litK), {
        delay: n * 85 + Math.random() * 60, duration: 720, fill: 'forwards', easing: 'linear'
      }));
    });

    // 슬로건 · 안내 문구 · 안개 · 도는 빛도 같이 사라져요
    add(introSlogan.animate([{ opacity: 1 }, { opacity: 0 }], { delay: 250, duration: 700, easing: 'ease-in', fill: 'forwards' }));
    if (hint) add(hint.animate([{ opacity: parseFloat(hint.style.opacity) || 0 }, { opacity: 0 }], { duration: 450, easing: 'ease-in', fill: 'forwards' }));
    add(haze.animate([{ opacity: 1 }, { opacity: 0 }], { delay: 300, duration: 1100, easing: 'ease-in', fill: 'forwards' }));
    if (trace) {
      var tr = trace;
      tr.svg.animate([{ opacity: .9 }, { opacity: 0 }], { duration: 500, easing: 'ease-in', fill: 'forwards' });
      try { tr.fade.cancel(); } catch (err) { /* 무시 */ }
    }

    var total = (order.length - 1) * 85 + 60 + 720 + 120;
    later(function () {
      resetAll();
      state = 'dark';
      later(playBoot, offMs);       // 3초 쉬고 처음부터 다시
    }, total);
  }

  /* ---------- ④ 시작: 몇 글자 깜빡 → 전체가 크게 한 번 밝아짐 → 줄어들며 음악 선택으로 ---------- */
  function launch() {
    var from = state;
    clearTimers();
    state = 'launch';
    launchAt = Date.now();

    var wait = 0;                                           // 켜져 있지 않던 중이면 잠깐 켜서 보여준 뒤 시작해요
    if (from === 'idle') {
      freezeLit();
      if (trace) {                                          // 도는 빛은 부드럽게 사라져요
        var tr = trace;
        tr.svg.animate([{ opacity: .9 }, { opacity: 0 }], { duration: 450, easing: 'ease-out', fill: 'forwards' });
        try { tr.fade.cancel(); } catch (err) { /* 무시 */ }
      }
    } else {
      resetAll();
      freezeLit();
      if (hint) hint.style.opacity = '0';
      add(stage.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' }));
      wait = 260;
    }
    if (hint) {
      var h0 = parseFloat(hint.style.opacity) || 0;
      add(hint.animate([{ opacity: h0 }, { opacity: 0 }], { duration: 320, easing: 'ease-out', fill: 'forwards' }));
    }

    // 몇 글자만(순서 없이) 꺼졌다 켜졌다
    var pick = shuffle(pieces.map(function (_, i) { return i; })).slice(0, Math.min(LAUNCH_FLICKER_COUNT, pieces.length));
    pick.forEach(function (pi, n) {
      add(pieces[pi].animate(flickerFrames(n % 2 ? FLICKER_LAUNCH_B : FLICKER_LAUNCH_A, litK), {
        delay: ms(wait + n * 62 + Math.random() * 30), duration: ms(420 + Math.random() * 110), easing: 'linear'
      }));
    });

    // 로고 전체가 크고 부드럽게 한 번 밝아졌다 가라앉기 (밝기 + 은은한 빛 번짐 + 뒤쪽 안개)
    var pulseStart = ms(wait + T.pulseAt);
    var pulseDur = ms(T.pulseDur);
    var off = 'brightness(1) drop-shadow(0 0 0px rgba(' + PINK + ',0))';
    add(logoBox.animate([
      { filter: off },
      { filter: 'brightness(1.5) drop-shadow(0 0 34px rgba(' + PINK + ',.6))', offset: .45 },
      { filter: off }
    ], { delay: pulseStart, duration: pulseDur, easing: 'ease-in-out' }));
    add(haze.animate([
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
      { transform: 'translate(-50%,-50%) scale(1.22)', opacity: 1, offset: .45 },
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }
    ], { delay: pulseStart, duration: pulseDur, easing: 'ease-in-out' }));

    // 가장 밝은 순간에 '글자 조각' → '완성 로고'로 바꿔 놓아요 (줄어들어 도착할 때는 완성 로고)
    later(swapToFull, pulseStart + pulseDur * .45);
    later(function () { startShrink(false); }, pulseStart + ms(T.shrinkAfterPulse));
  }

  function swapToFull() {
    full.style.opacity = '1';
    pieces.forEach(function (p) { p.style.opacity = '0'; });
  }

  /* ---------- 줄어들며 자리 잡기 + 음악 선택이 아래에서 떠오르기 (원래 모션 그대로) ----------
     줄어들기 시작하는 순간에 '도착할 자리'(#heroBrand 안의 로고 · 슬로건)의 위치를 재서,
     시작 화면의 로고 · 슬로건을 그 위치와 크기로 옮겨요(transform 만 써서 부드럽고 선명해요). */

  function center(r) { return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }

  function moveTo(el, to, widthRatio, duration, delay) {
    var from = el.getBoundingClientRect();
    var a = center(from), b = center(to);
    return el.animate([
      { transform: 'translate(0px,0px) scale(1)' },
      { transform: 'translate(' + (b.x - a.x) + 'px,' + (b.y - a.y) + 'px) scale(' + widthRatio + ')' }
    ], { delay: delay || 0, duration: duration, easing: 'cubic-bezier(.65,.05,.25,1)', fill: 'forwards' });
  }

  function startShrink(fast) {
    if (shrinking || finished) return;
    shrinking = true;
    clearTimers();
    swapToFull();

    var f = fast ? .5 : 1;
    var dur = ms(T.shrinkDur) * f;

    // 도착할 자리 재기: 로고는 '완성 로고' 이미지 기준
    var heroLogoRect = heroLogo.getBoundingClientRect();
    var introLogoRect = logoBox.getBoundingClientRect();
    var heroSloRect = heroSlogan.getBoundingClientRect();
    var introSloRect = introSlogan.getBoundingClientRect();

    // 앱 보이기 (가운데 로고만 아직 숨김: body.intro-running) — 아래에서 떠오르는 모션이 곧바로 시작돼요
    body.classList.remove('intro-pending');

    var logoMove = moveTo(logoBox, heroLogoRect, heroLogoRect.width / introLogoRect.width, dur);
    anims.push(logoMove);
    anims.push(moveTo(introSlogan, heroSloRect, heroSloRect.width / introSloRect.width, dur));
    anims.push(haze.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur, fill: 'forwards', easing: 'ease-in' }));

    // 음악 선택: 아래에서 위로 떠오르며 나타나기 (헤더 메뉴, 제목, 카드 순서로 살짝 시차)
    var risers = [
      ['#modeNav', 0],
      ['#setupScreen .setupIntro', 60],
      ['#setupScreen .idx-wrap', 130]
    ];
    risers.forEach(function (r) {
      var el = document.querySelector(r[0]);
      if (!el) return;
      anims.push(el.animate([
        { opacity: 0, transform: 'translateY(64px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ], {
        delay: (ms(T.riseDelay) + ms(r[1])) * f,
        duration: ms(T.riseDur) * f,
        easing: EASE,
        fill: 'backwards'
      }));
    });

    // 도착하면: 가운데 로고(진짜)가 위에 겹쳐 나타나고, 시작 화면의 로고는 치워요
    logoMove.onfinish = handoff;
    // 안전장치: onfinish 가 어떤 이유로 안 와도 끝내요
    setTimeout(handoff, dur + 400);
  }

  function handoff() {
    if (finished) return;
    finished = true;
    body.classList.remove('intro-running');
    // 진짜 가운데 로고가 먼저 밝아지고, 그 위에 겹쳐 있던 시작 화면 로고가 사라져요(겹치는 순간 빛이 꺼지지 않게)
    hero.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'ease-out' });
    setTimeout(function () {
      intro.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'ease-out', fill: 'forwards' });
    }, 120);
    setTimeout(cleanup, 300);
  }

  function cleanup() {
    window.removeEventListener('keydown', press, true);
    clearTimers();
    stopTrace();
    if (intro.parentNode) intro.parentNode.removeChild(intro);
    body.classList.remove('intro-pending', 'intro-running', 'intro-live');
    anims = [];
  }

  /* ---------- 누르기(터치) · 키 입력 ----------
     · 시작 전(이미지 준비 중)이면: 시작 화면을 바로 치우고 앱으로
     · 켜지기 · 머물기 · 꺼짐 어느 단계든: 시작 모션(④)으로 넘어가요
     · 시작 모션 중에 또 누르면: 잠깐(0.6초)은 무시하고, 그 뒤에는 빨리 감기 */
  function press(e) {
    if (finished) return;
    if (e && e.type === 'keydown') {
      // 새로고침(F5) · 개발자 도구(F12) · 단축키 · 보조키는 그대로 두어요
      if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key) || e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') return;
    }
    if (state === 'pre') { if (!started) { started = true; cleanup(); } return; }
    if (e && e.preventDefault && e.type === 'keydown') e.preventDefault();

    if (state !== 'launch') { launch(); return; }

    if (Date.now() - launchAt < 600) return;               // 연타로 모션이 뭉개지지 않게 잠깐 무시
    if (!shrinking) {
      clearTimers();
      anims.forEach(function (a) { try { a.finish(); } catch (err) { /* 무시 */ } });
      anims = [];
      startShrink(true);
    } else if (!sped) {
      sped = true;
      anims.forEach(function (a) { try { a.updatePlaybackRate(2.6); } catch (err) { /* 무시 */ } });
    }
  }

  intro.addEventListener('pointerdown', press);
  window.addEventListener('keydown', press, true);

  function finishInstant() {
    body.classList.remove('intro-pending', 'intro-running');
    if (intro && intro.parentNode) intro.parentNode.removeChild(intro);
  }

  /* ---------- 시작 ----------
     폰트(슬로건)와 이미지가 준비된 뒤 시작해서, 줄어들 때 위치를 정확히 재요. 1.2초가 지나도 안 오면 그냥 시작해요. */
  var started = false;
  function go() { if (started) return; started = true; body.classList.add('intro-live'); requestAnimationFrame(playBoot); }

  var imgs = Array.prototype.slice.call(document.querySelectorAll('#intro img, #heroBrand img'));
  var waits = imgs.map(function (im) {
    return im.decode ? im.decode().catch(function () { /* 이미지를 못 읽어도 진행 */ }) : Promise.resolve();
  });
  if (document.fonts && document.fonts.ready) waits.push(document.fonts.ready);
  Promise.all(waits).then(go, go);
  setTimeout(go, 1200);
})();
