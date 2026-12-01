import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import { XOriginalsPanel } from '@/components/admin/marketing/XOriginalsPanel';
import type { XOriginalsReport } from '@/lib/api/admin/xOriginals';

vi.mock('@/lib/api/client', () => ({
  api: {
    get: vi.fn(),
  },
}));

const { api } = await import('@/lib/api/client');

function buildReport(overrides: Partial<XOriginalsReport> = {}): XOriginalsReport {
  return {
    windowDays: 14,
    windows: [
      {
        startKst: '2026-11-18',
        endKst: '2026-12-02',
        placement: 'REPLY',
        originals: 2,
        activeDays: 1,
        originalsPerActiveDay: 2,
        measured: 1,
        impressions: 1234,
        medianImpressions: 1234,
        linkClicksMeasured: 0,
        linkClicks: null,
        scoopHumanVisitors: 3,
        profileHumanVisitors: 1,
        humansPerOriginal: 2,
        humansPer1kImpressions: 3.24,
      },
    ],
    posts: [
      {
        actionId: 7,
        postedAt: '2026-11-25T03:30:00Z',
        postedDateKst: '2026-11-25',
        postId: 'post_a',
        title: '사연 제목',
        tweetId: '111',
        tweetUrl: 'https://x.com/i/web/status/111',
        placement: 'REPLY',
        linkTweetId: null,
        impressions: 1234,
        likes: 2,
        replies: 0,
        reposts: 0,
        profileVisits: null,
        linkImpressions: null,
        linkClicks: null,
        collectedAt: '2026-11-26T22:10:00Z',
        landingHits: 4,
        humanVisits: 3,
        humanVisitors: 3,
      },
    ],
    profileUrl: 'https://againspring.net/?utm_source=x&utm_campaign=x_profile',
    ...overrides,
  };
}

describe('XOriginalsPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requests two 14-day windows', async () => {
    (api.get as ReturnType<typeof vi.fn>).mockResolvedValue({ data: buildReport() });

    render(<XOriginalsPanel />);

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/api/admin/marketing/stats/x-originals', {
        params: { windowDays: 14, windows: 2 },
      });
    });
  });

  it('shows an uncollected metric as 미수집, never as 0', async () => {
    (api.get as ReturnType<typeof vi.fn>).mockResolvedValue({ data: buildReport() });

    render(<XOriginalsPanel />);

    const windows = await screen.findByTestId('x-originals-windows');
    expect(within(windows).getByText('2026-11-18 ~ 2026-12-01')).toBeInTheDocument();
    expect(within(windows).getByText('자기답글')).toBeInTheDocument();
    expect(within(windows).getAllByText('1,234')).toHaveLength(2);
    expect(within(windows).getByText('미수집')).toBeInTheDocument();

    const posts = screen.getByTestId('x-originals-posts');
    expect(within(posts).getByRole('link', { name: '사연 제목' })).toHaveAttribute(
      'href',
      'https://x.com/i/web/status/111'
    );
    // 프로필 방문·링크 클릭 두 칸
    expect(within(posts).getAllByText('미수집')).toHaveLength(2);
    expect(screen.getByText(/utm_campaign=x_profile/)).toBeInTheDocument();
  });

  it('shows the empty state when no original was posted', async () => {
    (api.get as ReturnType<typeof vi.fn>).mockResolvedValue({ data: buildReport({ posts: [] }) });

    render(<XOriginalsPanel />);

    expect(await screen.findByTestId('x-originals-empty')).toBeInTheDocument();
  });

  it('surfaces a load failure', async () => {
    (api.get as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('boom'));

    render(<XOriginalsPanel />);

    expect(await screen.findByText('boom')).toBeInTheDocument();
  });
});
