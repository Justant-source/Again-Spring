'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { postApi, PostSummary } from '@/lib/api/community/postApi';
import { FeedCard, BrandBar, SearchPanel } from '@/components/community/c3';
import { useUserStore } from '@/lib/store/userStore';
import { useGuestInit } from '@/lib/hooks/useGuestInit';
import { useVoteStore } from '@/lib/store/voteStore';
import { timeAgo } from '@/lib/utils/timeAgo';
import { resolveAuthorPct } from '@/lib/utils/empathyPct';

// id = BE PostCategory enum, label = 표시 한글
const C3_CATS = [
  { id: 'COUPLE',  label: '연인' },
  { id: 'MARRIED', label: '부부' },
  { id: 'FRIEND',  label: '친구' },
  { id: 'FAMILY',  label: '가족' },
  { id: 'WORK',    label: '직장' },
  { id: 'OTHER',   label: '기타' },
];

function getCategoryLabel(categoryId: string): string {
  const found = C3_CATS.find(c => c.id === (categoryId || '').toUpperCase());
  return found?.label || '기타';
}

const FEED_PAGE_SIZE = 20;

function mergePosts(prev: PostSummary[], next: PostSummary[]): PostSummary[] {
  if (prev.length === 0) return next;
  const seen = new Set(prev.map((post) => post.id));
  return [...prev, ...next.filter((post) => !seen.has(post.id))];
}

interface CommunityFeedClientProps {
  /** 서버(page.tsx)가 sortBy=latest, category 없음으로 fetch한 1페이지 — 크롤러가 첫 HTML에서 바로 본다 */
  initialPosts: PostSummary[];
  /** 서버 fetch 결과 totalPages > 1 여부 — 초기 hasMore 값 */
  initialHasMore: boolean;
}

export default function CommunityFeedClient({ initialPosts, initialHasMore }: CommunityFeedClientProps) {
  const user = useUserStore((s) => s.user);
  useGuestInit();
  const voteStoreVotes = useVoteStore((s) => s.votes);
  const [posts, setPosts] = useState<PostSummary[]>(initialPosts);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [sort, setSort] = useState<'latest' | 'recommended'>('latest');
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(initialPosts.length > 0 ? 1 : 0);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [error, setError] = useState<string | null>(null);
  const [, setTimeTick] = useState(0);
  const [searchPanelOpen, setSearchPanelOpen] = useState(false);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const feedRequestKeyRef = useRef(0);
  // 서버(page.tsx)가 이미 기본 필터(전체·최신순)로 1페이지를 가져왔다 — 마운트 직후
  // 같은 조건으로 또 한 번 fetch하는 낭비를 막는다. 필터가 바뀌는 순간부터는 정상 동작.
  const skipInitialFetchRef = useRef(initialPosts.length > 0);

  const categoryOptions = [{ id: '', label: '전체' }, ...C3_CATS];

  useEffect(() => {
    if (skipInitialFetchRef.current && selectedCategory === '' && sort === 'latest') {
      skipInitialFetchRef.current = false;
      return;
    }
    skipInitialFetchRef.current = false;

    let cancelled = false;
    const loadPosts = async () => {
      try {
        const requestKey = ++feedRequestKeyRef.current;
        setLoading(true);
        setLoadingMore(false);
        setPosts([]);
        setPage(0);
        setHasMore(false);
        setError(null);
        const result = await postApi.list({
          category: selectedCategory || undefined,
          sort,
          page: 0,
          size: FEED_PAGE_SIZE,
        });
        if (cancelled || requestKey !== feedRequestKeyRef.current) return;
        setPosts(result.content);
        setPage(1);
        setHasMore(result.totalPages > 1);
      } catch (err) {
        console.error('Failed to load posts:', err);
        if (cancelled) return;
        setError('사연을 불러올 수 없습니다. 다시 시도해주세요.');
        setPosts([]);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadPosts();
    return () => {
      cancelled = true;
    };
  }, [selectedCategory, sort]);

  useEffect(() => {
    const id = setInterval(() => setTimeTick(t => t + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  const loadMorePosts = useCallback(async () => {
    if (loading || loadingMore || !hasMore) return;
    const requestKey = feedRequestKeyRef.current;
    const nextPage = page;
    setLoadingMore(true);
    try {
      const result = await postApi.list({
        category: selectedCategory || undefined,
        sort,
        page: nextPage,
        size: FEED_PAGE_SIZE,
      });
      if (requestKey !== feedRequestKeyRef.current) return;
      setPosts((prev) => mergePosts(prev, result.content));
      setPage(nextPage + 1);
      setHasMore(nextPage + 1 < result.totalPages);
    } catch (err) {
      console.error('Failed to load more posts:', err);
    } finally {
      if (requestKey === feedRequestKeyRef.current) {
        setLoadingMore(false);
      }
    }
  }, [hasMore, loading, loadingMore, page, selectedCategory, sort]);

  useEffect(() => {
    const el = loadMoreRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          void loadMorePosts();
        }
      },
      { rootMargin: '320px 0px', threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [loadMorePosts]);


  return (
    <div style={{ background: 'var(--B-bg)', minHeight: '100vh' }}>
      <div style={{ padding: '0 0 90px' }}>
        {/* 상단 헤더: 다시봄 광장 + 검색 아이콘 + 유저 칩 */}
        <BrandBar title="다시봄 광장" user={user} onSearchOpen={() => setSearchPanelOpen(true)} />

        {/* 카테고리 필터 — 가로 스크롤 칩 */}
        <div style={{ display: 'flex', gap: 22, padding: '0 16px', borderBottom: '1px solid var(--B-line)', overflowX: 'auto', scrollbarWidth: 'none' }}>
          {categoryOptions.map((opt) => {
            const isSelected = selectedCategory === opt.id;
            return (
              <button
                key={opt.id}
                onClick={() => setSelectedCategory(opt.id)}
                style={{
                  flexShrink: 0,
                  padding: '13px 0 11px',
                  borderRadius: 0,
                  fontSize: 14,
                  lineHeight: '20px',
                  fontWeight: 500,
                  whiteSpace: 'nowrap',
                  border: 'none',
                  borderBottom: `2px solid ${isSelected ? 'var(--B-ink)' : 'transparent'}`,
                  background: 'transparent',
                  color: isSelected ? 'var(--B-ink)' : 'var(--B-sub)',
                  cursor: 'pointer',
                  fontFamily: 'var(--font-sans)',
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* 정렬 토글 */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 14, padding: '10px 16px', borderBottom: '1px solid var(--B-line)' }}>
            <button
              data-testid="feed-sort-latest"
              onClick={() => setSort('latest')}
              style={{
                background: 'none', border: 'none', padding: 0, cursor: 'pointer',
                fontSize: 13, lineHeight: '18px', fontWeight: sort === 'latest' ? 600 : 400,
                color: sort === 'latest' ? 'var(--B-ink)' : 'var(--B-meta)',
              }}
            >
              최신순
            </button>
            <button
              data-testid="feed-sort-recommended"
              onClick={() => setSort('recommended')}
              style={{
                background: 'none', border: 'none', padding: 0, cursor: 'pointer',
                fontSize: 13, lineHeight: '18px', fontWeight: sort === 'recommended' ? 600 : 400,
                color: sort === 'recommended' ? 'var(--B-ink)' : 'var(--B-meta)',
              }}
            >
              추천순
            </button>
          </div>

        {/* 로딩 상태 */}
        {loading && (
          <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--B-meta)', fontSize: 14 }}>
            불러오는 중...
          </div>
        )}

        {/* 에러 상태 */}
        {error && (
          <div style={{
            margin: '16px 16px 0',
            padding: '14px 16px',
            background: 'var(--B-surface)',
            border: '1px solid var(--B-accent)',
            borderRadius: 4,
            fontSize: 14,
            lineHeight: '20px',
            color: 'var(--B-accent-dk)',
          }}>
            {error}
          </div>
        )}

        {/* 사연 목록 */}
        {!loading && posts.length > 0 && (
          <div data-testid="feed-post-list" style={{ display: 'flex', flexDirection: 'column' }}>
            {posts.map((post) => (
              <FeedCard
                key={post.id}
                href={`/community/${post.id}`}
                cat={getCategoryLabel(post.category)}
                id={post.authorNickname || '익명'}
                time={timeAgo(post.createdAt)}
                title={post.title}
                body={post.bodyPublished}
                g={resolveAuthorPct({ authorPct: post.authorPct, voteCount: post.voteCount })}
                votes={post.voteCount || 0}
                c={post.commentCount || 0}
                views={post.viewCount || 0}
                paired={post.paired}
                voted={!!post.myVoteSide || !!voteStoreVotes[post.id]}
              />
            ))}
            <div ref={loadMoreRef} data-testid="feed-load-more-sentinel" style={{ height: 1 }} />
            {loadingMore && (
              <div style={{ textAlign: 'center', padding: '12px 0', color: 'var(--B-meta)', fontSize: 13 }}>
                더 불러오는 중...
              </div>
            )}
          </div>
        )}

        {/* 빈 상태 */}
        {!loading && posts.length === 0 && !error && (
          <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--B-meta)' }}>
            <div style={{ fontSize: 14, marginBottom: 12, color: 'var(--B-sub)' }}>
              아직 사연이 없습니다
            </div>
            <Link
              href="/community/new"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                height: 40,
                padding: '0 20px',
                background: 'var(--B-accent)',
                color: 'var(--B-accent-fg)',
                borderRadius: 4,
                fontSize: 14,
                fontWeight: 500,
                textDecoration: 'none',
              }}
            >
              첫 사연 올리기
            </Link>
          </div>
        )}
      </div>

      {searchPanelOpen && (
        <SearchPanel
          currentCategory={selectedCategory}
          onCategorySelect={(id) => setSelectedCategory(id)}
          onClose={() => setSearchPanelOpen(false)}
        />
      )}
    </div>
  );
}
