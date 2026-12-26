import { useTranslation } from 'react-i18next';
import { CheckCircle2, Clock } from 'lucide-react';
import { FORUM_CATEGORY_LABELS, FORUM_THREAD_STATUSES, formatForumAuthor } from '../forumConstants.js';

// An open thread is the normal case and carries no mark.
const STATUS_MARKS = {
  [FORUM_THREAD_STATUSES.IN_PROGRESS]: {
    labelKey: 'forum_status_in_progress',
    label: 'İnceleniyor',
    icon: Clock,
    className: 'text-status-warning-text',
  },
  [FORUM_THREAD_STATUSES.RESOLVED]: {
    labelKey: 'forum_status_resolved',
    label: 'Çözüldü',
    icon: CheckCircle2,
    className: 'text-status-success-text',
  },
};

/** Category, author, date and progress of a thread on one line. */
export const ThreadMeta = ({ thread, date }) => {
  const { t } = useTranslation();
  const category = FORUM_CATEGORY_LABELS[thread?.category];
  const status = STATUS_MARKS[thread?.status];
  const StatusIcon = status?.icon;
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-text-tertiary">
      {category && (
        <>
          <span>{t(category.labelKey, category.label)}</span>
          <span aria-hidden>·</span>
        </>
      )}
      <span className="max-w-48 truncate">{formatForumAuthor(t, thread?.authorDisplayName)}</span>
      <span aria-hidden>·</span>
      <time dateTime={thread?.createdAt || undefined} className="tabular-nums">
        {date}
      </time>
      {status && (
        <span className={`inline-flex items-center gap-1 font-semibold ${status.className}`}>
          <StatusIcon className="h-4 w-4" strokeWidth={1.5} aria-hidden />
          {t(status.labelKey, status.label)}
        </span>
      )}
    </span>
  );
};
