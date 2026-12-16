'use client';

import Link from 'next/link';
import { User } from '@/lib/types/user';
import { Icon } from '@/components/shared/Icon';
import { UserChip } from './UserChip';

/**
 * 공통 상단: 로고 · 검색창 · 로그인 + 탭 (홈 · 전체 · 연인 · 부부 · 친구 · 가족 · 직장 · 기타).
 * 탭 링크: 홈 `/`, 전체 `/community`, 카테고리 `/community?category=COUPLE` 형식.
 */
export const TOP_TABS: ReadonlyArray<{ key: string; label: string; href: string }> = [
  { key: 'home', label: '홈', href: '/' },
  { key: 'all', label: '전체', href: '/community' },
  { key: 'COUPLE', label: '연인', href: '/community?category=COUPLE' },
  { key: 'MARRIED', label: '부부', href: '/community?category=MARRIED' },
  { key: 'FRIEND', label: '친구', href: '/community?category=FRIEND' },
  { key: 'FAMILY', label: '가족', href: '/community?category=FAMILY' },
  { key: 'WORK', label: '직장', href: '/community?category=WORK' },
  { key: 'OTHER', label: '기타', href: '/community?category=OTHER' },
];

interface BrandBarProps {
  /** 로고 옆 문구는 두지 않는다. 호환용으로만 받는다. */
  title?: string;
  user?: User | null;
  onSearchOpen?: () => void;
  /** 현재 탭 key (TOP_TABS 의 key). 없으면 탭을 강조하지 않는다. */
  activeTab?: string;
}

export function BrandBar({ user, onSearchOpen, activeTab }: BrandBarProps) {
  const searchInner = (
    <>
      <Icon name="search" size={20} />
      <span style={{ fontSize: 14, color: 'var(--color-sub)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        사연 검색
      </span>
    </>
  );
  const searchStyle: React.CSSProperties = {
    flex: 1,
    minWidth: 0,
    height: 36,
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '0 10px',
    borderRadius: 6,
    background: 'var(--color-band)',
    color: 'var(--color-sub)',
    border: 'none',
    cursor: 'pointer',
    textAlign: 'left',
    textDecoration: 'none',
  };

  return (
    <div
      data-testid="brand-bar"
      style={{ position: 'sticky', top: 0, zIndex: 5, background: 'var(--color-bg)' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, height: 52, padding: '0 16px' }}>
        <Link
          href="/"
          style={{ fontSize: 21, fontWeight: 800, letterSpacing: '-0.05em', whiteSpace: 'nowrap', color: 'var(--color-ink)', textDecoration: 'none', flexShrink: 0, minHeight: 44, padding: '6px 8px', margin: '0 -8px', display: 'inline-flex', alignItems: 'center' }}
        >
          다시봄
        </Link>
        {onSearchOpen ? (
          <button type="button" onClick={onSearchOpen} aria-label="사연 검색" style={searchStyle}>
            {searchInner}
          </button>
        ) : (
          <Link href="/community" aria-label="사연 검색" style={searchStyle}>
            {searchInner}
          </Link>
        )}
        <div style={{ flexShrink: 0 }}>
          <UserChip user={user} />
        </div>
      </div>

      <nav
        aria-label="사연 분류"
        style={{
          display: 'flex',
          overflowX: 'auto',
          borderBottom: '1px solid var(--color-line)',
          padding: '0 8px',
          scrollbarWidth: 'none',
        }}
      >
        {TOP_TABS.map((t) => {
          const on = activeTab === t.key;
          return (
            <Link
              key={t.key}
              href={t.href}
              aria-current={on ? 'page' : undefined}
              style={{
                position: 'relative',
                flexShrink: 0,
                height: 44,
                lineHeight: '44px',
                padding: '0 9px',
                fontSize: 15,
                fontWeight: on ? 700 : 500,
                color: on ? 'var(--color-ink)' : 'var(--color-sub)',
                whiteSpace: 'nowrap',
                textDecoration: 'none',
              }}
            >
              {t.label}
              {on && (
                <span style={{ position: 'absolute', left: 9, right: 9, bottom: -1, height: 2, background: 'var(--color-ink)' }} />
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
