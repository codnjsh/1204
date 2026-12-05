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

// 카카오에서 보낸 API 쓰시면 됌

const YT_API_KEY = ''; // local only; do not commit a real key
function getYTKey() { return ($('ytKey')?.value.trim() || YT_API_KEY).trim(); }

// ---------- 1. 데이터 ----------
const SAMPLE_DUR = 24;
const SAMPLE_LYRICS = [
  { at: 0, text: '불 꺼진 방, 화면이 켜지면' },
  { at: 4, text: '익숙한 반주가 날 불러' },
  { at: 8, text: '마이크를 꼭 쥐고서' },
  { at: 12, text: '오늘 밤 주인공은 나' },
  { at: 16, text: '네온 빛 따라 흘러가' },
  { at: 20, text: '멈추지 말고 노래해' }
];

const FONTS = [
  { name: 'IBM Plex Sans KR', label: 'IBM Plex Sans KR (기본 고딕)' },
  { name: 'Black Han Sans', label: '검은고딕 (굵고 강하게)' },
  { name: 'Do Hyeon', label: '도현 (깔끔한 레트로)' },
  { name: 'Jua', label: '주아 (둥글고 귀엽게)' },
  { name: 'Hi Melody', label: '하이멜로디 (손글씨)' },
  { name: 'Nanum Pen Script', label: '나눔펜 (펜글씨)' },
  { name: 'Gowun Batang', label: '고운바탕 (서정적인 명조)' }
];

const DEFAULT_PALETTE = ['#7fc4ff', '#6b5bd6', '#ff9a3c', '#ff7fd6', '#141238'];

// 추천 테마: 키 이름이 S(현재 설정)의 키와 같아서 Object.assign으로 그대로 적용돼요
const THEMES = {
  hangang: {
    name: '한강 야경 발라드',
    desc: '도시 야경 + 파란 글로우, 가사가 천천히 들어와요.',
    bg: 'night', font: 'Do Hyeon', color: '#7fc4ff', motion: 'none',
    speed: 3, intensity: 35, size: 52, align: 'center', posX: 50,
    posY: 72, display: 'whole', showNext: false
  },
  disco: {
    name: 'Y2K 디스코',
    desc: '보랏빛 네온 + 핑크 가사, 박자에 맞춰 쿵쿵 커져요.',
    bg: 'led', font: 'Black Han Sans', color: '#ff7fd6', motion: 'scale',
    speed: 6, intensity: 55, size: 60, align: 'center', posX: 50,
    posY: 50, display: 'whole', showNext: false
  },
  tv: {
    name: '레트로 브라운관',
    desc: '옛날 노래방 TV 느낌. 아래에서 색이 차오르는 정석 스타일.',
    bg: 'tv', font: 'Jua', color: '#4fa8ff', motion: 'none',
    speed: 3, intensity: 20, size: 54, align: 'center', posX: 50,
    posY: 84, display: 'fill', showNext: true
  },
  punk: {
    name: '네온 펑크',
    desc: '어두운 단색 + 노랑 가사를 왼쪽 위에 크게, 강하게 흔들려요.',
    bg: 'solid', bgColor: '#120d1e', font: 'Black Han Sans',
    color: '#ffb35c', motion: 'shake', speed: 8, intensity: 70,
    size: 64, align: 'left', posX: 8, posY: 18, display: 'whole',
    showNext: false
  }
};

// ---------- 2. 현재 상태 ----------
// 이 객체의 키 = index.html 입력창의 id. 입력을 바꾸면 자동으로 여기에 반영돼요.
const S = {
  bg: 'night', bgColor: '#1b1f4c', palette: null,
  font: 'Do Hyeon', color: '#7fc4ff', size: 52, align: 'center',
  posX: 50, posY: 70,
  display: 'whole', showNext: false,
  motion: 'none', speed: 3, intensity: 35,
  bassOn: false, bassAmt: 60,
  viz: 'none', vizColor: '#7fc4ff', vizSens: 60,
  lyricOffset: 0 // 가사 싱크 보정(초). + 이면 가사가 더 빨리 나와요
};

Object.assign(S, {bg:'solid',bgColor:'#e9e5dc',bg2:'#c0a9d2',bg3:'#dfa3b9',font:'IBM Plex Sans KR',color:'#242520',accent:'#8e496b',weight:700,size:100,posX:50,posY:50,textEffect:'solid',stroke:2,letterSpacing:0,orientation:'horizontal',entrance:'fade',exit:'fade',experimental:'stretch',speed:1,intensity:60,copies:5,slices:90,spacing:12,motionSeconds:0,enterTime:.65,exitTime:.45,bgSpeed:.6,imageEffect:'none',imageMotion:'none',imageStrength:100,imageZoom:100,imageX:50,imageY:50,imageId:null});
let lyrics = SAMPLE_LYRICS; // 현재 가사 [{at, text}]
let customLyrics = false;   // LRC로 바꿨는지
let t = 0;                  // 재생 위치(초)
let clock = 0;              // 모션용 시계(초)
let playing = false;
let seeking = false;

// 오디오 (업로드한 mp3/wav)
let audio = null, audioCtx = null, analyser = null, audioUrl = null;
let freqData = null, timeData = null;
let bass = 0, bassPeak = 0.3;

// ---------- YouTube Player ----------
let audioSource = 'sample'; // sample | local | youtube
let ytPlayer = null;
let ytReady = false;
let selectedVideoId = null;
let pendingVideoId = null;
let ytDuration = 0;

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
          $('playBtn').textContent = '일시정지';
          setYt('YouTube 재생 중');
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
      }
    }
  });
};

// ---------- 3. p5 기본 함수 ----------
function setup() {
  const c = createCanvas(W, H); c.parent('stage'); pixelDensity(1);
  AssetEngine.init();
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

function updateTime(dt) {
  if (audioSource === 'youtube') {
    if (ytPlayer && ytReady && selectedVideoId && playing) {
      t = ytPlayer.getCurrentTime() || 0;
      ytDuration = ytPlayer.getDuration() || ytDuration;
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
function currentLine() {
  const D = duration();
  const tt = t + (S.lyricOffset || 0); // 싱크 보정 적용
  let idx = -1;
  for (let i = 0; i < lyrics.length; i++) {
    if (tt >= lyrics[i].at) idx = i;
  }
  if (idx < 0) return {idx:-1,text:'',next:'',prog:0,fill:0,localTime:Math.max(0,tt),span:Math.max(.001,lyrics[0].at)};
  const start = lyrics[idx].at;
  const end = idx + 1 < lyrics.length ? lyrics[idx + 1].at : D;
  const span = Math.max(0.001, end - start);
  const text = lyrics[idx].text;
  // 노래방 채우기: 줄 길이에 맞춘 예상 가창 시간 안에 다 채움 (간주가 길어도 늘어지지 않게)
  const sing = Math.min(span, Math.max(1.2, Array.from(text).length * 0.3));
  return {
    idx: idx,
    localTime: Math.max(0, Math.min(span, tt - start)),
    span: span,
    text: text,
    next: idx + 1 < lyrics.length ? lyrics[idx + 1].text : '',
    prog: clamp01((tt - start) / span),
    fill: clamp01((tt - start) / sing)
  };
}
function parseLRC(lrc) {
  const out = [];
  (lrc || '').split('\n').forEach(function (line) {
    const re = /\[(\d+):(\d+(?:\.\d+)?)\]/g;
    let m;
    const stamps = [];
    while ((m = re.exec(line))) stamps.push(m);
    if (!stamps.length) return;
    const text = line.replace(/\[[^\]]*\]/g, '').trim();
    stamps.forEach(function (st) {
      out.push({ at: +st[1] * 60 + parseFloat(st[2]), text: text });
    });
  });
  out.sort((a,b)=>a.at-b.at);
  const unique=[];
  for(const row of out) { const last=unique[unique.length-1]; if(last && last.at===row.at) last.text=[last.text,row.text].filter(Boolean).join(' / '); else unique.push(row); }
  if(unique.length && unique[0].at>0) unique.unshift({at:0,text:''});
  return unique;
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
    const src = audioCtx.createMediaElementSource(a);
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
    g.addColorStop(0, '#0b1236');
    g.addColorStop(0.58, '#2a2f7a');
    g.addColorStop(1, '#0c1030');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const ch = H * 0.46; // 건물이 서 있는 영역 높이
    SKY.forEach(function (h, j) {
      const bx = j * 0.072 * W;
      const bw = 0.064 * W;
      const bh = h / 100 * ch;
      const bb = H - ch * 0.2;
      ctx.fillStyle = '#0a0d2a';
      ctx.fillRect(bx, bb - bh, bw, bh);
      ctx.strokeStyle = 'rgba(242,166,90,.18)';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, bb - bh + 0.5, bw - 1, bh - 1);
    });

    g = ctx.createLinearGradient(0, H - ch * 0.22, 0, H); // 물
    g.addColorStop(0, 'rgba(40,60,160,.85)');
    g.addColorStop(1, '#070a24');
    ctx.fillStyle = g;
    ctx.fillRect(0, H - ch * 0.22, W, ch * 0.22);

  } else if (S.bg === 'led') {
    const cx = W * 0.5, cy = H * 0.35;
    const rx = W * 0.5 * Math.SQRT2, ry = H * 0.65 * Math.SQRT2;
    ctx.translate(cx, cy);
    ctx.scale(rx / ry, 1); // 타원형 그라데이션
    g = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
    g.addColorStop(0, '#5b3fa8');
    g.addColorStop(0.6, '#22195a');
    g.addColorStop(1, '#0d0b2a');
    ctx.fillStyle = g;
    ctx.fillRect(-cx * ry / rx, -cy, W * ry / rx, H);

  } else if (S.bg === 'tv') {
    g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#8fb6d6');
    g.addColorStop(0.55, '#cdb98f');
    g.addColorStop(1, '#8a6440');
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

  setMsg('가사 ' + L.length + '줄을 적용했어요.');
}

// ---------- 9-2. YouTube Data API (API key — 공개 데이터 읽기 전용) ----------
// 곡명으로 영상을 검색 → 결과를 고르면 노래 재생 + 썸네일 색 추출
function decodeHtml(s) {
  return new DOMParser().parseFromString(s || '', 'text/html').documentElement.textContent;
}

function searchYouTube() {
  const q = $('ytQuery').value.trim();
  if (!q) return;

  const apiKey = getYTKey();
  if (!apiKey || apiKey === 'Holder') {
    setYt('YouTube API 키를 설정해 주세요. (sketch.js 맨 위 YT_API_KEY)');
    return;
  }

  setYt('YouTube에서 검색하는 중…');

  const url =
    'https://www.googleapis.com/youtube/v3/search' +
    '?part=snippet' +
    '&type=video' +
    '&videoEmbeddable=true' +
    '&maxResults=8' +
    '&q=' + encodeURIComponent(q) +
    '&key=' + encodeURIComponent(apiKey);

  fetch(url)
    .then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok) {
          throw new Error((j.error && j.error.message) || ('HTTP ' + r.status));
        }
        return j;
      });
    })
    .then(function (j) {
      const ul = $('ytResults');
      ul.innerHTML = '';
      const items = j.items || [];

      setYt(items.length
        ? '검색 결과를 선택하면 노래가 재생됩니다.'
        : '검색 결과가 없습니다.');

      items.forEach(function (it) {
        const videoId = it.id.videoId;
        const snippet = it.snippet;
        const th = snippet.thumbnails || {};
        const thumb = (th.medium || th.default || {}).url;

        if (!videoId || !thumb) return;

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
          selectYouTubeVideo(videoId, snippet.title);
        };

        li.appendChild(b);
        ul.appendChild(li);
      });
    })
    .catch(function (err) {
      setYt('YouTube 검색 오류: ' + (err.message || err));
    });
}
function selectYouTubeVideo(videoId, title) {
  releaseAudio(); // 먼저 로컬 오디오를 정리하고 (playing/t 초기화 포함)

  audioSource = 'youtube';
  $('playerDock').hidden=false;
  selectedVideoId = videoId;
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

      if (key !== 'lyricOffset') { Studio.pause(); Studio.commit(); }
      Studio.refresh();
    };

    el.addEventListener('input', upd);
    el.addEventListener('change', upd);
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
