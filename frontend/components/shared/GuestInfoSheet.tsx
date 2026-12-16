'use client';

import { usePathname, useRouter } from 'next/navigation';
import { User } from '@/lib/types/user';
import { authHref, safeRedirect } from '@/lib/auth/oauth';

/**
 * 게스트 제약 안내 바텀시트.
 * 우측 상단 프로필(UserChip)·하단 "내 활동" 탭에서 공통으로 사용.
 */
export function GuestInfoSheet({ user, onClose }: { user: User; onClose: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const nextPath = safeRedirect(pathname);
  const nickname = user.nickname || '게스트';

  return (
    <>
      {/* 오버레이 */}
      <div onClick={onClose} className="fixed inset-0 z-[400] bg-black/30" />
      {/* 바텀시트 */}
      <div
        data-testid="guest-info-sheet"
        className="fixed left-0 right-0 bottom-0 z-[401] mx-auto w-full max-w-[640px] bg-bg border-t border-line px-5 pt-5 pb-8"
      >
        <div className="text-[13px] text-sub">게스트 · {nickname}</div>
        <div className="mt-1 text-[18px] font-bold text-ink">게스트로는 할 수 없어요</div>

        <ul className="mt-4 flex flex-col gap-2 text-[14px] text-ink list-disc pl-5">
          <li>올린 뒤 수정·삭제할 수 없어요</li>
          <li>내 사연 목록에 저장되지 않아요</li>
          <li>상대 초대·결과 알림을 받을 수 없어요</li>
        </ul>
        <div className="mt-3 text-[13px] text-sub">투표와 댓글은 게스트도 할 수 있어요.</div>

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => { onClose(); router.push(authHref('/signup', nextPath)); }}
            className="h-12 w-full rounded-md bg-ink text-bg text-[15px] font-semibold"
          >
            회원가입하기
          </button>
          <button
            type="button"
            onClick={() => { onClose(); router.push(authHref('/login', nextPath)); }}
            className="h-12 w-full rounded-md border border-ink text-ink text-[15px] font-semibold"
          >
            로그인
          </button>
          <button type="button" onClick={onClose} className="h-11 w-full text-[14px] text-sub">
            게스트로 계속하기
          </button>
        </div>
      </div>
    </>
  );
}
