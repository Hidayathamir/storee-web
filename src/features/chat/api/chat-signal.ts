import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { env } from '@/config/env';

const RELOAD_GAP_MS = 1_000;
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
    let isStopped = false;
    let isLost = false;
    let isReloading = false;
    let isReloadNeeded = false;

    // The reason one reload ends before the next starts is because many fast signals would otherwise cancel each reload, and the page would show nothing new.
    const reload = async () => {
      isReloadNeeded = true;
      if (isReloading) return;
      isReloading = true;
      while (isReloadNeeded && !isStopped) {
        isReloadNeeded = false;
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['chats'] }),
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
      // The reason the first loss does not load the chats is because a server that restarts cannot answer yet, and the user would see an error.
      const isStillLost = isLost;
      isLost = isConnected;
      disconnect();
      // The reason the wait is partly random is because all pages would otherwise come back in the same second after a restart.
      const wait = Math.min(MAX_WAIT_MS, 1_000 * 2 ** failures);
      failures += 1;
      timer = setTimeout(connect, wait * (0.5 + Math.random() / 2));
      // The reason the chats load now is because the slow requests of a connected page must become fast again.
      if (isStillLost) reload();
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
    return () => {
      isStopped = true;
      disconnect();
    };
  }, [queryClient]);
}
