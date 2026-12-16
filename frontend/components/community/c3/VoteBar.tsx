'use client';

/**
 * 투표 결과 막대 (투표한 뒤에만 쓴다). 피드·목록에서는 쓰지 않는다.
 * 작성자 = 주황(--color-author), 상대방 = 초록(--color-partner). 글자 라벨을 항상 함께 보인다.
 * 한쪽이 18% 미만이면 라벨을 막대 아래로 내린다 (잘림 방지).
 */
interface VoteBarProps {
  /** 작성자 쪽 비율 0~100 */
  authorPct: number;
}

export function VoteBar({ authorPct }: VoteBarProps) {
  const a = Math.min(100, Math.max(0, Math.round(authorPct)));
  const p = 100 - a;
  const narrow = Math.min(a, p) < 18;

  const authorLabel = `작성자 ${a}%`;
  const partnerLabel = `상대방 ${p}%`;

  return (
    <div data-testid="vote-result">
      <div
        role="img"
        aria-label={`${authorLabel}, ${partnerLabel}`}
        style={{ display: 'flex', height: 40, color: '#FFFFFF', fontSize: 14, fontWeight: 700 }}
      >
        <div
          style={{
            flex: a,
            minWidth: 0,
            background: 'var(--color-author)',
            display: 'flex',
            alignItems: 'center',
            padding: narrow ? 0 : '0 10px',
            overflow: 'hidden',
            whiteSpace: 'nowrap',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {!narrow && authorLabel}
        </div>
        <div
          style={{
            flex: p,
            minWidth: 0,
            background: 'var(--color-partner)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            padding: narrow ? 0 : '0 10px',
            overflow: 'hidden',
            whiteSpace: 'nowrap',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {!narrow && partnerLabel}
        </div>
      </div>
      {narrow && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            marginTop: 6,
            fontSize: 14,
            fontWeight: 700,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          <span style={{ color: 'var(--color-author)' }}>{authorLabel}</span>
          <span style={{ color: 'var(--color-partner)' }}>{partnerLabel}</span>
        </div>
      )}
    </div>
  );
}
