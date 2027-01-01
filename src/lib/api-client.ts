import Axios, { InternalAxiosRequestConfig } from 'axios';

import { useNotifications } from '@/components/ui/notifications';
import { env } from '@/config/env';
import { paths } from '@/config/paths';

import { errorText } from './error-text';
import { clearSession, hasSession } from './session';

export class ApiError extends Error {
  status?: number;
  reason?: string;

  constructor(message: string, status?: number, reason?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    // The reason the text of the API is kept is because a page can react to one cause, and the message for the user can change.
    this.reason = reason;
  }
}

export const api = Axios.create({
  baseURL: env.API_URL,
  // The reason credentials are sent is because the JWT lives in an HttpOnly cookie set by the backend, and CORS now allows credentialed requests from this origin.
  withCredentials: true,
  // The reason there is a limit is because a dead connection never answers, and the button would turn for ever.
  timeout: 30_000,
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (config.headers) {
    config.headers.Accept = 'application/json';
  }
  // The reason a file gets more time is because a photo is slow on a phone with bad internet.
  if (config.data instanceof FormData)
    config.timeout = Math.max(config.timeout ?? 0, 120_000);
  return config;
});
api.interceptors.response.use(
  (response) => {
    const body = response.data;
    if (body && typeof body === 'object' && 'data' in body) {
      return body.data;
    }
    return body;
  },
  (error) => {
    const status = error.response?.status;
    const data = error.response?.data;
    const message = errorText(
      data?.error_message || data?.message,
      status,
      error.response?.headers?.['retry-after'],
    );

    const url = error.config?.url ?? '';
    const isAuthEndpoint =
      url.includes('/_login') ||
      url.includes('/_current') ||
      url === '/api/users';
    // The reason guest 401s skip the toast is because AuthLoader calls _current on every mount, so a logged-out visit would otherwise show an unauthorized error on a public page. Login/register attempts keep the toast because the form has no inline error display.
    const isLoginOrRegisterAttempt =
      url.includes('/_login') || url === '/api/users';
    // The reason only a load of the user counts is because a wrong password on the profile page is a 401 too, and the user must read it.
    const isUserCheck =
      url === '/api/users/_current' && error.config?.method === 'get';
    const isGuest401 =
      status === 401 &&
      !isLoginOrRegisterAttempt &&
      (isUserCheck || !hasSession());
    // The reason a wrong email link and a wrong password have no message is because their pages already show the error.
    const isShownOnPage =
      url.includes('/_verify_email') ||
      (status === 404 &&
        error.config?.method === 'get' &&
        /^\/api\/(products\/\d+(\/wishlist\/status|\/reviews\/_mine)?|orders\/\d+|users\/\d+\/shop|chats\/\d+)$/.test(
          url,
        )) ||
      (url.includes('/_login') && status === 401);
    // The reason a load without internet has no message is because the bar at the top says it already.
    const isOfflineLoad =
      !status && !navigator.onLine && error.config?.method === 'get';
    // The reason a failed check of the user has no message is because the page shows "Try again", and the message would cover that button.
    if (!isGuest401 && !isShownOnPage && !isOfflineLoad && !isUserCheck) {
      useNotifications.getState().addNotification({
        type: 'error',
        title: 'That did not work',
        message,
        // The reason these messages replace each other is because each one has another number of seconds.
        group: status === 429 ? 'wait' : undefined,
      });
    }

    // The reason auth endpoints skip the hard redirect is because a failed login has no valid token to clear, and redirecting would loop back to the login page the user is already on.
    if (status === 401 && hasSession() && !isAuthEndpoint) {
      clearSession();
      const redirectTo = window.location.pathname + window.location.search;
      if (!redirectTo.startsWith('/auth/login')) {
        window.location.href = paths.auth.login.getHref(redirectTo);
      }
    }

    return Promise.reject(new ApiError(message, status, data?.error_message));
  },
);

export const apiGet = <T>(url: string, params?: Record<string, unknown>) =>
  api.get<unknown, T>(url, { params });

export const apiPost = <T>(url: string, body?: unknown) =>
  api.post<unknown, T>(url, body);

export const apiPut = <T>(url: string, body?: unknown) =>
  api.put<unknown, T>(url, body);

export const apiPatch = <T>(url: string, body?: unknown) =>
  api.patch<unknown, T>(url, body);

export const apiDelete = <T>(url: string, params?: Record<string, unknown>) =>
  api.delete<unknown, T>(url, { params });
