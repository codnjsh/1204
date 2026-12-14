// 가이드 레이어
(function () {
  'use strict';

  var q = function (sel) { return document.querySelector(sel); };

  // 단계 목록
  var STEPS = {
    setup: [
      { el: '#music .mode-row', title: '음악 불러오기', text: '내 음원 파일(mp3 · wav)을 올리거나, 유튜브에서 원하는 곡을 검색해 찾을 수 있어요. 링크를 직접 붙여 넣어도 돼요.' },
      { el: '#setupTabs [data-setup="lyrics"]', title: '가사 찾기', text: '곡을 고르면 가사 탭으로 넘어가요. 다시 한 번 가수/제목을 검색해 가사를 불러오세요.' },
      { el: '#enterEditor', title: '편집 시작', text: '음악과 가사가 준비됐어요. 시작하기를 누르면 바로 편집 화면으로 이동해요.', action: '#enterEditor', later: true }
    ],
    editor: [
      { el: '#sidebar .tabs', title: '편집 메뉴', text: '가사 별로 폰트, 모션, 배경을 각각 편집하거나, 테마를 한번에 적용해 편집할 수 있어요.' },
      { el: '#panelFrame', title: '세부 설정', text: '고른 탭의 옵션을 바꾸면 미리보기에 바로 반영돼요.' },
      { el: '#stage', title: '실시간 미리보기', text: '음악에 맞춰 바뀐 결과를 바로 확인해요.' },
      { el: '#timeCard', title: '문장 고르기', text: '진행 바의 세로선을 누르면 그 문장으로 이동해요. 원하시는 구간을 드래그하면 여러 문장을 한 번에 선택할 수 있어요.' },
      { el: '.sectioncard label.inline', title: '편집 범위', text: '현재 문장 · 여러 문장 · 전체 문장 중 어디에 적용할지 정해요.' },
      { el: '#modeNav [data-mode="export"]', title: '완성하면 내보내기', text: 'PNG 이미지나 영상으로 저장할 수 있어요.' }
    ]
  };

  var seen = {};
  var cur = null;
  var raf = 0, autoTimer = 0;
  var root, spot, card;

  function shown(node) {
    if (!node) return false;
    var r = node.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function viewNow() {
    var e = document.getElementById('editorScreen');
    var s = document.getElementById('setupScreen');
    if (e && !e.hidden) return 'editor';
    if (s && !s.hidden) return 'setup';
    return null;
  }

  // 레이어 생성
  function build() {
    root = document.createElement('div');
    root.id = 'tour';
    root.hidden = true;
    root.innerHTML =
      '<div class="tour-block"></div>' +
      '<div class="tour-spot"></div>' +
      '<div class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tourTitle">' +
        '<div class="tour-tag">튜토리얼 <span class="tour-count"></span></div>' +
        '<h3 id="tourTitle"></h3><p></p>' +
        '<div class="tour-prog"><i></i></div>' +
        '<div class="tour-foot">' +
          '<button type="button" class="tour-skip">튜토리얼 건너뛰기</button>' +
          '<button type="button" class="tour-prev">이전</button>' +
          '<button type="button" class="tour-next primary">다음</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(root);
    spot = root.querySelector('.tour-spot');
    card = root.querySelector('.tour-card');
    root.querySelector('.tour-skip').onclick = close;
    root.querySelector('.tour-prev').onclick = function () { go(cur.i - 1); };
    root.querySelector('.tour-next').onclick = function () { go(cur.i + 1); };
  }

  // part: 'first' 곡 선택 전 · 'later' 곡 · 가사 선택 후 · 'all' 전체
  function start(view, part) {
    var all = STEPS[view] || [];
    var picked = all.filter(function (s) {
      if (part === 'first') return !s.later;
      if (part === 'later') return s.later;
      return true;
    });
    var list = picked.filter(function (s) { return shown(q(s.el)); });
    if (!list.length) return;
    cur = { view: view, list: list, i: 0, all: all, part: part };
    root.hidden = false;
    document.body.classList.add('tour-on');
    go(0);
    loop();
  }

  // 단계 이동
  function go(i) {
    if (!cur) return;
    if (i >= cur.list.length) {
      var act = cur.list[cur.list.length - 1].action;
      close();
      if (act && document.querySelector(act)) document.querySelector(act).click();
      return;
    }
    cur.i = Math.max(0, i);
    var s = cur.list[cur.i], n = cur.list.length, no = cur.all.indexOf(s) + 1, total = cur.all.length;
    card.querySelector('h3').textContent = s.title;
    card.querySelector('p').textContent = s.text;
    card.querySelector('.tour-count').textContent = no + ' / ' + total;
    card.querySelector('.tour-prog i').style.width = (no / total * 100) + '%';
    card.querySelector('.tour-prev').hidden = cur.i === 0;
    card.querySelector('.tour-next').textContent = cur.i < n - 1 ? '다음' : (cur.part === 'first' ? '확인' : '시작하기');
    var t = q(s.el);
    if (t && t.scrollIntoView) t.scrollIntoView({ block: 'nearest' });
    place();
    card.querySelector('.tour-next').focus();
  }

  // 위치 계산
  function place() {
    if (!cur) return;
    var t = q(cur.list[cur.i].el);
    if (!shown(t)) return;
    var r = t.getBoundingClientRect(), pad = 8, gap = 14, m = 12;
    spot.style.left = (r.left - pad) + 'px';
    spot.style.top = (r.top - pad) + 'px';
    spot.style.width = (r.width + pad * 2) + 'px';
    spot.style.height = (r.height + pad * 2) + 'px';

    var cw = card.offsetWidth, ch = card.offsetHeight, vw = innerWidth, vh = innerHeight;
    var below = r.bottom + pad + gap, above = r.top - pad - gap - ch, left, top;
    if (below + ch <= vh - m) { top = below; left = r.left + r.width / 2 - cw / 2; }
    else if (above >= m) { top = above; left = r.left + r.width / 2 - cw / 2; }
    else {
      top = r.top + r.height / 2 - ch / 2;
      left = (r.right + pad + gap + cw <= vw - m) ? r.right + pad + gap : r.left - pad - gap - cw;
    }
    card.style.left = Math.max(m, Math.min(vw - cw - m, left)) + 'px';
    card.style.top = Math.max(m, Math.min(vh - ch - m, top)) + 'px';
  }

  // 위치 갱신
  function loop() {
    place();
    raf = cur ? requestAnimationFrame(loop) : 0;
  }

  function close() {
    cur = null;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    root.hidden = true;
    document.body.classList.remove('tour-on');
  }

  // 자동 시작
  function maybeAuto() {
    var v = viewNow();
    if (cur && cur.view !== v) close();
    if (cur) return;
    var b = document.body.classList;
    if (b.contains('intro-running') || b.contains('intro-pending')) return;
    if (!v) return;
    var key = v === 'setup' ? (seen.setup ? 'setupLater' : 'setup') : v;
    if (seen[key]) return;
    if (key === 'setupLater' && !(songPicked() && lyricsNew)) return;
    clearTimeout(autoTimer);
    autoTimer = setTimeout(function () {
      if (cur || viewNow() !== v || seen[key]) return;
      seen[key] = true;
      start(v, key === 'setup' ? 'first' : key === 'setupLater' ? 'later' : 'all');
    }, key === 'setupLater' ? 700 : 900);
  }

  // 곡 · 가사 선택 여부
  var lyricsNew = false;

  function songPicked() {
    var a = document.getElementById('audioName');
    var dock = document.getElementById('playerDock');
    if (a && / · [\d.]+MB$/.test(a.textContent.trim())) return true;
    return !!dock && !dock.hidden;
  }

  // 키보드
  window.addEventListener('keydown', function (e) {
    if (!cur) return;
    if (e.key === 'Tab') return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight' || e.key === 'Enter') go(cur.i + 1);
    else if (e.key === 'ArrowLeft') go(cur.i - 1);
    else if (e.key !== ' ' && e.code !== 'Space') return;
    e.preventDefault();
    e.stopPropagation();
  }, true);

  // 초기화
  build();

  var help = document.getElementById('tourHelp');
  if (help) help.addEventListener('click', function () {
    var v = viewNow();
    if (v === 'setup') start(v, songPicked() && lyricsNew ? 'all' : 'first');
    else if (v) start(v, 'all');
  });

  var watch = new MutationObserver(maybeAuto);
  watch.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  ['setupScreen', 'editorScreen', 'playerDock'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) watch.observe(el, { attributes: true, attributeFilter: ['hidden'] });
  });
  var audioName = document.getElementById('audioName');
  if (audioName) watch.observe(audioName, { childList: true, characterData: true, subtree: true });
  var timeline = document.getElementById('timeline');
  if (timeline) new MutationObserver(function (records) {
    if (records.some(function (r) { return r.type === 'childList'; })) { lyricsNew = true; maybeAuto(); }
  }).observe(timeline, { childList: true });
  maybeAuto();
})();
