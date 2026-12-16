'use client';

interface CommentBarProps {
  replyTo?: string;
  onClick: () => void;
}

export function CommentBar({ replyTo, onClick }: CommentBarProps) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onClick(); }}
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        maxWidth: 640,
        margin: '0 auto',
        zIndex: 100,
        background: 'var(--color-bg)',
        borderTop: '1px solid var(--color-line)',
        padding: 'max(10px, env(safe-area-inset-bottom, 10px)) 16px 10px',
        cursor: 'text',
        userSelect: 'none',
      }}
    >
      <span
        style={{
          display: 'flex',
          alignItems: 'center',
          height: 54,
          padding: '0 16px',
          border: '1px solid var(--color-edge)',
          borderRadius: 4,
          fontSize: 14,
          color: 'var(--color-sub)',
        }}
      >
        {replyTo ? `↩ @${replyTo} 에게 대댓글` : '댓글을 남겨주세요.'}
      </span>
    </div>
  );
}
