import { useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationService } from '../services/notificationService.js';
import { useNotificationWebSocket } from './useNotificationWebSocket.js';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { useBadgeCounts } from '../../common/hooks/useBadgeCounts.js';
import { QUERY_KEYS } from '../../common/constants/queryKeys.js';

/** Unread badge, mark-as-read actions and the live feed updates. The rows themselves come from `useNotificationFeed`. */
export const useInAppNotifications = () => {
  const { user } = useAuthState();
  const queryClient = useQueryClient();
  const { notificationCount: unreadCount } = useBadgeCounts({ userId: user?.id });

  const updateUnreadCount = useCallback(
    (update) => {
      queryClient.setQueryData(QUERY_KEYS.badgeCounts(user?.id), (old) =>
        old ? { ...old, notificationCount: Math.max(0, update(old.notificationCount || 0)) } : old,
      );
      // The feed is paged; refetch it so rows land in the right place.
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications.all });
    },
    [queryClient, user?.id],
  );

  const { mutate: markAsRead } = useMutation({
    mutationFn: (notificationId) => notificationService.markAsRead(notificationId),
    onSuccess: () => updateUnreadCount((count) => count - 1),
  });

  const { mutate: markAllAsRead } = useMutation({
    mutationFn: () => notificationService.markAllAsRead(),
    onSuccess: () => updateUnreadCount(() => 0),
  });

  const handleNotificationReceived = useCallback(() => updateUnreadCount((count) => count + 1), [updateUnreadCount]);
  useNotificationWebSocket(handleNotificationReceived);

  return { unreadCount, markAsRead, markAllAsRead };
};
