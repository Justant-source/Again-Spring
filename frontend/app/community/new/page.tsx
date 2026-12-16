'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { postApi, PostCreateRequest } from '@/lib/api/community/postApi';
import { GuestNoticeModal } from '@/components/auth/GuestNoticeModal';
import { Icon } from '@/components/shared/Icon';
import { useUserStore } from '@/lib/store/userStore';
import { useGuestInit } from '@/lib/hooks/useGuestInit';
import { authHref } from '@/lib/auth/oauth';

// C3 대분류 카테고리 — id는 BE PostCategory enum 이름과 1:1 매핑
const C3_CATEGORIES = [
  { id: 'COUPLE',  label: '연인' },
  { id: 'MARRIED', label: '부부' },
  { id: 'FRIEND',  label: '친구' },
  { id: 'FAMILY',  label: '가족' },
  { id: 'WORK',    label: '직장' },
  { id: 'OTHER',   label: '기타' },
];

type Step = 'compose' | 'analyzing';

export default function CommunityNewPage() {
  const router = useRouter();
  const user = useUserStore((s) => s.user);
  useGuestInit();
  const isGuest = user?.isGuest ?? true;

  const [step, setStep] = useState<Step>('compose');
  const [title, setTitle] = useState('');
  const [bodyRaw, setBodyRaw] = useState('');
  const [category, setCategory] = useState(C3_CATEGORIES[0].id);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showGuestNotice, setShowGuestNotice] = useState(false);


  const handleComposeSubmit = async () => {
    if (!title.trim()) {
      setError('제목을 입력해주세요');
      return;
    }
    if (!bodyRaw.trim()) {
      setError('본문을 입력해주세요');
      return;
    }
    if (bodyRaw.trim().length > 2000) {
      setError('본문은 2000자 이내여야 합니다');
      return;
    }
    if (!category) {
      setError('카테고리를 선택해주세요');
      return;
    }

    if (isGuest) {
      setShowGuestNotice(true);
      return;
    }
    await createAndNavigate();
  };

  const createAndNavigate = async () => {
    try {
      setLoading(true);
      setError(null);
      setStep('analyzing');

      const request: PostCreateRequest = {
        bodyRaw: bodyRaw.trim(),
        category,
        visibility: 'PUBLIC',
        userTitle: title.trim(),
      };

      const [result] = await Promise.all([
        postApi.create(request),
        new Promise(r => setTimeout(r, 1000)),
      ]);

      router.push(`/community/${result.id}`);
    } catch (err: unknown) {
      console.error('Failed to create post:', err);
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('CRISIS_DETECTED')) {
        setError('작성하신 내용이 정책에 위배됩니다. 다시 시도해주세요.');
      } else {
        setError('사연 등록에 실패했습니다. 다시 시도해주세요.');
      }
      setStep('compose');
    } finally {
      setLoading(false);
    }
  };

  // Step 1: 사연 작성
  if (step === 'compose') {
    return (
      <div className="bg-bg min-h-screen flex justify-center">
        <div className="w-full max-w-[640px] min-h-screen flex flex-col">
          {/* 상단: 닫기 · 제목 · 등록 */}
          <div className="sticky top-0 z-[5] bg-bg h-[52px] flex items-center border-b border-line px-1">
            <button
              type="button"
              onClick={() => router.back()}
              aria-label="닫기"
              className="w-11 h-11 flex items-center justify-center text-ink"
            >
              <Icon name="close" size={22} />
            </button>
            <div className="flex-1 text-center text-[16px] font-bold text-ink">글쓰기</div>
            <button
              type="button"
              onClick={handleComposeSubmit}
              disabled={loading}
              className="h-11 px-3 text-[15px] font-bold text-ink disabled:opacity-40"
            >
              등록
            </button>
          </div>

          {/* 카테고리 선택 */}
          <div className="flex gap-1 overflow-x-auto border-b border-line px-2">
            {C3_CATEGORIES.map((cat) => {
              const isSelected = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  aria-pressed={isSelected}
                  className={`shrink-0 h-11 px-3 text-[14px] ${isSelected ? 'font-bold text-ink border-b-2 border-ink' : 'text-sub'}`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* 제목 */}
          <div className="border-b border-line px-4">
            <label htmlFor="compose-title" className="sr-only">제목</label>
            <input
              id="compose-title"
              data-testid="compose-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError(null);
              }}
              placeholder="제목"
              className="w-full h-14 bg-transparent text-[18px] font-semibold text-ink outline-none"
            />
          </div>

          {/* 본문 */}
          <div className="flex-1 flex flex-col">
            <label htmlFor="compose-body" className="sr-only">본문</label>
            <textarea
              id="compose-body"
              data-testid="compose-body"
              value={bodyRaw}
              onChange={(e) => {
                setBodyRaw(e.target.value);
                setError(null);
              }}
              placeholder="무슨 일이 있었는지 적어주세요. 올린 뒤에 상대방을 초대해 상대방 글도 받을 수 있어요."
              className="w-full flex-1 min-h-[340px] p-4 text-[16px] leading-[1.7] text-ink bg-transparent outline-none resize-none"
            />
          </div>

          <div className="flex items-center justify-between border-t border-line px-4 py-3 text-[13px] text-sub">
            <span>익명으로 올라갑니다</span>
            <span data-testid="compose-char-count">{bodyRaw.length} / 2000</span>
          </div>

          {error && (
            <div role="alert" className="px-4 py-3 text-[14px] text-danger border-t border-line">
              {error}
            </div>
          )}
        </div>

        <GuestNoticeModal
          isOpen={showGuestNotice}
          onClose={() => setShowGuestNotice(false)}
          onSignup={() => router.push(authHref('/signup', '/community/new'))}
          onContinueAsGuest={() => {
            setShowGuestNotice(false);
            createAndNavigate();
          }}
        />
      </div>
    );
  }

  // Step 2: 등록 중
  if (step === 'analyzing') {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-5 bg-bg">
        <div
          className="w-[40px] h-[40px] border-[3px] border-line border-t-ink rounded-full animate-spin mb-5"
          aria-hidden="true"
        />
        <div className="text-[15px] text-ink">등록 중입니다</div>
      </div>
    );
  }

  return null;
}
