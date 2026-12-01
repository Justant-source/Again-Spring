# 유입 계측 — 발행 다음 칸을 채우는 지표

> **권위본**: 이 문서 (2026-08-29 신설 · 2026-12-01 §2.4 쌍둥이·모순 규칙, §2.6 운영자 제외, §2.7 실조회 추가).
> 관련: [`platforms.md`](../70-policy/platforms.md) (발행·점수) · [`api.md`](../50-api.md) §4.2.1 (플랫폼 통계) · [`seo.md`](../70-policy/seo.md) (검색 유입)
> 스키마: [`../../../backend/40-data.md`](../../../backend/40-data.md) `visit_events` · `users` 유입 컬럼

---

## 0. 왜 이 문서가 생겼나

런칭 후 30일간 4채널에 1,068건을 발행해 **YouTube 85,678조회 · X 19,027노출**을 얻었는데
**신규 가입은 1명**이었다. 원인을 조사하다 더 근본적인 문제를 발견했다 — **계측 자체가 깨져 있었다.**

| 결함 | 실태 |
|---|---|
| FE↔BE 필드명 불일치 | `visits.ts`가 snake_case(`utm_source`)로 보내는데 DTO는 camelCase(`utmSource`) 기대 → Jackson이 조용히 폐기. `session_key` **100% NULL**, UTM **전량 유실** |
| 가입 귀속 미배선 | `users.acquisition_source`/`acquisition_campaign` 컬럼은 있는데 **엔티티 매핑도 기록 코드도 없어** 전 행 NULL |
| 방문 기록 조건부 | UTM이나 외부 referrer가 있을 때만 기록 → **방문 분모 자체가 없음** |
| 봇 미분리 | nginx의 t.co 유입 114건이 전부 OVH 데이터센터 링크검사 봇이었다. 걸러내지 않으면 0을 성과로 오독 |
| 화면 부재 | 어드민이 "발행 성공"까지만 보여줌 → **"8만 뷰가 방문 0"을 한 달간 어떤 화면도 말해주지 않음** |

그래서 "마케팅이 효과가 있었나"에 **답할 수단이 없었다.** 이 문서는 그 수단을 정의한다.

---

## 1. 퍼널 정의

```
발행 (marketing_job)
  └→ 노출·조회 (marketing_publication_stats)      ← 플랫폼 API/스크레이핑
       └→ 클릭 → 방문 (visit_events)               ← 여기부터 이 문서
            └→ 고유 방문자 (visitor_key)
                 └→ 가입 (users.acquisition_source)  ← 종단 지표
```

**플랫폼 지표까지는 [`api.md`](../50-api.md) §4.2.1**, **방문부터는 이 문서**가 권위본이다.

---

## 2. 방문 기록 — `visit_events`

### 2.1 기록 시점

`frontend/components/VisitTracker.tsx`가 **모든 페이지뷰**에서 `POST /api/public/visits`.
`/admin` 경로는 제외. 같은 세션·같은 경로는 `sessionStorage`로 1회만.

> 🔴 2026-08-29 이전에는 UTM/외부 referrer가 있을 때만 기록했다. 개선 효과를 재려면
> 분모(전체 방문)가 필요하므로 전 페이지뷰 기록으로 바꿨다.

### 2.2 🚨 필드명은 camelCase — 절대 규칙

`lib/api/visits.ts` → `PublicVisitController.VisitRequest` 는 **Jackson 기본(camelCase)** 으로 역직렬화한다.
snake_case로 보내면 **예외 없이 조용히 버려진다**(`FAIL_ON_UNKNOWN_PROPERTIES` 기본 off).

| 보내야 함 | 보내면 안 됨 |
|---|---|
| `utmSource` `utmMedium` `utmCampaign` `utmContent` | `utm_source` … |
| `sessionKey` `visitorKey` | `session_key` `visitor_key` |

`path`·`referrer`는 이름이 같아 우연히 살아남았다 — 그래서 **한 달간 아무도 몰랐다.**
회귀 방지 테스트: `PublicVisitControllerTest`(계약) · e2e journey `18-C`(네트워크 본문 검사).

### 2.3 식별자 3종

| 키 | 수명 | 용도 |
|---|---|---|
| `visitorKey` (`as_vid` 쿠키) | 1년 rolling | **고유 방문자·재방문**. 집계의 기본 단위 |
| `sessionKey` (sessionStorage) | 브라우저 세션 | 한 세션 안의 이동 묶기 |
| `as_utm` 쿠키 | 30일 **first-touch** | 가입 시 채널 귀속용. 이미 있으면 덮어쓰지 않음 |

`crypto.randomUUID`는 비보안 컨텍스트(카카오톡 인앱 http)에서 undefined다 — 폴백 필수.

### 2.4 봇 분류

`VisitorClassifier`가 저장 시점에 `visitor_class`(+근거 `class_reason`)를 정하고 `is_bot`은 그 파생값이다
(HUMAN_*·UNKNOWN_LEGACY=0, BOT_*·SUSPECT_SCANNER_PROXY=1). 한 행만 봐서는 알 수 없는 쌍둥이 접속은
`VisitReclassifyService`가 저장 뒤 5분마다 최근 6시간을 다시 보고 바꾼다. 우선순위(위가 이긴다):

| 순위 | 분류 | 기준 |
|---|---|---|
| 1 | `BOT_SELF` | UA에 `againspringcapture` 또는 과거 Playwright 기본 UA 전체 일치(ASM 캡처) |
| 2 | `BOT_SCANNER` | google-safety · paloaltonetworks · censys · masscan · zgrab · expanse |
| 3 | `BOT_CRAWLER` | googlebot · bingbot · yeti · ahrefs · semrush 등 + 범용 bot/spider/crawl |
| 4 | `BOT_SOCIAL_PREVIEW` | twitterbot · facebookexternalhit · kakaotalk-scrap · telegrambot · slackbot · discordbot · whatsapp · linkedinbot 등 |
| 5 | `BOT_AUTOMATION` | headless/curl/python/go-http-client 등 · UA 없음 · `Mozilla/`로 시작 안 함 |
| 6 | `SUSPECT_SCANNER_PROXY` | 아래 세 규칙 중 하나 |
| 7 | `HUMAN_KR` / `HUMAN_OVERSEAS` / `HUMAN_UNKNOWN_GEO` | 국가 KR / 그 외 / 없음 |
| - | `UNKNOWN_LEGACY` | UA 수집 이전 `user_agent IS NULL` 과거 행(백필 전용, is_bot=0 유지) |

**SUSPECT_SCANNER_PROXY(보수적)** — 브라우저 UA로 들어온 사람 분류 행을 아래 세 규칙 중 하나로만 의심으로 바꾼다.

| 규칙 | 조건(전부 만족) | 국가 | 판정 시점 | `class_reason` |
|---|---|---|---|---|
| A. 스캐너 직후 | **해외** · **referrer 없음** · 같은 `utm_campaign`(utm이 없으면 같은 path의 utm 없는 행)의 `BOT_SCANNER` 행이 **직전 10초** 안 | 해외만 | 저장 시 | `scanner<=10s:…` |
| B. 쌍둥이 자동 접속 | path · `utm_campaign`(NULL 아님) · referrer가 같은 두 행 · `visitor_key`가 서로 다름 · 둘 다 그 키의 **첫 행** · 둘 다 **데스크톱** · 간격 **3초 이내** | 무관 | 저장 뒤 재분류(5분 주기) | `twin<=3s:campaign+path,new-key,desktop` |
| C. 유입 출처 모순 | `utm_source=youtube`인데 referrer 호스트가 `t.co` · **데스크톱** · 그 `visitor_key`의 **첫 행** | 무관 | 저장 시 | `utm-ref-mismatch:youtube+t.co,new-key,desktop` |

- **A**: 구글 링크 안전검사가 URL을 연 직후 해외 IP의 Windows Chrome이 같은 링크를 다시 여는 패턴(2026-10-18 실측). 한국·국가 불명·referrer 있음은 A로 의심하지 않는다.
- **B·C**(2026-12-01 추가, V134 백필): 같은 링크를 1초 안에 서로 다른 새 쿠키로 두 번 여는 데스크톱 접속이다. 국내·해외 IP를 바꿔 가며 나가는 프록시 풀 링크 검사기라서 A가 놓쳤다. 11-24 주 `HUMAN_KR` 고유 60명 중 46명이 이것이었다.
- B는 두 요청이 거의 동시에 들어와 저장 시점에는 서로를 못 본다. 그래서 `VisitReclassifyService`가 저장 뒤에 묶어서 판정한다. 재분류 전 최대 5분 동안은 사람으로 보인다.

**B·C 임계값 근거** (prod 2026-08-29~12-01, 사람 분류 724행):

| 근거 | 수치 |
|---|---|
| 같은 path+캠페인을 다른 키로 연 연속 행의 간격 | 0~1초 148 · 2~3초 15 · 4~5초 2 · 6~10초 2 · 11초 이상 7. 3초가 두 봉우리를 가른다 |
| B에 걸리는 행 | 328행(HUMAN_KR 193 · HUMAN_OVERSEAS 135). 전부 데스크톱 · 전부 `utm_source=youtube` · 키당 1행 |
| B에 걸리는 모바일 · `utm_source=x` · `story_scoop` 행 | 0 |
| C 조합(`youtube` + `t.co`) | 205행. 전부 데스크톱 · 키당 1행. 199행은 B와 겹치고 C만 걸리는 행은 6 |
| 진짜 X 유입(`x` + `t.co`)의 모바일 비율 | 28/40. C 조합은 모바일 0 |
| B·C 합계 | 334행. `HUMAN_KR` 고유 261 → 62, 11-24 주 60 → 14 |

**오탐을 막는 장치**

- **첫 행만 바꾼다.** 방문자가 사이트 안에서 더 이동하면 뒤 행은 사람으로 남으므로, 실제 사람이 B·C에 걸려도 고유 방문자에서 사라지지 않는다. 걸린 334행 중 두 번째 행이 있는 키는 0이다.
- `utm_campaign`이 없는 방문(직접·검색 유입)은 B로 의심하지 않는다. 모바일·태블릿은 B·C 모두 대상이 아니다.
- C는 실측한 한 조합만 둔다. `utm_source=x` + `google.com` 같은 조합은 넣지 않는다 — UTM이 붙은 주소가 검색에 색인되면 사람도 그렇게 들어온다.
- **알려진 한계**: 한 캠페인 링크에 데스크톱 클릭이 초당 여러 건 몰리면(확산) 서로 다른 실제 사람이 B에 걸릴 수 있다. 지금 규모(실사람 주 10명대)에서는 일어나지 않는다. 한 캠페인의 데스크톱 `SUSPECT` 행이 시간당 수십 건을 넘으면 규칙을 다시 본다.
- **알려진 미탐**: 짝 없이 한 번만 들어온 해외 `utm_source=youtube` 데스크톱 행 21건은 `HUMAN_OVERSEAS`로 남는다. `realVisitors`(한국)에는 영향이 없다.

**집계**

- **기본 집계 필터는 여전히 `is_bot = 0`**. "실제 한국 방문자"는 `visitor_class='HUMAN_KR'`에서 운영자를 뺀 값(퍼널 `realVisitors`, §2.6).
- 봇 행도 **버리지 않는다** — `user_agent`를 보존해 규칙이 바뀌면 재분류한다(V130·V134 백필이 전례).
- 오탐이 미탐보다 비싸다. 실제 방문자를 통계에서 지우는 쪽이 더 큰 손해다.

### 2.5 rate limit

IP당 **60초 슬라이딩 윈도우 30건**.

> 🔴 이전 구현은 "윈도우 시작 시각" 하나만 저장하고 그 뒤 2초 안의 요청을 전부 거부했다.
> 전 페이지뷰를 기록하게 되면서 홈 → 사연으로 빠르게 이동하는 **정상 사용자의 두 번째
> 방문이 429로 유실**됐다(e2e 실측). 계측이 사용자 행동을 막아서는 안 된다.
> 회귀 테스트: `VisitRateLimitTest`.

### 2.6 운영자 제외

운영자가 자기 사이트를 확인하러 들어온 방문은 `HUMAN_KR`로 잡힌다(10-29~30 한 키 105회, 11-30~12-01 한 키 24회).
`system_setting` 두 키로 제외 목록을 관리한다. 화면은 없다. 값은 쉼표·공백·줄바꿈으로 구분한다.

| 키 | 값 | 동작 |
|---|---|---|
| `acquisition.operator_visitor_keys` | `as_vid` 쿠키 값 목록 | 그 `visitor_key`를 `realVisitors`에서 뺀다 |
| `acquisition.operator_user_ids` | 계정 id 목록 | 그 계정으로 기록된 방문 행(`visit_events.user_id`)의 `visitor_key`를 전부 뺀다 |

- 방문 행은 지우거나 재분류하지 않는다. **`realVisitors`에서만 뺀다.** `visits`·`visitors`·`byClass`는 그대로다. 뺀 수는 `operatorVisitors`로 내려간다.
- 키가 없거나 비어 있으면 아무도 빼지 않는다. 목록을 고치면 과거 기간에도 바로 반영된다. 코드: `OperatorVisitorSettings`.
- ⚠️ `visit_events.user_id`는 지금 prod에서 전 행 NULL이다(FE `recordVisit`가 인증 헤더를 보내지 않는다). 그래서 지금은 `operator_visitor_keys`만 실제로 동작한다.
- 운영자 키 찾기: 브라우저 개발자 도구에서 `as_vid` 쿠키 값을 읽는다. 기기·브라우저마다 값이 다르다.

### 2.7 사연 조회(`post_views`)의 실조회

`post_views`의 비합성 조회는 대부분 사람이 아니다. 2026-11-01 이후 545건을 같은 사연 경로의 방문 행과 맞춰 보면
ASM 캡처 216 · 쌍둥이·프록시 의심 193 · 링크 검사기 82 · **사람 분류 51** · 짝 없음 3이다.

- `post_views.viewer_class`(V134)에 조회자 분류를 남긴다. 값은 `VisitorClass` 이름과 같다. 조회 요청의 UA·국가로 기록 시점에 정하고, 쌍둥이 접속의 조회는 `VisitReclassifyService`가 방문 행을 따라 `SUSPECT_SCANNER_PROXY`로 바꾼다.
- **실조회 = `viewer_class LIKE 'HUMAN%'`** (`PostViewRepository.countHumanViews`). ASM 캡처는 `BOT_SELF`다.
- NULL = 분류하지 못한 행: 합성 조회(`device_id LIKE 'synthetic-%'`), 방문 계측(2026-08-29) 이전 조회, 짝이 되는 방문 행이 없는 조회.
- `posts.view_count`는 바꾸지 않았다. 화면의 조회수와 `count(post_views) == view_count` 불변식은 그대로다.
- **마케팅·운영 통계는 실조회를 쓴다 (2026-12-01 운영자 결정 #6).** 공개 카운터는 합성 조회·ASM 캡처·링크 검사기가 섞여 있어 선정·보고에 쓰지 않는다.

  | 쓰는 곳 | 코드 | 값 |
  |---|---|---|
  | 대기 보드 미리보기 점수·`viewCount` | `MarketingHoldingRepository.findActiveCandidates` → `MarketingHoldingService.rankCandidates` | 실조회 |
  | T+24h 채널별 인기 점수의 `views` 신호 | `MarketingHoldingRepository.findDueHoldings` → `MarketingHoldingCommitService.signalsFrom` → `MarketingPopularityScorer` | 실조회 |
  | 어드민 대시보드 뜨거운 글 점수·`viewCount` | `DashboardOpsService.getHotPosts` | 실조회 |
  | 공개 화면 조회수 · 광장 피드 정렬(`PostRepository`) · 어드민 글 편집의 조회수 | `posts.view_count` | **바꾸지 않음**(공개 카운터) |
  | ASM brief `view_count` | `MarketingJobService` | **바꾸지 않음**(ASM 계약 값. ASM 쪽 사용처 확인 뒤 별도 결정) |

  실조회는 사연당 0~수 건이라 `views` 신호는 사실상 거의 0이다. 선정 순위는 댓글·투표·훅·쏠림이 정한다. 검증: `MarketingHumanViewsIT`.
- 사람 분류 조회에는 운영자 조회가 섞여 있다. `post_views`에는 `visitor_key`가 없어 §2.6 목록으로 뺄 수 없다.

---

## 3. 가입 귀속 — `AcquisitionAttribution`

`as_utm` 쿠키(first-touch)를 읽어 신규 `users` 행에 채운다. 귀속 지점 4곳:

| 지점 | 코드 |
|---|---|
| 이메일 가입 | `AuthService.signup` |
| OAuth 신규 | `AuthService.oauthSignIn` |
| 게스트 생성 | `AuthService.guest` |
| 게스트→회원 승계 | `AuthService.migrateGuestData` → `inherit()` |

**게스트에도 채널을 남기는 이유**: 마케팅 링크로 들어와 게스트로 둘러본 뒤 며칠 후 가입하는
흐름에서, 그때 쿠키가 만료됐어도 게스트 행에서 승계해 유입 경로를 잃지 않는다.

**first-touch 정책**: 마지막 클릭이 아니라 "처음 데려온 채널"을 남긴다. 발견 채널을 알고 싶기 때문.

요청 컨텍스트가 없는 경로(스케줄러·배치)에서는 안전하게 no-op이다 — **귀속 실패가 가입을 막아선 안 된다.**

---

## 4. 조회 — 퍼널 API·화면

```
GET /api/admin/marketing/stats/acquisition?days=30
→ { days, totalVisits, totalVisitors, totalSignups, botSplit{human,bot}, operatorVisitors,
    byChannel[{source,visits,visitors,sessions,signups,realVisitors}],
    byClass[{visitorClass,visits,visitors}],
    daily[{date,visits,visitors,signups}], topReferrers[], topPaths[] }
```

- 서비스: `AcquisitionFunnelService` · 화면: 어드민 마케팅 → 통계 탭 `AcquisitionFunnelPanel`
- X 원글(사연 스쿱) 경로만 따로 보는 화면은 같은 탭의 `XOriginalsPanel`이다(`GET /api/admin/marketing/stats/x-originals`). 원글 노출 → 링크 클릭 → 실사람 방문을 원글별·14일 창별로 잇는다. 규칙: [`justant-bot-x-ops.md`](../70-policy/justant-bot-x-ops.md) §3.4.1.
- 화면 "방문자 구성": byClass 를 5그룹(실제 한국/해외·위치불명/봇·자동화/링크검사 의심/구형)으로 묶은 누적 막대 + 분류별 표(한글 라벨·설명·방문·방문자·비중), 채널 표에 `realVisitors`(실제 한국 방문자) 열. 라벨 상수 SSOT = `frontend/components/admin/marketing/visitorClasses.ts`. `byClass`/`realVisitors` 는 서버 배포 전 없을 수 있어 FE가 undefined 허용.
- **0을 회색으로 죽이지 않고 눈에 띄게 표시**한다. 이 화면의 존재 이유가 "0을 보이게 하는 것"이다.

### 집계 규칙

| 규칙 | 이유 |
|---|---|
| `is_bot = 0` 필터 | 링크검사 크롤러를 유입으로 세면 0을 성과로 오독 |
| `realVisitors`는 운영자 `visitor_key` 제외 (§2.6) | 실사람이 주 10명대라 운영자 한 명이 지표를 흔든다 |
| 채널 미상 가입은 `(unknown)`으로 분리 | 합계를 부풀리지 않기 위해 |
| `synthetic`(AI 페르소나)·게스트 제외 | 사람 가입만 센다 |
| `id NOT LIKE 'e2e%'` 제외 | prod에 e2e 픽스처 계정 10개가 남아 있어 30일 가입이 11명으로 잡혔다(실제 1명). **근본 해결은 prod 계정 정리** |

---

## 5. 🕳 알려진 함정

| 함정 | 내용 |
|---|---|
| **V120 이전 행** | `user_agent`가 없어 `is_bot`이 기본값 0이다. 사람으로 잡히니 **장기 창(30·90일) 비교 시 주의**. 주 단위 비교는 영향 없음 |
| **nginx 로그 보존** | 이전엔 docker stdout뿐이라 18일 뒤 소실됐다. 지금은 `env/logs/nginx/`에 90일 보존([`../../../env/60-runtime/deployment.md`](../../../env/60-runtime/deployment.md)) |
| **누적 조회수 비교 금지** | 플랫폼 조회는 시간에 따라 쌓인다. 반드시 **동일 일령**(`DATEDIFF(collected_at, created_at)`)으로 코호트를 맞춰 비교할 것 |
| **동시 변경** | `utm_source`로 채널 간 구분은 되지만, 같은 채널 안의 두 변경(예: About 링크 vs 훅 보강)은 섞인다 |

---

## 6. 기준선 — 2026-08-29 스냅샷

개선 효과 판정의 유일한 근거. **이 수치와 비교한다.**

| 지표 | 값 | 비고 |
|---|---|---|
| 신규 가입 (사람, 7일) | **0** | 봇·게스트·페르소나·e2e 제외 |
| 신규 가입 (사람, 30일) | **1** | DB상 11이나 10건은 `e2epersona01~10` |
| UTM 방문 (30일) | **2** | 둘 다 8/1 테스트. **계측 버그로 실제 클릭도 기록 불가였음** |
| 한국 모바일 실방문자 | **2~9 / 일** | nginx 18일치 UA·IP 수기 분류 |
| 발행 성공 (7일) | 96 | 4채널 합계 |
| YouTube 누적 조회 / 좋아요 | 85,678 / 151 | 좋아요율 0.176% |
| YouTube v2 코호트 0일차 평균 조회 | 475 | v1 동일 일령 1,266 대비 37% |
| YouTube v2 유지율 | 53% | 17.5초 / 33초. v1은 36% |
| X 스레드 링크 단 조회 | **3** | main 97 · reply1 94 · reply2 3 |
| IG 릴스 / 피드 도달 | 2,778 / 36 | 좋아요 1 / 0 |

> **2026-12-01**: YouTube는 사이트 방문·가입으로 판정하지 않는다. 채널 목표가 구독·채널 성장으로 바뀌었다(판정 지표 = 구독자 수·누적 조회, [`youtube-shorts-strategy.md`](../70-policy/youtube-shorts-strategy.md) §0). 아래 판정 순서의 UTM 방문·채널 귀속 가입은 X·IG·검색 등 YouTube 밖 경로에 적용한다. `utm_source=youtube` 방문은 계속 기록하되 목표가 아니다.

### 판정 순서

1. **UTM 방문 > 0** — 1차 관문. 계측이 살아 있고 클릭 경로가 열렸다는 최소 증거
2. **채널별 분해** — `utm_source`로 무엇이 작동했는지 구분
3. **v2 0일차 조회** — 기준 475. **동일 일령 비교로만** 읽는다
4. **채널 귀속 가입** — 기준 0. 1건이라도 나오면 퍼널 전체가 연결된 것

> 검색 유입은 색인에 며칠~2주 걸린다. **첫 주 판정에 포함하지 말 것** — [`seo.md`](../70-policy/seo.md) 참조.
