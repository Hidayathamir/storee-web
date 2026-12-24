// jsdom AbortSignal is rejected by Node's undici Request when react-router
// navigates in tests (via MSW interceptors). Wrap global Request: retry
// without the signal when undici rejects a foreign-realm AbortSignal.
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

  window.btoa = (str: string) => Buffer.from(str, 'binary').toString('base64');
  window.atob = (str: string) => Buffer.from(str, 'base64').toString('binary');
});
afterEach(() => {
  server.resetHandlers();
  try {
    window.localStorage.clear();
  } catch {
    // jsdom may not expose localStorage in some environments
  }
});
