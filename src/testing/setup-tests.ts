// The reason global Request is wrapped is because jsdom AbortSignal is rejected by Node undici Request when react-router navigates in tests, so requests retry without the signal.
const NativeRequest = globalThis.Request;
if (NativeRequest) {
  const PatchedRequest = function (
    this: unknown,
    input: RequestInfo,
    init?: RequestInit,
  ) {
    try {
      return new NativeRequest(input as never, init);
    } catch (err) {
      if (
        err instanceof TypeError &&
        /AbortSignal/.test(err.message) &&
        init?.signal
      ) {
        const rest = { ...init };
        delete rest.signal;
        return new NativeRequest(input as never, rest);
      }
      throw err;
    }
  };
  Object.assign(PatchedRequest, NativeRequest);
  // @ts-expect-error test-env patch
  globalThis.Request = PatchedRequest;
}

import '@testing-library/jest-dom/vitest';

import { clearSession } from '@/lib/session';
import { resetMockState } from '@/testing/mocks/handlers';
import { server } from '@/testing/mocks/server';

vi.mock('zustand');

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());
beforeEach(() => {
  const ResizeObserverMock = vi.fn(() => ({
    observe: vi.fn(),
    unobserve: vi.fn(),
    disconnect: vi.fn(),
  }));

  vi.stubGlobal('ResizeObserver', ResizeObserverMock);
  // The reason the socket does nothing is because the mock API has none, and the pages must work without it.
  vi.stubGlobal(
    'WebSocket',
    class {
      close() {}
    },
  );
  // The reason confirm is stubbed true is because jsdom confirm returns false by default, which would block every delete click in tests.
  vi.stubGlobal('confirm', () => true);

  window.btoa = (str: string) => Buffer.from(str, 'binary').toString('base64');
  window.atob = (str: string) => Buffer.from(str, 'base64').toString('binary');
});
afterEach(() => {
  server.resetHandlers();
  resetMockState();
  clearSession();
  try {
    window.localStorage.clear();
  } catch {
    // The reason this catch is empty is because jsdom may not expose localStorage in some environments.
  }
});
