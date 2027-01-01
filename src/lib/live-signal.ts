import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { env } from '@/config/env';

const RELOAD_GAP_MS = 1_000;
const SILENCE_MS = 75_000;
const MAX_WAIT_MS = 30_000;

let isConnected = false;

// The reason the requests go on slowly while connected is because a signal can get lost, for example when the server restarts.
export const pollEvery = (ms: number) => (isConnected ? 60_000 : ms);

// The reason polling slows down after an error is because every failed request shows an error message to the user.
export const every = (ms: number) => (query: { state: { status: string } }) =>
  query.state.status === 'error' ? 60_000 : pollEvery(ms);

const KEYS = {
  chat: ['chats'],
  // The reason orders and reviews load again is because most notifications tell that one of them changed.
  notification: [
    'notifications',
    'notifications-unread',
    'orders',
    'order',
    'shipment',
    'reviews',
  ],
};
const ALL_KEYS = Object.values(KEYS).flat();

export function useLiveSignal() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let socket: WebSocket | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let failures = 0;
    let isStopped = false;
    let isLost = false;
    let isReloading = false;
    let waiting: string[] = [];

    // The reason one reload ends before the next starts is because many fast signals would otherwise cancel each reload, and the page would show nothing new.
    const reload = async (keys: string[]) => {
      waiting.push(...keys);
      if (isReloading) return;
      isReloading = true;
      while (waiting.length > 0 && !isStopped) {
        const now = waiting;
        waiting = [];
        await Promise.all([
          queryClient.invalidateQueries({
            predicate: ({ queryKey }) => now.includes(String(queryKey[0])),
          }),
          new Promise((resolve) => setTimeout(resolve, RELOAD_GAP_MS)),
        ]);
      }
      isReloading = false;
    };

    const disconnect = () => {
      clearTimeout(timer);
      isConnected = false;
      if (!socket) return;
      socket.onopen = socket.onmessage = socket.onclose = null;
      socket.close();
      socket = undefined;
    };

    const retry = () => {
      // The reason the first loss does not load anything is because a server that restarts cannot answer yet, and the user would see an error.
      const isStillLost = isLost;
      isLost = isConnected;
      disconnect();
      // The reason the wait is partly random is because all pages would otherwise come back in the same second after a restart.
      const wait = Math.min(MAX_WAIT_MS, 1_000 * 2 ** failures);
      failures += 1;
      timer = setTimeout(connect, wait * (0.5 + Math.random() / 2));
      // The reason the data loads now is because the slow requests of a connected page must become fast again.
      if (isStillLost) reload(ALL_KEYS);
    };

    // The reason silence ends the connection is because a browser does not notice a dead one, for example after sleep.
    const heard = () => {
      clearTimeout(timer);
      timer = setTimeout(retry, SILENCE_MS);
    };

    const connect = () => {
      socket = new WebSocket(
        `${env.API_URL.replace(/^http/, 'ws')}/api/chats/_ws`,
      );
      socket.onopen = () => {
        isConnected = true;
        isLost = false;
        heard();
        reload(ALL_KEYS);
      };
      socket.onmessage = (event) => {
        failures = 0;
        heard();
        const { type } = JSON.parse(String(event.data)) as { type: string };
        if (type === 'chat' || type === 'notification') reload(KEYS[type]);
      };
      socket.onclose = retry;
    };

    connect();
    return () => {
      isStopped = true;
      disconnect();
    };
  }, [queryClient]);
}
