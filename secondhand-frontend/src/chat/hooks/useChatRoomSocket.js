import { useEffect, useRef } from 'react';
import { useStompConnection } from '../../common/hooks/useStompConnection.js';
import logger from '../../common/utils/logger.js';

/**
 * Keeps the open chat room subscribed. The subscription follows both the connection and the room, so it also starts
 * when the socket connects after the room was picked, and comes back after a reconnect.
 * `onSubscribed` runs on every (re)subscription: messages sent while the socket was down have to be fetched.
 */
export const useChatRoomSocket = ({ userId, enabled, roomId, onMessage, onSubscribed }) => {
  const { isConnected, getClient } = useStompConnection({ userId, enabled, label: 'Chat WS' });
  const handlers = useRef({ onMessage, onSubscribed });

  useEffect(() => {
    handlers.current = { onMessage, onSubscribed };
  }, [onMessage, onSubscribed]);

  useEffect(() => {
    const client = getClient();
    if (!isConnected || !roomId || !client?.connected) return undefined;

    const signal = (action) =>
      client.send(`/app/chat.${action}`, {}, JSON.stringify({ chatRoomId: roomId, senderId: userId }));
    signal('joinRoom');
    const subscription = client.subscribe(`/topic/chat/${roomId}`, (message) => {
      try {
        handlers.current.onMessage?.(JSON.parse(message.body));
      } catch (error) {
        logger.error('Failed to parse chat message:', error);
      }
    });
    handlers.current.onSubscribed?.(roomId);

    return () => {
      // After a disconnect the server has already dropped the subscription.
      if (getClient() !== client || !client.connected) return;
      subscription.unsubscribe();
      signal('leaveRoom');
    };
  }, [isConnected, roomId, userId, getClient]);

  return { isConnected };
};
