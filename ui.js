/* =====================================================================
   MiKARAoke — ui.js  (UX/UI 전용 · 팀원의 기능 코드는 건드리지 않아요)

   하는 일
   1) 상단 메뉴(음악 선택 / 스튜디오 / 내보내기)
        → 이미 있는 버튼(음악·가사 변경 / 편집 화면으로 / 스튜디오로, 내보내기 탭)을
          '대신 눌러 주는' 리모컨. 실제 화면 전환은 팀원 코드(studio.js · sketch.js)가 해요.
        → 반대로 지금 어느 화면인지는 각 화면의 hidden 속성을 '읽기만' 해서 메뉴에 표시해요.
   2) 설정 화면의 인덱스 탭(음악 / 가사) 전환 (CSS 클래스만 바꿔요)
   3) 버튼 누를 때 물결(ripple) 위치 알려주기
   4) 재생 버튼 글자('재생' / '일시정지')를 읽어서 아이콘 · 글로우 · 이퀄라이저 상태로 알려주기
   5) 하단 '지금 재생' 카드(곡 이름 · 가수) 채우기
   6) YouTube 플레이어가 보일 때 레이아웃 자리 비켜주기 (body.has-dock)
   7) 곡을 고르면(파일 업로드 · YouTube) 설정 화면이 '음악' → '가사' 탭으로 자동 이동
   8) 스튜디오에서 스페이스바 = 재생 / 일시정지 (기존 재생 버튼을 대신 눌러줘요)
   9) 진행 바 위 '가사 구간 구분선': 예전 가사 타임라인 버튼(#timeline)을 읽어서 그리고,
      구분선을 누르면 해당 타임라인 버튼을 대신 눌러줘요 → 그 구간으로 이동 + 그 구간만 편집
  10) 편집 범위의 '시작' · '끝' 칸에 '시간 + 첫 두 단어' 짧은 글자 보여주기

   ※ 이 파일은 sketch.js · studio.js · assets.js · flow.js 를 수정하지 않고,
     화면에 이미 나와 있는 값을 읽거나 기존 버튼을 .click() 하는 것만 해요.
   ===================================================================== */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  var body = document.body;
  var modeNav = $('modeNav');
  var modeBtns = all('#modeNav .mode-btn');
  var sideTabs = all('#sidebar .tabs button');
  var setupTabs = all('#setupTabs .tab');
  var setupPanes = ['music', 'lyrics'].map($).filter(Boolean);

  var lastStudioTab = 'type'; // 내보내기가 아닌 마지막 탭을 기억해요
  var lastDockShown = false;
  var advanceTimer = null;

  /* ---------- 지금 어느 화면인지 (읽기 전용) ---------- */

  function currentView() {
    if ($('playScreen') && !$('playScreen').hidden) return 'play';
    if ($('editorScreen') && !$('editorScreen').hidden) return 'editor';
    return 'setup';
  }

  function activeSideTab() {
    var on = sideTabs.filter(function (b) { return b.classList.contains('active'); })[0];
    return on ? on.dataset.tab : 'type';
  }

  function currentMode() {
    var v = currentView();
    if (v === 'setup') return 'music';
    if (v === 'editor' && activeSideTab() === 'export') return 'export';
    return 'studio';
  }

  function syncView() {
    var v = currentView();
    body.dataset.view = v;

    var tab = activeSideTab();
    if (tab !== 'export') lastStudioTab = tab;

    var mode = currentMode();
    body.dataset.mode = mode;

    modeBtns.forEach(function (b) {
      var on = b.dataset.mode === mode;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    sideTabs.forEach(function (b) {
      var on = b.classList.contains('active');
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });

    var dock = $('playerDock');
    var dockShown = !!dock && !dock.hidden;
    body.classList.toggle('has-dock', dockShown);

    // 설정 화면에서 YouTube 영상이 새로 선택되면(플레이어가 나타남) 가사 탭으로
    if (dockShown && !lastDockShown && v === 'setup') goLyricsSoon();
    lastDockShown = dockShown;

    moveIndicator();
    refreshNowPlaying();
  }

  function moveIndicator() {
    var on = modeBtns.filter(function (b) { return b.classList.contains('is-active'); })[0];
    if (!on || !modeNav) return;
    modeNav.style.setProperty('--ind-x', on.offsetLeft + 'px');
    modeNav.style.setProperty('--ind-w', on.offsetWidth + 'px');
  }

  /* ---------- 1. 상단 메뉴 = 기존 버튼 리모컨 ---------- */

  function press(id) {
    var el = $(id);
    if (el) el.click();
  }

  function openStudio() {
    var v = currentView();
    if (v === 'setup') press('enterEditor');   // '편집 화면으로 →'
    else if (v === 'play') press('backStudio'); // '← 스튜디오로'
  }

  function pickSideTab(name) {
    var b = sideTabs.filter(function (x) { return x.dataset.tab === name; })[0];
    if (b) b.click();                           // studio.js가 연결해 둔 탭 전환 그대로 사용
  }

  modeBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      var mode = b.dataset.mode;

      if (mode === 'music') {
        if (currentView() !== 'setup') press('backSetup'); // 숨겨 둔 '← 음악·가사 변경'
      } else if (mode === 'studio') {
        openStudio();
        if (activeSideTab() === 'export') pickSideTab(lastStudioTab);
      } else if (mode === 'export') {
        openStudio();
        pickSideTab('export');
      }

      syncView();
    });
  });

  // 화면이 바뀌거나 탭이 바뀌면(팀원 코드가 바꿔도) 메뉴 표시를 따라가요
  var viewWatch = new MutationObserver(syncView);
  ['setupScreen', 'editorScreen', 'playScreen', 'playerDock'].forEach(function (id) {
    var el = $(id);
    if (el) viewWatch.observe(el, { attributes: true, attributeFilter: ['hidden'] });
  });
  sideTabs.forEach(function (b) {
    viewWatch.observe(b, { attributes: true, attributeFilter: ['class'] });
  });

  /* ---------- 2. 설정 화면 인덱스 탭 (음악 / 가사) ---------- */

  function showSetupPane(name) {
    setupPanes.forEach(function (p) { p.classList.remove('leaving'); });
    setupTabs.forEach(function (t) {
      var on = t.dataset.setup === name;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    setupPanes.forEach(function (p) {
      p.classList.toggle('is-active', p.id === name);
    });
    var f = document.querySelector('#setupFrame .frame-body');
    if (f) f.scrollTop = 0;
  }

  setupTabs.forEach(function (t) {
    t.setAttribute('role', 'tab');
    t.addEventListener('click', function () { showSetupPane(t.dataset.setup); });
  });

  /* ---------- 2-b. 곡을 고르면 '가사' 탭으로 자동 이동 ----------
     · 파일 업로드: sketch.js가 #audioName 에 '파일이름 · 3.2MB' 를 써 넣으면 신호로 읽어요
     · YouTube    : 검색 결과가 선택되거나(.selected), 플레이어가 나타나면 (링크 직접 입력 포함)
     선택됐다는 걸 눈으로 확인할 수 있게 0.7초 뒤에 부드럽게 넘어가요. */

  function goLyricsSoon() {
    if (currentView() !== 'setup') return;
    var music = $('music');
    if (!music || !music.classList.contains('is-active')) return; // 이미 '가사' 탭이면 그대로
    clearTimeout(advanceTimer);
    advanceTimer = setTimeout(function () {
      if (currentView() !== 'setup' || !music.classList.contains('is-active')) return;
      // 1) '음악' 섹션이 살짝 아래로 내려앉으며 사라지고 (CSS .leaving, 0.32초)
      music.classList.add('leaving');
      // 2) 끝나면 '가사' 섹션이 아래에서 부드럽게 떠올라요 (탭 전환과 같은 paneIn 모션)
      advanceTimer = setTimeout(function () {
        music.classList.remove('leaving');
        if (currentView() === 'setup') showSetupPane('lyrics');
      }, 320);
    }, 700);
  }

  if ($('audioName')) {
    new MutationObserver(function () {
      if (/ · [\d.]+MB$/.test($('audioName').textContent.trim())) goLyricsSoon();
    }).observe($('audioName'), { childList: true, characterData: true, subtree: true });
  }

  if ($('ytResults')) {
    new MutationObserver(function (records) {
      records.forEach(function (r) {
        var t = r.target;
        var was = (r.oldValue || '').split(' ').indexOf('selected') >= 0;
        if (t.tagName === 'BUTTON' && t.classList.contains('selected') && !was) goLyricsSoon();
      });
    }).observe($('ytResults'), {
      attributes: true,
      attributeFilter: ['class'],
      attributeOldValue: true,
      subtree: true
    });
  }

  /* ---------- 3. 버튼 물결 ---------- */

  document.addEventListener('pointerdown', function (e) {
    var b = e.target.closest ? e.target.closest('button') : null;
    if (!b || b.classList.contains('seg-mark')) return; // 구분선은 물결 대신 자체 효과(호버/눌림)를 써요

    var r = b.getBoundingClientRect();
    b.style.setProperty('--rx', (e.clientX - r.left) + 'px');
    b.style.setProperty('--ry', (e.clientY - r.top) + 'px');

    b.classList.remove('rippling');
    void b.offsetWidth; // 애니메이션 다시 시작
    b.classList.add('rippling');
    setTimeout(function () { b.classList.remove('rippling'); }, 700);
  });

  /* ---------- 4. 재생 상태 읽기 ---------- */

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
  if ($('stopBtn')) $('stopBtn').setAttribute('aria-label', '정지');

  /* ---------- 4-b. 진행 바 위 가사 구간 구분선 ----------
     읽기만 하는 값: studio.js가 만든 #timeline 버튼들(몇 번째 구간인지) + 가사 시작 시간(lyrics) + 곡 길이(duration())
     누르면:        #timeline 의 같은 번째 버튼을 .click() → 팀원 코드(select)가 그 구간으로 이동하고 일시정지해요 */

  var segMarks = $('segMarks');
  var seekWrap = $('seekWrap');
  var timelineBox = $('timeline');
  var lastDur = -1;
  var markRaf = 0;

  function fmtTime(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    var m = Math.floor(sec / 60), r = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }

  // 전역 값은 '읽기만' 해요. 못 읽는 상황이면 타임라인 버튼 글자('00:04 가사')에서 시간만 읽어서 대신해요.
  function readSegments() {
    var btns = timelineBox ? Array.prototype.slice.call(timelineBox.children) : [];
    var out = [];
    var g = null, dur = 0, offset = 0;
    try {
      g = (typeof lyrics !== 'undefined') ? lyrics : null;
      dur = (typeof duration === 'function') ? duration() : 0;
      offset = (typeof S !== 'undefined' && S.lyricOffset) ? S.lyricOffset : 0;
    } catch (err) { g = null; }

    btns.forEach(function (b, i) {
      var label = b.title || b.textContent || '';
      var m = label.match(/^(\d+):(\d+)\s*(.*)$/);
      var at = (g && g[i]) ? g[i].at : (m ? (+m[1]) * 60 + (+m[2]) : 0);
      var text = (g && g[i]) ? (g[i].text || '').trim() : (m ? m[3] : '');
      out.push({ i: i, btn: b, time: at - offset, text: text });
    });

    if (!dur || !isFinite(dur)) {
      var tm = ($('timeLabel') ? $('timeLabel').textContent : '').match(/\/\s*(\d+):(\d+)/);
      dur = tm ? (+tm[1]) * 60 + (+tm[2]) : 0;
    }
    return { segs: out, dur: dur };
  }

  function renderMarks() {
    markRaf = 0;
    if (!segMarks || !seekWrap) return;
    var data = readSegments();
    var W = segMarks.clientWidth;
    lastDur = data.dur;

    segMarks.textContent = '';
    if (!data.segs.length || !data.dur || !W) return;

    var xs = data.segs.map(function (s) {
      return Math.max(0, Math.min(1, s.time / data.dur));
    });

    data.segs.forEach(function (s, k) {
      var pct = xs[k] * 100;
      var gapL = k > 0 ? (xs[k] - xs[k - 1]) * W : 99;
      var gapR = k < xs.length - 1 ? (xs[k + 1] - xs[k]) * W : 99;
      var hit = Math.max(3, Math.min(12, Math.min(gapL, gapR) - 1)); // 가까운 구분선끼리는 클릭 폭을 좁혀요

      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'seg-mark';
      b.dataset.index = s.i;
      if (pct < 12) b.dataset.edge = 'l';
      else if (pct > 88) b.dataset.edge = 'r';
      b.style.setProperty('--x', pct + '%');
      b.style.setProperty('--w', hit + 'px');
      b.setAttribute('aria-label', (s.i + 1) + '번 구간 ' + fmtTime(s.time) + ' ' + (s.text || '간주'));
      b.classList.toggle('is-active', s.btn.classList.contains('active'));
      b.classList.toggle('in-range', s.btn.classList.contains('inrange'));

      var line = document.createElement('i');
      line.className = 'seg-line';
      var tip = document.createElement('span');
      tip.className = 'seg-tip';
      tip.textContent = fmtTime(s.time) + '  ' + (s.text || '(간주)');
      b.appendChild(line);
      b.appendChild(tip);
      segMarks.appendChild(b);
    });
  }

  function scheduleMarks() {
    if (!markRaf) markRaf = requestAnimationFrame(renderMarks);
  }

  // 현재 편집 중인 구간 · 편집 범위 표시만 따로 갱신 (다시 그리지 않아요)
  function syncMarkStates() {
    if (!segMarks || !timelineBox) return;
    Array.prototype.forEach.call(segMarks.children, function (b) {
      var src = timelineBox.children[+b.dataset.index];
      if (!src) return;
      b.classList.toggle('is-active', src.classList.contains('active'));
      b.classList.toggle('in-range', src.classList.contains('inrange'));
    });
  }

  if (segMarks && timelineBox) {
    segMarks.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.seg-mark') : null;
      if (!b) return;
      var src = timelineBox.children[+b.dataset.index];
      if (src) src.click(); // 예전 타임스탬프를 누른 것과 똑같이 동작
    });

    // 가사가 새로 만들어지면 다시 그리고, 선택/범위 표시가 바뀌면 색만 갱신
    new MutationObserver(function (records) {
      var rebuilt = records.some(function (r) { return r.type === 'childList'; });
      if (rebuilt) scheduleMarks(); else syncMarkStates();
    }).observe(timelineBox, { childList: true, attributes: true, attributeFilter: ['class'], subtree: true });

    // 곡 길이가 바뀌면(YouTube/오디오 길이가 뒤늦게 확정) 위치 다시 계산
    if ($('timeLabel')) {
      new MutationObserver(function () {
        var d = readSegments().dur;
        if (d !== lastDur) scheduleMarks();
      }).observe($('timeLabel'), { childList: true, characterData: true, subtree: true });
    }

    if ($('lyricOffset')) $('lyricOffset').addEventListener('input', scheduleMarks);
    if (window.ResizeObserver) new ResizeObserver(scheduleMarks).observe(segMarks);
    window.addEventListener('resize', scheduleMarks);
    scheduleMarks();
  }

  /* ---------- 4-c. 편집 범위 '시작' · '끝': 짧은 글자 ----------
     펼친 목록은 원래대로 '00:04 · 가사 전체'. 닫혀 있을 때만 '00:04 익숙한 반주가'(시간 + 첫 두 단어) */

  function shortLabel(optText) {
    var i = optText.indexOf(' · ');
    var time = i >= 0 ? optText.slice(0, i) : '';
    var rest = i >= 0 ? optText.slice(i + 3) : optText;
    var words = rest.trim().split(/\s+/).slice(0, 2).join(' ');
    return (time + ' ' + words).trim();
  }

  ['rangeStart', 'rangeEnd'].forEach(function (id) {
    var sel = $(id);
    var out = sel && sel.parentElement && sel.parentElement.querySelector('.sel-text');
    if (!sel || !out) return;

    function sync() {
      var o = sel.options[sel.selectedIndex];
      out.textContent = o ? shortLabel(o.text) : '';
    }

    sel.addEventListener('change', sync);
    new MutationObserver(sync).observe(sel, { childList: true, subtree: true, characterData: true });
    sync();
  });

  /* ---------- 5-b. 스페이스바 = 재생 / 일시정지 (스튜디오 화면) ----------
     기존 ▶ 버튼(#playBtn)을 대신 눌러 줘요. 글자를 입력하는 칸 · 드롭다운 · 색/체크/파일 입력에서는
     원래 동작(공백 입력, 목록 열기 등)이 우선이에요. */

  var spaceHandled = false;

  document.addEventListener('keydown', function (e) {
    if (e.code !== 'Space' && e.key !== ' ') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (currentView() !== 'editor') return;

    var t = e.target;
    var tag = t && t.tagName;
    if (tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (tag === 'INPUT' && t.type !== 'range') return;

    e.preventDefault();            // 페이지 스크롤 · 포커스된 버튼 재클릭 방지
    if (e.repeat || !playBtn) return;
    spaceHandled = true;

    var r = playBtn.getBoundingClientRect();
    playBtn.style.setProperty('--rx', (r.width / 2) + 'px');
    playBtn.style.setProperty('--ry', (r.height / 2) + 'px');
    playBtn.classList.remove('rippling');
    void playBtn.offsetWidth;
    playBtn.classList.add('rippling');
    setTimeout(function () { playBtn.classList.remove('rippling'); }, 700);

    playBtn.click();
  });

  // 스페이스를 뗄 때 포커스된 버튼이 한 번 더 눌리지 않게 막아요
  document.addEventListener('keyup', function (e) {
    if ((e.code === 'Space' || e.key === ' ') && spaceHandled) {
      e.preventDefault();
      spaceHandled = false;
    }
  });

  /* ---------- 5. '지금 재생' 카드 ---------- */

  var npTitle = $('npTitle');
  var npSub = $('npSub');

  function refreshNowPlaying() {
    if (!npTitle || !npSub) return;

    var title = '샘플 곡';
    var sub = 'MiKARAoke 데모';

    var dock = $('playerDock');
    var ytShown = !!dock && !dock.hidden;
    var picked = document.querySelector('#ytResults button.selected');

    if (ytShown) {
      var t = picked && picked.querySelector('.video-title');
      var c = picked && picked.querySelector('.video-channel');
      title = t && t.textContent ? t.textContent : 'YouTube 영상';
      sub = c && c.textContent ? c.textContent : 'YouTube';
    } else {
      var a = $('audioName');
      var m = a && a.textContent.trim().match(/^(.*) · [\d.]+MB$/);
      if (m) {
        title = m[1].replace(/\.(mp3|wav)$/i, '');
        sub = '내 음원 파일';
      }
    }

    if (npTitle.textContent !== title) npTitle.textContent = title;
    if (npSub.textContent !== sub) npSub.textContent = sub;
  }

  var npWatch = new MutationObserver(refreshNowPlaying);
  [$('audioName'), $('ytResults')].forEach(function (el) {
    if (el) {
      npWatch.observe(el, {
        childList: true,
        characterData: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class']
      });
    }
  });

  /* ---------- 시작 ---------- */

  showSetupPane('music');
  body.classList.add('ui-ready');
  syncView();

  // 첫 위치는 애니메이션 없이 잡고, 그다음부터 미끄러지게
  requestAnimationFrame(function () {
    if (modeNav) modeNav.classList.add('ready');
  });

  window.addEventListener('resize', moveIndicator);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveIndicator);
})();
