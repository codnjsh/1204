/* =====================================================================
   MiKARAoke — extras.js  (조작 편의 기능 · 회의 결정 사항)

   1) 리셋(처음으로) : 모든 작업을 지우고 인트로부터 다시 시작 (인트로 다시 보기 + 리셋을 한 번에)
        · 버튼 : 음악 선택 · 스튜디오(위쪽 메뉴) · 미리보기(위쪽 버튼 줄) 어느 화면에서든 보여요
        · 자동 : 아무 조작이 IDLE_SECONDS 동안 없으면 경고(WARN_SECONDS 카운트다운) 후 저절로 리셋
                 (재생 중 · 영상 저장 중 · 인트로 화면에서는 시간을 재지 않아요)
        · 정리 : 페이지를 새로 열어서 모든 전역 변수(곡 · 가사 · 편집 · 실행 취소 기록 · 튜토리얼 본 기록)를
                 처음 상태로 되돌리고, 관람객이 남긴 브라우저 저장값(YouTube 가사 싱크 보정)도 지워요.
                 YouTube API 키 사용량 기록(ytDeadKeys)은 관람객 데이터가 아니라서 남겨요.
        · 시험용 주소 옵션 : index.html?idle=20 → 20초 뒤 경고 (기본 180초)
   2) Ctrl+Z / Ctrl+Shift+Z(또는 Ctrl+Y) : 스튜디오 편집 실행 취소 / 다시 실행 (최대 50단계)
   3) ← / → 방향키 : 스튜디오 = 이전 / 다음 문장, 미리보기 = 이전 / 다음 문장으로 이동
   4) 가사를 적용하면 확실하게 보이도록 : 완료 카드 + 알림 + 탭 체크 표시 + '편집 화면으로' 버튼 강조

   ※ 팀원 코드는 수정하지 않고, 기존 버튼을 대신 누르거나 Studio.exportState / importState(실행 취소용)만 써요.
   ※ index.html 맨 아래 tour.js 다음에 불러와요.
   ===================================================================== */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var body = document.body;

  function view() {
    if ($('playScreen') && !$('playScreen').hidden) return 'play';
    if ($('editorScreen') && !$('editorScreen').hidden) return 'editor';
    return 'setup';
  }
  function introOn() {
    return body.classList.contains('intro-pending') || body.classList.contains('intro-running') || !!$('intro');
  }
  function tourOn() { return body.classList.contains('tour-on'); }
  function dialogOn() { return !!document.querySelector('.ex-dialog'); }
  // 글자를 입력하거나 방향키를 직접 쓰는 칸(슬라이더 · 드롭다운)에서는 원래 동작을 그대로 둬요
  function ownsKeys(el) {
    if (!el || !el.tagName) return false;
    var tag = el.tagName;
    return tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'INPUT' || el.isContentEditable;
  }
  function typesText(el) {
    if (!el || !el.tagName) return false;
    if (el.tagName === 'TEXTAREA' || el.isContentEditable) return true;
    return el.tagName === 'INPUT' && /^(text|search|password|email|url|number)$/.test(el.type || 'text');
  }

  /* ---------- 알림(토스트) ---------- */
  var toastBox = null, toastTimer = 0;
  function toast(msg, kind) {
    if (!toastBox) {
      toastBox = document.createElement('div');
      toastBox.className = 'ex-toast';
      toastBox.setAttribute('role', 'status');
      toastBox.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastBox);
    }
    toastBox.textContent = msg;
    toastBox.dataset.kind = kind || '';
    toastBox.classList.remove('is-on');
    void toastBox.offsetWidth;
    toastBox.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastBox.classList.remove('is-on'); }, kind === 'success' ? 3200 : 1800);
  }

  /* =====================================================================
     1) 리셋 (처음으로)
     ===================================================================== */
  var params = new URLSearchParams(window.location.search);
  var IDLE_SECONDS = parseFloat(params.get('idle')) || 180;   // 아무 조작이 없으면 경고를 띄우기까지 (3분)
  var WARN_SECONDS = 20;                                       // 경고 후 실제로 리셋되기까지
  var USER_STORAGE_KEYS = ['mikaraoke.youtubeLyricSync.v1'];   // 관람객이 남기는 브라우저 저장값

  function hasWork() {
    try {
      if (typeof customLyrics !== 'undefined' && customLyrics) return true;
      if (typeof audioSource !== 'undefined' && audioSource !== 'sample') return true;
    } catch (err) { /* 무시 */ }
    return undo.length > 0;
  }

  var resetting = false;
  function goHome() {
    if (resetting) return;
    resetting = true;
    try { if (typeof rec !== 'undefined' && rec && typeof stopExport === 'function') stopExport(); } catch (err) { /* 무시 */ }
    try { if (typeof Studio !== 'undefined' && Studio.pause) Studio.pause(); } catch (err) { /* 무시 */ }
    try { USER_STORAGE_KEYS.forEach(function (k) { localStorage.removeItem(k); }); } catch (err) { /* 무시 */ }
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch (err) { /* 무시 */ }
    // 주소 뒤의 #화면 · ?옵션을 지우고 새로 열어요 → 모든 전역 변수가 처음 값으로, 인트로부터 다시 시작
    var keep = params.has('idle') ? '?idle=' + encodeURIComponent(params.get('idle')) : '';
    window.location.replace(window.location.pathname + keep);
  }

  function makeDialog(html) {
    var wrap = document.createElement('div');
    wrap.className = 'ex-dialog';
    wrap.innerHTML = html;
    document.body.appendChild(wrap);
    return wrap;
  }

  function confirmHome() {
    if (!hasWork()) { goHome(); return; }
    var wrap = makeDialog(
      '<div class="ex-dialog-card" role="alertdialog" aria-modal="true" aria-labelledby="exHomeTitle">' +
        '<h3 id="exHomeTitle">처음 화면으로 돌아갈까요?</h3>' +
        '<p>지금 불러온 곡 · 가사 · 편집 내용이 모두 지워지고, 인트로부터 다시 시작해요.</p>' +
        '<div class="ex-dialog-foot">' +
          '<button type="button" class="ex-cancel">계속 편집하기</button>' +
          '<button type="button" class="primary ex-ok">처음으로</button>' +
        '</div>' +
      '</div>');
    var close = function () { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); document.removeEventListener('keydown', onKey, true); };
    var onKey = function (e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    };
    wrap.querySelector('.ex-cancel').onclick = close;
    wrap.querySelector('.ex-ok').onclick = function () { close(); goHome(); };
    wrap.addEventListener('pointerdown', function (e) { if (e.target === wrap) close(); });
    document.addEventListener('keydown', onKey, true);
    wrap.querySelector('.ex-cancel').focus();
  }

  function makeHomeButton(id) {
    var b = document.createElement('button');
    b.type = 'button';
    b.id = id;
    b.className = 'ex-home';
    b.innerHTML = '<span class="ex-home-icon" aria-hidden="true">⌂</span>처음으로';
    b.title = '인트로부터 다시 시작 (지금 작업은 지워져요)';
    b.addEventListener('click', confirmHome);
    return b;
  }
  // 음악 선택 · 스튜디오 : 위쪽 메뉴 맨 끝
  if ($('modeNav')) $('modeNav').appendChild(makeHomeButton('homeBtn'));
  // 미리보기 : 위쪽 메뉴가 숨겨지므로 미리보기 버튼 줄에 따로
  var playGrp = document.querySelector('#playScreen .playtop .grp');
  if (playGrp) playGrp.appendChild(makeHomeButton('homeBtnPlay'));

  // 로고를 눌러도 처음으로 (위쪽 작은 로고 · 음악 선택 화면 가운데 로고)
  ['.brand-logo', '#heroBrand .hero-logo'].forEach(function (sel) {
    var img = document.querySelector(sel);
    if (!img) return;
    img.classList.add('ex-logo-home');
    img.title = '처음으로';
    img.addEventListener('click', confirmHome);
  });

  // 새로 연 페이지에서 브라우저가 지난 입력값(검색어 · 가사 등)을 되살려 놓는 경우를 막아요
  ['ytQuery', 'ytUrl', 'q', 'lrcText', 'fileName', 'audioFile', 'coverFile', 'upload'].forEach(function (id) {
    var el = $(id);
    if (el && el.value) el.value = '';
  });
  window.addEventListener('pageshow', function (e) { if (e.persisted) window.location.reload(); });

  /* ---- 자동 리셋 ---- */
  var lastActive = Date.now(), warnBox = null, warnTimer = 0;

  function busy() {
    try {
      if (typeof playing !== 'undefined' && playing) return true;
      if (typeof rec !== 'undefined' && rec) return true;
      if (typeof recStarting !== 'undefined' && recStarting) return true;
      if (window.MikaraokeShare && window.MikaraokeShare.busy) return true;   // QR 업로드 중
    } catch (err) { /* 무시 */ }
    return false;
  }

  function hideWarn() {
    clearInterval(warnTimer); warnTimer = 0;
    if (warnBox && warnBox.parentNode) warnBox.parentNode.removeChild(warnBox);
    warnBox = null;
  }

  function showWarn() {
    var left = WARN_SECONDS;
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch (err) { /* 전체화면이면 경고가 가려지지 않게 먼저 나와요 */ }
    warnBox = makeDialog(
      '<div class="ex-dialog-card ex-idle" role="alertdialog" aria-modal="true" aria-labelledby="exIdleTitle">' +
        '<div class="ex-count">' + left + '</div>' +
        '<h3 id="exIdleTitle">잠시 자리를 비우셨나요?</h3>' +
        '<p>아무 조작이 없어서 <b class="ex-left">' + left + '초</b> 뒤에 처음 화면으로 돌아가요. 만든 내용은 지워져요.</p>' +
        '<div class="ex-dialog-foot"><button type="button" class="primary ex-keep">계속 사용하기</button></div>' +
      '</div>');
    warnBox.querySelector('.ex-keep').onclick = function () { lastActive = Date.now(); hideWarn(); };
    warnTimer = setInterval(function () {
      left -= 1;
      if (left <= 0) { hideWarn(); goHome(); return; }
      if (!warnBox) return;
      warnBox.querySelector('.ex-count').textContent = left;
      warnBox.querySelector('.ex-left').textContent = left + '초';
    }, 1000);
  }

  function activity() {
    lastActive = Date.now();
    if (warnBox) hideWarn();
  }
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (type) {
    window.addEventListener(type, activity, { capture: true, passive: true });
  });
  var lastMove = 0;
  window.addEventListener('pointermove', function () {
    var now = Date.now();
    if (now - lastMove > 500) { lastMove = now; activity(); }
  }, { capture: true, passive: true });

  setInterval(function () {
    if (resetting) return;
    if (introOn() || busy()) { lastActive = Date.now(); return; }   // 인트로는 자체 반복, 재생 · 녹화 중은 사용 중
    if (!warnBox && Date.now() - lastActive > IDLE_SECONDS * 1000) showWarn();
  }, 1000);

  /* =====================================================================
     2) 실행 취소 / 다시 실행
     · 사용자가 편집 화면에서 무언가 바꿀 때마다(0.25초 묶음) 편집 상태를 한 장씩 적어 둬요.
     · 문장만 옮겨 다닌 건 단계로 치지 않아요(문장별 '실제 보이는 스타일'이 바뀐 경우만 기록).
     · 새 가사를 불러오면 기록을 비워요.
     ===================================================================== */
  var undo = [], redo = [], cur = null, recTimer = 0, LIMIT = 50;

  function canSnap() { return typeof Studio !== 'undefined' && Studio.exportState && Studio.importState; }

  function signature(st) {
    var n = 0;
    try { n = lyrics.length; } catch (err) { n = 0; }
    var map = new Map(st.edits), out = [];
    for (var i = 0; i < n; i++) out.push(Object.assign({}, st.base, map.get(i) || {}));
    return JSON.stringify(out);
  }

  function take() {
    if (!canSnap()) return null;
    var st = Studio.exportState();
    return { st: st, sig: signature(st) };
  }

  function flushRecord() {
    clearTimeout(recTimer);
    recTimer = 0;
    var now = take();
    if (!now) return;
    if (cur && cur.sig !== now.sig) {
      undo.push(cur);
      if (undo.length > LIMIT) undo.shift();
      redo = [];
    }
    cur = now;
    updateHistBtns();
  }

  function scheduleRecord() {
    clearTimeout(recTimer);
    recTimer = setTimeout(flushRecord, 250);
    updateHistBtns();
  }

  function resetHistory() {
    undo = []; redo = [];
    clearTimeout(recTimer); recTimer = 0;
    cur = take();
  }

  // 화면 버튼: '현재 문장 초기화' 옆 [↶ 되돌리기] [↷ 다시하기]
  var undoBtn = null, redoBtn = null;
  function makeHistBtn(id, label, title, fn) {
    var b = document.createElement('button');
    b.type = 'button';
    b.id = id;
    b.className = 'ex-hist';
    b.textContent = label;
    b.title = title;
    b.disabled = true;
    b.addEventListener('click', function () { fn(); this.blur(); });
    return b;
  }
  function updateHistBtns() {
    if (undoBtn) undoBtn.disabled = !(undo.length || recTimer);
    if (redoBtn) redoBtn.disabled = !redo.length;
  }

  function restore(entry) {
    Studio.importState(entry.st);
    cur = take();
  }

  function doUndo() {
    if (recTimer) flushRecord();
    if (!undo.length) { toast('더 되돌릴 편집이 없어요'); return; }
    redo.push(cur);
    restore(undo.pop());
    toast('되돌렸어요' + (undo.length ? ' · ' + undo.length + '단계 더 되돌릴 수 있어요' : ''));
    updateHistBtns();
  }

  function doRedo() {
    if (recTimer) flushRecord();
    if (!redo.length) { toast('다시 실행할 편집이 없어요'); return; }
    undo.push(cur);
    restore(redo.pop());
    toast('다시 실행했어요');
    updateHistBtns();
  }

  var resetBtn = $('reset');
  if (resetBtn && resetBtn.parentNode) {
    undoBtn = makeHistBtn('undoBtn', '↶ 되돌리기', '방금 한 편집 취소 (Ctrl+Z)', doUndo);
    redoBtn = makeHistBtn('redoBtn', '↷ 다시하기', '되돌린 편집 다시 (Ctrl+Shift+Z)', doRedo);
    resetBtn.parentNode.insertBefore(undoBtn, resetBtn);
    resetBtn.parentNode.insertBefore(redoBtn, resetBtn);
  }

  // 사용자가 직접 한 조작만 기록해요 (다른 코드가 대신 누른 클릭은 그 조작에 묶여서 함께 기록돼요)
  ['input', 'change', 'click'].forEach(function (type) {
    document.addEventListener(type, function (e) {
      if (!e.isTrusted || view() !== 'editor') return;
      scheduleRecord();
    });
  });
  setTimeout(resetHistory, 0);

  /* =====================================================================
     3) 키보드 : Ctrl+Z · 방향키
     ===================================================================== */
  function jumpLine(dir) {
    try {
      var ln = currentLine();
      var target = ln.idx + dir;
      if (ln.idx < 0) target = dir > 0 ? 0 : -1;
      if (dir < 0 && ln.idx >= 0 && ln.localTime > 1.5) target = ln.idx;   // 문장 중간이면 그 문장 처음으로
      if (target < 0 || target >= lyrics.length) return;
      seekPlayback(lyricToPlayback(lyrics[target].at));
    } catch (err) { /* 무시 */ }
  }

  document.addEventListener('keydown', function (e) {
    if (introOn() || tourOn() || dialogOn()) return;
    var v = view();
    var mod = e.ctrlKey || e.metaKey;
    var k = (e.key || '').toLowerCase();

    // 실행 취소 / 다시 실행 (글자 입력 칸에서는 브라우저의 글자 되돌리기 그대로)
    if (mod && !e.altKey && (k === 'z' || k === 'y') && v === 'editor' && canSnap()) {
      if (typesText(e.target)) return;
      e.preventDefault();
      if (k === 'y' || e.shiftKey) doRedo(); else doUndo();
      if (document.activeElement && document.activeElement !== body && document.activeElement.blur) document.activeElement.blur();
      return;
    }

    // 방향키
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !mod && !e.altKey && !e.shiftKey) {
      if (ownsKeys(e.target)) return;
      var dir = e.key === 'ArrowRight' ? 1 : -1;
      if (v === 'editor') {
        var btn = $(dir > 0 ? 'next' : 'prev');
        if (btn) { e.preventDefault(); btn.click(); }
      } else if (v === 'play') {
        e.preventDefault();
        jumpLine(dir);
      }
    }
  });

  /* =====================================================================
     4) 가사 · 곡 적용 안내
     · 가사가 적용되면(타임라인이 새로 만들어지면) '가사' 섹션 위에 완료 카드, 아래쪽 알림,
       '가사' 탭에 체크 표시, '편집 화면으로' 버튼에 강조 효과
     · 누른 검색 결과에는 '적용됨' 표시
     ===================================================================== */
  var lastResultBtn = null, lastResultAt = 0, lastPaste = 0;

  if ($('results')) {
    $('results').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (b) { lastResultBtn = b; lastResultAt = Date.now(); }
    }, true);
  }
  if ($('lrcApply')) $('lrcApply').addEventListener('click', function () { lastPaste = Date.now(); }, true);

  var card = null;
  function showAppliedCard(title, count, wordSync) {
    var sec = $('lyrics');
    if (!sec) return;
    if (!card) {
      card = document.createElement('div');
      card.id = 'lyricApplied';
      card.setAttribute('role', 'status');
      var anchor = $('msg');
      if (anchor && anchor.parentNode === sec) sec.insertBefore(card, anchor);
      else sec.appendChild(card);
    }
    card.innerHTML = '';
    var icon = document.createElement('span');
    icon.className = 'la-icon';
    icon.textContent = '✓';
    var txt = document.createElement('div');
    txt.className = 'la-text';
    var h = document.createElement('b');
    h.textContent = '가사를 적용했어요';
    var p = document.createElement('span');
    p.textContent = (title ? title + ' · ' : '') + count + '줄' + (wordSync ? ' · 단어별 싱크' : '');
    txt.appendChild(h);
    txt.appendChild(p);
    var go = document.createElement('button');
    go.type = 'button';
    go.className = 'primary la-go';
    go.textContent = '편집 화면으로 →';
    go.onclick = function () { var b = $('enterEditor'); if (b) b.click(); };
    card.appendChild(icon);
    card.appendChild(txt);
    card.appendChild(go);
    card.classList.remove('is-new');
    void card.offsetWidth;
    card.classList.add('is-new');
  }

  function markTab(name, on) {
    var t = document.querySelector('#setupTabs [data-setup="' + name + '"]');
    if (!t) return;
    t.classList.toggle('is-done', on);
    var c = t.querySelector('.tab-check');
    if (on && !c) {
      c = document.createElement('span');
      c.className = 'tab-check';
      c.setAttribute('aria-hidden', 'true');
      c.textContent = '✓';
      t.appendChild(c);
    } else if (!on && c) c.remove();
  }

  function onLyricsApplied() {
    var list = [];
    try { list = lyrics || []; } catch (err) { list = []; }
    var count = list.filter(function (l) { return (l.text || '').trim(); }).length;
    var wordSync = list.some(function (l) { return l._segs; });
    var title = '';

    var fromResult = lastResultBtn && Date.now() - lastResultAt < 3000 && lastResultBtn.isConnected;
    if (fromResult) {
      Array.prototype.forEach.call(document.querySelectorAll('#results button.is-applied'), function (b) { b.classList.remove('is-applied'); });
      lastResultBtn.classList.add('is-applied');
      var first = lastResultBtn.querySelector('span');
      title = first ? first.textContent.trim() : '';
    } else if (Date.now() - lastPaste < 3000) {
      title = '직접 붙여넣은 가사';
    }
    lastResultBtn = null;

    showAppliedCard(title, count, wordSync);
    markTab('lyrics', true);
    var go = $('enterEditor');
    if (go) go.classList.add('is-ready');
    toast('✓ 가사 ' + count + '줄을 적용했어요', 'success');
  }

  if ($('timeline')) {
    new MutationObserver(function (records) {
      if (!records.some(function (r) { return r.type === 'childList'; })) return;
      resetHistory();                       // 새 가사 = 새 작업 → 실행 취소 기록도 새로
      if (view() === 'setup') onLyricsApplied();
    }).observe($('timeline'), { childList: true });
  }

  // 곡을 고르면 '음악' 탭에 체크 표시
  function songPicked() {
    var a = $('audioName'), dock = $('playerDock');
    if (a && / · [\d.]+MB$/.test(a.textContent.trim())) return true;
    return !!dock && !dock.hidden;
  }
  function syncSongMark() { markTab('music', songPicked()); }
  ['audioName', 'playerDock'].forEach(function (id) {
    var el = $(id);
    if (el) new MutationObserver(syncSongMark).observe(el, { attributes: true, attributeFilter: ['hidden'], childList: true, characterData: true, subtree: true });
  });
  syncSongMark();

  // 편집 화면에 들어가면 버튼 강조는 끝
  if ($('enterEditor')) $('enterEditor').addEventListener('click', function () { this.classList.remove('is-ready'); });
})();
