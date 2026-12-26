import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';
import { Button, ErrorState, Skeleton } from '../../common/components/ui/index.js';
import { SelectPill } from '../../common/components/ui/PillControls.jsx';
import { useLoginPrompt } from '../../auth/hooks/useLoginPrompt.js';
import { useNotification } from '../../notification/NotificationContext.jsx';
import { formatNumber } from '../../common/utils/locale.js';
import { FORUM_THREAD_STATUS_OPTIONS, FORUM_THREAD_STATUSES } from '../forumConstants.js';
import { formatForumDateTime } from '../utils/forumDateFormat.js';
import { CommentComposer } from './CommentComposer.jsx';
import { CommentItem, CommentSkeleton } from './CommentItem.jsx';
import { ThreadMeta } from './ThreadMeta.jsx';
import { VoteControl } from './VoteControl.jsx';

export const ThreadDetailSkeleton = () => (
  <div className="space-y-3" aria-busy="true">
    <Skeleton className="h-4 w-1/3" />
    <Skeleton className="h-8 w-2/3" />
    <Skeleton className="h-4 w-full" />
    <Skeleton className="h-4 w-5/6" />
    <div className="pt-6">
      <CommentSkeleton />
      <CommentSkeleton />
    </div>
  </div>
);

/** Status and delete, for the author of the thread. */
const OwnerActions = ({ thread, onChangeStatus, onDelete }) => {
  const { t } = useTranslation();
  const { showConfirmation } = useNotification();
  const [updating, setUpdating] = useState(false);

  const changeStatus = async (next) => {
    setUpdating(true);
    try {
      await onChangeStatus(thread.id, next);
    } finally {
      setUpdating(false);
    }
  };
  const confirmDelete = () =>
    showConfirmation(
      t('forum_delete_thread_title', 'Konu silinsin mi?'),
      t('forum_delete_thread_confirm', 'Bu konu ve yorumları silinecek. Bu işlem geri alınamaz.'),
      () => onDelete(thread.id),
      { confirmLabel: t('delete', 'Sil'), danger: true },
    );

  return (
    <div className="flex items-center gap-2">
      <SelectPill
        label={t('forum_status_label', 'Konu durumu')}
        value={thread.status || FORUM_THREAD_STATUSES.OPEN}
        onChange={changeStatus}
        disabled={updating}
      >
        {FORUM_THREAD_STATUS_OPTIONS.map((option) => (
          <option key={option.id} value={option.id}>
            {t(option.labelKey, option.label)}
          </option>
        ))}
      </SelectPill>
      <Button
        variant="danger"
        size="lg"
        className="w-11 !px-0"
        onClick={confirmDelete}
        aria-label={t('forum_delete_thread', 'Konuyu sil')}
      >
        <Trash2 className="h-5 w-5" strokeWidth={1.5} aria-hidden />
      </Button>
    </div>
  );
};

/** The open thread with its comments. `forum` is the result of `useForum`. */
export const ThreadDetail = ({ forum, currentUserId }) => {
  const { t } = useTranslation();
  const promptLogin = useLoginPrompt();
  const {
    selectedThread: thread,
    commentTree,
    commentCount,
    commentsLoading,
    commentsError,
    commentsHasMore,
    draftComment,
  } = forum;
  const { roots, childrenMap } = commentTree;
  const isGuest = currentUserId == null;
  const isOwner = !isGuest && String(thread.userId) === String(currentUserId);

  const signedIn =
    (action) =>
    (...args) =>
      isGuest ? promptLogin() : action(...args);
  const reply = {
    targetId: draftComment.parentCommentId,
    content: draftComment.content,
    onOpen: signedIn(forum.setReplyTarget),
    onChange: forum.updateDraftContent,
    onSubmit: forum.submitComment,
    onCancel: () => forum.setReplyTarget(null),
  };

  return (
    <article>
      <ThreadMeta thread={thread} date={formatForumDateTime(thread.createdAt)} />
      <h2 className="mt-1.5 break-words text-2xl font-bold tracking-tight text-text-primary">
        {thread.title || t('forum_untitled', 'Başlıksız konu')}
      </h2>
      <p className="mt-3 max-w-prose whitespace-pre-wrap break-words text-base leading-relaxed text-text-secondary">
        {thread.description}
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <VoteControl
          likes={thread.totalLikes}
          dislikes={thread.totalDislikes}
          reaction={forum.getEffectiveThreadReaction(thread)}
          onReact={signedIn((reaction) => forum.reactToThread(thread.id, reaction))}
        />
        {isOwner && (
          <OwnerActions thread={thread} onChangeStatus={forum.changeThreadStatus} onDelete={forum.deleteThread} />
        )}
      </div>

      <section className="mt-8 border-t border-border-light pt-7" aria-labelledby="forum-comments-title">
        <h3 id="forum-comments-title" className="text-lg font-semibold text-text-primary">
          {t('comments', 'Yorumlar')}
          {commentCount > 0 && (
            <span className="ml-2 font-medium tabular-nums text-text-tertiary">{formatNumber(commentCount)}</span>
          )}
        </h3>

        {isGuest ? (
          <Button variant="soft" size="lg" className="mt-4" onClick={promptLogin}>
            {t('forum_login_to_comment', 'Yorum yazmak için giriş yap')}
          </Button>
        ) : (
          !reply.targetId && (
            <div className="mt-4">
              <CommentComposer
                value={draftComment.content}
                onChange={forum.updateDraftContent}
                onSubmit={forum.submitComment}
                placeholder={t('share_your_thoughts', 'Düşünceni yaz')}
                submitLabel={t('post', 'Gönder')}
              />
            </div>
          )
        )}

        {commentsError ? (
          <ErrorState
            size="compact"
            title={t('forum_load_comments_failed', 'Yorumlar yüklenemedi')}
            description={commentsError}
            onRetry={forum.refetchComments}
          />
        ) : commentsLoading && roots.length === 0 ? (
          <div className="mt-2" aria-busy="true">
            <CommentSkeleton />
            <CommentSkeleton />
          </div>
        ) : roots.length === 0 ? (
          <p className="mt-6 text-sm text-text-tertiary">
            {t('forum_no_comments_yet', 'Henüz yorum yok. İlk yorumu sen yaz.')}
          </p>
        ) : (
          <div className="mt-2 divide-y divide-border-light">
            {roots.map((comment) => (
              <CommentItem
                key={comment.id}
                comment={comment}
                childrenMap={childrenMap}
                reply={reply}
                onReact={signedIn((commentId, reaction) => forum.reactToComment(thread.id, commentId, reaction))}
              />
            ))}
          </div>
        )}

        {commentsHasMore && !commentsError && (
          <Button
            variant="secondary"
            size="lg"
            className="mt-4"
            onClick={() => forum.loadMoreComments()}
            disabled={commentsLoading}
          >
            {commentsLoading ? t('loading', 'Yükleniyor') : t('load_more', 'Daha fazla yükle')}
          </Button>
        )}
      </section>
    </article>
  );
};
