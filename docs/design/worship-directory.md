# 실시간 예배순서지 링크 디렉토리 설계 결정

## 1. 배경 및 핵심 결정

기존 예배순서지 기능은 내장 더미 템플릿(`INITIAL_WORSHIP_ORDERS`), 본문 파싱(`worshipParser.js`), 편집 패널, 관리자 공용 배포를 포함하고 있었습니다. 다음 이유로 **실시간 외부 링크 디렉토리(+ 북마크)**로 단순화했습니다.

- **포맷 이질성**: 한국 교회가 배포하는 예배순서지는 게시판 HTML, PDF, HWP, 이미지 카드 등 형식이 제각각이어서 단일 파서로 안정적으로 본문을 추출할 수 없습니다.
- **저작권·신뢰성**: 본문을 복제·변환하지 않고 **원본 게시물 링크**로 직접 연결하면 최신 개정판·첨부파일·저작권 표기를 그대로 유지할 수 있습니다.
- **본문 파싱 금지 원칙**: 서버(`server/worshipDirectory.js`)는 각 게시판 **목록 페이지**만 조회하며, 개별 게시물 본문·PDF·이미지는 절대 내려받거나 파싱하지 않습니다.
- **원본 직접 연결 원칙**: Google News RSS 같은 중개 리다이렉트를 거치지 않고, 교회 공식 게시판(15곳)과 기독교 언론사 자체 페이지(4곳)로 직접 연결합니다.
- **기도·말씀 전문 포함 기준**: 사용자가 순서지를 보고 **그대로 예배를 진행할 수 있는 출처**만 선정합니다.
  - **포함 기준**: `yhdch.org` 추도·명절 가정예배 모범처럼 **기도문·성경봉독·말씀(설교) 전문**이 순서지(HTML·이미지·PDF) 안에 포함된 출처.
  - **제외 기준**: `naesoo.or.kr` 주보처럼 찬송·기도·설교 **목차만 있는 주보 7종**과, 혼합 게시판 내 본당 절기·임직·은퇴·송구영신·성금요일·일정 안내·구역예배 교안 게시물.
- **단순한 UX**: 제목, 출처명, 도메인, 교단, 날짜만 목록으로 보여주고, 클릭 시 원본을 새 탭으로 엽니다. 필요한 링크만 옆의 북마크 버튼으로 저장합니다.

## 2. 검증된 실시간 출처 목록 (2026년 12월 기준, 총 19개)

주요 정통 교단(예장합동·예장통합·기독교한국침례회·기독교대한성결교회·독립교회) 교회 공식 게시판 **15곳**과 기독교 언론사 직접 페이지 **4곳**(기독신문·한국기독공보·크리스천투데이·국민일보 더미션)을 포함하며, 교단 필터 탭은 **전체 · 예장합동 · 예장통합 · 기침 · 기성 · 기타** 6개로 구성합니다.

| 출처 | 도메인 | 교단 | 게시판 / 주기 | 기본 주제 |
| --- | --- | --- | --- | --- |
| 분당우리교회 | `woorichurch.org` | 예장합동 | 가정예배 (`board_seq=83`) · 주간 업로드 | `family` |
| 분당우리교회 | `woorichurch.org` | 예장합동 | 공지·행사 (`board_seq=10`, 가정예배 필터) · 명절 | `holiday` |
| 오륜교회 | `oryun.org` | 예장합동 | 다운로드 자료실 (`menu=430`, 가정·추모·명절 필터) | `holiday` |
| 삼일교회 | `samilchurch.com` | 예장합동 | 공지사항 (`/news`, 가정예배·추도·추모 필터) | `holiday` |
| 인천 용현동교회 | `yhdch.org` | 예장합동 | 추도예배 모범 (`board_code=memorial`) · 추도/명절 | `memorial` |
| 곁에있는교회 | `byschurch.org` | 예장합동 | 공지사항 (`board_seq=1`, `순서지` 검색) · 명절 가정예배 | `holiday` |
| 기독신문 | `kidok.com` | 예장합동 | `[가정예배]` 연재 (`sc_serial_code=SRN107`) · 주간 | `family` |
| 영락교회 | `youngnak.net` | 예장통합 | 자료실 (`keyword=예배`, 가정예배·추모 필터) | `holiday` |
| 꿈의숲교회 | `dreamforestchurch.org` | 예장통합 | 예배순서지 (`/Board/Index/143`, 가정예배·추모 필터) | `holiday` |
| 연동교회 | `ydpc.org` | 예장통합 | 공지사항 (`/Board/Index/50926`, 가정예배·추모 필터) | `holiday` |
| 포항늘사랑교회 | `phnsrc.com` | 예장통합 | 예배순서지 (`/Board/Index/62`, 명절·가정예배 필터) | `holiday` |
| 한영교회 | `hanyoung.org` | 예장통합 | 명절 가정예배 (`/Board/Index/27`) · 명절/가정 | `family` |
| 높은뜻광성교회 | `gwks.org` | 예장통합 | 소식 (`/Board/Index/61`, 가정예배 필터) | `holiday` |
| 한국기독공보 | `pckworld.com` | 예장통합 | 가정예배 (`/section.php?sid=4`) · 주간 | `family` |
| 지구촌교회 | `jiguchon.or.kr` | 기독교한국침례회 | 공지사항 (`stx=순서지`, 가정예배·추모·명절 필터) | `holiday` |
| 대신성결교회 | `dskehc.org` | 기독교대한성결교회 | 추도·명절 가정예배지 (`/Board/Index/6573`) | `holiday` |
| 과천 중신교회 | `joongshin.org` | 독립교회(WAIC) | 각종양식 (`/home/f04/`) · 예배순서지 분류 | `holiday` |
| 크리스천투데이 | `christiantoday.co.kr` | 기독교언론 | 기독컨텐츠 (`/sections/기독컨텐츠`) · 명절 순서지 필터 | `holiday` |
| 국민일보 더미션 | `kmib.co.kr` | 기독교언론 | 신앙생활 (`/list/755`) · `가정예배 365` 필터 | `family` |

### 제외된 출처 및 사유
- **목차 전용 주보 7곳 제거**: `woorichurch-weekly`(분당우리교회 주보), `samil-weekly`(삼일교회 주보), `naesoo-weekly`(내수동교회 주보), `youngnak-weekly`(영락교회 주보), `dure-weekly`(두레교회 주보), `manna-weekly`(만나교회 주보), `kdchurch-weekly`(경동교회 주보) — 기도·말씀 전문 없이 순서 목차만 제공해 예배 진행 불가.
- **Ohmychurch CMS 계열 연동 완료**: 기존에 시험한 `/Board/List/<id>` 경로는 `시스템 오류 안내` HTML을 반환했으나, 정식 목록 경로인 **`/Board/Index/<id>`** 는 숫자 HTML 엔티티(`&#NNNNN;`) 기반의 완전한 SSR HTML을 반환합니다. 단일 `extractOhmychurchBoard()` 헬퍼로 표형(`<tr>`) 및 카드형(이중 `<a>` 태그) 게시판을 통합했습니다.
- **Google News RSS 제거**: 중개 리다이렉트(`news.google.com/rss/articles/...`), 교회 직접 링크와의 중복, 제목 기반 교단 추론 한계를 없애기 위해 기본 피드(`gnews-rss`)와 검색 fallback(`gnews-q`)을 모두 제거하고 기독교 언론사 자체 페이지를 직접 연결했습니다.
- **기타 제외된 출처**:
  - **SPA / 뷰어 전용 대형교회**: `sarang.org`, `somang.net`, `onnuri.org`, `gsmch.org`, `eshinchon.org`, `yfgc.fgtv.com`, `saeronam.or.kr`, `bujeon.org`, `choonghyunchurch.or.kr`, `dongan.org`, `cij.or.kr` (정적 게시물 목록 없음).
  - **봇 차단 / 제목 부재**: `sungmin.org`, `newsong.or.kr` (Imweb HTTP 403), `kjbc.or.kr` (제목 없는 Google Drive 링크만 존재).
  - **ASP.NET PostBack 다운로드**: `yullin.org/sermon/SermonHoliday.aspx` (개별 게시물 URL 없음).

## 3. 기독교 특별예배 및 주제 분류 체계

게시물 제목의 키워드와 게시판 기본 주제를 조합해 **다중 주제 라벨(`topics`)**을 자동 분류합니다.

| ID | 라벨 | 대표 특별예배·기념일 키워드 |
| --- | --- | --- |
| `all` | 전체 | 모든 항목 |
| `family` | 가정 | 가정예배, 가족예배, 구역예배, 목장예배, 소그룹, 쉐마 |
| `holiday` | 명절 | 설날, 설 명절, 설명절, 설맞이, 설 가정예배, 설 예배, 추석, 명절 |
| `memorial` | 추모 | 추모, 추도, 기일, 소천, 장례 |
| `newyear` | 신년·송구영신 | 송구영신, 신년, 새해, 원단 |
| `season` | 절기 | 성탄·크리스마스, 부활, 고난, 성금요일, 종려·사순, 대림·강림, 성령강림, 맥추감사, 추수감사, 어린이·어버이주일, 종교개혁, 창립 |

## 4. 아키텍처 및 보안 원칙

- **병렬 수집과 장애 격리**: `Promise.allSettled`로 모든 출처를 병렬 조회(출처당 타임아웃 **6.5초**)해 일부 교회·언론사 서버가 느리거나 오류여도 나머지 목록을 즉시 제공합니다.
- **정규화 및 정렬**: `stripTags()`에서 HTML 주석 제거 및 **NFC 정규화**(`yhdch.org` NFD 한글 대응)를 수행하며, 날짜 컬럼이 없는 게시판(`dskehc.org` 등)은 `publishedAt`을 빈 값으로 유지하되 정렬 시에만 제목 연도(`sortDateKey`)를 보조 키로 사용합니다.
- **캐시 정책**: 기본 목록은 메모리 TTL **15분**, 강제 새로고침(`refresh=1`)은 **10초 쿨다운**을 적용해 출처 서버 부하를 방지합니다.
- **URL 안전성 & XSS 방지**: `isSafeExternalUrl()`로 `http:`/`https:` 외 프로토콜 및 사설·로컬호스트 주소를 차단하고, 클라이언트에서도 `extractSafeHttpUrl()` 검증 및 `target="_blank" rel="noopener noreferrer"`를 적용합니다.
- **Firestore 스키마 무변경**: 기존 `firestore.rules`의 `bookmarks` 허용 필드(`hasOnly`)를 유지하기 위해 외부 링크 URL은 `content` 필드에 저장하고, `refKey`는 `worship:{id}`(`^[a-zA-Z0-9:_-]+$`, 90자 이하) 규칙을 보장합니다.
