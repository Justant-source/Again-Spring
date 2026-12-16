'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useUserStore } from '@/lib/store/userStore';
import { permissionsFor } from '@/lib/constants/userPermissions';
import { isNavVisible } from '@/lib/utils/navVisibility';
import { GuestInfoSheet } from '@/components/shared/GuestInfoSheet';
import { Icon, type IconName } from '@/components/shared/Icon';

// 항목 4개와 순서는 설계 문서 §2 에 따라 고정: 광장 · 알림 · 글쓰기 · 내 활동 (관리자는 글쓰기 자리에 관리)

const ITEM_BASE: React.CSSProperties = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 2,
  minHeight: 52,
  padding: '6px 4px',
  textDecoration: 'none',
  minWidth: 0,
  background: 'none',
  border: 'none',
  cursor: 'pointer',
};

function NavLabel({ active, children }: { active: boolean; children: React.ReactNode }) {
  return (
    <span
      style={{
        fontSize: 11,
        lineHeight: '14px',
        fontWeight: active ? 700 : 500,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </span>
  );
}

function tone(active: boolean): React.CSSProperties {
  return { color: active ? 'var(--color-ink)' : 'var(--color-sub)' };
}

function NavIcon({ name, filled }: { name: IconName; filled: boolean }) {
  return <Icon name={name} size={24} filled={filled} />;
}

export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const user = useUserStore((s) => s.user);
  const perms = permissionsFor(user);
  const [guestSheetOpen, setGuestSheetOpen] = useState(false);

  // 관리자 페이지에서는 표시하지 않음
  if (pathname.startsWith('/admin')) return null;

  // 광장·알림·마이페이지에서만 표시
  if (!isNavVisible(pathname)) return null;

  const showAdmin = perms.ui.showAdminEntryButton;
  const isGuest = user?.isGuest ?? true;
  // 알림은 게스트·회원·admin 모두에게 표시 (백엔드가 게스트에게도 알림 생성)

  // /profile/info 등 서브경로에서 탭이 활성화되지 않도록 정확한 경로만 매칭
  const isActive = (href: string) => pathname === href;

  const handleWrite = () => router.push('/community/new');

  return (
    <>
      <nav
        data-testid="bottom-nav"
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 200, // 위기 모달(999/9999)보다 반드시 낮게 — 안전 불변
          background: 'var(--color-bg)',
          borderTop: '1px solid var(--color-line)',
          paddingBottom: 'max(4px, env(safe-area-inset-bottom, 0px))',
        }}
      >
        {/* PC 최대 너비 640 제한 */}
        <div style={{ maxWidth: 640, margin: '0 auto', display: 'flex', alignItems: 'stretch' }}>
          {/* ── 광장 ── */}
          <Link
            href="/community"
            data-testid="nav-plaza"
            style={{ ...ITEM_BASE, ...tone(isActive('/community')) }}
          >
            <NavIcon name="home" filled={isActive('/community')} />
            <NavLabel active={isActive('/community')}>광장</NavLabel>
          </Link>

          {/* ── 알림 (게스트는 제약 안내 시트, 회원·관리자는 알림 페이지) ── */}
          {isGuest ? (
            <button
              type="button"
              onClick={() => setGuestSheetOpen(true)}
              data-testid="nav-notifications"
              style={{ ...ITEM_BASE, ...tone(false) }}
            >
              <NavIcon name="notifications" filled={false} />
              <NavLabel active={false}>알림</NavLabel>
            </button>
          ) : (
            <Link
              href="/notifications"
              data-testid="nav-notifications"
              style={{ ...ITEM_BASE, ...tone(isActive('/notifications')) }}
            >
              <NavIcon name="notifications" filled={isActive('/notifications')} />
              <NavLabel active={isActive('/notifications')}>알림</NavLabel>
            </Link>
          )}

          {/* ── 글쓰기 / 관리 탭 (관리자) ── */}
          {!showAdmin ? (
            <button
              type="button"
              onClick={handleWrite}
              aria-label="글쓰기"
              data-testid="nav-write-post"
              style={{ ...ITEM_BASE, ...tone(isActive('/community/new')) }}
            >
              <NavIcon name="editSquare" filled={isActive('/community/new')} />
              <NavLabel active={isActive('/community/new')}>글쓰기</NavLabel>
            </button>
          ) : (
            <Link
              href="/admin"
              data-testid="nav-admin"
              style={{ ...ITEM_BASE, flex: 1.4, ...tone(isActive('/admin')) }}
            >
              <NavIcon name="home" filled={isActive('/admin')} />
              <NavLabel active={isActive('/admin')}>관리</NavLabel>
            </Link>
          )}

          {/* ── 내 활동 (게스트는 제약 안내 시트, 회원은 마이페이지) ── */}
          {isGuest ? (
            <button
              type="button"
              onClick={() => setGuestSheetOpen(true)}
              data-testid="nav-activity"
              style={{ ...ITEM_BASE, ...tone(false) }}
            >
              <NavIcon name="person" filled={false} />
              <NavLabel active={false}>내 활동</NavLabel>
            </button>
          ) : (
            <Link
              href="/profile"
              data-testid="nav-activity"
              style={{ ...ITEM_BASE, ...tone(isActive('/profile')) }}
            >
              <NavIcon name="person" filled={isActive('/profile')} />
              <NavLabel active={isActive('/profile')}>내 활동</NavLabel>
            </Link>
          )}
        </div>
      </nav>

      {/* 게스트 제약 안내 시트 — nav(zIndex 200) 바깥 형제로 렌더 */}
      {guestSheetOpen && user && (
        <GuestInfoSheet user={user} onClose={() => setGuestSheetOpen(false)} />
      )}
    </>
  );
}
