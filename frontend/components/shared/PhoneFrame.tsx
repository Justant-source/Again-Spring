'use client';

import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Icon } from '@/components/shared/Icon';

/**
 * 사용자 화면 기본 틀. 데스크톱은 최대 640px 단일 컬럼, 모바일은 전체 폭.
 * `tone` 은 호환용으로만 받으며 쓰지 않는다 (색은 body.app-ui 토큰 한 벌).
 */
export function PhoneFrame({
  children,
  className,
}: {
  children: ReactNode;
  /** @deprecated 색은 토큰 한 벌로 통일. 호출부 정리 전까지만 받는다. */
  tone?: 'L' | 'P' | 'Q';
  className?: string;
}) {
  return (
    <div className={cn('min-h-screen w-full flex justify-center bg-bg', className)}>
      <div className="w-full max-w-[640px] min-h-screen flex flex-col">{children}</div>
    </div>
  );
}

/** 뒤로 가기가 있는 하위 화면 상단 바 (44px 누르는 영역, 가운데 제목). */
export function PhoneHeader({
  title,
  back = true,
  right,
  onBack,
}: {
  title?: string;
  /** @deprecated 색은 토큰 한 벌로 통일. */
  tone?: 'L' | 'P';
  back?: boolean;
  right?: ReactNode;
  onBack?: () => void;
}) {
  const router = useRouter();
  const handleBack = onBack ?? (() => router.back());

  return (
    <div
      className="sticky top-0 z-[5] flex items-center bg-bg border-b border-line"
      style={{ height: 52, padding: '0 6px' }}
    >
      <button
        type="button"
        onClick={handleBack}
        aria-label="뒤로 가기"
        className="flex items-center justify-center text-ink"
        style={{ width: 44, height: 44, visibility: back ? 'visible' : 'hidden' }}
      >
        <Icon name="arrowBack" size={20} />
      </button>
      <div className="flex-1 text-center text-[16px] font-bold text-ink truncate px-2">{title}</div>
      <div className="flex items-center justify-end text-[13px] text-sub whitespace-nowrap" style={{ minWidth: 44 }}>
        {right}
      </div>
    </div>
  );
}
