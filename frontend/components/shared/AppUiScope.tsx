'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * 사용자 화면 토큰 범위 스위치.
 * body.app-ui 클래스(globals.css)는 사용자 화면에만 붙고, /admin 은 기존 외관(관리자 기본값)을 유지한다.
 * SSR 은 layout 의 body 에 클래스를 미리 붙여 첫 페인트 깜빡임을 줄인다.
 */
export function AppUiScope() {
  const pathname = usePathname();

  useEffect(() => {
    const isAdmin = pathname?.startsWith('/admin') ?? false;
    document.body.classList.toggle('app-ui', !isAdmin);
  }, [pathname]);

  return null;
}
