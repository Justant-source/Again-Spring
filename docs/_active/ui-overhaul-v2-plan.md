# UI/UX 개편 v2 Implementation Plan

> **For agentic workers:** 이 계획의 태스크 하나만 맡는다. 설계 문서와 시안을 먼저 읽는다. commit·push·배포는 하지 않는다.

**Goal:** 승인된 시안대로 사용자 화면을 게시판형 UI로 교체하고 dev에서 검증한다.

**Architecture:** 토큰과 공통 컴포넌트를 먼저 한 번 바꾸고(T1), 파일이 겹치지 않는 화면 묶음을 병렬로 바꾼다(T3~T5). 백엔드 `voteSide`(T2)와 마케팅 패치 준비(T6)는 T1과 동시에 진행한다.

**Tech Stack:** Next.js 14, Tailwind, Spring Boot 3.3, Playwright e2e-realbe.

**Spec:** [ui-overhaul-v2.md](ui-overhaul-v2.md) (2026-12-16 운영자 승인). 시각 기준은 시안 `/tmp/claude-1000/s/899029366399/scratchpad/mock/tpl.html`.

## Global Constraints

- 설계 문서 §4 디자인 규칙과 §7 법적 기준을 그대로 따른다.
- `/admin` 외관, 하단 네비 4개 항목과 순서, 데스크톱 최대 640px은 바꾸지 않는다.
- 요소가 남아 있으면 `data-testid`도 유지한다. 지우거나 바꾼 testid는 보고에 적는다.
- `/community/[id]/read`의 `<p>`와 부모 요소 구조, 본문 카드 배경 대비는 유지한다(마케팅 캡처 의존).
- LLM 호출 금지. prod 접근 금지. git commit/push 금지.
- 병렬 태스크는 `npm run build`를 돌리지 않는다(`.next` 공유). `npx tsc --noEmit`과 자기 vitest만 돌린다.
- 자기 태스크의 파일 범위 밖은 고치지 않는다. 필요하면 보고에 적는다.

## Review Focus

- 투표 전 비율 노출: 상세의 SSR HTML, 피드, 프로필, 검색 결과 어디에도 %가 보이면 안 된다.
- 상대방 글이 없는 사연: 투표와 상세 배치가 깨지지 않아야 한다.
- 게스트가 투표 후 새로고침: 결과가 계속 열려 있어야 한다.
- 투표하지 않은 댓글 작성자, 기준 시각 이전 댓글: `voteSide`는 null이어야 한다.
- 긴 제목·긴 닉네임·공백 없는 문자열: 390px에서 가로 넘침이 없어야 한다.

## Tasks

- [x] **T1 토큰·공통 컴포넌트** — `app/globals.css`, `tailwind.config.ts`, `app/layout.tsx`, `lib/constants/factionColors.ts`, `components/ui/*`, `components/shared/{BottomNav,Footer,BetaBanner,BlindScope,PhoneFrame}.tsx`, `components/community/c3/{BrandBar,FeedCard,UserChip,VoteBar}.tsx`. Produces: 후속 태스크가 쓸 토큰 이름, 공통 상단/글 줄/아이콘 컴포넌트의 props.
- [x] **T2 백엔드 voteSide** — `backend/` 댓글 응답 DTO·서비스·테스트, env/compose 배선, `docs/shared/api/`. Produces: 댓글·대댓글 JSON 필드 `voteSide: "AUTHOR" | "PARTNER" | null`. 기준 시각 env `COMMENT_VOTE_SIDE_FROM`(ISO-8601 UTC), 비어 있으면 항상 null. 목록당 조회 1회. 테스트: 투표 있음/없음/기준 이전/env 미설정.
- [x] **T3 홈·광장·검색** — `app/page.tsx`, `app/LandingPageClient.tsx`, `app/community/page.tsx`, `app/community/CommunityFeedClient.tsx`, `c3/SearchPanel.tsx`. 테스트: 홈 SSR HTML에 글 제목 포함, 목록에 `%` 없음.
- [x] **T4 상세·투표·댓글** — `app/community/[id]/{page.tsx,PostDetailClient.tsx,comments/page.tsx}`, `c3/{SideStory,CommunityComment,CommentBar,CommentComposeSheet}.tsx`, `lib/api/community/commentApi.ts`. 테스트: 투표 전 `%` 없음, 투표 후 결과 표시, `voteSide` 라벨 렌더.
- [x] **T5 나머지 화면** — 글쓰기, `(auth)/*`, `(dashboard)/*`, `notifications`, `s/[token]`, `[id]/invite`, `terms`, `privacy`, `not-found`, `loading`, 모달·시트(`components/{auth,profile,feedback}`, `components/community/{Invite*,ReportModal}`, `components/shared/{ConfirmDialog,DailyLimitModal,GuestInfoSheet}`), OG 카드(`lib/og`). "의견 보내기"를 내 활동과 Footer 호출부에 연결.
- [x] **T6 마케팅 패치 준비** — ASM·WaggleBot의 색 변경을 **적용하지 않고** 패치 파일로 만든다. WaggleBot은 작업 트리가 운영 컨테이너에 bind mount되어 있으므로 작업 트리를 건드리면 안 된다. 산출물: `docs/_active/ui-overhaul-v2-patches/*.patch`와 `git apply --check` 결과.
- [x] **T7 문서·e2e** — 설계 문서 §8의 6단계 목록. 완료 기준 §9의 금지 패턴 검사를 vitest로 추가.
- [x] **T8 검증** — `npm run lint:docs && npm run test && npm run build`, `./gradlew test`, `scripts/deploy.sh dev`, e2e-realbe 전체(`E2E_BASE_URL=http://localhost:8090`), 390px·1280px 화면 확인.
