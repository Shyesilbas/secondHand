import { useMemo } from 'react';
import { useInAppNotifications } from './hooks/useInAppNotifications.js';
import { InAppNotificationContext } from './InAppNotificationContext.jsx';

export const InAppNotificationProvider = ({ children }) => {
  const { unreadCount, markAsRead, markAllAsRead } = useInAppNotifications();
  const value = useMemo(() => ({ unreadCount, markAsRead, markAllAsRead }), [unreadCount, markAsRead, markAllAsRead]);

  return <InAppNotificationContext.Provider value={value}>{children}</InAppNotificationContext.Provider>;
};
