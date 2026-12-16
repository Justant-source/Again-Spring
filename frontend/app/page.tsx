/**
 * / (홈) — 서버 컴포넌트 래퍼.
 *
 * 홈은 글 목록이다. 서버에서 공개 목록 API 두 번(추천순·최신순)을 불러
 * LandingPageClient에 initial prop으로 넘긴다. 그래서 서버 렌더 첫 HTML에 글 제목이 들어간다
 * (검색 노출). API가 실패하면 빈 배열로 폴백하고 클라이언트가 한 번 더 시도한다.
 *
 * 사용자별 UI(유저 칩, 관리자 진입)는 서버에서 만들지 않는다 — 항상 익명 응답이며
 * 클라이언트가 hydration 이후에 채운다.
 */
import LandingPageClient from './LandingPageClient';
import type { PostSummary } from '@/lib/api/community/postApi';
import { SERVER_API_BASE as API_BASE } from '@/lib/serverApiBase';

// 🔴 정적 프리렌더 금지 — docker build 시점에는 backend가 없어 빈 목록이 구워진다(2026-08-29 사고).
export const dynamic = 'force-dynamic';

async function fetchList(sortBy: 'latest' | 'recommended', size: number): Promise<PostSummary[]> {
  try {
    const res = await fetch(
      `${API_BASE}/api/community/posts?page=0&size=${size}&sortBy=${sortBy}`,
      {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(2500),
      },
    );
    if (!res.ok) return [];
    const body = await res.json();
    return Array.isArray(body?.content) ? body.content : [];
  } catch {
    // 홈 렌더가 BE 장애로 막히면 안 된다 — 빈 배열로 폴백.
    return [];
  }
}

export default async function Page() {
  const [recommended, latest] = await Promise.all([
    fetchList('recommended', 30),
    fetchList('latest', 60),
  ]);
  return <LandingPageClient initialRecommended={recommended} initialLatest={latest} />;
}
