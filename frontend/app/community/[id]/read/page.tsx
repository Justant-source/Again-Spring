'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { postApi, PostDetail } from '@/lib/api/community/postApi';
import { ReportModal } from '@/components/community/ReportModal';
import { AUTHOR, PARTNER } from '@/lib/constants/factionColors';
import { Icon } from '@/components/shared/Icon';

interface PageProps {
  params: { id: string };
}

export default function C3StoryRead({ params }: PageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialSide = (searchParams.get('side') as 'g' | 'r') || 'g';

  const [post, setPost] = useState<PostDetail | null>(null);
  const [side, setSide] = useState<'g' | 'r'>(initialSide);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  // 수정 시트
  const [editOpen, setEditOpen] = useState(false);
  const [editText, setEditText] = useState('');
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    const loadPost = async () => {
      try {
        setLoading(true);
        const postData = await postApi.get(params.id);
        setPost(postData);
      } catch (err) {
        console.error('Failed to load post:', err);
        setError('사연을 불러올 수 없습니다');
      } finally {
        setLoading(false);
      }
    };
    loadPost();
  }, [params.id]);

  if (loading) {
    return <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--color-sub)' }}>불러오는 중...</div>;
  }

  if (error || !post) {
    return (
      <div style={{ padding: '16px', background: 'var(--color-band)', border: '1px solid var(--color-edge)', borderRadius: 4, fontSize: 13, color: 'var(--color-ink)', textAlign: 'center' }}>
        {error || '사연을 찾을 수 없습니다'}
      </div>
    );
  }

  const hasPair = !!post.partnerBodyPublished;
  const c = side === 'g' ? AUTHOR : PARTNER;
  const label = side === 'g' ? '작성자' : '상대방';
  const body = side === 'g' ? post.bodyPublished : post.partnerBodyPublished;

  // 현재 보는 진영이 내 글인지
  const isMySide = (side === 'g' && post.isAuthor) || (side === 'r' && post.isPartner);

  const openEdit = () => {
    setEditText(body || '');
    setEditError(null);
    setEditOpen(true);
    setMenuOpen(false);
  };

  const handleEditSubmit = async () => {
    if (!editText.trim()) return;
    setEditSubmitting(true);
    setEditError(null);
    try {
      if (side === 'g') {
        await postApi.editAuthorBody(params.id, editText.trim());
      } else {
        await postApi.editPartnerBody(params.id, editText.trim());
      }
      // 로컬 상태 즉시 반영
      setPost(prev => prev ? {
        ...prev,
        ...(side === 'g' ? { bodyPublished: editText.trim() } : { partnerBodyPublished: editText.trim() }),
      } : null);
      setEditOpen(false);
    } catch {
      setEditError('수정에 실패했습니다. 다시 시도해주세요.');
    } finally {
      setEditSubmitting(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-bg)', padding: '16px 16px 32px' }}>
      {/* 헤더: ‹ (높이 24px + 아래 여백 16px — CaptureHeightCalculator HEADER_H와 맞춘다) */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: 24, marginBottom: 16 }}>
        <button
          onClick={() => router.back()}
          aria-label="뒤로"
          style={{ background: 'none', border: 'none', color: 'var(--color-ink)', cursor: 'pointer', padding: 0, width: 44, height: 44, margin: -10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="arrowBack" size={24} />
        </button>
      </div>

      {/* 진영 탭 — 양쪽 글이 있을 때만 표시 */}
      {hasPair && (
        <div style={{ display: 'flex', borderBottom: '1px solid var(--color-line)', marginBottom: 16 }}>
          {(['g', 'r'] as const).map((s) => {
            const sc = s === 'g' ? AUTHOR : PARTNER;
            const sl = s === 'g' ? '작성자의 이야기' : '상대방의 이야기';
            const active = side === s;
            return (
              <button
                key={s}
                onClick={() => setSide(s)}
                style={{
                  flex: 1,
                  height: 40,
                  padding: 0,
                  marginBottom: -1,
                  background: 'transparent',
                  border: 'none',
                  borderBottom: `2px solid ${active ? 'var(--color-ink)' : 'transparent'}`,
                  fontSize: 14,
                  fontWeight: 500,
                  color: active ? 'var(--color-ink)' : 'var(--color-sub)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  justifyContent: 'center',
                  fontFamily: 'inherit',
                }}
              >
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: sc, flexShrink: 0 }} />
                {sl}
              </button>
            );
          })}
        </div>
      )}

      {/* 진영 라벨 — 단독 표시 시 */}
      {!hasPair && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 14, lineHeight: '20px' }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: c }} />
          <span style={{ fontSize: 13, color: c, fontWeight: 500 }}>{label}의 이야기</span>
        </div>
      )}

      {/* 전문 카드 + 헤드라인 + 우측 하단 ⋯ */}
      {/* 헤드라인은 카드 안, 본문 바로 위에 둔다 — X 캡처(capture-x-thread.js)가
          본문 <p>의 parentElement(이 div)만 잘라서 스크린샷하므로, 카드 밖에 두면
          캡처에서 통째로 잘려나간다(2026-09-04 실렌더 검증 중 발견). */}
      <div style={{ position: 'relative', background: 'var(--color-band)', borderRadius: 4, padding: '18px 16px 44px' }}>
        <h1 style={{ fontSize: 20, color: 'var(--color-ink)', fontWeight: 700, fontFamily: 'var(--font-sans)', margin: 0, marginBottom: 12, lineHeight: '28px' }}>
          {post.title}
        </h1>
        <p style={{ margin: 0, fontSize: 15, fontFamily: 'var(--font-sans)', lineHeight: '26px', color: 'var(--color-ink)', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
          {body}
        </p>

        {/* ⋯ 버튼 */}
        <button
          onClick={() => setMenuOpen((o) => !o)}
          style={{
            position: 'absolute',
            bottom: 2,
            right: 4,
            background: 'none',
            border: 'none',
            padding: '12px 16px',
            cursor: 'pointer',
            fontSize: 15,
            color: 'var(--color-sub)',
            letterSpacing: 1,
            fontFamily: 'inherit',
          }}
        >
          ⋯
        </button>

        {/* 드롭다운 */}
        {menuOpen && (
          <>
            <div style={{ position: 'fixed', inset: 0, zIndex: 49 }} onClick={() => setMenuOpen(false)} />
            <div
              style={{
                position: 'absolute',
                right: 12,
                bottom: 36,
                background: 'var(--color-bg)',
                border: '1px solid var(--color-edge)',
                borderRadius: 4,
                boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                zIndex: 50,
                minWidth: 80,
                overflow: 'hidden',
              }}
            >
              {isMySide ? (
                <button
                  onClick={openEdit}
                  style={{
                    display: 'block', width: '100%', padding: '11px 16px',
                    background: 'none', border: 'none', textAlign: 'left',
                    fontSize: 14, color: 'var(--color-danger)', cursor: 'pointer', fontFamily: 'inherit',
                  }}
                >
                  수정
                </button>
              ) : (
                <button
                  onClick={() => { setMenuOpen(false); setReportOpen(true); }}
                  style={{
                    display: 'block', width: '100%', padding: '11px 16px',
                    background: 'none', border: 'none', textAlign: 'left',
                    fontSize: 14, color: 'var(--color-danger)', cursor: 'pointer', fontFamily: 'inherit',
                  }}
                >
                  신고
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {/* 수정 바텀시트 */}
      {editOpen && (
        <div
          onClick={() => setEditOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 200, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: 'var(--color-bg)', borderRadius: '12px 12px 0 0', padding: '20px 16px 36px', width: '100%', maxWidth: 640 }}
          >
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-ink)', marginBottom: 14 }}>
              {label}의 이야기 수정
            </div>
            <textarea
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              maxLength={600}
              style={{
                width: '100%', minHeight: 200, padding: '12px 14px',
                border: '1px solid var(--color-edge)', borderRadius: 4,
                background: 'var(--color-bg)', fontSize: 15,
                fontFamily: 'var(--font-sans)', lineHeight: '26px',
                color: 'var(--color-ink)', outline: 'none', resize: 'vertical',
              }}
            />
            <div style={{ textAlign: 'right', fontSize: 12, color: 'var(--color-sub)', marginTop: 4 }}>
              {editText.length} / 600
            </div>
            {editError && (
              <div style={{ fontSize: 12, color: 'var(--color-danger)', marginTop: 8 }}>{editError}</div>
            )}
            <button
              onClick={handleEditSubmit}
              disabled={editSubmitting || !editText.trim()}
              style={{
                marginTop: 14, width: '100%', height: 44, padding: 0,
                background: editSubmitting ? 'var(--color-edge)' : 'var(--color-ink)',
                color: 'var(--color-bg)', border: 'none', borderRadius: 4,
                fontSize: 14, fontWeight: 600, cursor: editSubmitting ? 'wait' : 'pointer',
                fontFamily: 'inherit',
              }}
            >
              {editSubmitting ? '저장 중...' : '저장'}
            </button>
          </div>
        </div>
      )}

      <ReportModal
        isOpen={reportOpen}
        postId={params.id}
        onClose={() => setReportOpen(false)}
      />
    </div>
  );
}
