'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { User } from '@/lib/types/user';
import { GuestInfoSheet } from '@/components/shared/GuestInfoSheet';

interface UserChipProps {
  user?: User | null;
}

/**
 * 상단 우측 사용자 표시. 글자만 쓴다 (아바타·원형 배지 없음).
 * 게스트·비로그인: "로그인" (누르면 게스트 안내 시트). 회원: 닉네임 (누르면 내 정보).
 */
export function UserChip({ user }: UserChipProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const router = useRouter();

  const isGuest = user?.isGuest ?? true;
  const label = isGuest ? '로그인' : (user?.nickname || '');

  const handleClick = () => {
    if (isGuest && user) {
      setSheetOpen(true);
    } else if (!isGuest) {
      router.push('/profile/info');
    }
  };

  return (
    <>
      <div
        data-testid="user-chip"
        onClick={handleClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter') handleClick(); }}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          minHeight: 44,
          maxWidth: 120,
          fontSize: 14,
          fontWeight: 600,
          color: 'var(--color-ink)',
          cursor: 'pointer',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {label}
      </div>

      {sheetOpen && user && (
        <GuestInfoSheet user={user} onClose={() => setSheetOpen(false)} />
      )}
    </>
  );
}
