/* =====================================================================
   MiKARAoke — ui.js  (UX/UI 전용 · 기능 코드는 건드리지 않아요)

   하는 일
   1) 상단 모드(음악 선택 / 스튜디오 / 내보내기) 전환 + 왼쪽 인덱스 탭 전환
   2) 버튼 누를 때 물결(ripple) 위치 알려주기
   3) 재생 상태를 읽어서 버튼 아이콘 · 글로우 · 이퀄라이저에 알려주기
   4) 하단 '곡 정보' 카드 채우기

   sketch.js와의 관계: sketch.js를 수정하지 않고, 화면에 이미 나와 있는
   값(재생 버튼 글자, 파일 이름, 선택된 YouTube 결과)을 '읽기만' 해요.
   ===================================================================== */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  var body = document.body;
  var modeNav = $('modeNav');
  var panel = $('panel');
  var modeBtns = all('#modeNav .mode-btn');
  var tabs = all('#tabs .tab');
  var panes = all('#panel > section');

  // 처음 열 때 보이는 모드: 'music' | 'studio' | 'export'
  var START_MODE = 'studio';
  // 모드별로 마지막에 보던 탭을 기억해요
  var lastTab = { music: 'music', studio: 'design', export: 'save' };

  /* ---------- 1. 모드 · 탭 ---------- */

  function showTab(targetId) {
    var tab = tabs.filter(function (t) { return t.dataset.target === targetId; })[0];
    if (!tab) return;

    lastTab[tab.dataset.group] = targetId;

    tabs.forEach(function (t) {
      var on = t === tab;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    });

    panes.forEach(function (p) {
      p.classList.toggle('is-active', p.id === targetId);
    });

    if (panel) panel.scrollTop = 0;
  }

  function moveIndicator() {
    var on = modeBtns.filter(function (b) { return b.classList.contains('is-active'); })[0];
    if (!on || !modeNav) return;
    modeNav.style.setProperty('--ind-x', on.offsetLeft + 'px');
    modeNav.style.setProperty('--ind-w', on.offsetWidth + 'px');
  }

  function setMode(next) {
    body.dataset.mode = next;

    modeBtns.forEach(function (b) {
      var on = b.dataset.mode === next;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    showTab(lastTab[next]);
    moveIndicator();
  }

  modeBtns.forEach(function (b) {
    b.addEventListener('click', function () { setMode(b.dataset.mode); });
  });

  tabs.forEach(function (t) {
    t.setAttribute('role', 'tab');
    t.setAttribute('aria-controls', t.dataset.target);
    t.addEventListener('click', function () { showTab(t.dataset.target); });
  });

  panes.forEach(function (p) { p.setAttribute('role', 'tabpanel'); });

  // 키보드: ← → 로 같은 모드 안의 탭 이동
  var tabList = $('tabs');
  if (tabList) {
    tabList.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      var group = body.dataset.mode;
      var visible = tabs.filter(function (t) { return t.dataset.group === group; });
      var i = visible.indexOf(document.activeElement);
      if (i < 0) return;
      var n = visible[(i + (e.key === 'ArrowRight' ? 1 : visible.length - 1)) % visible.length];
      n.focus();
      showTab(n.dataset.target);
      e.preventDefault();
    });
  }

  /* ---------- 2. 버튼 물결 ---------- */

  document.addEventListener('pointerdown', function (e) {
    var b = e.target.closest ? e.target.closest('button') : null;
    if (!b) return;

    var r = b.getBoundingClientRect();
    b.style.setProperty('--rx', (e.clientX - r.left) + 'px');
    b.style.setProperty('--ry', (e.clientY - r.top) + 'px');

    b.classList.remove('rippling');
    void b.offsetWidth; // 애니메이션 다시 시작
    b.classList.add('rippling');
    setTimeout(function () { b.classList.remove('rippling'); }, 700);
  });

  /* ---------- 3. 재생 상태 읽기 ---------- */

  var playBtn = $('playBtn');

  function syncPlayState() {
    if (!playBtn) return;
    var playing = /일시정지/.test(playBtn.textContent);
    playBtn.dataset.state = playing ? 'playing' : 'paused';
    playBtn.setAttribute('aria-label', playing ? '일시정지' : '재생');
    body.dataset.playing = playing ? 'true' : 'false';
  }

  if (playBtn) {
    new MutationObserver(syncPlayState).observe(playBtn, {
      childList: true,
      characterData: true,
      subtree: true
    });
    syncPlayState();
  }

  /* ---------- 4. 곡 정보 카드 ---------- */

  var npTitle = $('npTitle');
  var npSub = $('npSub');

  function refreshNowPlaying() {
    if (!npTitle || !npSub) return;

    var title = '샘플 곡';
    var sub = 'MiKARAoke 데모';

    var ytOn = $('youtubeMode') && $('youtubeMode').classList.contains('active');
    var picked = document.querySelector('#ytResults button.selected');

    if (ytOn && picked) {
      var t = picked.querySelector('.video-title');
      var c = picked.querySelector('.video-channel');
      if (t && t.textContent) title = t.textContent;
      sub = c && c.textContent ? c.textContent : 'YouTube';
    } else if (!ytOn) {
      var a = $('audioName');
      var m = a && a.textContent.trim().match(/^(.*) · [\d.]+MB$/);
      if (m) {
        title = m[1].replace(/\.(mp3|wav)$/i, '');
        sub = '내 음원 파일';
      }
    }

    npTitle.textContent = title;
    npSub.textContent = sub;
  }

  var watch = new MutationObserver(refreshNowPlaying);
  [$('audioName'), $('ytResults'), $('youtubeMode'), $('fileMode')].forEach(function (el) {
    if (el) {
      watch.observe(el, {
        childList: true,
        characterData: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class']
      });
    }
  });
  refreshNowPlaying();

  /* ---------- 시작 ---------- */

  body.classList.add('ui-ready');
  setMode(START_MODE);

  // 첫 위치는 애니메이션 없이 잡고, 그다음부터 미끄러지게
  requestAnimationFrame(function () {
    if (modeNav) modeNav.classList.add('ready');
  });

  window.addEventListener('resize', moveIndicator);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveIndicator);
})();
