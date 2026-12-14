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
  11) 진행 바: 손잡이 드래그 + 구분선 누르기/끌기를 진행 바(#seek)가 직접 받기
  12) 배경 탭: 안에 보이는 항목이 없는 '세부 설정' 숨기기
  13) 테마 탭: '추천 테마' 목록(썸네일 + 이름) → 기존 컨트롤을 대신 누르고, 곡 전체에 적용
  14) 왼쪽 패널에서 옵션을 고른 뒤 스페이스바가 바로 재생되도록 포커스 풀어주기
  15) 하단 곡 제목이 길면 가로로 흐르게(처음에 잠깐 멈춤)
  16) 글씨체: 가사에 쓰이는 글자의 웹폰트 조각을 미리 받아서, 일부 글자만 기본 글씨로 보이는 문제 방지
  17) 테마를 곡 전체에 적용할 때, 사용자가 직접 편집한 문장은 그대로 두기
  18) 스튜디오 ↔ 음악 선택 왕복: 나갈 때 재생을 멈추고, 같은 곡으로 돌아오면 재생 위치를 되돌림
  19) 진행 바에서 끌어서 상자로 여러 구분선 선택(=편집 범위 '여러 문장'), Shift로 더하기/빼기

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
    syncMarquee();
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

  /* ---------- 1-b. 음악 선택에 다녀와도 편집 내용 · 위치 그대로 ----------
     스튜디오 → 음악 선택은 팀원의 '← 음악·가사 변경'(#backSetup)을 눌러서 가요(화면만 바꾸고 편집 내용은 건드리지 않아요).
     · 나갈 때: 재생 중이면 멈추고(음악 선택 화면에서 소리가 계속 나지 않게), 재생 위치와 '어떤 곡인지'를 적어 둬요.
     · 같은 곡으로 다시 '편집 화면으로'를 누르면: 편집 내용(문장별 스타일 · 편집 범위 · 열어 둔 탭)은 그대로이고,
       팀원 처리가 문장 시작으로 옮겨 놓은 재생 위치만 나갈 때 위치로 되돌려요.
     · 새 곡을 올리거나 고르면(곡이 달라지면) 되돌리지 않아요. */

  var resume = null;

  function songKey() {
    var an = $('audioName');
    var picked = document.querySelector('#ytResults button.selected');
    var dock = $('playerDock');
    return [
      an ? an.textContent.trim() : '',
      picked ? picked.textContent.trim() : '',
      dock && !dock.hidden ? 'yt' : ''
    ].join('|');
  }

  function readLyricsRef() {
    try { return (typeof lyrics !== 'undefined') ? lyrics : null; } catch (err) { return null; }
  }

  function rememberSpot() {
    var tNow = null;
    try { tNow = (typeof t !== 'undefined') ? t : null; } catch (err) { tNow = null; }
    if (playBtn && playBtn.dataset.state === 'playing') playBtn.click(); // 재생 중이면 멈춰요
    resume = { t: tNow, key: songKey(), lyr: readLyricsRef() };
  }

  if ($('backSetup')) $('backSetup').addEventListener('click', rememberSpot, true);

  if ($('enterEditor')) {
    $('enterEditor').addEventListener('click', function () {
      var r = resume;
      if (!r || r.t == null) return;
      setTimeout(function () {
        if (!resume || resume !== r) return;
        resume = null;
        if (r.key !== songKey() || r.lyr !== readLyricsRef()) return;      // 곡/가사가 바뀌었으면 그대로 시작
        var sk = $('seek');
        var D = 0;
        try { D = (typeof duration === 'function') ? duration() : 0; } catch (err) { D = 0; }
        if (!sk || !D) return;
        var v = Math.round(Math.max(0, Math.min(D, r.t)) / D * (+sk.max || 1000));
        if (Math.abs(v - (+sk.value)) < 1) return;
        sk.value = String(v);
        sk.dispatchEvent(new Event('input', { bubbles: true }));           // 팀원의 '탐색' 처리 그대로
      }, 0);
    });
  }

  modeBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      var mode = b.dataset.mode;

      if (mode === 'music') {
        if (currentView() === 'play') press('backStudio');   // 미리보기 화면이면 먼저 스튜디오로
        if (currentView() !== 'setup') press('backSetup');   // 숨겨 둔 '← 음악·가사 변경'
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
      b.classList.toggle('is-edited', !!customLines && customLines.has(s.i));
      var line = document.createElement('i');
      line.className = 'seg-line';
      var tip = document.createElement('span');
      tip.className = 'seg-tip';
      tip.textContent = fmtTime(s.time) + '  ' + (s.text || '(간주)');
      b.appendChild(line);
      b.appendChild(tip);
      segMarks.appendChild(b);
    });
        syncBand();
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
      b.classList.toggle('is-edited', !!customLines && customLines.has(+b.dataset.index));
    });
    syncBand();
    refreshSelText();
  }

  /* ---------- 4-b-2. 선택 구간 띠 ---------- */

  var segBand = null;

  function drawBand(lo, hi) {
    if (!seekWrap || !segMarks) return;
    if (!segBand) {
      segBand = document.createElement('div');
      segBand.id = 'segBand';
      segBand.setAttribute('aria-hidden', 'true');
      seekWrap.insertBefore(segBand, seekWrap.firstChild);
    }
    var marks = segMarks.children;
    if (lo == null || !marks[lo] || !marks[hi]) { segBand.hidden = true; return; }
    var x1 = parseFloat(marks[lo].style.getPropertyValue('--x')) || 0;
    var x2 = marks[hi + 1] ? parseFloat(marks[hi + 1].style.getPropertyValue('--x')) : 100;
    segBand.style.left = 'calc(8.5px + (100% - 17px) * ' + (x1 / 100) + ')';
    segBand.style.width = 'calc((100% - 17px) * ' + ((x2 - x1) / 100) + ')';
    segBand.hidden = false;
  }
  var segEdits = null;

  function drawEdits() {
    if (!seekWrap || !segMarks) return;
    if (!segEdits) {
      segEdits = document.createElement('div');
      segEdits.id = 'segEdits';
      segEdits.setAttribute('aria-hidden', 'true');
      seekWrap.insertBefore(segEdits, seekWrap.firstChild);
    }
    segEdits.textContent = '';
    var marks = segMarks.children;
    Array.prototype.forEach.call(marks, function (b, i) {
      if (!customLines || !customLines.has(+b.dataset.index)) return;
      var x1 = parseFloat(b.style.getPropertyValue('--x')) || 0;
      var x2 = marks[i + 1] ? parseFloat(marks[i + 1].style.getPropertyValue('--x')) : 100;
      var d = document.createElement('i');
      d.style.left = 'calc(8.5px + (100% - 17px) * ' + (x1 / 100) + ')';
      d.style.width = 'calc((100% - 17px) * ' + ((x2 - x1) / 100) + ')';
      segEdits.appendChild(d);
    });
  }
  function syncBand() {
    drawEdits();
    var sc = $('scope');
    if (!sc || !segMarks || sc.value === 'line') { drawBand(null); return; }
    if (sc.value === 'all') { drawBand(0, segMarks.children.length - 1); return; }
    var a = +$('rangeStart').value, b = +$('rangeEnd').value;
    drawBand(Math.min(a, b), Math.max(a, b));
  }

  if (segMarks && timelineBox) {
    segMarks.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.seg-mark') : null;
      if (!b) return;
      var src = timelineBox.children[+b.dataset.index];
      if (src) src.click(); // 예전 타임스탬프를 누른 것과 똑같이 동작
    });

    /* 진행 바 직접 조작
       구분선 버튼이 진행 바 '위'에 얹혀 있으면 손잡이가 구분선 근처에 있을 때 손잡이 대신 구분선이 눌려서 못 끌어요.
       그래서 구분선은 눈으로 보이기만 하고(pointer-events:none), 누르기/끌기는 전부 여기서 받아요.
       ┌ 손잡이를 누르고 끌기            → 원래 진행 바 동작(재생 위치 이동) 그대로
       ├ 빈 곳을 '눌렀다 떼기'            → 그 위치로 이동
       ├ 구분선 근처를 '눌렀다 떼기'      → 그 구간으로 이동 + 그 구간 편집 (예전 타임스탬프와 같은 동작)
       ├ Shift + 구분선 눌렀다 떼기       → 편집 범위에 더하기 / 빼기
       └ 빈 곳(구분선 포함)에서 누르고 끌기 → 상자를 그려서 상자 안 구분선을 '여러 문장' 편집 범위로 선택 (Shift+끌기 = 더하기) */

    var seekEl = $('seek');
    var timeCard = $('timeCard');
    var gesture = null;     // 지금 진행 중인 마우스 동작
    var boxEl = null;       // 선택 상자(눈에 보이는 사각형)

    var markAt = function (clientX) {
      var r = segMarks.getBoundingClientRect();
      var best = null, bd = 1e9;
      Array.prototype.forEach.call(segMarks.children, function (b) {
        var x = r.left + (parseFloat(b.style.getPropertyValue('--x')) / 100) * r.width;
        var w = parseFloat(b.style.getPropertyValue('--w')) || 12;
        var d = Math.abs(clientX - x);
        if (d <= w / 2 + 2 && d < bd) { bd = d; best = b; }
      });
      return best;
    };

    var markX = function (b) {
      var r = segMarks.getBoundingClientRect();
      return r.left + (parseFloat(b.style.getPropertyValue('--x')) / 100) * r.width;
    };

    var onThumb = function (clientX) {
      var r = seekEl.getBoundingClientRect();
      var max = +seekEl.max || 1000;
      var cx = r.left + 8.5 + (r.width - 17) * (+seekEl.value / max);
      return Math.abs(clientX - cx) <= 11; // 손잡이(17px) 조금 넉넉하게
    };

    var setHover = function (b) {
      Array.prototype.forEach.call(segMarks.querySelectorAll('.is-hover'), function (x) {
        if (x !== b) x.classList.remove('is-hover');
      });
      if (b) b.classList.add('is-hover');
    };

    // 눌렀다 떼기만 했을 때 그 자리로 이동 (원래는 브라우저가 해 주던 동작)
    var jumpTo = function (clientX) {
      var r = seekEl.getBoundingClientRect();
      var max = +seekEl.max || 1000;
      var f = Math.max(0, Math.min(1, (clientX - r.left - 8.5) / Math.max(1, r.width - 17)));
      seekEl.value = String(Math.round(f * max));
      seekEl.dispatchEvent(new Event('input', { bubbles: true })); // 팀원의 '탐색' 처리가 그대로 받아요
    };

    /* ---- 편집 범위(여러 문장) 다루기: 시작 · 끝 칸과 '편집 범위' 칸을 대신 바꿔요 ---- */
    var scopeEl = $('scope'), rangeS = $('rangeStart'), rangeE = $('rangeEnd'), segSel = $('segment');

    var currentRange = function () {
      var n = segSel ? segSel.options.length : 0;
      var sel = segSel ? (+segSel.value || 0) : 0;
      if (scopeEl && scopeEl.value === 'range') {
        var a = +rangeS.value, b = +rangeE.value;
        return { lo: Math.min(a, b), hi: Math.max(a, b), has: true };
      }
      if (scopeEl && scopeEl.value === 'all') return { lo: 0, hi: n - 1, has: true };
      return { lo: sel, hi: sel, has: false };
    };

    var say = function (lo, hi) {
      var st = $('scopeStatus');
      if (st) st.textContent = (lo + 1) + '–' + (hi + 1) + '번 문장(' + (hi - lo + 1) + '개)을 선택했어요. 이제 고치는 내용이 이 범위에 바로 적용돼요.';
    };

    var setRange = function (lo, hi) {
      if (!scopeEl || !rangeS || !rangeE) return;
      scopeEl.value = 'range';
      rangeS.value = String(lo);
      rangeE.value = String(hi);
      scopeEl.dispatchEvent(new Event('change'));             // 팀원의 화면 갱신(updateTimeline) 그대로 사용
            refreshSelText();
      var sel = segSel ? (+segSel.value || 0) : 0;
      if (sel < lo || sel > hi) {                             // 보고 있던 문장이 범위 밖이면 범위의 첫 문장으로
        var first = timelineBox.children[lo];
        if (first) first.click();
      }
      say(lo, hi);
    };

    var clearRange = function () {
      if (!scopeEl) return;
      scopeEl.value = 'line';
      scopeEl.dispatchEvent(new Event('change'));
    };

    // Shift + 구분선: 범위 밖이면 더하고(사이도 함께), 범위 안이면 빼요(끝이면 한 칸 줄이고, 가운데면 가까운 쪽 끝을 그 문장까지 줄여요)
    var shiftToggle = function (i) {
      var cur = currentRange();
      var lo = cur.lo, hi = cur.hi;
      if (i < lo || i > hi) {
        lo = Math.min(lo, i);
        hi = Math.max(hi, i);
      } else if (cur.has && lo !== hi) {
        if (i === lo) lo = lo + 1;
        else if (i === hi) hi = hi - 1;
        else if (i - lo <= hi - i) lo = i + 1;
        else hi = i - 1;
      } else {
        return; // 한 문장뿐이면 뺄 게 없어요
      }
      if (lo === hi && !cur.has) { clearRange(); return; }
      setRange(lo, hi);
    };

    /* ---- 선택 상자 ---- */
    var hitsInBox = function (x1, x2) {
      var lo = Math.min(x1, x2) - 2, hi = Math.max(x1, x2) + 2, out = [];
      Array.prototype.forEach.call(segMarks.children, function (b) {
        var x = markX(b);
        if (x >= lo && x <= hi) out.push(b);
      });
      return out;
    };

    var drawBox = function (g, e) {
      if (!boxEl) {
        boxEl = document.createElement('div');
        boxEl.className = 'seg-box';
        boxEl.setAttribute('aria-hidden', 'true');
        document.body.appendChild(boxEl);
        body.classList.add('is-boxing');
      }
      var l = Math.min(g.x, e.clientX), t = Math.min(g.y, e.clientY);
      var w = Math.abs(e.clientX - g.x), h = Math.abs(e.clientY - g.y);
      boxEl.style.left = l + 'px';
      boxEl.style.top = t + 'px';
      boxEl.style.width = w + 'px';
      boxEl.style.height = h + 'px';

      var hits = hitsInBox(g.x, e.clientX);
      var set = {};
      hits.forEach(function (b) { set[b.dataset.index] = 1; });
      Array.prototype.forEach.call(segMarks.children, function (b) {
        b.classList.toggle('in-box', !!set[b.dataset.index]);
      });
      boxEl.dataset.count = hits.length ? hits.length + '개' : '';
      g.hits = hits.map(function (b) { return +b.dataset.index; });
      if (hits.length) {
        var plo = Math.min.apply(null, g.hits), phi = Math.max.apply(null, g.hits);
        drawBand(plo, phi);
        previewSelText(plo, phi);
      } else {
        syncBand();
      }
    };
        var endBox = function () {
      if (boxEl && boxEl.parentNode) boxEl.parentNode.removeChild(boxEl);
      boxEl = null;
      body.classList.remove('is-boxing');
      Array.prototype.forEach.call(segMarks.children, function (b) { b.classList.remove('in-box'); });
      var rc = $('rangeControls');
      if (rc && scopeEl) rc.hidden = scopeEl.value !== 'range';
      syncBand();
      refreshSelText();
    };

    if (seekWrap && seekEl && timeCard) {
      seekWrap.addEventListener('pointermove', function (e) {
        if (gesture || e.buttons) return;
        setHover(markAt(e.clientX));
      });
      seekWrap.addEventListener('pointerleave', function () { if (!gesture) setHover(null); });

      timeCard.addEventListener('pointerdown', function (e) {
        if (e.button !== 0) return;
        var inWrap = seekWrap.contains(e.target);
        if (inWrap && onThumb(e.clientX)) { gesture = null; setHover(null); return; } // 손잡이를 잡으면 순수 드래그

        var b = inWrap ? markAt(e.clientX) : null;
        gesture = {
          x: e.clientX, y: e.clientY, shift: e.shiftKey, inWrap: inWrap,
          idx: b ? +b.dataset.index : -1, el: b, moved: false, hits: []
        };
        setHover(null);
        if (b) b.classList.add('is-press');

        if (inWrap) {
          e.preventDefault();                                   // 브라우저 기본 '끌어서 이동'을 끄고 직접 처리
          try { seekEl.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
          var ae = document.activeElement;                      // 다른 칸이 포커스를 들고 있으면 풀어 줘요(스페이스바 재생용)
          if (ae && ae !== document.body && ae.blur) ae.blur();
        }
      }, true);

      window.addEventListener('pointermove', function (e) {
        if (!gesture) return;
        if (!gesture.moved && Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y) > 5) {
          gesture.moved = true;
          if (gesture.el) gesture.el.classList.remove('is-press');
        }
        if (gesture.moved) drawBox(gesture, e);
      });

      var endGesture = function (e) {
        var g = gesture;
        if (!g) return;
        gesture = null;
        if (g.el) g.el.classList.remove('is-press');
        endBox();
        if (e.type !== 'pointerup') return;

        if (g.moved) {
          var hits = g.hits;
          if (!hits.length) return;
          var lo = Math.min.apply(null, hits), hi = Math.max.apply(null, hits);
          if (g.shift || e.shiftKey) {                          // Shift+끌기: 기존 범위에 더하기
            var cur = currentRange();
            if (cur.has) { lo = Math.min(lo, cur.lo); hi = Math.max(hi, cur.hi); }
          }
          if (lo === hi) {                                      // 구분선 하나만 걸렸으면 그냥 그 문장 선택
            var one = timelineBox.children[lo];
            if (one) one.click();
          } else {
            setRange(lo, hi);
          }
          return;
        }

        // 눌렀다 떼기만 한 경우
        if (g.inWrap && !(g.shift || e.shiftKey)) clearRangeSelection();
        if (g.idx >= 0) {
          if (g.shift || e.shiftKey) shiftToggle(g.idx);
          else {
            if (scopeEl && scopeEl.value === 'all') clearRange();
            var src = timelineBox.children[g.idx];
            if (src) src.click();                               // 팀원의 진행 바 pointerup 처리가 끝난 뒤(버블 단계)에 실행돼요
          }
        } else if (g.inWrap) {
          jumpTo(e.clientX);
        }
      };
      window.addEventListener('pointerup', endGesture);
      window.addEventListener('pointercancel', endGesture);
    }

    // 가사가 새로 만들어지면 다시 그리고, 선택/범위 표시가 바뀌면 색만 갱신
    new MutationObserver(function (records) {
      var rebuilt = records.some(function (r) { return r.type === 'childList'; });
      if (rebuilt) { scheduleMarks(); customLines.clear(); scheduleFontCheck(); } else syncMarkStates();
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

  /* ---------- 4-g. 바깥 클릭 · Esc = 여러 문장 선택 해제 ---------- */

      function clearRangeSelection() {
    var sc = $('scope');
    if (!sc || sc.value !== 'range') return;
    sc.value = 'line';
    sc.dispatchEvent(new Event('change'));
    var st = $('scopeStatus');
    if (st) st.textContent = '선택을 해제했어요. 지금은 현재 문장만 편집해요.';
  }
  document.addEventListener('pointerdown', function (e) {
    if (e.button !== 0 || currentView() !== 'editor' || !e.target.closest) return;
    if (e.target.closest('#sidebar, #tour, #seekWrap, #scope, #rangeControls, #applyAll, #reset, .sectioncard label.inline, #playBtn, #stopBtn')) return;
    clearRangeSelection();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || currentView() !== 'editor' || body.classList.contains('tour-on')) return;
    clearRangeSelection();
  });
  /* ---------- 4-c. 편집 범위 '시작' · '끝': 짧은 글자 ----------
     펼친 목록은 원래대로 '00:04 · 가사 전체'. 닫혀 있을 때만 '00:04 익숙한 반주가'(시간 + 첫 두 단어) */

  function shortLabel(optText) {
    var i = optText.indexOf(' · ');
    var time = i >= 0 ? optText.slice(0, i) : '';
    var rest = i >= 0 ? optText.slice(i + 3) : optText;
    var words = rest.trim().split(/\s+/).slice(0, 2).join(' ');
    return (time + ' ' + words).trim();
  }

    var selSyncs = [];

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
    selSyncs.push(sync);
    sync();
  });

  function refreshSelText() {
    (selSyncs || []).forEach(function (f) { f(); });
  }

  function previewSelText(lo, hi) {
    var rc = $('rangeControls');
    if (rc) rc.hidden = false;
    [['rangeStart', lo], ['rangeEnd', hi]].forEach(function (p) {
      var sel = $(p[0]);
      var out = sel && sel.parentElement && sel.parentElement.querySelector('.sel-text');
      var o = sel && sel.options[p[1]];
      if (out && o) out.textContent = shortLabel(o.text);
    });
  }

  /* ---------- 4-d. 배경 '세부 설정': 안에 보이는 항목이 하나도 없으면 접는 칸 자체를 숨겨요 ----------
     studio.js가 배경 종류에 따라 항목마다 hidden 을 켜고 꺼요. 그 값을 '읽기만' 해서
     세부 설정 안이 전부 숨겨져 있으면 <details> 전체에 .is-empty 클래스를 붙여요(CSS가 숨김). 항목이 하나라도 있으면 그대로 보여요. */

  var bgBox = $('bgControls');
  if (bgBox) {
    var syncAdvanced = function () {
      all('#bgControls details').forEach(function (d) {
        var any = Array.prototype.some.call(d.querySelectorAll('label'), function (l) { return !l.hidden; });
        d.classList.toggle('is-empty', !any);
      });
    };
    new MutationObserver(syncAdvanced).observe(bgBox, { attributes: true, attributeFilter: ['hidden'], subtree: true, childList: true });
    syncAdvanced();
  }

  /* ---------- 4-f. 현재 캔버스 글꼴의 가사 글리프를 비동기로 준비 ---------- */
  var fontTimer = 0;

  function ensureLyricFont() {
    if (typeof Studio !== 'undefined' && Studio.loadFontFaces) Studio.loadFontFaces(S.font, S.weight);
  }

  function scheduleFontCheck() {
    clearTimeout(fontTimer);
    fontTimer = setTimeout(ensureLyricFont, 0);   // 팀원 코드가 설정 값(S)을 먼저 갱신한 다음에 읽어요
  }

  /* ---------- 4-e. 추천 테마 (빠른 스타일 + 기존 추천 테마 통합) ----------
     목록 항목 = 썸네일(디자인용 그림, 곡과 상관없는 고정 글귀) + 이름.
     항목을 누르면 숨겨 둔 원래 컨트롤을 대신 눌러요
       · 빠른 스타일 → #preset 값을 바꾸고 change 이벤트
       · 추천 테마   → #themes 안의 같은 번째 버튼 .click()
     그다음 '편집 범위'가 '여러 문장'이 아니면 기존 '선택 범위에 적용'(#applyAll)을 '전체 문장'으로 대신 눌러서 곡 전체에 적용해요. */

  var themeList = $('themeList');
  var PRESET_PREVIEWS = {
    punchline: 'punchline.png',
    techno: 'techno.png',
    lofi: 'lofi.png',
    singalong: 'singalong.png',
    karaoke: 'karaoke.png',
    red_christmas: 'red_christmas.png',
    breakup_ballad: 'breakup_ballad.png',
    summer_pool: 'summer_pool.png',
    concert_led: 'concert_led.png'
  };
  var THUMB_WORDS = {
    clean: '조용한 밤', type: '달려가', dream: '꿈속을 걸어', print: '다시 한 번',
    hangang: '한강 위로', disco: '밤새 춤춰', tv: '함께 불러요', punk: '소리쳐', dawn: '새벽 세 시'
  };

  function themeEntries() {
    var list = [];
    try {
      if (typeof Studio !== 'undefined' && Studio.listPresets) {
        Studio.listPresets().forEach(function (p) {
          list.push({ kind: 'asset-preset', key: p.key, name: p.name });
        });
      }
    } catch (err) { /* preset registry unavailable: retain existing entries */ }
    return list;
  }

  function buildThemeList() {
    if (!themeList) return;
    themeList.textContent = '';
    themeEntries().forEach(function (en) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'theme-item';
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', 'false');
      btn.dataset.kind = en.kind;
      btn.dataset.key = en.key;
      if (en.index != null) btn.dataset.index = en.index;

      var th = document.createElement('span');
      th.className = 'th th-' + (THUMB_WORDS[en.key] ? en.key : 'generic');
      th.setAttribute('aria-hidden', 'true');
      var previewFile = en.kind === 'asset-preset' && PRESET_PREVIEWS[en.key];
      if (previewFile) {
        var img = document.createElement('img');
        img.src = 'assets/theme-previews/' + previewFile;
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.setAttribute('aria-hidden', 'true');
        img.onerror = function () {
          img.remove();
          var fallback = document.createElement('b');
          fallback.textContent = 'Aa 가나다';
          fallback.setAttribute('data-t', fallback.textContent);
          th.appendChild(fallback);
        };
        th.appendChild(img);
      } else {
        var word = THUMB_WORDS[en.key] || 'Aa 가나다';
        var b = document.createElement('b');
        b.textContent = word;
        b.setAttribute('data-t', word);
        th.appendChild(b);
      }

      var nm = document.createElement('span');
      nm.className = 'theme-name';
      nm.textContent = en.name;

      btn.appendChild(th);
      btn.appendChild(nm);
      themeList.appendChild(btn);
    });
  }

  /* ---- 직접 편집한 문장 기억하기 (읽기 전용 감시) ----
     테마를 곡 전체에 적용할 때, 사용자가 직접 손댄 문장은 건드리지 않으려고 '어느 문장을 직접 편집했는지'만 따로 적어 둬요.
     · 사용자가 직접 한 조작만 세요(event.isTrusted) → 이 파일이 대신 누르는 클릭·이벤트는 세지 않아요.
     · 스타일 칸(id가 S의 키와 같은 입력)을 바꾸면 그때 선택된 문장, '선택 범위에 적용'을 누르면 그 범위의 문장
     · '현재 문장 초기화'를 누르면 그 문장은 다시 '편집 안 한 문장', '전체 문장'에 적용하면 모두 '편집 안 한 문장'
     · 새 가사/곡으로 바뀌면 전부 비워요 */

  var customLines = new Set();
  var selIndex = function () { var sg = $('segment'); return sg ? (+sg.value || 0) : 0; };

  function isStyleControl(el) {
    if (!el || !el.id || !el.closest || !el.closest('#panel')) return false;
    if (el.id === 'upload') return true; // 이미지 업로드도 그 문장의 편집
    try { return (el.id in S) && el.id !== 'lyricOffset' && el.id !== 'palette'; } catch (err) { return false; }
  }

  function markEdited() {
    var sc = $('scope') ? $('scope').value : 'line';
    if (sc === 'all') return;
    var lo = selIndex(), hi = selIndex();
    if (sc === 'range') {
      lo = Math.min(+$('rangeStart').value, +$('rangeEnd').value);
      hi = Math.max(+$('rangeStart').value, +$('rangeEnd').value);
    }
    for (var i = lo; i <= hi; i++) customLines.add(i);
    syncMarkStates();
  }

  if (typeof Studio !== 'undefined' && Studio.setLockCheck) {
    Studio.setLockCheck(function (i) { return customLines.has(i); });
  }                                 

  ['input', 'change'].forEach(function (type) {
    document.addEventListener(type, function (e) {
      if (e.isTrusted && isStyleControl(e.target)) markEdited();
    }, true);
  });

   document.addEventListener('click', function (e) {
    if (!e.isTrusted || !e.target.closest) return;
    var btn = e.target.closest('button');
    if (!btn) return;
    if (btn.id === 'reset') { customLines.delete(selIndex()); syncMarkStates(); return; }
    if (btn.id === 'applyPalette' || btn.closest('#swatches')) { markEdited(); return; }
    if (btn.id === 'applyAll') {
      var sc = $('scope') ? $('scope').value : 'line';
      if (sc === 'all') customLines.clear();
      else if (sc === 'range') {
        var lo = Math.min(+$('rangeStart').value, +$('rangeEnd').value);
        var hi = Math.max(+$('rangeStart').value, +$('rangeEnd').value);
        for (var i = lo; i <= hi; i++) customLines.delete(i);
      }
      syncMarkStates();
    }
  }, true);

  /* ---- 테마를 곡 전체에 ----
     '편집 안 한 문장'에만 테마를 퍼뜨려요. 기존 '선택 범위에 적용'(#applyAll)을 '여러 문장' 범위로 바꿔서 대신 눌러요.
     (직접 편집한 문장이 하나도 없으면 예전처럼 '전체 문장'으로 한 번에 적용) */

  function applyThemeKeepingEdits(sel, saved) {
    var scope = $('scope'), apply = $('applyAll'), rs = $('rangeStart'), re = $('rangeEnd'), seg = $('segment');
    if (!scope || !apply || !rs || !re || !seg) return null;

    var n = seg.options.length;
    var prevScope = scope.value, prevStart = rs.value, prevEnd = re.value;
    var kept = 0, themed = 0;

    // 직접 편집한 문장이 없으면: 전체 문장 한 번에
    var anyKept = false;
    for (var k = 0; k < n; k++) if (customLines.has(k)) { anyKept = true; break; }

    if (!anyKept) {
      scope.value = 'all';
      apply.click();
      themed = n;
    } else {
      // 편집 안 한 문장들을 연속 구간으로 묶어서 구간마다 적용
      var runs = [], start = -1;
      for (var i = 0; i <= n; i++) {
        var free = i < n && !customLines.has(i);
        if (free && start < 0) start = i;
        if (!free && start >= 0) { runs.push([start, i - 1]); start = -1; }
      }
      scope.value = 'range';
      runs.forEach(function (r) {
        rs.value = String(r[0]);
        re.value = String(r[1]);
        apply.click();
        themed += r[1] - r[0] + 1;
      });
      kept = n - themed;
    }

    // 편집 범위 UI를 원래대로
    scope.value = prevScope;
    rs.value = prevStart;
    re.value = prevEnd;
    scope.dispatchEvent(new Event('change'));

    // 지금 보고 있는 문장이 '직접 편집한 문장'이면 팀원 처리가 테마로 덮어썼을 수 있어서, 눌렀을 때의 스타일로 되돌려요
    if (saved) {
      try {
        Object.assign(S, saved);
        if (typeof syncUI === 'function') syncUI();
      } catch (err) { /* 되돌리지 못해도 다른 문장 적용은 그대로예요 */ }
    }

    return { themed: themed, kept: kept };
  }

  if (themeList) {
    buildThemeList();

        themeList.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.theme-item') : null;
      if (!btn) return;

      var scopeEl = $('scope');
      var scope = scopeEl ? scopeEl.value : 'line';
      var kind = btn.dataset.kind;

      if (kind === 'preset') {
        var p = $('preset');
        if (!p) return;
        p.value = btn.dataset.key;
        p.dispatchEvent(new Event('change', { bubbles: true }));
      } else if (kind === 'asset-preset') {
        if (typeof Studio === 'undefined' || !Studio.applyPreset) return;
        Studio.applyPreset(btn.dataset.key);
      } else {
        var holder = $('themes');
        var src = holder && holder.children[+btn.dataset.index];
        if (!src) return;
        src.click();
      }

      // 예전 방식 테마는 현재 문장에만 들어가요 → 여러 문장·전체 문장이면 '선택 범위에 적용'을 대신 눌러요
      if (kind !== 'asset-preset' && scope !== 'line') {
        var apply = $('applyAll');
        if (apply) apply.click();
      }
      markEdited();
      var st = $('scopeStatus');
      if (st) {
                st.textContent = scope === 'all' ? (customLines.size ? '곡 전체에 테마를 적용했어요. 하늘색 문장 ' + customLines.size + '개는 그대로 뒀어요.' : '곡 전체에 테마를 적용했어요.')
          : scope === 'range' ? '선택한 범위에 테마를 적용했어요.'
          : '현재 문장에만 테마를 적용했어요.';
      }
      ensureLyricFont();

      all('#themeList .theme-item').forEach(function (x) {
        var on = x === btn;
        x.classList.toggle('is-selected', on);
        x.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    });

    var scopeSel = $('scope');
    var scopeHint = $('themeScopeHint');
    if (scopeSel && scopeHint) {
      var syncThemeHint = function () {
        scopeHint.textContent = scopeSel.value === 'all' ? '선택한 테마가 곡 전체에 적용돼요.'
          : scopeSel.value === 'range' ? '선택한 테마가 고른 범위에만 적용돼요.'
          : '선택한 테마가 현재 문장에만 적용돼요. 여러 문장에 쓰려면 편집 범위를 먼저 바꿔 주세요.';
      };
      scopeSel.addEventListener('change', syncThemeHint);
      syncThemeHint();
    }
  }

  /* ---------- 5-a. 옵션을 고른 뒤에도 스페이스바로 바로 재생 ----------
     드롭다운 · 체크박스 · 색상 · 파일 칸에서 값을 '마우스로' 고르고 나면 그 칸이 포커스를 계속 들고 있어서,
     스페이스바가 목록 열기 / 체크 토글로 쓰였어요. 값이 바뀌면 포커스만 풀어서 스페이스가 재생으로 가게 해요.
     키보드로 값을 바꾸는 중(방향키 등)이면 포커스를 그대로 둬요. */

  var lastPointerAt = 0;
  var lastKeyAt = 0;
  document.addEventListener('pointerdown', function () { lastPointerAt = Date.now(); }, true);
  document.addEventListener('keydown', function () { lastKeyAt = Date.now(); }, true);

  document.addEventListener('change', function (e) {
    var el = e.target;
    if (!el || !el.closest || !el.closest('#editorScreen')) return;
    var isSelect = el.tagName === 'SELECT';
    var isInput = el.tagName === 'INPUT' && (el.type === 'checkbox' || el.type === 'color' || el.type === 'file');
    if (!isSelect && !isInput) return;
    if (lastKeyAt > lastPointerAt) return; // 키보드 조작 중
    setTimeout(function () { if (document.activeElement === el) el.blur(); }, 0);
  }, true);

  /* ---------- 5-b. 스페이스바 = 재생 / 일시정지 (스튜디오 화면) ----------
     기존 ▶ 버튼(#playBtn)을 대신 눌러 줘요. 글자를 입력하는 칸 · 드롭다운 · 색/체크/파일 입력에서는
     원래 동작(공백 입력, 목록 열기 등)이 우선이에요. */

  var spaceHandled = false;

  document.addEventListener('keydown', function (e) {
    if (e.code !== 'Space' && e.key !== ' ') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (currentView() !== 'editor' && currentView() !== 'play') return;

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
      var vd = null;
      try { vd = (typeof ytPlayer !== 'undefined' && ytPlayer && ytPlayer.getVideoData) ? ytPlayer.getVideoData() : null; } catch (err) { vd = null; }
      title = (vd && vd.title) || (t && t.textContent) || 'YouTube 영상';
      sub = (vd && vd.author) || (c && c.textContent) || 'YouTube';
    } else {
      var a = $('audioName');
      var m = a && a.textContent.trim().match(/^(.*) · [\d.]+MB$/);
      if (m) {
        title = m[1].replace(/\.(mp3|wav)$/i, '');
        sub = '내 음원 파일';
      }
    }

    setNpTitle(title);
    if (npSub.textContent !== sub) npSub.textContent = sub;
  }

  /* ---------- 5-c. 곡 제목 흐르기 ----------
     제목이 칸보다 길 때만, 처음 위치에서 잠깐 멈췄다가 천천히 왼쪽으로 흘러가고, 처음으로 돌아오면 다시 멈춰요.
     스튜디오 화면에 있는 동안만 움직이고, 음악 선택 · 내보내기로 가면 멈춰요(다시 스튜디오로 오면 처음부터). */

  var npTitleText = '';
  var npAnim = null;
  var npMarqOn = false;
  var NP_PAUSE_MS = 1800;   // 처음 위치에서 멈추는 시간
  var NP_SPEED = 38;        // 흐르는 속도(px/초)

  function marqueeAllowed() {
    if (body.dataset.mode !== 'studio') return false;
    return !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function stopMarquee() {
    if (npAnim) { npAnim.cancel(); npAnim = null; }
  }

  function buildMarquee() {
    if (!npTitle) return;
    stopMarquee();
    npTitle.classList.remove('is-scrolling');
    npTitle.textContent = npTitleText;                 // 먼저 평범한 글자로 두고 길이를 재요
    npTitle.title = npTitleText;                       // 멈춰 있을 때는 마우스를 올리면 전체 제목이 보여요
    if (!marqueeAllowed() || !npTitle.animate) return;

    var avail = npTitle.clientWidth;
    if (!avail || npTitle.scrollWidth <= avail + 1) return; // 칸에 다 들어가면 그대로

    var a = document.createElement('span');
    a.className = 'np-marq-item';
    a.textContent = npTitleText;
    var b = a.cloneNode(true);
    b.setAttribute('aria-hidden', 'true');
    var wrap = document.createElement('span');
    wrap.className = 'np-marq';
    wrap.appendChild(a);
    wrap.appendChild(b);
    npTitle.textContent = '';
    npTitle.appendChild(wrap);
    npTitle.classList.add('is-scrolling');

    var dist = a.getBoundingClientRect().width;        // 글자 + 뒤 여백 = 한 바퀴 거리
    var run = dist / NP_SPEED * 1000;
    npAnim = wrap.animate([
      { transform: 'translateX(0)' },
      { transform: 'translateX(0)', offset: NP_PAUSE_MS / (NP_PAUSE_MS + run) },
      { transform: 'translateX(' + (-dist) + 'px)' }
    ], { duration: NP_PAUSE_MS + run, iterations: Infinity, easing: 'linear' });
  }

  function setNpTitle(title) {
    if (title === npTitleText && npTitle.firstChild) return;
    npTitleText = title;
    buildMarquee();
  }

  // 화면(스튜디오 ↔ 다른 화면)이 바뀌면 시작/정지, 칸 너비가 바뀌면 다시 계산
  function syncMarquee() {
    var on = marqueeAllowed();
    if (on !== npMarqOn) { npMarqOn = on; buildMarquee(); }
  }

  var npResizeRaf = 0;
  if (npTitle && window.ResizeObserver) {
    new ResizeObserver(function () {
      if (npResizeRaf) return;
      npResizeRaf = requestAnimationFrame(function () { npResizeRaf = 0; buildMarquee(); });
    }).observe(npTitle);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { buildMarquee(); });

  var npWatch = new MutationObserver(refreshNowPlaying);
    [$('audioName'), $('ytResults'), $('youtubeStatus')].forEach(function (el) {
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