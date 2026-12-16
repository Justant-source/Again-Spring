---
title: 컴포넌트 & 인터랙션 (frontend)
last_updated: 2026-12-16
---

# 컴포넌트 & 인터랙션

> 디자인 규칙: [../70-policy/design-system.md](../70-policy/design-system.md) · UX 원칙: [../70-policy/principles.md](../70-policy/principles.md) · HAX: [../70-policy/hax-checklist.md](../70-policy/hax-checklist.md)
> 설계 근거: [`docs/_active/ui-overhaul-v2.md`](../../_active/ui-overhaul-v2.md) (트랙 종료 시 이 파일과 design-system.md로 승격)

2026-12-16 UI 개편 v2 이후의 실제 컴포넌트 목록이다. 이전 `C3_*`·`ux-c3.jsx` 기반 28화면 인덱스와 `FeedCard`·`BetaBanner`·`BlindScope`·`TabBar`는 삭제됐다.

---

## 핵심 인터랙션 규칙

1. **광장 목록.** `PostRow`(카테고리·제목·미리보기 2줄·글자 메타 한 줄). 비율 막대 없음. 상단 카테고리 탭은 `/community?category=X` 링크.
2. **상세 순서.** 작성자 글 전문 → 상대방 글 전문 → 투표 → 댓글 → 같은 카테고리 글. 상대방 글이 없으면 작성자에게만 "상대방 초대하기" 줄.
3. **투표.** 투표 전에는 비율 비노출. 투표하면 결과 막대(`VoteBar`)가 열리고 투표 버튼은 사라진다. 취소는 `vote-cancel-btn`으로만. 새로고침 뒤에도 결과 유지.
4. **댓글 진영 표시.** 닉네임 옆 `comment-vote-side`에 "작성자 공감" / "상대방 공감" 글자. 배포 기준 시각(`COMMENT_VOTE_SIDE_FROM`) 이후 투표한 사람만.
5. **게스트 제약.** 글·투표·댓글 가능. 프로필(내 활동)·알림은 리다이렉트 없이 화면 안에 로그인 안내. 하단 "알림"·"내 활동" 탭은 `GuestInfoSheet`.
6. **전역 하단 네비.** `BottomNav` 4개 항목 `광장 / 알림 / 글쓰기 / 내 활동`(순서 고정). 로그인·가입 등 인증 화면에서는 숨긴다.
7. **상단 공통 바.** `BrandBar`: 글자 로고 "다시봄", 검색(aria-label "사연 검색"), 로그인, 카테고리 탭.

---

## 컴포넌트 인벤토리

### 공통 (`components/shared/`)

| 컴포넌트 | 역할 |
|---|---|
| `Icon` | Material Symbols 아이콘 한 벌 (네비·검색·뒤로·더보기·닫기). 카탈로그: [icons.md](./icons.md) |
| `BottomNav` | 하단 4개 네비 (`nav-plaza`·`nav-notifications`·`nav-write-post`·`nav-activity`) |
| `Footer` | 하단 링크 줄 `app-footer`, 의견 보내기 `footer-feedback` |
| `AppUiScope` | `/admin` 외 경로에서 `body.app-ui` 부착 (사용자 화면 토큰 적용) |
| `PhoneFrame` | 모바일 폭 프레임 (최대 640px 단일 컬럼) |
| `GuestInfoSheet` | 게스트 하단 탭 탭 시 가입 유도 시트 |
| `ConfirmDialog` · `DailyLimitModal` | 확인 대화상자 · 일일 한도 안내 |
| `AuthBootstrap` · `AuthRedirectGuard` | 인증 상태 복원 · 라우트 가드 |

### 광장 (`components/community/c3/`)

| 컴포넌트 | 역할 |
|---|---|
| `BrandBar` | 상단 공통 바 (`brand-bar`) + 카테고리 탭 |
| `UserChip` | 사용자 표시 (`user-chip`) |
| `PostRow` | 광장 목록 행 (`post-row`) |
| `SearchPanel` | 검색 오버레이 (뒤로 "뒤로", 입력 aria-label "사연 검색") |
| `SideStory` | 진영 사연 본문 블록 (작성자/상대방 `story-vote-btn-*` · `side-story-body-*`) |
| `VoteBar` | 주황·초록 양면 결과 막대 (`vote-result`, 투표 후에만 렌더) |
| `CommunityComment` | 댓글·대댓글 (`comment-vote-side`, `comment-menu-*`) |
| `CommentBar` · `CommentComposeSheet` | 하단 댓글 입력 바 · 댓글 작성 시트 |

### 초대·신고·인증 (`components/community/`, `components/auth/`)

| 컴포넌트 | 역할 |
|---|---|
| `InviteSheet` | 상대 초대 링크 시트 (`invite-sheet`, `invite-url-text`) |
| `InviteAnswerForm` | 상대방 답변 폼 (`/s/[token]`) |
| `InviteManageActions` | 초대 링크 관리 (claim·edit·delete) |
| `ReportModal` | 신고 모달 |
| `GuestNoticeModal` | 게스트 등록 전 안내 (`guest-notice-continue`) |
| `ForcePasswordChangeModal` | 비밀번호 변경 강제 |

### 피드백·프로필 (`components/feedback/`, `components/profile/`)

| 컴포넌트 | 역할 |
|---|---|
| `FeedbackModal` | 의견 보내기 모달 (`profile-feedback`, `footer-feedback`에서 연다) |
| `ChangePasswordSection` · `DeleteAccountModal` | 프로필 정보 화면 |

### 공통 UI 프리미티브 (`components/ui/`)

shadcn 계열 프리미티브(`button`, `dialog`, `select`, `tabs` 등). 사용자 화면 색은 `body.app-ui`의 토큰(`--color-*`)을 따른다. 관리자 화면 전용 컴포넌트는 `components/admin/`.

---

## 라우트 → 주요 컴포넌트

| 화면 | 경로 | 주요 컴포넌트 |
|---|---|---|
| 홈 (글 목록) | `app/page.tsx` → `LandingPageClient.tsx` | `BrandBar`, 순위 행 `home-rank-row` |
| 광장 | `app/community/page.tsx` → `CommunityFeedClient.tsx` | `BrandBar`, `PostRow`, `SearchPanel` |
| 사연 상세 | `app/community/[id]/page.tsx` → `PostDetailClient.tsx` | `SideStory`, `VoteBar`, `CommunityComment`, `CommentBar` |
| 댓글 전체 | `app/community/[id]/comments/page.tsx` | `CommunityComment`, `CommentComposeSheet` |
| 사연 작성 | `app/community/new/page.tsx` | 상단 "등록", 카테고리, 제목, 본문 |
| 상대 초대 | `app/community/[id]/invite/page.tsx` | `InviteSheet` |
| 전문 읽기 (일반 경로 제외) | `app/community/[id]/read/page.tsx` | 마케팅 캡처 전용 |
| 초대 답변 | `app/s/[token]/page.tsx` | `InviteAnswerForm` |
| 알림 | `app/notifications/page.tsx` | 게스트는 화면 안 로그인 안내 |
| 내 활동 | `app/(dashboard)/profile/page.tsx` | 2탭(내 사연·투표한 글), `profile-feedback` |
| 인증 | `app/(auth)/login`, `signup`, `guest`, `forgot-password`, `reset-password/[token]` | 라벨 + 입력칸 + 버튼 |
| 관리자 | `app/(admin)/admin/` | `components/admin/*` (외관 별도) |

*최종 갱신: 2026-12-16*
