'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Footer } from '@/components/shared/Footer';
import { BrandBar, PostRow } from '@/components/community/c3';
import { postApi, PostSummary } from '@/lib/api/community/postApi';
import { useUserStore } from '@/lib/store/userStore';
import { useGuestInit } from '@/lib/hooks/useGuestInit';
import { timeAgo } from '@/lib/utils/timeAgo';

// BE PostCategory 순서·라벨 (홈 카테고리별 최신글)
const CATS = [
  { id: 'COUPLE', label: '연인' },
  { id: 'MARRIED', label: '부부' },
  { id: 'FRIEND', label: '친구' },
  { id: 'FAMILY', label: '가족' },
  { id: 'WORK', label: '직장' },
  { id: 'OTHER', label: '기타' },
];
const CAT_LABEL: Record<string, string> = Object.fromEntries(CATS.map((c) => [c.id, c.label]));
function catLabel(id: string) {
  return CAT_LABEL[(id || '').toUpperCase()] ?? '기타';
}

const sectionTitle = { fontSize: 18, fontWeight: 700, color: 'var(--color-ink)', margin: 0 } as const;
const band = { height: 8, background: 'var(--color-band)' } as const;

interface LandingPageClientProps {
  /** 서버가 불러온 추천순 목록 (지금 뜨는 사연 · 양쪽 글) */
  initialRecommended: PostSummary[];
  /** 서버가 불러온 최신순 목록 (카테고리별 최신글) */
  initialLatest: PostSummary[];
}

export default function LandingPageClient({ initialRecommended, initialLatest }: LandingPageClientProps) {
  const user = useUserStore((s) => s.user);
  const [mounted, setMounted] = useState(false);
  const [recommended, setRecommended] = useState<PostSummary[]>(initialRecommended);
  const [latest, setLatest] = useState<PostSummary[]>(initialLatest);
  useGuestInit();

  useEffect(() => {
    setMounted(true);
    // 서버 fetch가 실패해 비어 있을 때만 클라이언트에서 한 번 더 시도한다.
    if (initialRecommended.length === 0) {
      postApi.list({ sort: 'recommended', size: 30 }).then((r) => setRecommended(r.content)).catch(() => {});
    }
    if (initialLatest.length === 0) {
      postApi.list({ sort: 'latest', size: 60 }).then((r) => setLatest(r.content)).catch(() => {});
    }
    // 마운트 1회 — 서버 초기값 기준
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const top10 = useMemo(() => recommended.slice(0, 10), [recommended]);
  const paired = useMemo(() => recommended.filter((p) => p.paired).slice(0, 3), [recommended]);
  // 카테고리별 최신글: 글이 2개 이상인 카테고리만, 최대 4개
  const byCat = useMemo(
    () =>
      CATS.map((c) => ({
        ...c,
        posts: latest.filter((p) => (p.category || '').toUpperCase() === c.id),
      })).filter((c) => c.posts.length >= 2),
    [latest],
  );

  return (
    <div style={{ background: 'var(--color-bg)', minHeight: '100dvh', display: 'flex', flexDirection: 'column', paddingBottom: 90 }}>
      {/* 데스크톱 단일 컬럼 최대 640px — 광장(/community/layout.tsx)과 같은 폭 */}
      <main style={{ width: 'min(100vw, 640px)', margin: '0 auto' }}>
      <BrandBar user={mounted ? user : null} activeTab="home" />

      {/* 지금 뜨는 사연 1~10위 */}
      <section>
        <div style={{ padding: '20px 16px 6px' }}>
          <h2 style={sectionTitle}>지금 뜨는 사연</h2>
        </div>
        {top10.length === 0 && (
          <div style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--color-sub)', fontSize: 14 }}>
            아직 글이 없습니다
          </div>
        )}
        {top10.map((p, i) => (
          <Link
            key={p.id}
            href={`/community/${p.id}`}
            data-testid="home-rank-row"
            style={{ display: 'flex', gap: 12, padding: '11px 16px', alignItems: 'baseline', color: 'inherit', textDecoration: 'none', minWidth: 0 }}
          >
            <b style={{ width: 20, flex: 'none', fontSize: 15, fontWeight: 700, color: 'var(--color-ink)', fontVariantNumeric: 'tabular-nums' }}>
              {i + 1}
            </b>
            <span style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 500, color: 'var(--color-ink)', overflowWrap: 'anywhere' }}>
              {p.title}
              <i style={{ fontStyle: 'normal', fontSize: 13, fontWeight: 400, color: 'var(--color-sub)', marginLeft: 4, whiteSpace: 'nowrap' }}>
                {`[${p.commentCount ?? 0}]`}
              </i>
            </span>
          </Link>
        ))}
      </section>

      <div style={band} />

      {/* 양쪽 글이 다 올라온 사연 */}
      {paired.length > 0 && (
        <>
          <section>
            <div style={{ padding: '20px 16px 6px' }}>
              <h2 style={sectionTitle}>양쪽 글이 다 올라온 사연</h2>
            </div>
            {paired.map((p) => (
              <PostRow
                key={p.id}
                href={`/community/${p.id}`}
                cat={catLabel(p.category)}
                author={p.authorNickname || '익명'}
                time={timeAgo(p.createdAt)}
                title={p.title}
                preview={p.bodyPublished}
                votes={p.voteCount || 0}
                comments={p.commentCount || 0}
                views={p.viewCount || 0}
                paired
              />
            ))}
          </section>
          <div style={band} />
        </>
      )}

      {/* 카테고리별 최신글 */}
      {byCat.map((c) => (
        <section key={c.id}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 16px 6px' }}>
            <h2 style={sectionTitle}>{c.label}</h2>
            <Link href={`/community?category=${c.id}`} style={{ fontSize: 13, color: 'var(--color-sub)', padding: '8px 0', textDecoration: 'none' }}>
              더보기
            </Link>
          </div>
          {c.posts.slice(0, 4).map((p) => (
            <Link
              key={p.id}
              href={`/community/${p.id}`}
              style={{ display: 'block', padding: '10px 16px', fontSize: 15, color: 'var(--color-ink)', textDecoration: 'none', overflowWrap: 'anywhere' }}
            >
              {p.title}
              <i style={{ fontStyle: 'normal', fontSize: 13, color: 'var(--color-sub)', marginLeft: 4, whiteSpace: 'nowrap' }}>
                {`[${p.commentCount ?? 0}]`}
              </i>
            </Link>
          ))}
          <div style={{ height: 18 }} />
          <div style={band} />
        </section>
      ))}

      <Footer />
      </main>
    </div>
  );
}
