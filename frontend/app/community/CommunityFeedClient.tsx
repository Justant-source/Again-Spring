'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { postApi, PostSummary } from '@/lib/api/community/postApi';
import { PostRow, BrandBar, SearchPanel } from '@/components/community/c3';
import { Footer } from '@/components/shared/Footer';
import { useUserStore } from '@/lib/store/userStore';
import { useGuestInit } from '@/lib/hooks/useGuestInit';
import { timeAgo } from '@/lib/utils/timeAgo';

// id = BE PostCategory enum, label = 표시 한글
const C3_CATS = [
  { id: 'COUPLE',  label: '연인' },
  { id: 'MARRIED', label: '부부' },
  { id: 'FRIEND',  label: '친구' },
  { id: 'FAMILY',  label: '가족' },
  { id: 'WORK',    label: '직장' },
  { id: 'OTHER',   label: '기타' },
];
const VALID_IDS = new Set(C3_CATS.map((c) => c.id));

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
  /** 서버가 읽은 ?category= 초기값 ('' = 전체) */
  initialCategory: string;
  /** 서버(page.tsx)가 initialCategory + 최신순으로 fetch한 1페이지 */
  initialPosts: PostSummary[];
  /** 서버 fetch 결과 totalPages > 1 여부 — 초기 hasMore 값 */
  initialHasMore: boolean;
}

export default function CommunityFeedClient({ initialCategory, initialPosts, initialHasMore }: CommunityFeedClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = useUserStore((s) => s.user);
  useGuestInit();

  // 카테고리의 원천은 URL(?category=). 상단 탭 이동 = 쿼리 변경 = 여기 반영.
  const urlCategoryRaw = (searchParams?.get('category') ?? '').toUpperCase();
  const selectedCategory = VALID_IDS.has(urlCategoryRaw) ? urlCategoryRaw : '';

  const [posts, setPosts] = useState<PostSummary[]>(initialPosts);
  const [sort, setSort] = useState<'latest' | 'recommended'>('latest');
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(initialPosts.length > 0 ? 1 : 0);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [error, setError] = useState<string | null>(null);
  const [searchPanelOpen, setSearchPanelOpen] = useState(false);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const feedRequestKeyRef = useRef(0);
  // 서버가 이미 (initialCategory, 최신순) 1페이지를 가져왔다 — 첫 마운트 때만 같은 조건 재요청을 건너뛴다.
  const skipInitialFetchRef = useRef(initialPosts.length > 0 && initialCategory === selectedCategory);

  useEffect(() => {
    if (skipInitialFetchRef.current && selectedCategory === initialCategory && sort === 'latest') {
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
    // initialCategory는 마운트 시점 기준값
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategory, sort]);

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

  const activeTab = selectedCategory || 'all';
  const sortButton = (id: 'latest' | 'recommended', label: string, testid: string) => (
    <button
      data-testid={testid}
      onClick={() => setSort(id)}
      style={{
        background: 'none', border: 'none', padding: '12px 8px', minHeight: 44, margin: '-4px -8px', cursor: 'pointer',
        fontSize: 13, lineHeight: '18px', fontWeight: sort === id ? 700 : 400,
        color: sort === id ? 'var(--color-ink)' : 'var(--color-sub)',
      }}
    >
      {label}
    </button>
  );

  return (
    <div style={{ background: 'var(--color-bg)', minHeight: '100vh', paddingBottom: 90 }}>
      {/* 상단: 로고 · 검색 · 로그인 + 분류 탭 */}
      <BrandBar user={user} onSearchOpen={() => setSearchPanelOpen(true)} activeTab={activeTab} />

      {/* 정렬 */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 14, padding: '4px 16px', borderBottom: '1px solid var(--color-line)' }}>
        {sortButton('latest', '최신순', 'feed-sort-latest')}
        {sortButton('recommended', '추천순', 'feed-sort-recommended')}
      </div>

      {/* 로딩 상태 */}
      {loading && (
        <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-sub)', fontSize: 14 }}>
          불러오는 중...
        </div>
      )}

      {/* 에러 상태 */}
      {error && (
        <div style={{ padding: '16px', fontSize: 14, lineHeight: '20px', color: 'var(--color-danger)' }}>
          {error}
        </div>
      )}

      {/* 사연 목록 */}
      {!loading && posts.length > 0 && (
        <div data-testid="feed-post-list" style={{ display: 'flex', flexDirection: 'column' }}>
          {posts.map((post) => (
            <PostRow
              key={post.id}
              href={`/community/${post.id}`}
              cat={getCategoryLabel(post.category)}
              author={post.authorNickname || '익명'}
              time={timeAgo(post.createdAt)}
              title={post.title}
              preview={post.bodyPublished}
              votes={post.voteCount || 0}
              comments={post.commentCount || 0}
              views={post.viewCount || 0}
              paired={post.paired}
            />
          ))}
          <div ref={loadMoreRef} data-testid="feed-load-more-sentinel" style={{ height: 1 }} />
          {loadingMore && (
            <div style={{ textAlign: 'center', padding: '12px 0', color: 'var(--color-sub)', fontSize: 13 }}>
              더 불러오는 중...
            </div>
          )}
        </div>
      )}

      {/* 빈 상태 */}
      {!loading && posts.length === 0 && !error && (
        <div style={{ padding: '56px 16px', textAlign: 'center', color: 'var(--color-sub)', fontSize: 14 }}>
          아직 글이 없습니다
        </div>
      )}

      <Footer />

      {searchPanelOpen && (
        <SearchPanel
          currentCategory={selectedCategory}
          onCategorySelect={(id) => router.push(id ? `/community?category=${id}` : '/community')}
          onClose={() => setSearchPanelOpen(false)}
        />
      )}
    </div>
  );
}
