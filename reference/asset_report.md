# MiKARAoke / ASSET DEVELOPMENT

## 디자인·모션 Asset 확장안

폰트 · 모션 · 배경 | 팀 기능 공유 및 구현 가이드

팀 GitHub 저장소의 `asset-expansion` 브랜치에 Asset 확장 기능을 별도로 작업해 두었습니다. 기존 `main` 브랜치는 변경하지 않았습니다.

---

## 0. 음악과 가사 불러오기

**그림 1. 음악과 가사를 불러오는 시작 화면.**

이번 인터페이스는 응웬님께서 제작하신 기존 인터페이스를 그대로 따른 것이 아니라, 각 Asset을 테스트하기 위해 GPT로 임의 구성한 화면입니다. 이 점을 감안해 주시고, 통합 시에는 인터페이스보다 Asset 요소별 기능과 해당 구현 코드를 중심으로 참고해 주시면 감사하겠습니다.

---

## 1. 폰트

### 텍스트 설정

폰트의 기본 표현과 효과를 분리하여 동일한 글씨체도 다양한 스타일로 활용할 수 있도록 구성했습니다.

| 기능 | 설정 및 적용 범위 |
|---|---|
| **글씨체** | 기존 폰트 6종 + IBM Plex Sans KR. 글씨체 선택 메뉴에서 변경. |
| **글자색** | 가사의 기본 색상. |
| **강조색** | 테두리, 그림자, 그라데이션, 강조 배경 등의 보조색. |
| **굵기** | IBM Plex Sans KR: 400 / 500 / 700. Gowun Batang: 700. 나머지 기존 서체: 400 (해당 서체 지원 굵기). |
| **크기** | 22~210px. 긴 가사는 화면 폭에 맞도록 자동 축소. |
| **텍스트 효과** | Solid, Hollow, Outline, Shadow, Offset Shadow, Glow, Gradient, RGB Split, Highlight, Extrusion. |
| **효과 두께 / 강도** | 1~12. 외곽선 두께, 그림자 거리, 번짐 정도 등 선택한 효과에 따라 의미가 달라짐. |
| **자간** | -5~30px. 일반 배치에서 글자 사이 간격 조절. |
| **가로·세로 위치** | 화면의 10~90% 위치를 기준으로 가사 배치. |
| **정렬 / 글자 방향** | 왼쪽·가운데·오른쪽, 가로쓰기·세로쓰기. 일반 배치에서 제공. |

**글씨체 목록**

Black Han Sans · Do Hyeon · Jua · Hi Melody · Nanum Pen Script · Gowun Batang · IBM Plex Sans KR

### 핵심 구현 코드

```javascript
// assets.js : drawType()
let font = `${s.weight} ${fs}px ${fam}`;
h.font = font;
let x = W * s.x / 100, y = H * s.y / 100;
h.translate(x + dx, y + dy);

// 긴 가사가 잘리지 않도록 폭 제한
fs = Math.min(fs, fs * W * .82 / Math.max(1, h.measureText(text).width));
```

실험적 모션은 모션별 자체 배치 규칙을 사용하므로 일반 자간·정렬·글자 방향 설정을 숨깁니다. 웹 폰트가 로딩되지 않으면 시스템 서체가 사용됩니다.

### 텍스트 효과 10종

동일한 가사와 색 조합에 각 텍스트 효과를 적용한 결과입니다. 효과명은 데모의 선택 메뉴와 동일합니다.

| 효과 | 설명 |
|---|---|
| **Solid** | 기본 채움 · `fillText()` |
| **Hollow** | 외곽선만 · `strokeText()` |
| **Outline** | 채움 + 외곽선 · 선 두께 |
| **Shadow** | 부드러운 그림자 · 거리/흐림 |
| **Offset Shadow** | 뚜렷한 그림자 · 이동 거리 |
| **Glow** | 빛 번짐 · `shadowBlur` |
| **Gradient** | 두 색의 선형 그라데이션 |
| **RGB Split** | 두 색 잔상 · 분리 거리 |
| **Highlight** | 글자 뒤 강조 면 · 여백 |
| **Extrusion** | 반복된 글자 깊이 · 반복 그리기 |

### 핵심 구현 코드

```javascript
// assets.js : drawType() 내부 tx()
h.fillStyle = s.fg;
h.strokeStyle = s.accent;
h.lineWidth = s.stroke * 2;

if (mode === "outline") h.strokeText(str, 0, 0);
h.fillText(str, 0, 0);
```

강조색은 텍스트 효과별로 사용합니다. Hollow는 글자색을 외곽선에 사용하고, Solid에서는 강조색과 효과 강도를 숨깁니다.

---

## 2. 모션

### 모션 유형과 시간 설정

등장, 퇴장, 지속, 실험적 모션에서 각각 하나의 효과를 선택하여 조합합니다.

| 모션 유형 | 선택 옵션 |
|---|---|
| **등장 모션 / 퇴장 모션** | None, Fade, Slide Up, Slide Side, Pop, Blur, Mask, Unfold / Fold, Typewriter, Stagger, Tracking, Compression |
| **지속 모션** | None, Shake, Rotate, Pulse, Float, Bounce, Swing, Orbit, Breathing, Flicker |
| **실험적 모션** | 글자의 형태, 배열, 반복을 변형하는 15종 (다음 페이지) |

### 등장 모션 예시

| 모션 | 설명 |
|---|---|
| **Fade** | 투명도 변화 |
| **Slide Up** | 상하 위치 변화 |
| **Mask** | 일부 영역을 점차 공개 |
| **Typewriter** | 글자 수에 따른 순차 표시 |

### 모션 세부 설정

| 설정 | 범위 / 동작 |
|---|---|
| **등장 시간 / 퇴장 시간** | 각 0.1~3초. 합계가 구간보다 길면 비례 축소. |
| **모션 지속 시간** | 0~12초. 0초 = 구간 전체, 양수 = 지정 시간까지 움직인 후 마지막 상태 유지. 등장·퇴장 시간은 별도. |
| **모션 속도 / 강도** | 속도 0~3배, 강도 0~100%. |
| **반복 수 / 분할 수 / 간격** | 반복 2~14, 분할 2~120, 간격 0~50. 필요한 모션에만 표시. |

### 핵심 구현 코드

```javascript
// assets.js : drawType()
let t = Math.min(time, s.motionSeconds > 0
  ? s.motionSeconds : Infinity) * s.speed;

let k = s.intensity / 100;

// Float: 지속적인 상하 이동
dy += Math.sin(t * 1.5) * 45 * k;
```

Stagger·Tracking은 일반 가로 배치에서만 제공됩니다. 기존 Karaoke Fill은 일반 가로 배치 + Solid + 자간 0 + 가운데 정렬에서 사용합니다. 저음 반응·다음 가사·비주얼라이저는 기존 기능으로 세부 설정에 유지했습니다.

### 실험적 모션 ①

형태의 변형, 잔상, 왜곡, 분할을 중심으로 구성한 키네틱 타이포그래피입니다.

| 모션 | 설명 및 설정 |
|---|---|
| **Stretch** | 글자의 세로 비율을 주기적으로 변화. · 속도/강도 |
| **Echo** | 외곽선 잔상을 여러 겹 반복. · 반복 수/간격 |
| **Warp** | 얇은 수평 조각을 파형으로 이동. · 분할 수/강도 |
| **Slice** | 굵은 수평 조각을 어긋나게 이동. · 분할 수/강도 |
| **Mask** | 외곽선 위로 채움 영역을 이동. · 속도/강도 |
| **Word Split** | 어절을 분리해 위치·비율 변화. · 간격/강도 |

**핵심 구현 코드: Warp / Slice**

```javascript
// assets.js : drawType()의 마지막 합성 단계
let step = Math.max(1, Math.round(H / s.slices));

for (let yy = 0; yy < H; yy += step) {
  let sh = Math.min(step, H - yy);
  let off = Math.sin(yy * .025 + t * 3) * k * 70;

  ctx.drawImage(layer.canvas, 0, yy, W, sh, off, yy, W, sh);
}
```

위 코드는 Warp의 핵심 계산입니다. Slice는 기본 분할 수를 12개로, Warp는 90개로 설정하여 서로 다른 연출을 제공합니다.

### 실험적 모션 ②

반복되는 가사와 글자 단위 배열을 활용하는 효과입니다. 일부는 움직임보다 화면의 구성에 가깝지만 같은 메뉴에서 제공합니다.

| 모션 | 설명 및 설정 |
|---|---|
| **Scroll** | 가사를 일정 간격으로 이동. · 반복 수/간격 |
| **Character Wave** | 음절별 파형과 크기 변화. · 간격/강도 |
| **Cylinder** | 원통 회전처럼 비율과 위치 변화. · 반복 수 |
| **Fill & Outline** | 채움과 외곽선을 순차 교체. · 반복 수/간격 |
| **Grid** | 글자를 행·열 격자에 배치. · 간격/강도 |
| **Circular** | 글자를 원형 궤도에 배치. · 속도 |
| **Repetition** | 가사를 반복 배치. · 반복 수/간격 |
| **Word Focus** | 중간 어절을 확대 강조. · 간격/강도 |
| **Vertical** | 음절을 세로 방향으로 배치. · 간격/강도 |

**핵심 구현 코드: Character Wave**

```javascript
// assets.js : 음절별 위상차를 적용
let q = t * 2 - i * .55;

tx(v, xx + ws[i] / 2, Math.sin(q) * 75 * k,
   1, 1 + .55 * k * Math.cos(q));
```

모션은 시간에 따라 달라지므로 위 이미지는 특정 시점의 정지 화면입니다. 실제 데모에서 속도·강도·반복 수를 조절하여 확인할 수 있습니다.

---

## 3. 배경

### 그래픽 배경

배경 파일을 여러 색상으로 준비하는 대신 Canvas에서 그래픽을 생성하고, 사용자가 원하는 색으로 조합하도록 구성했습니다.

| 배경 유형 | 설명 |
|---|---|
| **Solid** | 단색 · 배경색 1 |
| **Gradient** | 선형 그라데이션 · 색상 1~3 |
| **Airbrush** | 부드러운 방사형 색 번짐 · 색상 1~3 |
| **Color Flow** | 이동하는 색상 덩어리 · 색상 1~3 |
| **Wave / Moiré** | 반복되는 곡선 · 색상 1~3 |
| **Halftone Wave** | 점의 크기 변화 · 색상 1~2 |
| **Ribbed Light** | 세로 굴곡의 빛 · 색상 1~3 |
| **Light & Shadow** | 움직이는 명암 · 색상 1~3 |

### 배경 설정

배경 종류에 따라 필요한 색상 입력란(1~3개)과 배경 속도(0~3)를 표시합니다. 별도 텍스처 메뉴는 제외했습니다. 기존 City Night, Neon Glow, CRT, Palette 배경과 추천 테마는 추가 선택지로 유지합니다.

### 핵심 구현 코드: Airbrush

```javascript
// assets.js : radial()
let g = ctx.createRadialGradient(x, y, 0, x, y, r);

g.addColorStop(0, c);
g.addColorStop(1, c + "00");

ctx.fillStyle = g;
ctx.fillRect(0, 0, W, H);
```

기존 YouTube 썸네일 / 커버 이미지에서 추출한 대표색 5개는 글자색, 강조색, 배경색 1~3에 직접 적용할 수 있습니다. 실제 앨범 커버를 자동으로 검색하는 기능은 아닙니다.

### 이미지 효과 및 모션

이미지 배경을 선택한 경우에만 관련 설정을 표시하도록 구성했습니다. 다만 현재 브랜치에서 직접 테스트했을 때 업로드한 이미지가 배경에 반영되지 않는 문제가 있어, 업로드 기능은 추가 수정이 필요합니다. 아래 효과 예시는 별도 렌더링 테스트에서 생성한 것으로, 현재 업로드 성공을 의미하지 않습니다.

| 효과 | 설명 |
|---|---|
| **Original** | 원본 이미지 |
| **Monochrome** | 명도 기반 흑백 |
| **Duotone** | 두 가지 배경색으로 변환 |
| **Threshold** | 명도 기준 이진화 |
| **Negative** | 색상 반전 |
| **Blur** | 흐림 효과 |
| **Dither** | 배경색 2개를 망점으로 표현 |

**그림 2. 동일 원본에 적용한 이미지 효과. 원본: SpaceX DSCOVR 발사 사진 (scikit-image rocket 예제, 공개 도메인).**

### 이미지 기능 및 설정

| 기능 | 설정 |
|---|---|
| **이미지 효과 강도** | 0~100%. Duotone과 Dither는 배경색 1·2를 활용. |
| **이미지 모션** | None, Zoom, Pan, Punch Zoom, Float, Shake. |
| **이미지 크기 / 위치** | 확대 100~200%, 가로·세로 위치 0~100%, 배경/이미지 속도. |
| **이미지 업로드** | JPG, PNG, WebP 등 로컬 이미지 선택. |

### 핵심 구현 코드: 이미지 픽셀 처리

```javascript
// assets.js : processedPhoto()
let orig = d.data[i + j];

d.data[i + j] = orig + (effect - orig) * s.imageStrength / 100;

c.putImageData(d, 0, 0);
```

기대사항: 향후 프로그램 내 이미지 검색을 제공하면 이미지 확보가 쉬워질 수 있습니다. API 키, CORS, 이용 권한 등을 검토해야 하므로 이번 구현 범위에서는 제외했습니다.

---

## 4. 팀 공유 및 적용

### 기존 코드와의 연결

기존 팀 프로젝트를 기반으로 음악·가사 재생 시간과 새 Asset 렌더러를 연결했습니다. 디자인 기능을 별도 파일로 분리하여 팀원이 필요한 기능만 가져갈 수도 있도록 구성했습니다.

| 파일 | 주요 기능 |
|---|---|
| **sketch.js** | 기존 YouTube·LRCLIB·음원 처리, 팔레트 추출, 재생 시간, 가사 파싱, PNG 저장. `currentLine()`에서 현재 구간 시간 계산. |
| **assets.js** | `AssetEngine.drawType()`: 폰트, 텍스트 효과, 등장·퇴장·지속·실험적 모션. `drawBackground()`: 그래픽 배경. `processedPhoto()`, `drawPhoto()`: 이미지 처리 및 모션. |
| **studio.js** | `Studio.render()`: 기존 S 상태와 AssetEngine 연결. `build()`, `refresh()`: 설정 UI. `select()`, `follow()`: 가사 선택 및 재생 시점 동기화. `edits`: 문장별 스타일 저장. |
| **index.html / style.css** | 음악·가사 준비 화면 및 폰트 / 모션 / 배경 탭. 기존 검색·재생 요소 ID 유지. |
| **canvas-fallback.js** | p5.js CDN 연결 실패 시 이 프로그램의 Canvas 실행을 보완. |
| **README.md** | 실행 및 브랜치 공유 절차. |

### 렌더링 연결 구조

```javascript
// sketch.js : draw()
updateTime(dt);
updateAudioData();

const ln = currentLine();

Studio.follow(ln.idx);
Studio.render(drawingContext, ln);
updateBar();

// studio.js : Studio.render()
AssetEngine.drawBackground(ctx, a, ln.localTime, ln.span);

AssetEngine.drawType(ctx, a, ln.text, ln.localTime, ln.span,
  { karaoke: style.display === "fill", fill: ln.fill }, bassScale);
```

### 검토 및 공유 방법

팀 GitHub 저장소의 `asset-expansion` 브랜치에 작업물을 올려 두었습니다. 기존 `main`과 별도로 확인할 수 있으며, 필요한 기능을 선별한 뒤 팀에서 통합 방식을 결정하면 좋겠습니다. API Key는 코드에 포함하지 않는 것을 원칙으로 합니다.

**브랜치:**  
https://github.com/codnjsh/1204/tree/asset-expansion

팀원분들께서는 Asset별 효과와 기능 구현 코드를 중심으로 검토해 주시면 감사하겠습니다. 이미지 업로드는 현재 정상 동작하지 않으며, 실제 외부 API 연결과 최종 통합 환경에서의 동작은 별도로 확인할 필요가 있습니다.

---

## 5. 사용 경험 및 향후 작업

### 직접 사용하며 느낀 점과 제안

#### 1. 편집할 가사 구간을 먼저 정하기

가사의 타임스탬프를 기준으로 구간을 나누고 각 구간에 서로 다른 Asset을 적용하는 것 자체는 잘 작동했습니다. 다만 실제로 노래를 불러와 편집해 보니 한 곡 안에 가사 구간이 생각보다 많았습니다. 구간마다 폰트, 모션, 배경을 선택하다 보니 모든 가사를 편집하는 데 상당한 시간과 노력이 들었습니다.

처음부터 곡 전체를 편집 대상으로 두기보다는, 음악과 가사를 불러온 직후 사용자가 원하는 가사 몇 줄 또는 시작·종료 구간을 먼저 선택할 수 있으면 좋겠습니다. 선택한 범위 안에서만 가사별 편집을 진행하면 편집해야 할 구간 수가 줄고, 좋아하는 소절이나 하이라이트만으로도 영상을 만들 수 있을 것 같습니다.

**제안 흐름:**

음악·가사 불러오기 → 편집할 가사 또는 시간 범위 선택 → 기본 스타일 적용 → 필요한 가사 구간만 개별 편집 → 미리보기

#### 2. Asset 조합과 프리셋 테마

개별 Asset의 종류와 조절 항목이 많아진 만큼, 실제 사용 과정에서는 어떤 폰트와 모션, 배경을 함께 사용하면 좋을지 고민하게 되었습니다. 자유롭게 편집할 수 있다는 장점은 유지하되, 모든 설정을 처음부터 직접 정해야 하는 부담은 줄일 필요가 있다고 생각합니다.

현재 구현한 Asset 요소들이 괜찮으시다면, 다음 단계로 폰트·텍스트 효과·모션·배경을 조합한 프리셋 테마도 구성해 보겠습니다. 예를 들어 미니멀 타이포그래피, 몽환적 잔상, 흑백 그래픽, 역동적 키네틱 타이포그래피 등 서로 다른 콘셉트를 제공하고, 테마를 선택한 후에도 각 요소를 개별 수정할 수 있게 하는 방식입니다. 구체적인 테마 구성은 팀 피드백을 반영해 결정하고자 합니다.

#### 3. 팀에서 함께 검토할 사항

현재 Asset 중 최종적으로 유지할 기능, 기존 인터페이스에 필요한 설정의 배치, 편집 범위의 사전 선택 방식, 이미지 업로드의 필요 여부를 함께 논의하면 좋겠습니다. 이후 프리셋 테마 구성과 기존 코드 통합을 진행할 수 있을 것 같습니다.