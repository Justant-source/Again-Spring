'use client';

interface VoteBarProps {
  authorPct: number;
  big?: boolean;
}

// 블라인드식 얇은 진영 비율 막대. 색은 진영색(작성자=피치 / 상대방=세이지)만 쓴다.
// 퍼센트 글자는 막대 아래 한 줄로 둔다 (막대 높이가 얇아 안에 들어가지 않음).
export function VoteBar({ authorPct, big = false }: VoteBarProps) {
  const height = big ? 10 : 6;
  const partnerPct = 100 - authorPct;

  return (
    <div>
      <div
        style={{
          display: 'flex',
          height: `${height}px`,
          borderRadius: 3,
          overflow: 'hidden',
          background: 'var(--B-band)',
        }}
      >
        {/* 작성자(피치) */}
        <div style={{ flex: authorPct, background: 'var(--faction-author)', minWidth: 0 }} />
        {/* 상대방(세이지) */}
        <div style={{ flex: partnerPct, background: 'var(--faction-partner)', minWidth: 0 }} />
      </div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginTop: 4,
          fontSize: 12,
          lineHeight: '16px',
          fontWeight: 500,
          color: 'var(--B-sub)',
        }}
      >
        <span style={{ color: 'var(--faction-author-dk)' }}>{authorPct > 10 && `${authorPct}%`}</span>
        <span style={{ color: 'var(--faction-partner-dk)' }}>{partnerPct > 10 && `${partnerPct}%`}</span>
      </div>
    </div>
  );
}
