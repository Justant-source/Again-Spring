'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useUserStore, useHasHydrated } from '@/lib/store/userStore';
import { DeleteAccountModal } from '@/components/profile/DeleteAccountModal';
import { ChangePasswordSection } from '@/components/profile/ChangePasswordSection';
import { permissionsFor } from '@/lib/constants/userPermissions';
import { api } from '@/lib/api/client';
import { generateGuestNickname } from '@/lib/utils/guestNickname';
import { PhoneFrame, PhoneHeader } from '@/components/shared/PhoneFrame';

const inputCls = 'h-11 w-full border border-edge rounded-md px-3 text-[15px] text-ink bg-bg outline-none focus:border-ink';
const btnCls = 'h-11 px-3 rounded-md border border-edge text-[14px] text-ink whitespace-nowrap disabled:opacity-40';
const menuBtnCls = 'w-full h-12 px-4 flex items-center justify-between text-[15px] text-ink border-b border-line text-left';

export default function ProfileInfoPage() {
  const router = useRouter();
  const user = useUserStore((s) => s.user);
  const setUser = useUserStore((s) => s.setUser);
  const clearUser = useUserStore((s) => s.clear);
  const hasHydrated = useHasHydrated();

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [newNickname, setNewNickname] = useState('');
  const [nickSaving, setNickSaving] = useState(false);
  const [nickShuffling, setNickShuffling] = useState(false);
  const [nickError, setNickError] = useState('');
  const [nickSuccess, setNickSuccess] = useState(false);

  useEffect(() => {
    if (hasHydrated && (!user || user.isGuest)) {
      router.push('/login');
    }
  }, [hasHydrated, user, router]);

  useEffect(() => {
    if (user) {
      setNewNickname(user.nickname || '');
      setNickError('');
      setNickSuccess(false);
    }
  }, [user]);

  if (!hasHydrated || !user) return null;

  const handleLogout = () => {
    clearUser();
    router.push('/');
  };

  const handleSaveNickname = async () => {
    const trimmed = newNickname.trim();
    if (!trimmed || trimmed.length < 3 || trimmed.length > 12) {
      setNickError('닉네임은 3~12자여야 해요');
      return;
    }
    if (trimmed === user.nickname) {
      setNickError('현재와 동일한 닉네임이에요');
      return;
    }
    setNickSaving(true);
    setNickError('');
    try {
      const checkRes = await api.get(`/api/auth/check-nickname?nickname=${encodeURIComponent(trimmed)}`);
      if (!checkRes.data.available) {
        setNickError('이미 사용 중인 닉네임이에요');
        return;
      }
      const res = await api.patch('/api/users/me', { nickname: trimmed });
      setUser({ ...user, nickname: res.data.nickname || trimmed });
      setNickSuccess(true);
    } catch {
      setNickError('닉네임 변경에 실패했어요');
    } finally {
      setNickSaving(false);
    }
  };

  const handleShuffleNickname = async () => {
    setNickShuffling(true);
    setNickError('');
    try {
      for (let i = 0; i < 10; i++) {
        const candidate = generateGuestNickname();
        try {
          const res = await api.get(`/api/auth/check-nickname?nickname=${encodeURIComponent(candidate)}`);
          if (res.data.available) {
            setNewNickname(candidate);
            setNickSuccess(false);
            return;
          }
        } catch {
          setNewNickname(candidate);
          setNickSuccess(false);
          return;
        }
      }
      setNewNickname(generateGuestNickname());
      setNickSuccess(false);
    } finally {
      setNickShuffling(false);
    }
  };

  return (
    <PhoneFrame>
      <PhoneHeader title="내 정보" />
      <div className="px-4 pt-5 pb-16 flex flex-col gap-6">
        <div>
          <div className="text-[13px] text-sub">닉네임</div>
          <div className="text-[16px] font-semibold text-ink break-all">{user.nickname}</div>
          {user.email && <div className="text-[13px] text-sub mt-0.5 break-all">{user.email}</div>}
        </div>

        {/* 닉네임 변경 */}
        <div>
          <label htmlFor="profile-nickname" className="block text-[14px] font-semibold text-ink mb-1.5">닉네임 변경</label>
          <div className="flex gap-2 items-center">
            <input
              id="profile-nickname"
              value={newNickname}
              onChange={(e) => { setNewNickname(e.target.value); setNickError(''); setNickSuccess(false); }}
              placeholder={user.nickname}
              maxLength={12}
              className={`${inputCls} flex-1 min-w-0`}
            />
            <button type="button" onClick={handleShuffleNickname} disabled={nickShuffling} className={btnCls}>
              {nickShuffling ? '...' : '다른 이름'}
            </button>
            <button type="button" onClick={handleSaveNickname} disabled={nickSaving} className="h-11 px-3 rounded-md bg-ink text-bg text-[14px] font-semibold whitespace-nowrap disabled:opacity-40">
              {nickSaving ? '...' : '저장'}
            </button>
          </div>
          {nickError && <div role="alert" className="text-[13px] text-danger mt-1">{nickError}</div>}
          {nickSuccess && <div className="text-[13px] text-sub mt-1">닉네임이 변경됐어요</div>}
        </div>

        {/* 비밀번호 변경 */}
        <div>
          <ChangePasswordSection />
        </div>

        {/* 관리자 */}
        {(permissionsFor(user).ui.showAdminEntryButton || permissionsFor(user).admin.canAccessMarketing) && (
          <div className="border-t border-line">
            {permissionsFor(user).ui.showAdminEntryButton && (
              <button type="button" onClick={() => router.push('/admin')} className={menuBtnCls}>
                관리자 대시보드
              </button>
            )}
            {permissionsFor(user).admin.canAccessMarketing && (
              <button type="button" onClick={() => router.push('/admin/marketing')} className={menuBtnCls}>
                마케팅 관리
              </button>
            )}
          </div>
        )}

        {/* 로그아웃 / 계정 삭제 */}
        <div className="flex gap-2">
          <button type="button" onClick={handleLogout} className="flex-1 h-11 rounded-md border border-edge text-[14px] text-ink">
            로그아웃
          </button>
          <button type="button" onClick={() => setShowDeleteModal(true)} className="flex-1 h-11 rounded-md border border-danger text-[14px] text-danger">
            계정 삭제
          </button>
        </div>
      </div>

      <DeleteAccountModal
        open={showDeleteModal}
        user={user}
        onClose={() => setShowDeleteModal(false)}
        onDeleted={() => {
          clearUser();
          router.push('/');
        }}
      />
    </PhoneFrame>
  );
}
