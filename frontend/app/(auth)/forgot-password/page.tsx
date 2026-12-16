// Forgot Password Page
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PhoneFrame, PhoneHeader } from '@/components/shared/PhoneFrame';
import { api } from '@/lib/api/client';

export default function ForgotPasswordPage() {
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email) {
      setError('이메일을 입력해주세요');
      return;
    }

    setLoading(true);
    try {
      await api.post('/api/auth/forgot-password', { email });
      setSubmitted(true);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || '요청 중 오류가 발생했어요');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PhoneFrame>
      <PhoneHeader title="비밀번호 재설정" onBack={() => window.history.length > 1 ? router.back() : router.replace('/login')} />
      <div className="px-4 pt-6 pb-8 flex flex-col gap-6">
        {submitted ? (
          <>
            <div className="text-[15px] text-ink leading-relaxed">
              <div className="font-semibold mb-2">메일을 확인해주세요</div>
              {email}로 임시 비밀번호를 보냈어요. 메일에서 임시 비밀번호를 확인하고 로그인해 주세요.
              로그인 직후 새 비밀번호를 설정할 수 있어요.
            </div>
            <button
              type="button"
              onClick={() => router.push('/login')}
              className="h-12 rounded-md bg-ink text-bg text-[16px] font-semibold"
            >
              로그인 페이지로
            </button>
          </>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <div className="text-[14px] text-sub leading-relaxed">
              가입한 이메일로 임시 비밀번호를 보내드립니다.
            </div>
            <div>
              <label htmlFor="forgot-email" className="block text-[14px] font-semibold text-ink mb-1.5">이메일</label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-12 border border-edge rounded-md px-3 text-[16px] text-ink bg-bg outline-none focus:border-ink"
              />
            </div>

            {error && <div role="alert" className="text-[14px] text-danger">{error}</div>}

            <button
              type="submit"
              disabled={loading}
              className="h-12 rounded-md bg-ink text-bg text-[16px] font-semibold disabled:opacity-40"
            >
              {loading ? '발송 중...' : '임시 비밀번호 받기'}
            </button>
          </form>
        )}
      </div>
    </PhoneFrame>
  );
}
