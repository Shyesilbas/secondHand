import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import {
  describeNotification,
  formatRelativeTime,
  getNotificationIcon,
  getNotificationTargetRoute,
} from '../notificationConstants.js';

const NotificationRow = ({ notification, onMarkAsRead }) => {
  const { t } = useTranslation();
  const isUnread = !notification.isRead;
  const Icon = getNotificationIcon(notification.type);
  const target = getNotificationTargetRoute(notification);
  const { title, message } = describeNotification(notification, t);
  const time = formatRelativeTime(notification.createdAt);

  const markRead = () => {
    if (isUnread) onMarkAsRead?.(notification.id);
  };

  const body = (
    <>
      <p className={`line-clamp-2 text-base ${isUnread ? 'font-bold text-text-primary' : 'text-text-secondary'}`}>
        {title}
      </p>
      {message && <p className="mt-0.5 line-clamp-2 text-sm text-text-tertiary">{message}</p>}
    </>
  );

  return (
    <li className="flex items-start gap-4 rounded-md px-3 py-4 transition-colors duration-150 hover:bg-background-tertiary">
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${isUnread ? 'bg-accent-teal-50 text-accent-teal-800' : 'bg-secondary-200 text-text-secondary'}`}
      >
        <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
      </span>

      {target ? (
        <Link
          to={target}
          onClick={markRead}
          className="min-w-0 flex-1 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
        >
          {body}
        </Link>
      ) : (
        <div className="min-w-0 flex-1">{body}</div>
      )}

      <div className="flex shrink-0 items-center gap-1 pt-0.5">
        <time dateTime={notification.createdAt} className="text-sm tabular-nums text-text-tertiary">
          {time}
        </time>
        {isUnread ? (
          <button
            type="button"
            onClick={markRead}
            className="group/mark -my-1 flex h-8 w-8 items-center justify-center rounded-full text-text-secondary hover:bg-secondary-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
            aria-label={t('mark_as_read', 'Okundu olarak işaretle')}
            title={t('mark_as_read', 'Okundu olarak işaretle')}
          >
            <span
              className="h-2.5 w-2.5 rounded-full bg-accent-teal group-hover/mark:hidden group-focus-visible/mark:hidden"
              aria-hidden
            />
            <Check
              className="hidden h-4 w-4 group-hover/mark:block group-focus-visible/mark:block"
              strokeWidth={1.5}
              aria-hidden
            />
          </button>
        ) : (
          <span className="w-8" aria-hidden />
        )}
      </div>
    </li>
  );
};

export default NotificationRow;
