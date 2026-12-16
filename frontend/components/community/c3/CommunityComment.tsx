'use client';

import { useState } from 'react';

interface CommunityCommentProps {
  nick: string;
  isAuthor: boolean;
  isPartner: boolean;
  time: string;
  text: string;
  likeCount: number;
  isLiked?: boolean;
  isReply?: boolean;
  /** 현재 사용자가 작성한 댓글 — true면 ⋯ 메뉴에 수정/삭제 노출 */
  isMine?: boolean;
  onLike?: () => void;
  onReply?: () => void;
  onReport?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  /** 댓글 작성자가 투표한 쪽. null/undefined면 라벨 없음 */
  voteSide?: 'AUTHOR' | 'PARTNER' | null;
}

function ThumbIcon({ color, filled }: { color: string; filled?: boolean }) {
  return (
    <svg width={15} height={15} viewBox="0 0 24 24" fill={filled ? color : 'none'} stroke={color} strokeWidth="1.6">
      <path d="M7 11v9M3.5 12.5V19a1 1 0 001 1H17a2 2 0 002-1.7l1.1-6.5a1.4 1.4 0 00-1.4-1.6h-5.2l.8-3.9a1.6 1.6 0 00-3-.9L7 11" strokeLinejoin="round" strokeLinecap="round"/>
    </svg>
  );
}

function BubbleIcon({ color }: { color: string }) {
  return (
    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.6">
      <path d="M21 12a8 7 0 01-11.3 6.4L4 20l1.6-4.2A8 7 0 1121 12z" strokeLinejoin="round" strokeLinecap="round"/>
    </svg>
  );
}

export function CommunityComment({
  nick,
  isAuthor,
  isPartner,
  time,
  text,
  likeCount,
  isLiked = false,
  isReply = false,
  isMine = false,
  onLike,
  onReply,
  onReport,
  onEdit,
  onDelete,
  voteSide,
}: CommunityCommentProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const menuItemStyle: React.CSSProperties = {
    display: 'block',
    width: '100%',
    padding: '11px 16px',
    background: 'none',
    border: 'none',
    textAlign: 'left',
    fontSize: 13,
    cursor: 'pointer',
    fontFamily: 'inherit',
    whiteSpace: 'nowrap',
  };

  const sub = 'var(--color-sub)';
  const ink = 'var(--color-ink)';
  const nickColor = isAuthor ? 'var(--color-author)' : isPartner ? 'var(--color-partner)' : 'var(--color-ink)';
  const hasStar = isAuthor || isPartner;
  const likeColor = isLiked ? 'var(--color-ink)' : sub;

  return (
    <div
      style={{
        position: 'relative',
        background: isReply ? 'var(--color-band)' : 'transparent',
        borderTop: isReply ? 'none' : '1px solid var(--color-line)',
        padding: isReply ? '14px 16px 14px 40px' : '16px',
        marginLeft: -16,
        marginRight: -16,
      }}
    >
      {/* 닉네임 + 작성자 * 표식 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <span style={{ fontSize: 13, color: nickColor, fontWeight: 500 }}>{nick}</span>
        {hasStar && (
          <span style={{ fontSize: 13, color: nickColor, fontWeight: 700, marginLeft: 3 }}>*</span>
        )}
        {voteSide && (
          <span
            data-testid="comment-vote-side"
            style={{
              fontSize: 12,
              marginLeft: 8,
              color: voteSide === 'AUTHOR' ? 'var(--color-author)' : 'var(--color-partner)',
              fontWeight: 500,
              whiteSpace: 'nowrap',
            }}
          >
            {voteSide === 'AUTHOR' ? '작성자 공감' : '상대방 공감'}
          </span>
        )}
      </div>

      {/* 본문 */}
      <div style={{ fontSize: 14, color: ink, lineHeight: '20px', marginTop: 6, whiteSpace: 'pre-line' }}>
        {text}
      </div>

      {/* 메타 행: 시간 · 👍 좋아요 N · 💬 대댓글 · ⋯ */}
      <div style={{ display: 'flex', alignItems: 'center', marginTop: 10 }}>
        <span style={{ fontSize: 12, color: sub }}>{time}</span>
        <span style={{ fontSize: 12, color: sub, margin: '0 8px' }}>·</span>
        <button
          onClick={onLike}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            fontSize: 12,
            color: likeColor,
            fontFamily: 'inherit',
            // hit area 44px — 보이는 크기 유지(음수 margin으로 레이아웃 불변)
            minHeight: 44, padding: '12px 6px', margin: '-12px -6px',
          }}
        >
          <ThumbIcon color={likeColor} filled={isLiked} /> 좋아요 {likeCount}
        </button>
        {!isReply && (
          <>
            <span style={{ fontSize: 12, color: sub, margin: '0 8px' }}>·</span>
            <button
              onClick={onReply}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 12,
                color: sub,
                fontFamily: 'inherit',
                minHeight: 44, padding: '12px 6px', margin: '-12px -6px',
              }}
            >
              <BubbleIcon color={sub} /> 대댓글
            </button>
          </>
        )}
        <button
          data-testid="comment-menu-toggle"
          onClick={() => setMenuOpen((o) => !o)}
          style={{
            marginLeft: 'auto',
            background: 'none',
            border: 'none',
            minHeight: 44, minWidth: 44,
            padding: '12px 8px',
            marginTop: -12, marginBottom: -12, marginRight: -8,
            cursor: 'pointer',
            fontSize: 15,
            color: sub,
            letterSpacing: 1,
            fontFamily: 'inherit',
          }}
        >
          ⋯
        </button>
      </div>

      {/* ⋯ 드롭다운 */}
      {menuOpen && (
        <>
          <div
            style={{ position: 'fixed', inset: 0, zIndex: 49 }}
            onClick={() => setMenuOpen(false)}
          />
          <div
            style={{
              position: 'absolute',
              right: 12,
              top: 8,
              background: 'var(--color-bg)',
              border: '1px solid var(--color-edge)',
              borderRadius: 4,
              boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
              zIndex: 50,
              minWidth: 80,
              overflow: 'hidden',
            }}
          >
            {isMine ? (
              <>
                <button
                  data-testid="comment-menu-edit"
                  onClick={() => { setMenuOpen(false); onEdit?.(); }}
                  style={{ ...menuItemStyle, color: ink }}
                >
                  수정
                </button>
                <button
                  data-testid="comment-menu-delete"
                  onClick={() => { setMenuOpen(false); onDelete?.(); }}
                  style={{ ...menuItemStyle, color: 'var(--color-ink)', borderTop: '1px solid var(--color-line)' }}
                >
                  삭제
                </button>
              </>
            ) : (
              <button
                data-testid="comment-menu-report"
                onClick={() => { setMenuOpen(false); onReport?.(); }}
                style={{ ...menuItemStyle, color: 'var(--color-danger)' }}
              >
                신고
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
