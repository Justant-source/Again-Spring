---
title: L4 Data — MariaDB 스키마 · Flyway
last_updated: 2026-12-01
---

# 데이터베이스 스키마 (MariaDB 11)

> last-verified: 2026-10-08 · code-ref: `backend/src/main/resources/db/migration/V48~V136.sql` · `backend/.../domain/community/` · `backend/.../domain/marketing/` · `ai-user/orchestrator/src/main/resources/db/migration/V1~V13.sql`
>
> 충돌 시 Flyway 마이그레이션 SQL이 우선. 이 ER은 코드 기준 현행 상태 반영.

**주의**: 2026-06-02 커뮤니티 광장 피벗 완료. V56 = `DROP TABLE sessions, turns, messages, reports` (구 중재 모델 제거).

## 핵심 도메인 ER 다이어그램

<!-- last-verified: 2026-08-31 -->
<!-- code-ref: backend/src/main/resources/db/migration -->
```mermaid
erDiagram
    users {
        varchar32 id PK
        varchar255 email UK
        varchar255 passwordHash
        varchar50 provider
        varchar255 providerId
        varchar50 nickname
        varchar20 status
        boolean isGuest
        boolean synthetic
        json roles
    }

    posts {
        varchar32 id PK
        varchar32 authorId FK
        varchar50 category
        varchar20 status
        varchar20 visibility
        longtext bodyRaw
        longtext bodyPublished
        int viewCount
        timestamp deletedAt
        timestamp authorBodyDeletedAt
        timestamp partnerBodyDeletedAt
        timestamp voteCloseAt "legacy unused"
    }

    vote_options {
        bigint id PK
        varchar32 postId FK
        varchar100 label
        int orderIdx
    }

    votes {
        bigint id PK
        varchar32 postId FK
        bigint optionId FK
        varchar32 voterUserId FK
    }

    post_comments {
        bigint id PK
        varchar32 postId FK
        bigint parentCommentId FK
        varchar32 authorId FK
        varchar20 status
        text content
        int likeCount
        timestamp deletedAt
    }

    post_likes {
        bigint id PK
        varchar32 postId FK
        bigint commentId FK
        varchar32 userId FK
    }

    users ||--o{ posts : "writes"
    users ||--o{ votes : "casts"
    users ||--o{ post_comments : "writes"
    users ||--o{ post_likes : "gives"
    posts ||--o{ vote_options : "has"
    posts ||--o{ votes : "receives"
    posts ||--o{ post_comments : "has"
    vote_options ||--o{ votes : "receives"
    post_comments ||--o{ post_comments : "replies"
    post_comments ||--o{ post_likes : "liked by"
```

> UNIQUE 제약: `votes(postId, voterUserId)` — 사용자 1인 1투표.

## Source of truth

| 항목 | 위치 |
|---|---|
| Flyway 마이그레이션 | `backend/src/main/resources/db/migration/V*.sql` |
| AI-user Flyway 마이그레이션 | `ai-user/orchestrator/src/main/resources/db/migration/V*.sql` |
| JPA 엔티티 | `backend/src/main/java/com/againspring/domain/**` |
| AI-user JPA 엔티티 | `ai-user/orchestrator/src/main/java/com/againspring/aiuser/orchestrator/domain/**` |
| Repository | `backend/src/main/java/com/againspring/repository/**` |

코드와 문서가 충돌하면 **마이그레이션 SQL이 옳습니다**.

## 환경

| 환경 | 호스트 | DB 이름 | 컨테이너 |
|---|---|---|---|
| local | localhost:3306 | `againspring` | `againspring-mariadb` |
| dev | dev 서버 internal + 호스트:3309 | `againspring_dev` | `againspring-mariadb-dev` |
| prod | prod 서버 internal only | `againspring` | `againspring-mariadb-prod` |

설정: `backend/src/main/resources/application*.yml` + `env/.env.{dev,prod}.example`  
CHARSET: `utf8mb4` / COLLATION: `utf8mb4_unicode_ci` / TIMEZONE: `UTC`

## 현재 테이블 (광장형)

### 핵심 엔티티

| 테이블 | 역할 | PK | 추가 정보 |
|---|---|---|---|
| `users` | 회원/게스트 계정 | VARCHAR(32) | V1~V24, ULID-style |
| `posts` | 커뮤니티 광장 게시글 | BIGINT auto | **V48** 신규 |
| `vote_options` | 투표 선택지 (작성자/상대방) | BIGINT auto | **V49** 신규 |
| `votes` | 사용자 투표 기록 | BIGINT auto | **V49** 신규 |
| `post_comments` | 게시글 댓글 | BIGINT auto | **V50** 신규 |
| `post_likes` | 좋아요 | BIGINT auto | **V50** 신규 |
| `community_reports` | 신고 | BIGINT auto | **V52** 신규, 게시글/댓글 신고 |
| `notifications` | 알림 | BIGINT auto | **V53** 신규, 댓글/좋아요 알림 |

### 마케팅 테이블 (V15+, dev 전용)

| 테이블 | 역할 | PK |
|---|---|---|
| `marketing_source_stories` | 사연 수집·승인 | BIGINT auto |
| `marketing_simulations` | 시뮬레이션 실행 기록 | BIGINT auto |
| `marketing_contents` | 플랫폼별 콘텐츠 | BIGINT auto |
| `marketing_usage_logs` | LLM 비용 기록 | BIGINT auto |
| `marketing_audit_logs` | 콘텐츠 감사 이력 | BIGINT auto |
| `marketing_hashtag_library` | 해시태그 풀 | BIGINT auto |
| `marketing_content_templates` | 카피 템플릿 | BIGINT auto |

### 지원 테이블

| 테이블 | 역할 | PK |
|---|---|---|
| `feedbacks` | 사용자 피드백 | BIGINT auto |
| `daily_stats` | 일별 PMF 집계 | BIGINT auto |
| `email_verifications` | 이메일 인증 코드 | BIGINT auto |
| `password_reset_tokens` | 비밀번호 재설정 | BIGINT auto |
| `revoked_tokens` | JWT 블랙리스트 | BIGINT auto |
| `encrypted_secret` | 앱 시크릿 AES-GCM vault (마케팅 제외) | `secret_key` VARCHAR(128) **V101** |
| `system_setting` | KV 운영 설정. X 한도·스위치 `marketing.x.*` 포함. 어드민 저장 = 행 UPDATE, 커밋 없음 | `setting_key` VARCHAR(100) **V81** |
| `marketing_holding` | 마케팅 대기 보드 (초안·순위 스냅샷) | `post_id` VARCHAR(32) PK **V102** |
| `marketing_job` | ASM 마케팅 잡 | BIGINT auto · `requested_by` VARCHAR(128) · 품질 진단/재생성 추적 **V115** · 구조화 실패 계약 **V116** · `scheduled_publish_at` NOT NULL **V117** · 포맷 arm `format_arm` **V132** · 테스트 잡 `test_job`·게시 요청 시각 `publish_requested_at` **V135** |
| `marketing_format_arm` | 영상 포맷 arm 정의 (렌더 프로필·대본 스타일·댓글 수·아웃트로·길이 상한·켜짐) | `arm_key` VARCHAR(32) PK **V132** |
| `marketing_publication_outcome` | 게시 48시간 성과 점수 (잡×플랫폼 1행, SCORED/MISSING). `excluded=1`은 통계 제외 **V133** | BIGINT auto **V132** |
| `marketing_account_stats` | 계정 지표 일별 스냅샷 (팔로워·구독자) | BIGINT auto **V132** |
| `marketing_generation_trace` | LLM 생성 기록 (프롬프트·응답·시봄이 선택) | BIGINT auto **V119** |
| `marketing_publication_stats` | 플랫폼 참여 스냅샷 (X/IG/YT best-effort) | BIGINT auto **V110** |
| `marketing_stats_event` | 통계 탭 활동 타임라인 (수집·제안·확정) | BIGINT auto **V111** |
| `visit_events` | 방문 계측 (경로·UTM·referrer·봇 판정·고유방문자) | BIGINT auto · 유입 귀속 확장 **V120** |
| `marketing_holding_exclusion` | 홀딩 풀 콘텐츠 가드 제외 사유 (조용한 누락 방지) | `post_id` VARCHAR(32) PK **V121** |
| `x_ops_action` | X 성장 루프 원장 (ritual / inbound / outbound / original) | BIGINT auto · `ref_post_id` **V126** · 원글 링크 위치 `link_placement`·`link_tweet_id` **V136** |
| `x_original_post_stats` | X 원글(사연 스쿱) 지표 스냅샷 (원글 노출·반응 + 링크 답글 노출·클릭) | BIGINT auto **V136** |
| `x_comment_trace` | Justant-Bot 선댓글·대댓글 입력·모델 출력·게시 결과 | BIGINT auto **V127** |
| `x_persona_example` | Justant-Bot 말투 코퍼스 (TIMELINE · TIMELINE_POST gold / DELETED_AUTO avoid) | BIGINT auto **V123** · 드릴 행 삭제 **V124** · source 코멘트 **V125** |
| `x_persona_eval` | 페르소나 held-out 재현 채점 (28일 닮음 지표) | BIGINT auto **V125** |

### 스키마 소유 (Flyway 2본)

같은 DB에 Flyway가 둘이다. 소유자만 DDL·DML 쓰기를 한다. 예외는 명시한 것뿐.

| 소유 | history 테이블 | 테이블 |
|---|---|---|
| backend | `flyway_schema_history` | `users`·`posts`·`post_comments`·`votes`·`vote_options`·`post_likes`·`post_views`·`community_reports`·`notifications`·`ai_user_outbox`·`ai_llm_jobs`·`ai_prompt_template`·`ai_user_generation_config`·`ai_global_rules`·`ai_content_corrections`·`bot_request_dedup`·`system_setting`·그 외 전부 |
| ai-user orchestrator | `flyway_schema_history_aiuser` | `personas`·`persona_relationships`·`persona_seen_posts`·`persona_action_log`·`persona_daily_quota`·`persona_history_entries`·`persona_life_state`·`persona_fact_assertions`·`persona_semantic_capsules`·`persona_match_audits`·`post_analysis`·`ai_user_runtime`·`ai_thread_plans`·`ai_thread_plan_items`·`ai_human_interaction_inbox`·`ai_scheduled_posts`·`ai_scheduled_partner_answers`·`ai_post_interested_personas`·`llm_generation_gate`·`daily_planner_retry_log` |
| llm-ai-user | — | **없음** (DB 미접속, 2026-09) |

명시 예외: orchestrator는 `ai_user_outbox.status`를 UPDATE한다(`BackendOutboxConsumer`). 그 외 backend 소유 테이블은 orchestrator에서 SELECT만. `users`·`posts`·`post_comments` 쓰기는 `/api/internal/ai-user/*`·`/api/community/*` REST로만.

### AI-user 운영 테이블

| 테이블 | 역할 | PK |
|---|---|---|
| `personas` | AI-user 행동 주체 프로필 | VARCHAR(32) |
| `persona_relationships` | 페르소나 관계 그래프 | BIGINT auto |
| `persona_seen_posts` | 조회/행동 이력 캐시 | 복합 PK |
| `persona_action_log` | 행동 실행 로그 | BIGINT auto |
| `ai_user_runtime` | 일일 cap / actions_today | INT(1 row) |
| `persona_history_entries` | 글/댓글 재주입용 history | BIGINT auto |
| `persona_life_state` | casual streak / ongoing situation | VARCHAR(32) |
| `ai_user_outbox` | backend transaction에서 기록하는 AI-user lifecycle event | CHAR(36) UUID | V87, orchestrator 전달 보장 |
| `ai_llm_jobs` | provider/model snapshot과 제한 재시도를 기록하는 LLM job | BIGINT auto | V87, prompt/content 원문 미저장 |
| `ai_thread_plans` | 게시글 revision별 candidate plan | VARCHAR(36) UUID | AI-user Flyway V6가 소유 |
| `ai_thread_plan_items` | candidate와 due/lease/idempotency 실행 상태 | VARCHAR(36) UUID | AI-user Flyway V6가 소유. V8 `stance`/`source_example_id`, **V15 `human_author_id`**(human-reply 예산 범위), **V19 `stance` VARCHAR(64)** (자유 라벨; 구 16은 LLM 라벨 truncate로 persist 실패) |
| `ai_human_interaction_inbox` | 사람 댓글/대댓글의 30분 batch 입력 · attempt/error ledger | VARCHAR(36) UUID | source comment unique; V14 attempt_count/last_error_code/schema_version |
| `ai_post_interested_personas` | post별 human-reply 관심 persona pool | BIGINT auto | AI-user Flyway V13. loose refs, UNIQUE(post_id, persona_id) |
| `bot_request_dedup` | synthetic bot 게시 요청의 `Idempotency-Key`와 결과 target 매핑 | VARCHAR(160) | V88, timeout 재시도 중복 게시 방지 |
| `ai_user_generation_config` | AI 유저 생성 정책 싱글톤(id=1) — 일일 목표량·PLAN provider·**bundle_timeout_ms·nightly_*** | INT(1 row) | V70, backend 소유·orchestrator는 읽기 전용 미러. **V90** 레거시 삭제 + `provider_vote_like`. **V91** `hr_*`. **V100** 타임아웃·새벽 배치 슬롯 |
| `ai_provider_snapshot` | `nightly-ai-user-batch.sh`가 `provider_*`를 임시로 `CLAUDE`로 켜기 전 원래 값을 보관하는 싱글톤(id=1) — `restored_at IS NULL`이면 아직 원복 전 | INT(1 row) | **AI-user orchestrator Flyway V21이 소유**(backend 마이그레이션 아님). 스크립트 자체 복원 + orchestrator `NightlyProviderStaleReconciler`(매시 7분, 3h 유예)가 이 테이블로 원복 |


---

## 핵심 테이블 상세

### `users` (V1 + V2 + V11 + V13 + V17 + V20~V24)

| 컬럼 | 타입 | Flyway | 비고 |
|---|---|---|---|
| `id` | VARCHAR(32) PK | V1 | ULID-style |
| `email` | VARCHAR(255) | V1/V2 | nullable (소셜 가입 시) |
| `password_hash` | VARCHAR(255) | V1/V2 | nullable (소셜/게스트) |
| `nickname` | VARCHAR(100) | V1 | 필수 |
| `provider` | VARCHAR(50) | V2 | google/kakao/naver/null |
| `provider_id` | VARCHAR(255) | V2 | OAuth provider user id |
| `is_guest` | BIT(1) | V21 | 게스트 계정 여부 |
| `roles` | JSON | V1 | `["USER"]` 기본. 가능 값: USER/TESTER/ADMIN |
| `communication_style` | VARCHAR(50) | V1 | wave/mountain/flame/leaf/moon/star |
| `onboarding_completed_at` | DATETIME(6) | V21 | NULL이면 온보딩 미완료 |
| `mbti_type` | VARCHAR(8) | **V11** | 16유형 (선택, nullable) |
| `mbti_profile` | JSON | **V13** | 4축 비율 `{e_i,s_n,t_f,j_p}` 0~100 |
| `terms_agreed_at` | DATETIME(6) | **V17** | 이용약관 동의 시각 |
| `privacy_agreed_at` | DATETIME(6) | **V17** | 개인정보 처리방침 동의 시각 |
| `disclaimer_agreed_at` | DATETIME(6) | **V17** | 면책 고지 동의 시각 |
| `marketing_agreed_at` | DATETIME(6) | **V17** | 마케팅 수신 동의 (선택) |
| `must_change_password` | BOOLEAN | **V20** | 임시 비밀번호 강제 변경 플래그 |
| `tutorial_completed_at` | TIMESTAMP | **V24** | 30초 튜토리얼 완료 시각. NULL=미완료 |
| `acquisition_source` | VARCHAR(100) | (기존) | 유입 채널 first-touch (youtube/x/instagram). **2026-08-29까지 엔티티 매핑·기록 코드가 없어 전 행 NULL이었다** — `AcquisitionAttribution`이 `as_utm` 쿠키에서 채운다 |
| `acquisition_campaign` | VARCHAR(100) | (기존) | 유입 캠페인 (`story_{jobId}`). 사연 단위 성과 역추적 키 |
| `deleted_at` | TIMESTAMP(3) | V1 | 소프트 삭제 |
| `created_at`, `updated_at` | TIMESTAMP(3) | V1 | |

---

### `posts` (V48~V56, V85, V87, V89, V92, V94, **V97**, **V98**, **V99**, **V105**, **V106**, **V107**, **V108**; 검색 인덱스 → V93 `post_search_ngrams`)

| 컬럼 | 타입 | Flyway | 비고 |
|---|---|---|---|
| `id` | BIGINT auto PK | V48 | |
| `author_id` | VARCHAR(32) FK | V48 | 작성자 |
| `title` | VARCHAR(255) | V48 | 제목 |
| `promo_title` | VARCHAR(500) | **V92**, 상한 **V96** | **SNS 마스터 훅**(도발적). IG 패킹용 `\n` 허용. 원제 복제 아님. PLAN/`PromoTitleService` |
| `hook_emotion` | VARCHAR(16) | **V108** | 마스터 훅 감정. `shock\|anger\|tension\|sad\|hype` only. null=미생성/폴백 |
| `capture_split_after_line` | INT | **V94** (deprecated) | 구 단일 컷. 읽기 폴백만 |
| `capture_split_after_lines` | JSON | **V98** | X/IG 캡쳐 컷 배열(1-based, 각 장 마지막 블록; 마지막 장 제외). null=1장/휴리스틱 |
| `partner_capture_split_after_lines` | JSON | **V98** | 상대 본문 캡쳐 컷(동일 의미) |
| `content` | MEDIUMTEXT | V48 | 본문 (**30일 후 NULL**) |
| `relationship_type` | VARCHAR(32) | V48 | RelationType enum (couple/marriage/friend/family/parent_child) |
| `category` | JSON | V48 | `{major, middle, minor, customMinor?}` |
| `published` | BOOLEAN | V48 | 공개 여부 |
| `partner_token` | VARCHAR(64) | V54 | 투표 초대 링크 토큰 |
| `partner_user_id` | VARCHAR(32) FK | V54 | 초대 수락 사용자 |
| `three_way_partner_id` | VARCHAR(32) FK | V54 | 3자 중재 파트너 |
| `publish_mode` | VARCHAR(32) | V54 | runtime: `PUBLISH_NOW` \| `WAIT_FOR_PARTNER` (후자는 API 호환·동작=즉시 PUBLIC). **V97** 데이터 정리 |
| `vote_duration_hours` | INT | V54 | **legacy / unused (2026-08-11~)** — 시한부 투표 제거. API에서 ignore |
| `vote_close_at` | TIMESTAMP | V54~ | **legacy / unused (2026-08-11~)** — 신규 쓰기 중지. 공감 투표는 상시. 컬럼은 후속 drop 후보 |
| `expires_at` | TIMESTAMP(3) | V48 | 게시글 만료 시각 (선택) |
| `empathy_ratio` | DECIMAL(5,2) | V48 | 공감 비율 (0.0~1.0, 동적 계산) |
| `source_example_id` | BIGINT | **V85** | 원본 사례 예제 ID (nullable) |
| `source_community` | VARCHAR(64) | **V85** | 원본 커뮤니티명 (nullable) |
| `source_url` | VARCHAR(1024) | **V85** | 원본 URL (nullable) |
| `source_original_title` | VARCHAR(512) | **V85** | 원본 제목 (nullable) |
| `source_original_body` | LONGTEXT | **V85** | 원본 본문 (nullable) |
| `created_at`, `updated_at` | TIMESTAMP(3) | V48 | |
| `content_revision` | INT UNSIGNED | V87 | 내용 변경마다 증가. AI thread plan이 참조한 글 revision과 비교하는 optimistic revision |
| `created_by_admin` | BOOLEAN | **V89** | 관리자가 통합 콘텐츠관리 화면에서 수동 생성한 글 여부. 공개 API 미노출, 어드민 전용 표시(배지)용 |
| `metaphor_id` | VARCHAR(64) | **V99** | 대표(1순위) 메타포 일러스트 ID. `post_metaphors`에 랭크 0으로 중복 저장(하위호환). **영상 경로에서는 무시**(시봄이 shortlist로 대체, 컬럼 보존) |
| `sibom_candidates` | JSON | **V112** | 시봄이 캐릭터 이미지 id 숏리스트(≤12). 사연 본문 keyword 스코어(코드, LLM 없음). soft-fill 풀은 미저장. Spec: `docs/shared/marketing/70-policy/sibom-video-insertion.md` |
| `author_body_deleted_at` | TIMESTAMP(6) | **V107** | 작성자 본문 tombstone. 상대 ACTIVE면 제목·상대 유지; 양쪽 tombstone이면 `deleted_at` soft full-delete |
| `partner_body_deleted_at` | TIMESTAMP(6) | **V107** | 상대 본문 tombstone. 토큰 유지·재작성 가능 |

### `post_metaphors` (**V105**)

사연당 3~5개 메타포 랭크 목록(적합도 순). **레거시** — Shorts/Reels 영상 경로에서는 사용하지 않음(시봄이 `sibom_candidates`/`sibom_plan`으로 대체). DB·API는 하위호환용으로 보존.

| 컬럼 | 타입 | 비고 |
|---|---|---|
| `post_id` | VARCHAR(32) FK, PK | `posts.id`, `ON DELETE CASCADE` |
| `metaphor_id` | VARCHAR(64), PK | 메타포 일러스트 ID (예: `empty-chair`) |
| `rank` | INT | 0=대표(=`posts.metaphor_id`와 동기화), 1+ = 본문 삽입 순 |

인덱스: `PRIMARY(post_id, metaphor_id)`, `idx_pm_rank(rank)`. `Post.metaphorIds`(`@ElementCollection`, `@OrderColumn(name="rank")`)로 매핑, `MetaphorCatalog.sanitizeList`가 카탈로그 검증+dedup+최소 3개 패딩+최대 5개 cap 후 저장.

### `post_search_ngrams` (**V93**)

MariaDB는 MySQL `FULLTEXT … WITH PARSER ngram` 미지원. 광장 검색용 문자 바이그램을 BTREE로 유지.

| 컬럼 | 타입 | 비고 |
|---|---|---|
| `post_id` | VARCHAR(32) PK | posts.id |
| `gram` | VARCHAR(8) PK | utf8mb4_bin 바이그램 (제목+본문≤4k자에서 추출) |

인덱스: `PRIMARY(post_id, gram)`, `idx_post_search_ngrams_gram(gram)`. 게시/본문수정 시 재색인, 기동 시 미적재분 백필(`againspring.search.ngram-backfill-on-startup`).

---

### `post_comments` (V50, V87, V89)

| 컬럼 | 타입 | 비고 |
|---|---|---|
| `id` | BIGINT auto PK | |
| `post_id` | BIGINT FK | posts ON DELETE CASCADE |
| `author_id` | VARCHAR(32) FK | users |
| `parent_id` | BIGINT FK | NULL이면 최상위 댓글, 값이면 대댓글 |
| `content` | MEDIUMTEXT | **30일 후 NULL** |
| `is_deleted` | BOOLEAN | 논리적 삭제 플래그 |
| `content_revision` | INT UNSIGNED | 댓글/대댓글 내용 변경마다 증가. 사람 interaction inbox의 stale 처리 기준 |
| `created_by_admin` | BOOLEAN | **V89** 관리자 수동 생성 여부. 공개 API 미노출 |
| `created_at`, `updated_at` | TIMESTAMP(3) | |

---

### `vote_options` (V49)

| 컬럼 | 타입 | 비고 |
|---|---|---|
| `id` | BIGINT auto PK | |
| `post_id` | BIGINT FK | posts |
| `label` | VARCHAR(100) | "공감하는 사람", "상대방 입장 이해" 등 |
| `display_order` | INT | 표시 순서 |

---

### `votes` (V49)

| 컬럼 | 타입 | 비고 |
|---|---|---|
| `id` | BIGINT auto PK | |
| `post_id` | BIGINT FK | posts |
| `user_id` | VARCHAR(32) FK | users |
| `vote_option_id` | BIGINT FK | vote_options |
| `created_at` | TIMESTAMP(3) | |

---

### `community_reports` (V52)

| 컬럼 | 타입 | 비고 |
|---|---|---|
| `id` | BIGINT auto PK | |
| `post_id` | BIGINT FK | posts (nullable) |
| `comment_id` | BIGINT FK | post_comments (nullable) |
| `reporter_id` | VARCHAR(32) FK | users |
| `reason` | VARCHAR(100) | 신고 사유 |
| `status` | VARCHAR(20) | pending / reviewed / approved / rejected |
| `created_at` | TIMESTAMP(3) | |

---

### `notifications` (V53)

| 컬럼 | 타입 | 비고 |
|---|---|---|
| `id` | BIGINT auto PK | |
| `user_id` | VARCHAR(32) FK | users |
| `type` | VARCHAR(32) | comment / like / report 등 |
| `ref_id` | BIGINT | 참조 엔티티 ID (post/comment) |
| `is_read` | BOOLEAN | 읽음 여부 |
| `created_at` | TIMESTAMP(3) | |

읽은 알림은 30일 후 자동 삭제 (retention).

---

### `ai_content_corrections` (V68, V74, V86)

| 컬럼 | 타입 | Flyway | 비고 |
|---|---|---|---|
| `id` | BIGINT auto PK | V68 | |
| `target_type` | VARCHAR(16) | V68 | POST \| COMMENT |
| `target_id` | VARCHAR(64) | V68 | 게시글/댓글 ID (문자열화) |
| `persona_id` | VARCHAR(32) FK | V68 | users.id (AI 페르소나) |
| `category` | VARCHAR(50) | V68 | 글 카테고리 (nullable, 예제뱅크 환류 시 사용) |
| `original_text` | LONGTEXT | V68 | 첨삭 전 본문 |
| `corrected_text` | LONGTEXT | V68 | 관리자 수정본 |
| `persona_caution` | TEXT | V68 | 확정된 페르소나 주의사항 (nullable) |
| `admin_id` | VARCHAR(32) FK | V68 | 처리한 관리자 users.id |
| `applied_live` | BIT(1) | V68 | 라이브 글 교체 완료 여부 |
| `pushed_to_bank` | BIT(1) | V68 | 예제뱅크 환류 여부 |
| `source_original_text` | LONGTEXT | **V86** | 원본 비교 시 원본 본문 (nullable) |
| `created_at` | TIMESTAMP(3) | V68 | |

---

### `ai_global_rules` (V68)

| 컬럼 | 타입 | 비고 |
|---|---|---|
| `id` | BIGINT auto PK | |
| `rule_text` | VARCHAR(500) | 규칙 텍스트 (예: "~하지 말 것" 형식) |
| `scope` | VARCHAR(16) | POST \| COMMENT \| ALL \| RECONSTRUCTION |
| `source_correction_id` | BIGINT FK | ai_content_corrections.id (nullable, 수동 추가 시 NULL) |
| `active` | BIT(1) | 활성화 여부 |
| `created_by` | VARCHAR(32) FK | 생성한 관리자 users.id |
| `created_at` | TIMESTAMP(3) | |

### `persona_history_entries` (AI-user orchestrator V5)

| 컬럼 | 타입 | 비고 |
|---|---|---|
| `id` | BIGINT auto PK | |
| `persona_id` | VARCHAR(32) FK | personas.id |
| `entry_type` | VARCHAR(16) | `POST` \| `COMMENT` |
| `target_post_id` | VARCHAR(32) | backend posts.id 문자열 |
| `category` | VARCHAR(32) | 글 history일 때 광장 카테고리 |
| `content_hash` | CHAR(64) | legacy import / 중복 방지 |
| `content` | LONGTEXT | 실제 본문 |
| `created_at` | DATETIME(3) | 생성 시각 |

### `persona_life_state` (AI-user orchestrator V5)

| 컬럼 | 타입 | 비고 |
|---|---|---|
| `persona_id` | VARCHAR(32) PK/FK | personas.id |
| `casual_streak` | INT | 연속 CASUAL 글 수 |
| `ongoing_situation` | VARCHAR(255) | 진행 중 상황 요약 |
| `updated_at` | DATETIME(3) | 마지막 갱신 시각 |

---

### `encrypted_secret` (**V101**)

비마케팅 앱 시크릿 보관. 마스터키는 env `AS_SECRET_MASTER_KEY`만 (DB에 저장 금지).

| 컬럼 | 타입 | 설명 |
|---|---|---|
| `secret_key` | VARCHAR(128) PK | 논리 키 (`jwt.secret`, `github.pat.<user>` 등) |
| `enc_blob` | TEXT | Base64(`iv \|\| ciphertext \|\| gcm_tag`) — `AesGcmCipher` |
| `updated_at` | TIMESTAMP(3) | 자동 갱신 |

기동 로더: `EncryptedSecretEnvironmentPostProcessor`. 시딩: `scripts/seed_encrypted_secrets_from_env.py`. GitHub PAT는 `scripts/git-credential-as-vault`.

### `visit_events` (**V120** 유입 계측 확장)

방문 1건 = 1행. `PublicVisitController`가 저장하고 `AcquisitionFunnelService`가 집계한다.

| 컬럼 | 타입 | Flyway | 비고 |
|---|---|---|---|
| `id` | BIGINT PK | (기존) | auto |
| `occurred_at` | TIMESTAMP | (기존) | 방문 시각 |
| `path` | VARCHAR(500) | (기존) | 쿼리스트링 제외 경로 |
| `utm_source/medium/campaign/content` | VARCHAR(100) | (기존) | **2026-08-29까지 FE가 snake_case로 전송해 전량 유실됐다** (DTO는 camelCase). `visits.ts` 참조 |
| `referrer` | VARCHAR(500) | (기존) | `document.referrer` |
| `session_key` | VARCHAR(64) | (기존) | sessionStorage 단위. 같은 이유로 100% NULL이었음 |
| `visitor_key` | VARCHAR(64) | **V120** | 1년 쿠키(`as_vid`). 고유 방문자·재방문 |
| `user_agent` | VARCHAR(300) | **V120** | 봇 판정 근거 보존 — 규칙 변경 시 재분류용 |
| `is_bot` | TINYINT(1) | **V120** | `VisitorClassifier` 판정. **집계는 항상 `is_bot=0` 필터** |
| `visitor_class` | VARCHAR(32) NULL | **V130** | 방문자 분류(`VisitorClass`: HUMAN_KR/HUMAN_OVERSEAS/HUMAN_UNKNOWN_GEO/BOT_SELF/BOT_SCANNER/BOT_CRAWLER/BOT_SOCIAL_PREVIEW/BOT_AUTOMATION/SUSPECT_SCANNER_PROXY/UNKNOWN_LEGACY). `is_bot`은 이 값의 파생(HUMAN_*·UNKNOWN_LEGACY=0, 나머지=1). VARCHAR — ENUM 아님. **V134**: 쌍둥이 자동 접속·유입 출처 모순 행을 국가와 무관하게 SUSPECT_SCANNER_PROXY로 백필 |
| `class_reason` | VARCHAR(80) NULL | **V130** | 분류 근거(`ua:<토큰>`, `geo:KR`, `scanner<=10s:campaign,no-referrer,overseas`, `twin<=3s:campaign+path,new-key,desktop`, `utm-ref-mismatch:youtube+t.co,new-key,desktop`, 백필=`bf:*`) |
| `country` | VARCHAR(8) | **V120** | `CF-IPCountry` 헤더 |
| `device_type` | VARCHAR(16) | **V120** | mobile/tablet/desktop/unknown |
| `user_id` | VARCHAR(32) | **V120** | 로그인·게스트 상태면 기록 (방문→투표→가입 연결) |

인덱스: `visitor_key` · `(is_bot, occurred_at)` · `(utm_source, occurred_at)` · `(visitor_class, occurred_at)`(V130, 스캐너 근접 조회) · users `(acquisition_source, created_at)`

### `post_views` (**V134** 조회자 분류)

사연 조회 1건 = 1행(unique `(post_id, device_id)`). `ViewService`가 저장하고 `SyntheticViewReconcileService`가 합성 조회를 넣는다.

| 컬럼 | 타입 | Flyway | 비고 |
|---|---|---|---|
| `id` | BIGINT PK | V58 | auto |
| `post_id` | VARCHAR(32) | V58 | |
| `device_id` | VARCHAR(64) | V58 | 브라우저 UUID. 합성 조회는 `synthetic-<postId>-<seq>` |
| `viewed_at` | TIMESTAMP(3) | V58 | |
| `viewer_class` | VARCHAR(32) NULL | **V134** | 조회자 분류. 값은 `VisitorClass` 이름과 같다(VARCHAR — ENUM 아님). 조회 요청의 UA·국가로 기록 시점에 정하고, 쌍둥이 접속의 조회는 `VisitReclassifyService`가 SUSPECT_SCANNER_PROXY로 바꾼다. NULL = 분류하지 못한 행(합성 조회 · 방문 계측 이전 조회 · 짝이 되는 방문 행이 없는 조회). **실조회 = `viewer_class LIKE 'HUMAN%'`**. `posts.view_count`와 불변식은 그대로 |

`system_setting` 키(V134에서 시드하지 않음, 없으면 제외 없음): `acquisition.operator_visitor_keys` · `acquisition.operator_user_ids` — 퍼널 `realVisitors`에서 뺄 운영자 목록. 규칙: `docs/shared/marketing/40-data/acquisition-measurement.md` §2.6

---

### `marketing_holding_exclusion` (**V121**)

`MarketingHoldingContentGuard`가 홀딩 풀 적재에서 후보를 걸러낼 때 사유를 남긴다.
2026-08-29 X 상위 노출 5건 중 2건이 갈등 사연이 아니었던 데서 출발했다
("덕혜옹주…고종 독살", "여초회사 1년 근무자가 쓰는 장단점").

| 컬럼 | 타입 | 비고 |
|---|---|---|
| `post_id` | VARCHAR(32) PK | posts.id. post당 1행 — 최초 감지 사유만 유지 |
| `reason` | VARCHAR(64) | `YEAR_TRIVIA_PATTERN` · `PROS_CONS_LISTICLE` |
| `detected_at` | TIMESTAMP(3) | 최초 감지 시각 |

제외는 삭제가 아니다. 오탐이 미탐보다 비싸므로 판정은 의도적으로 좁고, 걸린 글이
여기 남아야 나중에 오탐을 SELECT로 검증하고 되돌릴 수 있다.

---

### `marketing_holding` (**V102**)

사연당 1행 대기 보드. T+24h 전 초안·점수/순위 스냅샷 · soft-reserve 핀 · 확정(`COMMITTED`)/탈락(`DROPPED`).  
런타임: `MarketingHoldingService` · `MarketingHoldingCommitService` · Admin `/api/admin/marketing/holding*` · `/completed*`.

| 컬럼 | 타입 | 설명 |
|---|---|---|
| `post_id` | VARCHAR(32) PK FK→posts | 사연 |
| `status` | VARCHAR(20) | `IN_POOL` \| `PINNED` \| `OUT_OF_CUT` \| `COMMITTED` \| `DROPPED` |
| `pin_format` | VARCHAR(10) NULL | `VIDEO` \| `TEXT` (PINNED일 때 soft-reserve 포맷) |
| `draft_json` | JSON NULL | BriefDto형 마케팅 초안 |
| `score_snapshot` | DOUBLE NULL | 마지막 가중 점수 |
| `rank_snapshot` | INT NULL | 마지막 투영 순위 |
| `platform_rank_snapshot` | JSON NULL | T+24h 자동 선정 때 실제 선택된 플랫폼별 1-based 순위 (`{"youtube_shorts":1}`); 핀/강제 확정은 빈 값 |
| `locked_at` | TIMESTAMP(3) NULL | COMMITTED 시 잠금 (이후 draft 읽기 전용) |
| `created_at` / `updated_at` | TIMESTAMP(3) | |

### `feedbacks` (V16)

| 컬럼 | 타입 | 비고 |
|---|---|---|
| `id` | BIGINT auto PK | |
| `user_id` | VARCHAR(32) FK | nullable (익명 제출) |
| `post_id` | BIGINT FK | nullable (세션 연동) |
| `category` | VARCHAR(50) | praise / bug / suggestion / other / crisis |
| `content` | TEXT | 피드백 본문 (최소 10자) |
| `contact_consent` | BOOLEAN | 연락 동의 여부 |
| `contact_email` | VARCHAR(255) | consent=true 시만 저장 |
| `page_url` | VARCHAR(500) | nullable |
| `user_agent` | VARCHAR(500) | nullable |
| `status` | VARCHAR(20) | pending / reviewed / resolved |
| `created_at`, `updated_at` | DATETIME(6) | |

---

## 마이그레이션 요약 (V1~V90 + AI-user V1~V14)

| 범위 | 설명 |
|---|---|
| **V1~V27** | 구 중재 모델 (sessions, turns, messages, reports) |
| **V28~V39** | 마케팅 테이블 (V15+ dev 전용) |
| **V40~V47** | (미사용) |
| **V48~V55** | 광장형 신규 (posts, votes, comments, notifications 등) |
| **V56** | **DROP TABLE sessions, turns, messages, reports** |
| **V57~V67** | 마케팅 기능 확장 (ASM 이관 관련) |
| **V68~V74** | AI 첨삭 학습 시스템 (corrections, global_rules) |
| **V75~V76** | 마케팅 ENUM 정규화 |
| **V77~V84** | (마케팅/운영 기능) |
| **V85** | posts 테이블에 원본 비교 컬럼 추가 (source_example_id, source_community, source_url, source_original_title, source_original_body) |
| **V86** | ai_content_corrections 테이블에 source_original_text 컬럼 추가 |
| **V87** | `posts`/`post_comments` content revision, backend `ai_user_outbox`, `ai_llm_jobs`, PLAN 운영 config 추가 |
| **V88** | `bot_request_dedup` 추가. synthetic 봇 글/댓글의 내부 멱등성 보장 |
| **V89** | `posts`/`post_comments`에 `created_by_admin` 추가. 관리자 콘텐츠관리 통합테이블 수동 생성 표시용 |
| **V90** | `ai_user_generation_config`에서 레거시 스케줄러 필드(scheduler_mode/backend_post·comment·reply/prompt_caching/daily_token_budget) 삭제, `provider_vote_like` 추가 — AI 생성관제 PLAN 모드 일원화 |
| **AI-user V1~V4** | personas / relationships / runtime / action log / seen posts |
| **AI-user V5** | `persona_history_entries`, `persona_life_state` 추가 (legacy file history DB 이관) |
| **AI-user V6** | `ai_thread_plans`, `ai_thread_plan_items`, `ai_human_interaction_inbox` 추가 (별도 Flyway history) |
| **AI-user V7~V12** | scheduled posts · stance · persona history/facts/capsules · match audits |
| **AI-user V13** | `ai_post_interested_personas` — post별 관심 persona pool (PLAN_CAST seed at READY; MATCHER/MANUAL later) |
| **AI-user V14** | `ai_human_interaction_inbox`에 `attempt_count` · `last_error_code` · `schema_version` (자동 재시도 원장) |
| **AI-user V15** | `ai_thread_plan_items.human_author_id` — human-reply 예산을 (post, human) 대화 단위로 분리. 없으면 한 게시글의 첫 사용자가 3×5=15 예산을 독점 |
| **AI-user V19** | `ai_thread_plan_items.stance` VARCHAR(16)→**64** — LLM 자유 라벨(`concerned_supportive` 등) STRICT insert 실패 방지 |
| **V91** | `ai_user_generation_config`에 `hr_*` 7컬럼 — 댓글 생성량 설정(SSOT: `/admin/ai-user`). 대화 총상한은 저장하지 않고 `hr_distinct_personas_max × hr_replies_per_persona_max` 파생 |
| **V93** | `post_search_ngrams` — 광장 검색용 문자 바이그램 (MariaDB ngram FULLTEXT 대체) |
| **V94** | `posts.capture_split_after_line` — X/IG 캡쳐 전반부 끝 개행 블록(1-based) |
| **V97** | `WAIT_FOR_PARTNER` private-until-partner 폐기 데이터 정리: `PRIVATE + WAIT_FOR_PARTNER` 중 `created_at` >30일 → `deleted_at` soft-delete; 나머지 → `PUBLIC` (+ 당시 `vote_close_at` 보정; **이후 시한부 투표 제거로 미사용**) |
| **V98** | `posts.capture_split_after_lines` / `partner_capture_split_after_lines` JSON — N장 캡쳐 컷 |
| **V100** | `ai_user_generation_config`에 `bundle_timeout_ms`·`nightly_paired_share`·`nightly_slot_*` — 구조화 LLM 타임아웃·새벽 배치 슬롯/양면 비율 (SSOT: `/admin/ai-user`, 저장 즉시 반영) |
| **V101** | `encrypted_secret` — 앱 시크릿 AES-GCM vault (마케팅 자격증명 제외) |
| **V102** | `marketing_holding` — 24h 대기 보드 (초안·핀 soft-reserve·점수/순위 스냅샷·COMMITTED/DROPPED) |
| **V104** | `marketing_job.requested_by` VARCHAR(32)→128 — 강제 배포 `admin:force:`+JWT UUID(≈48) 저장 |
| **V106** | AI jury 제거 — `DROP TABLE jurors`, `posts.juror_count` 컬럼 삭제 |
| **V107** | `posts.author_body_deleted_at` / `partner_body_deleted_at` — 쪽별 본문 tombstone (상대 초대 소유권·삭제) |
| **V108** | `posts.hook_emotion` VARCHAR(16) — SNS 마스터 훅 감정(`shock\|anger\|tension\|sad\|hype`). `promo_title`=도발적 마스터 훅(원제 복제 아님) |
| **V109** | `system_setting` 시드 — Phase 2 플랫폼별 cap(`marketing.cap.*` 기본 3) + score weights(`marketing.score.weights.{platform}.*`, plan §3). legacy text/video cap은 fallback |
| **V110** | `marketing_publication_stats` — 발행 후 플랫폼 통계 스냅샷(`job_id`,`post_id`,`platform`,`metrics_json`,partial). SSOT=AS; 수집기는 ASM. `system_setting` `marketing.score.auto_adjust` 기본 `false` |
| **V111** | `marketing_stats_event` — 통계 탭 append-only 이벤트(`event_type`,`platform`,`payload_json`,`created_at`). 타입: `COLLECT_*` · `PROPOSE` · `APPLY` · `SHADOW_TOGGLE` |
| **V112** | `posts.sibom_candidates` JSON — 시봄이 이미지 id 숏리스트(≤12). 본문 keyword 스코어(코드). soft-fill 미저장 |
| **V115** | `marketing_job.failure_code`, `generation_diagnostics` JSON, `actual_duration_ms`, `retry_of_job_id`, `generation_attempt` — 영상 품질 실패 원인·실제 길이·재생성 계보. 진단에는 원 프롬프트/LLM 원출력을 저장하지 않음 |
| **V116** | `marketing_job.failure_stage`, `retryable`, `error_summary` — ASM/WaggleBot의 구조화 실패 단계·재시도 가능 여부·정제된 운영자 요약 |
| **V114** | `marketing_holding.platform_rank_snapshot` JSON — T+24h 자동 선정의 실제 플랫폼별 순위 잠금 |
| **V117** | `marketing_job.scheduled_publish_at` **NOT NULL** 승격(2026-08-15) — 슬롯 조회 실패 시 폴백 로직으로 항상 값을 채우도록 코드가 먼저 바뀐 뒤 승격. 잔여 NULL 행은 `created_at`으로 백필 |
| **V119** | `marketing_generation_trace` — 영상 변형 단계에서 LLM 호출·시봄이 선택 이력 저장(프롬프트·응답·가드 로그 포함). **사연 본문은 30일 후 NULL이지만 trace에 영구 보관** |
| **V130** | `visit_events.visitor_class`·`class_reason` 추가 + 과거 행 멱등 백필(`visitor_class IS NULL`만). UA 규칙은 `VisitorClassifier`와 동일한 SQL 사본, SUSPECT_SCANNER_PROXY는 자기조인. 백필 구간은 `VisitorClassBackfillIT`가 그대로 실행 |
| **V131** | `x_follow_account`(팔로우한 계정별 팔로우 시각·출처·맞팔·팔로워 수·상대의 마지막 반응·언팔 기록, handle unique) + `x_follow_event`(IN/OUT 교환 로그, unique `(handle,direction,kind,occurred_at)`). 7일 무반응 대형 계정 새벽 정리용 — 정책: `justant-bot-x-ops.md` |
| **V133** | 포맷 실험 재설계. `marketing_publication_outcome.excluded` TINYINT(1) NOT NULL DEFAULT 0 · `exclude_reason` VARCHAR(32) NULL(`TEST_RETRY`\|`MANUAL_ARM`) — 통계에서 빼는 표본 표시(행은 남김). 기존 행 표시: 자동 게시 잡인데 재시도 원본이 자동 게시가 아닌 것(`TEST_RETRY`, 2026-11-21 오게시 7행), arm이 있는데 자동 게시가 아닌 것(`MANUAL_ARM`). `marketing_format_arm`의 `dilemma`·`reaction_reveal`을 `enabled=0`으로(끄기만 함). `system_setting` 3키 `marketing.experiment.allocation_mode=balanced`·`target_outcomes_per_arm=30`·`epoch`=적용 시각(UTC ISO-8601). 배정·판정 규칙: `docs/_active/marketing-breakout-loop.md` §2.7~§2.9 |
| **V135** | 게시 관문. `marketing_job.test_job` TINYINT(1) NOT NULL DEFAULT 0(1=테스트·렌더 전용, 어떤 경로로도 게시 금지) · `publish_requested_at` DATETIME(6) NULL(+인덱스, AS가 ASM publish/republish를 요청한 마지막 시각 — 플랫폼별 burst 상한 계산). 백필: 미게시 `auto_publish=0` 잡, `requested_by='preview-batch'` 잡과 그 직계 재시도 자식(2026-11-21 YouTube 실게시 7건 #4117~4121·#4138·#4139 포함) → `test_job=1`. V133·V134(다른 작업 트랙) 다음에 적용해야 한다. 정책: `docs/shared/marketing/10-context.md` |
| **V132** | 마케팅 반응 루프·포맷 실험. `marketing_job.format_arm` VARCHAR(32) NULL(+인덱스, NULL=실험 미적용) · `marketing_format_arm`(5행 시드: `baseline`만 `enabled=1`, `short_reveal`·`dilemma`·`kinetic_reveal`·`reaction_reveal`은 0) · `marketing_publication_outcome`(unique `(job_id, platform)`, `status` `SCORED`\|`MISSING`, `primary_metric`·`engagement`·`view_ratio`·`eng_ratio`·`reward`·`breakout`, 채점 당시 `format_arm`·`category`·`hook_emotion` 복사) · `marketing_account_stats`(unique `(platform, collected_on)`, `followers`, `extra_json`) · `system_setting` 3키 `marketing.experiment.enabled=false`·`topic_bias_enabled=false`·`min_samples=8`. 점수 공식·배정 규칙: `docs/shared/marketing/10-context.md` |
| **V134** | 실사람 방문 지표 보정. `post_views.viewer_class` VARCHAR(32) NULL 추가 + 멱등 백필 3단계: ① 쌍둥이 자동 접속(path·`utm_campaign`·referrer가 같고 `visitor_key`가 다른 데스크톱 두 행이 3초 안, 둘 다 그 키의 첫 행) → `SUSPECT_SCANNER_PROXY` ② `utm_source=youtube` + referrer `t.co` 데스크톱 첫 행 → `SUSPECT_SCANNER_PROXY` ③ 합성이 아닌 `post_views` 행에 같은 사연 경로의 5초 안 방문 행 분류를 붙임(사람 방문이 있으면 사람 우선, 짝이 없으면 NULL). prod 실측 재분류: 방문 334행(쌍둥이 328 + 모순만 6). 규칙 SSOT는 `VisitorClassifier`·`VisitReclassifyService`, 백필 구간은 `VisitorTwinBackfillIT`가 그대로 실행. 번호 V133은 포맷 실험 재설계 마이그레이션 몫이다 |
| **V136** | X 원글 지표. `x_ops_action.link_tweet_id` VARCHAR(64) NULL · `link_placement` VARCHAR(16) NULL(`REPLY`\|`PROFILE`, 기존 행 NULL — 백필 없음) · `x_original_post_stats`(원글별 지표 스냅샷, append-only, 인덱스 `(action_id, collected_at)`·`(collected_at)`). 시드 없음 — `marketing.x.original_link_placement`·`marketing.x.original_stats_enabled`는 행이 없으면 코드 기본값(`reply`·`false` — 원글 지표 수집은 기본 꺼짐) |
| **V129** | `marketing_job.hook_rule` VARCHAR(16) NULL — 훅 프롬프트 규칙 버전 태그(NULL=v1). 테스트 탭 배지·필터, `scripts/marketing_ab_report.py` 코호트 분리용 |

### `marketing_generation_trace` (**V119**)

Video variant 및 promo title 생성 시 LLM 프롬프트·응답·시봄이 가드 로직을 감사·디버깅 목적으로 저장.
Phase 1 = VIDEO_VARIANT 스테이지(instagram_reels/youtube_shorts). Phase 2+ 향후 PROMO_TITLE, WaggleBot 이펙트음 확장 예정.

**데이터 보존 정책**: 사연 `posts.content`는 30일 후 NULL 처리되지만, 이 테이블의 `llm_prompt`에 본문이 포함되어 있어 사실상 **사연 본문은 영구 보관된다**. 오너(마케팅팀)가 LLM 호출 원문 추적을 목적으로 명시적으로 이를 선택했으므로 의도된 동작이다. 민감한 콘텐츠 관리 필요 시 별도 보존 정책 재검토.

| 컬럼 | 타입 | 설명 |
|---|---|---|
| `id` | BIGINT auto PK | |
| `job_id` | BIGINT FK | marketing_job.id, ON DELETE CASCADE |
| `post_id` | VARCHAR(32) FK | posts.id |
| `platform` | VARCHAR(32) NOT NULL | `instagram_reels` \| `youtube_shorts` |
| `stage` | VARCHAR(32) NOT NULL | `VIDEO_VARIANT` \| `PROMO_TITLE` (향후) |
| `render_profile` | VARCHAR(64) | 마케팅 렌더 프로필 (`marketing_fast`, `marketing_v2`, `marketing_hook_a/b/c`) |
| `llm_model` | VARCHAR(64) | `claude-haiku-4-5-20251001` 등. 재시도 후 폴백 모델명 가능 |
| `llm_prompt` | LONGTEXT | LLM 호출 시 전송된 완전 프롬프트(**사연 본문 포함, 영구 보관**) |
| `llm_response` | LONGTEXT | LLM 응답 원문 (파싱 전) |
| `llm_attempt` | INT | 시도 번호 (1기반, 재시도 후 증가) |
| `llm_result` | VARCHAR(64) | 결과 코드 (`OK`, `PARSE_ERROR`, `TRUNCATED_JSON`, `LLM_ERROR`, `TIMEOUT` 등) |
| `llm_duration_ms` | BIGINT | LLM 호출 소요 시간 (밀리초) |
| `final_hook` | VARCHAR(1000) | 최종 hook 문구 (TTS 마지막 가드 통과 후) |
| `final_script` | LONGTEXT | 최종 영상 대본 (TTS 입력) |
| `sibom_scores` | JSON | 시봄이 후보 점수 리스트 — `ScoredCandidate[]`: `{id, score, matchedKeywords, matchedTriggers}` |
| `sibom_plan_llm` | JSON | LLM 생성 원안 시봄이 플랜 — 가드 전 |
| `sibom_plan_final` | JSON | 가드 통과 후 최종 시봄이 플랜(렌더링 입력) |
| `sibom_guard_log` | JSON | 가드 실행 로그 — `GuardLogEntry[]`: `{action, imageId, reason}` |
| `created_at` | TIMESTAMP(3) | |

인덱스: `idx_mgt_job_id(job_id)`, `idx_mgt_platform_stage(platform, stage)`.

### `marketing_stats_event` (**V111**)

통계 탭 타임라인. 수집·테마 제안/확정·shadow 토글 이력을 append-only로 저장.  
런타임: `MarketingStatsEventService` · Admin `GET /api/admin/marketing/stats/events`.

| 컬럼 | 타입 | 설명 |
|---|---|---|
| `id` | BIGINT auto PK | |
| `event_type` | VARCHAR(32) NOT NULL | `COLLECT_STARTED` \| `COLLECT_COMPLETED` \| `COLLECT_FAILED` \| `PROPOSE` \| `APPLY` \| `SHADOW_TOGGLE` |
| `platform` | VARCHAR(32) NULL | 관련 채널 (`x_thread` 등) |
| `payload_json` | TEXT NULL | 요약 페이로드 |
| `created_at` | TIMESTAMP(3) | 인덱스 `idx_mse_created_at` |

### `x_ops_action` (성장 루프 원장)

ritual / inbound / outbound / original 작문·게시 결과. 어드민 REST 없음 — 일일·글당 cap·중복 답글·스쿱 사연 조회용 내부 원장.

| 컬럼 | 타입 | 설명 |
|---|---|---|
| `id` | BIGINT auto PK | |
| `kind` | VARCHAR | `RITUAL` \| `INBOUND` \| `OUTBOUND` \| `ORIGINAL` (**V126**) |
| `target_tweet_id` | VARCHAR | 답글 대상 트윗. 이미 처리했는지 조회 |
| `parent_tweet_id` | VARCHAR | 스레드 부모 (outbound 대댓글) |
| `our_post_tweet_id` | VARCHAR | 우리 글(inbound 글당 cap) |
| `posted_tweet_id` | VARCHAR | 우리가 게시한 트윗 ID (`POSTED`일 때) |
| `ref_post_id` | BIGINT NULL | ORIGINAL 스쿱 사연. `posts.id`는 VARCHAR(32)이라 숫자면 parse, 아니면 hash (**V126**). 다른 kind는 null |
| `target_author_handle` | VARCHAR(64) NULL | OUTBOUND 대상 트윗 작성자(소문자·@ 제거). V128 이전 행은 NULL (백필 대상) (**V128**) |
| `link_placement` | VARCHAR(16) NULL | ORIGINAL의 링크 위치. `REPLY`(자기답글 링크) \| `PROFILE`(링크 답글 없음). V136 이전 행은 NULL이며 집계는 `REPLY`로 읽는다 (**V136**) |
| `link_tweet_id` | VARCHAR(64) NULL | ORIGINAL의 링크 자기답글 트윗 ID. 답글 실패·`PROFILE`이면 NULL. V136 이전 행은 지표 수집 때 ASM이 찾아 채운다 (**V136**) |
| `body` | TEXT | 게시 본문 |
| `status` | VARCHAR | `POSTED` \| `SKIPPED` \| `FAILED` |
| `skip_reason` | VARCHAR(32) | `VIDEO` \| `UNSURE` \| `TOO_LONG` \| `LAUGH_SPAM` \| `ECHO` \| `SAFETY` \| `VISION_FAIL` \| `NO_VOICE` \| `LLM_ERROR` \| `CAP` \| `DISABLED` \| `DEV_LLM_OFF` \| `PUBLISH_FAILED` \| `ASM_ERROR` |
| `created_at` | TIMESTAMP | 일일 cap·글당 cap 집계 |

인덱스: `idx_xoa_kind_created(kind, created_at)` (일일 cap), `idx_xoa_target(target_tweet_id)` (중복 스킵), `idx_xoa_our_post_created(our_post_tweet_id, created_at)` (글당 inbound), `idx_xoa_ref_post(ref_post_id)` (**V126**, 기스쿱 제외), `idx_xoa_author_created(target_author_handle, created_at)` (**V128**, 계정별 분포·계정당 일일 상한).

ORIGINAL 행은 `target_tweet_id`=센티넬 `original:<HHmm>:<날짜>`, `parent_tweet_id`=스쿱한 사연 `posts.id`, `posted_tweet_id`=원글 트윗 ID다.

### `x_original_post_stats` (X 원글 지표 스냅샷) **V136**

X 원글(사연 스쿱)은 `marketing_job` 없이 `AsmClient.publishX`로 바로 게시돼 `marketing_publication_stats`(`job_id` NOT NULL FK)에 넣을 수 없다. 그래서 전용 표를 둔다. 수집 시도 1회 = 1행(append-only). 수집 `XOriginalPostStatsCollector`, 조회 `XOriginalPostReportService`. 정책: `docs/shared/marketing/70-policy/justant-bot-x-ops.md` §3.4.

| 컬럼 | 타입 | 설명 |
|---|---|---|
| `id` | BIGINT auto PK | |
| `action_id` | BIGINT | `x_ops_action.id` (kind=ORIGINAL). FK 없음 |
| `post_id` | VARCHAR(32) | 스쿱한 사연 `posts.id` |
| `tweet_id` | VARCHAR(64) | 원글 트윗 ID |
| `link_tweet_id` | VARCHAR(64) NULL | 링크 자기답글 트윗 ID |
| `collected_at` | TIMESTAMP(3) | ASM이 읽은 시각 |
| `metrics_json` | JSON | 원글: `impressions`·`views`·`likes`·`replies`·`reposts`·`profile_visits`·`engagements`·`detail_expands`·`link_clicks`. X가 안 보여 준 값은 `null`(0 아님) |
| `link_metrics_json` | JSON NULL | 링크 답글: `impressions`·`link_clicks` 등 같은 키. 링크 답글이 없으면 NULL |
| `partial` | BOOLEAN | 일부만 읽혔거나 오류가 있으면 true |
| `error_message` | VARCHAR(500) NULL | 원글 오류 + `link: <링크 답글 오류>` |
| `created_at` | TIMESTAMP(3) | |

인덱스: `idx_xops_action_collected(action_id, collected_at)` (원글별 최신 스냅샷), `idx_xops_collected(collected_at)`.

조회는 원글별로 스냅샷을 오래된 순으로 접어, **숫자가 있는 가장 최근 값**을 쓴다. 뒤에 쌓인 실패 스냅샷(`{}`)이 앞의 정상 값을 지우지 않는다.

### `x_follow_account` / `x_follow_event` (팔로잉 추적) **V131**

| 컬럼 | 설명 |
|---|---|
| `x_follow_account.handle` | lower, no @ — unique |
| `status` | FOLLOWING / UNFOLLOWED |
| `followed_at` · `followed_at_source` | 팔로우 시각 · LEDGER / ESTIMATED / FIRST_SEEN |
| `first_seen_at` · `last_seen_following_at` | 스냅샷 최초 관측 / 마지막 관측 |
| `follows_us` · `follows_us_since` · `verified` | 맞팔 여부 · 파란 딱지 |
| `follower_count` · `follower_count_checked_at` | 프로필 조회값(3일 캐시) |
| `last_inbound_interaction_at` | 상대가 우리에게 한 마지막 좋아요·리포스트·답글 |
| `unfollowed_at` · `unfollow_reason` | 언팔 기록(`NO_ACTION_7D`) |
| `x_follow_event` | `handle`·`direction`(IN/OUT)·`kind`(FOLLOW/UNFOLLOW/FOLLOW_BACK/LIKE/REPOST/REPLY)·`tweet_id`·`occurred_at` |

### `x_target_account` (선댓글 대상 계정 집계) **V128**

계정(핸들)별 후보 노출·게시 누계. `XOpsActionLedger`의 네이티브 upsert로만 갱신.

| 컬럼 | 타입 | 설명 |
|---|---|---|
| `handle` | VARCHAR(64) PK | 소문자·@ 제거 |
| `first_seen_at` / `last_seen_at` | TIMESTAMP(3) | 후보 틱에 처음/마지막으로 등장 |
| `seen_count` | INT | 선댓글 후보 틱에 등장한 횟수(팔로잉 풀 크기·노출 대비 게시 비율) |
| `posted_count` | INT | 선댓글 POSTED 누계 |
| `last_posted_at` | TIMESTAMP(3) NULL | 마지막 게시 |

### `x_comment_trace` (댓글 입력·결과) **V127**

선댓글·대댓글 작문 시도 1회 = 1행. 모델을 호출하지 않은 스킵(영상, 수신 안전 필터, cap)은 없다. 어드민 REST 없음. 런타임 `XCommentTraceRecorder`. 상세 [`justant-bot-x-ops.md`](../shared/marketing/70-policy/justant-bot-x-ops.md) §3.5.

| 컬럼 | 타입 | 설명 |
|---|---|---|
| `id` | BIGINT auto PK | |
| `action_id` | BIGINT NULL | `x_ops_action.id`. FK 없음 |
| `kind` | VARCHAR(16) | `OUTBOUND` \| `INBOUND` |
| `target_tweet_id` | VARCHAR(64) | 답글 대상 |
| `target_author_handle` | VARCHAR(64) NULL | OUTBOUND 대상 작성자 (**V128**) |
| `model` | VARCHAR(64) | 그 호출 모델. 기본 `claude-sonnet-5-5` |
| `effort` | VARCHAR(16) | CLI effort. 기본 `low` |
| `input_text` | MEDIUMTEXT | 대상 트윗 또는 받은 댓글 |
| `context_text` | MEDIUMTEXT | 다른 사람 댓글 또는 부모 맥락 |
| `llm_prompt` | LONGTEXT | 모델 입력. 사진 바이트 없음 |
| `llm_response` | LONGTEXT | 파싱 전 출력 |
| `body` | TEXT | 파싱된 댓글. 가드 거절이어도 보존 |
| `has_photo` | TINYINT(1) | 사진이 호출에 붙었는지 |
| `status` | VARCHAR(16) | `POSTED` \| `SKIPPED` \| `FAILED` |
| `skip_reason` | VARCHAR(32) | 원장과 같은 사유 |
| `posted_tweet_id` | VARCHAR(64) | 게시한 댓글 id |
| `created_at` | TIMESTAMP(3) | |

인덱스: `idx_xct_kind_created(kind, created_at)`, `idx_xct_status_created(status, created_at)`, `idx_xct_target(target_tweet_id)`, `idx_xct_action(action_id)`.

### `x_persona_example` (Justant-Bot 말투 코퍼스) **V123** · **V124** · **V125**

운영자가 X에서 직접 단 댓글·인용·원글 gold. 파이프·학습 상세 [`justant-bot-x-ops.md`](../shared/marketing/70-policy/justant-bot-x-ops.md). `source=TIMELINE`은 새벽 FxTwitter 수집 — `replying_to_status` + `fetchStatus`로 부모 `post_text`를 채움(실패 시 null). `source=TIMELINE_POST`는 운영자 원글(리추얼·자동 원글 `posted_tweet_id`는 `ALL_KINDS`로 제외). Justant-Bot이 올린 id는 gold에서 제외. 최근 3일 POSTED 선댓글·대댓글이 타임라인에 없으면 `DELETED_AUTO`. Telegram 드릴(`DRILL`)은 V124에서 삭제. `tweet_id` unique.

| 컬럼 | 타입 | 설명 |
|---|---|---|
| `id` | BIGINT auto PK | |
| `source` | VARCHAR(16) | `TIMELINE` \| `TIMELINE_POST` \| `DELETED_AUTO` (`DRILL` 잔존 enum만) |
| `tweet_id` | VARCHAR(64) UNIQUE | 우리 댓글·원글 status id |
| `post_text` | TEXT | TIMELINE=부모/인용 상황(null 가능). TIMELINE_POST=null. DELETED_AUTO=대상 트윗 id |
| `has_photo` | TINYINT(1) | TIMELINE=부모 사진. TIMELINE_POST=자기 미디어 |
| `operator_body` | TEXT | gold=운영자 본문. DELETED_AUTO=지운 자동댓글 본문 |
| `created_at` | TIMESTAMP(3) | |

인덱스: `uk_xpe_tweet(tweet_id)`, `idx_xpe_source_created(source, created_at)`.

### `x_persona_eval` (held-out 재현 채점) **V125**

새벽 학습 말미 shadow eval. 사진 상황 제외, run당 캡 10. 28일 overall 평균·삭제율·95% 게이트 산출. 상세 [`justant-bot-x-ops.md`](../shared/marketing/70-policy/justant-bot-x-ops.md) §5.4.

| 컬럼 | 타입 | 설명 |
|---|---|---|
| `id` | BIGINT auto PK | |
| `example_id` | BIGINT | `x_persona_example.id` (held-out gold) |
| `tweet_id` | VARCHAR(64) | 해당 예시 트윗 id |
| `bot_body` | TEXT | 봇 재현 초안 (게시 아님) |
| `score_overall` | INT | 0–100 |
| `score_tone` | INT | 말투 |
| `score_length` | INT | 길이 |
| `score_texture` | INT | 결 |
| `score_content` | INT | 내용(공감·관점 — 판결 아님) |
| `judge_note` | TEXT | 심판 메모 |
| `created_at` | TIMESTAMP(3) | |

인덱스: `idx_xpev_created(created_at)`, `idx_xpev_example(example_id)`.

---

## 데이터 보존 정책

| 대상 | 보존 기간 | 책임 |
|---|---|---|
| `posts.content` | 30일 후 NULL | retention |
| `post_comments.content` | 30일 후 NULL | retention |
| `post_comments` (is_deleted=true) | 30일 후 NULL | retention |
| `notifications` (읽음) | 30일 후 DELETE | retention |
| `notifications` (미읽) | 영구 보관 | — |
| `users` (탈퇴) | 소프트 삭제 (deleted_at 설정) | 사용자 요청 |
| 마케팅 테이블 | 별도 정책 | — |

자세한 정책: [`../shared/70-policy/data-retention.md`](../shared/70-policy/data-retention.md)

---

## 마이그레이션 추가 절차

```bash
# 다음 버전 번호 확인 (현재 V56 → 다음 V57)
ls backend/src/main/resources/db/migration/

# V57__<descriptive_name>.sql 작성
$EDITOR backend/src/main/resources/db/migration/V57__add_xxx.sql

# dev에서 검증
cd env
docker compose -f docker-compose.dev.yml up -d --build
docker logs againspring-backend-dev | grep -i flyway
```

규칙:
- 파일명: `V<n>__<snake_case>.sql` (밑줄 두 개)
- ROLLBACK은 별도 마이그레이션으로 (Flyway Community는 undo 미지원)
- ALTER TABLE 시 `IF EXISTS` 또는 idempotent 패턴 사용
- **dev 프로파일은 Flyway 비활성** — dev에서 테이블 확인 후 prod 배포 전 반드시 Flyway 실행 검증
