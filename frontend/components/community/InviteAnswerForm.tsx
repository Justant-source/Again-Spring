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
      <div className="mb-5">
        <div className="text-[13px] text-sub mb-2">제목</div>
        <div className="min-h-[40px] px-0 py-2 flex items-center border-b border-line text-[15px] text-ink break-words">
          {userTitle}
        </div>
      </div>

      <div className="mb-5">
        <label htmlFor="invite-answer-body" className="block text-[13px] text-sub mb-2">{bodyLabel}</label>
        <textarea
          id="invite-answer-body"
          value={bodyRaw}
          onChange={(e) => onBodyChange(e.target.value)}
          placeholder="상대방의 입장에서 이야기해주세요"
          maxLength={600}
          className="w-full min-h-[200px] p-3 border border-edge rounded-md bg-bg text-[15px] leading-[1.7] text-ink outline-none focus:border-ink resize-y"
        />
        <div className="text-right text-[13px] text-sub mt-1">{bodyRaw.length} / 600</div>
      </div>

      {error && (
        <div role="alert" className="text-[14px] text-danger mb-5">
          {error}
        </div>
      )}

      <button
        type="button"
        onClick={onSubmit}
        disabled={submitting}
        data-testid={submitTestId}
        className="w-full h-12 rounded-md bg-ink text-bg text-[15px] font-semibold disabled:opacity-40"
      >
        {submitting ? '제출 중...' : submitLabel}
      </button>
    </>
  );
}
