import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell, CheckCheck } from 'lucide-react';
import { useInAppNotificationsContext } from '../InAppNotificationContext.jsx';
import { useNotificationFeed } from '../hooks/useNotificationFeed.js';
import NotificationRow from './NotificationRow.jsx';
import Button from '../../common/components/ui/Button.jsx';
import EmptyState from '../../common/components/ui/EmptyState.jsx';
import ErrorState from '../../common/components/ui/ErrorState.jsx';
import Skeleton from '../../common/components/ui/Skeleton.jsx';
import Tabs from '../../common/components/ui/Tabs.jsx';
import { NOTIFICATION_VIEWS, groupNotificationsByTimeline } from '../notificationConstants.js';

const VIEWS = [
  { key: NOTIFICATION_VIEWS.ALL, labelKey: 'all', defaultLabel: 'Tümü' },
  { key: NOTIFICATION_VIEWS.UNREAD, labelKey: 'unread', defaultLabel: 'Okunmamış' },
];
const SKELETON_ROWS = ['a', 'b', 'c', 'd', 'e', 'f'];

const FeedSkeleton = () => (
  <ul className="divide-y divide-border-light" aria-hidden>
    {SKELETON_ROWS.map((k) => (
      <li key={k} className="flex items-start gap-4 px-3 py-4">
        <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
        <div className="flex-1 space-y-2 pt-0.5">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-4 w-2/3" />
        </div>
        <Skeleton className="h-3 w-8" />
      </li>
    ))}
  </ul>
);

const InboxNotificationsPanel = () => {
  const { t } = useTranslation();
  const [view, setView] = useState(NOTIFICATION_VIEWS.ALL);
  const { unreadCount = 0, markAsRead, markAllAsRead } = useInAppNotificationsContext();
  const { notifications, isLoading, isError, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useNotificationFeed(view);

  const groups = useMemo(() => groupNotificationsByTimeline(notifications), [notifications]);
  const showUnread = view === NOTIFICATION_VIEWS.UNREAD;

  let content;
  if (isLoading) {
    content = <FeedSkeleton />;
  } else if (isError) {
    content = <ErrorState title={t('notifications_load_failed', 'Bildirimler yüklenemedi')} onRetry={refetch} />;
  } else if (notifications.length === 0) {
    content = (
      <EmptyState
        icon={Bell}
        title={
          showUnread
            ? t('no_unread_notifications', 'Okunmamış bildirim yok')
            : t('no_notifications_yet', 'Henüz bildirim yok')
        }
        description={
          showUnread
            ? t('all_notifications_read', 'Tüm bildirimlerini okudun.')
            : t(
                'notifications_empty_help',
                'Siparişlerin, tekliflerin ve mesajlarınla ilgili güncellemeler burada görünür.',
              )
        }
        primaryAction={
          showUnread ? { label: t('show_all', 'Tümünü göster'), onClick: () => setView(NOTIFICATION_VIEWS.ALL) } : null
        }
      />
    );
  } else {
    content = (
      <>
        {groups.map((group) => (
          <section key={group.key} className="pb-6" aria-labelledby={`notif-group-${group.key}`}>
            <h2
              id={`notif-group-${group.key}`}
              className="px-3 pb-2 text-xl font-semibold tracking-tight text-text-primary"
            >
              {t(group.labelKey, group.defaultLabel)}
            </h2>
            <ul className="divide-y divide-border-light">
              {group.items.map((notification) => (
                <NotificationRow key={notification.id} notification={notification} onMarkAsRead={markAsRead} />
              ))}
            </ul>
          </section>
        ))}
        {hasNextPage && (
          <div className="flex justify-center pb-8">
            <Button variant="soft" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
              {isFetchingNextPage ? t('loading', 'Yükleniyor') : t('show_more', 'Daha fazla göster')}
            </Button>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col">
      <header className="shrink-0 pb-5 pt-4 sm:pt-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">
            {t('notifications', 'Bildirimler')}
          </h1>
          {unreadCount > 0 && (
            <Button variant="soft" size="sm" onClick={markAllAsRead}>
              <CheckCheck className="h-4 w-4" strokeWidth={1.5} aria-hidden />
              <span>{t('mark_all_read_btn', 'Tümünü okundu yap')}</span>
            </Button>
          )}
        </div>
        <Tabs
          variant="segmented"
          borderBottom={false}
          className="mt-4"
          ariaLabel={t('notification_views', 'Bildirim görünümü')}
          activeKey={view}
          onChange={setView}
          items={VIEWS.map((item) => ({
            key: item.key,
            label: t(item.labelKey, item.defaultLabel),
            count: item.key === NOTIFICATION_VIEWS.UNREAD && unreadCount > 0 ? unreadCount : undefined,
          }))}
        />
      </header>

      <div className="-mx-3 min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-busy={isLoading}>
        {content}
      </div>
    </div>
  );
};

export default InboxNotificationsPanel;
