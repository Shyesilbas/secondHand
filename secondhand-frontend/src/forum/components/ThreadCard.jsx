import { useTranslation } from 'react-i18next';
import { ChevronUp } from 'lucide-react';
import { Skeleton } from '../../common/components/ui/index.js';
import { formatNumber } from '../../common/utils/locale.js';
import { FORUM_REACTIONS } from '../forumConstants.js';
import { formatForumDate } from '../utils/forumDateFormat.js';
import { ThreadMeta } from './ThreadMeta.jsx';

export const ThreadCardSkeleton = () => (
  <div className="space-y-2 py-5 lg:px-4">
    <Skeleton className="h-4 w-1/2" />
    <Skeleton className="h-5 w-5/6" />
    <Skeleton className="h-4 w-full" />
    <Skeleton className="h-4 w-24" />
  </div>
);

/** One thread as a row of the list; the open one is filled. */
export const ThreadCard = ({ thread, isSelected, onSelect, reaction }) => {
  const { t } = useTranslation();
  const votes = (Number(thread?.totalLikes) || 0) - (Number(thread?.totalDislikes) || 0);

  return (
    <li className="py-1">
      <button
        type="button"
        onClick={() => onSelect(thread.id)}
        aria-current={isSelected ? 'true' : undefined}
        className={`block w-full rounded-md py-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus lg:px-4 ${
          isSelected ? 'bg-background-tertiary' : 'hover:bg-background-secondary'
        }`}
      >
        <ThreadMeta thread={thread} date={formatForumDate(thread?.createdAt)} />
        <span className="mt-1 line-clamp-2 break-words text-base font-semibold text-text-primary">
          {thread?.title || t('forum_untitled', 'Başlıksız konu')}
        </span>
        {thread?.description && (
          <span className="mt-1 line-clamp-2 break-words text-sm text-text-secondary">{thread.description}</span>
        )}
        <span
          className={`mt-2.5 flex items-center gap-1 text-sm font-medium tabular-nums ${reaction === FORUM_REACTIONS.LIKE ? 'text-text-link' : 'text-text-tertiary'}`}
        >
          <ChevronUp className="h-4 w-4" strokeWidth={1.5} aria-hidden />
          {t('forum_vote_count', { defaultValue: '{{total}} oy', total: formatNumber(votes) })}
        </span>
      </button>
    </li>
  );
};
