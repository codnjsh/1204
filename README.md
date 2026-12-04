# MiKARAoke / Asset Studio

기존 응웬의 HTML, sketch.js, CSS를 기반으로 디자인 Asset을 확장한 팀 검토용 통합본입니다. 기존 팀 저장소의 main을 직접 수정하지 않고 `asset-expansion` 브랜치에서 테스트하는 것을 권장합니다.

## 실행
1. ZIP을 풀고 폴더를 VS Code에서 엽니다.
2. `index.html`을 Live Server로 실행합니다. 또는 폴더에서 `python -m http.server 8000` 실행 후 `http://localhost:8000`으로 접속합니다.
3. YouTube 검색은 음악 화면의 API Key 입력란에 키를 입력하거나 `sketch.js`의 `const YT_API_KEY = '';`를 로컬에서만 수정합니다. 실제 키는 절대로 커밋하지 마세요. GitHub Pages에서는 브라우저 입력란을 사용하세요. 키에 YouTube Data API v3 및 허용 사이트 제한이 필요합니다. URL 직접 입력과 LRCLIB 검색은 검색 키가 필요하지 않습니다.
4. YouTube 곡 / MP3·WAV를 선택하고 LRCLIB 검색 또는 LRC 직접 입력 후 편집 화면으로 이동합니다. 음악 없이 테스트하려면 샘플로 테스트를 선택합니다.
5. 폰트 / 모션 / 배경 탭에서 현재 가사를 편집합니다. 여러 문장 또는 전체에 적용하려면 범위 선택 후 적용 버튼을 누릅니다. 현재 문장 초기화는 현재 기본 스타일로 되돌립니다. 전체 적용은 기본 스타일도 갱신합니다.

## 파일 구조
- `sketch.js`: 제공된 원본의 검색, 플레이어, 음원, 팔레트, 가사 파싱·재생 시간 및 PNG 저장 기능. UI 초기화와 가사 구간 연결을 소폭 수정.
- `assets.js`: 독립 렌더러. `AssetEngine.drawType(ctx, style, text, localTime, span, ln, bassScale)` / `AssetEngine.drawBackground(ctx, style, localTime, span)`.
- `studio.js`: 폰트·모션·배경 UI, 가사별 스타일 상태 및 기존 코드 연결. `Studio.render()`에서 원본 상태를 렌더러의 파라미터로 매핑.
- `index.html`, `style.css`: 음악/가사 준비 화면, 기존 검색 ID, 편집 화면 및 탭. 기존 CSS 위에 Asset Lab UI 스타일을 적용.
- `canvas-fallback.js`: p5 CDN 미연결 시 이 프로그램에 한해 최소 Canvas 실행을 지원.

## 기존 저장소에 올리기
기존 팀 Repository를 로컬에 클론해 둔 상태에서, 작업 중인 변경이 있는지 `git status`로 먼저 확인합니다. 미커밋 작업이 있다면 먼저 따로 저장합니다. 다음 명령은 main이 실제 기본 브랜치일 때의 예시입니다.

```sh
git switch main
git pull --ff-only origin main
git switch -c asset-expansion
```

ZIP의 파일을 저장소 루트에 복사합니다. 기존의 다른 파일은 삭제할 필요 없습니다. 변경 내용을 확인하고 API 키가 빈 문자열인지 확인한 뒤:

```sh
git add index.html style.css sketch.js assets.js studio.js canvas-fallback.js README.md
git diff --cached
git commit -m "Expand typography, motion and background assets"
git push -u origin asset-expansion
```

이미 같은 이름의 브랜치가 있다면 `git switch asset-expansion`을 사용합니다. GitHub에서 Pull Request를 열고 검토 후 합칩니다. main은 Merge 이전까지 변경되지 않습니다. 브랜치 push만으로 새 GitHub Pages 주소가 생성되지는 않습니다. 기존 Pages 설정은 팀과 합의 없이 바꾸지 않습니다.

## 사용성 및 제한
- 모션 지속 시간 0 = 전체 가사 구간. 양수 = 지정한 시간까지 움직이고 이후 해당 모션 상태 유지. 등장·퇴장 시간은 별도. 짧은 구간에서는 등장·퇴장 시간을 비례 축소.
- Stagger/Tracking은 일반 가로 배치 전용. 실험적 모션과 조합 시 해당 옵션을 비활성화합니다. 일반 자간·정렬·세로쓰기는 실험적 모션의 별도 배치 규칙에 의해 숨겨집니다.
- Karaoke Fill은 일반 가로 배치 + Solid + 자간 0 + 가운데 정렬에서 제공되며, 문장 시간 기반의 추정 채움입니다. 다른 조합을 선택하면 기본 가사 표시로 돌아갑니다.
- YouTube의 저음 반응·비주얼라이저는 원본 코드와 같이 가상 박자입니다. 로컬 음원은 Web Audio 분석을 사용합니다. 기존 비주얼라이저는 세부 메뉴에서만 제공하며 신규 Asset에는 포함하지 않습니다.
- 대표색은 YouTube 썸네일 또는 커버 이미지에서 추출합니다. CORS에 따라 썸네일 색 추출이 실패할 수 있습니다. 썸네일을 실제 배경 이미지로 자동 사용하지 않습니다.
- 이미지 업로드는 선택 사항이며 검색 기능은 미구현입니다. PNG 저장만 제공하며 비디오 내보내기는 아직 없습니다. 브라우저 새로고침 시 편집 상태는 초기화됩니다.
- Chromium Canvas 환경에서 모의 API 응답을 사용해 YouTube/LRCLIB 검색 요청 및 결과 선택, 타임라인, 범위 적용, 모션 시간, 이미지 업로드와 효과를 검증했습니다. 실제 외부 API, CDN 폰트, YouTube 영상 재생, GitHub Pages 배포는 별도 테스트가 필요합니다.
