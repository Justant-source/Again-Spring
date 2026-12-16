// Reset Password Page
'use client';

import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { PhoneFrame, PhoneHeader } from '@/components/shared/PhoneFrame';
import { api } from '@/lib/api/client';

const inputCls = 'w-full h-12 border border-edge rounded-md px-3 text-[16px] text-ink bg-bg outline-none focus:border-ink';
const labelCls = 'block text-[14px] font-semibold text-ink mb-1.5';

export default function ResetPasswordPage() {
  const router = useRouter();
  const params = useParams();
  const token = params?.token as string;

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!newPassword || !confirmPassword) {
      setError('비밀번호를 입력해주세요');
      return;
    }

    if (newPassword.length < 8) {
      setError('비밀번호는 최소 8자 이상이어야 해요');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('비밀번호가 일치하지 않아요');
      return;
    }

    setLoading(true);
    try {
      await api.post('/api/auth/reset-password', {
        token,
        newPassword,
      });
      setSuccess(true);
      setTimeout(() => {
        router.push('/login');
      }, 2000);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || '비밀번호 재설정에 실패했어요');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PhoneFrame>
      <PhoneHeader title="비밀번호 재설정" onBack={() => window.history.length > 1 ? router.back() : router.replace('/login')} />
      <div className="px-4 pt-6 pb-8 flex flex-col gap-6">
        {success ? (
          <>
            <div className="text-[15px] text-ink leading-relaxed">
              <div className="font-semibold mb-2">비밀번호가 변경되었어요</div>
              새 비밀번호로 로그인해 주세요.
            </div>
          </>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <div>
              <label htmlFor="reset-password" className={labelCls}>새 비밀번호</label>
              <input
                id="reset-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={inputCls}
              />
              <div className="text-[13px] text-sub mt-1">8자 이상</div>
            </div>

            <div>
              <label htmlFor="reset-password-confirm" className={labelCls}>비밀번호 확인</label>
              <input
                id="reset-password-confirm"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={inputCls}
              />
            </div>

            {error && <div role="alert" className="text-[14px] text-danger">{error}</div>}

            <button
              type="submit"
              disabled={loading}
              className="h-12 rounded-md bg-ink text-bg text-[16px] font-semibold disabled:opacity-40"
            >
              {loading ? '변경 중...' : '비밀번호 변경'}
            </button>
          </form>
        )}
      </div>
    </PhoneFrame>
  );
}
