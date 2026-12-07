// =====================================================================
// Flow: 시작(start) → 스튜디오(studio) → 재생(play) 화면 전환
//
// - 한 페이지 안에서 화면만 바꿔요. 파일을 나누지 않은 이유: 불러온 음악·가사·
//   스타일 설정·YouTube 플레이어가 페이지를 옮기면 전부 사라지기 때문이에요.
// - 기존 코드(sketch.js · studio.js · assets.js)는 수정하지 않아요.
//   Studio가 만든 버튼(enterEditor · backSetup · sampleBtn)의 클릭 처리에
//   "화면 이름 기록"만 덧붙여요. (sketch.js 맨 뒤 Studio.init() 이후에 로드해야 해요)
// - 재생 화면에서는 기존 캔버스(#stage)와 재생 바(#bar)를 그대로 옮겨 와서 써요.
//   그래서 재생 · 정지 · 탐색 · 시간 표시는 기존 코드가 그대로 동작해요.
// - YouTube 플레이어(#playerDock)는 DOM에서 옮기지 않아요 (옮기면 iframe이 새로고침돼서
//   재생 중인 곡이 끊겨요). 위치는 CSS로만 바꾸고, 정책상 항상 보이게 둬요.
// - 주소 해시: #start / #studio / #play. 브라우저 뒤로 가기도 동작해요.
//   새로고침하면 불러온 곡이 사라지므로 #studio · #play로 바로 들어오면 #start로 돌려보내요.
// =====================================================================
const Flow = (function () {
  const VIEWS = ['start', 'studio', 'play'];
  let current = 'start';
  let entered = false;       // 시작 화면에서 스튜디오로 한 번이라도 들어왔는지
  let moved = false;         // 캔버스·재생 바를 재생 화면으로 옮겨 놨는지
  let anchor = null;         // 되돌릴 자리

  const el = function (id) { return document.getElementById(id); };

  // ----- 캔버스(#stage)와 재생 바(#bar)를 재생 화면 ↔ 스튜디오로 옮기기 -----
  function moveStageIn() {
    if (moved) return;
    const stage = el('stage'), bar = el('bar'), host = el('playStageHost');
    if (!stage || !bar || !host) return;
    anchor = { parent: stage.parentNode, next: bar.nextSibling };
    host.append(stage, bar);
    moved = true;
  }

  function moveStageBack() {
    if (!moved) return;
    const stage = el('stage'), bar = el('bar');
    const parent = anchor.parent;
    const next = anchor.next && anchor.next.parentNode === parent ? anchor.next : null;
    parent.insertBefore(stage, next);
    parent.insertBefore(bar, next);
    moved = false;
  }

  // ----- 처음부터 재생 (버튼 클릭 안에서 불려야 브라우저가 소리 재생을 허용해요) -----
  function playFromStart() {
    try {
      if (audioSource === 'youtube') {
        if (!ytReady || !ytPlayer || !selectedVideoId) return;
        t = 0;
        ytPlayer.seekTo(0, true);
        ytPlayer.playVideo();
        return;
      }
      if (audioSource === 'local' && audio) {
        if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
        t = 0;
        audio.currentTime = 0;
        audio.play().catch(function () {});
        return;
      }
      t = 0;               // 샘플 모드: 소리 없이 타이머로 재생
      playing = true;
      const pb = el('playBtn');
      if (pb) pb.textContent = '일시정지';
    } catch (e) {
      console.error(e);
    }
  }

  // ----- 전체화면: 문서 전체를 전체화면으로 (YouTube 플레이어가 가려지지 않게) -----
  function toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(function () {});
    }
  }

  function onFullscreenChange() {
    const on = !!document.fullscreenElement;
    const b = el('fsBtn');
    if (b) b.textContent = on ? '전체화면 종료' : '전체화면';
    document.body.classList.toggle('is-fullscreen', on);
  }

  // ----- 화면 전환 -----
  function enterPlay() {
    moveStageIn();
    const yt = audioSource === 'youtube';
    document.body.classList.toggle('yt', yt);
    const dock = el('playerDock');
    if (dock) dock.hidden = !yt;      // 재생 화면에서도 YouTube 원본 플레이어는 계속 보여요
    const note = el('playNote');
    if (note) note.hidden = !yt;
    playFromStart();
  }

  function leavePlay() {
    if (typeof Studio !== 'undefined' && Studio.pause) Studio.pause();
    if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
    moveStageBack();
    document.body.classList.remove('yt');
  }

  function parseHash() {
    return (location.hash || '').replace(/^#/, '');
  }

  function go(name, fromHistory) {
    if (VIEWS.indexOf(name) < 0) name = 'start';
    if (name !== 'start' && !entered) name = 'start';   // 곡을 고르기 전엔 스튜디오·재생으로 못 가요

    if (name !== current) {
      if (current === 'play') leavePlay();
      el('setupScreen').hidden = name !== 'start';
      el('editorScreen').hidden = name !== 'studio';
      el('playScreen').hidden = name !== 'play';
      document.body.classList.toggle('mode-play', name === 'play');
      if (name === 'play') enterPlay();
      current = name;
    }

    const want = '#' + name;
    if (location.hash !== want) {
      if (fromHistory) history.replaceState(null, '', want);
      else history.pushState(null, '', want);
    }
  }

  // Studio가 만든 버튼의 기존 동작은 그대로 두고, 끝난 뒤 현재 화면 이름만 맞춰요
  function wrap(id, after) {
    const b = el(id);
    if (!b) return;
    const orig = b.onclick;
    b.onclick = function (e) {
      if (orig) orig.call(this, e);
      after();
    };
  }

  function init() {
    wrap('enterEditor', function () { entered = true; go('studio'); });
    wrap('sampleBtn', function () { entered = true; go('studio'); });
    wrap('backSetup', function () { go('start'); });

    const goPlay = el('goPlay'), backStudio = el('backStudio');
    if (goPlay) goPlay.onclick = function () { go('play'); };
    if (backStudio) backStudio.onclick = function () { go('studio'); };
    const replay = el('replayBtn');
    if (replay) replay.onclick = playFromStart;

    const fs = el('fsBtn');
    if (fs) {
      if (!document.fullscreenEnabled) fs.hidden = true;
      else fs.onclick = toggleFullscreen;
    }
    document.addEventListener('fullscreenchange', onFullscreenChange);

    window.addEventListener('popstate', function () { go(parseHash(), true); });
    window.addEventListener('hashchange', function () { go(parseHash(), true); });

    history.replaceState(null, '', '#start');
  }

  init();
  return { go: go, current: function () { return current; } };
})();
