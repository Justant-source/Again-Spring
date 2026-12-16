'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { PhoneFrame, PhoneHeader } from '@/components/shared/PhoneFrame';
import { useUserStore } from '@/lib/store/userStore';
import { api } from '@/lib/api/client';
import { oauthRedirect, safeRedirect, authHref } from '@/lib/auth/oauth';
import { isInAppBrowser, isAndroid, intentOpenUrl } from '@/lib/utils/browser';

const inputCls = 'w-full h-12 border border-edge rounded-md px-3 text-[16px] text-ink bg-bg outline-none focus:border-ink';
const labelCls = 'block text-[14px] font-semibold text-ink mb-1.5';

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setUser = useUserStore((s) => s.setUser);
  const nextPath = safeRedirect(searchParams.get('redirect') || searchParams.get('next'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [inApp, setInApp] = useState(false);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  useEffect(() => {
    setInApp(isInAppBrowser());
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setErrorCode('');

    if (!email || !password) {
      setError('이메일과 비밀번호를 입력해주세요');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/api/auth/login', {
        email,
        password,
      });
      const { user, token } = response.data;
      if (token?.accessToken) {
        localStorage.setItem('again-spring-token', token.accessToken);
      }
      setUser(user);
      router.push(nextPath);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || '로그인에 실패했어요');
      setErrorCode(err.response?.data?.error?.code || '');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PhoneFrame>
      <PhoneHeader title="로그인" onBack={() => router.replace(nextPath)} />
      <div className="px-4 pt-6 pb-8 flex flex-col gap-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label htmlFor="login-email" className={labelCls}>이메일</label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="login-password" className={labelCls}>비밀번호</label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputCls}
            />
          </div>

          {error && (
            <div role="alert" className="text-[14px] text-danger leading-relaxed">
              <div>{error}</div>
              {errorCode === 'EMAIL_NOT_REGISTERED' && (
                <Link href={authHref('/signup', nextPath)} className="inline-block mt-2 text-[14px] font-semibold text-ink underline">
                  회원가입 하러 가기
                </Link>
              )}
              {errorCode === 'WRONG_PASSWORD' && (
                <Link href="/forgot-password" className="inline-block mt-2 py-3 -my-3 text-[14px] font-semibold text-ink underline">
                  비밀번호 찾기
                </Link>
              )}
              {errorCode === 'OAUTH_LOGIN_REQUIRED' && (
                <div className="mt-1 text-[13px] text-sub">아래 소셜 로그인 버튼을 사용해주세요.</div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="h-12 rounded-md bg-ink text-bg text-[16px] font-semibold disabled:opacity-40"
          >
            {loading ? '로그인 중...' : '로그인'}
          </button>
        </form>

        {/* 소셜 로그인 */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3 text-[13px] text-sub">
            <div className="flex-1 h-px bg-line" />
            <span className="whitespace-nowrap">또는 소셜 로그인</span>
            <div className="flex-1 h-px bg-line" />
          </div>
          {inApp && (
            <div className="text-[13px] text-sub leading-relaxed border border-line p-3">
              카카오톡 브라우저에서는 구글 로그인이 제한됩니다.<br />
              아래 버튼으로 외부 브라우저에서 열어주세요.
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              if (inApp) {
                const currentUrl = typeof window !== 'undefined' ? window.location.href : '';
                if (isAndroid()) {
                  window.location.href = intentOpenUrl(currentUrl);
                } else {
                  setIosGuideOpen(true);
                }
                return;
              }
              oauthRedirect('google', nextPath);
            }}
            className="flex items-center justify-center gap-2 h-12 border border-edge rounded-md bg-bg text-[15px] text-ink"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
              <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615Z" fill="#4285F4" />
              <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18Z" fill="#34A853" />
              <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332Z" fill="#FBBC05" />
              <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58Z" fill="#EA4335" />
            </svg>
            {inApp ? '외부 브라우저에서 Google 로그인' : 'Google로 계속하기'}
          </button>

          {/* iOS 인앱 브라우저 안내 */}
          {iosGuideOpen && (
            <div
              onClick={() => setIosGuideOpen(false)}
              className="fixed inset-0 z-[300] flex items-end justify-center bg-black/40"
            >
              <div
                role="dialog"
                aria-modal="true"
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[640px] bg-bg px-5 pt-6 pb-10"
              >
                <div className="text-[15px] font-bold text-ink mb-4">외부 브라우저에서 열기</div>
                <ol className="pl-5 list-decimal text-[14px] leading-loose text-ink">
                  <li>화면 오른쪽 하단 더보기 버튼을 누르세요</li>
                  <li><strong>기본 브라우저로 열기</strong> 또는 <strong>Safari로 열기</strong>를 선택하세요</li>
                  <li>이후 구글 로그인을 진행해주세요</li>
                </ol>
                <button
                  type="button"
                  onClick={() => setIosGuideOpen(false)}
                  className="mt-6 w-full h-12 rounded-md bg-ink text-bg text-[15px] font-semibold"
                >
                  확인
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-center gap-4 text-[14px] text-sub">
          <Link href={authHref('/signup', nextPath)} className="underline py-3 -my-3 px-2 -mx-2">회원가입</Link>
          <span className="text-edge">|</span>
          <Link href="/forgot-password" className="underline py-3 -my-3 px-2 -mx-2">비밀번호 찾기</Link>
        </div>
      </div>
    </PhoneFrame>
  );
}
