# 말씀25

성경 66권, 통합 검색, 북마크, 예배순서지, 찬송가를 하나로 담은 미니멀 PWA입니다.

## 주요 기능

- **오늘**: 오늘의 묵상·기도·십자가 말씀 및 빠른 통합 검색(`⌘K`, `/`)
- **성경**: 개역한글(1961)·KJV 66권 1,189장 내장, 한영 대조, 음성 낭독(TTS), 형광펜·북마크·Study 해설
- **검색**: 한글 자모 오타 보정, 초성 검색, 장·절 직접 파싱(`요 3:16`), 찬송가·예배순서지 통합 검색
- **북마크**: Google 로그인 및 관리자 승인(RBAC) 기반 계정별 동기화, 태그 필터, JSON 백업/복원
- **예배순서지**: 대한예수교장로회(합동) 검증 실시간 검색·URL·붙여넣기 파싱, 현장 편집, 성경·찬송가 연동
- **찬송가**: 1~645장 색인, YouTube 악보/반주 링크, 관리자 공식 영상 임베드, 퍼블릭 도메인 11곡 4성부 악보·피아노 반주 싱크 및 음표 클릭 점프

## 설계 문서

- [docs/design/README.md](./docs/design/README.md)
- [docs/design/architecture.md](./docs/design/architecture.md)
- [docs/design/copyright-and-sheet-music-policy.md](./docs/design/copyright-and-sheet-music-policy.md)

## 개발 및 검증

```bash
npm run build            # public/js/app.js 번들링 (public/dist/app.bundle.js)
npm test                 # 단위/API 및 Property-Based 회귀 테스트 전체 실행
npm run test:properties  # Property-Based 테스트만 실행
npm start                # 로컬 PWA 서버 실행 (기본 포트 3000)
```
