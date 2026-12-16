import type { CSSProperties } from 'react';

/**
 * 글 목록 한 줄 (광장·검색·프로필 목록). 비율·막대·아이콘 없음.
 * 줄 구성: 카테고리 (· 양쪽 글) / 제목 / 미리보기 2줄 / 작성자 · 시간 + 투표·댓글·조회 수 (글자).
 * 투표 전에는 어떤 비율도 보이지 않는다. 투표 수는 참여 수일 뿐이다.
 */
export interface PostRowProps {
  href: string;
  /** 카테고리 라벨 (연인/부부/…) */
  cat: string;
  title: string;
  /** 본문 미리보기 (2줄 생략) */
  preview?: string;
  /** 작성자 닉네임 (없으면 익명 처리는 호출부) */
  author: string;
  /** 상대 시간 ("방금" / "12분 전") */
  time: string;
  votes?: number;
  comments?: number;
  views?: number;
  /** 양쪽 글이 모두 올라왔으면 true */
  paired?: boolean;
}

const META: CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  gap: 12,
  marginTop: 8,
  fontSize: 12.5,
  lineHeight: '18px',
  color: 'var(--color-sub)',
  fontVariantNumeric: 'tabular-nums',
};

export function PostRow({ href, cat, title, preview, author, time, votes = 0, comments = 0, views = 0, paired }: PostRowProps) {
  return (
    <a
      href={href}
      data-testid="post-row"
      style={{
        display: 'block',
        padding: '15px 16px 14px',
        borderBottom: '1px solid var(--color-line)',
        color: 'inherit',
        textDecoration: 'none',
        background: 'var(--color-bg)',
      }}
    >
      <div style={{ fontSize: 13, lineHeight: '18px', color: 'var(--color-sub)' }}>
        {cat}
        {paired && (
          <b style={{ color: 'var(--color-ink)', fontWeight: 600 }}> · 양쪽 글</b>
        )}
      </div>
      <div
        style={{
          fontSize: 16,
          lineHeight: '23px',
          fontWeight: 600,
          color: 'var(--color-ink)',
          margin: '3px 0',
          overflowWrap: 'anywhere',
        }}
      >
        {title}
      </div>
      {preview && (
        <div
          style={{
            fontSize: 14,
            lineHeight: '21px',
            color: 'var(--color-ink)',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
          }}
        >
          {preview}
        </div>
      )}
      <div style={META}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
          {author} · {time}
        </span>
        <span style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>
          투표 {votes} · 댓글 {comments} · 조회 {views}
        </span>
      </div>
    </a>
  );
}
