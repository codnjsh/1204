// =====================================================================

// MiKARAoke — p5.js sketch (프로토타입 HTML을 sketch로 옮긴 버전)
//
// 파일 구성: index.html(패널 UI) · style.css · sketch.js(이 파일)
// 실행: 폴더에서 `python -m http.server 8000` → http://localhost:8000
// (또는 VS Code Live Server). 파일 더블클릭도 되지만 LRCLIB 검색은
// 서버로 여는 쪽이 안전해요.
//
// 이 파일에서 p5가 하는 일: setup/draw 반복, 캔버스 만들기, PNG 저장(saveCanvas).
// 그림은 캔버스의 2D context(drawingContext)로 직접 그려요.
// (그라데이션 · 글자 그림자 · 클리핑이 p5 기본 함수로는 안 되기 때문)
//
// [YouTube] index.html에 필요한 것:
// - id: ytBtn, ytQuery, ytResults, youtubeStatus, youtubePlayer,
//   youtubeMode, fileMode, youtubeSection, fileSection
// - <script src="https://www.youtube.com/iframe_api"></script> 는
//   sketch.js 뒤에 둘 것 (onYouTubeIframeAPIReady를 먼저 정의해야 해요)
// - (선택) 가사 싱크 보정: <input id="lyricOffset" type="range" min="-10" max="10" step="0.1" value="0">
// =====================================================================

const W = 960, H = 540;

// ★ 여기에 YouTube Data API v3 키를 넣으세요 (Google Cloud Console → Credentials)
// 키는 꼭 'Websites' 제한(http://localhost:8000/*)과 'YouTube Data API v3' 제한을 걸어 주세요.
// GitHub 등에 공개 저장소로 올릴 때는 키를 지우고 올려요.

// 카카오에서 보낸 API 쓰시면 됨

const YT_API_KEYS = (Array.isArray(window.YT_API_KEYS) ? window.YT_API_KEYS : [])
  .slice(0, 4)
  .map(function (key) { return String(key || '').trim(); });
const YT_KEY_MODE = 'sequential';

function hasConfiguredYouTubeKeys() {
  return YT_API_KEYS.some(function (key) { return key && key !== 'Holder'; });
}

function getYouTubeLyricsMetadata() {
  if (!ytPlayer || typeof ytPlayer.getVideoData !== 'function') return null;
  try {
    const data = ytPlayer.getVideoData();
    if (!data || !data.video_id || data.video_id !== selectedVideoId) return null;
    const title = String(data.title || '').trim();
    const author = String(data.author || '').trim();
    if (!title && !author) return null;
    return { title: title, author: author };
  } catch (err) {
    return null;
  }
}

function prefillLyricsQueryFromYouTube() {
  const input = $('q');
  if (!input || input.dataset.youtubeMetadataEdited === 'true') return;
  const metadata = getYouTubeLyricsMetadata();
  if (!metadata) return;
  const query = [metadata.author, metadata.title].filter(Boolean).join(' ');
  if (!query) return;
  input.value = query;
  input.dataset.youtubeMetadataPrefill = query;
}

const YT_DEAD_KEYS_STORAGE = 'ytDeadKeys';
let ytActiveKeyIndex = 0;
let ytDeadKeyState = { pacificDate: '', deadIndexes: [] };
let ytQuotaDeadIndexes = new Set();
let ytSessionDeadIndexes = new Set();

function ytPacificDate() {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const values = {};
    parts.forEach(function (part) { values[part.type] = part.value; });
    return values.year + '-' + values.month + '-' + values.day;
  } catch (err) {
    return null;
  }
}

function ytKeyPoolLength() {
  return YT_API_KEYS.length;
}

function ytReadDeadKeys() {
  const today = ytPacificDate();
  if (!today) return ytDeadKeyState;
  let stored = null;
  let storageAvailable = true;
  try { stored = JSON.parse(localStorage.getItem(YT_DEAD_KEYS_STORAGE) || 'null'); } catch (err) { storageAvailable = false; }

  if (!storageAvailable) {
    if (ytDeadKeyState.pacificDate !== today) {
      ytDeadKeyState = { pacificDate: today, deadIndexes: [] };
      ytQuotaDeadIndexes = new Set();
    }
    return ytDeadKeyState;
  }

  if (!stored || stored.pacificDate !== today || !Array.isArray(stored.deadIndexes)) {
    const memoryIndexes = ytDeadKeyState.pacificDate === today ? ytDeadKeyState.deadIndexes : [];
    ytQuotaDeadIndexes = new Set(memoryIndexes.filter(function (index) {
      return Number.isInteger(index) && index >= 0 && index < ytKeyPoolLength();
    }));
    ytDeadKeyState = { pacificDate: today, deadIndexes: Array.from(ytQuotaDeadIndexes) };
  } else {
    let validIndexes = stored.deadIndexes.filter(function (index) {
      return Number.isInteger(index) && index >= 0 && index < ytKeyPoolLength();
    });
    if (ytDeadKeyState.pacificDate === today) {
      validIndexes = validIndexes.concat(ytDeadKeyState.deadIndexes);
    }
    ytQuotaDeadIndexes = new Set(validIndexes);
    ytDeadKeyState = { pacificDate: today, deadIndexes: Array.from(ytQuotaDeadIndexes) };
  }
  try { localStorage.setItem(YT_DEAD_KEYS_STORAGE, JSON.stringify(ytDeadKeyState)); } catch (err) {}
  return ytDeadKeyState;
}

function ytMarkQuotaKeyDead(index) {
  const state = ytReadDeadKeys();
  ytQuotaDeadIndexes.add(index);
  state.deadIndexes = Array.from(ytQuotaDeadIndexes);
  ytDeadKeyState = state;
  if (ytPacificDate()) {
    try { localStorage.setItem(YT_DEAD_KEYS_STORAGE, JSON.stringify(state)); } catch (err) {}
  }
}

function ytKeyIsDead(index) {
  ytReadDeadKeys();
  return ytQuotaDeadIndexes.has(index) || ytSessionDeadIndexes.has(index);
}

window.ytKeyStatus = function () {
  return YT_API_KEYS.map(function (key, index) {
    return { index: index, last4: String(key || '').slice(-4), dead: !!String(key || '').trim() && ytKeyIsDead(index) };
  });
};

function ytErrorReasons(error) {
  const reasons = [];
  (error && Array.isArray(error.errors) ? error.errors : []).forEach(function (item) {
    if (item && item.reason) reasons.push(String(item.reason).toLowerCase());
  });
  (error && Array.isArray(error.details) ? error.details : []).forEach(function (item) {
    if (item && item.reason) reasons.push(String(item.reason).toLowerCase());
  });
  return reasons;
}

function ytIsQuotaFailure(error) {
  const quotaReasons = ['quotaexceeded', 'dailylimitexceeded', 'ratelimitexceeded'];
  return ytErrorReasons(error).some(function (reason) { return quotaReasons.includes(reason); });
}

function ytIsKeyRelatedFailure(status, error) {
  const reasons = ytErrorReasons(error);
  const knownReasons = [
    'quotaexceeded', 'dailylimitexceeded', 'ratelimitexceeded', 'keyinvalid',
    'iprefererblocked', 'accessnotconfigured'
  ];
  if (reasons.some(function (reason) { return knownReasons.includes(reason); })) return true;
  const message = String(error && error.message || '').toLowerCase();
  return status === 403 && /invalid api key|api key not valid|api key is invalid|referer.*(blocked|restricted)|referrer.*(blocked|restricted)|api.*not configured/.test(message);
}

function ytApiError(status, payload) {
  const apiError = payload && payload.error || {};
  const error = new Error(apiError.message || ('HTTP ' + status));
  error.status = status;
  error.errors = apiError.errors || [];
  error.details = apiError.details || [];
  error.code = apiError.code;
  return error;
}

const YT_DIAGNOSTIC_EVENT_LIMIT = 500;
const ytDiagnosticEvents = [];
let ytDiagnosticSequence = 0;
let ytDiagnosticRequestSequence = 0;
const YT_DIAGNOSTIC_CATEGORIES = new Set([
  'api_failure', 'api_request', 'key_rotation', 'search_cache', 'search',
  'playback_failure', 'blacklist', 'fallback', 'recovery'
]);
const YT_DIAGNOSTIC_SOURCES = new Set(['youtube_data_api', 'youtube_search', 'youtube_iframe']);
const YT_DIAGNOSTIC_EVENT_NAMES = new Set([
  'api_attempt_started', 'api_attempt_succeeded', 'api_attempt_failed', 'api_network_failed',
  'api_response_parse_failed', 'key_rotation_attempted', 'key_rotation_succeeded',
  'key_rotation_failed', 'all_keys_exhausted', 'search_cache_hit', 'search_cache_miss',
  'search_duplicate_suppressed', 'search_succeeded', 'search_request_failed',
  'iframe_playback_error', 'iframe_error_ignored', 'video_blacklisted', 'fallback_started',
  'fallback_candidate_selected', 'fallback_exhausted', 'fallback_candidate_missing', 'fallback_recovered'
]);
const YT_DIAGNOSTIC_ERROR_CLASSES = new Set([
  'network', 'response_parse', 'all_keys_unavailable', 'api_quota', 'api_key_configuration',
  'api_other', 'key_configuration', 'quota', 'all_keys_exhausted', 'no_api_key', 'api_http', 'request_error'
]);
const YT_DIAGNOSTIC_REASONS = new Set([
  'expired', 'not_found', 'button_not_found', 'selection_not_confirmed', 'no_eligible_candidate',
  'player_video_mismatch', 'error_not_fallback_code', 'player_mismatch', 'source_not_youtube',
  'video_id_unavailable', 'selected_video_mismatch', 'selection_not_search', 'snapshot_mismatch',
  'already_blacklisted'
]);

function ytDiagnosticSafeCode(value) {
  if (value == null) return null;
  const text = String(value);
  return /^[A-Za-z0-9_.:-]{1,80}$/.test(text) ? text : null;
}

function ytDiagnosticSafeErrorCode(value) {
  if (value == null) return null;
  const text = String(value);
  return /^(?:\d{1,6}|ALL_KEYS_EXHAUSTED|NO_API_KEY)$/.test(text) ? text : null;
}

function ytDiagnosticVideoId(value) {
  return typeof value === 'string' && /^[\w-]{11}$/.test(value) ? value : null;
}

function ytRecordDiagnosticEvent(eventData) {
  try {
    if (!eventData || typeof eventData !== 'object') return;
    const event = {
      timestamp: new Date().toISOString(),
      sequence: ++ytDiagnosticSequence
    };
    ['category', 'source', 'event'].forEach(function (field) {
      const allowed = field === 'category' ? YT_DIAGNOSTIC_CATEGORIES
        : (field === 'source' ? YT_DIAGNOSTIC_SOURCES : YT_DIAGNOSTIC_EVENT_NAMES);
      const value = typeof eventData[field] === 'string' && allowed.has(eventData[field]) ? eventData[field] : null;
      if (value) event[field] = value;
    });
    ['requestId', 'searchRequestId', 'attempt', 'keyIndex', 'fromKeyIndex', 'toKeyIndex', 'httpStatus', 'resultIndex'].forEach(function (field) {
      const value = eventData[field];
      if (Number.isInteger(value) && value >= 0) event[field] = value;
    });
    ['errorCode', 'apiReason', 'errorClass', 'outcome'].forEach(function (field) {
      let value = ytDiagnosticSafeCode(eventData[field]);
      if (field === 'errorCode') value = ytDiagnosticSafeErrorCode(eventData[field]);
      if (field === 'errorClass' && !YT_DIAGNOSTIC_ERROR_CLASSES.has(value)) value = null;
      if (field === 'apiReason' && ![
        'quotaexceeded', 'dailylimitexceeded', 'ratelimitexceeded', 'keyinvalid',
        'iprefererblocked', 'accessnotconfigured', 'forbidden', 'invalidparameter',
        'videonotfound', 'videoidnotfound', 'notfound', 'processingfailure', 'backenderror',
        'autherror', 'insufficientpermissions', 'unsupportedregion', 'other'
      ].includes(value)) value = null;
      if (field === 'outcome' && ![
        'network_error', 'response_parse_error', 'request_succeeded', 'key_rejected', 'api_error'
      ].includes(value)) value = null;
      if (value) event[field] = value;
    });
    ['videoId', 'observedVideoId', 'selectedVideoId'].forEach(function (field) {
      if (eventData[field] != null) event[field] = ytDiagnosticVideoId(eventData[field]);
    });
    if (['search', 'direct'].includes(eventData.selectionOrigin)) event.selectionOrigin = eventData.selectionOrigin;
    ['rotationOccurred', 'fallbackOccurred', 'fallbackEligible'].forEach(function (field) {
      if (typeof eventData[field] === 'boolean') event[field] = eventData[field];
    });

    const details = {};
    const sourceDetails = eventData.details && typeof eventData.details === 'object' ? eventData.details : {};
    ['attemptCount', 'resultCount', 'searchSequence'].forEach(function (field) {
      if (Number.isInteger(sourceDetails[field]) && sourceDetails[field] >= 0) details[field] = sourceDetails[field];
    });
    ['fromCache', 'duplicate', 'callbackTargetMatchesPlayer', 'selectionMatchesObservedVideo'].forEach(function (field) {
      if (typeof sourceDetails[field] === 'boolean') details[field] = sourceDetails[field];
    });
    ['reason', 'rotationMode', 'resultSource'].forEach(function (field) {
      const value = ytDiagnosticSafeCode(sourceDetails[field]);
      if (field === 'reason' && !YT_DIAGNOSTIC_REASONS.has(value)) return;
      if (field === 'rotationMode' && !['random', 'sequential'].includes(value)) return;
      if (field === 'resultSource' && !['api', 'cache'].includes(value)) return;
      if (value) details[field] = value;
    });
    if (Array.isArray(sourceDetails.attemptedKeyIndexes)) {
      details.attemptedKeyIndexes = sourceDetails.attemptedKeyIndexes
        .filter(function (index) { return Number.isInteger(index) && index >= 0; }).slice(0, 50);
    }
    if (Object.keys(details).length) event.details = details;

    ytDiagnosticEvents.push(event);
    if (ytDiagnosticEvents.length > YT_DIAGNOSTIC_EVENT_LIMIT) {
      ytDiagnosticEvents.shift();
      ytDiagnosticDroppedEventCount++;
    }
  } catch (err) {}
}

function ytSafeRecordDiagnosticEvent(eventData) {
  try { ytRecordDiagnosticEvent(eventData); } catch (err) {}
}

let ytDiagnosticDroppedEventCount = 0;

window.getYTDiagnostics = function () {
  try {
    const events = JSON.parse(JSON.stringify(ytDiagnosticEvents));
    return {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      eventCount: events.length,
      droppedEventCount: ytDiagnosticDroppedEventCount,
      events: events
    };
  } catch (err) {
    return { schemaVersion: 1, exportedAt: new Date().toISOString(), eventCount: 0, droppedEventCount: ytDiagnosticDroppedEventCount, events: [] };
  }
};

window.downloadYTDiagnostics = function () {
  let objectUrl = null;
  try {
    const blob = new Blob([JSON.stringify(window.getYTDiagnostics(), null, 2)], { type: 'application/json' });
    objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = 'mikaraoke-youtube-diagnostics.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { if (objectUrl) URL.revokeObjectURL(objectUrl); }, 10000);
    return true;
  } catch (err) {
    if (objectUrl) {
      try { URL.revokeObjectURL(objectUrl); } catch (revokeError) {}
    }
    return false;
  }
};

function ytDiagnosticApiReason(error) {
  const reason = ytErrorReasons(error)[0];
  const recognizedReasons = [
    'quotaexceeded', 'dailylimitexceeded', 'ratelimitexceeded', 'keyinvalid',
    'iprefererblocked', 'accessnotconfigured', 'forbidden', 'invalidparameter',
    'videonotfound', 'videoidnotfound', 'notfound', 'processingfailure', 'backenderror',
    'autherror', 'insufficientpermissions', 'unsupportedregion'
  ];
  return recognizedReasons.includes(reason) ? reason : (reason ? 'other' : null);
}

function ytDiagnosticApiCode(error) {
  return error && Number.isInteger(error.code) && error.code >= 0 ? String(error.code) : null;
}

function ytDiagnosticSearchErrorClass(error) {
  if (error && error.code === 'ALL_KEYS_EXHAUSTED') return 'all_keys_exhausted';
  if (error && Number.isInteger(error.status)) return 'api_http';
  return 'request_error';
}

function ytLogRotation(previousIndex, nextIndex) {
  try {
    console.info('YouTube API key rotation', {
      previousIndex: previousIndex,
      nextIndex: nextIndex
    });
  } catch (err) {}
}

async function ytFetch(url, params, diagnosticContext) {
  const requestId = ++ytDiagnosticRequestSequence;
  const searchRequestId = diagnosticContext && Number.isInteger(diagnosticContext.searchRequestId)
    ? diagnosticContext.searchRequestId : undefined;
  let attemptNumber = 0;
  let pendingRotation = null;
  function recordApiEvent(eventName, fields) {
    ytSafeRecordDiagnosticEvent(Object.assign({
      category: eventName.indexOf('key_rotation') === 0 || eventName === 'all_keys_exhausted'
        ? 'key_rotation'
        : (eventName === 'api_attempt_started' || eventName === 'api_attempt_succeeded' ? 'api_request' : 'api_failure'),
      source: 'youtube_data_api',
      event: eventName,
      requestId: requestId,
      searchRequestId: searchRequestId
    }, fields || {}));
  }

  const parsedUrl = new URL(String(url), window.location.href);
  const requestParams = new URLSearchParams(parsedUrl.search);
  new URLSearchParams(params || {}).forEach(function (value, key) { requestParams.set(key, value); });
  requestParams.delete('key');
  const baseUrl = parsedUrl.origin + parsedUrl.pathname;
  const keys = YT_API_KEYS;
  const configuredKeyCount = keys.filter(function (key) { return key && key !== 'Holder'; }).length;
  if (!configuredKeyCount) {
    recordApiEvent('api_attempt_failed', {
      errorCode: 'NO_API_KEY',
      errorClass: 'no_api_key'
    });
    const missingConfig = new Error('YouTube API key configuration is missing or contains no usable keys.');
    missingConfig.code = 'NO_API_KEY';
    throw missingConfig;
  }
  const availableIndexes = keys.map(function (key, index) {
    return key && key !== 'Holder' && !ytKeyIsDead(index) ? index : -1;
  }).filter(function (index) { return index >= 0; });

  if (!availableIndexes.length) {
    recordApiEvent('all_keys_exhausted', {
      errorCode: 'ALL_KEYS_EXHAUSTED',
      errorClass: 'all_keys_unavailable',
      details: { attemptCount: 0 }
    });
    const error = new Error('All configured YouTube API keys are exhausted or unavailable.');
    error.code = 'ALL_KEYS_EXHAUSTED';
    throw error;
  }

  const attempted = new Set();
  let lastError;
  while (attempted.size < availableIndexes.length) {
    const candidates = availableIndexes.filter(function (index) { return !attempted.has(index); });
    let index;
    if (YT_KEY_MODE === 'random') {
      index = candidates[Math.floor(Math.random() * candidates.length)];
    } else {
      index = candidates.find(function (candidate) { return candidate >= ytActiveKeyIndex; });
      if (index === undefined) index = candidates[0];
    }
    attempted.add(index);
    const attempt = ++attemptNumber;

    const paramsForAttempt = new URLSearchParams(requestParams);
    paramsForAttempt.set('key', keys[index]);
    recordApiEvent('api_attempt_started', {
      attempt: attempt,
      keyIndex: index,
      details: { rotationMode: YT_KEY_MODE === 'random' ? 'random' : 'sequential' }
    });
    let response;
    try {
      response = await fetch(baseUrl + '?' + paramsForAttempt.toString());
    } catch (error) {
      recordApiEvent('api_network_failed', { attempt: attempt, keyIndex: index, errorClass: 'network' });
      recordApiEvent('api_attempt_failed', { attempt: attempt, keyIndex: index, errorClass: 'network' });
      if (pendingRotation) {
        recordApiEvent('key_rotation_failed', {
          attempt: attempt,
          keyIndex: index,
          fromKeyIndex: pendingRotation.from,
          toKeyIndex: pendingRotation.to,
          outcome: 'network_error'
        });
        pendingRotation = null;
      }
      throw error;
    }

    let payload;
    try { payload = await response.json(); } catch (error) {
      recordApiEvent('api_response_parse_failed', { attempt: attempt, keyIndex: index, httpStatus: response.status, errorClass: 'response_parse' });
      recordApiEvent('api_attempt_failed', { attempt: attempt, keyIndex: index, httpStatus: response.status, errorClass: 'response_parse' });
      if (pendingRotation) {
        recordApiEvent('key_rotation_failed', {
          attempt: attempt,
          keyIndex: index,
          fromKeyIndex: pendingRotation.from,
          toKeyIndex: pendingRotation.to,
          outcome: 'response_parse_error'
        });
        pendingRotation = null;
      }
      throw error;
    }
    if (response.ok) {
      recordApiEvent('api_attempt_succeeded', { attempt: attempt, keyIndex: index, httpStatus: response.status });
      if (pendingRotation) {
        recordApiEvent('key_rotation_succeeded', {
          attempt: attempt,
          keyIndex: index,
          fromKeyIndex: pendingRotation.from,
          toKeyIndex: pendingRotation.to,
          outcome: 'request_succeeded'
        });
        pendingRotation = null;
      }
      return payload;
    }

    lastError = ytApiError(response.status, payload);
    const quotaFailure = ytIsQuotaFailure(payload && payload.error);
    const keyRelatedFailure = ytIsKeyRelatedFailure(response.status, payload && payload.error);
    recordApiEvent('api_attempt_failed', {
      attempt: attempt,
      keyIndex: index,
      httpStatus: response.status,
      errorCode: ytDiagnosticApiCode(payload && payload.error),
      apiReason: ytDiagnosticApiReason(payload && payload.error),
      errorClass: quotaFailure ? 'api_quota' : (keyRelatedFailure ? 'api_key_configuration' : 'api_other')
    });
    if (pendingRotation) {
      recordApiEvent('key_rotation_failed', {
        attempt: attempt,
        keyIndex: index,
        fromKeyIndex: pendingRotation.from,
        toKeyIndex: pendingRotation.to,
        httpStatus: response.status,
        apiReason: ytDiagnosticApiReason(payload && payload.error),
        outcome: keyRelatedFailure ? 'key_rejected' : 'api_error'
      });
      pendingRotation = null;
    }
    if (!keyRelatedFailure) throw lastError;

    if (quotaFailure) ytMarkQuotaKeyDead(index);
    else ytSessionDeadIndexes.add(index);
    const remaining = availableIndexes.filter(function (candidate) {
      return keys[candidate] && !attempted.has(candidate) && !ytKeyIsDead(candidate);
    });
    if (remaining.length) {
      const priorIndex = index;
      const nextIndex = YT_KEY_MODE === 'random'
        ? remaining[Math.floor(Math.random() * remaining.length)]
        : (remaining.find(function (candidate) { return candidate > priorIndex; }) ?? remaining[0]);
      recordApiEvent('key_rotation_attempted', {
        attempt: attempt,
        keyIndex: priorIndex,
        fromKeyIndex: priorIndex,
        toKeyIndex: nextIndex,
        httpStatus: response.status,
        apiReason: ytDiagnosticApiReason(payload && payload.error),
        rotationOccurred: true,
        details: { rotationMode: YT_KEY_MODE === 'random' ? 'random' : 'sequential' }
      });
      pendingRotation = { from: priorIndex, to: nextIndex };
      ytLogRotation(priorIndex, nextIndex);
      if (YT_KEY_MODE !== 'random') ytActiveKeyIndex = nextIndex;
    }
  }

  const configurationFailure = lastError && !ytIsQuotaFailure(lastError);
  const error = new Error(configurationFailure
    ? 'All available YouTube API keys failed due to key or configuration errors: ' + lastError.message
    : 'All configured YouTube API keys are exhausted.');
  error.code = 'ALL_KEYS_EXHAUSTED';
  error.cause = lastError;
  recordApiEvent('all_keys_exhausted', {
    attempt: attemptNumber,
    errorCode: 'ALL_KEYS_EXHAUSTED',
    httpStatus: lastError && lastError.status,
    apiReason: lastError && ytDiagnosticApiReason(lastError),
    errorClass: configurationFailure ? 'key_configuration' : 'quota',
    details: {
      attemptCount: attemptNumber,
      attemptedKeyIndexes: Array.from(attempted)
    }
  });
  throw error;
}

// ---------- 1. 데이터 ----------
const SAMPLE_DUR = 24;
function makeLine(at, parts) { // [글자, 길이(초)] 조각으로 단어 타이밍 만들기 (데모용)
let c = at;
return { at: at, text: parts.map(function (p) { return p[0]; }).join(''), words: parts.map(function (p) {
const w = { start: c, end: c + p[1], text: p[0] }; c += p[1]; return w; }) };
}
const SAMPLE_LYRICS = finalizeLyrics([
  makeLine(0,  [['불 ', .5], ['꺼진 ', .6], ['방, ', .7], ['화면이 ', .8], ['켜지면', 1]]),
  makeLine(4,  [['익숙한 ', .9], ['반주가 ', .9], ['날 ', .5], ['불러', 1]]),
  makeLine(8,  [['마이크를 ', 1.1], ['꼭 ', .5], ['쥐고서', 1.2]]),
  makeLine(12, [['오늘 ', .7], ['밤 ', .6], ['주인공은 ', 1.2], ['나', .9]]),
  makeLine(16, [['네온 ', .8], ['빛 ', .6], ['따라 ', .8], ['흘러가', 1.2]]),
  makeLine(20, [['멈추지 ', 1], ['말고 ', .8], ['노래해', 1.4]])
]);

const FONTS = [
  { name: 'IBM Plex Sans KR', label: 'IBM Plex Sans KR (기본 고딕)', weights: [400, 500, 700] },
  { name: 'Black Han Sans', label: '검은고딕 (굵고 강하게)', weights: [400] },
  { name: 'Jua', label: '주아 (둥글고 귀엽게)', weights: [400] },
  { name: 'Hi Melody', label: '하이멜로디 (손글씨)', weights: [400] },
  { name: 'Nanum Pen Script', label: '나눔펜 (펜글씨)', weights: [400] },
  { name: 'Gowun Batang', label: '고운바탕 (서정적인 명조)', weights: [700] },
  { name: 'Gasoek One', label: 'Gasoek One', weights: [400] },
  { name: '느좋체', label: '느좋체', weights: [400, 700] },
  { name: '둥근모꼴', label: '둥근모꼴', weights: [400] },
  { name: '페이퍼로지', label: '페이퍼로지 (기본 고딕)', weights: [700] },
  { name: '나눔명조', label: '나눔명조', weights: [400] },
  { name: 'Bagel Fat One', label: 'Bagel Fat One', weights: [400] },
  // ↓ 새로 추가 (웹폰트는 style.css 맨 위 @font-face에서 불러와요)
  { name: '떡상체', label: '떡상체 (크고 유쾌한 썸네일체)', weights: [400] },
  { name: 'HS활공굴림', label: 'HS활공굴림 (산뜻한 정사각 고딕)', weights: [300, 400, 500, 700] },
  { name: '어비 베이비체', label: '어비 베이비체 (귀여운 손글씨)', weights: [400] },
  { name: '배민 꾸불림체', label: '배민 꾸불림체 (꾸불꾸불 손글씨)', weights: [400] },
  { name: '던파 연단된 칼날', label: '던파 연단된 칼날 (게임·메탈)', weights: [500, 700] }
];

const DEFAULT_PALETTE = ['#9EADB8', '#A99BAF', '#D6A0AA', '#F2EEE8', '#25252A'];

// 추천 테마: 키 이름이 S(현재 설정)의 키와 같아서 Object.assign으로 그대로 적용돼요
const THEMES = {
  hangang: {
    name: '한강 야경 발라드',
    desc: '도시 야경 + 파란 글로우, 가사가 천천히 들어와요.',
    bg: 'night', font: 'HS활공굴림', color: '#9EADB8', motion: 'none',
    speed: 3, intensity: 35, size: 52, align: 'center', posX: 50,
    posY: 72, display: 'whole', showNext: false
  },
  disco: {
    name: 'Y2K 디스코',
    desc: '보랏빛 네온 + 핑크 가사, 박자에 맞춰 쿵쿵 커져요.',
    bg: 'led', font: 'Black Han Sans', color: '#D6A0AA', motion: 'scale',
    speed: 6, intensity: 55, size: 60, align: 'center', posX: 50,
    posY: 50, display: 'whole', showNext: false
  },
  tv: {
    name: '레트로 브라운관',
    desc: '옛날 노래방 TV 느낌. 아래에서 색이 차오르는 정석 스타일.',
    bg: 'tv', font: 'Jua', color: '#D6A0AA', motion: 'none',
    speed: 3, intensity: 20, size: 54, align: 'center', posX: 50,
    posY: 84, display: 'fill', showNext: true
  },
  punk: {
    name: '네온 펑크',
    desc: '어두운 단색 + 노랑 가사를 왼쪽 위에 크게, 강하게 흔들려요.',
    bg: 'solid', bgColor: '#1f1a24', font: 'Black Han Sans',
    color: '#F2EEE8', motion: 'shake', speed: 8, intensity: 70,
    size: 64, align: 'left', posX: 8, posY: 18, display: 'whole',
    showNext: false
  }
};

// ---------- 2. 현재 상태 ----------
// 이 객체의 키 = index.html 입력창의 id. 입력을 바꾸면 자동으로 여기에 반영돼요.
const S = {
  bg: 'night', bgColor: '#2a2840', palette: null,
  font: 'IBM Plex Sans KR', color: '#9EADB8', size: 52, align: 'center',
  posX: 50, posY: 70,
  display: 'whole', showNext: false,
  motion: 'none', speed: 3, intensity: 35,
  bassOn: false, bassAmt: 60,
  viz: 'none', vizColor: '#9EADB8', vizSens: 60,
  lyricOffset: 0 // 가사 싱크 보정(초). + 이면 가사가 더 빨리 나와요
};

Object.assign(S, {bg:'solid',bgColor:'#e9e5dc',bg2:'#c0a9d2',bg3:'#dfa3b9',font:'IBM Plex Sans KR',color:'#242520',accent:'#8e496b',weight:700,size:64,posX:50,posY:50,textEffect:'solid',stroke:2,letterSpacing:0,orientation:'horizontal',entrance:'fade',exit:'fade',experimental:'none',speed:1,intensity:60,copies:5,slices:90,spacing:12,motionSeconds:0,enterTime:.65,exitTime:.45,bgSpeed:.6,imageEffect:'none',imageMotion:'none',imageStrength:100,imageZoom:100,imageX:50,imageY:50,imageId:null,snow:false,snowAmount:0});
let lyrics = SAMPLE_LYRICS; // 현재 가사 [{at, text}]
let customLyrics = false;   // LRC로 바꿨는지
let t = 0;                  // 재생 위치(초)
let clock = 0;              // 모션용 시계(초)
let playing = false;
let seeking = false;
let flowMode = 'editor'; // 'editor' | 'play'

// 오디오 (업로드한 mp3/wav)
let audio = null, audioCtx = null, analyser = null, audioUrl = null, audioMediaSourceNode = null;
let freqData = null, timeData = null;
let bass = 0, bassPeak = 0.3;

// ---------- YouTube Player ----------
let audioSource = 'sample'; // sample | local | youtube
let ytPlayer = null;
let ytReady = false;
let selectedVideoId = null;
let pendingVideoId = null;
let ytDuration = 0;
const ytFailedVideoIds = new Set();
let ytRenderedSearchSnapshot = [];
let ytSelectedSearchSnapshot = null;
let ytSelectedSearchIndex = -1;
let ytSelectionOrigin = 'direct';
let ytFallbackInProgress = false;
let ytPendingFallbackVideoId = null;
// 가사 채우기 설정 — 단어 타이밍 없는 줄: 'estimate'(추정) | 'line'(줄 전체 한 번에) / 단어 있는 줄: 'smooth' | 'word'(단어 단위로 한 번에)
const KARAOKE_FALLBACK = 'estimate', KARAOKE_WORD_STYLE = 'smooth';
// YouTube 재생 위치 보간용
let ytSmooth = 0, ytLastRaw = -1, ytAnchorT = 0, ytAnchorPerf = 0, ytHoldUntil = 0, ytLastT = 0;
window.onYouTubeIframeAPIReady = function () {
  ytPlayer = new YT.Player('youtubePlayer', {
    width: '100%',
    height: '100%',
    playerVars: { playsinline: 1, controls: 1, rel: 0 },
    events: {
      onReady: function () {
        ytReady = true;
        if (pendingVideoId && audioSource === 'youtube') {
          ytPlayer.loadVideoById(pendingVideoId);
          pendingVideoId = null;
        }
      },
      onStateChange: function (event) {
        if (audioSource !== 'youtube') return;
        if (event.data === YT.PlayerState.PLAYING) {
          playing = true;
          ytDuration = ytPlayer.getDuration() || 0;
          prefillLyricsQueryFromYouTube();
          $('playBtn').textContent = '일시정지';
          setYt('YouTube 재생 중');
          if (ytPendingFallbackVideoId && event.target === ytPlayer && audioSource === 'youtube') {
            let observedVideoId = null;
            try {
              if (event.target.getVideoData) observedVideoId = event.target.getVideoData().video_id || null;
            } catch (err) {}
            if (observedVideoId === ytPendingFallbackVideoId && observedVideoId === selectedVideoId &&
                ytSelectionOrigin === 'search' &&
                ytSelectedSearchSnapshot && ytSelectedSearchSnapshot[ytSelectedSearchIndex]?.videoId === observedVideoId) {
              ytSafeRecordDiagnosticEvent({
                category: 'recovery', source: 'youtube_iframe', event: 'fallback_recovered',
                observedVideoId: observedVideoId, selectedVideoId: selectedVideoId,
                selectionOrigin: ytSelectionOrigin, resultIndex: ytSelectedSearchIndex,
                fallbackOccurred: true
              });
              ytPendingFallbackVideoId = null;
            }
          }
        }
        if (event.data === YT.PlayerState.PAUSED) {
          playing = false;
          $('playBtn').textContent = '재생';
        }
        if (event.data === YT.PlayerState.ENDED) {
          playing = false;
          t = 0;
          $('playBtn').textContent = '재생';
        }
      },
      onError: function (event) {
        let playerVideoId = null;
        let playerState = null;
        try {
          if (event.target && event.target.getVideoData) {
            playerVideoId = event.target.getVideoData().video_id || null;
          }
          if (event.target && event.target.getPlayerState) playerState = event.target.getPlayerState();
        } catch (err) {}

        const callbackTargetMatchesPlayer = event.target === ytPlayer;
        const selectionMatchesObservedVideo = !!playerVideoId && playerVideoId === selectedVideoId;
        const fallbackEligible = [100, 101, 150].includes(event.data) && callbackTargetMatchesPlayer &&
          audioSource === 'youtube' && selectionMatchesObservedVideo && ytSelectionOrigin === 'search' &&
          !!ytSelectedSearchSnapshot && ytSelectedSearchSnapshot[ytSelectedSearchIndex]?.videoId === playerVideoId &&
          !ytFailedVideoIds.has(playerVideoId);
        ytSafeRecordDiagnosticEvent({
          category: 'playback_failure', source: 'youtube_iframe', event: 'iframe_playback_error',
          errorCode: event.data, observedVideoId: playerVideoId, selectedVideoId: selectedVideoId,
          selectionOrigin: ytSelectionOrigin, resultIndex: ytSelectedSearchIndex,
          fallbackEligible: fallbackEligible,
          details: {
            callbackTargetMatchesPlayer: callbackTargetMatchesPlayer,
            selectionMatchesObservedVideo: selectionMatchesObservedVideo
          }
        });

        // Ignore callbacks that can be identified as belonging to another loaded video.
        if (callbackTargetMatchesPlayer && playerVideoId && selectedVideoId && playerVideoId !== selectedVideoId) {
          ytSafeRecordDiagnosticEvent({
            category: 'playback_failure', source: 'youtube_iframe', event: 'iframe_error_ignored',
            errorCode: event.data, observedVideoId: playerVideoId, selectedVideoId: selectedVideoId,
            selectionOrigin: ytSelectionOrigin, fallbackEligible: false,
            details: { reason: 'player_video_mismatch' }
          });
          return;
        }

        playing = false;
        $('playBtn').textContent = '재생';
        const messages = {
          2: '잘못된 영상 ID입니다.',
          5: 'HTML5 플레이어 오류입니다.',
          100: '영상을 찾을 수 없거나 삭제되었습니다.',
          101: '이 영상은 외부 사이트에서 재생할 수 없습니다.',
          150: '이 영상은 외부 사이트에서 재생할 수 없습니다.'
        };
        setYt(messages[event.data] || 'YouTube 재생 오류가 발생했습니다.');

        if (!fallbackEligible) {
          let reason = 'error_not_fallback_code';
          if (!callbackTargetMatchesPlayer) reason = 'player_mismatch';
          else if (audioSource !== 'youtube') reason = 'source_not_youtube';
          else if (!playerVideoId) reason = 'video_id_unavailable';
          else if (!selectionMatchesObservedVideo) reason = 'selected_video_mismatch';
          else if (ytSelectionOrigin !== 'search') reason = 'selection_not_search';
          else if (!ytSelectedSearchSnapshot || ytSelectedSearchSnapshot[ytSelectedSearchIndex]?.videoId !== playerVideoId) reason = 'snapshot_mismatch';
          else if (ytFailedVideoIds.has(playerVideoId)) reason = 'already_blacklisted';
          ytSafeRecordDiagnosticEvent({
            category: 'playback_failure', source: 'youtube_iframe', event: 'iframe_error_ignored',
            errorCode: event.data, observedVideoId: playerVideoId, selectedVideoId: selectedVideoId,
            selectionOrigin: ytSelectionOrigin, resultIndex: ytSelectedSearchIndex,
            fallbackEligible: false, details: { reason: reason }
          });
        }
        if (ytPendingFallbackVideoId && playerVideoId === ytPendingFallbackVideoId) ytPendingFallbackVideoId = null;

        if (![100, 101, 150].includes(event.data) || event.target !== ytPlayer ||
            audioSource !== 'youtube' || !playerVideoId || playerVideoId !== selectedVideoId ||
            ytSelectionOrigin !== 'search' ||
            !ytSelectedSearchSnapshot || ytSelectedSearchSnapshot[ytSelectedSearchIndex]?.videoId !== playerVideoId ||
            ytFailedVideoIds.has(playerVideoId)) return;

        ytFailedVideoIds.add(playerVideoId);
        ytSafeRecordDiagnosticEvent({
          category: 'blacklist', source: 'youtube_iframe', event: 'video_blacklisted',
          errorCode: event.data, videoId: playerVideoId, selectionOrigin: ytSelectionOrigin,
          resultIndex: ytSelectedSearchIndex, fallbackOccurred: true
        });
        fallbackToNextYouTubeSearchResult();
      }
    }
  });
};

// ---------- 3. p5 기본 함수 ----------
function setup() {
  const c = createCanvas(W, H); c.parent('stage'); pixelDensity(1);
  AssetEngine.init(); 
  if (typeof initFlow === 'function') initFlow();
  initVideoExport();
}
function draw() {
  const dt = Math.min(.1, (deltaTime || 16) / 1000);
  clock += dt; updateTime(dt); updateAudioData();
  const ln = currentLine();
  Studio.follow(ln.idx);
  const ctx = drawingContext;
  Studio.render(ctx, ln);
  updateBar();
}

// ---------- 4. 시간 · 가사 ----------
function duration() {
  if (audioSource === 'youtube' && ytDuration > 0) return ytDuration;
  if (audioSource === 'local' && audio && Number.isFinite(audio.duration)) {
    return audio.duration || SAMPLE_DUR;
  }
  return customLyrics ? lyrics[lyrics.length - 1].at + 4 : SAMPLE_DUR;
}

// YouTube getCurrentTime()은 값이 띄엄띄엄 바뀜 → 마지막 값 기준으로 시간을 흘려보내고, 새 값이 오면 부드럽게 보정
function ytTimeSmoothed(dt, state) {
  const raw = ytPlayer.getCurrentTime() || 0, now = performance.now();
  const rate = (ytPlayer.getPlaybackRate && ytPlayer.getPlaybackRate()) || 1;
  if (raw !== ytLastRaw) { ytLastRaw = raw; ytAnchorT = raw; ytAnchorPerf = now; }
  if (state !== 1) { ytSmooth = raw; return raw; } // 1 = 재생 중. 일시정지·버퍼링은 보간 없이 그대로
  const est = Math.min(ytAnchorT + (now - ytAnchorPerf) / 1000 * rate, ytAnchorT + 0.5);
  const err = est - ytSmooth;
  if (Math.abs(err) > 0.4) ytSmooth = est; else ytSmooth += dt * rate + err * 0.12;
  return ytSmooth;
}

function updateTime(dt) {
  if (audioSource === 'youtube') {
    if (ytPlayer && ytReady && selectedVideoId) {
      const now = performance.now();
      // 다른 코드가 t를 바꿨다 = 탐색(seek) → 0.4초간 플레이어의 (아직 옛날일 수 있는) 값을 무시
      if (Math.abs(t - ytLastT) > 0.05) { ytSmooth = t; ytLastRaw = -1; ytHoldUntil = now + 400; }
      if (now >= ytHoldUntil) {
        const st = ytPlayer.getPlayerState ? ytPlayer.getPlayerState() : -1;
        if (st === 1 || st === 2 || st === 3) { // 재생 · 일시정지 · 버퍼링일 때만 읽음
          t = ytTimeSmoothed(dt, st);
          ytDuration = ytPlayer.getDuration() || ytDuration;
        }
      }
      ytLastT = t;
    }
    return;
  }

  if (audioSource === 'local' && audio) {
    if (playing) {
      t = audio.currentTime;
      if (audio.ended) {
        playing = false;
        t = 0;
        $('playBtn').textContent = '재생';
      }
    }
    return;
  }

  if (playing) {
    t += dt;
    if (t >= duration()) {
      t = 0;
      playing = false;
      $('playBtn').textContent = '재생';
    }
  }
}

function restart() {
  t = 0;
  if (audioSource === 'youtube' && ytPlayer && ytReady) {
    ytPlayer.seekTo(0, true);
    return;
  }
  if (audioSource === 'local' && audio) {
    audio.currentTime = 0;
    if (playing) audio.play().catch(() => {});
  }
}

// 지금 시간에 맞는 줄과 진행도 계산
// 이분 탐색: 지금 시간에 해당하는 줄 (첫 가사 전이면 -1)
function findLine(tt) {
  if (!lyrics.length || tt < lyrics[0].at) return -1;
  let lo = 0, hi = lyrics.length - 1, idx = 0;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (lyrics[m].at <= tt) { idx = m; lo = m + 1; } else hi = m - 1; }
  return idx;
}

// 빈 줄(간주)을 건너뛰고 앞/뒤 가사 찾기
function neighborText(idx, dir) {
  for (let i = idx + dir; i >= 0 && i < lyrics.length; i += dir) if (lyrics[i].text.trim()) return lyrics[i].text;
  return '';
}

// 단어 타이밍 → 줄 너비 대비 채움 비율(0~1)
function wordFill(e, tt) {
  if (!e._segs) return null;
  let cDone = 0, cCur = 0;
  for (const sg of e._segs) {
    if (tt >= sg.e) { cDone = cCur = sg.c1; continue; }
    if (tt >= sg.s) {
      cDone = sg.c0;
      cCur = sg.c0 + (sg.c1 - sg.c0) * (KARAOKE_WORD_STYLE === 'word' ? 1 : clamp01((tt - sg.s) / (sg.e - sg.s)));
    }
    break;
  }
  const cw = e._cw, n = cw.length - 1, i = Math.min(n, Math.floor(cCur));
  const w = cw[i] + (i < n ? (cCur - i) * (cw[i + 1] - cw[i]) : 0);
  return { fill: cw[n] ? clamp01(w / cw[n]) : 0, cDone: cDone, cCur: cCur };
}

// 지금 시간에 맞는 줄과 진행도 계산
function currentLine() {
  const D = duration();
  const globalLyricTime = t + (S.lyricOffset || 0); // 기존 전역 보정은 한 번 적용
  const tt = audioSource === 'youtube' && selectedVideoId
    ? YouTubeLyricSync.getLyricTime(selectedVideoId, globalLyricTime)
    : globalLyricTime;
  const idx = findLine(tt);
  if (idx < 0) return {idx:-1,text:'',next:neighborText(-1,1),prog:0,fill:0,localTime:Math.max(0,tt),span:Math.max(.001,lyrics[0].at)};
  const e = lyrics[idx], start = e.at;
  const end = idx + 1 < lyrics.length ? lyrics[idx + 1].at : D;
  const span = Math.max(0.001, end - start);
  const n = Array.from(e.text).length;
  const wf = wordFill(e, tt);
  let fill;
  if (wf) fill = wf.fill;                                  // 단어 타이밍 있음: 실제 시간대로 채움
  else if (KARAOKE_FALLBACK === 'line') fill = tt >= start ? 1 : 0;
  else fill = clamp01((tt - start) / Math.min(span, Math.max(1.2, n * 0.3))); // 없음: 줄 길이로 추정 (기존 방식)
  return {
    idx: idx,
    localTime: Math.max(0, Math.min(span, tt - start)),
    span: span,
    text: e.text,
    next: neighborText(idx, 1),
    prog: clamp01((tt - start) / span),
    fill: fill,
    exact: !!wf, cDone: wf ? wf.cDone : 0, cCur: wf ? wf.cCur : 0, n: n
  };
}
// 글자 폭 대략값 (한글 1 · 공백/문장부호 좁게 · 영문/숫자 중간)
function charWeight(ch) {
  return ch === ' ' ? 0.35 : /[.,!?'"’‘“”…~·:;()\-]/.test(ch) ? 0.4 : /[A-Za-z0-9]/.test(ch) ? 0.58 : 1;
}

// 가사 목록 마무리: 글자 폭 누적값 + 단어별 글자 범위 계산
function finalizeLyrics(list) {
  list.forEach(function (e, i) {
    const nextAt = i + 1 < list.length ? list[i + 1].at : null;
    const chars = Array.from(e.text);
    e._cw = [0];
    chars.forEach(function (c, k) { e._cw.push(e._cw[k] + charWeight(c)); });
    e._segs = null;
    if (!(e.words && e.words.length)) return;
    let c0 = 0;
    const segs = e.words.map(function (w) {
      const L = Array.from(w.text).length;
      const we = Math.max(w.end != null ? w.end : (nextAt != null ? nextAt : w.start + 1.5), w.start + 0.05);
      const sg = { s: w.start, e: we, c0: c0, c1: c0 + L };
      c0 += L;
      return sg;
    });
    if (c0 === chars.length) e._segs = segs; // 글자 수가 안 맞으면 단어 타이밍을 쓰지 않음
  });
  return list;
}

// Enhanced LRC 한 줄의 <mm:ss.xx> 단어 태그 읽기 → {text, words}
function parseWordTags(rest) {
  const re = /<(\d+):(\d+(?:\.\d+)?)>/g, tags = [];
  let m;
  while ((m = re.exec(rest))) tags.push({ time: +m[1] * 60 + parseFloat(m[2]), idx: m.index, len: m[0].length });
  if (!tags.length) return { text: rest.trim(), words: null };
  const segs = [];
  if (rest.slice(0, tags[0].idx).trim()) segs.push({ start: null, end: tags[0].time, text: rest.slice(0, tags[0].idx) });
  tags.forEach(function (tg, i) {
    const nx = tags[i + 1], txt = rest.slice(tg.idx + tg.len, nx ? nx.idx : rest.length);
    if (txt) segs.push({ start: tg.time, end: nx ? nx.time : null, text: txt });
  });
  if (segs.length) {
    segs[0].text = segs[0].text.replace(/^\s+/, '');
    segs[segs.length - 1].text = segs[segs.length - 1].text.replace(/\s+$/, '');
  }
  const kept = segs.filter(function (s) { return s.text; });
  return kept.length ? { text: kept.map(function (s) { return s.text; }).join(''), words: kept } : { text: '', words: null };
}

function parseLRC(lrc) {
  const out = [];
  (lrc || '').split('\n').forEach(function (line) {
    const re = /\[(\d+):(\d+(?:\.\d+)?)\]/g;
    let m;
    const stamps = [];
    while ((m = re.exec(line))) stamps.push(m);
    if (!stamps.length) return;
    const p = parseWordTags(line.replace(/\[[^\]]*\]/g, ''));
    const base = +stamps[0][1] * 60 + parseFloat(stamps[0][2]);
    stamps.forEach(function (st) {
      const at = +st[1] * 60 + parseFloat(st[2]), sh = at - base; // 같은 줄이 여러 번(후렴)이면 단어 시간도 같이 이동
      out.push({ at: at, text: p.text, words: p.words && p.words.map(function (w) {
        return { start: w.start == null ? at : w.start + sh, end: w.end == null ? null : w.end + sh, text: w.text };
      }) });
    });
  });
  out.sort((a,b)=>a.at-b.at);
  const unique=[];
  for(const row of out) { const last=unique[unique.length-1]; if(last && last.at===row.at) { last.text=[last.text,row.text].filter(Boolean).join(' / '); last.words=null; } else unique.push(row); }
  if(unique.length && unique[0].at>0) unique.unshift({at:0,text:''});
  return finalizeLyrics(unique);
}

// ---------- 5. 오디오 · 베이스 ----------
function loadAudioFile(file) {
  // 1) 먼저 파일을 검사해요 (잘못된 파일이면 아무 상태도 바꾸지 않음)
  if (!file) return;
  if (!/\.(mp3|wav)$/i.test(file.name)) {
    setMsg('mp3 또는 wav 파일만 올릴 수 있어요.');
    return;
  }

  // 2) YouTube 정지 → 기존 오디오 해제 → 로컬 모드로 전환
  if (ytPlayer && ytReady) ytPlayer.pauseVideo();
  pendingVideoId=null;
  releaseAudio();
  audioSource = 'local';
  if (typeof Studio !== 'undefined') Studio.updateYouTubeSyncControl();
  $('playerDock').hidden=true;
  setYt('MP3/WAV 파일을 사용 중입니다.');

  audioUrl = URL.createObjectURL(file);
  const a = new Audio();
  a.preload = 'auto';
  a.src = audioUrl;
  a.onerror = function () {
    if (audio === a) {
      releaseAudio();
      $('audioName').textContent = '음원 파일을 읽을 수 없어요. 다른 파일로 시도해 주세요.';
    }
  };
  audio = a;

  // 이미 교체된 예전 오디오의 늦은 이벤트는 무시 (audio !== a)
  a.addEventListener('play', function () {
    if (audio !== a) return;
    playing = true;
    $('playBtn').textContent = '일시정지';
  });
  a.addEventListener('pause', function () {
    if (audio !== a) return;
    playing = false;
    $('playBtn').textContent = '재생';
  });
  a.addEventListener('ended', function () {
    if (audio !== a) return;
    playing = false;
    t = 0;
    $('playBtn').textContent = '재생';
  });

  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const src = audioMediaSourceNode = audioCtx.createMediaElementSource(a);
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.6;
    src.connect(analyser);
    analyser.connect(audioCtx.destination);
    freqData = new Uint8Array(analyser.frequencyBinCount);
    timeData = new Uint8Array(analyser.fftSize);
  } catch (e) {
    analyser = null;
  }

  t = 0;
  $('audioName').textContent = file.name + ' · ' + (file.size / 1048576).toFixed(1) + 'MB';
}

function releaseAudio() {
  if (audio) {
    audio.onerror = null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }
  if (audioCtx) {
    try { audioCtx.close(); } catch (e) {}
  }
  if (audioUrl) URL.revokeObjectURL(audioUrl);

  audio = null;
  audioCtx = null;
  analyser = null;
  audioMediaSourceNode = null;
  audioUrl = null;
  freqData = null;
  timeData = null;
  bass = 0;
  bassPeak = 0.3;
  playing = false;
  t = 0;

  const pb = $('playBtn');
  if (pb) pb.textContent = '재생';
}

// 매 프레임: 주파수 데이터와 베이스 레벨(0~1) 갱신
function updateAudioData() {
  if (audioSource === 'local' && audio) {
    if (analyser && !audio.paused) {
      analyser.getByteFrequencyData(freqData);
      analyser.getByteTimeDomainData(timeData);

      // 저음 20~150Hz 구간의 평균
      const binHz = audioCtx.sampleRate / analyser.fftSize;
      const lo = Math.max(1, Math.round(20 / binHz));
      const hi = Math.max(lo + 1, Math.round(150 / binHz));
      let sum = 0, n = 0;

      for (let i = lo; i <= hi && i < freqData.length; i++) {
        sum += freqData[i];
        n++;
      }

      const raw = n ? sum / n / 255 : 0;
      bassPeak = Math.max(raw, bassPeak * 0.998); // 곡마다 음량이 달라서 최고치를 따라감
      const norm = Math.min(1, raw / Math.max(bassPeak, 0.25));
      bass = Math.max(norm * norm, bass * 0.9); // 빨리 커지고 천천히 줄어듦
    } else {
      bass *= 0.85; // 일시정지 중엔 서서히 줄어듦
    }
  } else {
    // YouTube / 샘플: IFrame은 오디오 데이터를 주지 않아서 120BPM 가짜 박자
    const beat = Math.pow(1 - ((t * 2) % 1), 3);
    bass = playing ? beat : bass * 0.85;
  }
}

// ---------- 6. 모션 ----------
function motionValues() {
  const k = S.intensity / 100, w = clock * S.speed * 0.6;
  let tx = 0, ty = 0, rot = 0, sc = 1, alpha = 1;

  if (S.motion === 'shake') tx = Math.sin(w * 2.2) * k * 18;
  if (S.motion === 'rotate') rot = Math.sin(w) * k * 8;
  if (S.motion === 'scale') sc = 1 + Math.sin(w * 1.4) * k * 0.18;
  if (S.motion === 'float') ty = Math.sin(w * 0.8) * k * 16;
  if (S.motion === 'flicker') {
    alpha = (Math.sin(w * 11) * Math.sin(w * 3.7) > 0.55) ? 1 - k * 0.7 : 1;
  }
  if (S.bassOn) sc *= 1 + bass * (S.bassAmt / 100) * 0.22;

  return { tx: tx, ty: ty, rot: rot, sc: sc, alpha: alpha };
}

// ---------- 7. 그리기 ----------
const SKY = [38, 62, 45, 80, 55, 70, 40, 90, 58, 66, 44, 75, 52, 36];

function drawBackground(ctx) {
  const P = S.palette || DEFAULT_PALETTE;
  let g;
  ctx.save();

  if (S.bg === 'night') {
    g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1d1c28');
    g.addColorStop(0.58, '#40395a');
    g.addColorStop(1, '#1a1923');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const ch = H * 0.46; // 건물이 서 있는 영역 높이
    SKY.forEach(function (h, j) {
      const bx = j * 0.072 * W;
      const bw = 0.064 * W;
      const bh = h / 100 * ch;
      const bb = H - ch * 0.2;
      ctx.fillStyle = '#131119';
      ctx.fillRect(bx, bb - bh, bw, bh);
      ctx.strokeStyle = 'rgba(214,160,170,.16)';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, bb - bh + 0.5, bw - 1, bh - 1);
    });

    g = ctx.createLinearGradient(0, H - ch * 0.22, 0, H); // 물
    g.addColorStop(0, 'rgba(92,104,128,.85)');
    g.addColorStop(1, '#14141c');
    ctx.fillStyle = g;
    ctx.fillRect(0, H - ch * 0.22, W, ch * 0.22);

  } else if (S.bg === 'led') {
    const cx = W * 0.5, cy = H * 0.35;
    const rx = W * 0.5 * Math.SQRT2, ry = H * 0.65 * Math.SQRT2;
    ctx.translate(cx, cy);
    ctx.scale(rx / ry, 1); // 타원형 그라데이션
    g = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
    g.addColorStop(0, '#7a5a82');
    g.addColorStop(0.6, '#3a2a48');
    g.addColorStop(1, '#1b1620');
    ctx.fillStyle = g;
    ctx.fillRect(-cx * ry / rx, -cy, W * ry / rx, H);

  } else if (S.bg === 'tv') {
    g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#9fb0be');
    g.addColorStop(0.55, '#c9b7ae');
    g.addColorStop(1, '#43303b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,.18)'; // 주사선
    for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 2);

  } else if (S.bg === 'palette') {
    const L = (W + H) * Math.SQRT1_2 / 2, d = Math.SQRT1_2 * L;
    g = ctx.createLinearGradient(W / 2 - d, H / 2 - d, W / 2 + d, H / 2 + d);
    g.addColorStop(0, P[4]);
    g.addColorStop(0.55, P[1]);
    g.addColorStop(1, P[0]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

  } else {
    ctx.fillStyle = S.bgColor;
    ctx.fillRect(0, 0, W, H);
  }

  ctx.restore();
}

function drawViz(ctx) {
  if (S.viz === 'none') return;

  const sens = S.vizSens / 100, amp = playing ? 1 : 0.18;
  const realAudio = audioSource === 'local' && analyser && audio && !audio.paused && playing;
  ctx.save();

  if (S.viz === 'bars') {
    const n = 32, left = W * 0.04, inner = W * 0.92, gap = inner * 0.005;
    const bw = (inner - gap * (n - 1)) / n;
    const boxH = H * 0.24, base = H * 0.97;

    ctx.globalAlpha = 0.85;
    ctx.fillStyle = S.vizColor;
    ctx.shadowColor = S.vizColor;
    ctx.shadowBlur = 8;

    for (let i = 0; i < n; i++) {
      let v;
      if (realAudio && freqData) {
        // 실제 주파수: 낮은 음을 넓게 보이도록 제곱 간격
        const bin = Math.min(freqData.length - 1, 1 + Math.floor(Math.pow(i / n, 2) * freqData.length * 0.5));
        v = freqData[bin] / 255;
      } else {
        // 가짜 스펙트럼
        const beat = Math.pow(1 - ((t * 2) % 1), 3);
        v = Math.abs(Math.sin(clock * (3 + i * 0.37) + i * 1.7)) *
          (1 - i / 44) * (0.55 + 0.45 * beat);
      }
      const bh = boxH * Math.min(1, (0.06 + 0.9 * sens * amp * v));
      ctx.fillRect(left + i * (bw + gap), base - bh, bw, bh);
    }

  } else {
    const top = H - H * 0.04 - H * 0.22;
    const bh2 = H * 0.22;
    ctx.beginPath();

    for (let i = 0; i <= 50; i++) {
      let y;
      if (realAudio && timeData) {
        const v = (timeData[Math.floor(i / 50 * (timeData.length - 1))] - 128) / 128;
        y = 10 + v * 8 * (0.4 + sens * 1.6);
      } else {
        const beat = Math.pow(1 - ((t * 2) % 1), 3), x = i * 2;
        y = 10 + Math.sin(x * 0.35 + clock * 6) * 8 * sens * amp *
          (0.45 + 0.55 * Math.sin(x * 0.07 + clock)) * (0.6 + 0.4 * beat);
      }
      const px = i * 2 * W / 100, py = top + y * bh2 / 20;
      if (i) ctx.lineTo(px, py);
      else ctx.moveTo(px, py);
    }

    ctx.strokeStyle = S.vizColor;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.shadowColor = S.vizColor;
    ctx.shadowBlur = 4;
    ctx.stroke();
  }

  ctx.restore();
}

function drawLyrics(ctx, ln, m) {
  const isFill = S.display === 'fill';

  // 등장 방식별 표시 글자 · 투명도 · 올라오는 거리
  let shown = ln.text, fade = 1, enterY = 0;
  if (S.display === 'whole') fade = Math.min(1, ln.prog * 8);
  if (S.display === 'fade') fade = Math.min(1, ln.prog * 2.2);
  if (S.display === 'slide') {
    fade = Math.min(1, ln.prog * 5);
    enterY = (1 - fade) * 40;
  }
  if (S.display === 'type') {
    const ch = Array.from(ln.text);
    shown = ch.slice(0, Math.ceil(ch.length * Math.min(1, ln.prog * 1.8))).join('');
  }

  const mainTxt = isFill ? ln.text : shown;
  const fam = '"' + S.font + '", sans-serif';
  const fs = S.size, nfs = Math.round(S.size * 0.78);
  const nextTxt = ln.next;
  const showNext = S.showNext && nextTxt.length > 0;

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  ctx.font = fs + 'px ' + fam;
  const w1 = ctx.measureText(mainTxt).width;
  ctx.font = nfs + 'px ' + fam;
  const w2 = showNext ? ctx.measureText(nextTxt).width : 0;

  const lh1 = fs * 1.15, lh2 = nfs * 1.15, gap = 14;
  const bw = Math.max(w1, w2), bh = lh1 + (showNext ? gap + lh2 : 0);

  // 가로·세로 위치(%)를 글상자의 같은 % 지점에 맞춤
  const left = S.posX / 100 * W - S.posX / 100 * bw;
  const top = S.posY / 100 * H - S.posY / 100 * bh;
  const ax = function (w) {
    return S.align === 'left' ? left :
      S.align === 'right' ? left + bw - w : left + (bw - w) / 2;
  };

  // 현재 줄 (모션 적용)
  ctx.save();
  ctx.translate(ax(w1) + w1 / 2 + m.tx, top + lh1 / 2 + m.ty);
  ctx.rotate(m.rot * Math.PI / 180);
  ctx.scale(m.sc, m.sc);
  ctx.font = fs + 'px ' + fam;
  const x0 = -w1 / 2;

  if (isFill) {
    ctx.globalAlpha = m.alpha;
    ctx.shadowColor = 'rgba(0,0,0,.7)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(0,0,0,.55)';
    ctx.strokeText(mainTxt, x0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(mainTxt, x0, 0); // 아직 안 부른 부분(흰색)

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, -lh1, w1 * ln.fill, lh1 * 2);
    ctx.clip();
    ctx.shadowColor = S.color;
    ctx.shadowBlur = 10;
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(0,0,0,.35)';
    ctx.strokeText(mainTxt, x0, 0);
    ctx.fillStyle = S.color;
    ctx.fillText(mainTxt, x0, 0); // 부른 만큼(가사 색)
    ctx.restore();

  } else {
    ctx.globalAlpha = m.alpha * fade;
    ctx.translate(0, enterY);
    ctx.shadowColor = S.color + '66';
    ctx.shadowBlur = 14;
    ctx.fillStyle = S.color;
    ctx.fillText(mainTxt, x0, 0);
  }

  ctx.restore();
    // 다음 가사 미리보기 (작고 흐리게)
  if (showNext) {
    ctx.font = nfs + 'px ' + fam;
    ctx.shadowColor = 'rgba(0,0,0,.6)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.fillText(nextTxt, ax(w2), top + lh1 + gap + lh2 / 2);
  }

  ctx.restore();
}

// ---------- 8. 앨범 커버 → 팔레트 ----------
function rgbHex(c) {
  const h = function (v) {
    v = Math.max(0, Math.min(255, Math.round(v)));
    return (v < 16 ? '0' : '') + v.toString(16);
  };
  return '#' + h(c.r) + h(c.g) + h(c.b);
}

function lumOf(c) {
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
}

function mixC(c, tg, a) {
  return {
    r: c.r + (tg.r - c.r) * a,
    g: c.g + (tg.g - c.g) * a,
    b: c.b + (tg.b - c.b) * a
  };
}

// 픽셀(RGBA)에서 대표색 5개. 반복 횟수가 모두 배열 길이로 제한돼서 멈추지 않아요.
function paletteFromPixels(d) {
  const bins = {};
  let total = 0;

  for (let i = 0; i + 3 < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    const key = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
    const b = bins[key] || (bins[key] = { n: 0, r: 0, g: 0, b: 0 });
    b.n++;
    b.r += d[i];
    b.g += d[i + 1];
    b.b += d[i + 2];
    total++;
  }

  if (!total) return null;

  const list = Object.keys(bins).map(function (k) {
    const b = bins[k];
    return { n: b.n, r: b.r / b.n, g: b.g / b.n, b: b.b / b.n };
  });

  list.sort(function (a, b) { return b.n - a.n; });

  const picked = [], thr = [70, 45, 25, 10];

  for (let ti = 0; ti < thr.length && picked.length < 5; ti++) {
    for (let li = 0; li < list.length && picked.length < 5; li++) {
      const c = list[li];
      if (picked.indexOf(c) >= 0) continue;

      let far = true;
      for (let pi = 0; pi < picked.length; pi++) {
        const dr = c.r - picked[pi].r;
        const dg = c.g - picked[pi].g;
        const db = c.b - picked[pi].b;
        if (Math.sqrt(dr * dr + dg * dg + db * db) < thr[ti]) {
          far = false;
          break;
        }
      }
      if (far) picked.push(c);
    }
  }

  const WHITE = { r: 255, g: 255, b: 255 };
  const BLACK = { r: 0, g: 0, b: 0 };
  const extra = [0.55, 0.3, -0.3, -0.55, 0.75];

  for (let ei = 0; picked.length < 5 && ei < extra.length; ei++) {
    // 단색 이미지면 밝기 변형으로 채움
    picked.push(extra[ei] >= 0
      ? mixC(picked[0], WHITE, extra[ei])
      : mixC(picked[0], BLACK, -extra[ei]));
  }

  picked.sort(function (a, b) { return lumOf(b) - lumOf(a); });

  let p0 = picked[0], p4 = picked[4];
  for (let g = 0; g < 8 && lumOf(p0) < 150; g++) {
    p0 = mixC(p0, WHITE, 0.25); // 가사 색은 충분히 밝게
  }
  for (let g = 0; g < 8 && lumOf(p4) > 55; g++) {
    p4 = mixC(p4, BLACK, 0.3); // 배경 끝 색은 어둡게
  }

  picked[0] = p0;
  picked[4] = p4;
  return picked.map(rgbHex);
}

// 큰 이미지는 최대 64px로 줄여서 읽어요 (멈춤 방지)
function extractPalette(img) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return null;

  const sc = Math.min(1, 64 / Math.max(iw, ih));
  const cw = Math.max(1, Math.round(iw * sc));
  const ch = Math.max(1, Math.round(ih * sc));
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, cw, ch);
  return paletteFromPixels(x.getImageData(0, 0, cw, ch).data);
}

// 뽑은 팔레트를 화면(스와치)에 보여주고 S.palette에 저장 — 파일/YouTube 둘 다 공유
function showPalette(pal) {
  S.palette = pal;
  $('coverMsg').textContent = '대표 색 5개를 뽑았어요. 색을 누르면 선택한 항목에 적용돼요.';
  const box = $('swatches');
  box.innerHTML = '';

  pal.forEach(function (hex) {
    const b = document.createElement('button');
    b.style.background = hex;
    b.title = hex;
    b.onclick = function () {
      S[$('paletteTarget').value] = hex;
      Studio.commit(true);
      syncUI();
    };
    box.appendChild(b);
  });

  $('applyPalette').hidden = false;
}

function loadCover(file) {
  if (!file) return;
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
    $('coverMsg').textContent = 'jpg · png · webp 이미지만 올릴 수 있어요.';
    return;
  }

  const url = URL.createObjectURL(file), img = new Image();
  img.onload = function () {
    let pal = null;
    try { pal = extractPalette(img); } catch (e) {}
    URL.revokeObjectURL(url);

    if (!pal) {
      $('coverMsg').textContent = '이 이미지에서 색을 뽑지 못했어요. 다른 이미지로 시도해 주세요.';
      return;
    }
    showPalette(pal);
  };
  img.onerror = function () {
    URL.revokeObjectURL(url);
    $('coverMsg').textContent = '이미지를 읽을 수 없어요. 다른 파일로 시도해 주세요.';
  };
  img.src = url;
}

// 인터넷 이미지(YouTube 썸네일)용: crossOrigin이 있어야 getImageData가 막히지 않아요
function loadCoverFromUrl(imgUrl) {
  $('coverMsg').textContent = '썸네일에서 색을 뽑는 중…';
  const img = new Image();
  img.crossOrigin = 'anonymous';

  img.onload = function () {
    let pal = null;
    try { pal = extractPalette(img); } catch (e) {}
    if (!pal) {
      $('coverMsg').textContent = '썸네일에서 색을 뽑지 못했어요. 다른 결과를 골라 주세요.';
      return;
    }
    showPalette(pal);
  };

  img.onerror = function () {
    $('coverMsg').textContent = '썸네일을 불러오지 못했어요. 다른 결과를 골라 주세요.';
  };
  img.src = imgUrl;
}

// ---------- 9. LRCLIB 검색 ----------
function searchLyrics() {
  const q = $('q').value.trim();
  if (!q) return;

  setMsg('LRCLIB에서 검색하는 중…');

  fetch('https://lrclib.net/api/search?q=' + encodeURIComponent(q))
    .then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function (list) {
      const res = (list || []).slice(0, 12);
      res.sort(function (a, b) {
        return (b.syncedLyrics ? 1 : 0) - (a.syncedLyrics ? 1 : 0);
      }); // 싱크 있는 것 먼저

      const ul = $('results');
      ul.innerHTML = '';
      setMsg(res.length ? '' : '검색 결과가 없어요. 곡명을 바꾸거나 LRC를 붙여넣어 주세요.');

      res.forEach(function (it) {
        const li = document.createElement('li');
        const b = document.createElement('button');
        const synced = !!it.syncedLyrics;
        const title = document.createElement('span');

        title.textContent = (it.trackName || '(제목 없음)') + ' · ' + (it.artistName || '');

        const status = document.createElement('span');
        status.className = synced ? 'synced' : 'nosync';
        status.textContent = synced ? '싱크 가사 있음' : '싱크 가사 없음';

        b.appendChild(title);
        b.appendChild(document.createElement('br'));
        b.appendChild(status);
        b.onclick = function () {
          synced
            ? applyLRC(it.syncedLyrics)
            : setMsg('이 곡은 시간 정보가 없는 가사예요. 다른 결과를 고르거나 LRC를 붙여넣어 주세요.');
        };

        li.appendChild(b);
        ul.appendChild(li);
      });
    })
    .catch(function (err) {
      setMsg('LRCLIB에 연결하지 못했어요. [원인: ' +
        (err && err.message || err) +
        '] 인터넷 연결을 확인하거나 LRC를 직접 붙여넣어 주세요.');
    });
}

function applyLRC(text) {
  const L = parseLRC(text);
  if (!L.length) {
    setMsg('[mm:ss.xx] 타임스탬프가 있는 줄을 찾지 못했어요.');
    return;
  }

  lyrics = L;
  Studio.resetLyrics();
  customLyrics = true;
  t = 0;

  if (audioSource === 'youtube' && ytPlayer && ytReady) {
    ytPlayer.seekTo(0, true);
    ytDuration = ytPlayer.getDuration() || 0;
  } else if (audio) {
    audio.currentTime = 0;
  }

  const wl = L.filter(function (e) { return e._segs; }).length;
  setMsg('가사 ' + L.length + '줄을 적용했어요. ' + (wl ? '단어별 타이밍 ' + wl + '줄 인식.' : '줄 단위 싱크라 색 채우기는 추정이에요.'));
}

// ---------- 9-2. YouTube Data API (API key — 공개 데이터 읽기 전용) ----------
// 곡명으로 영상을 검색 → 결과를 고르면 노래 재생 + 썸네일 색 추출
function decodeHtml(s) {
  return new DOMParser().parseFromString(s || '', 'text/html').documentElement.textContent;
}

window.parseYouTubeVideoId = function (input) {
  if (typeof input !== 'string') return null;
  const value = input.trim();
  const validId = /^[\w-]{11}$/;
  if (validId.test(value)) return value;

  let url;
  try { url = new URL(value); } catch (err) { return null; }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port) return null;

  const shortHosts = ['youtu.be', 'www.youtu.be'];
  const youtubeHosts = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'];
  let videoId = null;
  if (shortHosts.includes(url.hostname)) {
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts.length === 1) videoId = parts[0];
  } else if (youtubeHosts.includes(url.hostname)) {
    const parts = url.pathname.split('/').filter(Boolean);
    if (url.pathname === '/watch') {
      const values = url.searchParams.getAll('v');
      if (values.length === 1) videoId = values[0];
    } else if ((parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') && parts.length === 2) {
      videoId = parts[1];
    }
  }

  if (typeof videoId !== 'string') return null;
  try { videoId = decodeURIComponent(videoId); } catch (err) { return null; }
  return validId.test(videoId) ? videoId : null;
};

const YT_SEARCH_CACHE_TTL = 5 * 60 * 1000;
const ytSearchCache = new Map();
const ytSearchInFlight = new Map();
let ytSearchRequestSequence = 0;

function normalizeYouTubeQuery(query) {
  return query.trim().replace(/\s+/g, ' ').toLowerCase();
}

function renderYouTubeSearchResults(j) {
  const ul = $('ytResults');
  ul.innerHTML = '';
  const items = j.items || [];
  const resultSnapshot = [];

  setYt(items.length
    ? '검색 결과를 선택하면 노래가 재생됩니다.'
    : '검색 결과가 없습니다.');

  items.forEach(function (it) {
    const videoId = it.id.videoId;
    const snippet = it.snippet;
    const th = snippet.thumbnails || {};
    const thumb = (th.medium || th.default || {}).url;
    if (!videoId || !thumb) return;

    resultSnapshot.push({ item: it, videoId: videoId, thumb: thumb });
  });
  ytRenderedSearchSnapshot = resultSnapshot;

  resultSnapshot.forEach(function (result, index) {
    const videoId = result.videoId;
    const snippet = result.item.snippet;
    const thumb = result.thumb;

    const li = document.createElement('li');
    const b = document.createElement('button');
    const im = document.createElement('img');
    const info = document.createElement('span');
    const title = document.createElement('span');
    const channel = document.createElement('span');

    im.crossOrigin = 'anonymous'; // 목록에서 먼저 받을 때도 CORS로 받아야 캐시 충돌이 없어요
    im.src = thumb;
    im.alt = '';
    info.className = 'video-info';
    title.className = 'video-title';
    title.textContent = decodeHtml(snippet.title);
    channel.className = 'video-channel';
    channel.textContent = decodeHtml(snippet.channelTitle);

    info.appendChild(title);
    info.appendChild(channel);
    b.appendChild(im);
    b.appendChild(info);
    b.onclick = function () {
      document.querySelectorAll('#ytResults button')
        .forEach(el => el.classList.remove('selected'));
      b.classList.add('selected');
      loadCoverFromUrl(thumb);
      selectYouTubeVideo(videoId, snippet.title, {
        origin: 'search', results: resultSnapshot, index: index
      });
    };
    li.appendChild(b);
    ul.appendChild(li);
  });
}

// config.js 키가 없으면(배포 사이트) Vercel 서버(api/yt-search)에 검색을 대신 부탁해요
function ytProxySearch(q) {
  return fetch('/api/yt-search?q=' + encodeURIComponent(q)).then(function (r) {
    return r.json().catch(function () { return null; }).then(function (j) {
      if (!r.ok) throw ytApiError(r.status, j);
      return j;
    });
  });
}

function searchYouTube() {
  const q = $('ytQuery').value.trim();
  if (!q) return;

  const normalizedQuery = normalizeYouTubeQuery(q);
  if (ytSearchInFlight.has(normalizedQuery)) {
    ytSafeRecordDiagnosticEvent({
      category: 'search_cache', source: 'youtube_search', event: 'search_duplicate_suppressed',
      searchRequestId: ytSearchInFlight.get(normalizedQuery),
      details: { duplicate: true }
    });
    return;
  }

  const requestId = ++ytSearchRequestSequence;

  setYt('YouTube에서 검색하는 중…');

  const cached = ytSearchCache.get(normalizedQuery);
  if (cached) {
    if (Date.now() - cached.timestamp < YT_SEARCH_CACHE_TTL) {
      ytSafeRecordDiagnosticEvent({
        category: 'search_cache', source: 'youtube_search', event: 'search_cache_hit',
        searchRequestId: requestId, details: { fromCache: true }
      });
      if (requestId === ytSearchRequestSequence) renderYouTubeSearchResults(cached.response);
      ytSafeRecordDiagnosticEvent({
        category: 'search', source: 'youtube_search', event: 'search_succeeded',
        searchRequestId: requestId,
        details: { resultCount: cached.response.items.length, resultSource: 'cache', fromCache: true }
      });
      return;
    }
    ytSearchCache.delete(normalizedQuery);
    ytSafeRecordDiagnosticEvent({
      category: 'search_cache', source: 'youtube_search', event: 'search_cache_miss',
      searchRequestId: requestId, details: { reason: 'expired' }
    });
  } else {
    ytSafeRecordDiagnosticEvent({
      category: 'search_cache', source: 'youtube_search', event: 'search_cache_miss',
      searchRequestId: requestId, details: { reason: 'not_found' }
    });
  }

  ytSearchInFlight.set(normalizedQuery, requestId);

  (hasConfiguredYouTubeKeys()
    ? ytFetch('https://www.googleapis.com/youtube/v3/search', {
        part: 'snippet',
        type: 'video',
        videoEmbeddable: 'true',
        maxResults: '8',
        q: q
      }, { searchRequestId: requestId })
    : ytProxySearch(q))
    .then(function (j) {
      const cacheable = j && typeof j === 'object' && Array.isArray(j.items) && j.items.every(function (item) {
        return item && typeof item === 'object' && item.id && typeof item.id === 'object' &&
          typeof item.id.videoId === 'string' &&
          item.snippet && typeof item.snippet === 'object' &&
          typeof item.snippet.title === 'string' && typeof item.snippet.channelTitle === 'string' &&
          item.snippet.thumbnails && typeof item.snippet.thumbnails === 'object';
      });
      if (cacheable) {
        ytSearchCache.set(normalizedQuery, { response: j, timestamp: Date.now() });
      }
      if (requestId === ytSearchRequestSequence) renderYouTubeSearchResults(j);
      ytSafeRecordDiagnosticEvent({
        category: 'search', source: 'youtube_search', event: 'search_succeeded',
        searchRequestId: requestId,
        details: { resultCount: Array.isArray(j && j.items) ? j.items.length : 0, resultSource: 'api', fromCache: false }
      });
    })
    .catch(function (err) {
      const diagnosticError = err && err.cause ? err.cause : err;
      ytSafeRecordDiagnosticEvent({
        category: 'api_failure', source: 'youtube_search', event: 'search_request_failed',
        searchRequestId: requestId,
        errorCode: err && (err.code || err.status),
        httpStatus: diagnosticError && diagnosticError.status,
        apiReason: ytDiagnosticApiReason(diagnosticError && diagnosticError.errors ? diagnosticError : null),
        errorClass: ytDiagnosticSearchErrorClass(err)
      });
      if (requestId === ytSearchRequestSequence) setYt('YouTube 검색 오류: ' + (err.message || err));
    })
    .finally(function () {
      if (ytSearchInFlight.get(normalizedQuery) === requestId) {
        ytSearchInFlight.delete(normalizedQuery);
      }
    });
}
function fallbackToNextYouTubeSearchResult() {
  if (ytFallbackInProgress || ytSelectionOrigin !== 'search' || !ytSelectedSearchSnapshot) return false;

  const results = ytSelectedSearchSnapshot;
  ytSafeRecordDiagnosticEvent({
    category: 'fallback', source: 'youtube_iframe', event: 'fallback_started',
    videoId: selectedVideoId, selectionOrigin: ytSelectionOrigin, resultIndex: ytSelectedSearchIndex,
    fallbackOccurred: true, details: { resultCount: results.length }
  });
  for (let index = ytSelectedSearchIndex + 1; index < results.length; index++) {
    const candidate = results[index];
    if (!candidate.videoId || ytFailedVideoIds.has(candidate.videoId)) continue;

    ytFallbackInProgress = true;
    try {
      if (ytRenderedSearchSnapshot !== results) {
        renderYouTubeSearchResults({ items: results.map(function (result) { return result.item; }) });
      }
      const button = $('ytResults').querySelectorAll('button')[index];
      if (!button) {
        ytSafeRecordDiagnosticEvent({
          category: 'fallback', source: 'youtube_iframe', event: 'fallback_candidate_missing',
          videoId: candidate.videoId, selectionOrigin: 'search', resultIndex: index,
          fallbackOccurred: false, details: { reason: 'button_not_found' }
        });
        return false;
      }
      button.click();
      if (selectedVideoId === candidate.videoId && ytSelectionOrigin === 'search') {
        ytPendingFallbackVideoId = candidate.videoId;
        ytSafeRecordDiagnosticEvent({
          category: 'fallback', source: 'youtube_iframe', event: 'fallback_candidate_selected',
          videoId: candidate.videoId, selectionOrigin: 'search', resultIndex: index,
          fallbackOccurred: true
        });
      } else {
        ytSafeRecordDiagnosticEvent({
          category: 'fallback', source: 'youtube_iframe', event: 'fallback_candidate_missing',
          videoId: candidate.videoId, selectionOrigin: 'search', resultIndex: index,
          fallbackOccurred: false, details: { reason: 'selection_not_confirmed' }
        });
      }
      return true;
    } finally {
      ytFallbackInProgress = false;
    }
  }
  ytSafeRecordDiagnosticEvent({
    category: 'fallback', source: 'youtube_iframe', event: 'fallback_exhausted',
    videoId: selectedVideoId, selectionOrigin: ytSelectionOrigin, resultIndex: ytSelectedSearchIndex,
    fallbackOccurred: false, details: { resultCount: results.length, reason: 'no_eligible_candidate' }
  });
  return false;
}

function selectYouTubeVideo(videoId, title, searchSelection) {
  ytPendingFallbackVideoId = null;
  releaseAudio(); // 먼저 로컬 오디오를 정리하고 (playing/t 초기화 포함)

  audioSource = 'youtube';
  $('playerDock').hidden=false;
  selectedVideoId = videoId;
  if (searchSelection && searchSelection.origin === 'search') {
    ytSelectionOrigin = 'search';
    ytSelectedSearchSnapshot = searchSelection.results;
    ytSelectedSearchIndex = searchSelection.index;
  } else {
    ytSelectionOrigin = 'direct';
    ytSelectedSearchSnapshot = null;
    ytSelectedSearchIndex = -1;
  }
  const lyricsInput = $('q');
  if (lyricsInput && lyricsInput.dataset.youtubeMetadataEdited !== 'true') {
    lyricsInput.dataset.youtubeMetadataEdited = 'false';
    lyricsInput.dataset.youtubeMetadataPrefill = '';
  }
  if (typeof Studio !== 'undefined') Studio.updateYouTubeSyncControl();
  ytDuration = 0;
  t = 0;
  playing = false;

  $('playBtn').textContent = '재생';
  const an = $('audioName');
  if (an) an.textContent = '';
  setYt('선택한 곡: ' + decodeHtml(title));

  if (!ytReady || !ytPlayer) {
    pendingVideoId = videoId;
    return;
  }

  ytPlayer.loadVideoById(videoId);
}

// ---------- 10. UI 연결 ----------
function $(id) {
  return document.getElementById(id);
}

function setMsg(s) {
  const el = $('msg');
  if (el) el.textContent = s;
}

function setYt(s) {
  const el = $('youtubeStatus');
  if (el) el.textContent = s;
}

// 요소가 없어도 에러로 멈추지 않는 안전한 연결 도우미
function on(id, ev, fn) {
  const el = $(id);
  if (el) el.addEventListener(ev, fn);
}

function setHidden(id, v) {
  const el = $(id);
  if (el) el.hidden = v;
}

function setActive(id, v) {
  const el = $(id);
  if (el) el.classList.toggle('active', v);
}

function buildFontOptions() {
  $('font').innerHTML = FONTS.map(function (f) {
    return '<option value="' + f.name + '">' + f.label + '</option>';
  }).join('');
}

function buildThemeButtons() {
  const box = $('themes');

  Object.keys(THEMES).forEach(function (key) {
    const b = document.createElement('button');
    b.textContent = THEMES[key].name;

    b.onclick = function () {
      const th = Object.assign({}, THEMES[key]);
      $('themeDesc').textContent = th.desc;
      delete th.name;
      delete th.desc;
      Studio.applyTheme(th); // legacy presets are adapted to the expanded controls
      syncUI();
    };

    box.appendChild(b);
  });
}

// id가 S의 키와 같은 입력창을 자동으로 연결
function bindControls() {
  Object.keys(S).forEach(function (key) {
    const el = $(key);
    if (!el) return;

    const upd = function () {
      if (el.type === 'checkbox') S[key] = el.checked;
      else if (el.type === 'range' || el.type === 'number') S[key] = Number(el.value);
      else S[key] = el.value;

      const fontOnly = key === 'font' || key === 'weight';
      if (!fontOnly) Studio.pause();
      Studio.commit(true); // 편집 범위가 여러 문장/전체 문장이면 그 범위에 바로 적용
      Studio.refresh();
      if (fontOnly) Studio.loadFontFaces(S.font, S.weight);
    };

    el.addEventListener(el.type === 'range' || el.type === 'color' ? 'input' : 'change', upd);
  });
}

function syncUI() {
  Studio.normalize();
  Object.keys(S).forEach(function (key) {
    const el = $(key);
    if (!el || S[key] == null) return;

    if (el.type === 'checkbox') el.checked = !!S[key];
    else el.value = S[key];
  });
  Studio.commit(); Studio.refresh();
}

function bindActions() {
  // 1. Upload audio và cover
  on('audioFile', 'change', function (e) {
    loadAudioFile(e.target.files[0]);
  });

  on('coverFile', 'change', function (e) {
    loadCover(e.target.files[0]);
  });

  // 2. Palette
  on('applyPalette', 'click', function () {
    S.bg = 'palette';
    S.color = (S.palette || DEFAULT_PALETTE)[0];
    S.accent = (S.palette || DEFAULT_PALETTE)[2];
    syncUI();
  });

  // 3. Tìm lyrics trên LRCLIB
  on('searchBtn', 'click', searchLyrics);
  on('q', 'keydown', function (e) {
    if (e.key === 'Enter') searchLyrics();
  });
  on('q', 'input', function (e) {
    const previousPrefill = e.target.dataset.youtubeMetadataPrefill || '';
    if (previousPrefill ? e.target.value !== previousPrefill : !!e.target.value.trim()) {
      e.target.dataset.youtubeMetadataEdited = 'true';
    }
  });

  on('lrcApply', 'click', function () {
    applyLRC($('lrcText').value);
  });

  // 4. YouTube search
  on('ytBtn', 'click', searchYouTube);
  on('ytQuery', 'keydown', function (e) {
    if (e.key === 'Enter') searchYouTube();
  });

  // 5. Chuyển sang YouTube mode
  on('youtubeMode', 'click', function () {
    setHidden('youtubeSection', false);
    setHidden('fileSection', true);
    setActive('youtubeMode', true);
    setActive('fileMode', false);

    if (audio) audio.pause();

    audioSource = selectedVideoId ? 'youtube' : 'sample';
    Studio.updateYouTubeSyncControl();
    $('playerDock').hidden=audioSource!=='youtube';
    playing = false;
    t = (audioSource === 'youtube' && ytPlayer && ytReady)
      ? (ytPlayer.getCurrentTime() || 0)
      : 0;

    $('playBtn').textContent = '재생';
  });

  // 6. Chuyển sang local file mode
  on('fileMode', 'click', function () {
    setHidden('youtubeSection', true);
    setHidden('fileSection', false);
    setActive('fileMode', true);
    setActive('youtubeMode', false);

    if (ytPlayer && ytReady) ytPlayer.pauseVideo();
    pendingVideoId=null;

    audioSource = audio ? 'local' : 'sample';
    Studio.updateYouTubeSyncControl();
    $('playerDock').hidden=true;
    playing = false;
    t = audio ? audio.currentTime : 0;

    $('playBtn').textContent = '재생';
  });

  // 7. PLAY / PAUSE
  on('playBtn', 'click', function () {
    // YouTube
    if (audioSource === 'youtube') {
      if (!ytPlayer || !ytReady || !selectedVideoId) {
        setYt('먼저 YouTube에서 노래를 선택하세요.');
        return;
      }

      const state = ytPlayer.getPlayerState();

      if (state === YT.PlayerState.PLAYING) {
        ytPlayer.pauseVideo();
      } else {
        ytPlayer.playVideo();
      }
      return;
    }

    // Local MP3 / WAV
    if (audioSource === 'local' && audio) {
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
      }

      if (audio.paused) {
        audio.play().catch(function (err) {
          console.error('Audio playback error:', err);
        });
      } else {
        audio.pause();
      }
      return;
    }

    // Sample mode
    playing = !playing;
    $('playBtn').textContent = playing ? '일시정지' : '재생';
  });

  // 8. STOP
  on('stopBtn', 'click', function () {
    playing = false;
    t = 0;

    if (audioSource === 'youtube' && ytPlayer && ytReady) {
      ytPlayer.pauseVideo();
      ytPlayer.seekTo(0, true);
    }

    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }

    $('playBtn').textContent = '재생';
  });

  // 9. SEEK BAR
  on('seek', 'pointerdown', function () {
    seeking = true;
  });

  on('seek', 'pointerup', function () {
    seeking = false;
  });

  on('seek', 'pointercancel', function () {
    seeking = false;
  });

  on('seek', 'input', function () {
    const D = duration();
    t = Number($('seek').value) / 1000 * D;

    if (audioSource === 'youtube' && ytPlayer && ytReady) {
      ytPlayer.seekTo(t, true);
    }

    if (audioSource === 'local' && audio) {
      audio.currentTime = t;
    }
  });

  // 10. Save PNG
  on('savePng', 'click', function () {
    const name = ($('fileName').value || 'my_lyric_video')
      .replace(/[\\/:*?"<>|]/g, '_')
      .trim() || 'my_lyric_video';

    saveCanvas(name, 'png');
  });
}

function updateBar() {
  const D = duration();
  if (!seeking) $('seek').value = Math.round(t / D * 1000);
  $('timeLabel').textContent = fmt(t) + ' / ' + fmt(D);
  // 미리보기 화면 재생 바
  const ps = $('playSeek');
  if (ps && !seeking) ps.value = Math.round(t / D * 1000);
  const pt = $('playTime');
  if (pt) { const lbl = fmt(t) + ' / ' + fmt(D); if (pt.textContent !== lbl) pt.textContent = lbl; }
  const tg = $('playToggle');
  if (tg) { const lbl = playing ? '일시정지' : '재생'; if (tg.textContent !== lbl) tg.textContent = lbl; }
  const here = $('exportScope')?.querySelector('option[value="here"]');
  const hereLabel = '지금 위치부터 끝까지 (' + fmt(t) + ')';
  if (here && here.textContent !== hereLabel) here.textContent = hereLabel;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function fmt(seconds) {
  seconds = Math.max(0, Math.floor(seconds || 0));

  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;

  return String(min).padStart(2, '0') + ':' +
    String(sec).padStart(2, '0');
}
// Asset expansion UI is initialized independently of the canvas.
Studio.init();
// ---------- Flow (편집 화면 <-> 미리보기 화면) ----------
function moveCanvasTo(targetId) {
  const host = $(targetId);
  const canvasEl = document.querySelector('#app canvas');
  if (host && canvasEl && canvasEl.parentElement !== host) {
    host.appendChild(canvasEl);
  }
}

function enterPlayMode() {
  flowMode = 'play';
  setHidden('setupScreen', true);
  setHidden('editorScreen', true);
  setHidden('playScreen', false);

  // p5 캔버스를 미리보기 영역으로 이동
  moveCanvasTo('playStageHost');

  // YouTube 재생 중일 때만 정책 안내 문구 표시
  setHidden('playNote', audioSource !== 'youtube');

  if (typeof syncUI === 'function') syncUI();
}

function exitPlayMode() {
  flowMode = 'editor';
  setHidden('playScreen', true);
  setHidden('setupScreen', true);
  setHidden('editorScreen', false);

  // p5 캔버스를 편집 화면의 LIVE PREVIEW 영역으로 복귀
  moveCanvasTo('stage');

  if (typeof syncUI === 'function') syncUI();
}

function initFlow() {
  on('goPlay', 'click', function () {
    enterPlayMode();
  });

  on('backStudio', 'click', function () {
    exitPlayMode();
  });

  // 편집 화면에서 설정 화면으로 돌아갈 때 재생 화면 상태 초기화
  on('backSetup', 'click', function () {
    flowMode = 'editor';
    setHidden('playScreen', true);
    setHidden('editorScreen', true);
    setHidden('setupScreen', false);
    moveCanvasTo('stage');
  });

  // 미리보기 화면 재생 바: 재생/일시정지는 기존 재생 버튼을 대신 눌러요, 진행 바는 기존 탐색과 같은 방식
  on('playToggle', 'click', function () { const pb = $('playBtn'); if (pb) pb.click(); });
  on('playSeek', 'pointerdown', function () { seeking = true; });
  on('playSeek', 'pointerup', function () { seeking = false; });
  on('playSeek', 'pointercancel', function () { seeking = false; });
  on('playSeek', 'input', function () {
    const D = duration();
    t = Number($('playSeek').value) / 1000 * D;
    if (audioSource === 'youtube' && ytPlayer && ytReady) ytPlayer.seekTo(t, true);
    if (audioSource === 'local' && audio) audio.currentTime = t;
  });

  // 미리보기 화면의 '처음부터' 버튼
  on('replayBtn', 'click', function () {
    restart();
    if (!playing) {
      playing = true;
      if (audioSource === 'local' && audio) audio.play().catch(() => {});
      if (audioSource === 'youtube' && ytPlayer && ytReady && selectedVideoId) {
        ytPlayer.playVideo();
      }
      const pb = $('playBtn');
      if (pb) pb.textContent = '일시정지';
    }
  });

  // 미리보기 화면의 '전체화면' 버튼
  on('fsBtn', 'click', function () {
    const target = $('playStageHost') || $('playScreen');
    if (!target) return;
    if (!document.fullscreenElement) {
      target.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });
}
// ---------- 11. 영상 저장 (곡 전체 · 문장 구간 하나로 통일) ----------
// 영상 저장은 '내보내기' 탭의 버튼(#recordVideo) 한 곳에서만 해요. (미리보기 화면은 감상용 + '저장하러 가기' 버튼)
// · 범위: '녹화 범위' = 지금 위치부터 끝까지(기본) / 곡 전체 / 문장 구간
// · 소리: 로컬 음원 = 원음 그대로 / YouTube = 탭 오디오 캡처 / 샘플 = 소리 없음(화면만)
// · 시작 위치로 옮겨서 재생 → 끝 문장이 끝나면(또는 곡이 끝나면) 자동으로 멈추고 저장해요.
let rec = null;          // 녹화 중인 상태 묶음
let recStarting = false; // 준비 중(권한 창 · 재생 대기)

function setExportStatus(msg) {
  ['exportStatus'].forEach(id => { const el = $(id); if (el) el.textContent = msg; });
}

function setRecordButtons(state) { // 'idle' | 'starting' | 'recording'
  ['recordVideo'].forEach(id => {
    const b = $(id);
    if (!b) return;
    b.disabled = state === 'starting';
    b.textContent = state === 'recording' ? '■ 녹화 중지·저장' : state === 'starting' ? '준비 중…' : '● 영상+소리 저장';
  });
}

function chooseRecordingMimeType() {
  if (typeof MediaRecorder.isTypeSupported !== 'function') return '';
  // MP4(H.264 + AAC)를 먼저: 아이폰·카카오톡 등 어디서나 재생돼요. 안 되는 브라우저(예: Firefox)는 WebM으로 저장해요.
  return ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4',
          'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
    .find(type => MediaRecorder.isTypeSupported(type)) || '';
}

// 가사 시간 → 재생 시간 (가사 싱크 보정을 거꾸로 빼요)
function lyricToPlayback(at) {
  let off = S.lyricOffset || 0;
  if (audioSource === 'youtube' && selectedVideoId && typeof YouTubeLyricSync !== 'undefined') {
    off += YouTubeLyricSync.getOffset(selectedVideoId);
  }
  return Math.max(0, Math.min(duration(), at - off));
}

// 지금 고른 녹화 범위 → {start, end, label, suffix}
function exportRange() {
  const D = duration();
  const mode = $('exportScope')?.value || 'here';
  if (mode === 'here') {                                   // 진행 바로 잡아 둔 위치부터 곡 끝까지
    const s = t >= D - 0.5 ? 0 : Math.max(0, t);           // 이미 끝에 있으면 처음부터
    return { start: s, end: D, label: fmt(s) + '부터 끝까지', suffix: s > 0.5 ? '_from-' + fmt(s).replace(':', 'm') + 's' : '' };
  }
  if (mode !== 'range' || !lyrics.length) {
    return { start: 0, end: D, label: '곡 전체', suffix: '' };
  }
  const a = +$('exportStart').value || 0, b = +$('exportEnd').value || 0;
  const lo = Math.max(0, Math.min(a, b)), hi = Math.min(lyrics.length - 1, Math.max(a, b));
  const start = lyricToPlayback(lyrics[lo].at);
  const end = hi + 1 < lyrics.length ? lyricToPlayback(lyrics[hi + 1].at) : D;
  return { start, end: Math.max(start + 0.5, end), label: (lo + 1) + '~' + (hi + 1) + '번 문장', suffix: '_' + (lo + 1) + '-' + (hi + 1) };
}

// 녹화 범위 칸 채우기 (가사가 바뀌면 다시 채워요)
function fillExportRange() {
  const s = $('exportStart'), e = $('exportEnd');
  if (!s || !e) return;
  const keepS = s.value, keepE = e.value;
  const opts = () => lyrics.map((l, i) => new Option(fmt(l.at) + ' · ' + (l.text || '(간주)'), i));
  s.replaceChildren(...opts());
  e.replaceChildren(...opts());
  s.value = keepS && +keepS < lyrics.length ? keepS : '0';
  e.value = keepE && +keepE < lyrics.length ? keepE : String(lyrics.length - 1);
}

function syncExportScope() {
  const range = $('exportScope')?.value === 'range';
  setHidden('exportRange', !range);
  if (!range) return;
  // 처음 열 때: 스튜디오 '편집 범위'에 고른 구간이 있으면 그대로 가져와요
  const sc = $('scope')?.value;
  if (sc === 'range') {
    const a = +$('rangeStart').value, b = +$('rangeEnd').value;
    $('exportStart').value = String(Math.min(a, b));
    $('exportEnd').value = String(Math.max(a, b));
  } else if (sc === 'line') {
    $('exportStart').value = $('segment').value || '0';
    $('exportEnd').value = $('segment').value || '0';
  }
}

function seekPlayback(sec) {
  t = sec;
  if (audioSource === 'youtube' && ytPlayer && ytReady) ytPlayer.seekTo(sec, true);
  if (audioSource === 'local' && audio) audio.currentTime = sec;
}

function waitFor(check, ms) {
  return new Promise(resolve => {
    const t0 = performance.now();
    const id = setInterval(() => {
      if (check()) { clearInterval(id); resolve(true); }
      else if (performance.now() - t0 > ms) { clearInterval(id); resolve(false); }
    }, 50);
  });
}

async function startExport() {
  if (rec || recStarting) return;
  recStarting = true;
  setRecordButtons('starting');
  let displayStream = null, audioDest = null, canvasStream = null;

  try {
    if (typeof MediaRecorder === 'undefined') throw new Error('이 브라우저는 영상 녹화를 지원하지 않아요. Chrome을 써 주세요.');
    const canvasEl = document.querySelector('#app canvas');
    if (!canvasEl || typeof canvasEl.captureStream !== 'function') throw new Error('캔버스 녹화를 지원하지 않는 브라우저예요.');
    if (audioSource === 'youtube' && (!ytPlayer || !ytReady || !selectedVideoId)) throw new Error('YouTube 곡이 아직 준비되지 않았어요.');

    const range = exportRange();
    Studio.pause();

    // 1) 소리 준비
    let audioTrack = null;
    if (audioSource === 'local') {
      if (!audio || !audioCtx || !audioMediaSourceNode) {
        throw new Error('로컬 음원 오디오 캡처를 준비하지 못했어요. 음원을 다시 불러와 주세요.');
      }
      if (audioCtx.state === 'suspended') await audioCtx.resume();
      audioDest = audioCtx.createMediaStreamDestination();
      audioMediaSourceNode.connect(audioDest);              // 원음 그대로 한 갈래 더
      audioTrack = audioDest.stream.getAudioTracks()[0] || null;
      if (!audioTrack) throw new Error('로컬 음원 오디오 트랙을 만들지 못했어요. 다시 시도해 주세요.');
    } else if (audioSource === 'youtube') {
      if (!navigator.mediaDevices?.getDisplayMedia) throw new Error('이 브라우저는 탭 오디오 캡처를 지원하지 않아요.');
      setExportStatus("공유 창에서 '이 탭'을 고르고 '탭 오디오 공유'를 켜 주세요.");
      // 필요한 건 탭 소리뿐 → 화면은 작고 느리게(CPU ↓ 소리 끊김 ↓), 음악을 뭉개는 오디오 후처리는 꺼요
      displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { width: { ideal: 320 }, height: { ideal: 180 }, frameRate: { ideal: 1, max: 5 } },
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 2, sampleRate: 48000, suppressLocalAudioPlayback: false },
        preferCurrentTab: true
      });
      const surface = displayStream.getVideoTracks()[0]?.getSettings?.().displaySurface;
      if (surface && surface !== 'browser') throw new Error("화면 전체 말고 '이 탭'을 골라 주세요.");
      audioTrack = displayStream.getAudioTracks()[0] || null;
      if (!audioTrack) throw new Error("탭 오디오가 꺼져 있어요. 공유 창에서 '탭 오디오 공유'를 켜 주세요.");
    }
    // 샘플 모드: audioTrack 없음 → 화면만

    // 2) 시작 위치로 옮기고 재생 → 실제로 재생되기 시작하면 녹화 시작
    seekPlayback(range.start);
    if (audioSource === 'local' && audio) {
      await audio.play();
    } else if (audioSource === 'youtube') {
      ytPlayer.playVideo();
      const ok = await waitFor(() => ytPlayer.getPlayerState() === 1, 8000);
      if (!ok) throw new Error('YouTube 재생이 시작되지 않았어요. 잠시 후 다시 시도해 주세요.');
    } else {
      playing = true;
      $('playBtn').textContent = '일시정지';
    }

    canvasStream = canvasEl.captureStream(30);
    const tracks = [...canvasStream.getVideoTracks()];
    if (audioTrack) tracks.push(audioTrack);
    const mimeType = chooseRecordingMimeType();
    if (!mimeType) throw new Error('이 브라우저에서 쓸 수 있는 영상 저장 형식(MP4/WebM)이 없어요.');

    const chunks = [];
    const recorder = new MediaRecorder(new MediaStream(tracks), { mimeType, videoBitsPerSecond: 3000000, audioBitsPerSecond: 192000 });
    recorder.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };
    recorder.onstop = () => finishExport();
    recorder.onerror = () => stopExport('녹화 중 오류가 났어요.');

    rec = { recorder, chunks, mimeType, range, canvasStream, displayStream, audioDest, watch: 0, wasPlaying: false };
    displayStream?.getTracks().forEach(tr => { tr.onended = () => stopExport('탭 공유가 끝나서 녹화를 마쳤어요.'); });

    // 3) 끝 지점 감시: 구간 끝에 닿거나 곡이 끝나면 자동 저장
    rec.watch = setInterval(() => {
      if (!rec) return;
      if (playing) rec.wasPlaying = true;
      const ended = (audioSource === 'local' && audio && audio.ended) ||
                    (audioSource === 'youtube' && ytPlayer.getPlayerState && ytPlayer.getPlayerState() === 0) ||
                    (rec.wasPlaying && !playing && audioSource === 'sample');
      if (t >= rec.range.end - 0.02 || ended) stopExport();
    }, 50);

    recorder.start(1000);
    recStarting = false;
    setRecordButtons('recording');
    setExportStatus('녹화 중 · ' + range.label + ' (' + fmt(range.start) + ' ~ ' + fmt(range.end) + ')' +
      (audioTrack ? '' : ' · 소리 없이 화면만 녹화돼요') + '. 끝나면 자동으로 저장돼요.');
  } catch (err) {
    canvasStream?.getTracks().forEach(tr => tr.stop());
    displayStream?.getTracks().forEach(tr => { tr.onended = null; tr.stop(); });
    try { audioDest && audioMediaSourceNode?.disconnect(audioDest); } catch (e) {}
    rec = null;
    recStarting = false;
    setRecordButtons('idle');
    setExportStatus(err?.name === 'NotAllowedError' || err?.name === 'AbortError'
      ? '녹화를 취소했어요.'
      : (err?.message || '녹화를 시작하지 못했어요.'));
  }
}

function stopExport(msg) {
  if (!rec || rec.stopping) return;
  rec.stopping = true;
  if (msg) rec.msg = msg;
  clearInterval(rec.watch);
  Studio.pause();                                           // 녹화가 끝나면 재생도 멈춰요
  setExportStatus('파일을 마무리하는 중이에요…');
  try { if (rec.recorder.state !== 'inactive') rec.recorder.stop(); else finishExport(); }
  catch (e) { finishExport(); }
}

function finishExport() {
  if (!rec) return;
  const r = rec;
  rec = null;
  clearInterval(r.watch);
  r.canvasStream?.getTracks().forEach(tr => tr.stop());
  r.displayStream?.getTracks().forEach(tr => { tr.onended = null; tr.stop(); });
  try { r.audioDest && audioMediaSourceNode?.disconnect(r.audioDest); } catch (e) {}
  setRecordButtons('idle');

  const blob = new Blob(r.chunks, { type: r.mimeType });
  if (!blob.size) { setExportStatus('녹화된 내용이 없어요. 다시 시도해 주세요.'); return; }
  const base = (($('fileName')?.value || '').replace(/[\\/:*?"<>|]/g, '_').replace(/\.(webm|mp4)$/i, '').trim() || 'mikaraoke');
  const name = base + r.range.suffix + (r.mimeType.startsWith('video/mp4') ? '.mp4' : '.webm');
  // [QR 받기] 컴퓨터에는 저장하지 않고, share.js 에 영상을 넘겨서 QR 로만 받아요
  window.dispatchEvent(new CustomEvent('mikaraoke:exported', { detail: { blob: blob, name: name, mimeType: r.mimeType } }));
  setExportStatus((r.msg ? r.msg + ' ' : '') + r.range.label + ' 영상을 만들었어요. QR 코드로 휴대폰에 받아 가세요.');
}

function initVideoExport() {
  const toggle = () => { if (rec) stopExport(); else startExport(); };
  on('recordVideo', 'click', toggle);
  on('goExport', 'click', () => document.querySelector('.mode-btn[data-mode="export"]')?.click());
  on('exportScope', 'change', syncExportScope);
  fillExportRange();
  const seg = $('segment');
  if (seg) new MutationObserver(fillExportRange).observe(seg, { childList: true }); // 가사가 바뀌면 다시 채워요
  setRecordButtons('idle');
}
