'use client';

import { useState, useEffect, useRef } from 'react';
import { postApi, PostSummary } from '@/lib/api/community/postApi';
import { PostRow } from './PostRow';
import { timeAgo } from '@/lib/utils/timeAgo';
import { Icon } from '@/components/shared/Icon';

const STORAGE_KEY = 'as_recent_searches';
const MAX_RECENT = 10;

const PLAZAS = [
  { id: 'COUPLE',  label: '연인' },
  { id: 'MARRIED', label: '부부' },
  { id: 'FRIEND',  label: '친구' },
  { id: 'FAMILY',  label: '가족' },
  { id: 'WORK',    label: '직장' },
  { id: 'OTHER',   label: '기타' },
];

function loadRecent(): string[] {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); }
  catch { return []; }
}
function saveRecent(items: string[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_RECENT)));
}

interface Props {
  currentCategory: string;
  onCategorySelect: (id: string) => void;
  onClose: () => void;
}

export function SearchPanel({ currentCategory, onCategorySelect, onClose }: Props) {
  const [view, setView] = useState<'entry' | 'results'>('entry');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PostSummary[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [searching, setSearching] = useState(false);
  const [tooShort, setTooShort] = useState(false);
  const [recents, setRecents] = useState<string[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setRecents(loadRecent());
    postApi.counts().then(setCounts).catch(() => {});
    inputRef.current?.focus();
  }, []);

  const currentPlaza = PLAZAS.find(p => p.id === currentCategory) ?? null;
  const scopeLabel = currentPlaza ? `${currentPlaza.label} 광장` : '전체';
  const otherPlazas = currentCategory ? PLAZAS.filter(p => p.id !== currentCategory) : PLAZAS;

  const submitSearch = async (q: string) => {
    const normalized = q.trim().replace(/\s+/g, ' ');
    if (!normalized) return;
    // BE PostSearchQuery.MIN_QUERY_LENGTH = 2 (코드포인트)
    if ([...normalized].length < 2) {
      setTooShort(true);
      return;
    }
    setTooShort(false);
    const updated = [normalized, ...recents.filter(r => r !== normalized)];
    saveRecent(updated);
    setRecents(updated);
    setQuery(normalized);
    setView('results');
    setSearching(true);
    scrollRef.current?.scrollTo({ top: 0 });
    try {
      const res = await postApi.search(normalized, { category: currentCategory || undefined, size: 50 });
      setResults(res.content);
      setTotalCount(res.totalElements);
    } catch {
      setResults([]);
      setTotalCount(0);
    } finally {
      setSearching(false);
    }
  };

  const handleBack = () => {
    if (view === 'results') { setView('entry'); setQuery(''); setTooShort(false); }
    else onClose();
  };

  const clearQuery = () => {
    setQuery('');
    setTooShort(false);
    if (view === 'results') setView('entry');
    inputRef.current?.focus();
  };

  const removeRecent = (term: string) => {
    const updated = recents.filter(r => r !== term);
    saveRecent(updated);
    setRecents(updated);
  };

  const rowLink: React.CSSProperties = { display: 'block', width: '100%', padding: '11px 0', fontSize: 15, color: 'var(--color-ink)', background: 'none', border: 'none', borderBottom: '1px solid var(--color-line)', textAlign: 'left', cursor: 'pointer', overflowWrap: 'anywhere' };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'var(--color-bg)', zIndex: 9999, display: 'flex', flexDirection: 'column' }}>

      {/* 상단바: 뒤로 + 검색 입력 + 지우기 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: 52, padding: '0 8px 0 4px', borderBottom: '1px solid var(--color-line)', flexShrink: 0 }}>
        <button type="button" onClick={handleBack} aria-label="뒤로" style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', color: 'var(--color-ink)', cursor: 'pointer', flexShrink: 0 }}>
          <Icon name="arrowBack" size={24} />
        </button>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 6, height: 36, padding: '0 10px', borderRadius: 6, background: 'var(--color-band)', minWidth: 0 }}>
          <Icon name="search" size={20} style={{ color: 'var(--color-sub)', flexShrink: 0 }} />
          <input
            ref={inputRef}
            value={query}
            onChange={e => { setQuery(e.target.value); setTooShort(false); }}
            onKeyDown={e => { if (e.key === 'Enter') submitSearch(query); }}
            placeholder={currentPlaza ? `${currentPlaza.label} 광장 사연 검색` : '사연 검색'}
            aria-label="사연 검색"
            style={{ flex: 1, minWidth: 0, border: 'none', outline: 'none', background: 'transparent', fontSize: 14, color: 'var(--color-ink)', fontFamily: 'var(--font-sans)' }}
          />
        </div>
        {query && (
          <button type="button" onClick={clearQuery} aria-label="검색어 지우기" style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', color: 'var(--color-sub)', cursor: 'pointer', flexShrink: 0 }}>
            <Icon name="close" size={20} />
          </button>
        )}
      </div>
      {tooShort && (
        <div style={{ padding: '8px 16px', fontSize: 13, color: 'var(--color-sub)', borderBottom: '1px solid var(--color-line)', flexShrink: 0 }}>
          검색어는 두 글자 이상 입력해 주세요
        </div>
      )}

      {/* 스크롤 영역 */}
      <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', position: 'relative' }}>
        {view === 'entry' ? (
          <div style={{ padding: '0 0 80px' }}>
            <div style={{ padding: '16px 16px 4px', fontSize: 13, color: 'var(--color-sub)' }}>
              제목과 본문에서 찾습니다. 검색 범위: {scopeLabel}
            </div>

            {/* 최근 검색 */}
            {recents.length > 0 && (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 16px 4px' }}>
                  <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-ink)' }}>최근 검색</span>
                  <button type="button" onClick={() => { saveRecent([]); setRecents([]); }} style={{ background: 'none', border: 'none', fontSize: 13, color: 'var(--color-sub)', cursor: 'pointer', minHeight: 36 }}>
                    전체 삭제
                  </button>
                </div>
                {recents.map(term => (
                  <div key={term} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 16px', borderBottom: '1px solid var(--color-line)' }}>
                    <button type="button" onClick={() => submitSearch(term)} style={{ ...rowLink, flex: 1, minWidth: 0, borderBottom: 'none', padding: '11px 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {term}
                    </button>
                    <button type="button" onClick={() => removeRecent(term)} aria-label={`${term} 삭제`} style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'none', border: 'none', color: 'var(--color-sub)', cursor: 'pointer', flexShrink: 0 }}>
                      <Icon name="close" size={18} />
                    </button>
                  </div>
                ))}
              </>
            )}

            {/* 다른 광장 (검색 범위 전환) */}
            <div style={{ padding: '24px 16px 4px', fontSize: 15, fontWeight: 700, color: 'var(--color-ink)' }}>광장</div>
            {otherPlazas.map(p => (
              <button key={p.id} type="button" onClick={() => { onCategorySelect(p.id); onClose(); }} style={{ ...rowLink, padding: '11px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
                <span>{p.label} 광장</span>
                <span style={{ fontSize: 13, color: 'var(--color-sub)', whiteSpace: 'nowrap' }}>{(counts[p.id] ?? 0).toLocaleString()}개의 사연</span>
              </button>
            ))}
          </div>
        ) : (
          <div style={{ padding: '0 0 90px' }}>
            {searching ? (
              <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-sub)', fontSize: 14 }}>검색 중...</div>
            ) : results.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--color-sub)', fontSize: 14 }}>검색 결과가 없습니다</div>
            ) : (
              <>
                <div style={{ fontSize: 13, color: 'var(--color-sub)', padding: '12px 16px' }}>
                  사연 <span style={{ color: 'var(--color-ink)', fontWeight: 700 }}>{totalCount.toLocaleString()}건</span>
                </div>
                {results.map(post => (
                  <PostRow
                    key={post.id}
                    href={`/community/${post.id}`}
                    cat={PLAZAS.find(p => p.id === post.category)?.label ?? '기타'}
                    author={post.authorNickname ?? '익명'}
                    time={timeAgo(post.createdAt)}
                    title={post.title}
                    preview={post.bodyPublished}
                    votes={post.voteCount ?? 0}
                    comments={post.commentCount ?? 0}
                    views={post.viewCount ?? 0}
                    paired={post.paired}
                  />
                ))}
              </>
            )}
          </div>
        )}
      </div>

      {/* 맨 위로 */}
      <button
        type="button"
        onClick={() => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
        style={{ position: 'absolute', bottom: 20, right: 16, height: 44, padding: '0 14px', borderRadius: 6, background: 'var(--color-ink)', color: 'var(--color-bg)', border: 'none', fontSize: 14, cursor: 'pointer' }}
      >
        맨 위로
      </button>
    </div>
  );
}
