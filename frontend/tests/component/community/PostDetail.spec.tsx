import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import type { PostDetail } from '@/lib/api/community/postApi';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/lib/hooks/useGuestInit', () => ({ useGuestInit: () => {} }));
vi.mock('@/lib/utils/deviceId', () => ({ getOrCreateDeviceId: () => 'device-test' }));
vi.mock('@/components/community/ReportModal', () => ({ ReportModal: () => null }));
vi.mock('@/components/community/InviteSheet', () => ({ InviteSheet: () => null }));
vi.mock('@/components/shared/GuestInfoSheet', () => ({ GuestInfoSheet: () => null }));
vi.mock('@/components/shared/ConfirmDialog', () => ({ ConfirmDialog: () => null }));

vi.mock('@/lib/api/community/postApi', () => ({
  postApi: {
    get: vi.fn(),
    list: vi.fn(),
    vote: vi.fn(),
    cancelVote: vi.fn(),
    recordView: vi.fn(),
  },
}));

vi.mock('@/lib/api/community/commentApi', () => ({
  commentApi: {
    list: vi.fn(),
    add: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    toggleLike: vi.fn(),
  },
}));

const { postApi } = await import('@/lib/api/community/postApi');
const { commentApi } = await import('@/lib/api/community/commentApi');
const { default: PostDetailClient } = await import('@/app/community/[id]/PostDetailClient');
const { CommunityComment } = await import('@/components/community/c3/CommunityComment');

const basePost = (overrides: Partial<PostDetail> = {}): PostDetail => ({
  id: 'p1',
  title: '남자친구가 약속을 자주 어겨요',
  bodyPublished: '작성자 본문 전문입니다. 세 번째 약속도 어겼어요.',
  category: 'COUPLE',
  visibility: 'PUBLIC',
  status: 'VOTING',
  voteOptions: [
    { id: 1, label: '작성자', orderIdx: 0 },
    { id: 2, label: '상대방', orderIdx: 1 },
  ],
  createdAt: '2026-12-01T00:00:00Z',
  authorNickname: '작성자닉',
  partnerBodyPublished: '상대방 본문 전문입니다. 나도 바빴어요.',
  partnerNickname: '상대닉',
  partnerState: 'ACTIVE',
  paired: true,
  commentCount: 0,
  isVoted: false,
  voteResult: {
    options: [
      { id: 1, label: '작성자', count: 62, percentage: 62 },
      { id: 2, label: '상대방', count: 38, percentage: 38 },
    ],
    totalVotes: 100,
  },
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  (postApi.recordView as ReturnType<typeof vi.fn>).mockResolvedValue({ viewCount: 1 });
  (postApi.list as ReturnType<typeof vi.fn>).mockResolvedValue({ content: [], totalElements: 0, totalPages: 0 });
  (commentApi.list as ReturnType<typeof vi.fn>).mockResolvedValue([]);
});

describe('PostDetail 투표 전후 비율 노출', () => {
  it('투표 전에는 화면 어디에도 비율(%)이 없다', async () => {
    (postApi.get as ReturnType<typeof vi.fn>).mockResolvedValue(basePost());
    const { container } = render(<PostDetailClient params={{ id: 'p1' }} />);

    await screen.findByText('남자친구가 약속을 자주 어겨요');
    await waitFor(() => expect(commentApi.list).toHaveBeenCalled());
    expect(container.textContent ?? '').not.toMatch(/%/);
    expect(screen.queryByTestId('vote-result')).toBeNull();
  });

  it('투표 후에는 결과 막대와 안내 문구가 보인다', async () => {
    (postApi.get as ReturnType<typeof vi.fn>).mockResolvedValue(
      basePost({ isVoted: true, hasVoted: true, myVoteSide: 'g', voteResult: {
        options: [
          { id: 1, label: '작성자', count: 62, percentage: 62 },
          { id: 2, label: '상대방', count: 38, percentage: 38 },
        ],
        totalVotes: 100,
        myVotedOptionId: 1,
      } }),
    );
    render(<PostDetailClient params={{ id: 'p1' }} />);

    const result = await screen.findByTestId('vote-result');
    expect(result.textContent).toContain('작성자 62%');
    expect(result.textContent).toContain('상대방 38%');
    expect(screen.getByText(/닉네임 옆에 투표한 쪽이 표시됩니다/)).toBeInTheDocument();
  });

  it('첫 HTML(SSR)에 제목과 본문이 들어 있고 비율은 없다', () => {
    const post = basePost();
    // 서버 page.tsx가 비율 필드를 빼고 넘기는 것과 같은 형태
    const { voteResult: _v, authorPct: _a, partnerPct: _p, ...serverPost } = post;
    const html = renderToString(<PostDetailClient params={{ id: 'p1' }} initialPost={serverPost as PostDetail} />);

    expect(html).toContain('남자친구가 약속을 자주 어겨요');
    expect(html).toContain('작성자 본문 전문입니다');
    expect(html).toContain('상대방 본문 전문입니다');
    expect(html).not.toMatch(/%/);
  });
});

describe('댓글 투표 표시 (voteSide)', () => {
  const comment = {
    nick: '닉네임',
    isAuthor: false,
    isPartner: false,
    time: '방금',
    text: '댓글 본문',
    likeCount: 0,
  };

  it('AUTHOR면 닉네임 옆에 "작성자 공감"을 글자로 보인다', () => {
    render(<CommunityComment {...comment} voteSide="AUTHOR" />);
    expect(screen.getByText('작성자 공감')).toBeInTheDocument();
  });

  it('PARTNER면 "상대방 공감"을 보인다', () => {
    render(<CommunityComment {...comment} voteSide="PARTNER" />);
    expect(screen.getByText('상대방 공감')).toBeInTheDocument();
  });

  it('null이면 공감 라벨이 없다', () => {
    render(<CommunityComment {...comment} voteSide={null} />);
    expect(screen.queryByText(/공감/)).toBeNull();
  });
});
