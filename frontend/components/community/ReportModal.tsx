'use client';

import { useState } from 'react';
import { commentApi } from '@/lib/api/community/commentApi';
import { postApi } from '@/lib/api/community/postApi';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  postId?: string;
  commentId?: number;
  authorId?: string;
}

const REPORT_REASONS = ['욕설 · 비방', '혐오 · 차별 표현', '개인정보 노출', '광고 · 스팸', '허위 · 도배'];

export function ReportModal({
  isOpen,
  onClose,
  postId,
  commentId,
  authorId,
}: ReportModalProps) {
  const [selectedReason, setSelectedReason] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleReport = async () => {
    if (!selectedReason) return;

    setIsSubmitting(true);
    try {
      if (commentId && postId) {
        await commentApi.report(postId, commentId, selectedReason);
      } else if (postId) {
        await postApi.report(postId, selectedReason);
      }
      setSelectedReason(null);
      onClose();
    } catch (err) {
      console.error('Failed to report:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBlockUser = async () => {
    if (!authorId) return;

    try {
      await commentApi.blockUser(authorId);
    } catch (err) {
      console.error('Failed to block user:', err);
    }
  };

  return (
    <>
      {/* 배경 오버레이 */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.4)',
          zIndex: 999,
        }}
      />

      {/* 바텀시트 */}
      <div
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 1000,
          background: 'var(--color-bg)',
          borderTop: '1px solid var(--color-line)',
          maxHeight: '80vh',
          overflow: 'auto',
          paddingBottom: 'max(20px, env(safe-area-inset-bottom, 0px))',
        }}
      >
        {/* 헤더 + 설명 */}
        <div style={{ padding: '16px' }}>
          <h2 style={{ fontSize: 16, fontWeight: 600, color: 'var(--color-ink)', marginBottom: 8 }}>
            신고 사유
          </h2>
          <p style={{ fontSize: 13, color: 'var(--color-sub)', lineHeight: 1.6 }}>
            검토 후 조치하며, 신고는 익명이에요.
          </p>
        </div>

        {/* 사유 선택 */}
        <div style={{ padding: '0 16px 16px' }}>
          {REPORT_REASONS.map((reason) => (
            <button
              key={reason}
              onClick={() => setSelectedReason(reason)}
              style={{
                width: '100%',
                padding: '12px 14px',
                marginBottom: 8,
                background: selectedReason === reason ? 'var(--color-band)' : 'var(--color-bg)',
                border: `1px solid ${selectedReason === reason ? 'var(--color-ink)' : 'var(--color-edge)'}`,
                borderRadius: 6,
                fontSize: 14,
                fontWeight: selectedReason === reason ? 600 : 400,
                color: 'var(--color-ink)',
                textAlign: 'left',
                cursor: 'pointer',
                transition: 'all 0.2s',
              }}
              onMouseEnter={(e) => {
                const target = e.currentTarget as HTMLButtonElement;
                if (selectedReason !== reason) {
                  target.style.borderColor = 'var(--color-ink)';
                  target.style.background = 'var(--color-band)';
                }
              }}
              onMouseLeave={(e) => {
                const target = e.currentTarget as HTMLButtonElement;
                if (selectedReason !== reason) {
                  target.style.borderColor = 'var(--color-edge)';
                  target.style.background = 'var(--color-bg)';
                }
              }}
            >
              {reason}
            </button>
          ))}
        </div>

        {/* 하단 버튼 */}
        <div style={{ padding: '0 16px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button
            onClick={handleReport}
            disabled={!selectedReason || isSubmitting}
            style={{
              padding: '12px 14px',
              background: selectedReason && !isSubmitting ? 'var(--color-ink)' : 'var(--color-edge)',
              color: 'var(--color-bg)',
              border: 'none',
              borderRadius: 6,
              height: 44,
              fontSize: 14,
              fontWeight: 600,
              cursor: selectedReason && !isSubmitting ? 'pointer' : 'default',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              if (selectedReason && !isSubmitting) {
                (e.currentTarget as HTMLButtonElement).style.opacity = '0.85';
              }
            }}
            onMouseLeave={(e) => {
              if (selectedReason && !isSubmitting) {
                (e.currentTarget as HTMLButtonElement).style.opacity = '1';
              }
            }}
          >
            신고하기
          </button>

          {authorId && (
            <button
              onClick={handleBlockUser}
              style={{
                padding: '12px 14px',
                background: 'var(--color-bg)',
                color: 'var(--color-ink)',
                border: '1px solid var(--color-edge)',
                borderRadius: 6,
                height: 44,
                fontSize: 14,
                fontWeight: 500,
                cursor: 'pointer',
                transition: 'all 0.2s',
              }}
              onMouseEnter={(e) => {
                const target = e.currentTarget as HTMLButtonElement;
                target.style.borderColor = 'var(--color-ink)';
                target.style.background = 'var(--color-band)';
              }}
              onMouseLeave={(e) => {
                const target = e.currentTarget as HTMLButtonElement;
                target.style.borderColor = 'var(--color-edge)';
                target.style.background = 'var(--color-bg)';
              }}
            >
              이 사용자 차단
            </button>
          )}
        </div>
      </div>
    </>
  );
}
