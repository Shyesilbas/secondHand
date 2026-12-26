import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { formatNumber } from '../../common/utils/locale.js';
import { FORUM_REACTIONS } from '../forumConstants.js';

const BUTTON =
  'flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus';
const ACTIVE = 'bg-text-primary text-background-primary';
const IDLE = 'text-text-secondary hover:bg-secondary-200 hover:text-text-primary';

/** Up and down vote around the net score; choosing the active one again takes it back. */
export const VoteControl = ({ likes, dislikes, reaction, onReact }) => {
  const { t } = useTranslation();
  const isLiked = reaction === FORUM_REACTIONS.LIKE;
  const isDisliked = reaction === FORUM_REACTIONS.DISLIKE;
  return (
    <div className="inline-flex items-center rounded-full bg-background-tertiary">
      <button
        type="button"
        onClick={() => onReact(FORUM_REACTIONS.LIKE)}
        aria-label={t('upvote', 'Beğen')}
        aria-pressed={isLiked}
        className={`${BUTTON} ${isLiked ? ACTIVE : IDLE}`}
      >
        <ChevronUp className="h-5 w-5" strokeWidth={1.5} aria-hidden />
      </button>
      <span className="min-w-8 text-center text-sm font-semibold tabular-nums text-text-primary">
        {formatNumber((Number(likes) || 0) - (Number(dislikes) || 0))}
      </span>
      <button
        type="button"
        onClick={() => onReact(FORUM_REACTIONS.DISLIKE)}
        aria-label={t('downvote', 'Beğenme')}
        aria-pressed={isDisliked}
        className={`${BUTTON} ${isDisliked ? ACTIVE : IDLE}`}
      >
        <ChevronDown className="h-5 w-5" strokeWidth={1.5} aria-hidden />
      </button>
    </div>
  );
};
