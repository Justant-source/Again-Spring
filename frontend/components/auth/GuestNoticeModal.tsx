'use client';

import React from 'react';

interface GuestNoticeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSignup: () => void;
  onContinueAsGuest?: () => void;
}

export function GuestNoticeModal({ isOpen, onClose, onSignup, onContinueAsGuest }: GuestNoticeModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[300] flex items-end bg-black/30"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[640px] mx-auto bg-bg border-t border-line px-5 pt-5 pb-8 flex flex-col gap-4 max-h-[80vh] overflow-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-[13px] text-sub">게스트</div>
        <div className="text-[18px] font-bold text-ink">게스트로 올리면 이런 점이 달라요</div>

        <ul className="flex flex-col gap-2 text-[14px] text-ink list-disc pl-5">
          <li>올린 뒤 수정·삭제할 수 없어요</li>
          <li>내 사연 목록에 저장되지 않아요</li>
          <li>상대 초대·결과 알림을 받을 수 없어요</li>
        </ul>

        <div className="flex flex-col gap-2 mt-2">
          <button
            type="button"
            onClick={onSignup}
            className="h-12 rounded-md bg-ink text-bg text-[15px] font-semibold"
          >
            가입하고 올리기
          </button>
          <button
            type="button"
            data-testid="guest-notice-continue"
            onClick={(e) => { e.stopPropagation(); (onContinueAsGuest || onClose)(); }}
            className="h-12 rounded-md border border-edge text-ink text-[15px] font-semibold"
          >
            게스트로 올리기
          </button>
        </div>
      </div>
    </div>
  );
}
