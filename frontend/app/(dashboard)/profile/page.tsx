'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useUserStore, useHasHydrated } from '@/lib/store/userStore';
import { useUiStore } from '@/lib/store/uiStore';
import { postApi, PostSummary } from '@/lib/api/community/postApi';
import { PostRow } from '@/components/community/c3/PostRow';
import { timeAgo } from '@/lib/utils/timeAgo';

type Tab = 'mine' | 'voted';

const CATS: Record<string, string> = {
  COUPLE: '연인', MARRIED: '부부', FRIEND: '친구',
  FAMILY: '가족', WORK: '직장', OTHER: '기타',
};

function catLabel(id?: string) {
  return CATS[(id || '').toUpperCase()] || '기타';
}

const menuRowCls = 'w-full h-12 px-4 flex items-center justify-between text-[15px] text-ink border-b border-line text-left';

export default function ProfilePage() {
  const user = useUserStore((s) => s.user);
  const hasHydrated = useHasHydrated();
  const showFeedbackModal = useUiStore((s) => s.showFeedbackModal);
  const userId = user?.id;
  const isGuest = user?.isGuest;

  const [tab, setTab] = useState<Tab>('mine');
  const [myPosts, setMyPosts] = useState<PostSummary[]>([]);
  const [votedPosts, setVotedPosts] = useState<PostSummary[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (tab !== 'mine' || !userId || isGuest) return;
    setLoading(true);
    postApi.mine()
      .then(setMyPosts)
      .catch(() => setMyPosts([]))
      .finally(() => setLoading(false));
  }, [tab, userId, isGuest]);

  useEffect(() => {
    if (tab !== 'voted' || !userId || isGuest) return;
    setLoading(true);
    postApi.voted()
      .then(setVotedPosts)
      .catch(() => setVotedPosts([]))
      .finally(() => setLoading(false));
  }, [tab, userId, isGuest]);

  // 토큰이 없는 방문자도 /login으로 보내지 않고 화면 안 로그인 안내를 보여준다(설계 §5).
  if (!hasHydrated) return null;
  const guestView = !userId || !!isGuest;

  const TABS: { key: Tab; label: string }[] = [
    { key: 'mine', label: '내 사연' },
    { key: 'voted', label: '투표한 글' },
  ];

  return (
    <div className="bg-bg min-h-screen pb-20">
      <div className="max-w-[640px] mx-auto">
        {/* 헤더 */}
        <div className="h-[52px] px-4 flex items-center border-b border-line">
          <span className="text-[16px] font-bold text-ink">내 활동</span>
        </div>

        {/* 계정 행 */}
        <div className="px-4 py-4 border-b border-line">
          <div className="text-[15px] font-semibold text-ink break-all">{user ? user.nickname : '로그인 전'}</div>
          <div className="text-[13px] text-sub mt-0.5">{!user ? '로그인하지 않음' : isGuest ? '게스트' : '회원'}</div>
        </div>

        {guestView ? (
          <div className="px-4 py-10 flex flex-col items-center gap-4 text-center border-b border-line">
            <div className="text-[15px] text-ink">로그인하면 내가 쓴 사연과 투표한 글을 볼 수 있어요.</div>
            <Link href="/login" className="h-12 px-6 inline-flex items-center rounded-md bg-ink text-bg text-[15px] font-semibold">
              로그인
            </Link>
          </div>
        ) : (
          <>
            {/* 탭 */}
            <div className="flex border-b border-line">
              {TABS.map(({ key, label }) => {
                const on = tab === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTab(key)}
                    className={`flex-1 h-11 text-[14px] ${on ? 'font-bold text-ink border-b-2 border-ink' : 'text-sub'}`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* ── 내 사연 ── */}
            {tab === 'mine' && (
              <div>
                {loading && (
                  <div className="py-8 text-center text-[13px] text-sub">불러오는 중...</div>
                )}
                {!loading && myPosts.length === 0 && (
                  <div className="py-10 text-center text-[14px] text-sub">아직 작성한 사연이 없어요</div>
                )}
                {!loading && myPosts.length > 0 && myPosts.map((post) => (
                  <PostRow
                    key={post.id}
                    href={`/community/${post.id}`}
                    cat={catLabel(post.category)}
                    author={user?.nickname || '나'}
                    time={timeAgo(post.createdAt)}
                    title={post.visibility === 'PRIVATE' ? `[비공개] ${post.title}` : post.title}
                    preview={post.bodyPublished}
                    votes={post.voteCount || 0}
                    comments={post.commentCount || 0}
                    views={post.viewCount || 0}
                    paired={post.paired}
                  />
                ))}
              </div>
            )}

            {/* ── 투표한 글 ── */}
            {tab === 'voted' && (
              <div>
                {loading && (
                  <div className="py-8 text-center text-[13px] text-sub">불러오는 중...</div>
                )}
                {!loading && votedPosts.length === 0 && (
                  <div className="py-10 text-center text-[14px] text-sub">아직 투표한 글이 없어요</div>
                )}
                {!loading && votedPosts.length > 0 && votedPosts.map((post) => (
                  <PostRow
                    key={post.id}
                    href={`/community/${post.id}`}
                    cat={catLabel(post.category)}
                    author={post.authorNickname || '익명'}
                    time={timeAgo(post.createdAt)}
                    title={post.title}
                    preview={post.bodyPublished}
                    votes={post.voteCount || 0}
                    comments={post.commentCount || 0}
                    views={post.viewCount || 0}
                    paired={post.paired}
                  />
                ))}
              </div>
            )}
          </>
        )}

        {/* 메뉴 */}
        <div className="mt-2 border-t-8 border-band">
          <button type="button" onClick={() => showFeedbackModal()} className={menuRowCls} data-testid="profile-feedback">
            의견 보내기
          </button>
          <Link href="/terms" className={menuRowCls}>이용약관</Link>
          <Link href="/privacy" className={menuRowCls}>개인정보처리방침</Link>
        </div>
      </div>
    </div>
  );
}
