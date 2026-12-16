'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { PhoneFrame, PhoneHeader } from '@/components/shared/PhoneFrame';
import { useUserStore } from '@/lib/store/userStore';
import { api } from '@/lib/api/client';
import { generateGuestNickname } from '@/lib/utils/guestNickname';

export default function GuestPage() {
  const router = useRouter();
  const setUser = useUserStore((s) => s.setUser);

  const [nickname, setNickname] = useState('');
  const [placeholder, setPlaceholder] = useState('닉네임 (선택)');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setPlaceholder(generateGuestNickname());
  }, []);

  const handleShuffle = () => {
    setPlaceholder(generateGuestNickname());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    setLoading(true);
    try {
      const finalNickname = nickname.trim() || placeholder;
      const response = await api.post('/api/auth/guest', {
        nickname: finalNickname,
      });
      const { user, token } = response.data;
      if (token?.accessToken) {
        localStorage.setItem('again-spring-token', token.accessToken);
      }
      setUser(user);
      router.push('/community');
    } catch (err: any) {
      setError(err.response?.data?.error?.message || '게스트 입장에 실패했어요');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PhoneFrame>
      <PhoneHeader
        title="게스트 입장"
        onBack={() => window.history.length > 1 ? router.back() : router.replace('/')}
      />
      <div className="px-4 pt-6 pb-8 flex flex-col gap-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div>
            <label htmlFor="guest-nickname" className="block text-[14px] font-semibold text-ink mb-1.5">닉네임</label>
            <input
              id="guest-nickname"
              type="text"
              placeholder={placeholder}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              className="w-full h-12 border border-edge rounded-md px-3 text-[16px] text-ink bg-bg outline-none focus:border-ink"
            />
            <div className="flex justify-end mt-1">
              <button type="button" onClick={handleShuffle} className="h-11 px-1 text-[14px] text-ink underline">
                다른 이름
              </button>
            </div>
          </div>

          <div className="text-[13px] text-sub leading-relaxed">
            게스트는 글과 댓글을 쓸 수 있고, 언제든 회원가입으로 전환할 수 있어요.
          </div>

          {error && (
            <div role="alert" className="text-[14px] text-danger">{error}</div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="h-12 rounded-md bg-ink text-bg text-[16px] font-semibold disabled:opacity-40"
          >
            {loading ? '입장 중...' : '시작하기'}
          </button>
        </form>
      </div>
    </PhoneFrame>
  );
}
