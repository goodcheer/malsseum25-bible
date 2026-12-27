# 말씀25 설계 문서 (Design Docs)

이 디렉토리는 **말씀25 (Bible Unified App)** 의 주요 설계 의도, 아키텍처 결정 내역(ADR), 정책 및 품질 보증 기준을 정리합니다.

## 문서 목록

| 문서 | 설명 |
| --- | --- |
| [아키텍처 및 미니멀 설계 원칙](./architecture.md) | UX/DX/AX 동시 향상 원칙, 슬림 `app.js` + 모듈형 뷰(`views/`) + 공용 UI(`ui/`) 구조, 디자인 토큰, 한글 IME 안전성 계약, 자동 검증 불변식 |
| [저작권 정책 및 찬송가 악보·반주 설계 결정](./copyright-and-sheet-music-policy.md) | 21세기 새찬송가·성경 본문 저작권 분석, 645곡 하이브리드 연동(YouTube/큐레이션), 검증된 퍼블릭 도메인 11곡 내장 원칙, 임의 선율 금지 및 자동 회귀 테스트 기준 |
| [실시간 예배순서지 링크 디렉토리 설계 결정](./worship-directory.md) | 더미 템플릿·본문 파싱 제거 배경, 검증된 정통 교단 정기 업로드 출처 목록, 기독교 특별예배·절기 주제 분류 체계, 병렬 수집·캐싱·보안 원칙 |

---

## 핵심 아키텍처 및 구현 결정 요약

| 영역 | 핵심 결정 및 설계 의도 | 주요 구현 파일 |
| --- | --- | --- |
| **성경 66권 전체 내장** | 퍼블릭 도메인인 **개역한글판(1961, 31,103절)**과 **KJV(31,102절)** 전문을 정적 JSON으로 내장해 오프라인·고속 탐색 지원. 불필요한 부가 탭(성경사전·전도편지·새신자가이드)을 제거해 핵심 예배·묵상 흐름에 집중 | `public/data/bible-krv.json`, `public/data/bible-kjv.json`, `public/js/bibleLoader.js` |
| **한글 Fuzzy 검색 & IME 안전성** | 한글 자모 분해 + Damerau-Levenshtein 편집 거리 + 초성 검색 + 직접 구절 파싱(`요 3:16`) 지원. 검색 중 전체 DOM 재렌더링으로 인한 한글 조합 깨짐을 방지하기 위해 입력창 유지 + 결과 영역 부분 갱신 적용 | `public/js/fuzzySearch.js`, `public/js/ui/dom.js` |
| **권한 관리(RBAC) & 계정별 북마크** | Firebase Auth(Google 로그인) + Firestore Enterprise DB(`bible-unified-db`) 기반 `admin` / `approved` / `pending` / `rejected` 역할 분리. 북마크(외부 예배순서지 링크 포함)는 사용자 UID 기준으로 격리 저장하며, 클릭 시 성경/찬송 이동 또는 외부 원본 링크 새 탭 열기 지원 | `firestore.rules`, `firebase-blueprint.json`, `public/js/cloudStore.js` |
| **실시간 예배순서지 링크 디렉토리** | PDF/HWP/이미지 등 포맷 이질성을 고려해 본문 파싱·더미 템플릿을 제거하고 검증된 주요 정통 교단 게시판·RSS의 **제목·출처·도메인·교단·날짜 링크**만 실시간 병렬 집계(`Promise.allSettled`, 15분 TTL 캐시). 교단 필터(예장합동 등) 및 특별예배 주제 필터 제공 | `server/worshipDirectory.js`, `server.js`, `public/js/views/worship.js` |
| **찬송가 1~645장 하이브리드 설계** | 저작권 준수와 실용성을 양립하기 위해 645곡 서지 색인 + YouTube 악보/반주 검색 + 관리자 큐레이션 공식 영상 임베드(`hymnLinks/{hymnId}`) + 검증된 퍼블릭 도메인 11곡 4성부 원곡 악보 내장으로 구성 | `public/data/hymns-index.json`, `public/js/hymnCatalog.js`, `public/js/hymnScores.js` |
| **따라부르기 중심 피아노 & 악보 싱크** | 회중·개인 찬송 따라부르기 목적에 맞춰 소프라노 멜로디 버스와 반주 버스를 분리(`melodyLead` 기본값). 1.6초 Look-ahead 스케줄러 + 세션 게이트로 정지 후 재재생 안정성 확보. 재생 중 실시간 음표 하이라이팅 및 음표 클릭 즉시 구간 점프(Seek) 지원 | `public/js/audioPlayer.js`, `public/js/ui/hymnSheet.js`, `public/css/styles.css` |
| **배포 및 캐시 무효화** | 모바일·PWA 환경에서 구버전 번들이 남지 않도록 `/`·`/sw.js`에 `no-store`, `/dist/*`에 `no-cache, must-revalidate` 헤더를 적용하고, 배포마다 `?v=N` 및 Service Worker 캐시 버전을 동기화 | `server.js`, `public/index.html`, `public/sw.js` |
