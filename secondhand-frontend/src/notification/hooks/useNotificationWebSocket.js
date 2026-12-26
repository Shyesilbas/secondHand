import { useCallback } from 'react';
import { useAuthState } from '../../auth/AuthContext.jsx';
import { useStompConnection } from '../../common/hooks/useStompConnection.js';
import logger from '../../common/utils/logger.js';

/** Listens to the user's own notifications and to platform broadcasts for as long as someone is signed in. */
export const useNotificationWebSocket = (onNotificationReceived) => {
  const { user } = useAuthState();
  const userId = user?.id;

  const handleMessage = useCallback(
    (message) => {
      try {
        onNotificationReceived?.(JSON.parse(message.body));
      } catch (error) {
        logger.error('Failed to parse notification message:', error);
      }
    },
    [onNotificationReceived],
  );

  const subscribe = useCallback(
    (client) => {
      client.subscribe(`/user/${userId}/notifications`, handleMessage);
      client.subscribe('/topic/notifications', handleMessage);
    },
    [userId, handleMessage],
  );

  useStompConnection({ userId, label: 'Notification WS', onConnect: subscribe });
};
