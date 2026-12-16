'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { postApi, PostDetail, PostSummary, VoteResult } from '@/lib/api/community/postApi';
import { commentApi, Comment } from '@/lib/api/community/commentApi';
import { getOrCreateDeviceId } from '@/lib/utils/deviceId';
import { VoteBar } from '@/components/community/c3/VoteBar';
import { PostRow } from '@/components/community/c3/PostRow';
import { CommunityComment } from '@/components/community/c3/CommunityComment';
import { timeAgo } from '@/lib/utils/timeAgo';
import { resolveAuthorPct } from '@/lib/utils/empathyPct';
import { useGuestInit } from '@/lib/hooks/useGuestInit';
import { useVoteStore } from '@/lib/store/voteStore';
import { CommentBar } from '@/components/community/c3/CommentBar';
import { CommentComposeSheet } from '@/components/community/c3/CommentComposeSheet';
import { ReportModal } from '@/components/community/ReportModal';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { InviteSheet } from '@/components/community/InviteSheet';
import { GuestInfoSheet } from '@/components/shared/GuestInfoSheet';
import { Icon } from '@/components/shared/Icon';
import { Footer } from '@/components/shared/Footer';
import { useUserStore } from '@/lib/store/userStore';

const COMMENT_PAGE_SIZE = 10;
const RELATED_COUNT = 4;

/** 서버 첫 HTML용 글: 투표 관련 필드(비율)는 빠져 있다 */
export type InitialPost = Omit<PostDetail, 'voteResult' | 'authorPct' | 'partnerPct'>;

interface PageProps {
  params: { id: string };
  /** 서버 page.tsx가 넘기는 첫 HTML용 글 (없으면 클라이언트에서 불러온다) */
  initialPost?: InitialPost | null;
}

// 카테고리 enum → 표시 한글 (피드와 동일)
const CAT_LABELS: Record<string, string> = {
  COUPLE: '연인', MARRIED: '부부', FRIEND: '친구', FAMILY: '가족', WORK: '직장', OTHER: '기타',
};
function catLabel(c: string): string {
  return CAT_LABELS[(c || '').toUpperCase()] || '기타';
}

const SECTION_BAND: React.CSSProperties = { height: 8, background: 'var(--color-band)' };

/** 한쪽 본문 삭제(tombstone) — 소유자에게 다시 작성 진입 */
function TombstoneBox({
  side,
  label,
  message,
  canRewrite,
  onRewrite,
  rewriteTestId,
}: {
  side: 'g' | 'r';
  label: string;
  message: string;
  canRewrite?: boolean;
  onRewrite?: () => void;
  rewriteTestId?: string;
}) {
  return (
    <div data-testid={side === 'g' ? 'author-tombstone' : 'partner-tombstone'} style={{ padding: '18px 0' }}>
      <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-ink)' }}>{label}</div>
      <p style={{ margin: '8px 0 0', fontSize: 14, color: 'var(--color-sub)' }}>{message}</p>
      {canRewrite && onRewrite && (
        <button
          type="button"
          data-testid={rewriteTestId}
          onClick={onRewrite}
          style={{
            marginTop: 8,
            minHeight: 44,
            fontSize: 14,
            color: 'var(--color-ink)',
            fontWeight: 500,
            background: 'none',
            border: 'none',
            padding: 0,
            cursor: 'pointer',
            fontFamily: 'inherit',
            textDecoration: 'underline',
          }}
        >
          다시 작성
        </button>
      )}
    </div>
  );
}

/** 글 전문 한 쪽 (작성자 / 상대방). 카드로 감싸지 않고 선으로만 구분 */
function StoryBlock({ side, label, meta, body }: { side: 'g' | 'r'; label: string; meta?: string; body: string }) {
  return (
    <section data-testid={side === 'g' ? 'author-story' : 'partner-story'} style={{ padding: '18px 0' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-ink)' }}>{label}</span>
        {meta && <span style={{ fontSize: 13, color: 'var(--color-sub)' }}>{meta}</span>}
      </div>
      <div
        data-testid={`side-story-body-${side}`}
        style={{
          marginTop: 10,
          fontSize: 16,
          lineHeight: '26px',
          color: 'var(--color-ink)',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        }}
      >
        {body}
      </div>
    </section>
  );
}

/** 완전 삭제된 게시글 — 「삭제된 게시글」+ 광장 */
function DeletedPostView() {
  return (
    <div
      data-testid="deleted-post-page"
      style={{
        background: 'var(--color-bg)',
        minHeight: '100vh',
        padding: '40px 24px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 20,
      }}
    >
      <p
        data-testid="deleted-post-message"
        style={{ margin: 0, fontSize: 16, color: 'var(--color-sub)', fontFamily: 'var(--font-sans)', textAlign: 'center' }}
      >
        삭제된 게시글
      </p>
      <Link
        href="/community"
        data-testid="deleted-post-plaza-btn"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: 44,
          padding: '0 24px',
          borderRadius: 6,
          background: 'var(--color-ink)',
          color: 'var(--color-bg)',
          fontSize: 14,
          fontWeight: 600,
          textDecoration: 'none',
        }}
      >
        광장으로
      </Link>
    </div>
  );
}

function resolvePartnerState(post: PostDetail): 'NONE' | 'ACTIVE' | 'TOMBSTONE' {
  if (post.partnerState) return post.partnerState;
  if (post.partnerBodyDeleted) return 'TOMBSTONE';
  if (post.partnerBodyPublished) return 'ACTIVE';
  return 'NONE';
}

// 상세 본문: 작성자 글 → 상대방 글 → 투표 → 댓글 → 같은 카테고리 글
function C3StoryDetail({
  post,
  voteResult,
  comments,
  commentCount,
  related,
  onVote,
  onCancelVote,
  onLike,
  isVoting,
  loadingMoreComments,
  commentBottomRef,
  onOpenCompose,
  onEditComment,
  onDeleteComment,
  onReportComment,
  highlightedId,
  composeOpen,
  commentText,
  onCommentTextChange,
  onCommentSubmit,
  onCommentComposeClose,
  replyToNick,
  submitError,
  isAuthor = false,
  activeInviteToken,
  onInviteClick,
  inviteSheetOpen = false,
  onInviteClose,
  onInviteSent,
  guestSheetOpen = false,
  onGuestSheetClose,
  user,
}: {
  post: PostDetail;
  voteResult: VoteResult | null;
  comments: Comment[];
  commentCount: number;
  related: PostSummary[];
  onVote: (optionId: number) => Promise<void>;
  onCancelVote: () => Promise<void>;
  onLike: (commentId: number) => void;
  isVoting: boolean;
  loadingMoreComments: boolean;
  commentBottomRef: React.RefObject<HTMLDivElement>;
  onOpenCompose: (parentId?: number, replyNick?: string) => void;
  onEditComment: (comment: Comment) => void;
  onDeleteComment: (commentId: number) => void;
  onReportComment: (commentId: number, authorId: string) => void;
  highlightedId: number | null;
  composeOpen: boolean;
  commentText: string;
  onCommentTextChange: (v: string) => void;
  onCommentSubmit: () => Promise<void>;
  onCommentComposeClose: () => void;
  replyToNick: string | undefined;
  submitError: string | null;
  isAuthor?: boolean;
  activeInviteToken?: string | null;
  onInviteClick?: () => void;
  inviteSheetOpen?: boolean;
  onInviteClose?: () => void;
  onInviteSent?: (token: string) => void;
  guestSheetOpen?: boolean;
  onGuestSheetClose?: () => void;
  user?: import('@/lib/types/user').User | null;
}) {
  const router = useRouter();
  const storedSide = useVoteStore((s) => s.votes[post.id] ?? null);
  const { clearVote: storeClearVote } = useVoteStore();
  const myVotedId = post.voteResult?.myVotedOptionId;

  // 백엔드가 명시적으로 미투표라고 하면 voteStore 스테일 데이터 무시
  const backendSaysNotVoted = post.isVoted === false && myVotedId == null;
  const effectiveStoredSide = backendSaysNotVoted ? null : storedSide;

  const derivedSide: 'g' | 'r' | null =
    myVotedId != null
      ? (myVotedId === post.voteOptions?.[0]?.id ? 'g' : 'r')
      : (post.myVoteSide ?? effectiveStoredSide);
  const [pick, setPick] = useState<'g' | 'r' | null>(derivedSide);
  const [voted, setVoted] = useState(
    Boolean(post.isVoted || post.hasVoted || myVotedId != null) || effectiveStoredSide != null
  );

  // 백엔드가 미투표라 했는데 voteStore에 스테일 데이터가 있으면 정리
  useEffect(() => {
    if (backendSaysNotVoted && storedSide != null) {
      storeClearVote(post.id);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [localVoteCount, setLocalVoteCount] = useState(
    voteResult?.totalVotes ?? post.voteResult?.totalVotes ?? 0
  );

  // 투표 — 서버 응답 뒤에만 결과가 열린다 (낙관적 미리보기 없음)
  const handleVote = async (side: 'g' | 'r') => {
    if (isVoting || voted) return;
    const optionId = side === 'g' ? post.voteOptions[0]?.id : post.voteOptions[1]?.id;
    if (!optionId) return;
    setLocalVoteCount(prev => prev + 1);
    try {
      await onVote(optionId);
      setPick(side);
      setVoted(true);
    } catch (err) {
      setLocalVoteCount(prev => Math.max(0, prev - 1)); // 실패 시 롤백
      console.error('Vote failed:', err);
    }
  };

  // 투표 취소 — 취소 후 다시 고를 수 있다
  const handleCancel = async () => {
    if (isVoting || !voted) return;
    setLocalVoteCount(prev => Math.max(0, prev - 1));
    try {
      await onCancelVote();
      setPick(null);
      setVoted(false);
    } catch (err) {
      setLocalVoteCount(prev => prev + 1); // 실패 시 롤백
      console.error('Cancel vote failed:', err);
    }
  };

  const handleShare = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: post.title, url });
      } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
      }
    } catch {
      /* 사용자 취소 등 — 무시 */
    }
  };

  // 결과 막대: 투표한 뒤에만 렌더 (SSR·투표 전에는 비율 문자열이 없다)
  const liveResult = voteResult ?? post.voteResult ?? null;
  const resultAuthorPct = resolveAuthorPct({ voteResult: liveResult, authorPct: post.authorPct });
  const totalVotes = liveResult?.totalVotes ?? localVoteCount;

  const renderComment = (comment: Comment, isReply = false) => (
    <div
      key={comment.id}
      id={`comment-${comment.id}`}
      style={comment.id === highlightedId ? {
        borderRadius: 6,
        outline: '2px solid var(--color-ink)',
        transition: 'outline 0.5s ease',
      } : undefined}
    >
      <CommunityComment
        nick={comment.authorNickname || comment.authorId}
        isAuthor={comment.isAuthor ?? false}
        isPartner={comment.isPartner ?? false}
        time={timeAgo(comment.createdAt)}
        text={comment.body}
        likeCount={comment.likeCount}
        isLiked={comment.isLiked}
        isReply={isReply}
        isMine={comment.isMine ?? false}
        voteSide={comment.voteSide ?? null}
        onLike={() => onLike(comment.id)}
        onReply={
          isReply
            ? undefined
            : () => onOpenCompose(comment.id, comment.authorNickname || comment.authorId)
        }
        onEdit={() => onEditComment(comment)}
        onDelete={() => onDeleteComment(comment.id)}
        onReport={() => onReportComment(comment.id, comment.authorId)}
      />
      {!isReply && comment.replies?.map((r) => renderComment(r, true))}
    </div>
  );

  const partnerState = resolvePartnerState(post);
  const rowButton: React.CSSProperties = {
    display: 'flex',
    width: '100%',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    padding: '0',
    background: 'none',
    border: 'none',
    borderTop: '1px solid var(--color-line)',
    cursor: 'pointer',
    fontSize: 15,
    color: 'var(--color-ink)',
    fontFamily: 'inherit',
    textAlign: 'left',
  };

  return (
    <div style={{ background: 'var(--color-bg)', minHeight: '100vh', position: 'relative' }}>
      <div style={{ padding: '0 16px 160px' }}>
        {/* 상단: ← 광장 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, height: 52, margin: '0 -16px', padding: '0 8px', borderBottom: '1px solid var(--color-line)' }}>
          <Link href="/community" aria-label="광장으로" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 44, height: 44, color: 'var(--color-ink)' }}>
            <Icon name="arrowBack" size={24} />
          </Link>
          <span style={{ fontSize: 15, color: 'var(--color-ink)', fontWeight: 500 }}>광장</span>
        </div>

        {/* 제목 + 글자 메타 */}
        <h1 style={{ fontSize: 21, color: 'var(--color-ink)', fontWeight: 700, fontFamily: 'var(--font-sans)', lineHeight: '30px', margin: '18px 0 0', wordBreak: 'break-word' }}>
          {post.title}
        </h1>
        <div style={{ marginTop: 8, fontSize: 13, color: 'var(--color-sub)' }}>
          {catLabel(post.category)} · 조회 {post.viewCount ?? 0}
        </div>

        {/* 작성자 글 전문 */}
        <div style={{ borderTop: '1px solid var(--color-line)', marginTop: 16 }}>
          {post.authorBodyDeleted ? (
            <TombstoneBox
              side="g"
              label="작성자"
              message="작성자가 글을 삭제했습니다"
              canRewrite={isAuthor}
              onRewrite={() => router.push(`/community/${post.id}/read?side=g`)}
              rewriteTestId="rewrite-author-btn"
            />
          ) : (
            <StoryBlock
              side="g"
              label="작성자"
              meta={`${post.authorNickname || '익명'} · ${timeAgo(post.createdAt)}`}
              body={post.bodyPublished}
            />
          )}
        </div>

        {/* 상대방 글 전문 / 초대 */}
        <div style={{ borderTop: '1px solid var(--color-line)' }}>
          {partnerState === 'TOMBSTONE' || post.partnerBodyDeleted ? (
            <TombstoneBox
              side="r"
              label="상대방"
              message="상대방이 글을 삭제했습니다"
              canRewrite={!!user && (post.isPartner ?? false)}
              onRewrite={() => router.push(`/community/${post.id}/read?side=r`)}
              rewriteTestId="rewrite-partner-btn"
            />
          ) : post.partnerBodyPublished ? (
            <StoryBlock
              side="r"
              label="상대방"
              meta={post.partnerAnsweredAt
                ? `${post.partnerNickname || '익명'} · ${timeAgo(post.partnerAnsweredAt)}`
                : (post.partnerNickname || '익명')}
              body={post.partnerBodyPublished}
            />
          ) : isAuthor ? (
            activeInviteToken ? (
              <div data-testid="invite-waiting" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 52, gap: 8 }}>
                <span style={{ fontSize: 14, color: 'var(--color-sub)' }}>초대함 · 답변 대기 중</span>
                <button
                  type="button"
                  data-testid="invite-resend-btn"
                  onClick={onInviteClick}
                  style={{ minHeight: 44, fontSize: 14, color: 'var(--color-ink)', fontWeight: 500, background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
                >
                  링크 다시 보내기
                </button>
              </div>
            ) : (
              <button type="button" data-testid="invite-partner-btn" onClick={onInviteClick} style={rowButton}>
                <span>상대방 초대하기</span>
                <Icon name="chevronRight" size={20} style={{ color: 'var(--color-sub)' }} />
              </button>
            )
          ) : null}
        </div>

        {/* 투표 — 이 한 곳만 */}
        <div style={SECTION_BAND} />
        <section data-testid="vote-section" style={{ padding: '20px 0' }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: 'var(--color-ink)', fontFamily: 'var(--font-sans)' }}>
            누구 말에 더 공감하세요?
          </h2>
          {voted ? (
            <>
              <div style={{ marginTop: 12 }}>
                <VoteBar authorPct={resultAuthorPct} />
              </div>
              <p style={{ margin: '10px 0 0', fontSize: 13, lineHeight: '20px', color: 'var(--color-sub)' }}>
                {totalVotes}명 투표 · {Date.now() < Date.parse('2026-12-24T00:00:00+09:00') ? '12월 24일부터 ' : ''}댓글을 쓰면 닉네임 옆에 투표한 쪽이 표시됩니다
              </p>
              <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 12, fontSize: 13, color: 'var(--color-sub)' }}>
                {pick && <span>내 선택: {pick === 'g' ? '작성자' : '상대방'}</span>}
                <button
                  type="button"
                  data-testid="vote-cancel-btn"
                  onClick={handleCancel}
                  disabled={isVoting}
                  style={{ minHeight: 44, fontSize: 13, color: 'var(--color-ink)', background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', textDecoration: 'underline' }}
                >
                  투표 취소
                </button>
              </div>
            </>
          ) : (
            <>
              <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
                {(['g', 'r'] as const).map((side) => (
                  <button
                    key={side}
                    type="button"
                    data-testid={`story-vote-btn-${side}`}
                    onClick={() => handleVote(side)}
                    disabled={isVoting}
                    style={{
                      flex: 1,
                      minHeight: 48,
                      borderRadius: 6,
                      border: '1px solid var(--color-ink)',
                      background: 'var(--color-bg)',
                      color: 'var(--color-ink)',
                      fontSize: 15,
                      fontWeight: 600,
                      cursor: isVoting ? 'default' : 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    {side === 'g' ? '작성자' : '상대방'}
                  </button>
                ))}
              </div>
              <p style={{ margin: '10px 0 0', fontSize: 13, lineHeight: '20px', color: 'var(--color-sub)' }}>
                {liveResult ? `${totalVotes}명 투표 · ` : ''}투표하면 결과가 보입니다
              </p>
            </>
          )}
        </section>

        {/* 액션 행: 글자 메타 + 공유 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, minHeight: 48, borderTop: '1px solid var(--color-line)', fontSize: 13, color: 'var(--color-sub)' }}>
          <span>댓글 {commentCount}</span>
          <span>조회 {post.viewCount ?? 0}</span>
          <button
            type="button"
            onClick={handleShare}
            style={{ marginLeft: 'auto', minHeight: 44, background: 'none', border: 'none', color: 'var(--color-ink)', fontSize: 13, cursor: 'pointer', fontFamily: 'inherit', padding: 0 }}
          >
            공유
          </button>
        </div>

        {/* 댓글 */}
        <div style={SECTION_BAND} />
        <section data-testid="comment-section" style={{ paddingTop: 12 }}>
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: 'var(--color-ink)' }}>댓글 {commentCount}</h2>
          <div style={{ marginTop: 4 }}>
            {comments.length === 0 && (
              <div style={{ fontSize: 14, color: 'var(--color-sub)', padding: '16px 0', textAlign: 'center' }}>
                아직 댓글이 없습니다
              </div>
            )}
            {comments.map((c) => renderComment(c, false))}
            {/* 무한스크롤 트리거 */}
            <div ref={commentBottomRef} style={{ height: 16 }} />
            {loadingMoreComments && (
              <div style={{ textAlign: 'center', padding: '8px 0', color: 'var(--color-sub)', fontSize: 13 }}>불러오는 중...</div>
            )}
          </div>
        </section>

        {/* 같은 카테고리 글 */}
        {related.length > 0 && (
          <section data-testid="related-posts" style={{ marginTop: 16 }}>
            <div style={SECTION_BAND} />
            <h2 style={{ margin: '16px 0 0', fontSize: 15, fontWeight: 600, color: 'var(--color-ink)' }}>
              {catLabel(post.category)} 사연 더 보기
            </h2>
            <div style={{ margin: '4px -16px 0' }}>
              {related.map((p) => (
                <PostRow
                  key={p.id}
                  href={`/community/${p.id}`}
                  cat={catLabel(p.category)}
                  title={p.userTitle || p.title}
                  preview={p.bodyPublished}
                  author={p.authorNickname || '익명'}
                  time={timeAgo(p.createdAt)}
                  votes={p.voteCount}
                  comments={p.commentCount}
                  views={p.viewCount}
                  paired={p.paired}
                />
              ))}
            </div>
          </section>
        )}
      </div>

      <Footer />

      {/* 하단 고정 영역: 댓글 입력바 */}
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, maxWidth: 640, marginLeft: 'auto', marginRight: 'auto', background: 'var(--color-bg)' }}>
        <CommentBar
          replyTo={replyToNick}
          onClick={() => onOpenCompose(undefined, undefined)}
        />
      </div>

      {/* 댓글 작성 바텀시트 */}
      {composeOpen && (
        <CommentComposeSheet
          value={commentText}
          onChange={(v) => { onCommentTextChange(v); }}
          onSubmit={onCommentSubmit}
          onClose={onCommentComposeClose}
          replyTo={replyToNick}
          error={submitError}
        />
      )}

      {/* 초대 바텀시트 */}
      {inviteSheetOpen && onInviteClose && onInviteSent && (
        <InviteSheet
          postId={post.id}
          initialToken={activeInviteToken}
          onClose={onInviteClose}
          onSent={onInviteSent}
        />
      )}

      {/* 게스트 안내 시트 */}
      {guestSheetOpen && user && onGuestSheetClose && (
        <GuestInfoSheet user={user} onClose={onGuestSheetClose} />
      )}
    </div>
  );
}

export default function PostDetailClient({ params, initialPost = null }: PageProps) {
  useGuestInit();
  const { setVote, clearVote, getVoteSide } = useVoteStore();
  const user = useUserStore((s) => s.user);
  const router = useRouter();
  const searchParams = useSearchParams();
  const highlightId = searchParams.get('highlight') ? Number(searchParams.get('highlight')) : null;
  const scrolledRef = useRef(false);

  const [post, setPost] = useState<PostDetail | null>((initialPost as PostDetail | null) ?? null);
  const [voteResult, setVoteResult] = useState<VoteResult | null>(null);
  const [related, setRelated] = useState<PostSummary[]>([]);

  // Comment state
  const [comments, setComments] = useState<Comment[]>([]);
  const [localCommentCount, setLocalCommentCount] = useState(initialPost?.commentCount ?? 0);
  const [commentPage, setCommentPage] = useState(0);
  const [hasMoreComments, setHasMoreComments] = useState(true);
  const [loadingMoreComments, setLoadingMoreComments] = useState(false);
  const [initialCommentLoading, setInitialCommentLoading] = useState(true);
  const [highlightedId, setHighlightedId] = useState<number | null>(null);
  const [commentText, setCommentText] = useState('');
  const [replyToNick, setReplyToNick] = useState<string | undefined>(undefined);
  const [parentCommentId, setParentCommentId] = useState<number | null>(null);
  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [likeToast, setLikeToast] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ commentId?: number; authorId?: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<number | null>(null);
  const [deleteErrorToast, setDeleteErrorToast] = useState(false);

  // 서버 첫 HTML이 있으면 로딩 화면 없이 바로 보인다
  const [loading, setLoading] = useState(!initialPost);
  const [error, setError] = useState<string | null>(null);
  const [isVoting, setIsVoting] = useState(false);
  const commentBottomRef = useRef<HTMLDivElement>(null);

  // 초대 state
  const [inviteSheetOpen, setInviteSheetOpen] = useState(false);
  const [localInviteToken, setLocalInviteToken] = useState<string | null>(null);
  const [guestSheetOpen, setGuestSheetOpen] = useState(false);

  // 초기 포스트 + 댓글 로드 (내 투표 상태는 인증된 요청으로 받아야 하므로 항상 다시 받는다)
  useEffect(() => {
    const loadPost = async () => {
      try {
        const postData = await postApi.get(params.id);
        setPost(postData);
        setLocalCommentCount(postData.commentCount ?? 0);
        // 상세 응답의 voteResult를 로컬 상태에 올려 비율 막대가 percentage를 쓰게 함
        if (postData.voteResult) setVoteResult(postData.voteResult);

        // 댓글 첫 페이지 (10개)
        const commentsData = await commentApi.list(params.id, 0, COMMENT_PAGE_SIZE);
        setComments(commentsData);
        setHasMoreComments(commentsData.length === COMMENT_PAGE_SIZE);
        setCommentPage(1);
        setInitialCommentLoading(false);

        // 조회수 기록 (fire & forget) — 디바이스 기준 중복 방지
        postApi.recordView(params.id, getOrCreateDeviceId()).catch(() => {});
      } catch (err) {
        console.error('Failed to load post:', err);
        setError('사연을 불러올 수 없습니다');
      } finally {
        setLoading(false);
      }
    };

    loadPost();
  }, [params.id]);

  // 같은 카테고리 글 (자기 글 제외, 4개)
  const postCategory = post?.category;
  const postId = post?.id;
  useEffect(() => {
    if (!postCategory || !postId) return;
    let cancelled = false;
    postApi.list({ category: postCategory, sort: 'latest', size: RELATED_COUNT + 2 })
      .then((res) => {
        if (!cancelled) setRelated((res.content ?? []).filter((p) => p.id !== postId).slice(0, RELATED_COUNT));
      })
      .catch(() => { /* 목록은 부가 정보 — 실패해도 상세는 그대로 */ });
    return () => { cancelled = true; };
  }, [postId, postCategory]);

  // 알림 클릭 시 highlight 댓글로 스크롤
  useEffect(() => {
    if (!highlightId || scrolledRef.current || initialCommentLoading) return;
    const el = document.getElementById(`comment-${highlightId}`);
    if (el) {
      scrolledRef.current = true;
      setHighlightedId(highlightId);
      setTimeout(() => {
        const top = el.getBoundingClientRect().top + window.scrollY - 60;
        window.scrollTo({ top, behavior: 'smooth' });
      }, 50);
      setTimeout(() => setHighlightedId(null), 2000);
    }
  }, [highlightId, comments, initialCommentLoading]);

  // 댓글 추가 로드 (무한스크롤)
  const loadMoreComments = useCallback(async () => {
    if (loadingMoreComments || !hasMoreComments || !post || initialCommentLoading) return;
    setLoadingMoreComments(true);
    try {
      const data = await commentApi.list(post.id, commentPage, COMMENT_PAGE_SIZE);
      if (data.length < COMMENT_PAGE_SIZE) setHasMoreComments(false);
      setComments(prev => [...prev, ...data]);
      setCommentPage(p => p + 1);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingMoreComments(false);
    }
  }, [post, commentPage, loadingMoreComments, hasMoreComments, initialCommentLoading]);

  useEffect(() => {
    const el = commentBottomRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) loadMoreComments(); },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [loadMoreComments]);

  // Comment handlers
  const openCompose = (parentId?: number, replyNick?: string) => {
    setEditingCommentId(null);
    setCommentText('');
    setParentCommentId(parentId ?? null);
    setReplyToNick(replyNick);
    setComposeOpen(true);
  };

  const openEdit = (comment: Comment) => {
    setEditingCommentId(comment.id);
    setCommentText(comment.body);
    setParentCommentId(null);
    setReplyToNick(undefined);
    setSubmitError(null);
    setComposeOpen(true);
  };

  const closeCompose = () => {
    setComposeOpen(false);
    setParentCommentId(null);
    setReplyToNick(undefined);
    setEditingCommentId(null);
  };

  const applyEditInState = (commentId: number, newBody: string) => {
    setComments((prev) =>
      prev.map((c) => {
        if (c.id === commentId) return { ...c, body: newBody };
        if (c.replies?.some((r) => r.id === commentId)) {
          return { ...c, replies: c.replies.map((r) => (r.id === commentId ? { ...r, body: newBody } : r)) };
        }
        return c;
      })
    );
  };

  const removeFromState = (commentId: number) => {
    setComments((prev) =>
      prev
        .filter((c) => c.id !== commentId)
        .map((c) =>
          c.replies?.some((r) => r.id === commentId)
            ? { ...c, replies: c.replies.filter((r) => r.id !== commentId) }
            : c
        )
    );
  };

  /** 삭제 시 배지에서 뺄 개수 — 최상위면 본인+대댓글(작성자 삭제 cascade), 답글이면 1 */
  const deletedCommentDelta = (commentId: number): number => {
    const top = comments.find((c) => c.id === commentId);
    if (top) return 1 + (top.replies?.length ?? 0);
    return 1;
  };

  const handleCommentSubmit = async () => {
    if (!commentText.trim()) return;
    setSubmitError(null);
    const body = commentText.trim();
    try {
      if (editingCommentId != null) {
        await commentApi.update(params.id, editingCommentId, body);
        applyEditInState(editingCommentId, body);
        setCommentText('');
        closeCompose();
        return;
      }
      await commentApi.add(params.id, body, parentCommentId || undefined);
      setCommentText('');
      closeCompose();
      setLocalCommentCount((prev) => prev + 1);
      const fresh = await commentApi.list(params.id, 0, COMMENT_PAGE_SIZE);
      setComments(fresh);
      setHasMoreComments(fresh.length === COMMENT_PAGE_SIZE);
      setCommentPage(1);
    } catch {
      setSubmitError(editingCommentId != null
        ? '댓글 수정에 실패했습니다. 다시 시도해 주세요.'
        : '댓글 등록에 실패했습니다. 다시 시도해 주세요.');
    }
  };

  const handleDeleteComment = (commentId: number) => {
    setDeleteTarget(commentId);
  };

  const confirmDelete = async () => {
    if (deleteTarget == null) return;
    const id = deleteTarget;
    const delta = deletedCommentDelta(id);
    setDeleteTarget(null);
    try {
      await commentApi.remove(params.id, id);
      removeFromState(id);
      setLocalCommentCount((prev) => Math.max(0, prev - delta));
    } catch {
      setDeleteErrorToast(true);
      setTimeout(() => setDeleteErrorToast(false), 2500);
    }
  };

  const handleLike = async (commentId: number) => {
    try {
      const result = await commentApi.toggleLike(params.id, commentId);
      setComments((prev) =>
        prev.map((c) => {
          if (c.id === commentId) return { ...c, likeCount: result.count, isLiked: result.liked };
          const updatedReplies = c.replies?.map((r) =>
            r.id === commentId ? { ...r, likeCount: result.count, isLiked: result.liked } : r
          );
          return c.replies ? { ...c, replies: updatedReplies } : c;
        })
      );
    } catch (e: any) {
      if (e?.response?.status === 403 || e?.response?.status === 401) {
        setLikeToast(true);
        setTimeout(() => setLikeToast(false), 2500);
      }
    }
  };

  const handleReportComment = (commentId: number, authorId: string) => {
    setReportTarget({ commentId, authorId });
    setReportOpen(true);
  };

  // 초대 관련
  const activeInviteToken = post?.inviteToken ?? localInviteToken;

  const handleInviteClick = () => {
    if (user?.isGuest) { setGuestSheetOpen(true); return; }
    setInviteSheetOpen(true);
  };

  // 파트너 도착 폴링 — 작성자가 초대 링크를 보낸 후 (NONE만)
  useEffect(() => {
    if (!post?.isAuthor || !activeInviteToken) return;
    if (resolvePartnerState(post) !== 'NONE') return;
    const timer = setInterval(async () => {
      try {
        const data = await postApi.get(params.id);
        if (data.paired || data.partnerBodyPublished || data.partnerBodyDeleted || data.deleted) {
          setPost(data);
          if (data.voteResult) setVoteResult(data.voteResult);
          clearInterval(timer);
        }
      } catch { /* ignore */ }
    }, 4000);
    return () => clearInterval(timer);
  }, [post?.id, post?.isAuthor, activeInviteToken, post?.partnerBodyPublished, post?.partnerBodyDeleted, post?.partnerState]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCancelVote = async () => {
    try {
      const result = await postApi.cancelVote(params.id);
      setVoteResult(result);
      setPost(prev => prev ? { ...prev, isVoted: false, hasVoted: false, myVoteSide: null } : null);
      clearVote(params.id);
    } catch (err: any) {
      if (err?.response?.status !== 404) {
        console.error('Cancel vote failed:', err);
        throw err;
      }
    }
  };

  const handleVote = async (optionId: number) => {
    if (post?.isVoted || post?.hasVoted || post?.voteResult?.myVotedOptionId != null) return;
    setIsVoting(true);
    const side = optionId === post?.voteOptions?.[0]?.id ? 'g' : 'r';
    try {
      const result = await postApi.vote(params.id, optionId);
      setVoteResult(result);
      setPost((prev) => prev ? { ...prev, isVoted: true, hasVoted: true, myVoteSide: side } : null);
      setVote(params.id, side);
    } catch (err: any) {
      if (err?.response?.status === 409) {
        setVote(params.id, side);
        setPost((prev) => prev ? { ...prev, isVoted: true, hasVoted: true, myVoteSide: side } : null);
      } else {
        console.error('Vote failed:', err);
        throw err;
      }
    } finally {
      setIsVoting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--color-sub)' }}>
        불러오는 중...
      </div>
    );
  }

  if (error || !post) {
    return (
      <div style={{ padding: '16px', fontSize: 14, color: 'var(--color-danger)', textAlign: 'center' }}>
        {error || '사연을 찾을 수 없습니다'}
      </div>
    );
  }

  // 완전 삭제 — 「삭제된 게시글」+ 광장
  if (post.deleted) {
    return <DeletedPostView />;
  }

  // 작성자·관람자 동일 화면. 상대 초대는 작성자에게만 보인다 (isAuthor)
  return (
    <>
      <C3StoryDetail
        // SSR 글은 익명 조회라 내 투표 상태가 없다. 클라이언트 응답이 오면 다시 마운트해 상태를 맞춘다.
        key={(post as unknown) === (initialPost as unknown) ? 'ssr' : 'client'}
        post={post}
        voteResult={voteResult}
        comments={comments}
        commentCount={localCommentCount}
        related={related}
        onVote={handleVote}
        onCancelVote={handleCancelVote}
        onLike={handleLike}
        isVoting={isVoting}
        loadingMoreComments={loadingMoreComments}
        commentBottomRef={commentBottomRef}
        onOpenCompose={openCompose}
        onEditComment={openEdit}
        onDeleteComment={handleDeleteComment}
        onReportComment={handleReportComment}
        highlightedId={highlightedId}
        composeOpen={composeOpen}
        commentText={commentText}
        onCommentTextChange={setCommentText}
        onCommentSubmit={handleCommentSubmit}
        onCommentComposeClose={closeCompose}
        replyToNick={replyToNick}
        submitError={submitError}
        isAuthor={post.isAuthor ?? false}
        activeInviteToken={activeInviteToken}
        onInviteClick={handleInviteClick}
        inviteSheetOpen={inviteSheetOpen}
        onInviteClose={() => setInviteSheetOpen(false)}
        onInviteSent={(token) => { setLocalInviteToken(token); setInviteSheetOpen(false); }}
        guestSheetOpen={guestSheetOpen}
        onGuestSheetClose={() => setGuestSheetOpen(false)}
        user={user}
      />
      <ConfirmDialog
        open={deleteTarget != null}
        title="이 댓글을 삭제할까요?"
        confirmLabel="삭제"
        cancelLabel="취소"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
      {deleteErrorToast && (
        <div style={{ position: 'fixed', bottom: 80, left: '50%', transform: 'translateX(-50%)', background: 'var(--color-ink)', color: 'var(--color-bg)', fontSize: 14, padding: '10px 20px', borderRadius: 6, zIndex: 400, whiteSpace: 'nowrap' }}>
          댓글 삭제에 실패했습니다. 다시 시도해 주세요.
        </div>
      )}
      {likeToast && (
        <div style={{ position: 'fixed', bottom: 80, left: '50%', transform: 'translateX(-50%)', background: 'var(--color-ink)', color: 'var(--color-bg)', fontSize: 14, padding: '10px 20px', borderRadius: 6, zIndex: 300, whiteSpace: 'nowrap' }}>
          좋아요는 로그인 또는 게스트 시작 후 가능합니다.
        </div>
      )}
      <ReportModal
        isOpen={reportOpen}
        onClose={() => { setReportOpen(false); setReportTarget(null); }}
        postId={params.id}
        commentId={reportTarget?.commentId}
        authorId={reportTarget?.authorId}
      />
    </>
  );
}
