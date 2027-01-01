# 아키텍처 및 미니멀 설계 원칙

말씀25는 **Linear**와 **Apple Notes**의 절제된 완성도를 목표로 UX(사용자 경험), DX(개발자 경험), AX(에이전트 경험)를 동시에 높이기 위해 설계되었습니다.

## 1. 핵심 원칙

- **단순한 목적**: 예배와 묵상의 핵심 흐름(성경 · 검색 · 북마크 · 예배 · 찬송)에만 집중합니다.
- **불필요한 문구 제거**: 태그라인, 장황한 안내문, 예시 칩 행을 제거합니다. 화면이 스스로 설명되도록 레이아웃과 타이포그래피로 위계를 만듭니다.
- **작고 명확한 모듈 경계**: 3,000줄 단일 `app.js`를 상태(`state.js`), 공용 UI(`ui/`), 화면별 뷰(`views/`), 얇은 오케스트레이터(`app.js`)로 분리해 사람과 에이전트 모두 한 번에 읽고 수정할 수 있습니다.
- **불변식 테스트로 보호**: 구조 리팩터링 중에도 한글 IME 안전성, 교단 검증, 저작권 허용 목록, 공식 찬송가 645곡 임베드, 뒤로가기 가드가 깨지지 않도록 Property-Based 테스트(`tests/properties.test.js`)로 강제합니다.

## 2. 모듈 구조

```text
server/
└── worshipDirectory.js    # 검증된 교회·언론 가정예배지 실시간 링크 집계기 (신년 시즌 자동 태깅, embeddable 메타, 15분 TTL)

public/js/
├── app.js                 # 얇은 컨트롤러 (<= 280줄): 셸, 인증·승인 게이트, 해시 경로 복원 + History 라우터, 오버레이/뷰 마운트, SW 등록
├── router.js              # 해시 경로 유지(새로고침 복원) + 계층적 뒤로가기 제스처·History API 라우터 + 루트('bible') 2초 종료 가드
├── runtime.js             # Web PWA / Android Capacitor APK 런타임 브리지 (API URL, 네이티브 백버튼, SplitWebView)
├── worshipLocalParser.js  # 클라이언트 전용 한국어 성경 절 범위 · 찬송가 번호 로컬 파서
├── state.js               # 중앙 상태 (성경 한글 기본), RBAC 탭/경로 가드, 통합 검색, 북마크 내비게이션
├── ui/
│   ├── dom.js             # esc, showToast, bindImeInput, bindInfoPopovers, 단색 SVG icon()
│   ├── modals.js          # 북마크/메모 편집 모달
│   ├── onboarding.js      # 60대 시니어 선택적 3단계 온보딩 + 화면별 1회 맥락 팁
│   ├── companionDrawer.js # 전역 빠른 성경·찬송 드로어(바텀시트/사이드패널, 645곡 공식 YouTube 임베드) + 앱 내 분할 외부 뷰어
│   └── worshipSession.js  # 한 화면 가정예배 진행 모드 + 가족 공유 예배지 생성·수정·열람
├── views/                 # 각 뷰 <= 420줄, render*(ctx) + mount*(ctx) 규약 (7개 뷰)
│   ├── approval.js        # 미승인(비로그인·대기·거절) 사용자 전용 승인 요청 페이지
│   ├── bible.js           # 성경 리더 (기본 랜딩, 개역한글 기본, 한영 토글, 2단 피커, 구절 플로팅 바)
│   ├── search.js          # 통합 Fuzzy 검색 (bindImeInput)
│   ├── bookmarks.js       # 북마크·태그 필터, 소유자 무관 백업/복원, Fuzzy 검색 (bindImeInput)
│   ├── worship.js         # 가족 공유 가정예배 + 실시간 가정예배지 디렉토리 (주제별 건수, 새해 강조, 분할 뷰어)
│   ├── hymns.js           # Split-pane 새찬송가 645곡 색인 + 공식 (재)한국찬송가공회 YouTube 임베드 + 관리자 커스텀 오버라이드
│   └── admin.js           # 관리자 RBAC 승인 테이블 (bindImeInput)
└── (domain modules)       # bibleLoader.js, fuzzySearch.js, bookmarks.js, cloudStore.js,
                           # hymnCatalog.js, data.js, firebase.js
```

모든 뷰는 `app.js`에서 주입하는 동일한 컨텍스트 `ctx`를 사용합니다.

```js
{
  state, cloud, router, onboarding, applyThemeAndFont, navigateTo, render,
  ensureSignedIn, ensureApprovedUser,
  openBookmarkModal, openOnboardingModal,
  openBibleCompanion, openHymnCompanion,
  openExternalViewer, openWorshipSessionDraft, openWorshipSessionView
}
```

## 3. 디자인 토큰 및 스타일 시스템 (`public/css/styles.css`)

- **라이트(Warm Paper Linen)**: `#fbfaf8` 배경, `#ffffff` 시트, `rgba(24,24,27,0.09)` 헤어라인 보더, `#18181b` 잉크, `#b47b26` 웜 앰버 악센트.
- **다크(Graphite)**: `#0f1012` 배경, `#16171a` 시트, `#f4f4f5` 잉크, `#e0b25c` 악센트. 보라색 그라데이션이나 과한 그림자를 사용하지 않습니다.
- **타이포그래피**: UI는 `Inter`, 본문/묵상/기도문은 `Noto Serif KR` (`--scripture-size`, 13–26px 조절).
- **레이아웃**: 읽기·목록 중심 화면(승인요청·성경·검색·북마크·예배·관리)은 `680px` `.reading-col`, 찬송 탐색+영상 화면은 `>= 860px`에서 2단 `.split-pane`을 사용합니다.

## 4. 한글 IME 안전성 계약

모든 검색 입력창(`#fuzzy-search-input`, `#bm-search-input`, `#hymn-search-input`, `#admin-user-search`, `#worship-search-input`)은 `public/js/ui/dom.js`의 `bindImeInput(inputEl, onUpdate, { debounceMs })`를 통해 연결합니다.

- 입력 중 전체 `render()`를 절대 호출하지 않습니다.
- 결과 컨테이너만 부분 갱신합니다.
- `compositionend`에서 항상 최종 값을 flush하여 조합 중인 자모 분리를 방지합니다.

## 5. 품질 및 AX 불변식

`tests/properties.test.js`의 **Property 11** 및 기존 **Property 1~10**이 다음을 자동 검증합니다.

- `public/js/app.js` `<= 280`줄, `public/js/views/*.js` 정확히 7개 파일(`today.js` 삭제 유지) 및 각 `<= 420`줄 (`render*`, `mount*` export 필수).
- 5개 검색 입력창이 `bindImeInput`을 통해 연결되고 `dom.js`에 `compositionend` 핸들러가 존재.
- 미승인 사용자는 `approval` 페이지만 접근 가능하며, 승인/관리자 메뉴에는 `approval` 경로가 노출되지 않음.
- 북마크 Export JSON에는 내부 `ownerId`·`id`를 제외하고, 찬송 북마크에는 공식 유튜브 채널 리다이렉트(`youtubeUrl`)를 포함하며 정적 `content`는 생략(복원 시 자동 복구).
- 더미 템플릿(`INITIAL_WORSHIP_ORDERS`), 구 파서(`worshipImporter`/`worshipParser`), 제거된 기능(`today.js`, `devotionalDirectory.js`, `hymnScores.js`, `audioPlayer.js`, `hymnSheet.js`), 제거된 문구·클래스(`brand-sub`, `추천 테스트:`, `card-hero`, `FREE_PUBLIC_HYMN_RESOURCES`, `state.chapters`) 재유입 금지.
- `public/index.html`과 `public/sw.js`의 `?v=N` 및 캐시 버전 동기화.
