'use client';

import { useState, useEffect, useCallback, type ReactNode } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/shared/Icon';
import { useRouter, useParams } from 'next/navigation';
import {
  postInviteApi,
  normalizeInvitePreview,
  saveInviteDraft,
  loadInviteDraft,
  clearInviteDraft,
  inviteApiErrorMessage,
} from '@/lib/api/community/postInviteApi';
import { SideStory } from '@/components/community/c3/SideStory';
import { UserChip } from '@/components/community/c3/UserChip';
import { InviteAnswerForm } from '@/components/community/InviteAnswerForm';
import { InviteManageActions } from '@/components/community/InviteManageActions';
import { useUserStore } from '@/lib/store/userStore';
import { useGuestInit } from '@/lib/hooks/useGuestInit';

type UiMode =
  | 'loading'
  | 'error'
  | 'deleted'
  | 'author_self'
  | 'write'
  | 'manage'
  | 'blocked'
  | 'rewrite'
  | 'edit';

function resolveMode(invite: ReturnType<typeof normalizeInvitePreview>): UiMode {
  if (invite.deleted) return 'deleted';
  if (invite.ownership === 'AUTHOR') return 'author_self';
  if (invite.ownership === 'OWNED_BY_OTHER' && invite.partnerState === 'ACTIVE') {
    return 'blocked';
  }
  if (invite.partnerState === 'TOMBSTONE' && invite.canWrite) return 'rewrite';
  if (invite.partnerState === 'ACTIVE') return 'manage';
  if (invite.partnerState === 'NONE' || invite.canWrite) return 'write';
  return 'blocked';
}

export default function PartnerAnswerPage() {
  const router = useRouter();
  const params = useParams();
  const token = params?.token as string;
  const user = useUserStore((s) => s.user);
  useGuestInit();

  const isRegistered = Boolean(user && !user.isGuest);
  const authNext = token ? `/s/${token}` : '/';
  const loginHref = `/login?next=${encodeURIComponent(authNext)}`;

  const [invite, setInvite] = useState<ReturnType<typeof normalizeInvitePreview> | null>(null);
  const [mode, setMode] = useState<UiMode>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [bodyRaw, setBodyRaw] = useState('');

  const reload = useCallback(async () => {
    if (!token) return;
    try {
      const data = await postInviteApi.getByToken(token);
      const normalized = normalizeInvitePreview(data);
      setInvite(normalized);
      setMode(resolveMode(normalized));
      setLoadError(null);
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 410) {
        setInvite(null);
        setMode('deleted');
        return;
      }
      console.error('Failed to load invite preview:', err);
      setInvite(null);
      setMode('error');
      setLoadError(inviteApiErrorMessage(err, '초대 링크가 유효하지 않습니다'));
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    (async () => {
      setMode('loading');
      try {
        const data = await postInviteApi.getByToken(token);
        if (cancelled) return;
        const normalized = normalizeInvitePreview(data);
        setInvite(normalized);
        const next = resolveMode(normalized);
        setMode(next);

        // 작성/재작성 폼일 때만 초안 복원
        if (next === 'write' || next === 'rewrite') {
          const draft = loadInviteDraft(token);
          if (draft) setBodyRaw(draft);
        }
      } catch (err) {
        if (cancelled) return;
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status === 410) {
          setMode('deleted');
          return;
        }
        console.error('Failed to load invite preview:', err);
        setMode('error');
        setLoadError(inviteApiErrorMessage(err, '초대 링크가 유효하지 않습니다'));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const persistDraftBeforeAuth = () => {
    if (token && bodyRaw.trim()) saveInviteDraft(token, bodyRaw);
  };

  const goToPost = (postId?: string) => {
    router.push(postId ? `/community/${postId}` : '/community');
  };

  const handleSubmitWrite = async () => {
    if (!bodyRaw.trim()) {
      setActionError('답변을 입력해주세요');
      return;
    }
    try {
      setSubmitting(true);
      setActionError(null);
      await postInviteApi.submitAnswer(token, {
        userTitle: invite?.userTitle || '상대방',
        bodyRaw: bodyRaw.trim(),
      });
      clearInviteDraft(token);
      goToPost(invite?.postId);
    } catch (err) {
      console.error('Failed to submit answer:', err);
      setActionError(
        inviteApiErrorMessage(err, '답변을 제출할 수 없습니다. 잠시 후 다시 시도해주세요.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitEdit = async () => {
    if (!bodyRaw.trim()) {
      setActionError('답변을 입력해주세요');
      return;
    }
    try {
      setSubmitting(true);
      setActionError(null);
      await postInviteApi.patchAnswer(token, { bodyRaw: bodyRaw.trim() });
      clearInviteDraft(token);
      await reload();
      setBodyRaw('');
      setActionError(null);
    } catch (err) {
      console.error('Failed to patch answer:', err);
      setActionError(
        inviteApiErrorMessage(err, '수정을 저장할 수 없습니다. 잠시 후 다시 시도해주세요.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaim = async () => {
    try {
      setSubmitting(true);
      setActionError(null);
      await postInviteApi.claim(token);
      await reload();
    } catch (err) {
      console.error('Failed to claim:', err);
      setActionError(
        inviteApiErrorMessage(err, '계정 연결에 실패했습니다. 잠시 후 다시 시도해주세요.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('상대방 글을 삭제할까요? 다시 작성할 수 있습니다.')) return;
    try {
      setSubmitting(true);
      setActionError(null);
      await postInviteApi.deleteAnswer(token);
      await reload();
    } catch (err) {
      console.error('Failed to delete answer:', err);
      setActionError(
        inviteApiErrorMessage(err, '삭제할 수 없습니다. 잠시 후 다시 시도해주세요.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = () => {
    setBodyRaw(invite?.partnerBodyPublished || '');
    setActionError(null);
    setMode('edit');
  };

  const pageShell = (children: ReactNode) => (
    <div className="min-h-screen bg-bg flex justify-center">
      <div className="w-full max-w-[640px] min-h-screen flex flex-col">{children}</div>
    </div>
  );

  const topBar = (title: string) => (
    <div className="sticky top-0 z-[5] bg-bg h-[52px] flex items-center border-b border-line px-1">
      <button
        type="button"
        onClick={() => router.back()}
        aria-label="뒤로 가기"
        className="w-11 h-11 flex items-center justify-center text-ink"
      >
        <Icon name="arrowBack" size={22} />
      </button>
      <h1 className="flex-1 text-center text-[16px] font-bold text-ink m-0 truncate px-2">{title}</h1>
      <div className="flex items-center justify-end min-w-[44px]">
        {user && !user.isGuest ? (
          <UserChip user={user} />
        ) : (
          <Link
            href={loginHref}
            onClick={persistDraftBeforeAuth}
            data-testid="invite-login-link"
            className="h-11 px-2 inline-flex items-center text-[14px] font-semibold text-ink whitespace-nowrap"
          >
            로그인
          </Link>
        )}
      </div>
    </div>
  );

  const alertBox = (msg: string | null, mb = 'mb-4') =>
    msg ? (
      <div role="alert" className={`text-[14px] text-danger ${mb}`}>
        {msg}
      </div>
    ) : null;

  if (mode === 'loading') {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center">
        <div className="text-[14px] text-sub">불러오는 중...</div>
      </div>
    );
  }

  if (mode === 'deleted') {
    return pageShell(
      <div data-testid="deleted-post-page" className="px-4 py-16 flex flex-col items-center gap-5 text-center">
        <p data-testid="deleted-post-message" className="text-[16px] text-ink">
          삭제된 게시글
        </p>
        <Link
          href="/community"
          data-testid="deleted-post-plaza-btn"
          className="h-12 px-6 inline-flex items-center rounded-md bg-ink text-bg text-[15px] font-semibold"
        >
          광장으로 가기
        </Link>
      </div>,
    );
  }

  if (mode === 'error' || !invite) {
    return pageShell(
      <div className="px-4 py-16 text-center text-[15px] text-danger">
        {loadError || '초대 링크를 찾을 수 없습니다'}
      </div>,
    );
  }

  if (mode === 'author_self') {
    return pageShell(
      <>
        {topBar('초대 링크')}
        <div data-testid="invite-author-blocked" className="px-4 py-12 flex flex-col items-center gap-5 text-center">
          <p className="text-[15px] text-ink leading-relaxed">
            내가 올린 사연입니다. 상대방 글은 이 링크로 작성할 수 없어요.
          </p>
          <Link
            href={`/community/${invite.postId}`}
            className="h-12 px-6 inline-flex items-center rounded-md bg-ink text-bg text-[15px] font-semibold"
          >
            사연으로 이동
          </Link>
        </div>
      </>,
    );
  }

  if (mode === 'blocked') {
    return pageShell(
      <>
        {topBar('상대방으로 답하기')}
        <div className="px-4 py-12 flex flex-col items-center gap-5 text-center">
          <p className="text-[15px] text-ink leading-relaxed">
            다른 계정이 이미 이 상대방 글에 연결되어 있습니다.
          </p>
          {actionError && (
            <div role="alert" className="text-[14px] text-danger text-left w-full">{actionError}</div>
          )}
          <Link
            href={`/community/${invite.postId}`}
            className="h-12 px-6 inline-flex items-center rounded-md bg-ink text-bg text-[15px] font-semibold"
          >
            사연 보기
          </Link>
        </div>
      </>,
    );
  }

  const authorBody = invite.authorBodyPublished || '';

  // edit mode (from manage)
  if (mode === 'edit') {
    return pageShell(
      <>
        {topBar('상대방 글 수정')}
        <div className="px-4 pt-5 pb-10 flex flex-col">
          {authorBody && (
            <div className="mb-7">
              <SideStory side="g" label="상대방의 이야기" body={authorBody} clamp={false} selected={false} />
            </div>
          )}
          <InviteAnswerForm
            userTitle={invite.userTitle}
            bodyRaw={bodyRaw}
            onBodyChange={setBodyRaw}
            onSubmit={handleSubmitEdit}
            submitting={submitting}
            error={actionError}
            submitLabel="저장"
            bodyLabel="상대방 글 수정"
          />
          <button
            type="button"
            onClick={() => {
              setActionError(null);
              setMode('manage');
            }}
            className="w-full h-11 mt-2 text-[14px] text-sub"
          >
            취소
          </button>
        </div>
      </>,
    );
  }

  // rewrite after tombstone
  if (mode === 'rewrite') {
    return pageShell(
      <>
        {topBar('다시 작성')}
        <div className="px-4 pt-5 pb-10 flex flex-col">
          <p className="text-[14px] text-ink leading-relaxed mb-5">상대방이 글을 삭제했습니다.</p>
          {authorBody && (
            <div className="mb-7">
              <SideStory side="g" label="상대방의 이야기" body={authorBody} clamp={false} selected={false} />
            </div>
          )}
          <InviteAnswerForm
            userTitle={invite.userTitle}
            bodyRaw={bodyRaw}
            onBodyChange={(v) => {
              setBodyRaw(v);
              if (token) saveInviteDraft(token, v);
            }}
            onSubmit={handleSubmitWrite}
            submitting={submitting}
            error={actionError}
            submitLabel="다시 작성"
            bodyLabel="상대방으로 다시 답하기"
            submitTestId="invite-rewrite-btn"
          />
        </div>
      </>,
    );
  }

  // manage: ACTIVE unowned or owned-by-me
  if (mode === 'manage') {
    const manageTestId =
      invite.ownership === 'OWNED' ? 'invite-manage-owned' : 'invite-manage-unowned';
    return pageShell(
      <div data-testid={manageTestId} className="flex flex-col">
        {topBar('상대방 글')}
        <div className="px-4 pt-5 pb-10 flex flex-col gap-6">
          {authorBody && (
            <SideStory side="g" label="상대방의 이야기" body={authorBody} clamp={false} selected={false} />
          )}
          {invite.partnerBodyPublished && (
            <SideStory side="r" label="내 이야기" body={invite.partnerBodyPublished} clamp={false} selected={false} />
          )}
          {alertBox(actionError, '')}
          <InviteManageActions
            canClaim={invite.canClaim}
            canEdit={invite.canEdit}
            canDelete={invite.canDelete}
            isRegistered={isRegistered}
            busy={submitting}
            onClaim={handleClaim}
            onEdit={startEdit}
            onDelete={handleDelete}
          />
          {invite.canClaim && !isRegistered && (
            <p className="text-[13px] text-sub text-center">
              내 계정으로 연결하려면{' '}
              <Link href={loginHref} onClick={persistDraftBeforeAuth} className="text-ink underline">
                로그인
              </Link>
              해주세요.
            </p>
          )}
          <div className="text-center">
            <Link href={`/community/${invite.postId}`} className="inline-flex items-center h-11 text-[14px] text-ink underline">
              사연 보기
            </Link>
          </div>
        </div>
      </div>,
    );
  }

  // write: NONE
  return pageShell(
    <>
      {topBar('상대방으로 답하기')}
      <div className="px-4 pt-5 pb-10 flex flex-col">
        {authorBody && (
          <div className="mb-7">
            <SideStory side="g" label="상대방의 이야기" body={authorBody} clamp={false} selected={false} />
          </div>
        )}
        <InviteAnswerForm
          userTitle={invite.userTitle}
          bodyRaw={bodyRaw}
          onBodyChange={(v) => {
            setBodyRaw(v);
            if (token) saveInviteDraft(token, v);
          }}
          onSubmit={handleSubmitWrite}
          submitting={submitting}
          error={actionError}
        />
      </div>
    </>,
  );
}
