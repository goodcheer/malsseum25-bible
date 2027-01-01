# 말씀25 Android APK 스토어리스 배포 가이드

Google Play 스토어 등록 없이 가족·성도 Android 기기에 직접 설치 및 덮어쓰기 업데이트할 수 있는 Capacitor Android 래퍼 구성 가이드입니다.

## 아키텍처
- **오프라인 정적 번들**: `public/`(성경 66권 개역한글 JSON, 찬송가 645곡 색인, 번들 JS/CSS)을 APK 내부에 포함해 오프라인에서도 성경·찬송 색인을 즉시 열람합니다.
- **실시간 API 연동**: `/api/worship-orders/live`, `/api/devotionals/live`만 Cloud Run 서버(`malsseum-api-base` 메타태그)로 호출합니다.
- **네이티브 기능**:
  1. `SplitWebViewPlugin` ([`android-native/SplitWebViewPlugin.java`](file:///home/antigravity/goodcheer/malsseum25-bible/android-native/SplitWebViewPlugin.java)): `X-Frame-Options`로 iframe이 차단된 8곳(국민일보·꿈의숲·한영 등)을 포함한 모든 외부 예배지 페이지를 앱 상단 네이티브 웹뷰로 열고 하단 성경·찬송 드로어와 분할 표시합니다.
  2. Capacitor `App` 백버튼 리스너: Android 뒤로가기 제스처·버튼을 [`public/js/router.js`](file:///home/antigravity/goodcheer/malsseum25-bible/public/js/router.js)의 계층 뒤로가기/2회 종료 가드와 직접 연동합니다.
  3. `@capacitor-firebase/authentication`: WebView의 Google OAuth 차단(`disallowed_useragent`)을 우회해 네이티브 Google 로그인을 제공합니다.

## GitHub Actions 자동 APK 빌드 & 배포 설정
[`.github/workflows/android-apk-release.yml`](file:///home/antigravity/goodcheer/malsseum25-bible/.github/workflows/android-apk-release.yml)을 통해 `workflow_dispatch` 또는 `apk-v*` 태그 푸시 시 자동으로 APK를 빌드해 **GitHub Releases**에 게시합니다.

### 권장 GitHub Secrets (서명 고정 + 네이티브 Google 로그인)
서명 키스토어를 고정해 두면 새 APK 출시 시 기존 앱을 삭제하지 않고 **그대로 덮어쓰기 업데이트**할 수 있습니다.
1. `ANDROID_KEYSTORE_BASE64`: `base64 -w0 release.keystore`
2. `ANDROID_KEYSTORE_PASSWORD`: 키스토어 비밀번호
3. `ANDROID_KEY_ALIAS`: 키 별칭
4. `ANDROID_KEY_PASSWORD`: 키 비밀번호
5. `ANDROID_GOOGLE_SERVICES_JSON`: Firebase Console에서 Android 앱(`app.malsseum25.bible` + SHA-1 지문)을 등록하고 받은 `google-services.json`의 Base64 값

> 위 Secrets를 아직 등록하지 않은 상태에서도 워크플로를 실행하면 즉시 테스트용 Debug APK가 GitHub Releases에 업로드됩니다.
