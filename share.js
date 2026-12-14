/* =====================================================================
   MiKARAoke — share.js  (과제전: 만든 영상을 QR 코드로 휴대폰에 받아 가기)

   흐름: 영상 저장이 끝나면 → "휴대폰으로도 받을까요?" → 영상을 팀 구글 드라이브 폴더에 올림
         → 받은 다운로드 주소를 QR 코드로 크게 보여줌 → 관람객이 휴대폰 카메라로 찍어서 영상 받기

   · 영상은 5MB 조각으로 나눠서 구글 Apps Script(google-apps-script/Code.gs)에 보내고,
     그 코드가 드라이브에 이어 붙여 저장해요. 오래된 영상은 그 코드가 며칠 뒤 자동으로 지워요.
   · QR 코드는 qrcode-mini.js 가 브라우저 안에서 직접 만들어요 (외부 서비스 없음)

   ★ 설정: google-apps-script/설정_안내.md 를 따라 Apps Script 를 배포한 뒤,
           나온 웹 앱 주소를 아래 scriptUrl 에 붙여 넣어요.

   ※ 시험용 주소 옵션: index.html?qrtest → 실제로 올리지 않고 가짜 주소로 QR 화면만 확인
   ※ 팀원 코드는 수정하지 않고, sketch.js 가 영상 저장 후 보내는 'mikaraoke:exported' 신호만 받아요.
   ===================================================================== */
(function () {
  'use strict';

  var SHARE_CONFIG = {
    scriptUrl: 'https://script.google.com/macros/s/AKfycbzhSJGKgJaB6_9eIeQNCuwWrd1cIIln1a-kdu-VvHL4tu5p3F0eEEjbwZX_MO81CMaD/exec',              // 예: 'https://script.google.com/macros/s/AKfy.../exec'
    secret: 'mikaraoke-2026',   // Code.gs 의 SECRET 과 똑같이
    chunkMB: 5,                 // 한 번에 보내는 조각 크기
    maxMB: 200                  // 영상 1개 최대 크기 (Code.gs 의 MAX_BYTES 와 맞춤)
  };

  var $ = function (id) { return document.getElementById(id); };
  var testMode = new URLSearchParams(window.location.search).has('qrtest');
  var last = null;          // 마지막으로 저장한 영상 { blob, name }
  var shared = null;        // 그 영상을 올린 결과 { blob, url }
  var state = { busy: false };
  window.MikaraokeShare = state;

  function configured() { return testMode || /^https:\/\/script\.google\.com\//.test(SHARE_CONFIG.scriptUrl); }

  /* ---------- 창 ---------- */
  var box = null;
  function closeBox() {
    if (box && box.parentNode) box.parentNode.removeChild(box);
    box = null;
    document.removeEventListener('keydown', onKey, true);
  }
  function onKey(e) {
    if (e.key === 'Escape' && !state.busy) { e.preventDefault(); e.stopPropagation(); closeBox(); }
  }
  function openBox(inner) {
    closeBox();
    box = document.createElement('div');
    box.className = 'ex-dialog';
    box.innerHTML = '<div class="ex-dialog-card sh-card" role="dialog" aria-modal="true">' + inner + '</div>';
    document.body.appendChild(box);
    box.addEventListener('pointerdown', function (e) { if (e.target === box && !state.busy) closeBox(); });
    document.addEventListener('keydown', onKey, true);
    return box;
  }
  function q(sel) { return box ? box.querySelector(sel) : null; }

  function ask() {
    openBox(
      '<div class="sh-icon">📱</div>' +
      '<h3>영상이 저장됐어요</h3>' +
      '<p>휴대폰으로도 받아 갈까요? 영상을 인터넷에 올린 뒤 QR 코드를 보여 드려요. ' +
      '휴대폰 카메라로 찍으면 바로 열려요.</p>' +
      '<div class="ex-dialog-foot"><button type="button" class="sh-no">괜찮아요</button>' +
      '<button type="button" class="primary sh-yes">QR 코드 만들기</button></div>');
    q('.sh-no').onclick = closeBox;
    q('.sh-yes').onclick = start;
    q('.sh-yes').focus();
  }

  function showError(msg) {
    openBox('<h3>QR 코드를 만들지 못했어요</h3><p>' + msg + '</p>' +
      '<div class="ex-dialog-foot"><button type="button" class="sh-close">닫기</button>' +
      (last ? '<button type="button" class="primary sh-retry">다시 시도</button>' : '') + '</div>');
    q('.sh-close').onclick = closeBox;
    if (q('.sh-retry')) q('.sh-retry').onclick = start;
  }

  function showQR(url) {
    var svg = '';
    try { svg = QRMini.svg(url, { size: 260 }); } catch (err) { showError('주소가 너무 길어서 QR 코드로 만들 수 없어요.'); return; }
    openBox(
      '<h3>휴대폰 카메라로 찍어 주세요</h3>' +
      '<div class="sh-qr">' + svg + '</div>' +
      // 아이폰에 뜨는 '보기 / 다운로드' 창을 그대로 그려서, 누를 버튼을 바로 알아보게 (창 바깥을 누르면 닫혀요)
      '<div class="sh-ios" aria-label="아이폰은 다운로드를 누르세요">' +
        '<div class="sh-ios-chip">아이폰이라면</div>' +
        '<div class="sh-ios-alert"><div class="sh-ios-t">"MiKARAoke.mp4"을(를)<br>다운로드하겠습니까?</div>' +
        '<div class="sh-ios-b"><span class="sh-ios-no">보기</span><span class="sh-ios-yes">다운로드</span></div></div>' +
      '</div>');
  }

  /* ---------- 업로드 (구글 드라이브, 5MB 조각) ---------- */
  function post(body) {
    // text/plain 으로 보내야 브라우저가 사전 확인(CORS preflight) 없이 바로 보내요
    return fetch(SHARE_CONFIG.scriptUrl, { method: 'POST', body: JSON.stringify(body), redirect: 'follow' })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (!j || !j.ok) throw new Error(j && j.error || 'server'); return j; });
  }

  function toBase64(blob) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(String(fr.result).split(',')[1] || ''); };
      fr.onerror = function () { reject(new Error('read')); };
      fr.readAsDataURL(blob);
    });
  }

  function withRetry(fn, times) {
    return fn().catch(function (err) {
      if (times <= 1 || err.message === 'secret' || err.message === 'size') throw err;
      return new Promise(function (r) { setTimeout(r, 1200); }).then(function () { return withRetry(fn, times - 1); });
    });
  }

  function upload(blob, onProgress) {
    if (testMode) {                                    // 시험용: 3초 동안 가짜로 올리는 척
      return new Promise(function (resolve) {
        var p = 0, id = setInterval(function () {
          p += 0.1; onProgress(Math.min(1, p));
          if (p >= 1) { clearInterval(id); resolve('https://drive.google.com/uc?export=download&id=TEST_1geUWHBJJk4_W7MTr0vtl0KJ9iW'); }
        }, 300);
      });
    }
    var mime = (blob.type || 'video/mp4').split(';')[0];
    var size = blob.size, step = Math.round(SHARE_CONFIG.chunkMB * 1024 * 1024 / 262144) * 262144;  // 드라이브 규칙: 256KB 배수
    return withRetry(function () {
      return post({ action: 'start', secret: SHARE_CONFIG.secret, size: size, mimeType: mime });
    }, 3).then(function (st) {
      var offset = 0;
      function next() {
        var part = blob.slice(offset, Math.min(size, offset + step));
        return toBase64(part).then(function (data) {
          return withRetry(function () {
            return post({ action: 'chunk', secret: SHARE_CONFIG.secret, session: st.session, offset: offset, size: size, mimeType: mime, data: data });
          }, 3);
        }).then(function (res) {
          offset += part.size;
          onProgress(offset / size);
          if (res.done) return res.download;
          if (offset >= size) throw new Error('incomplete');
          return next();
        });
      }
      return next();
    });
  }

  // 아이폰에서도 열리도록 녹화 MP4 를 일반 구조로 정리 (mp4-fix.js). 안 되면 원본 그대로 올려요.
  function prepare(blob) {
    if (typeof MP4Fix === 'undefined' || !/^video\/mp4/.test(blob.type || '')) return Promise.resolve(blob);
    return blob.arrayBuffer().then(function (buf) {
      var fixed = MP4Fix.defragment(buf);
      return fixed ? new Blob([fixed], { type: 'video/mp4' }) : blob;
    }, function () { return blob; });
  }

  function start() {
    if (!last) { showError('먼저 내보내기에서 영상을 저장해 주세요.'); return; }
    if (!configured()) {
      showError('업로드 설정이 아직 없어요. (개발자 안내: share.js 맨 위 SHARE_CONFIG.scriptUrl 에 Apps Script 웹 앱 주소를 넣어 주세요)');
      return;
    }
    if (shared && shared.blob === last.blob) { showQR(shared.url); return; }   // 같은 영상은 다시 올리지 않아요
    var mb = last.blob.size / 1048576;
    if (mb > SHARE_CONFIG.maxMB) {
      showError('영상이 너무 커요 (' + mb.toFixed(0) + 'MB). 내보내기에서 녹화 범위를 짧게 골라 다시 저장해 주세요.');
      return;
    }
    openBox(
      '<h3>영상을 올리는 중이에요</h3>' +
      '<p>잠시만 기다려 주세요. 다 올라가면 QR 코드가 나타나요.</p>' +
      '<div class="sh-bar"><i></i></div><div class="sh-pct">0%</div>');
    state.busy = true;
    var blob = last.blob;
    prepare(blob).then(function (ready) {
      return upload(ready, function (f) {
        var bar = q('.sh-bar i'), pct = q('.sh-pct');
        if (bar) bar.style.width = Math.round(f * 100) + '%';
        if (pct) pct.textContent = Math.round(f * 100) + '%';
      });
    }).then(function (url) {
      state.busy = false;
      shared = { blob: blob, url: url };
      showQR(shared.url);
    }, function (err) {
      state.busy = false;
      var m = err && err.message || '';
      showError(/Failed to fetch|NetworkError|network/i.test(m)
        ? '인터넷에 연결하지 못했어요. 연결을 확인하고 다시 시도해 주세요.'
        : m === 'secret' ? '업로드 설정이 맞지 않아요. (개발자 안내: share.js 와 Code.gs 의 secret 을 똑같이 맞춰 주세요)'
        : '업로드 중 문제가 생겼어요. (' + (m || '알 수 없는 오류') + ')');
    });
  }

  /* ---------- 내보내기 탭 버튼 + 저장 완료 신호 ---------- */
  var actions = document.querySelector('#panel-export .export-actions');
  var btn = null;
  if (actions) {
    btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'shareQR';
    btn.textContent = '📱 휴대폰으로 받기 (QR)';
    btn.disabled = true;
    btn.title = '영상을 먼저 저장하면 쓸 수 있어요';
    btn.addEventListener('click', start);
    actions.appendChild(btn);
  }

  window.addEventListener('mikaraoke:exported', function (e) {
    var d = e.detail || {};
    if (!d.blob || !d.blob.size) return;
    last = { blob: d.blob, name: d.name };
    if (btn) { btn.disabled = false; btn.title = ''; }
    ask();
  });
})();
