'use client';

import type { CSSProperties } from 'react';

interface InviteManageActionsProps {
  canClaim: boolean;
  canEdit: boolean;
  canDelete: boolean;
  /** 등록 회원만 claim CTA 표시 */
  isRegistered: boolean;
  busy: boolean;
  onClaim: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

const btnBase: CSSProperties = {
  flex: 1,
  height: 40,
  padding: '0 14px',
  borderRadius: 0,
  fontSize: 14,
  fontWeight: 500,
  cursor: 'pointer',
  border: '1px solid var(--color-edge)',
  background: 'var(--color-bg)',
  color: 'var(--color-ink)',
};

export function InviteManageActions({
  canClaim,
  canEdit,
  canDelete,
  isRegistered,
  busy,
  onClaim,
  onEdit,
  onDelete,
}: InviteManageActionsProps) {
  const showClaim = canClaim && isRegistered;

  if (!showClaim && !canEdit && !canDelete) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {showClaim && (
        <button
          type="button"
          data-testid="invite-claim-btn"
          onClick={onClaim}
          disabled={busy}
          style={{
            ...btnBase,
            width: '100%',
            background: 'var(--color-ink)',
            color: 'var(--color-bg)',
            border: 'none',
            opacity: busy ? 0.6 : 1,
          }}
        >
          내 계정으로 연결
        </button>
      )}
      <div style={{ display: 'flex', gap: 10 }}>
        {canEdit && (
          <button
            type="button"
            data-testid="invite-edit-btn"
            onClick={onEdit}
            disabled={busy}
            style={{ ...btnBase, opacity: busy ? 0.6 : 1 }}
          >
            수정
          </button>
        )}
        {canDelete && (
          <button
            type="button"
            data-testid="invite-delete-btn"
            onClick={onDelete}
            disabled={busy}
            style={{
              ...btnBase,
              color: 'var(--color-danger)',
              borderColor: 'var(--color-ink)',
              opacity: busy ? 0.6 : 1,
            }}
          >
            삭제
          </button>
        )}
      </div>
    </div>
  );
}
