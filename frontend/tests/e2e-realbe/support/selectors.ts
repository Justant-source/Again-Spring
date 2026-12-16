/**
 * data-testid 컨벤션 및 안정적 셀렉터 모음.
 * 새 testid 추가 시 여기에 먼저 등재 후 컴포넌트에 박는다.
 *
 * 선호 우선순위:
 *   1. getByRole  (접근성 동시 검증)
 *   2. getByTestId (data-testid 박힌 경우)
 *   3. getByText  (한국어 리터럴 — i18n 위험, 최후 수단)
 *
 * ✋ 죽은 항목(MODE_* · JURY) 제거 완료.
 *    컴포넌트에 testid가 없으면 getByRole을 우선 사용한다.
 */

// ── 인증 ──────────────────────────────────────────────────────────
// 입력칸은 placeholder 없이 라벨로만 설명한다 (UI 개편 v2). getByLabel(..., { exact: true }) 로 찾는다.
export const EMAIL_INPUT_LABEL = '이메일'
export const PASSWORD_INPUT_LABEL = '비밀번호'
export const LOGIN_BUTTON = { name: '로그인' } as const
export const GUEST_START_BUTTON = { name: '시작하기' } as const

// ── V18 커뮤니티 피드 (C3 광장형) ──────────────────────────────────
// Feed
export const FEED_POST_LIST = '[data-testid="feed-post-list"]'
export const FEED_SORT_LATEST = '[data-testid="feed-sort-latest"]'
export const FEED_SORT_RECOMMENDED = '[data-testid="feed-sort-recommended"]'
// Compose
export const COMPOSE_TITLE = '[data-testid="compose-title"]'
export const COMPOSE_BODY = '[data-testid="compose-body"]'
export const COMPOSE_CHAR_COUNT = '[data-testid="compose-char-count"]'
// Guest 모달
export const GUEST_NOTICE_CONTINUE = '[data-testid="guest-notice-continue"]'
// UserChip
export const USER_CHIP = '[data-testid="user-chip"]'
export const GUEST_INFO_SHEET = '[data-testid="guest-info-sheet"]'
// 하단 네비게이션 (BottomNav)
export const NAV_PLAZA = '[data-testid="nav-plaza"]'
export const NAV_NOTIFICATIONS = '[data-testid="nav-notifications"]'
export const NAV_ACTIVITY = '[data-testid="nav-activity"]'
// 투표 (SideStory 우측 끝 버튼 · C3StoryDetail 완료 배지)
export const STORY_VOTE_BTN = (side: 'g' | 'r') => `[data-testid="story-vote-btn-${side}"]`
export const STORY_BODY = (side: 'g' | 'r') => `[data-testid="side-story-body-${side}"]`
/** 투표 영역 전체 (상세 본문 아래). 투표 전에는 여기에도 %가 없어야 한다. */
export const VOTE_SECTION = '[data-testid="vote-section"]'
/** 투표 결과 막대 — 투표 후에만 렌더된다 (비율 비노출 원칙). */
export const VOTE_RESULT = '[data-testid="vote-result"]'
/** 투표 취소 — 명시 버튼으로만 취소한다. */
export const VOTE_CANCEL_BTN = '[data-testid="vote-cancel-btn"]'
/** 댓글 닉네임 옆 투표한 쪽 라벨 (배포 기준 시각 이후 댓글만). */
export const COMMENT_VOTE_SIDE = '[data-testid="comment-vote-side"]'
// 댓글
export const COMMENT_BAR_PLACEHOLDER = '댓글을 남겨주세요.'
export const COMMENT_COMPOSE_TEXTAREA = 'textarea'
export const COMMENT_SUBMIT_BTN = { name: '등록' } as const
// 댓글 ⋯ 메뉴 (본인=수정/삭제, 타인=신고)
export const COMMENT_MENU_TOGGLE = '[data-testid="comment-menu-toggle"]'
export const COMMENT_MENU_EDIT = '[data-testid="comment-menu-edit"]'
export const COMMENT_MENU_DELETE = '[data-testid="comment-menu-delete"]'
export const COMMENT_MENU_REPORT = '[data-testid="comment-menu-report"]'

// ── Invite 흐름 ──────────────────────────────────────────────────
// 실제 컴포넌트 testid와 일치하는 항목 (2026-06-07 교정)
// claim/edit/delete · tombstone · deleted = ownership UX (09-partner-invite-ownership)
export const INVITE = {
  partnerBtn: '[data-testid="invite-partner-btn"]',  // 작성자 뷰 초대 버튼
  resendBtn:  '[data-testid="invite-resend-btn"]',   // 미답변(NONE) 링크 다시 보내기
  sheet:      '[data-testid="invite-sheet"]',         // InviteSheet 바텀시트
  urlText:    '[data-testid="invite-url-text"]',      // 생성된 초대 URL 텍스트
  /** /s — unowned 답변 후 「내 계정으로 연결」 */
  claimBtn:   '[data-testid="invite-claim-btn"]',
  editBtn:    '[data-testid="invite-edit-btn"]',
  deleteBtn:  '[data-testid="invite-delete-btn"]',
  rewriteBtn: '[data-testid="invite-rewrite-btn"]',
  /** 작성자가 자기 초대 링크를 연 경우 */
  authorBlocked: '[data-testid="invite-author-blocked"]',
  manageUnowned: '[data-testid="invite-manage-unowned"]',
  manageOwned:   '[data-testid="invite-manage-owned"]',
} as const

/** SideStory / 상세 — 한쪽 본문 삭제 tombstone */
export const TOMBSTONE = {
  author:  '[data-testid="author-tombstone"]',
  partner: '[data-testid="partner-tombstone"]',
  rewriteAuthor:  '[data-testid="rewrite-author-btn"]',
  rewritePartner: '[data-testid="rewrite-partner-btn"]',
} as const

/** 완전 삭제된 게시글 (/community/{id} · /s/{token}) */
export const DELETED_POST = {
  page:     '[data-testid="deleted-post-page"]',
  message:  '[data-testid="deleted-post-message"]',
  plazaBtn: '[data-testid="deleted-post-plaza-btn"]',
} as const

// ── 공통 셸 (UI 개편 v2) ──────────────────────────────────────────
export const SHELL = {
  brandBar:  '[data-testid="brand-bar"]',
  postRow:   '[data-testid="post-row"]',
  appFooter: '[data-testid="app-footer"]',
  footerFeedback: '[data-testid="footer-feedback"]',
} as const
/** 상단 검색 버튼 (BrandBar, aria-label) */
export const SEARCH_BTN_NAME = { name: '사연 검색' } as const
/** 뒤로가기 (aria-label) */
export const BACK_BTN_NAME = { name: '뒤로' } as const
// 홈 전면 교체 (UI 개편 v2): 슬로건·알약·CTA 없음. 순위 행만 남는다.
export const HOME = {
  rankRow: '[data-testid="home-rank-row"]',
} as const

// ── AI 유저 생성 현황 패널 ──────────────────────────────────────
export const AI_GEN_STATUS = {
  panel:       '[data-testid="ai-gen-status-panel"]',
  refreshBtn:  '[data-testid="ai-gen-status-refresh-btn"]',
  autoRefresh: '[data-testid="ai-gen-status-auto-refresh"]',
  empty:       '[data-testid="ai-gen-status-empty"]',
  posts:       '[data-testid="ai-gen-status-posts"]',
  comments:    '[data-testid="ai-gen-status-comments"]',
  replies:     '[data-testid="ai-gen-status-replies"]',
  votes:       '[data-testid="ai-gen-status-votes"]',
  likes:       '[data-testid="ai-gen-status-likes"]',
} as const

// ── 어드민 대시보드 홈 (V2 개편) ────────────────────────────────
export const ADMIN_DASHBOARD = {
  actionCenter:  '[data-testid="admin-action-center"]',
  kpiGrid:       '[data-testid="admin-kpi-grid"]',
  pulseChart:    '[data-testid="admin-pulse-chart"]',
  hotPosts:      '[data-testid="admin-hot-posts"]',
  commandPalette:'[data-testid="admin-command-palette"]',
} as const

// ── 어드민 커뮤니티 인사이트 (/admin/stats) ─────────────────────
export const ADMIN_STATS = {
  periodSelect:  '[data-testid="admin-stats-period-select"]',
  insights:      '[data-testid="admin-stats-insights"]',
  funnel:        '[data-testid="admin-stats-funnel"]',
  productionRatio: '[data-testid="admin-stats-production-ratio"]',
} as const

// ── 어드민 마케팅 허브 (/admin/marketing) ───────────────────────
// 탭: 대기(holding) / 완료(completed) / 설정(settings)
//
// 완료 탭 재설계 (2026-08, HoldingBoard 담당 에이전트 작업 — 이 파일 작성 시점 FE 미병합):
//   - platformPerformance / timeline / jobBoard 박스 제거 → published/dropped 보드 2개로 대체
//   - 아래 completed* 3개는 "합의된 testid" 가정(assumption). 실제 컴포넌트 부착명이 다르면
//     여기부터 갱신하고 journeys/13-marketing-jobs.spec.ts를 동기화할 것.
export const ADMIN_MARKETING = {
  holdingBoard:        '[data-testid="marketing-holding-board"]',
  holdingControls:     '[data-testid="marketing-holding-controls"]',
  /** @deprecated 완료 탭 재설계로 제거됨. 존재하면 안 됨(toHaveCount(0) 가드). 다른 화면에서 재사용 시에만 유지. */
  jobBoard:            '[data-testid="marketing-job-board"]',
  pendingApproval:     '[data-testid="marketing-pending-approval"]',
  /** @deprecated 완료 탭 재설계로 제거됨. 존재하면 안 됨(toHaveCount(0) 가드). */
  platformPerformance: '[data-testid="marketing-platform-performance"]',
  /** @deprecated 완료 탭 재설계로 제거됨. 존재하면 안 됨(toHaveCount(0) 가드). */
  timeline:            '[data-testid="marketing-timeline"]',
  platformAutoSection: '[data-testid="marketing-platform-auto-section"]',
  xOpsSection:         '[data-testid="marketing-x-ops-section"]',
  xOpsMimicryBadge:    '[data-testid="marketing-x-ops-mimicry-badge"]',
  shortformVideoSection: '[data-testid="marketing-shortform-video-section"]',
  holdingDraftDialog:  '[data-testid="marketing-holding-draft-dialog"]',
  // ⚠️ 가정(assumption) — 완료 탭 재설계: 확정(게시) / 탈락 보드 분리.
  completedPublishedBoard:    '[data-testid="marketing-completed-published-board"]',
  completedDroppedBoard:      '[data-testid="marketing-completed-dropped-board"]',
  completedPublicationDialog: '[data-testid="marketing-completed-publication-dialog"]',
} as const

export const completedPublicationJobLink = (jobId: number | string) =>
  `[data-testid="completed-publication-job-link-${jobId}"]`

// ── 대기 보드 — 행 단위 액션 (postId 파라미터화) ─────────────────
// holding-edit-*/holding-pin-*/holding-unpin-* 는 HoldingBoard.tsx에 이미 부착된 testid.
export const holdingRow = (postId: string) => `[data-testid="holding-row-${postId}"]`
export const holdingEditBtn = (postId: string) => `[data-testid="holding-edit-${postId}"]`
export const holdingPinBtn = (postId: string) => `[data-testid="holding-pin-${postId}"]`
export const holdingUnpinBtn = (postId: string) => `[data-testid="holding-unpin-${postId}"]`
export const holdingPinFormatSelect = (postId: string) =>
  `[data-testid="holding-pin-format-select-${postId}"]`
/** 핀 포맷 선택 즉시 적용 — 별도 confirm 버튼 없음 (Select onValueChange → onPin). */
export const holdingPinCancelBtn = (postId: string) =>
  `[data-testid="holding-pin-cancel-${postId}"]`

// ── 완료 탭 — 강제 배포 (postId 파라미터화) ───────────────────────
/** 강제 배포 컨트롤 래퍼(div). 모드 셀렉트·실행 버튼이 항상 노출. */
export const completedForceBtn = (postId: string) => `[data-testid="completed-force-${postId}"]`
export const completedForceModeSelect = (postId: string) =>
  `[data-testid="completed-force-mode-${postId}"]`
export const completedForceExecuteBtn = (postId: string) =>
  `[data-testid="completed-force-execute-${postId}"]`
export const completedPublishedRow = (postId: string) =>
  `[data-testid="completed-published-row-${postId}"]`
export const completedDroppedRow = (postId: string) =>
  `[data-testid="completed-dropped-row-${postId}"]`

// ── 완료 탭 — 실패 잡 일괄 재구동 ────────────────────────────────
/** 실패 잡 일괄 재구동 버튼 (헤더 액션). */
export const completedRedriveButton = '[data-testid="completed-redrive-button"]'
/** 실패 잡 재구동 확인 다이얼로그. */
export const completedRedriveDialog = '[data-testid="completed-redrive-dialog"]'
/** 재구동 대상 잡 개수 요약. */
export const completedRedriveSummary = '[data-testid="completed-redrive-summary"]'
/** 재구동 실행 버튼. */
export const completedRedriveExecuteBtn = '[data-testid="completed-redrive-execute-btn"]'
/** 재구동 취소 버튼. */
export const completedRedriveCancelBtn = '[data-testid="completed-redrive-cancel-btn"]'
/** 재구동 결과 테이블. */
export const completedRedriveResultsTable = '[data-testid="completed-redrive-results-table"]'
/** 개별 잡 행의 재구동 버튼 (jobId 파라미터화). */
export const jobRedriveBtn = (jobId: number) =>
  `[data-testid="job-redrive-btn-${jobId}"]`

// ── 어드민 원본 비교 (/admin/content/[postId]/compare) ───────────
export const ADMIN_CONTENT = {
  tabs: '[data-testid="admin-content-tabs"]',
  tabPublished: '[data-testid="admin-content-tab-published"]',
  tabHolding: '[data-testid="admin-content-tab-holding"]',
  publishedPanel: '[data-testid="admin-published-panel"]',
  holdingPanel: '[data-testid="admin-scheduled-holding-panel"]',
  editDialog: '[data-testid="admin-scheduled-edit-dialog"]',
  publishedEditDialog: '[data-testid="admin-published-edit-dialog"]',
  threadEditorDialog: '[data-testid="admin-thread-editor-dialog"]',
} as const

export const ADMIN_CONTENT_COMPARE = {
  /** 왼쪽 패널: 크롤 원본 정보 */
  sourcePanel:          '[data-testid="compare-source-panel"]',
  sourceCommunity:      '[data-testid="compare-source-community"]',
  sourceTitle:          '[data-testid="compare-source-title"]',
  sourceBody:           '[data-testid="compare-source-body"]',
  sourceUrl:            '[data-testid="compare-source-url"]',
  /** 오른쪽 패널: AI 생성본 편집 */
  generatedPanel:       '[data-testid="compare-generated-panel"]',
  titleDiffPanel:       '[data-testid="compare-diff-title"]',
  bodyDiffPanel:        '[data-testid="compare-diff-body"]',
  adminOpinionInput:    '[data-testid="compare-admin-opinion"]',
  analyzeBtn:           '[data-testid="compare-analyze-btn"]',
  commitBtn:            '[data-testid="compare-commit-btn"]',
  applyLiveCheckbox:    '[data-testid="compare-apply-live"]',
  rulesPreview:         '[data-testid="compare-rules-preview"]',
} as const

// ── 어드민 AI 관제 탭 (/admin/ai-user > 실시간 관제) ────────────
export const ADMIN_AI_MONITOR = {
  actionFeed:       '[data-testid="ai-action-feed"]',
  personaPerformance: '[data-testid="ai-persona-performance"]',
  hourlyChart:      '[data-testid="ai-hourly-chart"]',
} as const

// ── 어드민 크롤링 신선도 배지 (/admin > 크롤 신선도) ──────────────
export const ADMIN_CRAWL = {
  freshnessBadge:   '[data-testid="admin-crawl-freshness-badge"]',
} as const
