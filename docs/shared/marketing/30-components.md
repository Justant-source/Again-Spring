# social-poster 서비스 운영 가이드

> **위치**: `Again-Spring-Marketing/services/social-poster/`  
> **역할**: X·Instagram·네이버 블로그 Playwright 자동 게시 (ASM M6 단계)

---

## 개요

`social-poster`는 Node.js + Playwright 기반의 소셜 미디어 자동 게시 서비스입니다.  
ASM의 M6 파이프라인 단계에서 호출되어 생성된 콘텐츠를 각 플랫폼에 게시합니다.

**기술 스택**: Node.js · Express · Playwright (Chromium) · otplib (TOTP 2FA) · sharp

---

## 디렉터리 구조

```
services/social-poster/
├── Dockerfile
├── package.json
├── extract-session.js        # DEPRECATED — document.cookie 북마클릿. 쓰지 말 것
├── src/
│   ├── server.js             # Express 서버 진입점
│   ├── seed-cli.js           # 세션 시딩 CLI
│   ├── seed-server.js        # 세션 시딩 서버 모드
│   ├── lib/
│   │   ├── session.js        # 세션 스토리지 (파일 기반)
│   │   ├── totp.js           # TOTP 2FA 처리
│   │   ├── anti-bot.js       # 봇 탐지 우회 (랜덤 딜레이, 사람처럼 입력)
│   │   ├── x-selectors.js    # X(트위터) CSS 셀렉터
│   │   ├── ig-selectors.js   # Instagram CSS 셀렉터
│   │   ├── ig-restriction.js # IG scraping_warning 닫기 (Graph 25/2207050 해제)
│   │   └── naver-selectors.js # 네이버 블로그 CSS 셀렉터
│   └── routes/
│       ├── capture-x-thread.js   # 광장 캡처 (X·IG 공유, IG만 commentsReadableBudget)
│       ├── publish-x.js          # X 게시 엔드포인트
│       ├── publish-instagram.js  # Instagram 피드 게시 엔드포인트
│       ├── dismiss-instagram-restriction.js  # scraping_warning 닫기
│       ├── publish-naver-blog.js # 네이버 블로그 게시 엔드포인트
│       ├── session-health.js     # 세션 유효성 확인
│       └── test-login.js         # 로그인 테스트
```

---

## API 엔드포인트

### POST /capture/x-thread

광장 사연·댓글·비율을 JPEG로 캡처한다. X·IG 파이프가 공유한다. 뷰포트 `430×932` · `deviceScaleFactor: 3` · `ko-KR`. 출력 가로 상한 1290px(`430×3`), sharp `withoutEnlargement`, JPEG quality 90. 2026-08-14에 타일 버그를 피하려 DPR을 1로 내린 회귀가 있었고, 2026-09-09에 3으로 복구했다 — 직렬 context + MAE 타일 가드가 있으므로 DPR을 다시 낮추지 않는다.

```json
{
  "postId": "post_…",
  "hasPartnerStory": false,
  "commentsReadableBudget": true
}
```

- 기본(X): 댓글 **최대 4장 고정**.
- `commentsReadableBudget: true`(IG만): 누적 crop 높이 ≤530 CSS가 되도록 상위 N(1~4)만 자름 — 상세 [`instagram-feed-strategy.md`](70-policy/instagram-feed-strategy.md) §2.1.2.
- **동시성**: author / partner / detail 캡처는 별도 browser context · 직렬. 동일 context 병렬은 파트너 본문 가로 타일 깨짐을 유발할 수 있음(2026-08-10 수정). 본문 JPEG 가로 self-similarity 가드(mid-band + full-frame MAE, 2026-08-14) + 1회 재시도. 비율 카드는 `RATIO_SAFE_ASPECT` 1.91 + `RATIO_SIDE_PADDING_CSS` 32.

### POST /publish/x

X(트위터)에 텍스트 + 이미지를 게시합니다.

```json
{
  "text": "게시할 텍스트 (최대 280자)",
  "imageBase64": "base64 이미지 (선택)",
  "imageMime": "image/png",
  "replyToTweetId": "답글 대상 트윗 ID (선택)"
}
```

`replyToTweetId`가 있으면 해당 트윗의 답글로 붙인다. 없으면 루트 트윗.

### POST /instagram/dismiss-restriction

Instagram `scraping_warning`(자동화된 행동 의심) 화면의 **닫기**를 눌러 Meta Graph `User access is restricted`(code 25 / 2207050)를 해제한다. 미디어는 올리지 않는다. 릴스 게시는 Graph API가 이 엔드포인트를 한 번 호출한 뒤 `/media`를 재시도한다.

```json
{ "storageState": "{...Playwright storageState...}" }
```

성공: `{ "ok": true }`. 닫기를 못 누르면 `{ "ok": false, "error": "SCRAPING_WARNING_UNCLEARED …" }`.

### POST /publish/instagram

Instagram 피드를 게시합니다. 릴스 영상 업로드는 Graph API만 사용한다(웹 업로드는 anti-bot에 막힘).

```json
{
  "caption": "캡션 텍스트",
  "imageBase64": "base64 이미지",
  "imageMime": "image/jpeg",
  "type": "feed"
}
```

### POST /publish/naver-blog

네이버 블로그에 마크다운 콘텐츠를 게시합니다.

```json
{
  "title": "글 제목",
  "content": "마크다운 본문",
  "tags": ["태그1", "태그2"]
}
```

### GET /session-health

세션 쿠키 유효성을 확인합니다.

```json
{
  "x": { "valid": true },
  "instagram": { "valid": false },
  "naver": { "valid": true }
}
```

---

## 세션 관리

게시용 로그인 세션은 Playwright `storageState`(httpOnly 쿠키 포함)다. ASM `credential.storage_state`에 암호화 저장한다.

**`extract-session.js`는 쓰지 않는다.** 콘솔/`document.cookie` 북마클릿이라 X `auth_token` 같은 httpOnly 쿠키가 빠지고, 그대로 넣으면 로그인 벽으로 발행이 실패한다.

### 재시딩 (권장)

운영자 **화면이 있는 로컬**에서 (Docker 안·헤드리스 SSH 금지):

```bash
cd ~/Data/Again-Spring-Marketing/services/social-poster
node src/seed-cli.js --platform x
```

열린 Chromium에서 x.com 로그인·2FA를 끝낸 뒤 **터미널에서 Enter**. stdout JSON을 채팅이 아니라 어드민 `/admin/marketing` → 플랫폼 계정 → **X 4단 스레드** → `브라우저 세션 (Playwright storageState JSON)`에 붙여 넣는다.

429(Too Many Requests)가 난 직후면 세션이 읽히지 않으니, 홈이 다시 뜬 뒤에 추출한다.

---

## TOTP 2FA 처리

X, Instagram의 2FA를 자동으로 처리합니다.  
`lib/totp.js`가 환경 변수의 TOTP 시크릿으로 6자리 OTP를 생성합니다.

환경 변수 (ASM `.env`에 추가 필요):
```env
X_TOTP_SECRET=JBSWY3DPEHPK3PXP
INSTAGRAM_TOTP_SECRET=...
```

---

## M6 구현 계획

현재 M6(소셜 게시)는 미구현 상태입니다. 구현 시:

1. ASM `app/worker/pipeline.py`의 `run_stub()` → `run_pipeline()` 교체
2. `app/publishers/` 모듈에서 social-poster 서비스를 HTTP 호출
3. 멱등 게시: `publication(job_id, platform)` UNIQUE 제약으로 중복 방지
4. 게시 결과 URL을 `publications` 테이블에 저장

---

## 트러블슈팅

### 세션 만료 오류

플랫폼이 세션을 만료시키면 `session-health` 엔드포인트가 `valid: false`를 반환합니다.  
해결: `node src/seed-cli.js --platform x`로 재시딩 후 어드민에 storageState를 넣는다. `extract-session.js` 금지.

### 봇 감지 차단

`lib/anti-bot.js`의 랜덤 딜레이와 사람처럼 입력하는 방식을 사용하지만,  
플랫폼 정책 변경으로 차단될 수 있습니다. 셀렉터 파일(`*-selectors.js`)을 업데이트하세요.

---

## AS 측 포맷 실험 컴포넌트

social-poster와 별개로 Again-Spring 백엔드에 있는 반응 루프 구성요소(`backend/.../marketing/experiment/`). 규칙·공식은 [`10-context.md`](10-context.md) 반응 루프.

| 클래스 | 역할 |
|---|---|
| `MarketingExperimentSettings` | `system_setting` 읽기·쓰기 (`enabled` · `topic_bias_enabled` · `min_samples` · `allocation_mode` · `target_outcomes_per_arm` · `epoch`) |
| `MarketingFormatArmService` | arm 목록·켜기/끄기, 자동 게시 잡용 arm 배정 `pickForAutoJob`(`balanced` = 블록 무작위 균등 배정 / `ucb` = 표본 채우기 → UCB1), 판정 표본 진행 `progress()` |
| `MarketingOutcomeService` | 게시 48시간 성과 채점 `scorePending()` — 일일 통계 수집 뒤와 어드민 "지금 채점"에서 호출. 오염 표본은 `excluded`로 표시(`excludeReason`) |
| `MarketingUtmUrls` (`marketing/`) | 랜딩 URL·UTM. arm 잡의 영상 링크에 `utm_content=<placement>.<armKey>` |
| `MarketingTopicBiasService` | (platform, category, hook_emotion) 셀 배수. 스위치가 꺼져 있으면 1.0 |
| `MarketingAccountStatsService` | ASM `/api/v1/stats/accounts` → `marketing_account_stats` 일 1행 적재 |
| `AdminMarketingExperimentController` | `/api/admin/marketing/experiment` 4개 엔드포인트 |

프런트: `frontend/components/admin/marketing/ExperimentPanel.tsx`(통계 탭).

