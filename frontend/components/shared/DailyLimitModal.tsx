'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useUiStore } from '@/lib/store/uiStore';

export function DailyLimitModal() {
  const router = useRouter();
  const { dailyLimitModal, hideDailyLimitModal } = useUiStore();

  useEffect(() => {
    if (!dailyLimitModal) return;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [dailyLimitModal]);

  if (!dailyLimitModal) return null;

  const handleViewSessions = () => {
    hideDailyLimitModal();
    router.push('/history');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-limit-title"
      className="fixed inset-0 z-[300] flex items-center justify-center bg-black/50 px-4"
    >
      <div className="w-full max-w-[340px] bg-bg p-5 flex flex-col gap-4">
        <div id="daily-limit-title" className="text-[18px] font-bold text-ink">
          오늘 쓸 수 있는 횟수를 모두 썼어요
        </div>
        <p className="text-[14px] text-sub leading-relaxed">
          하루 5세션까지 이용할 수 있어요. 내일 다시 이용해 주세요.
        </p>
        <button
          type="button"
          onClick={handleViewSessions}
          className="h-12 rounded-md bg-ink text-bg text-[15px] font-semibold"
        >
          세션 목록 보기
        </button>
        <button
          type="button"
          onClick={hideDailyLimitModal}
          className="h-12 rounded-md border border-edge text-ink text-[15px]"
        >
          닫기
        </button>
      </div>
    </div>
  );
}
