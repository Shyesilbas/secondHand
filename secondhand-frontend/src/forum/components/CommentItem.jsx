import { useTranslation } from 'react-i18next';
import { Button, Skeleton } from '../../common/components/ui/index.js';
import { formatForumAuthor } from '../forumConstants.js';
import { formatShortDateTime } from '../../common/utils/dateFormat.js';
import { CommentComposer } from './CommentComposer.jsx';
import { VoteControl } from './VoteControl.jsx';

// Deeper replies stay on the last step, so the text keeps its width on a phone.
const MAX_INDENT = 3;

export const CommentSkeleton = () => (
  <div className="flex items-start gap-3 py-5">
    <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
    <div className="min-w-0 flex-1 space-y-2">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-4/5" />
    </div>
  </div>
);

/** `reply` holds the shared reply state: `{ targetId, content, onOpen, onChange, onSubmit, onCancel }`. */
export const CommentItem = ({ comment, depth = 0, childrenMap, reply, onReact }) => {
  const { t } = useTranslation();
  const children = childrenMap.get(comment.id) || [];
  const authorName = formatForumAuthor(t, comment.authorDisplayName);

  return (
    <div>
      <article className="flex items-start gap-3 py-5">
        <span
          aria-hidden
          className="flex h-9 w-9 shrink-0 select-none items-center justify-center rounded-full bg-secondary-200 text-sm font-semibold text-text-primary"
        >
          {authorName.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <span className="font-semibold text-text-primary">{authorName}</span>
            <time dateTime={comment.createdAt || undefined} className="tabular-nums text-text-tertiary">
              {formatShortDateTime(comment.createdAt)}
            </time>
          </p>
          <p className="mt-1 max-w-prose whitespace-pre-wrap break-words text-base text-text-primary">
            {comment.content}
          </p>
          <div className="mt-3 flex items-center gap-1">
            <VoteControl
              likes={comment.totalLikes}
              dislikes={comment.totalDislikes}
              reaction={comment.viewerReaction}
              onReact={(reaction) => onReact(comment.id, reaction)}
            />
            <Button variant="ghost" onClick={() => reply.onOpen(comment.id)}>
              {t('reply', 'Yanıtla')}
            </Button>
          </div>
          {reply.targetId === comment.id && (
            <div className="mt-3">
              <CommentComposer
                autoFocus
                value={reply.content}
                onChange={reply.onChange}
                onSubmit={reply.onSubmit}
                onCancel={reply.onCancel}
                placeholder={t('write_a_reply', 'Bir yanıt yaz')}
                submitLabel={t('reply', 'Yanıtla')}
              />
            </div>
          )}
        </div>
      </article>

      {children.length > 0 && (
        <div className={depth < MAX_INDENT ? 'ml-4 border-l border-border-light pl-4 sm:pl-6' : ''}>
          {children.map((child) => (
            <CommentItem
              key={child.id}
              comment={child}
              depth={depth + 1}
              childrenMap={childrenMap}
              reply={reply}
              onReact={onReact}
            />
          ))}
        </div>
      )}
    </div>
  );
};
