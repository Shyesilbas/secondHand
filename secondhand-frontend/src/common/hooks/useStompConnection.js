import { useCallback, useEffect, useRef, useState } from 'react';
import { Stomp } from '@stomp/stompjs';
import { WS_BASE_URL } from '../constants/apiEndpoints.js';
import { SECOND_MS } from '../constants/time.js';
import logger from '../utils/logger.js';

const MAX_RECONNECT_ATTEMPTS = 10;
const INITIAL_RECONNECT_DELAY_MS = SECOND_MS;
const MAX_RECONNECT_DELAY_MS = 30 * SECOND_MS;
/** A connection counts as healthy (backoff reset) after staying up this long. */
const STABLE_CONNECTION_MS = 10 * SECOND_MS;

/**
 * One STOMP connection for `userId` with exponential-backoff reconnects, closed on unmount, logout or account switch.
 * `onConnect(client)` runs after every (re)connect; subscribe there. Without a user nothing connects, because the
 * auth cookie may already belong to someone else.
 */
export const useStompConnection = ({ userId, enabled = true, label = 'WebSocket', onConnect }) => {
  const [isConnected, setIsConnected] = useState(false);
  const clientRef = useRef(null);
  const onConnectRef = useRef(onConnect);
  const reconnectAttempt = useRef(0);
  const reconnectTimer = useRef(null);
  const stableTimer = useRef(null);

  useEffect(() => {
    onConnectRef.current = onConnect;
  }, [onConnect]);

  const connect = useCallback(() => {
    if (!userId || clientRef.current) return;

    const client = Stomp.over(new WebSocket(WS_BASE_URL));
    clientRef.current = client;
    // A client that was replaced or disconnected (logout, account switch) must not act anymore.
    const isCurrent = () => clientRef.current === client;
    client.debug = () => {};

    client.connect(
      {},
      () => {
        if (!isCurrent()) return;
        setIsConnected(true);
        // Reset the backoff only once the connection stays up; a CONNECT that is followed
        // by a rejected SUBSCRIBE must keep backing off instead of retrying every second.
        clearTimeout(stableTimer.current);
        stableTimer.current = setTimeout(() => {
          if (isCurrent()) reconnectAttempt.current = 0;
        }, STABLE_CONNECTION_MS);
        onConnectRef.current?.(client);
      },
      (error) => {
        if (!isCurrent()) return;
        logger.error(`${label} connection error:`, error);
        clearTimeout(stableTimer.current);
        clientRef.current = null;
        setIsConnected(false);
        try {
          client.deactivate();
        } catch {
          // Already closed.
        }

        if (reconnectAttempt.current >= MAX_RECONNECT_ATTEMPTS) {
          logger.error(`${label} max reconnect attempts (${MAX_RECONNECT_ATTEMPTS}) reached. Giving up.`);
          return;
        }
        const delay = Math.min(INITIAL_RECONNECT_DELAY_MS * 2 ** reconnectAttempt.current, MAX_RECONNECT_DELAY_MS);
        reconnectAttempt.current += 1;
        logger.warn(
          `${label} reconnecting in ${delay}ms (attempt ${reconnectAttempt.current}/${MAX_RECONNECT_ATTEMPTS})`,
        );
        reconnectTimer.current = setTimeout(connect, delay);
      },
    );
  }, [userId, label]);

  const disconnect = useCallback(() => {
    clearTimeout(reconnectTimer.current);
    clearTimeout(stableTimer.current);
    reconnectAttempt.current = 0;

    const client = clientRef.current;
    // Clearing the ref first makes every late callback of this client a no-op.
    clientRef.current = null;
    if (client) {
      try {
        // Also closes a socket that is still connecting; the server drops its subscriptions with it.
        client.deactivate();
      } catch {
        if (client.connected) client.disconnect();
      }
    }
    setIsConnected(false);
  }, []);

  useEffect(() => {
    if (enabled) connect();
    return disconnect;
  }, [connect, disconnect, enabled]);

  /** The live client, or null while disconnected; compare against it before using a client kept from earlier. */
  const getClient = useCallback(() => clientRef.current, []);

  return { isConnected, getClient };
};
