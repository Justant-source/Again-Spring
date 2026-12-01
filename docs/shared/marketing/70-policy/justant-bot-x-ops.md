---
title: Justant-Bot — X 선댓글·대댓글·의식·원글·페르소나 학습
last_updated: 2026-12-01
---

# Justant-Bot — X 성장 루프

> **권위본**: 이 문서. 런타임과 어긋나면 **코드를 따른다**.
> 사연 스크린샷 체인(`x_thread`, 게시 후 24h)은 [`x-thread-strategy.md`](x-thread-strategy.md)가 권위본이다. 두 시스템은 같은 `@againspring_net` 계정을 쓰지만 **파이프가 다르다**.
> 프롬프트 자산: [`x-outbound-reply.md`](../../prompts/marketing/x-outbound-reply.md) · [`x-outbound-donts.md`](../../prompts/marketing/x-outbound-donts.md) · [`x-persona-charter.md`](../../prompts/marketing/x-persona-charter.md) · [`x-persona-judge.md`](../../prompts/marketing/x-persona-judge.md) · [`x-original-post.md`](../../prompts/marketing/x-original-post.md).
> 어드민 REST: [`50-api.md`](../50-api.md) §4.1.1 · [`rest-spec.md`](../../50-api/rest-spec.md).
> 스키마: [`docs/backend/40-data.md`](../../../backend/40-data.md) `system_setting` · `x_ops_action` · `x_persona_example` · `x_persona_eval`.
> 페르소나 볼트(미러): 호스트 `.temp/x-justant-bot/` — 컨테이너는 이 경로에 **쓰지 않는다**.

## 1. 무엇이 Justant-Bot인가

**Justant-Bot**은 운영자(Justant) 말투로 `@againspring_net`에 **선댓글(outbound)** · **우리 글 대댓글(inbound)** · **아침/밤 의식 글(ritual)** · **사연 스쿱 원글(original, 기본 off)** 을 다는 BE 루프다. 운영자가 X에서 수동으로 댓글·인용·원글을 쓸수록 새벽 학습이 그 목소리를 쌓고, 28일 닮음 지표가 **95% 게이트**를 넘으면 원글 파이프를 켤 수 있다.

- 광장 **AI-user**(페르소나 봇이 사연·댓글·투표)와 **별개**다.
- 트윗/댓글 **본문에는** Justant-Bot, AI, 봇이라고 쓰지 않는다.
- 목소리 SSOT는 `system_setting` `marketing.x.persona_profile_json`. 1세대 백업은 `marketing.x.persona_profile_prev_json`.
- 선댓글·대댓글 작문은 **Sonnet 5.5 + effort low** (`marketing.x.comment-model` / `MARKETING_X_COMMENT_MODEL`, 기본 `claude-sonnet-5-5`, `marketing.x.comment-effort` / `MARKETING_X_COMMENT_EFFORT`, 기본 `low`). 의식·원글은 **Haiku** (`llm.claude-code.model`, 기본 `claude-haiku-4-5-20251001`). 페르소나 **증류·심판은 Sonnet** (`marketing.x.persona-learn-model` / `MARKETING_X_PERSONA_LEARN_MODEL`, 기본 `claude-sonnet-5-5`, effort 플래그 없음).
- 게시는 Again-Spring이 직접 X API를 치지 않는다. **ASM** (`AsmClient`)이 Playwright 세션으로 게시·후보 조회한다.

### 1.1 `x_thread`와 겹치지 않는 점

| | `x_thread` (사연 스레드) | Justant-Bot 성장 루프 |
|---|---|---|
| 트리거 | 사연 `createdAt` + 24h + 글 슬롯 | 어드민 킬스위치 + cron |
| 콘텐츠 | 스크린샷 체인 + 마스터 훅 | 한 줄 댓글 / 의식 사진+짧은 문장 / 스쿱 원글(게이트 후) |
| 원장 | `marketing_job` / publication | `x_ops_action` |
| 댓글 텔레그램 | 발행 후 N시간 **운영자 수동** 감시 | 선댓글·대댓글·원글 **게시 성공 시** 알림 (`XOpsTelegramAlerts`) |

사연 스레드 감시 창이 같은 트윗에 이미 `x_ops_action` `POSTED`가 있으면 운영자를 미답글로 재촉하지 않는다.

### 1.2 부재 (되살리지 말 것)

- Telegram **페르소나 드릴** (`XPersonaDrillService`, `TelegramDrillCommands`, `POST /api/internal/telegram/webhook`, vault `telegram.webhook_secret`, `TELEGRAM_WEBHOOK_*`, `MARKETING_X_DRILL_DAILY_CAP`, WaggleBot `/drill`). **부활 금지.** Telegram은 **게시 알림 전용**.
- `x_persona_example.source=DRILL` 행은 Flyway **V124**에서 삭제. enum 값 `DRILL`만 코드에 남을 수 있다.
- 학습 소스는 **X 수동 활동 + 원장**만. 컨테이너가 `.temp/x-justant-bot/`에 직접 쓰지 않는다.

## 2. 스위치·한도·스케줄

어드민 `/admin/marketing` → 설정 → **X 운영**.  
`GET`/`PUT /api/admin/marketing/x-ops`. 키 `marketing.x.*`. **운영 값의 SSOT는 `system_setting`이다.** 어드민 저장(또는 DB 행만 UPDATE)하면 **커밋 없이** 다음 스케줄 틱부터 반영된다. 아래 「폴백」은 행이 없을 때만 코드가 쓰는 값이다.

| 항목 | 폴백 | 키 |
|---|---|---|
| 아침 시각 | 07:30 KST | `marketing.x.morning_time` |
| 밤 시각 | 22:00 KST | `marketing.x.night_time` |
| 사연 퍼오기 /일 | 2 | `marketing.x.story_scoops_per_day` (**원글 파이프가 켜져 있을 때 소비**. 실제 발행 = `min(original_post_daily_cap, story_scoops_per_day)`) |
| 선댓글 /일 | 20 (0–300) | `marketing.x.outbound_daily_cap` (천장; 일일 목표는 위 `XDailyQuota`) |
| 선댓글 /틱 | 1 (1–10) | `marketing.x.outbound_per_tick` |
| 선댓글 계정당 /일 | 2 (1–10) | `marketing.x.outbound_per_account_daily_cap` |
| 우리 글 대댓글 /일 | 40 | `marketing.x.inbound_daily_cap` |
| 우리 글당 대댓글 | 12 | `marketing.x.inbound_per_post_cap` |
| 대댓글 /틱 | (폐지: 항상 1건씩) | `marketing.x.inbound_per_tick` |
| 불 난 글 최소 댓글 | 3 (`0`이면 댓글 0도 후보) | `marketing.x.hot_min_replies` |
| 불 난 글 최대 나이 | 6시간 | `marketing.x.hot_max_age_hours` |
| ritual / inbound / outbound | **false** | `marketing.x.{ritual,inbound,outbound}_enabled` |
| 페르소나 학습 | **true** · 04:30 KST | `marketing.x.persona_learning_enabled` · `persona_learn_at` |
| 페르소나 채점 | **true** (게시 아님) | `marketing.x.persona_eval_enabled` |
| 원글 자동 작성 | **false** · 한도 1 (0–5) | `marketing.x.original_post_enabled` · `original_post_daily_cap` |
| 원글 게시 시각 | `12:30,19:30` KST (CSV `HH:mm`, **어드민 UI 없이 DB 직접 편집**) | `marketing.x.original_post_times` |
| 원글 링크 위치 | `reply` (`reply` \| `profile`, **DB 직접 편집**. 모르는 값은 `reply`) | `marketing.x.original_link_placement` |
| 원글 지표 수집 | **false** (행이 없으면 **꺼짐**, 2026-12-01 운영자 보류. 켜려면 **DB에 `true` 행 추가**) | `marketing.x.original_stats_enabled` |

**사람 같은 게시 패턴 (2026-10-22)** — 선댓글·맞팔로우는 cron이 아니라 `XHumanPacer`(1분 폴링)가 불규칙 간격으로 실행한다.
- **하루 목표(`XDailyQuota`)**: KST 평일 200–250, 토·일·공휴일 230–300. 날짜 시드 추첨이라 재시작해도 같은 값. 키 `marketing.x.outbound_weekday_range`·`outbound_offday_range`(`"200-250"` 형식), 공휴일 추가 `marketing.x.holidays_extra`(CSV `yyyy-MM-dd`; 내장 목록은 2026-10~2027-05만). 실제 상한 = `min(오늘 목표, outbound_daily_cap)` — `outbound_daily_cap`(≤300)은 비상 천장이다.
- **하루 목표는 선댓글(OUTBOUND)+우리 글 대댓글(INBOUND) 합산**이다. 대댓글(`XInboundService`)은 이미 구현돼 있고 `marketing.x.inbound_enabled`(prod 기본 false)로 켠다. 대댓글은 받은 시각 기준 3–25분 지터 뒤 **20시간 창**(2026-10-23 확대, 수면 시간·배포 공백에 댓글을 놓치지 않게)이라 목표 안에서 먼저 처리하고, 선댓글이 남는 몫을 채운다. 대댓글도 1건씩(다음까지 1–7분), 알림함 스크랩은 4–9분마다, 수면 시간(KST 0–7시)엔 안 한다. `inbound_daily_cap`·`inbound_per_post_cap`은 그대로 별도 천장이고 `inbound_per_tick`은 폐지(항상 1).
- **간격**: 1건씩. 남은 목표를 시간대 가중치(0시~6시 0, 12시·18–22시 높음)로 나눈 평균에 로그정규 지터(0.4–2.2×)를 곱하고, 8% 확률로 15–45분 휴식. 최소 60초·최대 90분. 못 채우면 남은 시간에 더 빠르게(따라잡기).
- **후보 풀**: Following 스크랩은 20–40분마다만(풀 소진 시 포함) 하고 한 번에 여러 건을 소비한다. `outbound_per_tick`은 어드민 수동 "지금 실행"(`POST /x-ops/outbound`)에만 쓰인다(수동 실행은 오늘 목표가 아닌 `outbound_daily_cap` 기준).
- **맞팔로우**: 20–55분마다 1–3명(간격 12–40초). 하루 목표는 `follow_back_daily_cap`의 60–100% 날짜 시드 추첨.

**맞팔로우 (verified 팔로워, 2026-10-22)** — `XFollowBackService`. 우리를 팔로우한 **유료 인증(파란 딱지) 계정만** 맞팔로우한다(ASM `POST /api/v1/x/follow-back` → social-poster가 `x.com/<own>/verified_followers`에서 `-follow` 버튼을 클릭). 맞팔로우한 계정은 Following 타임라인에 들어와 선댓글 후보가 된다. 키는 **어드민 UI 없이 `system_setting` 직접 편집**:

| 항목 | 폴백 | 키 |
|---|---|---|
| 켜기 | **false** | `marketing.x.follow_back_enabled` |
| 맞팔로우 /일 (천장) | 30 (0–100) | `marketing.x.follow_back_daily_cap` |
| 맞팔로우 /회 (상한) | 5 (1–10, 실제 1–3) | `marketing.x.follow_back_per_tick` |

장부는 `x_ops_action` `kind=FOLLOW`, `target_tweet_id=follow:<handle>`(한 계정 두 번 팔로우 안 함). 팔로우 확인(`-unfollow` 버튼 전환)이 안 되거나 클릭이 실패하면 그 회차는 즉시 중단한다.

**팔로잉 추적 + 무반응 대형 계정 새벽 정리 (2026-11-06)** — 우리가 팔로우한 계정을 DB로 관리한다: `x_follow_account`(계정별 팔로우 시각·맞팔 여부·팔로워 수·상대의 마지막 반응) + `x_follow_event`(IN/OUT 좋아요·리포스트·답글·팔로우·언팔 교환 로그).
- **추적** `XFollowTrackerService.sync` — 6시간마다(매 6시간 30분 KST, `XFollowTrackerScheduler`) ASM `POST /x/following-snapshot`(팔로잉 목록 + "나를 팔로우함" 표시)과 `POST /x/engagers`(알림·멘션 탭의 좋아요·리포스트·답글)로 갱신. `followed_at`은 ① 맞팔로우 장부 시각(LEDGER) ② 장부에 없으면 목록 순서(최신 팔로우 순, 장부 337건과 역전 0으로 검증)를 앵커 사이 **더 늦은 쪽 시각**으로 보간(ESTIMATED, 보수적) ③ 최신 구간은 첫 관측 시각(FIRST_SEEN). 추적 대상이 하나도 없으면 기동 3분 뒤 1회 부트스트랩 sync를 한다. 스냅샷이 `complete=false`면 상태를 바꾸지 않는다. 키 `marketing.x.follow_tracking_enabled`(기본 true).
- **정리** `XFollowCleanupService` — 매일 04:00 KST. 먼저 sync가 성공·완전해야 진행. 대상 = FOLLOWING + 맞팔 아님 + 팔로우 후 `unfollow_after_days`(7)일 경과 + 팔로우 이후 상대의 좋아요·리포스트·답글 없음 + 팔로워 수 ≥ `unfollow_min_followers`(1만) 그리고 < `unfollow_max_followers`(100만 — 유명인·공식 계정은 원래 맞팔하지 않으므로 유지). 팔로워 수는 프로필 방문(`POST /x/profile-followers`, 8개/회, 실행당 60개, 3일 캐시)으로 조회하며 **모르면 언팔하지 않는다**. 3개씩 `POST /x/unfollow`(ASM이 핸들 사이 20–40초 대기), 배치 사이 30–60초. 실패·rate limit 징후가 한 번이라도 나오면 전체 중단. 결과는 Telegram. 언팔한 계정은 `unfollowed_at`·`NO_ACTION_7D` 기록.
- **재팔로우 방지** — 최근 90일 내 언팔한 계정(최대 300)을 선댓글 후보 호출에 `noFollow`로 넘겨 social-poster 자동팔로우가 제외한다.

| 키 | 기본 | 비고 |
|---|---|---|
| `marketing.x.unfollow_cleanup_enabled` | **false** | 켜기 (DB 직접 편집) |
| `marketing.x.unfollow_dry_run` | **true** | true면 후보만 로그·Telegram 보고, X·DB 변경 없음. 첫 가동은 dry-run으로 후보 확인 후 false |
| `marketing.x.unfollow_min_followers` | 10000 | 100–10,000,000, 이상 |
| `marketing.x.unfollow_max_followers` | 1000000 | 1,000 이상, 미만(이 수 이상은 정리 제외) |
| `marketing.x.unfollow_after_days` | 7 | 1–60 |
| `marketing.x.unfollow_daily_cap` | 30 | 0–100 (KST 하루) |

**일일 리포트 (매일 23:00 KST, 2026-10-23)** — `XDailyReportService`가 Telegram으로 오늘의 선댓글·대댓글 합계, 게시 실패 수, 맞팔로우 수, 팔로워/팔로잉 수와 전회 대비 증감을 보낸다. 증감 기준은 전날 리포트가 `system_setting`(`marketing.x.report.last_counts` = `yyyy-MM-dd|followers|following`)에 남긴 스냅샷이다. 팔로워 수는 ASM `GET /api/v1/x/profile-counts`(social-poster `x-profile-counts.js`가 `x.com/<own>`의 팔로워·팔로잉 링크 숫자를 읽음)로 얻고, 조회에 실패해도 건수 리포트는 나간다.

**선댓글 처리량 상한** — 후보는 Following 타임라인에서 회당 최대 24건을 긁고(스크롤 6회), 계정당 하루 `outbound_per_account_daily_cap`건이다. 목표를 300으로 잡아도 **후보가 되는 팔로잉 계정 수가 실제 병목**이다.

코드 기본값이 꺼져 있어도 **prod DB의 `system_setting`이 켜져 있으면 실제로 게시한다.** 문서가 “prod는 꺼져 있다”고 가정하지 말 것. 현재 on/off는 어드민 GET 또는 DB를 본다.

**원글 파이프는 95% 게이트(평균 ≥95 ∧ 삭제율 ≤2% ∧ n≥30) 통과 전 prod에서 켜지 말 것.**

켤 때 권장 순서: inbound → outbound → ritual → (게이트 통과 후) original.

### 2.1 스케줄러

<!-- last-verified: 2026-09-01 -->
<!-- code-ref: backend/src/main/java/com/againspring/marketing/XGrowthLoopScheduler.java -->
```mermaid
flowchart TD
  tick["tick 매분 KST"] --> ritual["XRitualPublisher.runIfDue"]
  tick --> inbound["XInboundService.run"]
  tick --> original["XOriginalPostService.runIfDue"]
  outTick["XHumanPacer 1분 폴링 · 불규칙 간격 1건씩 · 일일 목표 XDailyQuota"] --> outbound["XOutboundService.runOne"]
  learnTick["XPersonaLearnScheduler 매분"] --> learn["runIfDue personaLearnAt 하루 1회"]
  learn --> eval["Shadow eval persona_eval_enabled"]
  vaultCron["호스트 cron 05:00"] --> export["GET persona-export → .temp 볼트"]
```

- `XGrowthLoopScheduler.tick`: `0 * * * * *` Asia/Seoul — ritual + inbound + original(`runIfDue`, 스위치 기본 false).
- `XHumanPacer.tick`(1분 폴링): 선댓글 1건씩 불규칙 간격(위 「사람 같은 게시 패턴」). 구 `outboundTick`(30분 cron)은 폐지. 수동 `POST /x-ops/outbound`는 기존 `run()`(틱당 `outbound_per_tick`).
- **계정 다양화 (선댓글)**: 후보를 (최근 7일 해당 계정 댓글 수 ↑, 마지막 댓글 오래된 순)으로 재정렬한 뒤 처리. KST 하루 계정당 `outbound_per_account_daily_cap`건 초과 계정과 같은 틱의 동일 계정 두 번째 후보는 건너뜀(`[x-outbound] accountCapSkipped` 로그). 상한 때문에 `outbound_daily_cap`을 못 채우는 것은 의도된 동작이다.
- **계정 통계는 DB로**: `x_ops_action.target_author_handle`(V128), 후보 노출·게시 누계 `x_target_account`. 예: `SELECT target_author_handle, COUNT(*) FROM x_ops_action WHERE kind='OUTBOUND' AND status='POSTED' AND created_at >= NOW() - INTERVAL 7 DAY GROUP BY 1 ORDER BY 2 DESC;` (V128 이전 행은 NULL — 백필 전까지 제외됨)
- `XPersonaLearnScheduler.tick`: 매분. 실제 학습은 `personaLearnAt` 그 시각에만 (`runIfDue`). 말미에 shadow eval (`llmEnabled ∧ persona_eval_enabled`).
- `llm.enabled=false`(dev L3): 작문·발행 **no-op**. 새벽 학습은 돌아가되 증류는 `INGESTED_LLM_DISABLED`이고 **프로필 JSON은 저장하지 않음**.

수동: `POST .../x-ops/learn`, `POST .../x-ops/outbound`. nginx `/api/admin/marketing/` 읽기 타임아웃 **300s**.

## 3. 파이프

원장 `x_ops_action`: kind `RITUAL` / `INBOUND` / `OUTBOUND` / `ORIGINAL`, status `POSTED` / `SKIPPED` / `FAILED`.  
`target_tweet_id`에 이미 처리 기록이 있으면 재시도하지 않는다 (`alreadyHandled`).  
성공 게시의 `posted_tweet_id`는 학습 때 자동 게시 id 집합에 들어간다 (`ALL_KINDS`, 리추얼·원글 포함).  
`ORIGINAL`은 `ref_post_id`로 스쿱한 광장 사연을 가리킨다.

### 3.1 Outbound — 팔로우 타임라인 선댓글

코드: `XOutboundService`. ASM `GET /api/v1/x/outbound-candidates`.

- 후보 = **팔로우 중 원글**(맞팔 필수 아님) + **유료 인증(파란 딱지) 계정의 비팔로우 원글**(2026-10-22). 수집 출처 3곳: Following 탭(회당 24건) · For you 탭 · 검색 `lang:ko filter:blue_verified -filter:replies -filter:retweets min_replies:1`(최신순). For you/검색에서는 파란 딱지(`icon-verified`)만 통과하고 비팔로우 후보는 회당 16건까지다. social-poster가 비팔로우 인증 계정의 프로필에서 호출당 2명·하루 15명까지 자동 팔로우한다(KST 일일 카운터는 프로세스 메모리, 재시작 시 초기화). 필터 `hotMinReplies` / `hotMaxAgeHours`.
- 선댓글 게시가 한 번 실패(`PUBLISH_FAILED`/`ASM_ERROR`)하면 그 틱은 즉시 중단한다(같은 틱에서 후보를 연달아 태우던 문제 수정). 실패 원인 후보는 x_thread 영상 게시와 social-poster 브라우저를 공유하는 시간대에 몰렸다.
- 작문 프롬프트는 일상·가벼운 글은 스킵하지 않고 한 줄을 쓰게 하고, 슬픈 소식·정치·광고·내용 불명만 `UNSURE`로 거른다.
- 그 글에 우리 댓글이 없으면 **원글(root)** 에 달고, 있으면 `ourReplyTweetId` 아래로 스레드.
- **한국어 글만 (2026-11-21)** — LLM 호출 **전에** 후보 본문이 한국어가 아니면 `NOT_KOREAN`으로 SKIPPED 기록하고 다음 후보로 넘어간다(게시 수에 세지 않아 회차 처리량 유지; 이미 기록된 후보는 `handledOrExhausted`로 다시 안 잡힌다). 판정 `OutboundDraftGuard.isKoreanPost`: URL·멘션 제거 후 글자(letter) 중 한글 음절 **5자 이상** 그리고 한글 비율 **30% 이상**. 본문이 비었거나 사진만 있는 글은 한국어가 아님. 스위치 `marketing.x.outbound_korean_only`(폴백 **true**, `false`/`0`이 아니면 켜짐, 어드민 UI 없이 `system_setting` 직접 편집). 배경: 10월 22일 인증 팔로워 맞팔 이후 외국어 계정이 Following에 몰려 11월 선댓글 45%가 비한국어였다. `LANG_MISMATCH`(작문 결과와 글의 언어 불일치)는 별개로 그대로 동작한다. 대댓글(`XInboundService`)에는 적용하지 않는다.
- `hasVideo` (네이티브 영상) → `VIDEO` 스킵 후 다음. GIF 배지는 영상이 아님.
- `hasPhoto`인데 `photoJpegBase64` 없음 → `VISION_FAIL`. AS는 x.com CDN을 직접 받지 않음(ASM Playwright JPEG, 첫 장·긴 변 ~768).
- 작문: `composeOutbound` — 프롬프트 + persona JSON + TIMELINE few-shot + DELETED_AUTO avoid + 선택 JPEG(`LlmImage`) + `peerReplies` 최대 10.
- 자신 없으면 게시하지 않음 (`UNSURE`). ㅋㅋ로 채우지 않음.
- 가드 `OutboundDraftGuard` + `marketing.x.outbound_guards`: `TOO_LONG`(기본 비공백 40자, 최대 2줄) / `LAUGH_SPAM` / `ECHO` / `HABIT_ECHO`(`힘빠지긴 할듯`이 아닌 `~이긴 할듯` 템플릿, 예: 미친놈이긴 할듯) / `LANG_MISMATCH`.
- 안전: LLM 오류 시그니처(`docs/shared/policies/llm-error-signatures.json`). 오류 문자열은 본문으로 게시 금지. 표현 denylist는 없다.
- 게시: ASM `POST /api/v1/x/publish`. 성공 시 Telegram (`XOpsTelegramAlerts.posted`).
- 작문 시도마다 `x_comment_trace`에 대상 글·프롬프트·원문 출력·게시 결과를 남긴다 (§3.5). 영상 스킵처럼 모델을 호출하지 않은 경우는 남기지 않는다.

### 3.2 Inbound — 우리 글에 달린 남 댓글에 답

코드: `XInboundService`. ASM `GET /api/v1/x/inbox?sinceMinutes=90`.

- 수신 후 **3–25분** 지터(`tweetId` 해시)부터 **20시간** 창까지(알림함·프로필 스크랩은 24시간 범위). 예전 30분 창은 KST 0–7시 수면과 겹치면 밤 댓글이 전부 만료돼 대댓글이 거의 안 나갔다. UI에 없음.
- 게시(선댓글·대댓글)는 실패하면 90초 뒤 **같은 내용으로 1회 재시도**한다(X가 429로 속도 제한을 걸면 부팅 로고에서 멈추는 일이 몰려 나서 쿨다운이 필요하다). 재시도도 실패하면 `FAILED` 기록 후 그 틱을 끝낸다. 선댓글은 `FAILED`뿐인 대상을 다음 틱에 다시 시도하되 실패가 2회 쌓이면 포기한다(`handledOrExhausted`).
- X가 게시를 거부하면(ASM `X_REJECTED`: 화면에 "Something went wrong", 또는 부팅 로고에서 멈춘 `Tweet textarea not found`) 재시도 없이 `X_RATE_LIMITED`로 기록하고, 선댓글·대댓글 게시를 12분간 모두 멈춘다(`XPublishCooldown`, 프로세스 메모리 — 재기동하면 풀린다).
- 틱당 처리 상한 = `marketing.x.inbound_per_tick`. 일일/글당 cap도 `system_setting`.
- 스킵: URL만, 맞팔 미끼, 욕설 패턴 → `SAFETY`.
- 작문: `composeReply` — **인라인 프롬프트 + persona**. outbound JSON 프롬프트·few-shot·`OutboundDraftGuard`를 타지 않는다.
- 게시 성공 시 outbound와 같은 Telegram 알림.
- 작문 시도마다 `x_comment_trace` (§3.5).

### 3.5 댓글 추적 `x_comment_trace`

선댓글·대댓글을 만든 뒤(게시, 가드 스킵, 게시 실패) 한 행을 넣는다. 어드민 REST는 없다. 분석은 DB 조회.

| 컬럼 | 내용 |
|---|---|
| `action_id` | `x_ops_action.id`. FK 없음 |
| `input_text` / `context_text` | 대상 트윗·받은 댓글 / 다른 사람 댓글 또는 부모 맥락 |
| `llm_prompt` / `llm_response` | 모델에 보낸 프롬프트 / 파싱 전 출력. 사진 바이트는 넣지 않는다 (`has_photo`) |
| `body` | 파싱된 댓글. 가드에 걸려 게시하지 않아도 남긴다 |
| `model` / `effort` | 그 호출의 모델과 effort |
| `status` / `skip_reason` / `posted_tweet_id` | 원장과 같은 결과 |

저장 실패는 게시·원장을 되돌리지 않는다. 스키마 [`docs/backend/40-data.md`](../../../backend/40-data.md).

### 3.3 Ritual — 아침/밤 사진 + 짧은 줄

코드: `XRitualPublisher`. 슬롯 센티널로 하루 슬롯당 1회.

- 작문: `composeRitual`.
- 게시: ASM `POST /api/v1/x/ritual` `{ slot: morning|night, text }`. 사진 = ASM `assets/x-ritual`.
- **Telegram 알림 없음** (댓글·원글 알림만).
- `posted_tweet_id`는 원장에 남는다 → 새벽 gold에서 리추얼 원글 오염을 막기 위해 `autoPostedIds`에 **포함**.

### 3.4 Original — 사연 스쿱 원글 (기본 off)

코드: `XOriginalPostService`. `XGrowthLoopScheduler.tick`에서 `runIfDue(now)`.

- **기본 `original_post_enabled=false`.** 신규 자동 게시 철칙. **95% 게이트(평균 ≥95 ∧ 삭제율 ≤2% ∧ n≥30) 통과 전 prod에서 켜지 말 것.**
- 슬롯 **12:30 · 19:30 KST** (리추얼 07:30/22:00과 격리).
- 한도: `countPostedToday(ORIGINAL) < min(original_post_daily_cap, storyScoopsPerDay)`. `story_scoops_per_day`를 여기서 소비한다.
- 소재 = **광장 공개 인기 사연만**. 개인 경험 날조 금지(일상 원글은 리추얼이 커버). `x_thread` 기발행(`marketing_job`) 제외 ∧ 기스쿱(`ref_post_id`) 제외. 표현 denylist는 없다(§3.1 원칙과 동일).
- 시각: `marketing.x.original_post_times`(CSV, 폴백 `12:30,19:30`, KST). 슬롯 id = `HHmm`, 센티넬 `original:<HHmm>:<날짜>`. 한 슬롯에서 LLM 작문은 **최대 3개 후보**까지만 시도하고 모두 실패하면 `NO_MATERIAL`로 끝난다(`MAX_COMPOSE_ATTEMPTS`).
- 작문: `composeOriginal(storySummary, kind)` — persona `post_style` + `fewShotPostBlock()`(`TIMELINE_POST`) + donts. **본문에 링크를 넣지 않는다**(링크 글은 노출이 깎인다). 본문 = 사연을 모르는 사람도 이해되는 "상황 한 줄 + 운영자 한마디", 유형은 슬롯·날짜 패리티로 **의견형(OPINION)/질문형(QUESTION)** 교대. 판결 금지(어조 지침일 뿐 필터로 차단하지 않는다). 길이 가드는 `XCommentComposer.originalTooLong` **한 곳**(URL 제외 140자 · 3줄). 모델이 URL을 붙여도 제거한다. 투표(poll)는 없다.
- 링크: 원글 게시 성공 후 `AsmClient.publishX(text, replyTo=원글 tweetId)`로 UTM 링크(`story_scoop`)를 **자기 답글 1개**로 단다. 답글이 실패해도 원글은 `POSTED`로 남는다(원장에 별도 행 없음, 경고 로그만).
- 링크 위치(2026-12-01): `marketing.x.original_link_placement`가 `reply`(기본)면 위처럼 자기답글을 달고, `profile`이면 **링크 답글을 달지 않는다**(독자는 프로필 링크로만 들어온다). 게시 직후 원장의 원글 행에 `link_placement`(`REPLY`\|`PROFILE`)와 `link_tweet_id`(답글 트윗 ID, 실패·`PROFILE`이면 NULL)를 남긴다(`XOpsActionLedger.recordOriginalLink`).
- UTM: 자기답글 링크는 `utm_campaign=story_scoop` · `utm_content={postId}_reply`다. 2026-12-01 이전 링크는 `{postId}_master`였고 그것도 자기답글이다. 프로필 링크는 사연이 없어 `MarketingUtmUrls.xProfileUrl()`(`utm_campaign=x_profile` · `utm_content=profile`)을 쓴다. **X 프로필 웹사이트 칸은 운영자가 손으로 바꿔야 한다.** 바꾸기 전 프로필 방문은 UTM 없음 + 경로 `/` + `t.co` 리퍼러로 추정한다.
- 과거 버그(2026-11-21): 프롬프트가 "공감+링크"를 출력시켰고 UTM 링크 자체가 161자라 가드(URL 포함 140자)가 거의 항상 `TOO_LONG`으로 떨어졌다.
- 게시: `AsmClient.publishX` → `ledger.recordPosted(Kind.ORIGINAL, …, refPostId)` → Telegram 알림(알림 전용).
- `ALL_KINDS`에 ORIGINAL 포함 → gold 오염 차단, 지운 원글은 avoid 학습.

#### 3.4.1 원글 성과 측정 (2026-12-01)

배경: 원글 + 자기답글 링크는 11-21 이후 실사람을 데려온 유일한 경로다(11-24 주 실사람 13명 중 7명). 그런데 X 지표 수집은 `x_thread` 잡만 대상이라 원글의 노출·클릭이 전혀 없었다. 원글은 `marketing_job`이 없어 잡 단위 수집에 잡히지 않는다.

- **상태**: 기본 **꺼짐**. 아래 수집 규칙은 스위치를 켰을 때의 동작이다. 조회 API·화면은 스위치와 무관하게 동작하고, 수집 행이 없으면 지표 칸이 비어 있다(방문 집계는 나온다).
- **수집**: `XOriginalPostStatsScheduler` 매일 **07:10 KST** → `XOriginalPostStatsCollector` → ASM `POST /api/v1/stats/x-posts` → `x_original_post_stats`(V136). 06:30 잡 단위 수집과 겹치지 않고 08:00 선댓글 창보다 앞이다.
- **대상**: 게시 후 **20시간~3일** 된 `POSTED` 원글, 최신순 최대 16건, ASM 호출당 4건. 원글 하나가 약 1·2·3일차 스냅샷 3개를 갖는다. 20시간 안 된 글은 숫자가 아직 움직이고 페이지를 여는 비용만 들어 건너뛴다.
- **페이지 수**: 원글당 최대 3번 연다(원글 상태 페이지 → 원글 통계 화면 → 링크 답글 통계 화면). 하루 최대 약 48번이다.
- **멈춤 조건**: X 로그인 벽이나 ASM 오류가 나오면 그 회차를 끝낸다(재시도 없음). `ASM_ENABLED=false`(dev)면 ASM을 부르지 않는다 — dev도 같은 ASM·같은 X 계정을 쓰기 때문이다. **기본 꺼짐**: `marketing.x.original_stats_enabled` 행이 없거나 `true`가 아니면 정기·수동 수집 모두 `stoppedBy=SETTING_OFF`로 끝나고 ASM을 부르지 않는다(X 스크래핑 여부는 운영자 결정 보류, 2026-12-01). 켜기: `system_setting`에 `marketing.x.original_stats_enabled=true` 행을 넣는다.
- **얻는 값**: 원글 `impressions`(= 조회수)·`likes`·`replies`·`reposts`·`profile_visits`·`engagements`, 링크 답글 `impressions`·`link_clicks`.
- **얻지 못할 수 있는 값**: `link_clicks`·`profile_visits`는 X 글 통계 화면에서만 나온다. 이 화면은 우리 글에만 열리고 X가 일부를 가릴 수 있다. 안 보인 값은 **`null`**로 남고 0으로 읽지 않는다. 통계 화면을 못 읽으면 `error_message`에 화면 앞 200자가 남는다. **이 파싱은 실제 X 화면으로 검증하지 않았다 — 첫 수집 행을 눈으로 확인할 것.**
- **링크 답글 ID**: V136 이후 게시분은 원장에 있다. 그 전 게시분은 ASM이 원글 페이지에서 "같은 작성자 + 링크가 있는 글"을 찾아 원장에 채운다.
- **조회**: `GET /api/admin/marketing/stats/x-originals?windowDays=14&windows=2`(`XOriginalPostReportService`), 화면은 어드민 마케팅 → 통계 탭 `XOriginalsPanel`.
  - 원글별: 노출·반응·프로필 방문·링크 클릭 + `story_scoop` 유입 전체(`landingHits`, 봇 포함)와 실사람 방문(`is_bot=0` ∧ `visitor_class LIKE 'HUMAN%'`).
  - 사연과의 연결: `utm_content`에서 마지막 `_태그`를 뗀 값이 `posts.id`다. 방문은 클릭 시각이 아니라 **그 원글이 게시된 창**에 붙는다.
  - 창(기본 14일, KST 날짜 경계): 링크 위치(`REPLY`/`PROFILE`/`MIXED`) · 원글 수 · 게시한 날 수 · 하루 평균 · 노출 합·중앙값 · 링크 클릭 · 답글 링크 실사람 · 프로필 링크 실사람 · 원글당 사람 · 노출 1천당 사람.
  - 프로필 링크 방문은 원글 하나에 묶을 수 없어 **방문 시각 기준으로 창에만** 센다.
- **비교 실험 방법**: 한 번에 하나만 바꾸고 14일을 채운다. 링크 위치는 `marketing.x.original_link_placement`, 하루 원글 수는 `original_post_daily_cap`·`story_scoops_per_day`·`original_post_times`로 바꾼다. 창 중간에 바꾸면 그 창은 `MIXED`로 표시된다. 설정을 KST 자정 직후, 창 경계일에 바꾸면 창이 깨끗하게 나뉜다(창은 오늘을 끝으로 14일씩 거슬러 자른다).
- **한계**: 실사람이 주 10명 안팎이라 14일 창 하나로는 2배 차이도 가려내기 어렵다. 판정은 창 2개 이상을 모아서 한다.

## 4. 작문 스택

`XCommentComposer` → `RemoteLlmProvider` (`againspring-llm:8090/v1/invoke`). 사용자/트윗 텍스트는 `PromptSanitizer` + `<user_input>`.

| 경로 | 모델 | 입력 |
|---|---|---|
| outbound | Sonnet 5.5, effort `low` | `x-outbound-reply.md` + donts + persona + TIMELINE few-shot(held-out 시 `excludeTweetId`) + DELETED_AUTO avoid + JPEG? |
| inbound | Sonnet 5.5, effort `low` | 인라인 답글 프롬프트 + persona |
| ritual | Haiku | 의식 프롬프트 + persona |
| original | Haiku | `x-original-post.md` + `post_style` + TIMELINE_POST few-shot + donts |
| 프로필 증류 | Sonnet | 층화 gold + TIMELINE_POST + avoid + 차터 → `persona_profile_json` |
| 닮음 심판 | Sonnet | `x-persona-judge.md` — 말투/길이/결/내용 4축 + overall 0–100 |

`fewShotBlock`은 `TIMELINE`만 조회한다. 원글 few-shot은 댓글 작문에 쓰지 않는다.

## 5. 페르소나 학습

코드: `XPersonaLearnService`. 타임라인: `FxTwitterXTimelineClient` (`https://api.fxtwitter.com`, handle `againspring_net`, 최대 6페이지). **게시에는 쓰지 않음.**

### 5.1 Gold `TIMELINE` · `TIMELINE_POST` — 상황 페어링

`FxTwitterXTimelineClient.parsePage`는 `replying_to_status`(부모 트윗 id)·인용 본문(`quote.text`)·미디어를 파싱한다. 답글 gold의 부모 본문은 `fetchStatus(id)` (`GET {base}/i/status/{id}`)로 채운다. 실패 시 null(best-effort), 호출 간 100–200ms, 런당 신규 부모 fetch 상한 **40**.

`XManualStatusClassifier.Status`는 `replyToStatusId` · `quoteText` · `hasMedia`를 담는다. `classify(...)` → `MANUAL_REPLY` | `MANUAL_POST` | `NOT_MANUAL`.

- **MANUAL_REPLY** (댓글·인용) → `source=TIMELINE`. `persistTimelineExample`: 인용은 `quoteText`, 답글은 `fetchStatus(replyToStatusId)`로 `postText`/`hasPhoto`(부모)를 채운다. few-shot의 `상황:`이 빈칸이 되지 않게 하는 것이 목적.
- **MANUAL_POST** (운영자 원글) → `source=TIMELINE_POST`. 조건: replyTo 없음 ∧ 인용 아님 ∧ brand-hook(`#다시봄`/`#againspring`) 아님 ∧ human text ∧ `autoPostedIds` 제외. `postText=null`, `hasPhoto`=자기 미디어.
- `autoPostedIds()`는 리추얼·원글을 포함한 `ALL_KINDS`의 `posted_tweet_id`(최근 **14일**). 리추얼 원글이 gold로 들어가지 않는다.
- 자기 체인(`x_thread` 훅), URL만, 자기 답글 등은 수동이 아님.

한 런 신규 상한 **40**. 예시 보관 상한 **40**. ingested id 상한 **400**.

### 5.2 Avoid `DELETED_AUTO`

최근 **3일** POSTED outbound/inbound 중 `posted_tweet_id`가 방금 받은 타임라인 id 집합에 **없으면** 운영자가 지운 것으로 본다. 본문 = 원장 `body`. **Ritual은 삭제 신호가 아님** (`persistDeletedAutos`는 `COMMENT_KINDS` 유지). 원글(ORIGINAL)을 지운 경우는 `ALL_KINDS` 학습 루프에서 avoid로 들어간다.

### 5.3 증류 v2 · 상태

- 코퍼스는 `distill()` **입력으로만**. `appendExampleLines`로 raw 라인을 `profile.examples`에 합치지 않는다.
- 증류 실패·LLM off·sanity 거부 시 **`KEY_PROFILE`을 저장하지 않는다**(프로필 무변경). 상태 문자열만 갱신.
- 증류 입력: 최근 gold 40 + **과거 층화 무작위 20** + `TIMELINE_POST` 최근 20(원글 톤 섹션) + avoid 20.
- 차터 `x-persona-charter.md`를 “유지 원칙 — 절대 바꾸지 말 것”으로 고정 주입(파일 없으면 생략). 운영자가 파일을 이어 적을수록 앵커가 강해진다. `PromptLoader` mtime 핫리로드.
- 출력 스키마 `{summary,traits,examples,avoid,situations,post_style}` (examples ≤12, situations ≤8). composer는 JSON verbatim 주입이라 구 스키마와 호환.
- **sanity guard**: summary textual ∧ examples 1+ ∧ 한글 비율 ≥30% ∧ 총 ≤6,000자 ∧ LLM 오류 시그니처 아님. 실패 → 상태 `DISTILL_REJECTED`, 프로필 무변경.
- 저장 직전 기존 프로필을 `marketing.x.persona_profile_prev_json`에 **1세대** 백업.
- prod 성공: 상태 `OK`.
- `llm.enabled=false`: 예시만 적재, `INGESTED_LLM_DISABLED`, 프로필 무변경.
- 그 외: `NEVER` / `NO_NEW` / `FETCH_FAILED`.
- GET 읽기 전용: `personaLastStatus` / `personaLastNewCount` / `personaLastLearnedAt` / `personaSummary` / `mimicryAvg28d` / `mimicrySampleCount` / `deleteRate28d` / `gatePassed`.

### 5.4 닮음 지표·95% 게이트

코드: `XPersonaShadowEval`. 테이블 `x_persona_eval` (**V125**). 프롬프트 `x-persona-judge.md`.

- 대상: 이번 run 신규 `TIMELINE` gold 중 `postText != null ∧ !hasPhoto`(사진 상황은 재현이 불공정). run당 캡 **10**.
- 재현: `composeOutbound(postText, 빈 peers, 사진 없음, excludeTweetId)` — 해당 예시를 few-shot에서 뺀 **held-out**.
- 심판: Sonnet + 4축(말투/길이/결/내용) + overall 0–100 JSON.
- `metrics()`: 28일 overall 평균(`n<30`이면 표본 부족) + 삭제율(28일 신규 `DELETED_AUTO` / 28일 `POSTED`, 분모 0 가드).
- **게이트 = 평균 ≥95 ∧ 삭제율 ≤2% ∧ n≥30.**
- 어드민 뱃지: `28일 닮음 {avg} / 삭제율 {pct}% / 게이트 통과|미달` (`data-testid=marketing-x-ops-mimicry-badge`).
- `persona_eval_enabled`는 게시 스위치가 아니다. 기본 true. 끄면 새벽 잡의 채점 단계만 생략.

## 6. 페르소나 볼트 구조

호스트 경로 `.temp/x-justant-bot/` (gitignore, 유저 `justant` 소유). **런타임 SSOT는 DB.** 볼트는 미러·아카이브·관측.

| 경로 | 역할 |
|---|---|
| `plan.md` · `README.md` | 성장 계획·운영법 |
| `corpus/gold.jsonl` | TIMELINE gold append-only (`tweet_id` dedupe) |
| `corpus/gold-posts.jsonl` | TIMELINE_POST |
| `corpus/avoid.jsonl` | DELETED_AUTO |
| `profile/latest.json` | 현재 프로필 미러 |
| `profile/YYYY-MM-DD.json` | 변경 시 스냅샷 |
| `profile/CHANGELOG.md` | 변경 기록 |
| `eval/scores.jsonl` | 심판 점수(모델·프롬프트 버전 포함) |
| `eval/report-YYYY-WW.md` | 주간 리포트 |
| `.sync-state.json` | `lastExampleId` / `lastEvalId` |
| `sync.log` | cron 로그 |

## 7. 볼트 export · 호스트 cron

- `GET /api/internal/marketing/persona-export?sinceExampleId=&sinceEvalId=` — **JWT 아님.** `Authorization: Bearer {ASM_CALLBACK_TOKEN}` 상수시간 비교 (`InternalTokenGuard`, `MarketingCallbackController`와 동일). `SecurityConfig` permitAll + 자체 검증.
- 응답: `{generatedAt, profile, profilePrev, lastStatus/LearnedAt/NewCount, metrics, examples[], evals[]}` (증분).
- 호스트 스크립트 `scripts/x-persona-vault-sync.py --env dev|prod`: 토큰은 컨테이너 `ASM_CALLBACK_TOKEN` 또는 vault `encrypted_secret.asm.callback_token`(마스터키 복호화) → `localhost:{8090|8091}` curl → 위 디렉터리에 기록. Compose는 콜백 토큰을 env로 넣지 않는다.
- cron(prod, 스크립트 dev 검증 후): `0 5 * * *` (05:00) → `sync.log`.
- **컨테이너는 `.temp`에 쓰지 않는다.** root 소유권 오염 전례를 피한다. export API는 읽기만.

## 8. ASM 엔드포인트 (어드민 JWT 아님)

호스트 `justant@100.115.252.61` · `~/Data/Again-Spring-Marketing` · 포트 8200. AS는 thin client.

| 메서드 | 경로 | 용도 |
|---|---|---|
| POST | `/api/v1/x/publish` | 댓글/트윗 게시 (원글 포함) |
| POST | `/api/v1/x/ritual` | 의식 사진+텍스트 |
| POST | `/api/v1/stats/x-posts` | 트윗 ID로 원글 지표 수집 (§3.4.1, stats 클라이언트). Body `{posts:[{tweet_id,link_tweet_id?,want_link}],analytics:true}`, 1~10건 |
| GET | `/api/v1/x/inbox` | 우리 글에 달린 남 댓글 |
| GET | `/api/v1/x/outbound-candidates` | 선댓글 후보 (stats 클라이언트, 타임아웃 기본 300s) |

후보 필드는 [`50-api.md`](../50-api.md) §4.1.1.

## 9. 코드 포인터

| 역할 | 클래스 |
|---|---|
| 분 틱 | `XGrowthLoopScheduler` (선댓글·맞팔로우는 `XHumanPacer`) |
| 선댓글 | `XOutboundService` |
| 대댓글 | `XInboundService` |
| 의식 | `XRitualPublisher` |
| 원글 스쿱 | `XOriginalPostService` |
| 원글 지표 수집·조회 | `XOriginalPostStatsScheduler` · `XOriginalPostStatsCollector` · `XOriginalPostReportService` |
| 작문 | `XCommentComposer` |
| 길이·언어 가드 | `OutboundDraftGuard` |
| 원장 | `XOpsActionLedger` |
| 댓글 입력·결과 | `XCommentTraceRecorder` → `x_comment_trace` |
| 학습 | `XPersonaLearnService` · `XPersonaLearnScheduler` |
| 닮음 채점 | `XPersonaShadowEval` |
| 수동 vs 자동 | `XManualStatusClassifier` |
| 설정 | `MarketingXOpsSettingsService` |
| 볼트 export | `PersonaExportController` · `InternalTokenGuard` |
| ASM HTTP | `AsmClient` |
| 타임라인 읽기 | `FxTwitterXTimelineClient` |
| Telegram 카피 | `XOpsTelegramAlerts` |
| 어드민 | `AdminMarketingController` · FE `XOpsSettingsSection.tsx` |

## 10. 운영 메모

- **dev**에서 자동 댓글 품질을 검증하지 않는다 (L3, LLM 없음). 학습 적재만 가능. 증류 실패 경로에서도 프로필은 덮어쓰지 않는다.
- e2e는 `POST /x-ops/learn` · `/outbound`를 호출하지 않는다.
- 운영자가 자동 댓글·원글을 지우면 다음 새벽(또는 수동 learn)에 avoid로 들어간다. 지운 직후 즉시 학습하려면 `POST /x-ops/learn`.
- 한도·틱당 건수·스위치는 git이 아니라 `system_setting` / 어드민 X 운영. 코드 숫자는 빈 행 폴백만.
- 원글 파이프는 게이트 통과 전까지 prod off.
- `x_thread` 마케팅 잡 게시는 `MarketingPublishGuard`(V135)를 지난다 — 최근 60분 4건 이상이면 보류. 선댓글·대댓글·의식·원글(`publishX`/`publishRitual`)은 이 관문과 무관하다(자체 한도·`XPublishCooldown`).
