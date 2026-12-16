'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useUserStore, useHasHydrated } from '@/lib/store/userStore';
import { notificationApi, NotificationItem } from '@/lib/api/community/notificationApi';
import Link from 'next/link';
import { PhoneFrame, PhoneHeader } from '@/components/shared/PhoneFrame';

export default function NotificationsPage() {
  const router = useRouter();
  const user = useUserStore((s) => s.user);
  const hasHydrated = useHasHydrated();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!hasHydrated || !user || user.isGuest) return;

    const fetchNotifications = async () => {
      try {
        setLoading(true);
        const data = await notificationApi.list();
        setNotifications(data);
      } catch (err) {
        console.error('Failed to fetch notifications:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchNotifications();
  }, [hasHydrated, user]);

  const handleMarkAllRead = async () => {
    try {
      await notificationApi.readAll();
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, isRead: true }))
      );
    } catch (err) {
      console.error('Failed to mark all as read:', err);
    }
  };

  const handleNotificationClick = (notification: NotificationItem) => {
    if (!notification.refPostId) return;
    const base = `/community/${notification.refPostId}/comments`;
    const target = notification.refCommentId != null
      ? `${base}?highlight=${notification.refCommentId}`
      : base;
    router.push(target);
  };

  const formatTime = (createdAt: string) => {
    const date = new Date(createdAt);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return '방금 전';
    if (diffMins < 60) return `${diffMins}분 전`;
    if (diffHours < 24) return `${diffHours}시간 전`;
    if (diffDays < 7) return `${diffDays}일 전`;
    return date.toLocaleDateString('ko-KR');
  };

  // 토큰이 없는 방문자도 /login으로 보내지 않고 화면 안 로그인 안내를 보여준다(설계 §5).
  if (!hasHydrated) {
    return null;
  }
  const guestView = !user || user.isGuest;

  return (
    <PhoneFrame>
      <PhoneHeader title="알림" back={false} />
      {guestView ? (
        <div className="px-4 py-12 flex flex-col items-center gap-4 text-center">
          <div className="text-[15px] text-ink">로그인하면 댓글과 투표 알림을 받을 수 있어요.</div>
          <Link href="/login" className="h-12 px-6 inline-flex items-center rounded-md bg-ink text-bg text-[15px] font-semibold">
            로그인
          </Link>
        </div>
      ) : (
        <>
          {notifications.length > 0 && (
            <div className="flex justify-end px-4 pt-2">
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="h-11 px-1 text-[13px] text-sub underline"
              >
                모두 읽음
              </button>
            </div>
          )}
          {loading ? (
            <div className="py-10 text-center text-[14px] text-sub">불러오는 중...</div>
          ) : notifications.length === 0 ? (
            <div className="py-10 text-center text-[14px] text-sub">아직 알림이 없어요</div>
          ) : (
            <ul>
              {notifications.map((notification) => {
                const clickable = !!notification.refPostId;
                return (
                  <li key={notification.id} className="border-b border-line">
                    <button
                      type="button"
                      onClick={() => handleNotificationClick(notification)}
                      disabled={!clickable}
                      className="w-full text-left px-4 py-3 min-h-[44px] flex flex-col gap-1 disabled:cursor-default"
                    >
                      <div className="flex items-center gap-2">
                        {!notification.isRead && (
                          <span className="text-[12px] font-bold text-ink">new</span>
                        )}
                        <span className={`text-[15px] text-ink break-words ${notification.isRead ? 'font-normal' : 'font-semibold'}`}>
                          {notification.title}
                        </span>
                      </div>
                      {notification.subtitle && (
                        <div className="text-[13px] text-sub break-words">{notification.subtitle}</div>
                      )}
                      <div className="text-[12px] text-sub">{formatTime(notification.createdAt)}</div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </PhoneFrame>
  );
}
