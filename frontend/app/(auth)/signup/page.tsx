'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { PhoneFrame, PhoneHeader } from '@/components/shared/PhoneFrame';
import { Icon } from '@/components/shared/Icon';
import { useUserStore } from '@/lib/store/userStore';
import { api } from '@/lib/api/client';
import { oauthRedirect, safeRedirect, authHref } from '@/lib/auth/oauth';
import { generateGuestNickname } from '@/lib/utils/guestNickname';

const inputCls = 'w-full h-12 border border-edge rounded-md px-3 text-[16px] text-ink bg-bg outline-none focus:border-ink';
const labelCls = 'block text-[14px] font-semibold text-ink mb-1.5';

export default function SignupPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setUser = useUserStore((s) => s.setUser);
  const guestUser = useUserStore((s) => s.user);
  const nextPath = safeRedirect(searchParams.get('redirect') || searchParams.get('next'));

  const [nickname, setNickname] = useState('');
  const [nicknameShuffling, setNicknameShuffling] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [sentToEmail, setSentToEmail] = useState('');
  const [termsAgreed] = useState(true);
  const [privacyAgreed] = useState(true);
  const [disclaimerAgreed] = useState(true);
  const [marketingAgreed] = useState(false);
  const [termsModalUrl, setTermsModalUrl] = useState<string | null>(null);
  const [duplicateEmailModal, setDuplicateEmailModal] = useState(false);

  useEffect(() => {
    if (guestUser?.isGuest && guestUser?.nickname) {
      setNickname(guestUser.nickname);
    }
  }, [guestUser]);

  // 메일 딥링크(/signup?email=...&code=...)로 진입 시 이메일·인증코드 자동 입력
  useEffect(() => {
    const urlEmail = searchParams.get('email');
    const urlCode = searchParams.get('code');
    if (urlEmail) {
      setEmail(urlEmail);
      setSentToEmail(urlEmail);
      setCodeSent(true);
    }
    if (urlCode) {
      setVerificationCode(urlCode.replace(/\D/g, '').slice(0, 4));
    }
  }, [searchParams]);

  const handleShuffleNickname = async () => {
    setNicknameShuffling(true);
    try {
      for (let i = 0; i < 10; i++) {
        const candidate = generateGuestNickname();
        try {
          const res = await api.get(`/api/auth/check-nickname?nickname=${encodeURIComponent(candidate)}`);
          if (res.data.available) {
            setNickname(candidate);
            return;
          }
        } catch {
          setNickname(candidate);
          return;
        }
      }
      setNickname(generateGuestNickname());
    } finally {
      setNicknameShuffling(false);
    }
  };

  const handleSendCode = async () => {
    if (!email) {
      setError('이메일을 입력해주세요');
      return;
    }
    setError('');
    setSendingCode(true);
    try {
      await api.post('/api/auth/send-verification', { email });
      setCodeSent(true);
      setSentToEmail(email);
    } catch (err: any) {
      if (err.response?.data?.error?.code === 'USER_ALREADY_EXISTS') {
        setDuplicateEmailModal(true);
      } else {
        setError(err.response?.data?.error?.message || '인증코드 발송에 실패했어요');
      }
    } finally {
      setSendingCode(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (nickname.length < 3 || nickname.length > 12) {
      setError('이름은 3자 이상 12자 이하여야 해요');
      return;
    }
    if (!email) {
      setError('이메일을 입력해주세요');
      return;
    }
    if (!codeSent) {
      setError('이메일 인증코드를 먼저 전송해주세요');
      return;
    }
    if (email !== sentToEmail) {
      setError('이메일이 변경되었어요. 새 주소로 인증코드를 다시 전송해주세요');
      return;
    }
    if (verificationCode.length !== 4) {
      setError('인증코드 4자리를 입력해주세요');
      return;
    }
    if (password.length < 8) {
      setError('비밀번호는 8자 이상이어야 해요');
      return;
    }
    if (password !== passwordConfirm) {
      setError('비밀번호가 일치하지 않아요');
      return;
    }


    setLoading(true);
    try {
      const response = await api.post('/api/auth/signup', {
        nickname,
        email,
        password,
        verificationCode,
        termsAgreed,
        privacyAgreed,
        disclaimerAgreed,
        marketingAgreed,
        migrateFromGuestId: guestUser?.isGuest ? guestUser.id : undefined,
      });
      const { user, token } = response.data;
      if (token?.accessToken) {
        localStorage.setItem('again-spring-token', token.accessToken);
      }
      setUser(user);
      router.push(nextPath);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || '회원가입에 실패했어요');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PhoneFrame>
      <PhoneHeader
        title="회원가입"
        onBack={() => window.history.length > 1 ? router.back() : router.replace('/login')}
      />
      <div className="px-4 pt-6 pb-8 flex flex-col gap-6">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div>
            <label htmlFor="signup-nickname" className={labelCls}>닉네임</label>
            <div className="flex items-center gap-2">
              <input
                id="signup-nickname"
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className={`${inputCls} flex-1`}
              />
              <button
                type="button"
                onClick={handleShuffleNickname}
                disabled={nicknameShuffling}
                className="h-12 px-3 text-[14px] text-ink underline whitespace-nowrap disabled:opacity-50"
              >
                {nicknameShuffling ? '...' : '다른 이름'}
              </button>
            </div>
            <div className="text-[13px] text-sub mt-1">3~12자</div>
          </div>

          <div>
            <label htmlFor="signup-email" className={labelCls}>이메일</label>
            <div className="flex items-center gap-2">
              <input
                id="signup-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`${inputCls} flex-1`}
              />
              <button
                type="button"
                onClick={handleSendCode}
                disabled={sendingCode || !email}
                className="h-12 px-3 rounded-md bg-ink text-bg text-[14px] font-semibold whitespace-nowrap disabled:opacity-40"
              >
                {sendingCode ? '전송 중...' : codeSent ? '재전송' : '인증코드 전송'}
              </button>
            </div>
            {codeSent && (
              <div className="text-[13px] text-sub mt-1">{sentToEmail}로 인증코드를 발송했어요</div>
            )}
          </div>

          {codeSent && (
            <div>
              <label htmlFor="signup-code" className={labelCls}>인증코드</label>
              <input
                id="signup-code"
                type="text"
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                maxLength={4}
                inputMode="numeric"
                className={`${inputCls} tracking-[0.3em] text-center text-[18px]`}
              />
            </div>
          )}

          <div>
            <label htmlFor="signup-password" className={labelCls}>비밀번호</label>
            <input
              id="signup-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputCls}
            />
            <div className="text-[13px] text-sub mt-1">8자 이상</div>
          </div>

          <div>
            <label htmlFor="signup-password-confirm" className={labelCls}>비밀번호 확인</label>
            <input
              id="signup-password-confirm"
              type="password"
              autoComplete="new-password"
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              className={inputCls}
            />
          </div>

          {error && (
            <div role="alert" className="text-[14px] text-danger">{error}</div>
          )}

          <button
            type="submit"
            disabled={loading || !termsAgreed || !privacyAgreed || !disclaimerAgreed}
            className="h-12 rounded-md bg-ink text-bg text-[16px] font-semibold disabled:opacity-40"
          >
            {loading ? '가입 중...' : '가입하기'}
          </button>
        </form>

        {/* 소셜 회원가입 */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3 text-[13px] text-sub">
            <div className="flex-1 h-px bg-line" />
            <span className="whitespace-nowrap">또는 소셜 계정으로</span>
            <div className="flex-1 h-px bg-line" />
          </div>
          <button
            type="button"
            onClick={() => oauthRedirect('google', nextPath)}
            className="flex items-center justify-center gap-2 h-12 border border-edge rounded-md bg-bg text-[15px] text-ink"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
              <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615Z" fill="#4285F4"/>
              <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18Z" fill="#34A853"/>
              <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332Z" fill="#FBBC05"/>
              <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58Z" fill="#EA4335"/>
            </svg>
            Google로 가입하기
          </button>
        </div>

        <div className="text-center text-[14px]">
          <Link href={authHref('/login', nextPath)} className="inline-block py-3 -my-3 text-ink underline">
            이미 계정이 있어요
          </Link>
        </div>
      </div>

      {/* 이메일 중복 안내 */}
      {duplicateEmailModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[300] flex items-center justify-center bg-black/50 px-4"
        >
          <div className="w-full max-w-[360px] bg-bg p-5 flex flex-col gap-4">
            <div className="text-[18px] font-bold text-ink">이미 가입된 이메일이에요</div>
            <div className="text-[14px] text-ink leading-relaxed">
              <strong>{email}</strong>은 이미 가입된 계정이에요.<br />
              다른 이메일로 인증하거나, 로그인 화면에서 기존 계정으로 들어가 주세요.
            </div>
            <button
              type="button"
              onClick={() => { setDuplicateEmailModal(false); setEmail(''); }}
              className="h-12 rounded-md bg-ink text-bg text-[15px] font-semibold"
            >
              다른 이메일로 인증하기
            </button>
            <button
              type="button"
              onClick={() => { setDuplicateEmailModal(false); router.push(authHref('/login', nextPath)); }}
              className="h-12 rounded-md border border-edge text-ink text-[15px]"
            >
              로그인 화면으로 가기
            </button>
          </div>
        </div>
      )}

      {/* 약관 전문 보기 */}
      {termsModalUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setTermsModalUrl(null)}
          className="fixed inset-0 z-[300] flex items-center justify-center bg-black/60 px-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[480px] h-[75vh] bg-bg flex flex-col overflow-hidden"
          >
            <div className="flex justify-end px-3 py-2">
              <button
                type="button"
                onClick={() => setTermsModalUrl(null)}
                aria-label="닫기"
                className="w-11 h-11 text-[20px] text-ink"
              ><Icon name="close" size={20} /></button>
            </div>
            <iframe src={termsModalUrl} className="flex-1 border-0" title="약관 전문" />
          </div>
        </div>
      )}
    </PhoneFrame>
  );
}

function ConsentRow({
  checked, onChange, label, required, onViewClick,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  required: boolean;
  onViewClick?: () => void;
}) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13, color: 'var(--color-ink)' }}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        style={{ width: 15, height: 15, flexShrink: 0 }}
      />
      <span style={{ flex: 1 }}>
        {required && <span style={{ color: 'var(--color-ink)', marginRight: 3 }}>*</span>}
        {label}
      </span>
      {onViewClick && (
        <button
          type="button"
          onClick={onViewClick}
          style={{
            background: 'none', border: 'none', padding: 0,
            fontSize: 11, color: 'var(--color-sub)', textDecoration: 'underline', cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          전문 보기
        </button>
      )}
    </label>
  );
}
