'use client';

import { User } from '@/lib/types/user';
import { UserChip } from './UserChip';

interface BrandBarProps {
  title?: string;
  user?: User | null;
  onSearchOpen?: () => void;
}

export function BrandBar({ title = '다시봄', user, onSearchOpen }: BrandBarProps) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: 52, padding: '0 16px', background: 'var(--B-bg)' }}>
      {/* 로고: 블라인드 로고 대신 다시봄 텍스트 로고 */}
      <span
        style={{
          fontFamily: 'var(--font-sans)',
          fontSize: 18,
          fontWeight: 700,
          letterSpacing: '-0.02em',
          color: 'var(--B-ink)',
          flexShrink: 0,
        }}
      >
        {title}
      </span>
      {/* 둥근 검색창 (검색 열기 동작 동일) */}
      {onSearchOpen ? (
        <button
          type="button"
          onClick={onSearchOpen}
          aria-label="검색"
          style={{
            flex: 1, minWidth: 0, height: 36, display: 'flex', alignItems: 'center', gap: 8,
            padding: '0 12px', borderRadius: 20, border: '1px solid var(--B-border)',
            background: 'var(--B-bg)', color: 'var(--B-meta)', cursor: 'pointer', fontSize: 14,
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" />
          </svg>
        </button>
      ) : (
        <span style={{ flex: 1 }} />
      )}
      <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
        <UserChip user={user} />
      </div>
    </div>
  );
}

