'use client';

interface FeedCardProps {
  /** 대분류 라벨 (연인/부부/...) */
  cat: string;
  /** 작성자 닉네임 */
  id: string;
  /** 상대 시간 ("방금" / "12분 전" / "1시간 전") */
  time: string;
  title: string;
  /** 본문 미리보기 (2줄 clamp) */
  body?: string;
  /** 작성자(피치) 공감 비율 0~100 */
  g: number;
  /** 투표 수 (0이면 '투표' 라벨) */
  votes?: number;
  /** 댓글 수 (0이면 '댓글' 라벨) */
  c?: number;
  /** 조회 수 (없으면 '조회' 라벨) */
  views?: number | string;
  href: string;
  /** 양쪽 이야기가 모두 있으면 true */
  paired?: boolean;
  /** 현재 사용자가 이 글에 투표했으면 true */
  voted?: boolean;
}

const STAT_ITEM: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
};

/** 블라인드식 리스트 행: 흰 배경, 하단 1px 구분선. 카드 테두리·그림자 없음. */
export function FeedCard({ cat, id, time, title, body, g, votes, c, views, href, paired, voted }: FeedCardProps) {
  return (
    <a
      href={href}
      style={{
        display: 'block',
        background: 'var(--B-bg)',
        borderBottom: '1px solid var(--B-line)',
        textDecoration: 'none',
        color: 'inherit',
        position: 'relative',
      }}
    >
      {/* 우상단: 투표 도장 (투표했을 때) */}
      {voted && (
        <div style={{ position: 'absolute', top: 16, right: 16 }}>
          <svg width="20" height="20" viewBox="0 0 32 32" fill="none" aria-label="투표 완료">
            <circle cx="16" cy="16" r="14" fill="none" stroke="var(--faction-author)" strokeWidth="2.4" />
            <path d="M13 8.5 L13 23.5" stroke="var(--faction-author)" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M13 15 L21.5 10" stroke="var(--faction-author)" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </div>
      )}

      <div style={{ padding: '16px 16px 14px', paddingRight: voted ? 44 : 16 }}>
        {/* 상단: 토픽(카테고리) · [paired 점] */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <span style={{ fontSize: 14, lineHeight: '20px', fontWeight: 500, color: 'var(--B-sub)', flexShrink: 0 }}>{cat}</span>
          {paired && (
            <span style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--faction-author)', display: 'inline-block' }} />
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--faction-partner)', display: 'inline-block', marginLeft: -3 }} />
            </span>
          )}
        </div>

        {/* 제목: 16px, 한 줄 생략 */}
        <div
          style={{
            fontSize: 16,
            lineHeight: '24px',
            fontWeight: 500,
            color: 'var(--B-ink)',
            marginTop: 4,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {title}
        </div>

        {/* 본문 미리보기 2줄 */}
        {body && (
          <div
            style={{
              fontSize: 14,
              lineHeight: '20px',
              color: 'var(--B-ink)',
              marginTop: 4,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {body}
          </div>
        )}

        {/* 메타: 작성자 · 시간 · 투표 · 댓글 · 조회 (12px, meta 색) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '4px 12px',
            marginTop: 8,
            fontSize: 12,
            lineHeight: '16px',
            color: 'var(--B-meta)',
          }}
        >
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 140 }}>{id}</span>
          <span style={{ flexShrink: 0 }}>{time}</span>
          <span style={STAT_ITEM}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M9 11l3-8 3 8M5 11h14v8a2 2 0 01-2 2H7a2 2 0 01-2-2z" strokeLinejoin="round" /></svg>
            {votes ? votes : '투표'}
          </span>
          <span style={STAT_ITEM}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M21 15a2 2 0 01-2 2H8l-4 4V5a2 2 0 012-2h13a2 2 0 012 2z" strokeLinejoin="round" /></svg>
            {c ? c : '댓글'}
          </span>
          <span style={STAT_ITEM}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="2.5" /></svg>
            {views ? views : '조회'}
          </span>
        </div>

        {/* 진영 비율 막대 (색은 진영색 유지, 높이 8 / 라운드 4) */}
        <div style={{ display: 'flex', height: 8, marginTop: 10, borderRadius: 4, overflow: 'hidden' }}>
          <div style={{ width: g + '%', background: 'var(--faction-author)' }} />
          <div style={{ flex: 1, background: 'var(--faction-partner)' }} />
        </div>
      </div>
    </a>
  );
}
