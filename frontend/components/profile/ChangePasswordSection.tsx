'use client';

import { Icon } from '@/components/shared/Icon';

import { useState } from 'react';
import { api } from '@/lib/api/client';
import { useUserStore } from '@/lib/store/userStore';

/**
 * 프로필 화면용 비밀번호 변경 섹션.
 * - 이메일 가입자만 표시 (게스트·OAuth 비표시)
 * - 현재 비밀번호 + 새 비밀번호 + 확인
 * - 변경 성공 시 user store 갱신 + 폼 초기화
 */
export function ChangePasswordSection() {
  const user = useUserStore((s) => s.user);
  const setUser = useUserStore((s) => s.setUser);
  const [open, setOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  if (!user || user.isGuest) return null;
  if (user.provider) return null; // OAuth 사용자는 비밀번호 미보유

  function reset() {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setError('');
    setSuccess(false);
  }

  const canSubmit = currentPassword.length >= 4
      && newPassword.length >= 8
      && newPassword === confirmPassword
      && newPassword !== currentPassword
      && !submitting;

  async function handleSubmit() {
    if (!canSubmit) return;
    setSubmitting(true);
    setError('');
    try {
      const r = await api.post('/api/users/me/password', {
        currentPassword,
        newPassword,
      });
      if (r.data) setUser(r.data);
      setSuccess(true);
      reset();
      setTimeout(() => { setSuccess(false); setOpen(false); }, 2000);
    } catch (e: any) {
      const code = e.response?.data?.error?.code;
      if (code === 'PASSWORD_MISMATCH') setError('현재 비밀번호가 일치하지 않아요.');
      else if (code === 'SAME_PASSWORD') setError('새 비밀번호는 현재 비밀번호와 달라야 해요.');
      else setError(e.response?.data?.error?.message || '비밀번호 변경에 실패했어요.');
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full h-12 px-4 flex items-center justify-between text-[15px] text-ink border-b border-line text-left"
      >
        비밀번호 변경
        <span className="text-sub">›</span>
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="text-[15px] font-semibold text-ink">비밀번호 변경</div>
        <button
          type="button"
          onClick={() => { reset(); setOpen(false); }}
          aria-label="닫기"
          className="w-11 h-11 text-[20px] text-sub"
        >
          <Icon name="close" size={20} />
        </button>
      </div>

      <Field label="현재 비밀번호">
        <input
          type="password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          autoComplete="current-password"
          className={inputCls}
        />
      </Field>
      <Field label="새 비밀번호 (8자 이상)">
        <input
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          autoComplete="new-password"
          className={inputCls}
        />
      </Field>
      <Field label="새 비밀번호 확인">
        <input
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          autoComplete="new-password"
          onKeyDown={(e) => e.key === 'Enter' && canSubmit && handleSubmit()}
          className={inputCls}
        />
        {confirmPassword && newPassword !== confirmPassword && (
          <p className="text-[13px] text-danger mt-1">비밀번호가 일치하지 않아요</p>
        )}
      </Field>

      {error && <p role="alert" className="text-[13px] text-danger">{error}</p>}
      {success && <p className="text-[13px] text-ink">비밀번호가 변경되었어요</p>}

      <button
        type="button"
        onClick={handleSubmit}
        disabled={!canSubmit}
        className="h-12 rounded-md bg-ink text-bg text-[15px] font-semibold disabled:opacity-40"
      >
        {submitting ? '변경 중...' : '변경하기'}
      </button>
    </div>
  );
}

const inputCls = 'h-12 w-full border border-edge rounded-md px-3 text-[15px] text-ink bg-bg outline-none focus:border-ink';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-[13px] font-semibold text-ink mb-1">{label}</label>
      {children}
    </div>
  );
}
