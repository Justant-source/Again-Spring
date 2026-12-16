'use client';

interface InviteAnswerFormProps {
  userTitle: string;
  bodyRaw: string;
  onBodyChange: (value: string) => void;
  onSubmit: () => void;
  submitting: boolean;
  error: string | null;
  /** 제출 버튼 라벨 */
  submitLabel?: string;
  /** textarea 위 라벨 */
  bodyLabel?: string;
  /** 다시 작성 CTA용 testid */
  submitTestId?: string;
}

export function InviteAnswerForm({
  userTitle,
  bodyRaw,
  onBodyChange,
  onSubmit,
  submitting,
  error,
  submitLabel = '덧붙이기',
  bodyLabel = '상대방으로 답하기',
  submitTestId,
}: InviteAnswerFormProps) {
  return (
    <>
      <div style={{ marginBottom: 20 }}>
        <label style={{ fontSize: 12, color: 'var(--B-meta)', display: 'block', marginBottom: 8 }}>
          제목
        </label>
        <div
          style={{
            width: '100%',
            height: 40,
            padding: '0 12px',
            display: 'flex',
            alignItems: 'center',
            border: '1px solid var(--B-border)',
            borderRadius: 4,
            fontSize: 14,
            color: 'var(--B-ink)',
            background: 'var(--B-bg)',
          }}
        >
          {userTitle}
        </div>
      </div>

      <div style={{ marginBottom: 20 }}>
        <label style={{ fontSize: 12, color: 'var(--B-meta)', display: 'block', marginBottom: 8 }}>
          {bodyLabel}
        </label>
        <textarea
          value={bodyRaw}
          onChange={(e) => onBodyChange(e.target.value)}
          placeholder="상대방의 입장에서 이야기해주세요"
          maxLength={600}
          style={{
            width: '100%',
            minHeight: 200,
            padding: '12px 14px',
            border: '1px solid var(--faction-partner)',
            borderRadius: 4,
            background: 'var(--faction-partner-bg)',
            fontSize: 14,
            lineHeight: '20px',
            color: 'var(--B-ink)',
            outline: 'none',
            resize: 'vertical',
          }}
        />
        <div
          style={{
            textAlign: 'right',
            fontSize: 12,
            color: 'var(--B-meta)',
            marginTop: 6,
          }}
        >
          {bodyRaw.length} / 600
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: '12px 14px',
            background: 'var(--B-bg)',
            border: '1px solid var(--B-accent)',
            borderRadius: 4,
            fontSize: 13,
            color: 'var(--B-accent-dk)',
            marginBottom: 20,
          }}
        >
          {error}
        </div>
      )}

      <button
        type="button"
        onClick={onSubmit}
        disabled={submitting}
        data-testid={submitTestId}
        style={{
          width: '100%',
          height: 40,
          padding: '0 16px',
          background: 'var(--B-accent)',
          color: 'var(--B-accent-fg)',
          border: 'none',
          borderRadius: 4,
          fontSize: 14,
          fontWeight: 500,
          cursor: submitting ? 'default' : 'pointer',
          opacity: submitting ? 0.6 : 1,
          transition: 'all 0.2s',
        }}
      >
        {submitting ? '제출 중...' : submitLabel}
      </button>
    </>
  );
}
