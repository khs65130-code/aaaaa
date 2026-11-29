# 오디오북 포인트 도서관 (Audiobook Point Library)

오디오북을 청취하면 실제 청취 시간(1분당 10P)에 비례하여 포인트가 적립되고, 적립된 포인트 또는 모의 결제로 충전한 포인트로 유료 오디오북을 구매해 소장·청취할 수 있는 **리워드형 오디오북 도서관 PWA**입니다.

---

## 1. 주요 기능

- **회원 인증**: Firebase Authentication 기반 이메일 회원가입/로그인, 비밀번호 재설정, Google 로그인, 닉네임 수정, 회원탈퇴
- **오디오북 카탈로그 (10편 기본 탑재)**
  - **무료 오디오북 5선**: 가입 즉시 자유 청취 (`어린왕자`, `바보가 바보들에게`, `노인과 바다`, `우울해서 빵을 샀어`, `마흔에 읽는 다산`)
  - **포인트 구매 오디오북 5선**: 재생 시간에 따라 최소 1,000P 이상 책정 (`데일 카네기 인간관계론`, `위버멘쉬`, `모순`, `말의 품격`, `내 다리가 부러진 날`)
- **포인트 적립 시스템 (전체 작품 1분당 10P 통일)**
  - 무료 오디오북 및 구매 소장 오디오북 모두 **실제 청취 1분(60초)당 10P** 자동 적립
  - 60초 미만 누적 청취 시간 저장 (`uncreditedSeconds`), 10분 청취 시 100P 적립
  - 배속(0.8x~2.0x) 변경 시에도 실제 경과 시간(Wall-Clock) 기준으로만 적립
  - 어뷰징 방지: 일시정지, 탐색(Seek), 미청취 구간 앞으로 이동 제한
- **전용 오디오북 플레이어 & 미니 플레이어**
  - 실시간 적립 포인트, 이번 작품 청취 시간, 다음 10P 적립까지 남은 시간 싱크 표시
  - 30초 뒤로/앞으로(청취한 구간 내), 배속, 책갈피 등록, 취침 타이머, 잠금화면 MediaSession 지원
- **내 서재 & 포인트/이용내역**
  - 최근 청취 작품, 이어 듣기, 책갈피 목록, 청취 완료 작품, 구매한 오디오북, 무료 오디오북
  - 포인트 내역, 오디오북 이용내역, 모의 결제 충전/결제 내역 실시간 연동
- **모의 포인트 충전 & 관리자 콘솔**
  - 실제 금융결제가 발생하지 않는 테스트용 모의 결제 플로우
  - 관리자(`khs65130@gmail.com`) 전용 작품 등록/수정(URL 입력 및 로컬 서버 업로드), 상품 설정, 회원/결제 현황 관리
- **PWA 및 모바일 대응**: Android / iOS 모바일 브라우저 및 홈 화면 설치(`manifest.webmanifest` + Service Worker) 지원

---

## 2. 기술 스택

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, `vite-plugin-pwa`
- **Backend / BaaS**: Firebase Authentication, Cloud Firestore (`firestore.rules` 적용)
- **Local Dev / Optional Backend**: Express (`server.ts`) 또는 Firebase Cloud Functions (`firebase-functions/index.js`)
- **Hosting**: GitHub Pages 정적 웹 호스팅 + GitHub Actions 자동 배포

---

## 3. Firebase 설정 방법

1. [Firebase Console](https://console.firebase.google.com/)에서 프로젝트를 준비합니다.
2. **Authentication**
   - **Sign-in method**에서 `이메일/비밀번호` 및 `Google` 로그인을 활성화합니다.
   - **Authentication → Settings → Authorized domains(승인된 도메인)** 에 GitHub Pages 도메인을 **반드시 추가**합니다.
     - 예: `<username>.github.io` (커스텀 도메인 사용 시 해당 도메인도 추가)
3. **Cloud Firestore**
   - 데이터베이스가 생성되어 있는지 확인하고, 저장소 루트의 `firestore.rules` 규칙을 배포합니다.
   - 관리자 콘솔에서 `초기 데이터 Firestore 동기화` 버튼을 누르면 기본 10편 및 포인트 상품이 Firestore에 동기화됩니다.

---

## 4. 환경변수 설정

`.env.example`을 참고하여 로컬 개발 시 `.env`를 작성하거나, GitHub Actions 배포 시 Repository Secrets / Variables에 등록합니다.

```env
# Vite 배포 경로 (로컬: "/", GitHub Pages: "/<저장소이름>/")
VITE_BASE_PATH="/"

# 선택 사항: 별도 백엔드(Firebase Cloud Functions 등)를 배포한 경우 API URL 지정
# 비워 두면 GitHub Pages 정적 모드에서 클라이언트 검증 + Firestore 트랜잭션으로 동작합니다.
VITE_API_BASE_URL=""

# Firebase Web SDK 공개 설정값 (선택: 미설정 시 firebase-applet-config.json 사용)
VITE_FIREBASE_API_KEY=""
VITE_FIREBASE_AUTH_DOMAIN=""
VITE_FIREBASE_PROJECT_ID=""
VITE_FIREBASE_STORAGE_BUCKET=""
VITE_FIREBASE_MESSAGING_SENDER_ID=""
VITE_FIREBASE_APP_ID=""
VITE_FIREBASE_DATABASE_ID=""
```

> 주의: `firebase-admin` 서비스 계정 JSON 키나 `.env` 파일은 `.gitignore`에 의해 GitHub에 올라가지 않도록 보호되어 있습니다. 절대로 프론트엔드 코드에 비공개 키를 넣지 마세요.

---

## 5. 로컬 실행 방법

```bash
# 1. 의존성 설치
npm install

# 2. 개발 서버 실행 (Express + Vite 통합, 포트 3000)
npm run dev

# 3. 타입 검사
npm run lint
```

---

## 6. 빌드 방법

```bash
# 기본 루트("/") 기준 빌드
npm run build

# GitHub Pages 서브패스("/<저장소이름>/") 기준 빌드 테스트
VITE_BASE_PATH=/audiobook-point-library/ npm run build
```

빌드 결과물은 `dist/` 폴더에 생성되며, 정적 파일만으로 동작합니다.

---

## 7. GitHub 업로드 및 GitHub Pages 배포 방법

### 7-1. GitHub 저장소 업로드

```bash
git init
git add .
git commit -m "feat: prepare audiobook point library for GitHub Pages and 10P/min rule"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<REPO_NAME>.git
git push -u origin main
```

### 7-2. GitHub Pages 설정

1. GitHub 저장소의 **Settings → Pages**로 이동합니다.
2. **Build and deployment → Source**를 **`GitHub Actions`** 로 선택합니다.
3. (선택) **Settings → Secrets and variables → Actions**에서 `VITE_FIREBASE_*` Secrets 또는 `VITE_API_BASE_URL` Variable을 등록할 수 있습니다. (미등록 시 저장소 내 `firebase-applet-config.json`의 웹 공개 설정이 자동 사용됩니다.)
4. `main` 브랜치에 push하면 `.github/workflows/deploy.yml` 워크플로가 자동 실행되어 `npm run lint` → `VITE_BASE_PATH="/<REPO_NAME>/" npm run build` → GitHub Pages 배포를 완료합니다.
5. 배포 완료 후 `https://<USERNAME>.github.io/<REPO_NAME>/`에서 접속을 확인합니다.

---

## 8. 음원 및 이미지 파일 관리 방법

- 기본 10편의 표지(`.jpg`)와 음원(`.mp3`)은 `public/assets/aistudio/`에 포함되어 있으며, 빌드 시 `dist/assets/aistudio/`로 복사됩니다.
- 모든 미디어 경로는 `src/utils/assets.ts`의 `resolveAssetUrl()`을 통해 `import.meta.env.BASE_URL` 기준으로 변환되므로 GitHub Pages 서브패스 환경에서도 정상 로드됩니다.
- 추후 대용량 MP3를 추가할 때는 **Firebase Storage**에 업로드한 뒤, 관리자 콘솔의 작품 `[수정]` 화면에서 **표지 이미지 URL**과 **음원 파일 URL**에 직접 입력하는 방식을 권장합니다. (GitHub 저장소는 파일당 100MB 제한 및 GitHub Pages 사이트 전체 1GB 권장 제한이 있습니다.)

---

## 9. 서버 API 분리 안내 (GitHub Pages 정적 환경)

- GitHub Pages는 정적 웹 호스팅이므로 `server.ts`의 Express 서버(`/api/*`)를 실행할 수 없습니다.
- 앱은 정적 호스팅 환경이 감지되거나 `VITE_API_BASE_URL`이 비어 있을 때 자동으로 정적 모드로 전환되어, 클라이언트 재생 검증(일시정지·탐색 제외, 단조 증가 위치 검증) 및 모의 결제 번호 생성 후 **Firebase Firestore 트랜잭션**으로 안전하게 저장합니다.
- 서버 측 서명 검증까지 별도로 운영하려면 `firebase-functions/` 디렉터리의 Cloud Functions 코드를 배포한 뒤 생성된 URL을 `VITE_API_BASE_URL`에 설정하면 됩니다.

---

## 10. 문제 해결 가이드

1. **Google 로그인 시 `auth/unauthorized-domain` 오류**
   - Firebase Console → Authentication → Settings → Authorized domains에 `<USERNAME>.github.io`를 추가하세요.
2. **새로고침 시 404 페이지가 뜨는 경우**
   - 앱은 해시 기반 라우팅(`#/home`, `#/catalog`, `#/player/...`)과 `public/404.html` 폴백, `public/.nojekyll`을 함께 사용합니다. `VITE_BASE_PATH`가 저장소 이름(`/저장소이름/`)과 일치하는지 확인하세요.
3. **이미지 또는 MP3가 로드되지 않는 경우**
   - `.github/workflows/deploy.yml`이 `VITE_BASE_PATH=/${{ github.event.repository.name }}/`로 빌드했는지, `public/assets/aistudio/` 파일이 커밋되었는지 확인하세요.
4. **포인트 적립/이용내역 저장 권한 오류**
   - 로그인 상태가 유효한지, Firebase Console에 최신 `firestore.rules`가 배포되어 있는지 확인하세요.
