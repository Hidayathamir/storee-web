import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { env } from '@/config/env';

const SILENCE_MS = 75_000;
const MAX_WAIT_MS = 30_000;

let isConnected = false;

// The reason the requests go on slowly while connected is because a signal can get lost, for example when the server restarts.
export const pollEvery = (ms: number) => (isConnected ? 60_000 : ms);

export function useChatSignal() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let socket: WebSocket | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let failures = 0;

    const reload = () => queryClient.invalidateQueries({ queryKey: ['chats'] });

    const disconnect = () => {
      clearTimeout(timer);
      isConnected = false;
      if (!socket) return;
      socket.onopen = socket.onmessage = socket.onclose = null;
      socket.close();
      socket = undefined;
    };

    const retry = () => {
      const wasConnected = isConnected;
      disconnect();
      // The reason the wait is partly random is because all pages would otherwise come back in the same second after a restart.
      const wait = Math.min(MAX_WAIT_MS, 1_000 * 2 ** failures);
      failures += 1;
      timer = setTimeout(connect, wait * (0.5 + Math.random() / 2));
      // The reason the chats load now is because the slow requests of a connected page must become fast again.
      if (wasConnected) reload();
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
        heard();
        reload();
      };
      socket.onmessage = (event) => {
        failures = 0;
        heard();
        if (String(event.data).includes('"chat"')) reload();
      };
      socket.onclose = retry;
    };

    connect();
    return disconnect;
  }, [queryClient]);
}
