/* =====================================================================
   MiKARAoke — intro.js  (시작 화면 · UX/UI 전용)

   무엇을 하나요?
     ① 네온 간판처럼 글자 조각(M · 마이크 · K · A · R · A · o · k · e)이 깜빡이며 하나씩 켜져요
     ② 조각이 거의 다 켜지면 완성된 로고로 자연스럽게 바뀌고, 슬로건이 은은하게 나타나요
     ③ 잠깐 머문 뒤, 로고 + 슬로건이 위쪽 가운데로 부드럽게 줄어들고
        그와 동시에 '음악 선택' 화면이 아래에서 위로 떠올라요
     ④ 아무 곳이나 클릭하거나 아무 키나 누르면 바로 건너뛰어요

   ※ 팀원 코드(sketch.js · studio.js · assets.js …)와 ui.js 는 읽지도, 건드리지도 않아요.
     index.html 에 있는 #intro(시작 화면)와 #heroBrand(가운데 로고)만 움직여요.

   ※ 개발할 때 쓰는 주소 옵션
       index.html?nointro        → 시작 화면 건너뛰고 바로 음악 선택
       index.html?introSpeed=0.3 → 느린 화면으로 보기 (1 = 보통, 0.3 = 3배 느리게)
   ===================================================================== */
(function () {
  'use strict';

  var body = document.body;
  var intro = document.getElementById('intro');
  var hero = document.getElementById('heroBrand');
  if (!intro) { body.classList.remove('intro-pending', 'intro-running'); return; }

  /* ---------- 타이밍 (ms) — 여기 숫자만 바꾸면 길이 · 속도가 바뀌어요 ---------- */
  var T = {
    start: 250,          // 첫 글자가 켜지기 전 잠깐의 어둠
    step: 115,           // 글자 조각이 하나씩 켜지는 간격
    flicker: 650,        // 한 조각이 깜빡이며 켜지는 시간
    fullAt: 1380,        // 완성 로고가 겹쳐 나타나기 시작
    fullDur: 380,
    sloganAt: 1520,      // 슬로건이 나타나기 시작
    sloganDur: 700,
    shrinkAt: 2650,      // 잠깐 머문 뒤 줄어들기 시작 (= 머무는 시간 포함)
    shrinkDur: 950,
    riseDelay: 140,      // 줄어들기 시작하고 나서 음악 선택이 떠오르기까지
    riseDur: 900
  };

  /* 켜지는 순서 (0 M · 1 마이크 · 2 K · 3 A · 4 R · 5 A · 6 o · 7 k · 8 e). 마이크를 맨 끝에 둬서 '완성' 느낌을 줘요 */
  var ORDER = [4, 0, 6, 2, 8, 3, 7, 5, 1];

  var EASE = 'cubic-bezier(.22,.61,.36,1)';
  var PINK = '237,150,180';

  /* ---------- 주소 옵션 · 접근성 ---------- */
  var params = new URLSearchParams(window.location.search);
  var speed = parseFloat(params.get('introSpeed')) || 1;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ms = function (v) { return v / speed; };

  if (params.has('nointro') || reduce || !intro.animate) { finishInstant(); return; }

  var pieces = Array.prototype.slice.call(intro.querySelectorAll('.intro-piece'));
  var full = intro.querySelector('.intro-full');
  var logoBox = intro.querySelector('.intro-logo');
  var introSlogan = intro.querySelector('.intro-slogan');
  var haze = intro.querySelector('.intro-haze');
  var heroLogo = hero && hero.querySelector('.hero-logo');
  var heroSlogan = hero && hero.querySelector('.hero-slogan');
  if (!pieces.length || !full || !logoBox || !introSlogan || !hero || !heroLogo || !heroSlogan) { finishInstant(); return; }

  var anims = [];          // 지금 돌고 있는 애니메이션들 (건너뛰기 때 한꺼번에 다뤄요)
  var shrinkTimer = 0;
  var shrinking = false;
  var skipped = false;
  var finished = false;

  function add(a) { anims.push(a); return a; }

  /* ---------- ① 네온처럼 깜빡이며 켜지기 ----------
     같은 filter 함수 목록(brightness + drop-shadow 2개)을 모든 프레임에 써야 값이 자연스럽게 이어져요 */
  function glow(k, bright) {
    var a = Math.min(1, .4 * k).toFixed(3);
    var b = Math.min(1, .15 * k).toFixed(3);
    return 'brightness(' + (bright || 1) + ') drop-shadow(0 0 ' + (16 * k).toFixed(1) + 'px rgba(' + PINK + ',' + a + ')) ' +
           'drop-shadow(0 0 ' + (40 * k).toFixed(1) + 'px rgba(' + PINK + ',' + b + '))';
  }

  // 두 가지 깜빡임 모양을 번갈아 써서 '전부 똑같이' 깜빡이는 느낌을 줄여요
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

  function flickerFrames(shape) {
    return shape.map(function (f) {
      return {
        offset: f.o,
        opacity: f.op,
        filter: glow(f.k, f.br),
        transform: 'scale(' + f.s + ')'
      };
    });
  }

  function playIntro() {
    // 은은한 안개
    add(haze.animate([{ opacity: 0 }, { opacity: 1 }], {
      delay: ms(T.start), duration: ms(1300), easing: 'ease-out', fill: 'both'
    }));

    // 글자 조각이 정해진 순서대로 하나씩
    ORDER.forEach(function (pi, n) {
      var el = pieces[pi];
      if (!el) return;
      add(el.animate(flickerFrames(n % 2 ? FLICKER_B : FLICKER_A), {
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

    shrinkTimer = setTimeout(function () { startShrink(false); }, ms(T.shrinkAt));
  }

  /* ---------- ③ 줄어들며 자리 잡기 + 음악 선택이 아래에서 떠오르기 ----------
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
    clearTimeout(shrinkTimer);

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
    window.removeEventListener('keydown', skip, true);
    if (intro.parentNode) intro.parentNode.removeChild(intro);
    body.classList.remove('intro-pending', 'intro-running');
    anims = [];
  }

  /* ---------- ④ 건너뛰기 ----------
     · 줄어들기 전이면: 지금까지의 모션을 바로 완성 상태로 만들고, 반 속도로 자리 잡기
     · 이미 줄어드는 중이면: 속도만 높여서 빨리 끝내요 */
  function skip(e) {
    if (skipped || finished) return;
    if (!started) { started = true; skipped = true; cleanup(); return; } // 아직 시작 전이면 바로 앱으로
    if (e && e.type === 'keydown' && (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta')) return;
    skipped = true;
    if (e && e.preventDefault) e.preventDefault();

    if (!shrinking) {
      clearTimeout(shrinkTimer);
      anims.forEach(function (a) { try { a.finish(); } catch (err) { /* 무시 */ } });
      anims = [];
      startShrink(true);
    } else {
      anims.forEach(function (a) { try { a.updatePlaybackRate(2.6); } catch (err) { /* 무시 */ } });
    }
  }

  intro.addEventListener('pointerdown', skip);
  window.addEventListener('keydown', skip, true);

  function finishInstant() {
    body.classList.remove('intro-pending', 'intro-running');
    if (intro && intro.parentNode) intro.parentNode.removeChild(intro);
  }

  /* ---------- 시작 ----------
     폰트(슬로건)와 이미지가 준비된 뒤 시작해서, 줄어들 때 위치를 정확히 재요. 1.2초가 지나도 안 오면 그냥 시작해요. */
  var started = false;
  function go() { if (started) return; started = true; requestAnimationFrame(playIntro); }

  var imgs = Array.prototype.slice.call(document.querySelectorAll('#intro img, #heroBrand img'));
  var waits = imgs.map(function (im) {
    return im.decode ? im.decode().catch(function () { /* 이미지를 못 읽어도 진행 */ }) : Promise.resolve();
  });
  if (document.fonts && document.fonts.ready) waits.push(document.fonts.ready);
  Promise.all(waits).then(go, go);
  setTimeout(go, 1200);
})();
