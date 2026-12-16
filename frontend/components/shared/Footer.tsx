'use client';

import Link from 'next/link';
import { useUiStore } from '@/lib/store/uiStore';

/**
 * 화면 하단 링크 줄: 의견 보내기 · 이용약관 · 개인정보처리방침.
 * 화면 끝(네비 바로 위)에 한 번만 둔다. 의견 보내기는 FeedbackModal 을 연다.
 */
export function Footer() {
  const showFeedbackModal = useUiStore((s) => s.showFeedbackModal);

  const linkStyle: React.CSSProperties = {
    fontSize: 13,
    lineHeight: '20px',
    color: 'var(--color-sub)',
    background: 'none',
    border: 'none',
    padding: '12px 0',
    margin: '-12px 0',
    minHeight: 44,
    cursor: 'pointer',
    textDecoration: 'none',
  };

  return (
    <footer
      data-testid="app-footer"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '4px 16px',
        padding: '20px 16px 28px',
        background: 'var(--color-band)',
        fontSize: 13,
        color: 'var(--color-sub)',
      }}
    >
      <button type="button" onClick={() => showFeedbackModal()} data-testid="footer-feedback" style={linkStyle}>
        의견 보내기
      </button>
      <Link href="/terms" style={linkStyle}>이용약관</Link>
      <Link href="/privacy" style={linkStyle}>개인정보처리방침</Link>
    </footer>
  );
}
