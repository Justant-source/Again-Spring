import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import type { PostSummary } from '@/lib/api/community/postApi';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/',
}));
vi.mock('@/lib/hooks/useGuestInit', () => ({ useGuestInit: () => {} }));
vi.mock('@/lib/api/community/postApi', () => ({
  postApi: { list: vi.fn(() => new Promise(() => {})), counts: vi.fn(), search: vi.fn() },
}));

import LandingPageClient from '@/app/LandingPageClient';

function post(over: Partial<PostSummary> & { id: string; title: string }): PostSummary {
  return {
    category: 'COUPLE',
    visibility: 'PUBLIC',
    status: 'PUBLISHED',
    voteCount: 12,
    commentCount: 3,
    viewCount: 40,
    createdAt: '2026-12-15T10:00:00Z',
    bodyPublished: '본문 미리보기',
    authorNickname: '작성자A',
    paired: false,
    ...over,
  };
}

describe('홈 글 목록 (LandingPageClient SSR)', () => {
  const recommended = [
    post({ id: 'p1', title: '첫번째 사연 제목', commentCount: 7 }),
    post({ id: 'p2', title: '양쪽이 올라온 사연', paired: true, category: 'FRIEND' }),
  ];
  const latest = [
    post({ id: 'l1', title: '연인 최신글 하나', category: 'COUPLE' }),
    post({ id: 'l2', title: '연인 최신글 둘', category: 'COUPLE' }),
  ];

  it('첫 HTML에 지금 뜨는 사연 제목과 댓글 수가 들어 있다', () => {
    const html = renderToString(
      <LandingPageClient initialRecommended={recommended} initialLatest={latest} />,
    );
    expect(html).toContain('첫번째 사연 제목');
    expect(html).toContain('[7]');
    expect(html).toContain('지금 뜨는 사연');
  });

  it('양쪽 글 섹션과 카테고리별 최신글을 보여준다', () => {
    const html = renderToString(
      <LandingPageClient initialRecommended={recommended} initialLatest={latest} />,
    );
    expect(html).toContain('양쪽 글이 다 올라온 사연');
    expect(html).toContain('양쪽 글');
    expect(html).toContain('연인 최신글 하나');
    expect(html).toContain('/community?category=COUPLE');
  });

  it('비율·%와 슬로건이 없다', () => {
    const html = renderToString(
      <LandingPageClient initialRecommended={recommended} initialLatest={latest} />,
    );
    expect(html).not.toMatch(/%/);
    expect(html).not.toContain('나의 갈등');
    expect(html).not.toContain('방금 올라온 사연');
  });

  it('데이터가 없어도 깨지지 않는다', () => {
    const html = renderToString(<LandingPageClient initialRecommended={[]} initialLatest={[]} />);
    expect(html).toContain('아직 글이 없습니다');
    expect(html).toContain('다시봄');
  });
});
