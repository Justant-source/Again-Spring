import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import type { PostSummary } from '@/lib/api/community/postApi';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams('category=FRIEND'),
  usePathname: () => '/community',
}));
vi.mock('@/lib/hooks/useGuestInit', () => ({ useGuestInit: () => {} }));
vi.mock('@/lib/api/community/postApi', () => ({
  postApi: { list: vi.fn(() => new Promise(() => {})), counts: vi.fn(), search: vi.fn() },
}));

import CommunityFeedClient from '@/app/community/CommunityFeedClient';
import { SearchPanel } from '@/components/community/c3/SearchPanel';

const posts: PostSummary[] = [
  {
    id: 'f1', title: '친구 사연 제목 '.repeat(8) + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789abcdefghijklmnopqrstuvwxyz', category: 'FRIEND',
    visibility: 'PUBLIC', status: 'PUBLISHED', voteCount: 5, commentCount: 2, viewCount: 9,
    createdAt: '2026-12-15T10:00:00Z', bodyPublished: '미리보기', authorNickname: '닉', paired: true,
  },
];

describe('광장 목록 (보드형)', () => {
  it('초기 HTML에 글 제목이 있고 비율·%가 없다', () => {
    const html = renderToString(
      <CommunityFeedClient initialCategory="FRIEND" initialPosts={posts} initialHasMore={false} />,
    );
    expect(html).toContain('친구 사연 제목');
    expect(html).toContain('최신순');
    expect(html).toContain('추천순');
    expect(html).not.toMatch(/%/);
    expect(html).not.toContain('border-radius:999px');
  });

  it('검색 진입 화면에 슬로건·✕·‹ 문자가 없다', () => {
    const html = renderToString(
      <SearchPanel currentCategory="" onCategorySelect={() => {}} onClose={() => {}} />,
    );
    expect(html).not.toContain('✕');
    expect(html).not.toContain('‹');
    // 스타일의 width:100% 는 제외하고 화면 글자만 본다
    expect(html.replace(/<[^>]+>/g, '')).not.toMatch(/%/);
  });
});
