'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams, useParams } from 'next/navigation';
import { useUserStore } from '@/lib/store/userStore';
import { api } from '@/lib/api/client';
import { getRedirectUri, decodeState, safeRedirect, authHref } from '@/lib/auth/oauth';

export default function OAuthCallbackPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const setUser = useUserStore((s) => s.setUser);
  const [error, setError] = useState('');
  const [returnPath, setReturnPath] = useState('/');

  useEffect(() => {
    const provider = params.provider as string;
    const code = searchParams.get('code');
    const nextPath = safeRedirect(decodeState(searchParams.get('state')));
    setReturnPath(nextPath);

    if (!code) {
      setError('인증 코드를 받지 못했어요. 다시 시도해주세요.');
      return;
    }

    const redirectUri = getRedirectUri(provider as 'google');
    const guestToken = localStorage.getItem('again-spring-token') ?? undefined;

    api
      .post(`/api/auth/oauth2/${provider}`, { code, redirectUri, guestToken })
      .then((res) => {
        const data = res.data;
        setUser(data.user);
        if (data.token?.accessToken) {
          localStorage.setItem('again-spring-token', data.token.accessToken);
        }
        router.replace(nextPath);
      })
      .catch((err) => {
        const msg = err.response?.data?.error?.message ?? '소셜 로그인에 실패했어요';
        setError(msg);
      });
  }, []);

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-[100dvh] gap-4 px-6 bg-bg">
        <p role="alert" className="text-[15px] text-danger text-center">{error}</p>
        <button type="button" onClick={() => router.push(authHref('/login', returnPath))} className="h-11 px-3 text-[14px] text-ink underline">
          로그인 페이지로 돌아가기
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center h-[100dvh] bg-bg">
      <p className="text-[15px] text-sub">로그인 처리 중...</p>
    </div>
  );
}
