import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { ReactNode } from 'react';

import { env } from '@/config/env';

import { pollEvery, useLiveSignal } from '../live-signal';

class FakeSocket {
  static all: FakeSocket[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  close = vi.fn();
  constructor(public url: string) {
    FakeSocket.all.push(this);
  }
}

const start = () => {
  const queryClient = new QueryClient();
  const reload = vi.spyOn(queryClient, 'invalidateQueries');
  const { unmount } = renderHook(() => useLiveSignal(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
  return { unmount, reload };
};

beforeEach(() => {
  vi.useFakeTimers();
  FakeSocket.all = [];
  vi.stubGlobal('WebSocket', FakeSocket);
});
afterEach(() => vi.useRealTimers());

test('a signal loads its own data, and polling slows down only while connected', async () => {
  const { reload, unmount } = start();
  const [socket] = FakeSocket.all;
  expect(socket.url).toBe(`${env.API_URL.replace('http', 'ws')}/api/chats/_ws`);
  expect(pollEvery(4_000)).toBe(4_000);
  socket.onopen!();
  expect(pollEvery(4_000)).toBe(60_000);
  expect(reload).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1_000);
  socket.onmessage!({ data: '{"type":"alive"}' });
  expect(reload).toHaveBeenCalledTimes(1);
  socket.onmessage!({ data: '{"type":"chat"}' });
  expect(reload).toHaveBeenCalledTimes(2);
  const isReloaded = (key: string) =>
    reload.mock.lastCall![0]!.predicate!({ queryKey: [key, 1] } as never);
  expect(isReloaded('chats')).toBe(true);
  expect(isReloaded('notifications')).toBe(false);
  await vi.advanceTimersByTimeAsync(1_000);
  socket.onmessage!({ data: '{"type":"notification"}' });
  expect(reload).toHaveBeenCalledTimes(3);
  expect(isReloaded('chats')).toBe(false);
  expect(isReloaded('notifications-unread')).toBe(true);
  for (const key of ['order', 'orders', 'shipment', 'reviews'])
    expect(isReloaded(key)).toBe(true);
  expect(isReloaded('products')).toBe(false);

  unmount();
  expect(socket.close).toHaveBeenCalled();
  expect(pollEvery(4_000)).toBe(4_000);
  vi.advanceTimersByTime(200_000);
  expect(FakeSocket.all).toHaveLength(1);
});

test('a lost connection comes back, and waits longer after each failure', async () => {
  const { reload, unmount } = start();
  FakeSocket.all[0].onopen!();
  FakeSocket.all[0].onclose!();
  expect(pollEvery(4_000)).toBe(4_000);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(FakeSocket.all).toHaveLength(2);
  expect(reload).toHaveBeenCalledTimes(1);
  FakeSocket.all[1].onclose!();
  expect(reload).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(2_000);
  for (let i = 0; i < 8; i++) {
    FakeSocket.all.at(-1)!.onclose!();
    vi.advanceTimersByTime(30_000);
  }
  expect(FakeSocket.all).toHaveLength(11);
  FakeSocket.all.at(-1)!.onclose!();
  vi.advanceTimersByTime(14_000);
  expect(FakeSocket.all).toHaveLength(11);
  expect(reload).toHaveBeenCalledTimes(2);
  unmount();
});

test('a silent connection is replaced', () => {
  const { unmount } = start();
  const [socket] = FakeSocket.all;
  socket.onopen!();
  vi.advanceTimersByTime(60_000);
  socket.onmessage!({ data: '{"type":"alive"}' });
  vi.advanceTimersByTime(60_000);
  expect(FakeSocket.all).toHaveLength(1);
  vi.advanceTimersByTime(20_000);
  expect(socket.close).toHaveBeenCalled();
  expect(FakeSocket.all).toHaveLength(2);
  unmount();
});

test('many signals never cancel a running reload', async () => {
  const { reload, unmount } = start();
  const answers: (() => void)[] = [];
  reload.mockImplementation(
    () => new Promise<void>((resolve) => answers.push(resolve)),
  );
  const [socket] = FakeSocket.all;
  socket.onopen!();
  for (let i = 0; i < 20; i++) {
    socket.onmessage!({ data: '{"type":"chat"}' });
    await vi.advanceTimersByTimeAsync(100);
  }
  expect(reload).toHaveBeenCalledTimes(1);
  answers[0]();
  await vi.advanceTimersByTimeAsync(0);
  expect(reload).toHaveBeenCalledTimes(2);
  answers[1]();
  await vi.advanceTimersByTimeAsync(5_000);
  expect(reload).toHaveBeenCalledTimes(2);
  unmount();
});
